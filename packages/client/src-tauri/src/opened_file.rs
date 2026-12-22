//! A replay file (`.mcreplay`) opened from outside the game: double-clicked in
//! Explorer, Finder or a Linux file manager. The installers register the file
//! type (`fileAssociations` in tauri.conf.json); a game that runs from a folder
//! no installer made registers itself (file_type.rs).
//!
//! Windows and Linux start the game with the file's path, or hand it to the
//! game already running (the single-instance plugin); macOS sends an event for
//! both. The path waits here, where the page asks for it as it starts
//! (`opened_file_pending`) or hears of it while it runs (`opened-file`), and
//! reads the file once (`opened_file_take`). The page starts again to open a
//! file, so the file waits here rather than there, and the page never names a
//! path (src/platform/opened-file.ts).

use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Url};

const EXTENSION: &str = "mcreplay";
/// The game's links (tauri.conf.json), which the deep-link plugin reads.
const LINK_SCHEME: &str = "marvelchampions:";

struct Opened {
  /// Names the file to the page: another for each file opened.
  token: String,
  path: PathBuf,
}

static OPENED: Mutex<Option<Opened>> = Mutex::new(None);

/// The replay among a launch's arguments (the first is the game itself). `cwd`: the folder they were given in.
pub fn in_arguments(args: &[String], cwd: &Path) -> Option<PathBuf> {
  args.iter().skip(1).find_map(|arg| replay_path(arg, cwd))
}

/// The replay `arg` names, as a path or (from some Linux launchers) a `file:` address.
fn replay_path(arg: &str, cwd: &Path) -> Option<PathBuf> {
  let path = if arg.starts_with("file:") {
    Url::parse(arg).ok()?.to_file_path().ok()?
  } else if arg.get(..LINK_SCHEME.len()).is_some_and(|scheme| scheme.eq_ignore_ascii_case(LINK_SCHEME)) {
    // A link, whatever it ends in: a web page must not get to name a file here.
    return None;
  } else {
    // An address on a network share or a phone (`smb:`, `mtp:`) names no file here: the page says it can't be read.
    cwd.join(arg)
  };
  path
    .extension()
    .is_some_and(|extension| extension.eq_ignore_ascii_case(EXTENSION))
    .then_some(path)
}

/// Keeps `path` for the page, in place of any file still waiting, and returns its token.
fn hold(path: PathBuf) -> String {
  let now = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default();
  let token = now.as_nanos().to_string();
  *OPENED.lock().unwrap() = Some(Opened {
    token: token.clone(),
    path,
  });
  token
}

/// Keeps a replay the game was started with, before the page has loaded.
pub fn on_launch() {
  let args: Vec<String> = std::env::args_os()
    .map(|arg| arg.to_string_lossy().into_owned())
    .collect();
  let cwd = std::env::current_dir().unwrap_or_default();
  if let Some(path) = in_arguments(&args, &cwd) {
    hold(path);
  }
}

/// Keeps a replay opened while the game runs, and tells the page.
// A dev build has no single-instance plugin to call this (lib.rs).
#[cfg_attr(all(debug_assertions, not(target_os = "macos")), allow(dead_code))]
pub fn open(app: &AppHandle, path: PathBuf) {
  let _ = app.emit_to("main", "opened-file", hold(path));
}

/// macOS: the files Finder opens with the game, whether that started it or it was running.
#[cfg(target_os = "macos")]
pub fn on_opened(app: &AppHandle, urls: &[Url]) {
  if let Some(path) = urls.iter().find_map(|url| replay_path(url.as_str(), Path::new("/"))) {
    open(app, path);
  }
}

/// The file waiting to be read, by its token.
#[tauri::command]
pub fn opened_file_pending() -> Option<String> {
  OPENED.lock().unwrap().as_ref().map(|opened| opened.token.clone())
}

/// The waiting file's bytes. It waits no longer after this, read or not.
#[tauri::command]
pub async fn opened_file_take(token: String, max_bytes: u64) -> Result<tauri::ipc::Response, String> {
  take(&token, max_bytes).map(tauri::ipc::Response::new)
}

fn take(token: &str, max_bytes: u64) -> Result<Vec<u8>, String> {
  let opened = OPENED
    .lock()
    .unwrap()
    .take_if(|opened| opened.token == token)
    .ok_or("That file is no longer waiting")?;
  let size = std::fs::metadata(&opened.path).map_err(|e| e.to_string())?.len();
  if size > max_bytes {
    return Err("too-large".to_string());
  }
  std::fs::read(&opened.path).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
  use super::*;

  fn args(list: &[&str]) -> Vec<String> {
    list.iter().map(|arg| arg.to_string()).collect()
  }

  #[test]
  fn finds_the_replay_a_file_manager_starts_the_game_with() {
    let dir = std::env::temp_dir();
    let file = dir.join("Rhino partida 2026.MCREPLAY");
    let path = file.to_string_lossy().into_owned();
    assert_eq!(in_arguments(&args(&["game", &path]), Path::new("")), Some(file.clone()));
    let url = Url::from_file_path(&file).unwrap();
    assert_eq!(in_arguments(&args(&["game", url.as_str()]), Path::new("")), Some(file));
    assert_eq!(
      in_arguments(&args(&["game", "rhino.mcreplay"]), &dir),
      Some(dir.join("rhino.mcreplay"))
    );
  }

  #[test]
  fn leaves_other_arguments_alone() {
    let other = args(&["game.mcreplay", "--flag", "marvelchampions://x/../a.mcreplay", "notes.txt", ""]);
    assert_eq!(in_arguments(&other, Path::new("")), None);
    let link = args(&["game", r"MarvelChampions:x\..\..\Downloads\a.mcreplay"]);
    assert_eq!(in_arguments(&link, Path::new("")), None);
  }

  // One test: the waiting file is shared by the whole process.
  #[test]
  fn hands_a_file_over_once_and_only_by_its_own_token() {
    let file = std::env::temp_dir().join(format!("mc-opened-{}.mcreplay", std::process::id()));
    std::fs::write(&file, b"MCREPLAY1").unwrap();

    let token = hold(file.clone());
    assert_eq!(opened_file_pending(), Some(token.clone()));
    assert!(take("another", 100).is_err());
    assert_eq!(take(&token, 100).unwrap(), b"MCREPLAY1");
    assert!(take(&token, 100).is_err());
    assert_eq!(opened_file_pending(), None);

    let token = hold(file.clone());
    assert_eq!(take(&token, 4).unwrap_err(), "too-large");
    std::fs::remove_file(&file).unwrap();
    let token = hold(file);
    assert!(take(&token, 100).is_err());
  }
}
