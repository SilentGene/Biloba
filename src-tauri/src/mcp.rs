// The live MCP endpoint: lets an AI client on this computer operate the running app.
//
// The page turns it on (Preferences → AI connection) with a port and a token. This side only
// carries messages: it listens on 127.0.0.1, checks each request (local Host, no browser Origin,
// the Bearer token), hands the JSON-RPC body to the page as an "mcp-request" event, and answers
// with what the page sends back through mcp_respond (src/app/hooks/useAutomationBridge.js, which
// runs the same commands as the standalone server, mcp/server.js). Responses are plain JSON (MCP
// Streamable HTTP without the optional event stream).

use serde::Serialize;
use std::{
  collections::HashMap,
  io::Read,
  net::TcpListener,
  sync::{
    atomic::{AtomicU64, Ordering},
    mpsc, Arc, Mutex,
  },
  thread,
  time::Duration,
};
use tauri::{AppHandle, Emitter, State};
use tiny_http::{Header, Method, Request, Response, Server};

const MAX_BODY_BYTES: u64 = 32 * 1024 * 1024;
// Rerooting a large tree with MAD can take minutes.
const REPLY_TIMEOUT: Duration = Duration::from_secs(30 * 60);
pub const ENDPOINT_PATH: &str = "/mcp";

type Pending = Arc<Mutex<HashMap<u64, mpsc::Sender<String>>>>;

struct Running {
  server: Arc<Server>,
  port: u16,
}

#[derive(Default)]
pub struct McpState {
  running: Mutex<Option<Running>>,
  pending: Pending,
  next_id: Arc<AtomicU64>,
}

#[derive(Serialize, Clone)]
struct McpRequestEvent {
  id: u64,
  body: String,
}

#[derive(Serialize)]
pub struct McpStatus {
  running: bool,
  port: Option<u16>,
}

fn status_of(state: &McpState) -> McpStatus {
  let running = state.running.lock().unwrap();
  McpStatus { running: running.is_some(), port: running.as_ref().map(|item| item.port) }
}

fn stop_server(state: &McpState) {
  if let Some(running) = state.running.lock().unwrap().take() {
    running.server.unblock();
  }
  // Requests still waiting get an empty reply (their client sees an error).
  state.pending.lock().unwrap().clear();
}

/// Constant-time comparison, so the token cannot be guessed from response times.
fn same_secret(a: &str, b: &str) -> bool {
  let (a, b) = (a.as_bytes(), b.as_bytes());
  if a.len() != b.len() {
    return false;
  }
  a.iter().zip(b).fold(0u8, |diff, (x, y)| diff | (x ^ y)) == 0
}

/// Whether a request may reach the page: (status, reason) when it may not.
/// - Host must be this computer at our port (a web page cannot use DNS rebinding to reach us);
/// - no Origin header (browsers send one; AI clients do not), so no web page can call us;
/// - Authorization must be "Bearer <token>".
pub fn check_headers(host: Option<&str>, origin: Option<&str>, authorization: Option<&str>, port: u16, token: &str) -> Result<(), (u16, &'static str)> {
  let host_ok = host
    .map(|value| value.eq_ignore_ascii_case(&format!("127.0.0.1:{port}")) || value.eq_ignore_ascii_case(&format!("localhost:{port}")))
    .unwrap_or(false);
  if !host_ok {
    return Err((403, "Host must be 127.0.0.1 or localhost at Biloba's port"));
  }
  if origin.is_some() {
    return Err((403, "Requests from web pages are not accepted"));
  }
  let token_ok = authorization
    .and_then(|value| value.strip_prefix("Bearer "))
    .map(|value| same_secret(value.trim(), token))
    .unwrap_or(false);
  if !token_ok {
    return Err((401, "Missing or wrong token (Authorization: Bearer <token> from Biloba's AI connection settings)"));
  }
  Ok(())
}

fn header<'a>(request: &'a Request, name: &str) -> Option<&'a str> {
  request
    .headers()
    .iter()
    .find(|item| item.field.as_str().as_str().eq_ignore_ascii_case(name))
    .map(|item| item.value.as_str())
}

fn text_response(status: u16, text: &str) -> Response<std::io::Cursor<Vec<u8>>> {
  Response::from_string(text)
    .with_status_code(status)
    .with_header(Header::from_bytes(&b"Content-Type"[..], &b"text/plain; charset=utf-8"[..]).unwrap())
}

fn handle(mut request: Request, app: AppHandle, pending: Pending, next_id: Arc<AtomicU64>, port: u16, token: String) {
  let path = request.url().split('?').next().unwrap_or("").to_string();
  if path != ENDPOINT_PATH {
    let _ = request.respond(text_response(404, "Not found; the MCP endpoint is /mcp"));
    return;
  }
  if let Err((status, reason)) = check_headers(header(&request, "Host"), header(&request, "Origin"), header(&request, "Authorization"), port, &token) {
    let _ = request.respond(text_response(status, reason));
    return;
  }
  if *request.method() != Method::Post {
    let response = text_response(405, "Only POST is supported (no event stream)")
      .with_header(Header::from_bytes(&b"Allow"[..], &b"POST"[..]).unwrap());
    let _ = request.respond(response);
    return;
  }
  let mut body = String::new();
  if request.as_reader().take(MAX_BODY_BYTES + 1).read_to_string(&mut body).is_err() {
    let _ = request.respond(text_response(400, "The body must be UTF-8 JSON"));
    return;
  }
  if body.len() as u64 > MAX_BODY_BYTES {
    let _ = request.respond(text_response(413, "The request is too large"));
    return;
  }

  let id = next_id.fetch_add(1, Ordering::Relaxed);
  let (sender, receiver) = mpsc::channel();
  pending.lock().unwrap().insert(id, sender);
  if app.emit("mcp-request", McpRequestEvent { id, body }).is_err() {
    pending.lock().unwrap().remove(&id);
    let _ = request.respond(text_response(503, "Biloba's window is not ready"));
    return;
  }
  let reply = receiver.recv_timeout(REPLY_TIMEOUT);
  pending.lock().unwrap().remove(&id);
  let _ = match reply {
    // A notification: nothing to answer.
    Ok(text) if text.is_empty() => request.respond(Response::empty(202)),
    Ok(text) => request.respond(
      Response::from_string(text)
        .with_header(Header::from_bytes(&b"Content-Type"[..], &b"application/json"[..]).unwrap()),
    ),
    Err(_) => request.respond(text_response(504, "Biloba did not answer in time")),
  };
}

/// Listens on the port. On a restart the previous server's thread may still hold the port for a
/// moment after unblock(), so a failure is retried for up to a second before it is reported.
fn bind(port: u16) -> Result<Server, Box<dyn std::error::Error + Send + Sync>> {
  let mut attempt = 0;
  loop {
    match Server::http(("127.0.0.1", port)) {
      Ok(server) => return Ok(server),
      Err(error) if attempt >= 10 => return Err(error),
      Err(_) => {
        attempt += 1;
        thread::sleep(Duration::from_millis(100));
      }
    }
  }
}

fn port_is_free(port: u16) -> bool {
  TcpListener::bind(("127.0.0.1", port)).is_ok()
}

/// After a failed start: None if the port can be listened on (the failure had another cause),
/// else the first free port after it (wrapping within 1024–65535), checked by listening briefly.
#[tauri::command]
pub fn mcp_free_port(port: u16) -> Option<u16> {
  if port_is_free(port) {
    return None;
  }
  (1..=200u32)
    .map(|offset| (1024 + (u32::from(port.max(1024)) - 1024 + offset) % (65536 - 1024)) as u16)
    .find(|&candidate| port_is_free(candidate))
}

/// Starts (or restarts) the endpoint at http://127.0.0.1:<port>/mcp.
#[tauri::command]
pub fn mcp_start(app: AppHandle, state: State<McpState>, port: u16, token: String) -> Result<McpStatus, String> {
  if token.len() < 24 {
    return Err("The token is too short".into());
  }
  stop_server(&state);
  let server = Arc::new(bind(port).map_err(|error| format!("Could not listen on 127.0.0.1:{port}: {error}"))?);
  let actual_port = server.server_addr().to_ip().map(|address| address.port()).unwrap_or(port);
  let accepting = Arc::clone(&server);
  let pending = Arc::clone(&state.pending);
  let next_id = Arc::clone(&state.next_id);
  thread::spawn(move || {
    // Ends when the server is unblocked (mcp_stop, or a restart).
    for request in accepting.incoming_requests() {
      let (app, pending, next_id, token) = (app.clone(), Arc::clone(&pending), Arc::clone(&next_id), token.clone());
      thread::spawn(move || handle(request, app, pending, next_id, actual_port, token));
    }
  });
  *state.running.lock().unwrap() = Some(Running { server, port: actual_port });
  Ok(status_of(&state))
}

#[tauri::command]
pub fn mcp_stop(state: State<McpState>) -> McpStatus {
  stop_server(&state);
  status_of(&state)
}

#[tauri::command]
pub fn mcp_status(state: State<McpState>) -> McpStatus {
  status_of(&state)
}

/// The page's answer to an "mcp-request" event (empty for a notification).
#[tauri::command]
pub fn mcp_respond(state: State<McpState>, id: u64, body: String) {
  if let Some(sender) = state.pending.lock().unwrap().remove(&id) {
    let _ = sender.send(body);
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  const TOKEN: &str = "0123456789abcdef0123456789abcdef";

  #[test]
  fn accepts_a_local_client_with_the_token() {
    assert!(check_headers(Some("127.0.0.1:5000"), None, Some(&format!("Bearer {TOKEN}")), 5000, TOKEN).is_ok());
    assert!(check_headers(Some("localhost:5000"), None, Some(&format!("Bearer {TOKEN}")), 5000, TOKEN).is_ok());
  }

  #[test]
  fn refuses_other_hosts_web_pages_and_wrong_tokens() {
    let auth = format!("Bearer {TOKEN}");
    assert_eq!(check_headers(Some("evil.example:5000"), None, Some(&auth), 5000, TOKEN).unwrap_err().0, 403);
    assert_eq!(check_headers(Some("127.0.0.1:5001"), None, Some(&auth), 5000, TOKEN).unwrap_err().0, 403);
    assert_eq!(check_headers(None, None, Some(&auth), 5000, TOKEN).unwrap_err().0, 403);
    assert_eq!(check_headers(Some("127.0.0.1:5000"), Some("https://evil.example"), Some(&auth), 5000, TOKEN).unwrap_err().0, 403);
    assert_eq!(check_headers(Some("127.0.0.1:5000"), None, None, 5000, TOKEN).unwrap_err().0, 401);
    assert_eq!(check_headers(Some("127.0.0.1:5000"), None, Some("Bearer nope"), 5000, TOKEN).unwrap_err().0, 401);
    assert_eq!(check_headers(Some("127.0.0.1:5000"), None, Some(TOKEN), 5000, TOKEN).unwrap_err().0, 401);
  }
}
