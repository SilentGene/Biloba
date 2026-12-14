// A fixed, single-locus PAML workflow. The renderer supplies typed settings,
// never a command line, a control file, an executable or a working directory.
use serde::{Deserialize, Serialize};
use std::{
    collections::BTreeMap,
    fs::{self, File},
    io::{self, BufRead, BufReader, Read, Seek, SeekFrom},
    path::{Path, PathBuf},
    process::{Command, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    time::Duration,
};

#[derive(Deserialize, Serialize)]
pub struct DatingRequest {
    names: Vec<String>,
    sequences: Vec<String>,
    topology: String,
    model: String,
    clock: u32,
    seed: u32,
    burnin: u32,
    frequency: u32,
    samples: u32,
    shape: f64,
    rate: f64,
    gamma: bool,
}
#[derive(Serialize)]
pub struct Dated {
    directory: String,
    numbered: String,
    fig: String,
    means: BTreeMap<String, f64>,
    ess: Option<f64>,
    version: String,
}

type Result<T> = std::result::Result<T, String>;
fn err(e: io::Error) -> String {
    e.to_string()
}
fn validate(r: &DatingRequest) -> Result<()> {
    let n = r.names.len();
    let width = r.sequences.first().map_or(0, String::len);
    if !(3..=1025).contains(&n)
        || n != r.sequences.len()
        || width == 0
        || n * width > 100_000_000
        || r.names
            .iter()
            .any(|s| s.is_empty() || s.contains(['\n', '\r', '\t']))
        || r.sequences.iter().any(|s| {
            s.len() != width
                || !s
                    .bytes()
                    .all(|b| b.is_ascii_uppercase() || b"-?".contains(&b))
        })
        || r.topology.len() > 50000
        || !r.topology.ends_with(';')
        || !r
            .topology
            .bytes()
            .all(|b| b"SB0123456789.,() ';".contains(&b))
        || r.topology.matches("B(").count() > 200
        || !(1..=3).contains(&r.clock)
        || !(1..=2_000_000_000).contains(&r.seed)
        || !(1..=100_000_000).contains(&r.burnin)
        || !(1..=10000).contains(&r.frequency)
        || !(100..=1_000_000).contains(&r.samples)
        || r.burnin as u64 + r.samples as u64 * r.frequency as u64 > 2_000_000_000
        || !(0.000001..=1e8).contains(&r.shape)
        || !(0.000001..=1e8).contains(&r.rate)
    {
        return Err("Invalid MCMCtree input".into());
    }
    Ok(())
}

fn execute(dir: &Path, bin: &Path, ctl: &str, log: &str, cancel: &AtomicBool) -> Result<()> {
    if cancel.load(Ordering::Relaxed) {
        return Err("Cancelled".into());
    }
    let output = File::create(dir.join(log)).map_err(err)?;
    let mut cmd = Command::new(bin.join("mcmctree"));
    cmd.current_dir(dir)
        .arg(ctl)
        .stdin(Stdio::null())
        .stdout(output.try_clone().map_err(err)?)
        .stderr(output)
        .env("LC_ALL", "C")
        .env(
            "PATH",
            std::env::join_paths([bin, Path::new("/usr/bin"), Path::new("/bin")])
                .map_err(|e| e.to_string())?,
        );
    #[cfg(unix)]
    {
        use std::os::unix::process::CommandExt;
        cmd.process_group(0);
    }
    let mut child = cmd.spawn().map_err(|e| format!("MCMCtree · {e}"))?;
    loop {
        if let Some(status) = child.try_wait().map_err(err)? {
            if status.success() {
                return Ok(());
            }
            let mut bytes = vec![];
            File::open(dir.join(log))
                .map_err(err)?
                .take(1200)
                .read_to_end(&mut bytes)
                .map_err(err)?;
            return Err(format!(
                "MCMCtree {status}\n{}",
                String::from_utf8_lossy(&bytes)
            ));
        }
        if cancel.load(Ordering::Relaxed) {
            // CODEML may be running as a grandchild during the BV step.
            #[cfg(unix)]
            unsafe {
                libc::kill(-(child.id() as i32), libc::SIGKILL);
            }
            let _ = child.kill();
            let _ = child.wait();
            return Err("Cancelled".into());
        }
        std::thread::sleep(Duration::from_millis(160));
    }
}

fn summarize(dir: &Path, r: &DatingRequest) -> Result<Dated> {
    let invalid = "Incomplete MCMCtree output";
    let n = r.names.len() - 1;
    let mut lines = BufReader::new(File::open(dir.join("mcmc.txt")).map_err(err)?).lines();
    let header = lines.next().ok_or(invalid)?.map_err(err)?;
    let keys = header
        .split_whitespace()
        .skip(1)
        .take(n)
        .collect::<Vec<_>>();
    if keys.len() != n || keys.iter().any(|k| !k.starts_with("t_n")) {
        return Err(invalid.into());
    }
    let mut sums = vec![0.; n];
    let mut count = 0;
    for line in lines {
        let text = line.map_err(err)?;
        if text.is_empty() {
            continue;
        }
        let mut fields = text.split_whitespace().skip(1);
        for sum in &mut sums {
            let x = fields
                .next()
                .and_then(|s| s.parse::<f64>().ok())
                .filter(|v| v.is_finite() && *v >= 0.)
                .ok_or(invalid)?;
            *sum += x;
        }
        if !fields.all(|s| s.parse::<f64>().is_ok_and(|x| x.is_finite())) {
            return Err(invalid.into());
        }
        count += 1;
    }
    // PAML 4.10.10 also records generation 1 when thinning.
    if count != r.samples + u32::from(r.frequency > 1) {
        return Err(invalid.into());
    }
    let means = keys
        .into_iter()
        .zip(sums)
        .map(|(k, s)| (k.to_owned(), s / count as f64))
        .collect();
    let fig = fs::read_to_string(dir.join("FigTree.tre")).map_err(err)?;
    let mut report = File::open(dir.join("out.txt")).map_err(err)?;
    let version = BufReader::new(&report)
        .lines()
        .next()
        .ok_or(invalid)?
        .map_err(err)?;
    let read_tail = |f: &mut File| -> Result<String> {
        let from = f.metadata().map_err(err)?.len().saturating_sub(2_000_000);
        f.seek(SeekFrom::Start(from)).map_err(err)?;
        let mut bytes = Vec::new();
        f.read_to_end(&mut bytes).map_err(err)?;
        Ok(String::from_utf8_lossy(&bytes).into_owned())
    };
    let numbered = read_tail(&mut report)?
        .split("Species tree for FigTree.")
        .nth(1)
        .and_then(|s| s.lines().find(|l| l.trim_start().starts_with('(')))
        .ok_or(invalid)?
        .trim()
        .to_owned();
    let log = read_tail(&mut File::open(dir.join("date.log")).map_err(err)?)?;
    let ess = log
        .lines()
        .rev()
        .find_map(|l| l.strip_prefix("Eff "))
        .and_then(|s| {
            let v = s
                .split_whitespace()
                .take(n)
                .filter_map(|x| x.parse::<f64>().ok())
                .collect::<Vec<_>>();
            if v.len() != n || v.iter().any(|x| !x.is_finite() || *x < 0.) {
                return None;
            }
            v.into_iter().reduce(f64::min).map(|x| x * count as f64)
        });
    Ok(Dated {
        directory: dir.display().to_string(),
        numbered,
        fig,
        means,
        ess,
        version,
    })
}

fn run(r: DatingRequest, bin: &Path, data: &Path, dir: &Path, stop: &AtomicBool) -> Result<Dated> {
    validate(&r)?;
    let (protein, model) = match r.model.as_str() {
        "JC69" => (false, 0),
        "K80" => (false, 1),
        "F81" => (false, 2),
        "F84" => (false, 3),
        "HKY85" => (false, 4),
        "LG" | "WAG" => (true, 2),
        _ => return Err("Invalid model".into()),
    };
    let matrix = if protein {
        let name = if r.model == "LG" { "lg.dat" } else { "wag.dat" };
        fs::copy(data.join(name), dir.join("matrix.dat")).map_err(err)?;
        "aaRatefile = matrix.dat\n"
    } else {
        ""
    };
    let n = r.names.len();
    let mut seq = format!("{n} {}\n", r.sequences[0].len());
    let mut map = String::from("alias\ttip\n");
    for (i, name) in r.names.iter().enumerate() {
        let alias = format!("S{}", i + 1);
        map.push_str(&format!("{alias}\t{name}\n"));
        seq.push_str(&format!("{alias}  {}\n", r.sequences[i]));
    }
    fs::write(dir.join("seq.phy"), seq).map_err(err)?;
    fs::write(dir.join("tips.tsv"), map).map_err(err)?;
    fs::write(dir.join("tree.tre"), format!("{n} 1\n{}\n", r.topology)).map_err(err)?;
    let ctl = |usage: &str, out: &str| {
        format!(
            "seed = {}
seqfile = seq.phy
treefile = tree.tre
mcmcfile = mcmc.txt
outfile = {out}
ndata = 1
seqtype = {}
{matrix}usedata = {usage}
clock = {}
model = {model}
alpha = {}
ncatG = 5
cleandata = 0
BDparas = 1 1 0.1 C
kappa_gamma = 6 2
alpha_gamma = 1 1
rgene_gamma = {} {} 1
sigma2_gamma = 1 10 1
print = 1
burnin = {}
sampfreq = {}
nsample = {}
",
            r.seed,
            if protein { 2 } else { 0 },
            r.clock,
            if r.gamma { "0.5" } else { "0" },
            r.shape,
            r.rate,
            r.burnin,
            r.frequency,
            r.samples
        )
    };
    if protein {
        if !bin.join("codeml").is_file() {
            return Err("Missing CODEML".into());
        }
        fs::write(dir.join("prep.ctl"), ctl("3", "prep.txt")).map_err(err)?;
        execute(dir, bin, "prep.ctl", "prep.log", stop)?;
        let bv = dir.join("out.BV");
        let text = fs::read_to_string(&bv).map_err(err)?;
        if !text.contains("Hessian")
            || text
                .split_whitespace()
                .any(|s| s.parse::<f64>().is_ok_and(|x| !x.is_finite()))
        {
            return Err("CODEML · invalid out.BV".into());
        }
        fs::copy(bv, dir.join("in.BV")).map_err(err)?;
    }
    fs::write(
        dir.join("date.ctl"),
        ctl(if protein { "2 in.BV" } else { "1" }, "out.txt"),
    )
    .map_err(err)?;
    execute(dir, bin, "date.ctl", "date.log", stop)?;
    summarize(dir, &r)
}

#[derive(Default)]
pub struct DatingState {
    active: Mutex<Option<Arc<AtomicBool>>>,
    last: Mutex<Option<PathBuf>>,
}
#[tauri::command]
pub fn cancel_dating(state: tauri::State<'_, DatingState>) {
    if let Some(stop) = state.active.lock().unwrap().as_ref() {
        stop.store(true, Ordering::Relaxed)
    }
}
#[tauri::command]
pub fn show_dating(state: tauri::State<'_, DatingState>) -> Result<()> {
    let path = state.last.lock().unwrap().clone().ok_or("Missing output")?;
    tauri_plugin_opener::open_path(path, None::<&str>).map_err(|e| e.to_string())
}
#[tauri::command]
pub async fn run_dating(
    app: tauri::AppHandle,
    state: tauri::State<'_, DatingState>,
    request: DatingRequest,
) -> Result<Dated> {
    use tauri::Manager;
    let exe = std::env::current_exe().map_err(err)?;
    let bin = exe.parent().ok_or("Missing MCMCtree")?.to_owned();
    let data = app
        .path()
        .resource_dir()
        .map_err(|e| e.to_string())?
        .join("paml");
    let base = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("MCMCtree");
    fs::create_dir_all(&base).map_err(err)?;
    let stop = Arc::new(AtomicBool::new(false));
    let dir;
    {
        let mut lock = state.active.lock().unwrap();
        if lock.is_some() {
            return Err("MCMCtree busy".into());
        }
        dir = tempfile::Builder::new()
            .prefix("run-")
            .tempdir_in(base)
            .map_err(err)?
            .keep();
        *state.last.lock().unwrap() = Some(dir.clone());
        *lock = Some(stop.clone());
    }
    let result =
        tauri::async_runtime::spawn_blocking(move || run(request, &bin, &data, &dir, &stop)).await;
    *state.active.lock().unwrap() = None;
    result.map_err(|e| e.to_string())?
}
