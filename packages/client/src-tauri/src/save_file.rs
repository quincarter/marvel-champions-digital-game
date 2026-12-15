//! Settings → Save data → Export on the desktop: the system's own Save dialog,
//! opened in Downloads with the dated file name filled in, then the file
//! written where the player chose (src/save-data/file-transfer.ts).
//!
//! The webview's share sheet is the wrong tool on a desktop (macOS offers
//! AirDrop and Mail, not a folder), and a desktop webview doesn't download.
//! The write happens here rather than through the fs plugin so the page gets
//! no file-system access of its own: it can only write the one path the
//! player just picked.

use tauri::Manager;
use tauri_plugin_dialog::DialogExt;

/// Asks where to save `contents` and writes it there. Returns the path written,
/// or `None` when the player closed the dialog without saving.
///
/// Async so it runs off the main thread: a blocking dialog on the main thread
/// would wait on the event loop it is blocking.
#[tauri::command]
pub async fn save_text_file(
  window: tauri::WebviewWindow,
  file_name: String,
  contents: String,
  title: Option<String>,
  filter_name: Option<String>,
  extension: Option<String>,
) -> Result<Option<String>, String> {
  save_bytes_as(
    &window,
    &file_name,
    contents.as_bytes(),
    title.as_deref(),
    filter_name.as_deref(),
    extension.as_deref(),
  )
}

/// The same Save dialog for a binary file (Deck check's Showcase picture, #1443). The bytes come as the request's raw
/// body rather than a JSON number array, and the wording in headers: `x-file-name` (URI-encoded), and optionally
/// `x-title`, `x-filter-name` and `x-extension`.
#[tauri::command]
pub async fn save_bytes_file(
  window: tauri::WebviewWindow,
  request: tauri::ipc::Request<'_>,
) -> Result<Option<String>, String> {
  let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
    return Err("The file's bytes are missing".to_string());
  };
  let header = |name: &str| -> Option<String> {
    let value = request.headers().get(name)?.to_str().ok()?;
    Some(percent_decode(value).unwrap_or_else(|| value.to_string()))
  };
  let file_name = header("x-file-name").ok_or_else(|| "The file's name is missing".to_string())?;
  save_bytes_as(
    &window,
    &file_name,
    bytes,
    header("x-title").as_deref(),
    header("x-filter-name").as_deref(),
    header("x-extension").as_deref(),
  )
}

/// `%XX` escapes decoded as UTF-8 (the page sends `encodeURIComponent`), or None when they don't make UTF-8.
fn percent_decode(value: &str) -> Option<String> {
  let bytes = value.as_bytes();
  let mut out = Vec::with_capacity(bytes.len());
  let mut i = 0;
  while i < bytes.len() {
    if bytes[i] == b'%' && i + 2 < bytes.len() {
      let hex = std::str::from_utf8(&bytes[i + 1..i + 3]).ok()?;
      out.push(u8::from_str_radix(hex, 16).ok()?);
      i += 3;
    } else {
      out.push(bytes[i]);
      i += 1;
    }
  }
  String::from_utf8(out).ok()
}

fn save_bytes_as(
  window: &tauri::WebviewWindow,
  file_name: &str,
  contents: &[u8],
  title: Option<&str>,
  filter_name: Option<&str>,
  extension: Option<&str>,
) -> Result<Option<String>, String> {
  // The save data's own wording and extension unless the caller names others (a replay, a game log, a picture).
  let extension = extension.unwrap_or("json");
  let mut dialog = window
    .dialog()
    .file()
    .set_parent(window)
    .set_title(title.unwrap_or("Export save data"))
    .set_file_name(file_name)
    .add_filter(filter_name.unwrap_or("Save data"), &[extension]);
  if let Ok(downloads) = window.path().download_dir() {
    dialog = dialog.set_directory(downloads);
  }
  let Some(chosen) = dialog.blocking_save_file() else {
    return Ok(None);
  };
  let mut path = chosen.into_path().map_err(|e| e.to_string())?;
  // Windows adds it through the filter; macOS and Linux may not, and Import only offers files of that extension.
  if path.extension().is_none() {
    path.set_extension(extension);
  }
  std::fs::write(&path, contents).map_err(|e| e.to_string())?;
  Ok(Some(path.to_string_lossy().into_owned()))
}

/// Settings → Save data → Import and Past games' Open a replay file on the desktop: the system's own Open dialog,
/// and the chosen file's bytes back (#858). The webview's `<input type="file">` only opens on a click or tap the page
/// is told about, so a controller's A press (Steam Deck, Bazzite's Game Mode) opened nothing; this dialog opens on any
/// call. Returns the file's bytes as an `ArrayBuffer`, empty when the player closed the dialog without choosing; fails
/// with "too-large" for a file over `max_bytes`, which is refused before it is read.
#[tauri::command]
pub async fn open_file(
  window: tauri::WebviewWindow,
  title: Option<String>,
  filter_name: Option<String>,
  extensions: Vec<String>,
  max_bytes: Option<u64>,
) -> Result<tauri::ipc::Response, String> {
  let mut dialog = window
    .dialog()
    .file()
    .set_parent(&window)
    .set_title(title.as_deref().unwrap_or("Open"));
  if !extensions.is_empty() {
    let extensions: Vec<&str> = extensions.iter().map(String::as_str).collect();
    dialog = dialog.add_filter(filter_name.as_deref().unwrap_or("Files"), &extensions);
  }
  let Some(chosen) = dialog.blocking_pick_file() else {
    return Ok(tauri::ipc::Response::new(Vec::<u8>::new()));
  };
  let path = chosen.into_path().map_err(|e| e.to_string())?;
  if let Some(max) = max_bytes {
    let size = std::fs::metadata(&path).map_err(|e| e.to_string())?.len();
    if size > max {
      return Err("too-large".to_string());
    }
  }
  let bytes = std::fs::read(&path).map_err(|e| e.to_string())?;
  Ok(tauri::ipc::Response::new(bytes))
}

#[cfg(test)]
mod tests {
  use super::percent_decode;

  #[test]
  fn decodes_what_encode_uri_component_sends() {
    assert_eq!(percent_decode("spider-man%20deck.png").as_deref(), Some("spider-man deck.png"));
    assert_eq!(percent_decode("mazo%20Ara%C3%B1a.png").as_deref(), Some("mazo Araña.png"));
    assert_eq!(percent_decode("plain.png").as_deref(), Some("plain.png"));
  }

  #[test]
  fn refuses_escapes_that_are_not_utf8_or_not_hex() {
    assert_eq!(percent_decode("%FF"), None);
    assert_eq!(percent_decode("%zz"), None);
  }
}
