mod github;
mod glyphs;
mod library;
mod mcp;
mod open_files;

use serde::Serialize;
use std::{
  fs,
  path::Path,
  sync::atomic::{AtomicBool, Ordering},
};
use tauri::Manager;

#[derive(Serialize)]
struct FilePayload {
  path: String,
  name: String,
  ext: String,
  content: String,
}

// Biloba only ever writes trees, projects, datasets and exported figures. Refusing every
// other kind of file means a compromised page cannot overwrite programs, scripts or settings.
pub(crate) const TEXT_EXTENSIONS: &[&str] = &[
  "nwk", "newick", "tree", "trees", "treefile", "tre", "txt", "nex", "nexus", "nxs", "xml", "phyloxml",
  "nexml", "json", "toml", "svg", "csv", "tsv",
];
// zip: a library archive (Library window → Export).
const BINARY_EXTENSIONS: &[&str] = &["png", "jpg", "jpeg", "pdf", "zip"];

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
  let content = fs::read_to_string(&path).map_err(|error| format!("Could not read {path}: {error}"))?;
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

// The window starts hidden (tauri.conf.json), because an empty one would show while the webview
// starts and the page loads. The page asks for it once the interface is drawn.
fn reveal_main_window(app: &tauri::AppHandle) {
  static REVEALED: AtomicBool = AtomicBool::new(false);
  if REVEALED.swap(true, Ordering::SeqCst) {
    return;
  }
  if let Some(window) = app.get_webview_window("main") {
    #[cfg(windows)]
    see_through::end(&window);
    let _ = window.show();
    let _ = window.set_focus();
  }
}

// WebView2 draws nothing in a hidden (or cloaked) window, which would then be empty for a moment
// after it is shown. So on Windows the window is shown at once, but fully transparent, until the
// interface is drawn.
#[cfg(windows)]
mod see_through {
  use tauri::WebviewWindow;
  use windows::Win32::{
    Foundation::COLORREF,
    UI::WindowsAndMessaging::{
      GetWindowLongPtrW, SetLayeredWindowAttributes, SetWindowLongPtrW, ShowWindow, GWL_EXSTYLE, LWA_ALPHA, SW_SHOW,
      WS_EX_LAYERED,
    },
  };

  const LAYERED: isize = WS_EX_LAYERED.0 as isize;

  // Shown with ShowWindow, not window.show(), which would set the window's styles again.
  pub fn start(window: &WebviewWindow) {
    let Ok(hwnd) = window.hwnd() else { return };
    // SAFETY: plain calls on this process's own window.
    unsafe {
      SetWindowLongPtrW(hwnd, GWL_EXSTYLE, GetWindowLongPtrW(hwnd, GWL_EXSTYLE) | LAYERED);
      if SetLayeredWindowAttributes(hwnd, COLORREF(0), 0, LWA_ALPHA).is_ok() {
        let _ = ShowWindow(hwnd, SW_SHOW);
      }
    }
  }

  pub fn end(window: &WebviewWindow) {
    let Ok(hwnd) = window.hwnd() else { return };
    // SAFETY: as above.
    unsafe {
      SetWindowLongPtrW(hwnd, GWL_EXSTYLE, GetWindowLongPtrW(hwnd, GWL_EXSTYLE) & !LAYERED);
    }
  }
}

#[tauri::command]
fn show_main_window(app: tauri::AppHandle) {
  reveal_main_window(&app);
}

// Shows the window anyway when the page takes long (a slow disk, a development build) or fails.
const REVEAL_AT_LATEST: std::time::Duration = std::time::Duration::from_secs(4);

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let builder = tauri::Builder::default();
  // Starting Biloba again (a double-clicked file) hands over to the window that is open. Left out
  // of development builds, which would otherwise hand over to an installed Biloba and quit.
  #[cfg(all(any(windows, target_os = "linux"), not(debug_assertions)))]
  let builder = builder.plugin(tauri_plugin_single_instance::init(open_files::started_again));
  builder
    .plugin(tauri_plugin_dialog::init())
    .manage(mcp::McpState::default())
    .manage(open_files::OpenFiles::from_command_line())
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
      #[cfg(windows)]
      if let Some(window) = app.get_webview_window("main") {
        see_through::start(&window);
      }
      let handle = app.handle().clone();
      std::thread::spawn(move || {
        std::thread::sleep(REVEAL_AT_LATEST);
        reveal_main_window(&handle);
      });
      Ok(())
    })
    .invoke_handler(tauri::generate_handler![
      show_main_window,
      read_file_payloads,
      open_files::take_open_files,
      write_text_file,
      write_binary_file,
      open_project_page,
      glyphs::glyph_outlines,
      github::github_status,
      github::github_device_start,
      github::github_device_poll,
      github::github_sign_out,
      github::github_open_page,
      github::github_repositories,
      github::github_list,
      github::github_read,
      github::github_write,
      library::library_read,
      library::library_write,
      library::library_reveal,
      library::paths_exist,
      library::reveal_file,
      library::file_heads,
      library::dataset_types,
      library::read_library_archive,
      library::library_unpack,
      library::library_backup,
      mcp::mcp_start,
      mcp::mcp_stop,
      mcp::mcp_status,
      mcp::mcp_free_port,
      mcp::mcp_respond
    ])
    .build(tauri::generate_context!())
    .expect("error while building tauri application")
    .run(|_app, _event| {
      #[cfg(target_os = "macos")]
      if let tauri::RunEvent::Opened { urls } = _event {
        open_files::opened(_app, urls);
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
    for name in ["figure.png", "figure.JPG", "figure.pdf", "library.zip"] {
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
