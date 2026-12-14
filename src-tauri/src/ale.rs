// Only the three ALE executables (or their fixed Docker equivalents) get run.
// Neither the library nor a path supplied by a project is exposed to the process.
use serde::{Deserialize, Serialize};
use std::{
    fs, io,
    path::{Path, PathBuf},
    process::{Command, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    time::{Duration, Instant},
};

#[derive(Deserialize)]
pub struct Request {
    species: String,
    genes: String,
    samples: u32,
    #[serde(default)]
    seed: u32,
    delta: Option<f64>,
    tau: Option<f64>,
    lambda: Option<f64>,
    docker: bool,
    #[serde(default)]
    dated: bool,
    #[serde(default)]
    bundled: bool,
}

#[derive(Serialize)]
pub struct Output {
    rec: String,
    transfers: String,
}

fn executable(name: &str, folder: Option<&Path>) -> Result<PathBuf, String> {
    let bin = format!("{}{}", name, std::env::consts::EXE_SUFFIX);
    let dirs = if let Some(dir) = folder {
        vec![dir.to_owned()]
    } else {
        let mut dirs = std::env::split_paths(&std::env::var_os("PATH").unwrap_or_default())
            .collect::<Vec<_>>();
        dirs.extend(
            [
                "/opt/homebrew/bin",
                "/usr/local/bin",
                "/Applications/Docker.app/Contents/Resources/bin",
            ]
            .map(PathBuf::from),
        );
        dirs
    };
    dirs.iter()
        .filter(|p| p.is_absolute())
        .map(|p| p.join(&bin))
        .find(|p| p.is_file())
        .ok_or_else(|| format!("Missing: {name}"))
}

fn message(e: io::Error) -> String {
    e.to_string()
}

// The 2017 ALE 0.4 Docker build returns 1 even after saving a valid summary.
// Never accept that code on its own, for other commands or for partial output.
fn legacy_observation(stdout: &str, summary: &Path) -> bool {
    if !stdout
        .lines()
        .any(|line| line.trim() == "ALEobserve using ALE v0.4")
        || !stdout
            .lines()
            .any(|line| line.trim() == "# saved in genes.nwk.ale")
        || !summary
            .symlink_metadata()
            .is_ok_and(|m| m.is_file() && m.len() <= 128 * 1024 * 1024)
    {
        return false;
    }
    let Ok(data) = fs::read_to_string(summary) else {
        return false;
    };
    let mut lines = data.lines();
    lines.next() == Some("#constructor_string")
        && lines.next().is_some_and(|s| s.starts_with('('))
        && lines.next() == Some("#observations")
        && lines
            .next()
            .is_some_and(|s| s.trim().parse::<f64>().is_ok_and(|x| x == 1.0))
        && lines.next() == Some("#Bip_counts")
        && lines.next_back() == Some("#END")
}

// The local image is shipped alongside the signed app resources. It has
// a separate name from the 2017 image. Never pull a substitute from a registry.
const IMAGE: &str = "biloba-ale:1.0-b59dfaf-dated1-arm64";
fn ensure_image(docker: &Path, stop: &AtomicBool) -> Result<(), String> {
    let output = Command::new(docker)
        .args(["image", "inspect", IMAGE])
        .stdout(Stdio::null())
        .output()
        .map_err(message)?;
    if output.status.success() {
        return Ok(());
    }
    let app = std::env::current_exe().map_err(message)?;
    let archive = app
        .parent()
        .and_then(|dir| dir.parent())
        .ok_or("Missing Resources")?
        .join("Resources")
        .join("ale-arm64.tar");
    if !archive.is_file() {
        return Err(format!("Missing {} · {IMAGE}", archive.display()));
    }
    if stop.load(Ordering::Relaxed) {
        return Err("Cancelled".into());
    }
    let output = Command::new(docker)
        .args(["image", "load", "--input"])
        .arg(archive)
        .output()
        .map_err(message)?;
    if !output.status.success() {
        return Err(format!(
            "Docker Desktop · {IMAGE} · {}",
            String::from_utf8_lossy(&output.stderr)
                .chars()
                .take(1000)
                .collect::<String>()
        ));
    }
    Ok(())
}

fn run(req: Request, bin: Option<&Path>, stop: &AtomicBool) -> Result<Output, String> {
    let valid = |tree: &str| {
        tree.len() <= 16_000_000
            && tree.ends_with(';')
            && tree
                .bytes()
                .all(|c| c.is_ascii_digit() || b"SG_(),:;eE.+-".contains(&c))
    };
    if !valid(&req.species)
        || !valid(&req.genes)
        || !(1..=10000).contains(&req.samples)
        || req.seed > i32::MAX as u32
    {
        return Err("Invalid ALE input".into());
    }
    let mut args = vec![
        "species.nwk".to_owned(),
        "genes.nwk.ale".to_owned(),
        format!("sample={}", req.samples),
        "separators=_".into(),
    ];
    if !req.dated {
        args.push(format!("seed={}", req.seed));
    }
    if req.bundled && !req.docker || req.docker && !req.bundled && req.dated {
        return Err("Invalid ALE mode".into());
    }
    for (key, value) in [
        ("delta", req.delta),
        ("tau", req.tau),
        ("lambda", req.lambda),
    ] {
        if let Some(x) = value {
            if !x.is_finite() || x < 0.0 {
                return Err(format!("Invalid {key}"));
            }
            args.push(format!("{key}={x}"));
        }
    }
    let dir = tempfile::Builder::new()
        .prefix("biloba-ale-")
        .tempdir()
        .map_err(message)?;
    let base = dir.path().canonicalize().map_err(message)?;
    let cwd = base.join("work");
    fs::create_dir(&cwd).map_err(message)?;
    let cid = base.join("container.id");
    fs::write(cwd.join("species.nwk"), req.species + "\n").map_err(message)?;
    fs::write(cwd.join("genes.nwk"), req.genes + "\n").map_err(message)?;
    if req.bundled {
        ensure_image(&executable("docker", None)?, stop)?;
    }
    let started = Instant::now();
    for (tool, params) in [
        ("ALEobserve", vec!["genes.nwk".into()]),
        (if req.dated { "ALEml" } else { "ALEml_undated" }, args),
    ] {
        if stop.load(Ordering::Relaxed) {
            return Err("Cancelled".into());
        }
        let mut cmd = if req.docker {
            let mut docker = Command::new(executable("docker", None)?);
            docker.arg("run");
            if req.bundled {
                docker.arg("--pull=never");
            }
            docker
                .args([
                    "--rm",
                    "--network=none",
                    "--platform",
                    if req.bundled {
                        "linux/arm64"
                    } else {
                        "linux/amd64"
                    },
                    "--cidfile",
                ])
                .arg(&cid)
                .arg("-v")
                .arg(format!("{}:/work", cwd.display()))
                .args([
                    "-w",
                    "/work",
                    if req.bundled {
                        IMAGE
                    } else {
                        "boussau/alesuite"
                    },
                    tool,
                ]);
            docker
        } else {
            Command::new(executable(tool, bin)?)
        };
        let err = base.join("stderr.log");
        let _ = fs::remove_file(&cid);
        let observe_log = base.join("observe.log");
        let stdout = if tool == "ALEobserve" {
            Stdio::from(fs::File::create(&observe_log).map_err(message)?)
        } else {
            Stdio::null()
        };
        let mut child = cmd
            .args(params)
            .current_dir(&cwd)
            .stdin(Stdio::null())
            .stdout(stdout)
            .stderr(fs::File::create(&err).map_err(message)?)
            .spawn()
            .map_err(|e| format!("{tool}: {e}"))?;
        loop {
            if let Some(status) = child.try_wait().map_err(message)? {
                if tool == "ALEobserve"
                    && status.code() == Some(1)
                    && legacy_observation(
                        &fs::read_to_string(&observe_log).unwrap_or_default(),
                        &cwd.join("genes.nwk.ale"),
                    )
                {
                    break;
                }
                if !status.success() {
                    let log = fs::read_to_string(&err).unwrap_or_default();
                    return Err(format!(
                        "{tool} ({status}) {}",
                        log.chars().take(1200).collect::<String>()
                    ));
                }
                break;
            }
            let cancelled = stop.load(Ordering::Relaxed);
            if cancelled || started.elapsed() > Duration::from_secs(7200) {
                let _ = child.kill();
                let _ = child.wait();
                if req.docker {
                    if let Ok(id) = fs::read_to_string(&cid) {
                        let id = id.trim();
                        if id.len() == 64 && id.bytes().all(|x| x.is_ascii_hexdigit()) {
                            let _ = Command::new(executable("docker", None)?)
                                .args(["rm", "-f", id])
                                .output();
                        }
                    }
                }
                return Err(if cancelled {
                    "Cancelled"
                } else {
                    "ALE timeout (2 h)"
                }
                .into());
            }
            std::thread::sleep(Duration::from_millis(120));
        }
    }
    // Use the same naming convention for both outputs of a run.
    let (rec, transfer_ext) = if req.dated {
        ("ml_rec", "Ts")
    } else {
        ("uml_rec", "uTs")
    };
    let prefix = if cwd
        .join(format!("species.nwk_genes.nwk.ale.{rec}"))
        .exists()
    {
        "species.nwk_genes.nwk.ale"
    } else {
        "genes.nwk.ale"
    };
    let read = |ext: &str| -> Result<String, String> {
        let path = cwd.join(format!("{prefix}.{ext}"));
        if ext == "uTs" && !path.exists() {
            return Ok(String::new());
        }
        let meta = path.symlink_metadata().map_err(|e| format!("{ext}: {e}"))?;
        if !meta.is_file() || meta.len() > 128 * 1024 * 1024 {
            return Err(format!("Invalid output or >128 MiB: {ext}"));
        }
        fs::read_to_string(path).map_err(message)
    };
    Ok(Output {
        rec: read(rec)?,
        transfers: read(transfer_ext)?,
    })
}

#[derive(Default)]
pub struct AleState {
    folder: Mutex<Option<PathBuf>>,
    active: Mutex<Option<Arc<AtomicBool>>>,
}

#[tauri::command]
pub async fn select_ale(
    app: tauri::AppHandle,
    state: tauri::State<'_, AleState>,
    reset: bool,
) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;
    let folder = if reset {
        None
    } else {
        let Some(choice) = app
            .dialog()
            .file()
            .set_title("ALEobserve + ALEml / ALEml_undated")
            .blocking_pick_folder()
        else {
            return Ok(None);
        };
        let path = choice.into_path().map_err(|e| e.to_string())?;
        executable("ALEobserve", Some(&path))?;
        executable("ALEml", Some(&path)).or_else(|_| executable("ALEml_undated", Some(&path)))?;
        Some(path)
    };
    let label = folder
        .as_ref()
        .map(|p| p.display().to_string())
        .unwrap_or_default();
    *state.folder.lock().unwrap() = folder;
    Ok(Some(label))
}

#[tauri::command]
pub fn cancel_ale(state: tauri::State<'_, AleState>) {
    if let Some(flag) = state.active.lock().unwrap().as_ref() {
        flag.store(true, Ordering::Relaxed);
    }
}

#[tauri::command]
pub async fn run_ale(
    state: tauri::State<'_, AleState>,
    request: Request,
) -> Result<Output, String> {
    let folder = state.folder.lock().unwrap().clone();
    let stop = Arc::new(AtomicBool::new(false));
    {
        let mut current = state.active.lock().unwrap();
        if current.is_some() {
            return Err("ALE busy".into());
        }
        *current = Some(stop.clone());
    }
    let result =
        tauri::async_runtime::spawn_blocking(move || run(request, folder.as_deref(), &stop)).await;
    *state.active.lock().unwrap() = None;
    result.map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn legacy_exit_requires_a_completed_observation() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("genes.nwk.ale");
        let log = "ALEobserve using ALE v0.4\n# saved in genes.nwk.ale\n";
        let data =
            "#constructor_string\n(S1_G1,S2_G2);\n#observations\n1\n#Bip_counts\n1 1\n#END\n";
        assert!(!legacy_observation(log, &path));
        fs::write(&path, data.trim_end_matches("#END\n")).unwrap();
        assert!(!legacy_observation(log, &path));
        fs::write(&path, data).unwrap();
        assert!(!legacy_observation(
            "ALEobserve using ALE v0.4\nusage:\n",
            &path
        ));
        assert!(!legacy_observation(&log.replace("v0.4", "v1.0"), &path));
        assert!(legacy_observation(log, &path));
    }
}
