mod github;
mod glyphs;
mod library;
mod mcp;
mod open_files;

use base64::{engine::general_purpose::STANDARD as BASE64, Engine};
use serde::{de::DeserializeOwned, Deserialize, Serialize};
use std::{
  borrow::Cow,
  fs,
  io::{ErrorKind, Write},
  path::Path,
  sync::atomic::{AtomicBool, Ordering},
};
use tauri::{
  ipc::{InvokeBody, Request},
  Manager,
};

#[derive(Serialize)]
struct FilePayload {
  path: String,
  name: String,
  ext: String,
  content: String,
  /// Why the file could not be read (`content` is empty then).
  error: Option<String>,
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

// Writes a file by way of a temporary one beside it, which then takes its place, so that a crash or
// a full disk while writing leaves the previous file as it was.
pub(crate) fn replace_file(path: &Path, bytes: &[u8]) -> Result<(), String> {
  let failed = |error: std::io::Error| format!("Could not write {}: {error}", path.display());
  // Through a link to the file it names, which the rename would otherwise replace.
  let target = fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());
  let permissions = fs::metadata(&target).ok().map(|metadata| metadata.permissions());
  // Renaming would get around the protection on some systems.
  if permissions.as_ref().is_some_and(|permissions| permissions.readonly()) {
    return Err(failed(std::io::Error::new(ErrorKind::PermissionDenied, "the file is read-only")));
  }
  let name = target.file_name().unwrap_or_default().to_string_lossy().into_owned();
  let temporary = target.with_file_name(format!(".{name}.biloba-tmp"));
  let mut file = match fs::File::create(&temporary) {
    Ok(file) => file,
    // A folder where only the file itself may be changed.
    Err(error) if error.kind() == ErrorKind::PermissionDenied => return fs::write(&target, bytes).map_err(failed),
    Err(error) => return Err(failed(error)),
  };
  let written = file.write_all(bytes).and_then(|_| file.sync_all());
  drop(file);
  written
    .and_then(|_| permissions.map_or(Ok(()), |permissions| fs::set_permissions(&temporary, permissions)))
    .and_then(|_| fs::rename(&temporary, &target))
    .map_err(|error| {
      let _ = fs::remove_file(&temporary);
      failed(error)
    })
}

#[tauri::command]
fn read_file_payloads(paths: Vec<String>) -> Vec<FilePayload> {
  paths.into_iter().map(read_file_payload).collect()
}

#[tauri::command]
fn write_text_file(path: String, content: String) -> Result<(), String> {
  check_write_target(&path, TEXT_EXTENSIONS)?;
  replace_file(Path::new(&path), content.as_bytes())
}

#[tauri::command]
fn write_binary_file(request: Request<'_>) -> Result<(), String> {
  #[derive(Deserialize)]
  struct Args {
    path: String,
  }
  let (Args { path }, bytes) = args_and_bytes(&request)?;
  check_write_target(&path, BINARY_EXTENSIONS)?;
  replace_file(Path::new(&path), &bytes)
}

// The arguments and the bytes of a command called with invokeWithBytes (src/desktopApi.js): JSON as
// base64 in a header, and the request's body.
pub(crate) fn args_and_bytes<'a, T: DeserializeOwned>(request: &'a Request<'_>) -> Result<(T, Cow<'a, [u8]>), String> {
  let header = request.headers().get("Biloba-Args").ok_or("The request has no arguments")?;
  decode_args_and_bytes(header.as_bytes(), request.body())
}

fn decode_args_and_bytes<'a, T: DeserializeOwned>(header: &[u8], body: &'a InvokeBody) -> Result<(T, Cow<'a, [u8]>), String> {
  let json = BASE64.decode(header).map_err(|error| format!("Unreadable arguments: {error}"))?;
  let args = serde_json::from_slice(&json).map_err(|error| format!("Unreadable arguments: {error}"))?;
  let bytes = match body {
    InvokeBody::Raw(bytes) => Cow::Borrowed(bytes.as_slice()),
    // Where the webview cannot send raw bytes, Tauri falls back to a JSON list of numbers.
    InvokeBody::Json(value) => {
      Cow::Owned(Vec::deserialize(value).map_err(|error| format!("Unreadable file content: {error}"))?)
    }
  };
  Ok((args, bytes))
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

fn read_file_payload(path: String) -> FilePayload {
  let (content, error) = match fs::read_to_string(&path) {
    Ok(content) => (content, None),
    Err(error) if error.kind() == ErrorKind::InvalidData => {
      (String::new(), Some(format!("Could not read {path}: it is not UTF-8 text. Save it as UTF-8 in a text editor first")))
    }
    Err(error) => (String::new(), Some(format!("Could not read {path}: {error}"))),
  };
  let file_path = Path::new(&path);
  FilePayload {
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
    error,
  }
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

  #[test]
  fn an_unreadable_file_names_itself_and_leaves_the_others() {
    let (good, latin1) = (absolute("biloba-good.nwk"), absolute("biloba-latin1.nwk"));
    fs::write(&good, "(a,b);").unwrap();
    fs::write(&latin1, b"(M\xfcller,b);").unwrap();
    let files = read_file_payloads(vec![latin1.clone(), absolute("biloba-missing.nwk"), good.clone()]);
    assert!(files[0].error.as_ref().is_some_and(|error| error.contains("biloba-latin1.nwk") && error.contains("UTF-8")));
    assert!(files[1].error.is_some());
    assert_eq!((files[2].content.as_str(), files[2].error.is_none()), ("(a,b);", true));
    fs::remove_file(good).unwrap();
    fs::remove_file(latin1).unwrap();
  }

  #[test]
  fn arguments_come_in_a_header_and_bytes_raw_or_as_a_list() {
    let header = BASE64.encode(r#"{"path":"D:\\树\\é.png"}"#);
    for body in [InvokeBody::Raw(vec![0, 255]), InvokeBody::Json(serde_json::json!([0, 255]))] {
      let (args, bytes) = decode_args_and_bytes::<serde_json::Value>(header.as_bytes(), &body).unwrap();
      assert_eq!(args["path"], "D:\\树\\é.png");
      assert_eq!(&*bytes, [0, 255]);
    }
    assert!(decode_args_and_bytes::<serde_json::Value>(b"?", &InvokeBody::Raw(vec![])).is_err());
    assert!(decode_args_and_bytes::<serde_json::Value>(header.as_bytes(), &InvokeBody::default()).is_err());
  }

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
  fn replaces_a_file_and_leaves_no_temporary_one() {
    let dir = std::env::temp_dir().join(format!("biloba-replace-test-{}", std::process::id()));
    fs::create_dir_all(&dir).unwrap();
    let path = dir.join("tree.nwk");
    replace_file(&path, b"(a,b);").unwrap();
    replace_file(&path, b"(a,c);").unwrap();
    assert_eq!(fs::read_to_string(&path).unwrap(), "(a,c);");
    assert_eq!(fs::read_dir(&dir).unwrap().count(), 1);
    fs::remove_dir_all(&dir).unwrap();
  }

  #[test]
  fn a_read_only_file_is_not_replaced() {
    let dir = std::env::temp_dir().join(format!("biloba-replace-fail-test-{}", std::process::id()));
    fs::create_dir_all(&dir).unwrap();
    let path = dir.join("locked.nwk");
    fs::write(&path, "(a,b);").unwrap();
    let mut permissions = fs::metadata(&path).unwrap().permissions();
    permissions.set_readonly(true);
    fs::set_permissions(&path, permissions.clone()).unwrap();
    assert!(replace_file(&path, b"(a,c);").is_err());
    assert_eq!(fs::read_to_string(&path).unwrap(), "(a,b);");
    #[allow(clippy::permissions_set_readonly_false)]
    permissions.set_readonly(false);
    fs::set_permissions(&path, permissions).unwrap();
    fs::remove_dir_all(&dir).unwrap();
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
