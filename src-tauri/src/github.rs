// Storing projects in the user's own GitHub repositories, without a Biloba server.
//
// Sign-in uses the OAuth device flow of a GitHub App, which needs only the public client id.
// The access token never reaches the web page: it is kept in the operating system's
// credential store (Windows Credential Manager, macOS Keychain, Secret Service on Linux)
// and every GitHub request is made from here.

// CLIENT_ID and APP_SLUG depend on the build configuration, so checking them is not dead code.
#![allow(clippy::const_is_empty)]

use base64::{engine::general_purpose::STANDARD as BASE64, Engine};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::time::Duration;

// The GitHub App Biloba signs in with. Build with BILOBA_GITHUB_CLIENT_ID and
// BILOBA_GITHUB_APP_SLUG set to use your own app (see docs/development/github-storage.md).
const CLIENT_ID: &str = match option_env!("BILOBA_GITHUB_CLIENT_ID") {
  Some(value) => value,
  None => "",
};
const APP_SLUG: &str = match option_env!("BILOBA_GITHUB_APP_SLUG") {
  Some(value) => value,
  None => "",
};

const API: &str = "https://api.github.com";
const KEYRING_SERVICE: &str = "com.biloba.desktop.github";
const KEYRING_USER: &str = "access-token";
const USER_AGENT: &str = "Biloba-desktop";

fn configured() -> Result<(), String> {
  if CLIENT_ID.is_empty() {
    return Err("This copy of Biloba was built without a GitHub App client id (BILOBA_GITHUB_CLIENT_ID)".into());
  }
  Ok(())
}

fn client() -> Result<reqwest::Client, String> {
  reqwest::Client::builder()
    .user_agent(USER_AGENT)
    // Without these a stalled connection would keep the dialog waiting for ever. The second one
    // counts from the last bytes received, so a slow but working download goes on.
    .connect_timeout(Duration::from_secs(15))
    .read_timeout(Duration::from_secs(60))
    .build()
    .map_err(|error| format!("Could not start the network client: {error}"))
}

fn keyring_entry() -> Result<keyring::Entry, String> {
  keyring::Entry::new(KEYRING_SERVICE, KEYRING_USER).map_err(|error| format!("Credential store unavailable: {error}"))
}

fn stored_token() -> Result<Option<String>, String> {
  match keyring_entry()?.get_password() {
    Ok(token) => Ok(Some(token)),
    Err(keyring::Error::NoEntry) => Ok(None),
    Err(error) => Err(format!("Could not read the GitHub sign-in: {error}")),
  }
}

fn token() -> Result<String, String> {
  stored_token()?.ok_or_else(|| "Not signed in to GitHub".to_string())
}

fn forget_token() {
  if let Ok(entry) = keyring_entry() {
    let _ = entry.delete_credential();
  }
}

// Repository names and file paths come from the page; accept only what GitHub itself allows,
// so they cannot reach another API endpoint.
fn check_repo(repo: &str) -> Result<(), String> {
  let parts: Vec<&str> = repo.split('/').collect();
  let valid_part = |part: &str| {
    !part.is_empty()
      && part != "."
      && part != ".."
      && part.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'))
  };
  if parts.len() == 2 && parts.iter().all(|part| valid_part(part)) {
    Ok(())
  } else {
    Err(format!("Not a GitHub repository name: {repo}"))
  }
}

fn encode_path(path: &str) -> Result<String, String> {
  let trimmed = path.trim_matches('/');
  let mut encoded = Vec::new();
  for segment in trimmed.split('/').filter(|segment| !segment.is_empty()) {
    if segment == "." || segment == ".." || segment.contains('\\') || segment.chars().any(char::is_control) {
      return Err(format!("Not a valid file path: {path}"));
    }
    encoded.push(
      segment
        .bytes()
        .map(|byte| match byte {
          b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => (byte as char).to_string(),
          _ => format!("%{byte:02X}"),
        })
        .collect::<String>(),
    );
  }
  Ok(encoded.join("/"))
}

fn contents_url(repo: &str, path: &str) -> Result<String, String> {
  check_repo(repo)?;
  Ok(format!("{API}/repos/{repo}/contents/{}", encode_path(path)?))
}

async fn api_get(url: &str, token: &str) -> Result<reqwest::Response, String> {
  client()?
    .get(url)
    .bearer_auth(token)
    .header("Accept", "application/vnd.github+json")
    .header("X-GitHub-Api-Version", "2022-11-28")
    .send()
    .await
    .map_err(network_error)
}

fn network_error(error: reqwest::Error) -> String {
  format!("Could not reach GitHub: {error}")
}

async fn api_error(response: reqwest::Response) -> String {
  let status = response.status();
  if status == reqwest::StatusCode::UNAUTHORIZED {
    forget_token();
    return "The GitHub sign-in has expired; sign in again".into();
  }
  let message = response
    .json::<Value>()
    .await
    .ok()
    .and_then(|body| body.get("message").and_then(Value::as_str).map(str::to_string))
    .unwrap_or_default();
  format!("GitHub answered {}: {message}", status.as_u16())
}

#[derive(Serialize)]
pub struct DeviceCode {
  device_code: String,
  user_code: String,
  verification_uri: String,
  interval: u64,
  expires_in: u64,
}

#[tauri::command]
pub async fn github_device_start() -> Result<DeviceCode, String> {
  configured()?;
  let response = client()?
    .post("https://github.com/login/device/code")
    .header("Accept", "application/json")
    .form(&[("client_id", CLIENT_ID)])
    .send()
    .await
    .map_err(network_error)?;
  let body: Value = response.json().await.map_err(network_error)?;
  let text = |key: &str| body.get(key).and_then(Value::as_str).map(str::to_string);
  let number = |key: &str, fallback: u64| body.get(key).and_then(Value::as_u64).unwrap_or(fallback);
  match (text("device_code"), text("user_code")) {
    (Some(device_code), Some(user_code)) => Ok(DeviceCode {
      device_code,
      user_code,
      verification_uri: text("verification_uri").unwrap_or_else(|| "https://github.com/login/device".into()),
      interval: number("interval", 5),
      expires_in: number("expires_in", 900),
    }),
    _ => Err(format!(
      "GitHub refused the sign-in request: {}",
      text("error_description").or_else(|| text("error")).unwrap_or_default()
    )),
  }
}

#[derive(Serialize)]
pub struct DevicePoll {
  // "pending", "slow_down", "done", "expired" or "denied".
  status: String,
  login: Option<String>,
}

#[tauri::command]
pub async fn github_device_poll(device_code: String) -> Result<DevicePoll, String> {
  configured()?;
  let response = client()?
    .post("https://github.com/login/oauth/access_token")
    .header("Accept", "application/json")
    .form(&[
      ("client_id", CLIENT_ID),
      ("device_code", device_code.as_str()),
      ("grant_type", "urn:ietf:params:oauth:grant-type:device_code"),
    ])
    .send()
    .await
    .map_err(network_error)?;
  let body: Value = response.json().await.map_err(network_error)?;
  if let Some(access_token) = body.get("access_token").and_then(Value::as_str) {
    keyring_entry()?
      .set_password(access_token)
      .map_err(|error| format!("Could not store the GitHub sign-in: {error}"))?;
    let login = current_login(access_token).await?;
    return Ok(DevicePoll { status: "done".into(), login: Some(login) });
  }
  let status = match body.get("error").and_then(Value::as_str) {
    Some("authorization_pending") => "pending",
    Some("slow_down") => "slow_down",
    Some("expired_token") => "expired",
    Some("access_denied") => "denied",
    other => return Err(format!("GitHub sign-in failed: {}", other.unwrap_or("no answer"))),
  };
  Ok(DevicePoll { status: status.into(), login: None })
}

async fn current_login(token: &str) -> Result<String, String> {
  let response = api_get(&format!("{API}/user"), token).await?;
  if !response.status().is_success() {
    return Err(api_error(response).await);
  }
  let body: Value = response.json().await.map_err(network_error)?;
  Ok(body.get("login").and_then(Value::as_str).unwrap_or_default().to_string())
}

#[derive(Serialize)]
pub struct GitHubStatus {
  configured: bool,
  login: Option<String>,
  install_url: Option<String>,
}

#[tauri::command]
pub async fn github_status() -> Result<GitHubStatus, String> {
  let install_url = (!APP_SLUG.is_empty()).then(|| format!("https://github.com/apps/{APP_SLUG}/installations/new"));
  if CLIENT_ID.is_empty() {
    return Ok(GitHubStatus { configured: false, login: None, install_url });
  }
  let login = match stored_token()? {
    Some(token) => match current_login(&token).await {
      Ok(login) => Some(login),
      Err(error) if error.contains("expired") => None,
      Err(error) => return Err(error),
    },
    None => None,
  };
  Ok(GitHubStatus { configured: true, login, install_url })
}

#[tauri::command]
pub fn github_sign_out() {
  forget_token();
}

// Opens only GitHub's own pages in the user's browser; the page cannot choose another address.
#[tauri::command]
pub fn github_open_page(page: String) -> Result<(), String> {
  let url = match page.as_str() {
    "device" => "https://github.com/login/device".to_string(),
    "install" if !APP_SLUG.is_empty() => format!("https://github.com/apps/{APP_SLUG}/installations/new"),
    _ => return Err(format!("Unknown GitHub page: {page}")),
  };
  tauri_plugin_opener::open_url(url, None::<&str>).map_err(|error| format!("Could not open the browser: {error}"))
}

#[derive(Serialize)]
pub struct Repository {
  full_name: String,
  private: bool,
  default_branch: String,
}

fn repository_from(item: &Value) -> Option<Repository> {
  Some(Repository {
    full_name: item.get("full_name")?.as_str()?.to_string(),
    private: item.get("private").and_then(Value::as_bool).unwrap_or(false),
    default_branch: item.get("default_branch").and_then(Value::as_str).unwrap_or("main").to_string(),
  })
}

async fn api_get_json(url: &str, token: &str) -> Result<Value, String> {
  let response = api_get(url, token).await?;
  if !response.status().is_success() {
    return Err(api_error(response).await);
  }
  response.json().await.map_err(network_error)
}

// Only the repositories the user installed the Biloba app on: those are the ones it can write.
// (/user/repos would also list public repositories, which the app can read but not save to.)
#[tauri::command]
pub async fn github_repositories() -> Result<Vec<Repository>, String> {
  let token = token()?;
  let installations = api_get_json(&format!("{API}/user/installations?per_page=100"), &token).await?;
  let installation_ids: Vec<u64> = installations
    .get("installations")
    .and_then(Value::as_array)
    .map(|items| items.iter().filter_map(|item| item.get("id").and_then(Value::as_u64)).collect())
    .unwrap_or_default();
  let mut repositories: Vec<Repository> = Vec::new();
  for id in installation_ids {
    for page in 1..=10 {
      let body = api_get_json(
        &format!("{API}/user/installations/{id}/repositories?per_page=100&page={page}"),
        &token,
      )
      .await?;
      let items = body.get("repositories").and_then(Value::as_array).cloned().unwrap_or_default();
      for repository in items.iter().filter_map(repository_from) {
        if !repositories.iter().any(|known| known.full_name == repository.full_name) {
          repositories.push(repository);
        }
      }
      if items.len() < 100 {
        break;
      }
    }
  }
  Ok(repositories)
}

#[derive(Serialize)]
pub struct Entry {
  name: String,
  path: String,
  kind: String,
  size: u64,
  sha: String,
}

#[tauri::command]
pub async fn github_list(repo: String, path: String) -> Result<Vec<Entry>, String> {
  let token = token()?;
  let response = api_get(&contents_url(&repo, &path)?, &token).await?;
  // An empty repository has no contents yet.
  if response.status() == reqwest::StatusCode::NOT_FOUND && path.trim_matches('/').is_empty() {
    return Ok(Vec::new());
  }
  if !response.status().is_success() {
    return Err(api_error(response).await);
  }
  let body: Value = response.json().await.map_err(network_error)?;
  let items = body.as_array().ok_or_else(|| format!("{path} is a file, not a folder"))?;
  Ok(
    items
      .iter()
      .filter_map(|item| {
        Some(Entry {
          name: item.get("name")?.as_str()?.to_string(),
          path: item.get("path")?.as_str()?.to_string(),
          kind: item.get("type")?.as_str()?.to_string(),
          size: item.get("size").and_then(Value::as_u64).unwrap_or(0),
          sha: item.get("sha").and_then(Value::as_str).unwrap_or_default().to_string(),
        })
      })
      .collect(),
  )
}

#[derive(Serialize)]
pub struct RemoteFile {
  content: String,
  sha: String,
}

fn decode_base64_text(encoded: &str) -> Result<String, String> {
  let compact: String = encoded.chars().filter(|c| !c.is_whitespace()).collect();
  let bytes = BASE64.decode(compact).map_err(|error| format!("Could not decode the file from GitHub: {error}"))?;
  String::from_utf8(bytes).map_err(|_| "The file on GitHub is not UTF-8 text".to_string())
}

#[tauri::command]
pub async fn github_read(repo: String, path: String) -> Result<RemoteFile, String> {
  let token = token()?;
  let response = api_get(&contents_url(&repo, &path)?, &token).await?;
  if !response.status().is_success() {
    return Err(api_error(response).await);
  }
  let body: Value = response.json().await.map_err(network_error)?;
  if body.get("type").and_then(Value::as_str) != Some("file") {
    return Err(format!("{path} is not a file"));
  }
  let sha = body.get("sha").and_then(Value::as_str).unwrap_or_default().to_string();
  let inline = body.get("content").and_then(Value::as_str).unwrap_or_default();
  // Files above 1 MB come without inline content; read them as a Git blob (up to 100 MB).
  let content = if inline.is_empty() && body.get("size").and_then(Value::as_u64).unwrap_or(0) > 0 {
    let blob = api_get(&format!("{API}/repos/{repo}/git/blobs/{sha}"), &token).await?;
    if !blob.status().is_success() {
      return Err(api_error(blob).await);
    }
    let blob: Value = blob.json().await.map_err(network_error)?;
    decode_base64_text(blob.get("content").and_then(Value::as_str).unwrap_or_default())?
  } else {
    decode_base64_text(inline)?
  };
  Ok(RemoteFile { content, sha })
}

#[derive(Deserialize)]
pub struct WriteRequest {
  repo: String,
  path: String,
  content: String,
  // The version the user opened; GitHub refuses the write if the file changed since.
  sha: Option<String>,
  // Without a sha, replace whatever is there (the user confirmed overwriting).
  overwrite: bool,
  message: String,
}

#[tauri::command]
pub async fn github_write(request: WriteRequest) -> Result<String, String> {
  let token = token()?;
  let url = contents_url(&request.repo, &request.path)?;
  let mut sha = request.sha.clone();
  if sha.is_none() {
    let existing = api_get(&url, &token).await?;
    if existing.status().is_success() {
      if !request.overwrite {
        return Err(format!("{} already exists on GitHub", request.path));
      }
      let body: Value = existing.json().await.map_err(network_error)?;
      sha = body.get("sha").and_then(Value::as_str).map(str::to_string);
    } else if existing.status() != reqwest::StatusCode::NOT_FOUND {
      return Err(api_error(existing).await);
    }
  }
  let mut body = json!({
    "message": request.message,
    "content": BASE64.encode(request.content.as_bytes()),
  });
  if let Some(sha) = sha {
    body["sha"] = Value::String(sha);
  }
  let response = client()?
    .put(&url)
    .bearer_auth(&token)
    .header("Accept", "application/vnd.github+json")
    .header("X-GitHub-Api-Version", "2022-11-28")
    .json(&body)
    .send()
    .await
    .map_err(network_error)?;
  if response.status() == reqwest::StatusCode::CONFLICT {
    return Err(format!(
      "{} was changed on GitHub after you opened it. Use Save As to keep both versions",
      request.path
    ));
  }
  if !response.status().is_success() {
    return Err(api_error(response).await);
  }
  let result: Value = response.json().await.map_err(network_error)?;
  Ok(
    result
      .pointer("/content/sha")
      .and_then(Value::as_str)
      .unwrap_or_default()
      .to_string(),
  )
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn accepts_github_repository_names() {
    assert!(check_repo("octo-cat/biloba_trees.v2").is_ok());
    for bad in ["octocat", "a/b/c", "../x", "a/..", "a/b?x=1", "a/b#c", "a /b", ""] {
      assert!(check_repo(bad).is_err(), "{bad}");
    }
  }

  #[test]
  fn encodes_file_paths() {
    assert_eq!(encode_path("/trees/my tree.toml").unwrap(), "trees/my%20tree.toml");
    assert_eq!(encode_path("树/a.toml").unwrap(), "%E6%A0%91/a.toml");
    assert_eq!(encode_path("").unwrap(), "");
    for bad in ["../x.toml", "a/./b", "a\\b", "a?b/../c"] {
      assert!(encode_path(bad).is_err(), "{bad}");
    }
    assert_eq!(encode_path("a?b#c.toml").unwrap(), "a%3Fb%23c.toml");
  }

  #[test]
  fn decodes_wrapped_base64() {
    assert_eq!(decode_base64_text("aGVs\nbG8=\n").unwrap(), "hello");
  }
}
