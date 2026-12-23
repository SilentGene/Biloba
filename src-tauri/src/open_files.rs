// Files the system asks Biloba to open: double-clicked in the file manager, "Open with", or
// named on the command line. Windows and Linux start the program with the paths as arguments
// (while Biloba runs, tauri-plugin-single-instance passes them to the open window); macOS sends
// an event. The paths wait here until the page takes them, because they can arrive before it
// has loaded.
use std::{
  ffi::OsString,
  path::{Path, PathBuf},
  sync::Mutex,
};
use tauri::{AppHandle, Emitter, Manager, State};

const EVENT: &str = "open-files";

#[derive(Default)]
pub struct OpenFiles(Mutex<Vec<String>>);

impl OpenFiles {
  // The files this process was started with.
  pub fn from_command_line() -> Self {
    let files = OpenFiles::default();
    files.add(files_in_arguments(std::env::args_os().skip(1), &std::env::current_dir().unwrap_or_default()));
    files
  }

  fn add(&self, paths: Vec<PathBuf>) {
    let mut waiting = self.0.lock().unwrap_or_else(|error| error.into_inner());
    for path in paths {
      let path = path.to_string_lossy().into_owned();
      if !waiting.contains(&path) {
        waiting.push(path);
      }
    }
  }

  fn take(&self) -> Vec<String> {
    std::mem::take(&mut *self.0.lock().unwrap_or_else(|error| error.into_inner()))
  }
}

// The existing files among command line arguments (without the program's own name), as full paths.
fn files_in_arguments(arguments: impl IntoIterator<Item = OsString>, folder: &Path) -> Vec<PathBuf> {
  arguments
    .into_iter()
    .filter(|argument| !argument.to_string_lossy().starts_with('-'))
    // Collecting the components also drops "./" and mixed separators.
    .map(|argument| folder.join(argument).components().collect::<PathBuf>())
    .filter(|path| path.is_file())
    .collect()
}

// Gives files to the running window and brings it to the front.
fn open(app: &AppHandle, paths: Vec<PathBuf>) {
  if let Some(window) = app.get_webview_window("main") {
    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
  }
  if paths.is_empty() {
    return;
  }
  app.state::<OpenFiles>().add(paths);
  let _ = app.emit(EVENT, ());
}

// Biloba was started again while it is running (Windows and Linux).
#[cfg(any(windows, target_os = "linux"))]
#[cfg_attr(debug_assertions, allow(dead_code))]
pub fn started_again(app: &AppHandle, arguments: Vec<String>, folder: String) {
  let arguments = arguments.into_iter().skip(1).map(OsString::from);
  open(app, files_in_arguments(arguments, Path::new(&folder)));
}

// Finder asked to open files, at launch or later (macOS).
#[cfg(target_os = "macos")]
pub fn opened(app: &AppHandle, urls: Vec<tauri::Url>) {
  open(app, urls.iter().filter_map(|url| url.to_file_path().ok()).filter(|path| path.is_file()).collect());
}

// The waiting paths; each is given out once.
#[tauri::command]
pub fn take_open_files(files: State<'_, OpenFiles>) -> Vec<String> {
  files.take()
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn finds_the_files_among_the_arguments() {
    let folder = std::env::temp_dir().join("biloba-open-files-test");
    std::fs::create_dir_all(folder.join("sub")).unwrap();
    let tree = folder.join("my tree.nwk");
    let other = folder.join("sub").join("树.nex");
    std::fs::write(&tree, "(a,b);").unwrap();
    std::fs::write(&other, "#NEXUS").unwrap();

    let arguments = ["--flag", "my tree.nwk", "./sub/树.nex", "sub", "missing.nwk", ""].map(OsString::from);
    assert_eq!(files_in_arguments(arguments, &folder), vec![tree.clone(), other]);
    // A full path does not depend on the folder.
    assert_eq!(files_in_arguments([tree.clone().into_os_string()], Path::new("elsewhere")), vec![tree]);
    std::fs::remove_dir_all(&folder).unwrap();
  }

  #[test]
  fn gives_each_path_out_once() {
    let files = OpenFiles::default();
    files.add(vec!["a.nwk".into(), "b.nwk".into()]);
    files.add(vec!["a.nwk".into()]);
    assert_eq!(files.take(), ["a.nwk", "b.nwk"]);
    assert!(files.take().is_empty());
  }
}
