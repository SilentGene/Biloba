// Finder can send an Opened event before the webview or library is ready.
// Retain the paths until the frontend explicitly collects them.
use std::sync::Mutex;

#[derive(Default)]
pub struct OpenFiles(Mutex<Vec<String>>);

#[tauri::command]
pub fn take_open_files(state: tauri::State<'_, OpenFiles>) -> Vec<String> {
    std::mem::take(&mut *state.0.lock().unwrap_or_else(|e| e.into_inner()))
}

#[cfg(target_os = "macos")]
pub fn opened(app: &tauri::AppHandle, urls: Vec<tauri::Url>) {
    use tauri::{Emitter, Manager};
    let state = app.state::<OpenFiles>();
    let mut pending = state.0.lock().unwrap_or_else(|e| e.into_inner());
    for url in urls {
        if url.scheme() != "file" {
            continue;
        }
        let Ok(path) = url.to_file_path() else { continue };
        if !path.is_file() {
            continue;
        }
        let Some(path) = path.to_str() else { continue };
        if !pending.iter().any(|other| other == path) {
            pending.push(path.to_owned());
        }
    }
    if pending.is_empty() {
        return;
    }
    drop(pending);
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
    let _ = app.emit("biloba-open-files", ());
}
