// The catalog header and snapshots travel inside each gzip/TOML project.
use flate2::{read::MultiGzDecoder, write::GzEncoder, Compression};
use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    fs::{self, File},
    io::{self, BufRead, BufReader, Read, Write},
    path::{Component, Path, PathBuf},
    time::UNIX_EPOCH,
};
use tauri::{AppHandle, Manager};
use tempfile::NamedTempFile;

type Result<T> = std::result::Result<T, String>;
fn msg(e: impl std::fmt::Display) -> String {
    e.to_string()
}
fn prefs(app: &AppHandle) -> Result<PathBuf> {
    Ok(app
        .path()
        .app_config_dir()
        .map_err(msg)?
        .join("tree-library-root.json"))
}
const LIBRARY_DIR: &str = "Biloba_library";

#[derive(Serialize, Deserialize)]
#[serde(untagged)]
enum Location {
    // R3 stored a bare path, which could also be a general-purpose folder.
    Scoped { library_root: String },
    Legacy(String),
}

fn select_library(app: &AppHandle, selected: &Path) -> Result<String> {
    let parent = fs::canonicalize(selected).map_err(msg)?;
    if !parent.is_dir() {
        return Err("Invalid folder".into());
    }
    let dir = if parent.file_name() == Some(std::ffi::OsStr::new(LIBRARY_DIR)) {
        parent
    } else {
        let child = parent.join(LIBRARY_DIR);
        match fs::create_dir(&child) {
            Ok(()) => (),
            Err(e) if e.kind() == io::ErrorKind::AlreadyExists => (),
            Err(e) => return Err(msg(e)),
        }
        child
    };
    if !fs::symlink_metadata(&dir).map_err(msg)?.is_dir() {
        return Err("Choose another library location".into());
    }
    let _probe = NamedTempFile::new_in(&dir).map_err(msg)?;
    let file = prefs(app)?;
    let config_dir = file.parent().ok_or("Invalid folder")?;
    fs::create_dir_all(config_dir).map_err(msg)?;
    let value = dir.to_string_lossy().into_owned();
    let mut tmp = NamedTempFile::new_in(config_dir).map_err(msg)?;
    serde_json::to_writer(
        tmp.as_file_mut(),
        &Location::Scoped {
            library_root: value.clone(),
        },
    )
    .map_err(msg)?;
    tmp.as_file().sync_all().map_err(msg)?;
    tmp.persist(file).map_err(msg)?;
    Ok(value)
}
fn configured(app: &AppHandle) -> Result<Option<String>> {
    match fs::read(prefs(app)?) {
        Ok(data) => match serde_json::from_slice(&data).map_err(msg)? {
            Location::Scoped { library_root } => {
                let old = Path::new(&library_root);
                if old.file_name() != Some(std::ffi::OsStr::new("Biloba")) {
                    return Ok(Some(library_root));
                }
                let parent = old.parent().ok_or("Invalid folder")?;
                let target = parent.join(LIBRARY_DIR);
                if !target.try_exists().map_err(msg)? {
                    if !fs::symlink_metadata(old).map_err(msg)?.is_dir() {
                        return Err("Invalid folder".into());
                    }
                    // Move the managed R4 directory, including empty categories, on the same volume.
                    #[cfg(target_os = "macos")]
                    rename_exclusive(old, &target)?;
                    #[cfg(not(target_os = "macos"))]
                    return Ok(Some(library_root));
                }
                select_library(app, &target).map(Some)
            }
            Location::Legacy(path) => select_library(app, Path::new(&path)).map(Some),
        },
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(msg(e)),
    }
}
fn root(app: &AppHandle) -> Result<PathBuf> {
    let path = PathBuf::from(configured(app)?.ok_or("Choose library location")?);
    if !fs::symlink_metadata(&path)
        .map(|m| m.is_dir())
        .unwrap_or(false)
    {
        return Err("Choose another library location".into());
    }
    Ok(path)
}
#[tauri::command]
pub fn library_root(app: AppHandle) -> Result<Option<String>> {
    configured(&app)
}
#[tauri::command]
pub fn library_set_root(app: AppHandle, path: String) -> Result<String> {
    select_library(&app, Path::new(&path))
}
fn folder(root: &Path, rel: &str) -> Result<PathBuf> {
    let mut p = root.to_owned();
    for part in Path::new(rel).components() {
        let Component::Normal(name) = part else {
            return Err("Invalid folder".into());
        };
        p.push(name);
        let meta = fs::symlink_metadata(&p).map_err(msg)?;
        if !meta.is_dir() || meta.is_symlink() {
            return Err("Invalid folder".into());
        }
    }
    Ok(p)
}
fn valid_name(s: &str) -> bool {
    !s.trim().is_empty()
        && !s.starts_with('.')
        && s.len() <= 230
        && !s.chars().any(|c| c.is_control() || "/:\\".contains(c))
}
fn bba(p: &Path) -> bool {
    p.extension()
        .and_then(|s| s.to_str())
        .map(|s| s.eq_ignore_ascii_case("bba"))
        .unwrap_or(false)
}
fn managed(root: &Path, rel: &str) -> Result<PathBuf> {
    let p = Path::new(rel);
    if !bba(p) || p.is_absolute() {
        return Err("Use a gzip-compressed .bba project".into());
    }
    let dir = folder(root, p.parent().and_then(|p| p.to_str()).unwrap_or(""))?;
    let name = p.file_name().ok_or("Invalid project name")?;
    let path = dir.join(name);
    if !fs::symlink_metadata(&path).map_err(msg)?.is_file() {
        return Err("Invalid BBA project".into());
    }
    Ok(path)
}
fn rev(p: &Path) -> Result<String> {
    let meta = fs::metadata(p).map_err(msg)?;
    let modified = meta
        .modified()
        .map_err(msg)?
        .duration_since(UNIX_EPOCH)
        .map_err(msg)?
        .as_nanos();
    #[cfg(unix)]
    let inode = {
        use std::os::unix::fs::MetadataExt;
        meta.ino()
    };
    #[cfg(not(unix))]
    let inode = 0;
    Ok(format!("{}-{}-{}", modified, meta.len(), inode))
}
// Serializes check-and-replace even when two instances use the same library.
fn lock(root: &Path) -> Result<File> {
    #[cfg(windows)]
    let file = {
        use std::os::windows::fs::OpenOptionsExt;
        fs::OpenOptions::new()
            .create(true)
            .truncate(false)
            .read(true)
            .write(true)
            .share_mode(0)
            .open(root.join(".biloba-lock"))
            .map_err(msg)?
    };
    #[cfg(not(windows))]
    let file = File::open(root).map_err(msg)?;
    #[cfg(unix)]
    {
        use std::os::fd::AsRawFd;
        if unsafe { libc::flock(file.as_raw_fd(), libc::LOCK_EX) } != 0 {
            return Err(msg(io::Error::last_os_error()));
        }
    }
    Ok(file)
}
#[derive(Serialize)]
pub struct Entry {
    rel: String,
    revision: String,
    header: Option<String>,
    modified: u64,
    created: u64,
}
#[derive(Serialize, Default)]
pub struct Listing {
    folders: Vec<String>,
    files: Vec<Entry>,
}
fn header(path: &Path) -> Result<Option<String>> {
    let mut rd =
        BufReader::new(MultiGzDecoder::new(File::open(path).map_err(msg)?).take(4 * 1024 * 1024));
    let mut line = String::new();
    rd.read_line(&mut line).map_err(msg)?;
    Ok((line.starts_with("biloba_library = ") && line.ends_with('\n')).then_some(line))
}
fn listed_entry(root: &Path, p: &Path, known: Option<&HashMap<String, String>>) -> Result<Entry> {
    let meta = p.metadata().map_err(msg)?;
    let time = |x: io::Result<std::time::SystemTime>| {
        x.ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|v| v.as_millis() as u64)
            .unwrap_or(0)
    };
    let rel = p
        .strip_prefix(root)
        .map_err(msg)?
        .to_string_lossy()
        .replace(std::path::MAIN_SEPARATOR, "/");
    let revision = rev(p)?;
    let unchanged = known.and_then(|m| m.get(&rel)) == Some(&revision);
    let header = if unchanged {
        None
    } else {
        header(p).unwrap_or(None)
    };
    Ok(Entry {
        rel,
        revision,
        header,
        modified: time(meta.modified()),
        created: time(meta.created()),
    })
}
fn entry(root: &Path, p: &Path) -> Result<Entry> {
    listed_entry(root, p, None)
}
fn scan(
    root: &Path,
    dir: &Path,
    out: &mut Listing,
    known: Option<&HashMap<String, String>>,
) -> Result<()> {
    for item in fs::read_dir(dir).map_err(msg)? {
        let item = item.map_err(msg)?;
        let kind = item.file_type().map_err(msg)?;
        let p = item.path();
        if item.file_name().to_string_lossy().starts_with('.') || kind.is_symlink() {
            continue;
        }
        if kind.is_dir() {
            out.folders.push(
                p.strip_prefix(root)
                    .map_err(msg)?
                    .to_string_lossy()
                    .replace(std::path::MAIN_SEPARATOR, "/"),
            );
            scan(root, &p, out, known)?;
        }
        if kind.is_file() && bba(&p) {
            out.files.push(listed_entry(root, &p, known)?);
        }
    }
    Ok(())
}
#[tauri::command]
pub fn library_list(app: AppHandle, known: Option<HashMap<String, String>>) -> Result<Listing> {
    let root = root(&app)?;
    let mut out = Listing::default();
    scan(&root, &root, &mut out, known.as_ref())?;
    out.folders.sort();
    Ok(out)
}
#[tauri::command]
pub fn library_mkdir(app: AppHandle, parent: String, name: String) -> Result<()> {
    if !valid_name(&name) || Path::new(&parent).components().count() >= 3 {
        return Err("Use at most three folder levels when creating folders".into());
    }
    let path = folder(&root(&app)?, &parent)?.join(name.trim());
    fs::create_dir(&path).map_err(msg)?;
    Ok(())
}
pub fn decode(path: &Path) -> Result<String> {
    const LIMIT: u64 = 512 * 1024 * 1024;
    let mut text = String::new();
    MultiGzDecoder::new(File::open(path).map_err(msg)?)
        .take(LIMIT + 1)
        .read_to_string(&mut text)
        .map_err(|e| format!("Invalid BBA project: {e}"))?;
    if text.len() as u64 > LIMIT {
        return Err("Archive exceeds 512 MiB".into());
    }
    Ok(text)
}
#[derive(Serialize)]
pub struct Document {
    content: String,
    revision: String,
}
#[tauri::command]
pub fn library_read(app: AppHandle, rel: String) -> Result<Document> {
    let base = root(&app)?;
    let _guard = lock(&base)?;
    let p = managed(&base, &rel)?;
    Ok(Document {
        content: decode(&p)?,
        revision: rev(&p)?,
    })
}
fn compressed(dir: &Path, content: &str) -> Result<NamedTempFile> {
    if content.len() > 512 * 1024 * 1024 {
        return Err("Archive exceeds 512 MiB".into());
    }
    let mut tmp = NamedTempFile::new_in(dir).map_err(msg)?;
    let mut gzip = GzEncoder::new(tmp.as_file_mut(), Compression::default());
    gzip.write_all(content.as_bytes()).map_err(msg)?;
    gzip.finish().map_err(msg)?;
    tmp.as_file().sync_all().map_err(msg)?;
    Ok(tmp)
}
#[tauri::command]
pub fn library_write(
    app: AppHandle,
    dir: String,
    stem: String,
    rel: Option<String>,
    expected: Option<String>,
    rename_to: Option<String>,
    content: String,
) -> Result<Entry> {
    let root = root(&app)?;
    let dest = folder(&root, &dir)?;
    let _guard = lock(&root)?;
    if let Some(rel) = rel {
        let p = managed(&root, &rel)?;
        if expected != Some(rev(&p)?) {
            return Err("Refresh and reopen the project".into());
        }
        let parent = p.parent().ok_or("Invalid folder")?;
        let tmp = compressed(parent, &content)?;
        if let Some(name) = rename_to {
            if !valid_name(&name) {
                return Err("Invalid project name".into());
            }
            let new_path = parent.join(format!("{name}.bba"));
            if new_path != p {
                #[cfg(unix)]
                if let Ok(m) = fs::symlink_metadata(&new_path) {
                    use std::os::unix::fs::MetadataExt;
                    let old = fs::metadata(&p).map_err(msg)?;
                    if !m.is_symlink()
                        && m.dev() == old.dev()
                        && m.ino() == old.ino()
                        && m.nlink() == 1
                    {
                        fs::rename(&p, &new_path).map_err(msg)?;
                        if let Err(e) = tmp.persist(&new_path) {
                            fs::rename(&new_path, &p).map_err(msg)?;
                            return Err(msg(e));
                        }
                        return entry(&root, &new_path);
                    }
                }
                tmp.persist_noclobber(&new_path).map_err(|e| {
                    if e.error.kind() == io::ErrorKind::AlreadyExists {
                        "A project with this name already exists".to_owned()
                    } else {
                        msg(e)
                    }
                })?;
                if let Err(e) = fs::remove_file(&p) {
                    fs::remove_file(&new_path).map_err(msg)?;
                    return Err(msg(e));
                }
                return entry(&root, &new_path);
            }
        }
        tmp.persist(&p).map_err(msg)?;
        return entry(&root, &p);
    }
    if !valid_name(&stem) {
        return Err("Invalid project name".into());
    }
    let mut tmp = compressed(&dest, &content)?;
    for n in 1..100000 {
        let file = if n == 1 {
            format!("{stem}.bba")
        } else {
            format!("{stem} ({n}).bba")
        };
        let p = dest.join(file);
        match tmp.persist_noclobber(&p) {
            Ok(_) => return entry(&root, &p),
            Err(e) if e.error.kind() == io::ErrorKind::AlreadyExists => tmp = e.file,
            Err(e) => return Err(msg(e)),
        }
    }
    Err("A project with this name already exists".into())
}
#[tauri::command]
pub fn export_bba(path: String, content: String) -> Result<()> {
    let p = PathBuf::from(path);
    if !p.is_absolute() || !bba(&p) {
        return Err("Use a gzip-compressed .bba project".into());
    }
    compressed(p.parent().ok_or("Invalid folder")?, &content)?
        .persist(p)
        .map_err(msg)?;
    Ok(())
}

// Never fall back to permanent removal if the OS cannot trash a synced file.
#[tauri::command]
pub fn library_trash(app: AppHandle, rel: String, expected: String) -> Result<()> {
    let base = root(&app)?;
    let _guard = lock(&base)?;
    let file = managed(&base, &rel)?;
    if rev(&file)? != expected {
        return Err("Refresh and reopen the project".into());
    }
    #[cfg(target_os = "macos")]
    {
        use trash::macos::{DeleteMethod, TrashContextExtMacos};
        let mut context = trash::TrashContext::new();
        context.set_delete_method(DeleteMethod::NsFileManager);
        context.delete(file).map_err(msg)
    }
    #[cfg(not(target_os = "macos"))]
    trash::delete(file).map_err(msg)
}

#[tauri::command]
pub fn library_move(app: AppHandle, rel: String, dir: String, expected: String) -> Result<Entry> {
    let base = root(&app)?;
    let _guard = lock(&base)?;
    let from = managed(&base, &rel)?;
    let dest = folder(&base, &dir)?.join(from.file_name().ok_or("Invalid project name")?);
    if expected != rev(&from)? {
        return Err("Refresh and reopen the project".into());
    }
    if from != dest {
        #[cfg(target_os = "macos")]
        {
            rename_exclusive(&from, &dest)?;
        }
        #[cfg(not(target_os = "macos"))]
        {
            fs::hard_link(&from, &dest).map_err(msg)?;
            if let Err(e) = fs::remove_file(&from) {
                let _ = fs::remove_file(&dest);
                return Err(msg(e));
            }
        }
    }
    entry(&base, &dest)
}

#[cfg(target_os = "macos")]
fn rename_exclusive(from: &Path, dest: &Path) -> Result<()> {
    use std::{ffi::CString, os::unix::ffi::OsStrExt};
    let a = CString::new(from.as_os_str().as_bytes()).map_err(msg)?;
    let b = CString::new(dest.as_os_str().as_bytes()).map_err(msg)?;
    if unsafe { libc::renamex_np(a.as_ptr(), b.as_ptr(), libc::RENAME_EXCL) } != 0 {
        return Err(msg(io::Error::last_os_error()));
    }
    Ok(())
}
