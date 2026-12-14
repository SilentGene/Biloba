mod ale;
mod dating;
mod finder;
mod tree_library;
mod github;
mod mcp;

use serde::Serialize;
use std::{fs, path::Path};

#[derive(Serialize)]
struct FilePayload {
  path: String,
  name: String,
  ext: String,
  content: String,
}

// Biloba only ever writes trees, projects, datasets and exported figures. Refusing every
// other kind of file means a compromised page cannot overwrite programs, scripts or settings.
const TEXT_EXTENSIONS: &[&str] = &[
  "nwk", "newick", "tree", "trees", "treefile", "tre", "txt", "nex", "nexus", "nxs", "xml", "phyloxml",
  "nexml", "json", "toml", "biloba", "svg", "csv", "tsv",
];
const BINARY_EXTENSIONS: &[&str] = &["png", "jpg", "jpeg", "pdf"];

fn check_write_target(path: &str, allowed: &[&str]) -> Result<(), String> {
  let file_path = Path::new(path);
  if !file_path.is_absolute() {
    return Err(format!("Refusing to write {path}: not a full file path"));
  }
  if file_path.is_dir() {
    return Err(format!("Refusing to write {path}: it is a folder"));
  }
  let ext = file_path
    .extension()
    .and_then(|ext| ext.to_str())
    .map(|ext| ext.to_lowercase())
    .unwrap_or_default();
  if !allowed.contains(&ext.as_str()) {
    return Err(format!("Refusing to write {path}: Biloba does not save .{ext} files"));
  }
  Ok(())
}

#[tauri::command]
fn read_file_payloads(paths: Vec<String>) -> Result<Vec<FilePayload>, String> {
  paths.into_iter().map(read_file_payload).collect()
}

#[tauri::command]
fn write_text_file(path: String, content: String) -> Result<(), String> {
  check_write_target(&path, TEXT_EXTENSIONS)?;
  fs::write(&path, content).map_err(|error| format!("Could not write {path}: {error}"))
}

#[tauri::command]
fn write_binary_file(path: String, bytes: Vec<u8>) -> Result<(), String> {
  check_write_target(&path, BINARY_EXTENSIONS)?;
  fs::write(&path, bytes).map_err(|error| format!("Could not write {path}: {error}"))
}

// Opens only Biloba's own web pages in the user's browser; the page cannot choose another address.
#[tauri::command]
fn open_project_page(page: String) -> Result<(), String> {
  let url = match page.as_str() {
    "repository" => "https://github.com/SilentGene/Biloba",
    "documentation" => "https://silentgene.github.io/Biloba/docs/",
    "documentation-zh" => "https://silentgene.github.io/Biloba/docs/zh_CN/",
    _ => return Err(format!("Unknown page: {page}")),
  };
  tauri_plugin_opener::open_url(url, None::<&str>).map_err(|error| format!("Could not open the browser: {error}"))
}

fn read_file_payload(path: String) -> Result<FilePayload, String> {
  let content = if Path::new(&path).extension().and_then(|v|v.to_str()).is_some_and(|v|v.eq_ignore_ascii_case("bba")) {
    tree_library::decode(Path::new(&path))?
  } else {fs::read_to_string(&path).map_err(|error| format!("Could not read {path}: {error}"))?};
  let file_path = Path::new(&path);
  Ok(FilePayload {
    name: file_path
      .file_name()
      .and_then(|name| name.to_str())
      .unwrap_or(&path)
      .to_string(),
    ext: file_path
      .extension()
      .and_then(|ext| ext.to_str())
      .map(|ext| format!(".{}", ext.to_lowercase()))
      .unwrap_or_default(),
    path,
    content,
  })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_dialog::init())
    .manage(ale::AleState::default())
    .manage(dating::DatingState::default())
    .manage(finder::OpenFiles::default())
    .manage(mcp::McpState::default())
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      // In-app updates: the updater reads latest.json from the newest GitHub release
      // (plugins.updater in tauri.conf.json) and checks its signature; process relaunches the
      // app after an update is installed.
      #[cfg(desktop)]
      {
        app.handle().plugin(tauri_plugin_updater::Builder::new().build())?;
        app.handle().plugin(tauri_plugin_process::init())?;
      }
      Ok(())
    })
    .invoke_handler(tauri::generate_handler![
      dating::run_dating, dating::cancel_dating, dating::show_dating,
      ale::select_ale, ale::run_ale, ale::cancel_ale,
      tree_library::library_root, tree_library::library_set_root, tree_library::library_list, tree_library::library_mkdir,
      tree_library::library_trash, tree_library::library_move, tree_library::library_read, tree_library::library_write, tree_library::export_bba,
      finder::take_open_files, read_file_payloads,
      write_text_file,
      write_binary_file,
      open_project_page,
      github::github_status,
      github::github_device_start,
      github::github_device_poll,
      github::github_sign_out,
      github::github_open_page,
      github::github_repositories,
      github::github_list,
      github::github_read,
      github::github_write,
      mcp::mcp_start,
      mcp::mcp_stop,
      mcp::mcp_status,
      mcp::mcp_respond
    ])
    .build(tauri::generate_context!())
    .expect("error while building tauri application")
    .run(|_app, _event| {
      #[cfg(target_os = "macos")]
      if let tauri::RunEvent::Opened { urls } = _event {
        finder::opened(_app, urls);
      }
    });
}

#[cfg(test)]
mod tests {
  use super::*;

  fn absolute(name: &str) -> String {
    std::env::temp_dir().join(name).to_string_lossy().into_owned()
  }

  #[test]
  fn allows_the_files_biloba_saves() {
    for name in ["tree.nwk", "project.biloba.toml", "trees.NEX", "figure.svg", "data.tsv"] {
      assert!(check_write_target(&absolute(name), TEXT_EXTENSIONS).is_ok(), "{name}");
    }
    for name in ["figure.png", "figure.JPG", "figure.pdf"] {
      assert!(check_write_target(&absolute(name), BINARY_EXTENSIONS).is_ok(), "{name}");
    }
  }

  #[test]
  fn refuses_other_files() {
    for name in ["run.exe", "startup.bat", "profile.ps1", "library.dll", ".bashrc", "noextension"] {
      assert!(check_write_target(&absolute(name), TEXT_EXTENSIONS).is_err(), "{name}");
    }
    assert!(check_write_target(&absolute("figure.png"), TEXT_EXTENSIONS).is_err());
    assert!(check_write_target(&absolute("tree.nwk"), BINARY_EXTENSIONS).is_err());
  }

  #[test]
  fn refuses_relative_paths_and_folders() {
    assert!(check_write_target("tree.nwk", TEXT_EXTENSIONS).is_err());
    let folder = std::env::temp_dir().join("biloba-test-folder.nwk");
    fs::create_dir_all(&folder).unwrap();
    assert!(check_write_target(&folder.to_string_lossy(), TEXT_EXTENSIONS).is_err());
    fs::remove_dir_all(&folder).unwrap();
  }
}
