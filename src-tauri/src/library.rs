// The tree library (src/io/library.js): the user's collections, kept as library.json in the
// app's config folder. The page reads and writes only this one file through these commands and
// never names its path, so they cannot be used to write anywhere else. The exceptions:
// library_unpack writes an imported library archive only into a new folder it makes, and
// library_backup writes an automatic backup zip (and removes older ones) in a folder the user
// picked, touching only files named as automatic backups.

use serde::{Deserialize, Serialize};
use std::{
  fs,
  io::{BufRead, BufReader, Read},
  path::{Path, PathBuf},
  time::{SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Manager};

const FILE_NAME: &str = "library.json";
// How much of a file the Library's search reads for a project's notes.
const HEAD_BYTES: u64 = 64 * 1024;

#[derive(Serialize, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LibraryRead {
  // Where library.json is (shown in the Library window), whether or not it exists yet.
  path: String,
  // Its text, or None when there is none yet.
  content: Option<String>,
  // Where an unreadable library.json was moved to, so that it is not overwritten.
  set_aside: Option<String>,
}

fn library_dir(app: &AppHandle) -> Result<PathBuf, String> {
  app
    .path()
    .app_config_dir()
    .map_err(|error| format!("Could not find the app's settings folder: {error}"))
}

fn is_json(text: &str) -> bool {
  serde_json::from_str::<serde_json::Value>(text).is_ok()
}

// A file that is not JSON (edited by hand, or cut short) is renamed to
// library-unreadable-<seconds>.json rather than replaced by an empty library.
fn read_library_at(dir: &Path) -> Result<LibraryRead, String> {
  let path = dir.join(FILE_NAME);
  let shown = path.to_string_lossy().into_owned();
  let text = match fs::read_to_string(&path) {
    Ok(text) => text,
    Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
      return Ok(LibraryRead { path: shown, content: None, set_aside: None })
    }
    Err(error) => return Err(format!("Could not read {shown}: {error}")),
  };
  if text.trim().is_empty() || is_json(&text) {
    return Ok(LibraryRead { path: shown, content: Some(text), set_aside: None });
  }
  let seconds = SystemTime::now().duration_since(UNIX_EPOCH).map(|time| time.as_secs()).unwrap_or(0);
  let aside = dir.join(format!("library-unreadable-{seconds}.json"));
  fs::rename(&path, &aside).map_err(|error| format!("Could not move the unreadable {shown} aside: {error}"))?;
  Ok(LibraryRead { path: shown, content: None, set_aside: Some(aside.to_string_lossy().into_owned()) })
}

// Writes a temporary file first and then renames it over library.json, so a crash while
// writing leaves the previous library in place.
fn write_library_at(dir: &Path, content: &str) -> Result<(), String> {
  if !is_json(content) {
    return Err("Refusing to save the library: it is not JSON".to_string());
  }
  fs::create_dir_all(dir).map_err(|error| format!("Could not create {}: {error}", dir.display()))?;
  let path = dir.join(FILE_NAME);
  let temporary = dir.join(format!("{FILE_NAME}.tmp"));
  fs::write(&temporary, content).map_err(|error| format!("Could not write {}: {error}", temporary.display()))?;
  fs::rename(&temporary, &path).map_err(|error| format!("Could not write {}: {error}", path.display()))
}

#[tauri::command]
pub fn library_read(app: AppHandle) -> Result<LibraryRead, String> {
  read_library_at(&library_dir(&app)?)
}

#[tauri::command]
pub fn library_write(app: AppHandle, content: String) -> Result<(), String> {
  write_library_at(&library_dir(&app)?, &content)
}

// Shows library.json in the system's file manager, or its folder while the file does not exist yet.
#[tauri::command]
pub fn library_reveal(app: AppHandle) -> Result<(), String> {
  let dir = library_dir(&app)?;
  let path = dir.join(FILE_NAME);
  if path.is_file() {
    return tauri_plugin_opener::reveal_item_in_dir(&path)
      .map_err(|error| format!("Could not show {}: {error}", path.display()));
  }
  fs::create_dir_all(&dir).map_err(|error| format!("Could not create {}: {error}", dir.display()))?;
  tauri_plugin_opener::open_path(&dir, None::<&str>).map_err(|error| format!("Could not open {}: {error}", dir.display()))
}

// Which of the given local files exist, so the Library window can mark the ones that were
// moved or deleted. (The page can already read any file, so this tells it nothing new.)
#[tauri::command]
pub fn paths_exist(paths: Vec<String>) -> Vec<bool> {
  paths.iter().map(|path| Path::new(path).is_file()).collect()
}

// Shows a file of the library (Recent or a collection) selected in the system's file manager.
// Only an absolute path, and only a file or, when the file is gone, the folder it was in:
// nothing else is opened, so this cannot start a program.
#[tauri::command]
pub fn reveal_file(path: String) -> Result<(), String> {
  let file = Path::new(&path);
  if !file.is_absolute() {
    return Err(format!("Not an absolute path: {path}"));
  }
  if file.is_file() {
    return tauri_plugin_opener::reveal_item_in_dir(file).map_err(|error| format!("Could not show {path}: {error}"));
  }
  match file.parent() {
    Some(dir) if dir.is_dir() => {
      tauri_plugin_opener::open_path(dir, None::<&str>).map_err(|error| format!("Could not open {}: {error}", dir.display()))
    }
    _ => Err(format!("Neither {path} nor its folder exists")),
  }
}

// A file of the library and, if it was scanned before, its modified time then.
#[derive(Deserialize)]
pub struct KnownFile {
  path: String,
  modified: Option<u64>,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct DatasetScan {
  // When the file last changed, in milliseconds since 1970.
  modified: u64,
  // The type of each dataset, in the order of the file; None when the file has not changed since
  // the modified time it was asked with.
  types: Option<Vec<String>>,
}

// The dataset types of each project, for the Library's dataset column: the `[[dataset.<type>]]`
// headers of the file, which is read line by line and not sent to the page. A file that has not
// changed since it was last scanned is not read again. None for a file that cannot be read. Runs
// off the main thread, as a library of large projects takes a while.
#[tauri::command(async)]
pub fn dataset_types(files: Vec<KnownFile>) -> Vec<Option<DatasetScan>> {
  files.iter().map(|file| scan_dataset_types(Path::new(&file.path), file.modified)).collect()
}

fn scan_dataset_types(path: &Path, known: Option<u64>) -> Option<DatasetScan> {
  if !path.is_absolute() || !path.is_file() {
    return None;
  }
  let modified = fs::metadata(path).ok()?.modified().ok()?.duration_since(UNIX_EPOCH).ok()?.as_millis() as u64;
  if known == Some(modified) {
    return Some(DatasetScan { modified, types: None });
  }
  let mut types = Vec::new();
  for line in BufReader::new(fs::File::open(path).ok()?).split(b'\n') {
    let line = line.ok()?;
    let start = line.iter().position(|byte| !byte.is_ascii_whitespace()).unwrap_or(line.len());
    let Some(rest) = line[start..].strip_prefix(b"[[dataset.") else { continue };
    let rest = String::from_utf8_lossy(rest);
    if let Some(end) = rest.find("]]") {
      types.push(rest[..end].trim().trim_matches(|c| c == '"' || c == '\'').to_string());
    }
  }
  Some(DatasetScan { modified, types: Some(types) })
}

// The start of each file, for the Library's search of project notes: notes are a project's only
// top-level key, so they come before its tables. Reading stops before `[trees]`, the first table
// Biloba writes, or after 64 KiB, so a project with a large tree is not read whole. None for a
// file that cannot be read. (The page can already read any file, so this tells it nothing new.)
#[tauri::command(async)]
pub fn file_heads(paths: Vec<String>) -> Vec<Option<String>> {
  paths.iter().map(|path| file_head(Path::new(path))).collect()
}

fn file_head(path: &Path) -> Option<String> {
  if !path.is_absolute() || !path.is_file() {
    return None;
  }
  let mut reader = BufReader::new(fs::File::open(path).ok()?.take(HEAD_BYTES));
  let mut head = Vec::new();
  let mut line = Vec::new();
  loop {
    line.clear();
    if reader.read_until(b'\n', &mut line).ok()? == 0 || String::from_utf8_lossy(&line).trim() == "[trees]" {
      break;
    }
    head.extend_from_slice(&line);
  }
  Some(String::from_utf8_lossy(&head).into_owned())
}

// The bytes of a library archive the user picked (Library window → Import), sent to the page as
// they are rather than as a JSON list of numbers. Only .zip files. (The page can already read
// any text file, so this tells it nothing new.)
#[tauri::command(async)]
pub fn read_library_archive(path: String) -> Result<tauri::ipc::Response, String> {
  let file = Path::new(&path);
  let is_zip = file.extension().and_then(|ext| ext.to_str()).is_some_and(|ext| ext.eq_ignore_ascii_case("zip"));
  if !file.is_absolute() || !is_zip {
    return Err(format!("Not a full path to a .zip file: {path}"));
  }
  fs::read(file).map(tauri::ipc::Response::new).map_err(|error| format!("Could not read {path}: {error}"))
}

#[derive(Deserialize)]
pub struct UnpackFile {
  name: String,
  content: String,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct Unpacked {
  // The folder that was made.
  folder: String,
  // Where each file was written, in the order given.
  paths: Vec<String>,
}

// "tree.nwk" → "tree (2).nwk".
fn numbered(name: &str, number: usize) -> String {
  match name.rfind('.') {
    Some(dot) if dot > 0 => format!("{} ({number}){}", &name[..dot], &name[dot..]),
    _ => format!("{name} ({number})"),
  }
}

// Only a plain file name: no folders, nothing that climbs out of the folder, no characters that
// Windows refuses.
fn plain_file_name(name: &str) -> Option<String> {
  let name = name.trim();
  let bad = |c: char| c.is_control() || matches!(c, '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|');
  if name.is_empty() || name == "." || name == ".." || name.chars().any(bad) || name.ends_with('.') {
    return None;
  }
  Some(name.to_string())
}

// Writes the trees of an imported library archive into a new folder `folder_name` (or
// "folder_name (2)", … when that exists) in `parent`, a folder the user picked. Nothing that
// exists is overwritten, as the folder is new. A file whose extension Biloba does not save gets
// ".txt" added, as write_text_file refuses those (so this cannot plant a program either).
fn unpack_at(parent: &Path, folder_name: &str, files: &[UnpackFile]) -> Result<Unpacked, String> {
  if !parent.is_absolute() || !parent.is_dir() {
    return Err(format!("Not a folder: {}", parent.display()));
  }
  let folder_name = plain_file_name(folder_name).unwrap_or_else(|| "Biloba library".to_string());
  let mut folder = parent.join(&folder_name);
  let mut number = 2;
  loop {
    match fs::create_dir(&folder) {
      Ok(()) => break,
      Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists && number < 1000 => {
        folder = parent.join(numbered(&folder_name, number));
        number += 1;
      }
      Err(error) => return Err(format!("Could not create {}: {error}", folder.display())),
    }
  }
  let mut paths = Vec::with_capacity(files.len());
  for file in files {
    let name = plain_file_name(&file.name).ok_or_else(|| format!("Not a file name: {}", file.name))?;
    let ext = Path::new(&name).extension().and_then(|ext| ext.to_str()).map(|ext| ext.to_lowercase()).unwrap_or_default();
    let name = if crate::TEXT_EXTENSIONS.contains(&ext.as_str()) { name } else { format!("{name}.txt") };
    let mut path = folder.join(&name);
    let mut number = 2;
    let mut output = loop {
      match fs::OpenOptions::new().write(true).create_new(true).open(&path) {
        Ok(output) => break output,
        Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists && number < 1000 => {
          path = folder.join(numbered(&name, number));
          number += 1;
        }
        Err(error) => return Err(format!("Could not write {}: {error}", path.display())),
      }
    };
    std::io::Write::write_all(&mut output, file.content.as_bytes())
      .map_err(|error| format!("Could not write {}: {error}", path.display()))?;
    paths.push(path.to_string_lossy().into_owned());
  }
  Ok(Unpacked { folder: folder.to_string_lossy().into_owned(), paths })
}

#[tauri::command(async)]
pub fn library_unpack(parent: String, folder: String, files: Vec<UnpackFile>) -> Result<Unpacked, String> {
  unpack_at(Path::new(&parent), &folder, &files)
}

const BACKUP_PREFIX: &str = "Biloba_library_backup_";

// "Biloba_library_backup_YYYY-MM-DD.zip", or with " (n)" before ".zip": the only files that
// library_backup writes or removes.
fn is_backup_name(name: &str) -> bool {
  let Some(rest) = name.strip_prefix(BACKUP_PREFIX).and_then(|rest| rest.strip_suffix(".zip")) else {
    return false;
  };
  let (date, tail) = rest.split_at(rest.len().min(10));
  let date_ok = date.len() == 10
    && date.char_indices().all(|(index, c)| if index == 4 || index == 7 { c == '-' } else { c.is_ascii_digit() });
  let tail_ok = tail.is_empty()
    || tail.strip_prefix(" (").and_then(|tail| tail.strip_suffix(')')).is_some_and(|n| !n.is_empty() && n.chars().all(|c| c.is_ascii_digit()));
  date_ok && tail_ok
}

// Writes an automatic backup `name` into `folder` (numbered when that name is taken; nothing is
// overwritten), then removes the oldest automatic backups there beyond `keep` (0: keeps all).
// Resolves to the path written.
fn backup_at(folder: &Path, name: &str, bytes: &[u8], keep: usize) -> Result<String, String> {
  if !folder.is_absolute() || !folder.is_dir() {
    return Err(format!("The backup folder does not exist: {}", folder.display()));
  }
  if !is_backup_name(name) {
    return Err(format!("Not a backup file name: {name}"));
  }
  let mut path = folder.join(name);
  let mut number = 2;
  let mut output = loop {
    match fs::OpenOptions::new().write(true).create_new(true).open(&path) {
      Ok(output) => break output,
      Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists && number < 1000 => {
        path = folder.join(numbered(name, number));
        number += 1;
      }
      Err(error) => return Err(format!("Could not write {}: {error}", path.display())),
    }
  };
  std::io::Write::write_all(&mut output, bytes).map_err(|error| format!("Could not write {}: {error}", path.display()))?;
  drop(output);
  if keep > 0 {
    let mut backups: Vec<(SystemTime, PathBuf)> = fs::read_dir(folder)
      .map_err(|error| format!("Could not read {}: {error}", folder.display()))?
      .filter_map(Result::ok)
      .filter(|entry| entry.file_type().is_ok_and(|kind| kind.is_file()))
      .filter(|entry| entry.file_name().to_str().is_some_and(is_backup_name))
      .map(|entry| (entry.metadata().and_then(|meta| meta.modified()).unwrap_or(UNIX_EPOCH), entry.path()))
      .collect();
    // Newest first; the one just written is always kept.
    backups.sort_by(|a, b| b.0.cmp(&a.0).then_with(|| b.1.cmp(&a.1)));
    for (_, old) in backups.into_iter().filter(|(_, other)| other != &path).skip(keep - 1) {
      let _ = fs::remove_file(old);
    }
  }
  Ok(path.to_string_lossy().into_owned())
}

#[tauri::command(async)]
pub fn library_backup(folder: String, name: String, bytes: Vec<u8>, keep: usize) -> Result<String, String> {
  backup_at(Path::new(&folder), &name, &bytes, keep)
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn unpacks_into_a_new_folder_without_overwriting() {
    let dir = temporary_dir("unpack");
    fs::create_dir_all(dir.join("Biloba_library")).unwrap();
    let files = vec![
      UnpackFile { name: "tree.nwk".into(), content: "(a,b);".into() },
      UnpackFile { name: "run.exe".into(), content: "x".into() },
      UnpackFile { name: "TREE.nwk".into(), content: "(c,d);".into() },
    ];
    let unpacked = unpack_at(&dir, "Biloba_library", &files).unwrap();
    assert!(unpacked.folder.ends_with("Biloba_library (2)"));
    assert!(unpacked.paths[0].ends_with("tree.nwk"));
    assert!(unpacked.paths[1].ends_with("run.exe.txt"));
    assert_eq!(fs::read_to_string(&unpacked.paths[0]).unwrap(), "(a,b);");
    assert_eq!(fs::read_to_string(&unpacked.paths[2]).unwrap(), "(c,d);");
    let bad = vec![UnpackFile { name: "../escape.nwk".into(), content: String::new() }];
    assert!(unpack_at(&dir, "other", &bad).is_err());
    assert!(unpack_at(Path::new("relative"), "x", &[]).is_err());
    fs::remove_dir_all(&dir).unwrap();
  }

  #[test]
  fn backs_up_and_removes_only_older_automatic_backups() {
    let dir = temporary_dir("backup");
    fs::create_dir_all(&dir).unwrap();
    fs::write(dir.join("Biloba_library_2026-01-01.zip"), "manual").unwrap();
    fs::write(dir.join("notes.zip"), "other").unwrap();
    let name = "Biloba_library_backup_2026-12-21.zip";
    let first = backup_at(&dir, name, b"one", 2).unwrap();
    std::thread::sleep(std::time::Duration::from_millis(20));
    let second = backup_at(&dir, name, b"two", 2).unwrap();
    assert!(second.ends_with("Biloba_library_backup_2026-12-21 (2).zip"));
    std::thread::sleep(std::time::Duration::from_millis(20));
    let third = backup_at(&dir, name, b"three", 2).unwrap();
    assert!(!Path::new(&first).exists(), "the oldest automatic backup is removed");
    assert!(Path::new(&second).exists() && Path::new(&third).exists());
    assert!(dir.join("Biloba_library_2026-01-01.zip").exists() && dir.join("notes.zip").exists());
    assert!(backup_at(&dir, "../escape.zip", b"x", 0).is_err());
    assert!(backup_at(&dir, "notes.zip", b"x", 0).is_err());
    assert!(backup_at(Path::new("relative"), name, b"x", 0).is_err());
    assert!(is_backup_name("Biloba_library_backup_2026-12-21 (12).zip"));
    assert!(!is_backup_name("Biloba_library_backup_2026-12-21 (x).zip"));
    fs::remove_dir_all(&dir).unwrap();
  }

  fn temporary_dir(name: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("biloba-library-test-{name}-{}", std::process::id()));
    let _ = fs::remove_dir_all(&dir);
    dir
  }

  #[test]
  fn a_missing_library_reads_as_none_and_is_created_on_write() {
    let dir = temporary_dir("create");
    let read = read_library_at(&dir).unwrap();
    assert_eq!(read.content, None);
    assert_eq!(read.set_aside, None);
    assert!(read.path.ends_with(FILE_NAME));

    write_library_at(&dir, "{\"collections\":[]}").unwrap();
    assert_eq!(read_library_at(&dir).unwrap().content.as_deref(), Some("{\"collections\":[]}"));
    write_library_at(&dir, "{\"collections\":[{\"name\":\"Paper\"}]}").unwrap();
    assert_eq!(read_library_at(&dir).unwrap().content.as_deref(), Some("{\"collections\":[{\"name\":\"Paper\"}]}"));
    assert!(!dir.join(format!("{FILE_NAME}.tmp")).exists());
    fs::remove_dir_all(&dir).unwrap();
  }

  #[test]
  fn refuses_to_write_text_that_is_not_json() {
    let dir = temporary_dir("refuse");
    write_library_at(&dir, "{\"collections\":[]}").unwrap();
    assert!(write_library_at(&dir, "not json").is_err());
    assert_eq!(read_library_at(&dir).unwrap().content.as_deref(), Some("{\"collections\":[]}"));
    fs::remove_dir_all(&dir).unwrap();
  }

  #[test]
  fn an_unreadable_library_is_set_aside_not_lost() {
    let dir = temporary_dir("aside");
    fs::create_dir_all(&dir).unwrap();
    fs::write(dir.join(FILE_NAME), "{ \"collections\": [ cut short").unwrap();
    let read = read_library_at(&dir).unwrap();
    assert_eq!(read.content, None);
    let aside = read.set_aside.expect("set aside");
    assert_eq!(fs::read_to_string(&aside).unwrap(), "{ \"collections\": [ cut short");
    assert!(!dir.join(FILE_NAME).exists());
    fs::remove_dir_all(&dir).unwrap();
  }

  #[test]
  fn reveals_only_absolute_paths_that_exist() {
    assert!(reveal_file("trees/tree.nwk".into()).unwrap_err().starts_with("Not an absolute path"));
    let dir = temporary_dir("reveal");
    let gone = dir.join("no-folder").join("tree.nwk");
    assert!(reveal_file(gone.to_string_lossy().into_owned()).unwrap_err().starts_with("Neither"));
  }

  #[test]
  fn reads_a_project_up_to_its_trees() {
    let dir = temporary_dir("heads");
    fs::create_dir_all(&dir).unwrap();
    let project = dir.join("project.toml");
    fs::write(&project, "notes = '''\nCyanobacteria [draft]\n'''\n\n[trees]\ntree = '(a,b);'\n").unwrap();
    let heads = file_heads(vec![
      project.to_string_lossy().into_owned(),
      dir.join("gone.toml").to_string_lossy().into_owned(),
      "project.toml".into(),
    ]);
    assert_eq!(heads, vec![Some("notes = '''\nCyanobacteria [draft]\n'''\n\n".to_string()), None, None]);
    fs::remove_dir_all(&dir).unwrap();
  }

  #[test]
  fn finds_the_dataset_types_of_a_project_and_skips_it_when_unchanged() {
    let dir = temporary_dir("types");
    fs::create_dir_all(&dir).unwrap();
    let project = dir.join("project.toml");
    let text = "notes = '[[dataset.fake]] in a note'\n[trees]\ntree = '(a,b);'\n\n[[dataset.heatmap]]\nname = 'A'\n  [[dataset.MSA]] # aligned\n[[dataset.heatmap]]\n# [[dataset.bar]]\n";
    fs::write(&project, text).unwrap();
    let path = project.to_string_lossy().into_owned();
    let [first] = dataset_types(vec![KnownFile { path: path.clone(), modified: None }]).try_into().unwrap();
    let first = first.expect("scanned");
    assert_eq!(first.types, Some(vec!["heatmap".to_string(), "MSA".to_string(), "heatmap".to_string()]));
    let [again] = dataset_types(vec![KnownFile { path, modified: Some(first.modified) }]).try_into().unwrap();
    assert_eq!(again, Some(DatasetScan { modified: first.modified, types: None }));
    let gone = dataset_types(vec![KnownFile { path: dir.join("gone.toml").to_string_lossy().into_owned(), modified: None }]);
    assert_eq!(gone, vec![None]);
    fs::remove_dir_all(&dir).unwrap();
  }

  #[test]
  fn tells_which_files_exist() {
    let dir = temporary_dir("exist");
    fs::create_dir_all(&dir).unwrap();
    let file = dir.join("tree.nwk");
    fs::write(&file, "(a,b);").unwrap();
    let paths = vec![
      file.to_string_lossy().into_owned(),
      dir.join("gone.nwk").to_string_lossy().into_owned(),
      dir.to_string_lossy().into_owned(),
    ];
    assert_eq!(paths_exist(paths), vec![true, false, false]);
    fs::remove_dir_all(&dir).unwrap();
  }
}
