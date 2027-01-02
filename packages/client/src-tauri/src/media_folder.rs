//! Where the downloaded media (media_packs.rs) is kept: the game's own data folder, or a folder the player chose in
//! Settings > Downloaded media (#1827).
//!
//! In a chosen folder everything goes into one subfolder of the game's own (`SUBFOLDER`), which holds a marker file. The
//! game and the uninstallers touch a chosen place only by that name and with the marker there, so nothing else in the
//! player's folder is ever at risk. A chosen folder whose marker can't be found (an unplugged drive) is "missing": nothing
//! is read from it or written to it, and nothing downloads to the default place instead.
//!
//! The choice is kept in the registry on Windows (`HKCU\Software\com.quincarter.marvelchampions`, value `media-folder`),
//! because both uninstallers can read a path in any alphabet from there, and because "Delete the application data" has
//! already emptied the data folder by the time the setup's uninstaller asks. macOS and Linux keep it in a file of that
//! name in the data folder, which the package's removal script reads (linux/postremove-media.sh).
//!
//! A move copies every file, reads each copy back, and only then changes the choice, which is the one write that decides
//! which folder is in use. `media-move` names both folders from before the first file until the other one is cleaned up, so
//! a start after a crash, a full disk or a pulled plug knows which of the two is the leftover (`settle`).

use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::io::{ErrorKind, Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{Emitter, Manager};
use tauri_plugin_dialog::DialogExt;

use crate::media_packs::{self as packs, CANCELLED, INSTALLED_FILE, PARTIAL_DIR};
use crate::steam_install;

/// The one folder the game makes in the folder the player chose. The uninstallers (windows/uninstall-media.*,
/// linux/postremove-media.sh, scripts/linux/install-for-steam.sh) check for this name and for `MARKER`.
const SUBFOLDER: &str = "Marvel Champions Media";
/// Says that a chosen subfolder is the game's own.
const MARKER: &str = ".marvel-champions-media";
/// Files that are here but belong to no installed pack: a copy not finished yet, or a folder being cleaned up.
const LOOSE_FILE: &str = ".moving.json";
const FOLDER: &str = "media-folder";
const MOVE: &str = "media-move";
/// What must stay free beside the files moved in, and the least a folder needs to be worth choosing.
const SPARE_BYTES: u64 = 200_000_000;
const PROGRESS_EVENT: &str = "media-folder-progress";
pub const MISSING: &str = "the media folder is missing";

/// A move, or its cleanup, is under way (`media_packs::running` is held too).
static MOVING: AtomicBool = AtomicBool::new(false);
/// The place the player was last asked about (`media_folder_pick`, `media_folder_default`). Kept here, so the page never
/// names a path to write to.
static PICKED: Mutex<Option<Place>> = Mutex::new(None);

/// Where the choice is remembered: a registry key on Windows, a folder elsewhere.
#[derive(Clone)]
struct Memory {
  at: PathBuf,
}

#[cfg(windows)]
impl Memory {
  fn of(_app: &tauri::AppHandle) -> Result<Memory, String> {
    Ok(Memory { at: r"Software\com.quincarter.marvelchampions".into() })
  }

  fn read(&self, name: &str) -> Option<String> {
    windows_registry::CURRENT_USER.open(self.at.to_str()?).ok()?.get_string(name).ok()
  }

  fn write(&self, name: &str, value: Option<&str>) -> Result<(), String> {
    let key = windows_registry::CURRENT_USER.create(self.at.to_string_lossy()).map_err(|e| e.to_string())?;
    match value {
      Some(value) => key.set_string(name, value).map_err(|e| e.to_string()),
      None if key.get_string(name).is_err() => Ok(()),
      None => key.remove_value(name).map_err(|e| e.to_string()),
    }
  }
}

#[cfg(not(windows))]
impl Memory {
  fn of(app: &tauri::AppHandle) -> Result<Memory, String> {
    Ok(Memory { at: app.path().app_local_data_dir().map_err(|e| e.to_string())? })
  }

  fn read(&self, name: &str) -> Option<String> {
    let text = fs::read_to_string(self.at.join(name)).ok()?;
    Some(text.strip_suffix('\n').unwrap_or(&text).to_string())
  }

  fn write(&self, name: &str, value: Option<&str>) -> Result<(), String> {
    let path = self.at.join(name);
    let Some(value) = value else { return gone(fs::remove_file(path)) };
    fs::create_dir_all(&self.at).map_err(|e| e.to_string())?;
    // Beside it and renamed over, so a crash never leaves half a path.
    let tmp = self.at.join(format!("{name}.tmp"));
    let mut file = fs::File::create(&tmp).map_err(|e| e.to_string())?;
    file.write_all(format!("{value}\n").as_bytes()).and_then(|()| file.sync_all()).map_err(|e| e.to_string())?;
    fs::rename(&tmp, path).map_err(|e| e.to_string())
  }
}

/// A media folder: the default one, or the game's subfolder in a folder the player chose.
#[derive(Clone, Debug, PartialEq)]
pub struct Place {
  pub root: PathBuf,
  pub chosen: bool,
}

impl Place {
  /// Whether it can be used now. The default always can (it is made when it is not there).
  pub fn is_there(&self) -> bool {
    !self.chosen || self.root.join(MARKER).is_file()
  }

  /// Whether it holds something the game downloaded, finished or not. In a chosen folder a file of the player's own does
  /// not count.
  pub fn holds_media(&self) -> bool {
    !packs::read_installed(&self.root).is_empty()
      || self.root.join(LOOSE_FILE).is_file()
      || !partials_of(&self.root).is_empty()
  }

  /// Makes the folder, and marks a chosen one as the game's. Never the folder around it: that one is the player's.
  fn make(&self) -> Result<(), String> {
    if !self.chosen {
      return fs::create_dir_all(&self.root).map_err(|e| e.to_string());
    }
    make_dir(&self.root)?;
    fs::write(self.root.join(MARKER), b"The game keeps its downloaded pictures and music in this folder.\n")
      .map_err(|e| e.to_string())
  }
}

/// Makes `dir`, which may be there already, in a folder that must be: an unplugged drive is not made up again.
pub fn make_dir(dir: &Path) -> Result<(), String> {
  match fs::create_dir(dir) {
    Err(e) if e.kind() != ErrorKind::AlreadyExists => Err(e.to_string()),
    _ => Ok(()),
  }
}

/// A removal's result, where what was not there is fine too.
fn gone(result: std::io::Result<()>) -> Result<(), String> {
  match result {
    Err(e) if e.kind() != ErrorKind::NotFound => Err(e.to_string()),
    _ => Ok(()),
  }
}

fn default_root(app: &tauri::AppHandle) -> Result<PathBuf, String> {
  Ok(app.path().app_local_data_dir().map_err(|e| e.to_string())?.join("media"))
}

fn place_in(memory: &Memory, default: &Path) -> Place {
  match memory.read(FOLDER).filter(|folder| !folder.is_empty()) {
    Some(folder) => Place { root: folder.into(), chosen: true },
    None => Place { root: default.to_path_buf(), chosen: false },
  }
}

/// The media folder in use, there or not.
pub fn place(app: &tauri::AppHandle) -> Result<Place, String> {
  Ok(place_in(&Memory::of(app)?, &default_root(app)?))
}

pub fn is_moving() -> bool {
  MOVING.load(Ordering::SeqCst)
}

// ---- What is in a folder ----

/// The unfinished downloads in `root`: only names the downloader gives (`<sha256>.zip`).
fn partials_of(root: &Path) -> Vec<PathBuf> {
  partial_files(root, "zip")
}

/// The files of `PARTIAL_DIR` named `<sha256>.<ending>`.
fn partial_files(root: &Path, ending: &str) -> Vec<PathBuf> {
  let named = |name: &str| name.split_once('.').is_some_and(|(sha, rest)| packs::valid_sha256(sha) && rest == ending);
  fs::read_dir(root.join(PARTIAL_DIR))
    .into_iter()
    .flatten()
    .flatten()
    .filter(|entry| entry.file_name().to_str().is_some_and(named))
    .map(|entry| entry.path())
    .collect()
}

fn size_of(path: &Path) -> u64 {
  fs::metadata(path).map(|m| m.len()).unwrap_or(0)
}

/// Every file a move takes from `root`, and what they weigh.
fn movable(root: &Path) -> (Vec<PathBuf>, u64) {
  let mut files: Vec<PathBuf> = packs::files_of(root, &packs::read_installed(root)).into_iter().collect();
  files.extend(partials_of(root));
  let bytes = files.iter().map(|f| size_of(f)).sum();
  (files, bytes)
}

// ---- Choosing ----

/// What the player is told about a folder before anything changes.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderChoice {
  path: String,
  /// Why it can't be used: `same`, `inside`, `game`, `taken`, `readOnly` or `noRoom`; None when it can.
  problem: Option<&'static str>,
  /// Something is downloaded that could be moved there: ask first.
  asks: bool,
  /// The free space it needs, in bytes.
  needed: u64,
}

/// The game's own folder in the folder the player chose; that folder itself when it is one already.
fn subfolder_in(chosen: &Path) -> PathBuf {
  if chosen.file_name().is_some_and(|name| name == SUBFOLDER) && chosen.join(MARKER).is_file() {
    chosen.to_path_buf()
  } else {
    chosen.join(SUBFOLDER)
  }
}

/// `path` with links resolved, also when its last folders are not there yet.
fn resolved(path: &Path) -> PathBuf {
  if let Ok(real) = fs::canonicalize(path) {
    return real;
  }
  match (path.parent(), path.file_name()) {
    (Some(parent), Some(name)) => resolved(parent).join(name),
    _ => path.to_path_buf(),
  }
}

/// Writes and deletes a file there, and leaves nothing behind.
fn can_write(root: &Path) -> bool {
  let made = !root.exists();
  if made && fs::create_dir(root).is_err() {
    return false;
  }
  let probe = root.join(format!(".write-test-{}", std::process::id()));
  let written = fs::write(&probe, b"x").is_ok();
  let _ = fs::remove_file(&probe);
  if made {
    let _ = fs::remove_dir(root);
  }
  written
}

/// Why `target` can't be the media folder, if it can't. `game_folders` are the game's own (its program, its data).
fn problem_with(
  target: &Place,
  current: &Place,
  game_folders: &[PathBuf],
  needed: u64,
  free: impl Fn(&Path) -> u64,
) -> Option<&'static str> {
  let (to, from) = (resolved(&target.root), resolved(&current.root));
  if to == from {
    // A missing folder may be made again where it was.
    if current.is_there() {
      return Some("same");
    }
  } else if to.starts_with(&from) || from.starts_with(&to) {
    return Some("inside");
  }
  if target.chosen {
    if game_folders.iter().any(|folder| to.starts_with(resolved(folder))) {
      return Some("game");
    }
    // A folder of that name that is not the game's: whatever is in it is the player's.
    let empty = || fs::read_dir(&target.root).is_ok_and(|mut entries| entries.next().is_none());
    if target.root.exists() && !target.is_there() && !empty() {
      return Some("taken");
    }
  }
  // A path the page and the uninstallers can't be told is as good as no path.
  if target.root.to_str().is_none_or(|path| path.contains(['\n', '\r'])) || !can_write(&target.root) {
    return Some("readOnly");
  }
  let on_disk = target.root.ancestors().find(|p| p.exists()).unwrap_or(&target.root);
  (free(on_disk) < needed).then_some("noRoom")
}

/// The folders a chosen one may not be in: uninstalling the game, or its "Delete the application data", empties them.
fn game_folders(app: &tauri::AppHandle) -> Vec<PathBuf> {
  let mut out: Vec<PathBuf> =
    [app.path().app_local_data_dir(), app.path().app_data_dir()].into_iter().filter_map(Result::ok).collect();
  if let Ok(exe) = std::env::current_exe() {
    // macOS: the whole .app, not only the folder in it that holds the program.
    let app_bundle = exe.ancestors().find(|p| p.extension().is_some_and(|ext| ext == "app"));
    out.extend(app_bundle.or(exe.parent()).map(Path::to_path_buf));
  }
  out.extend(steam_install::game_folder(app));
  out
}

fn look_at(app: &tauri::AppHandle, target: Place) -> Result<FolderChoice, String> {
  let current = place(app)?;
  let (files, bytes) = if current.is_there() { movable(&current.root) } else { (Vec::new(), 0) };
  // A folder that has the game's media already (left there earlier) is used as it is.
  let asks = !files.is_empty() && !(target.is_there() && !packs::read_installed(&target.root).is_empty());
  let needed = SPARE_BYTES + if asks { bytes } else { 0 };
  let free = |on: &Path| fs4::available_space(on).unwrap_or(u64::MAX);
  let problem = problem_with(&target, &current, &game_folders(app), needed, free);
  let path = target.root.to_string_lossy().into_owned();
  *PICKED.lock().unwrap() = problem.is_none().then_some(target);
  Ok(FolderChoice { path, problem, asks: asks && problem.is_none(), needed })
}

/// Settings > Downloaded media > Change folder: the system's own folder dialog. Answers what choosing it would mean, or
/// null when the player closed the dialog. Nothing changes until `media_folder_use`.
#[tauri::command]
pub async fn media_folder_pick(window: tauri::WebviewWindow, title: String) -> Result<Option<FolderChoice>, String> {
  let Some(chosen) = window.dialog().file().set_parent(&window).set_title(title).blocking_pick_folder() else {
    return Ok(None);
  };
  let chosen = chosen.into_path().map_err(|e| e.to_string())?;
  look_at(window.app_handle(), Place { root: subfolder_in(&chosen), chosen: true }).map(Some)
}

/// The same for the way back to the default folder.
#[tauri::command(async)]
pub fn media_folder_default(app: tauri::AppHandle) -> Result<FolderChoice, String> {
  let root = default_root(&app)?;
  look_at(&app, Place { root, chosen: false })
}

// ---- Moving ----

#[derive(Clone, Serialize)]
struct Progress {
  done: u64,
  total: u64,
}

/// The two folders of a move. `to` is None once it is known which one is the leftover: `from`.
#[derive(Deserialize, Serialize)]
struct MoveNote {
  from: PathBuf,
  to: Option<PathBuf>,
}

fn remember_move(memory: &Memory, from: &Path, to: Option<&Path>) -> Result<(), String> {
  let note = MoveNote { from: from.to_path_buf(), to: to.map(Path::to_path_buf) };
  memory.write(MOVE, Some(&serde_json::to_string(&note).map_err(|e| e.to_string())?))
}

/// Uses the folder the player was asked about from now on: with `move_files` once what is downloaded is there too, else
/// at once, leaving the files where they are. Answers whether the old copy is all gone (always true when nothing moved);
/// what would not go is tried again at each start.
#[tauri::command]
pub async fn media_folder_use(app: tauri::AppHandle, move_files: bool) -> Result<bool, String> {
  let target = PICKED.lock().unwrap().take().ok_or("no folder chosen")?;
  let (memory, default) = (Memory::of(&app)?, default_root(&app)?);
  // As for a removal: no download, check or removal meanwhile.
  packs::begin_run()?;
  MOVING.store(true, Ordering::SeqCst);
  let reporter = app.clone();
  let result = {
    let _no_prefetch = packs::stop_prefetch().await;
    tauri::async_runtime::spawn_blocking(move || {
      let mut last: Option<Instant> = None;
      change(&memory, &default, &target, move_files, &mut |done, total| {
        if last.is_none_or(|at| at.elapsed() > Duration::from_millis(250)) {
          last = Some(Instant::now());
          let _ = reporter.emit(PROGRESS_EVENT, Progress { done, total });
        }
        packs::is_cancelled()
      })
    })
    .await
    .map_err(|e| e.to_string())
  };
  end_move(&app);
  result?
}

/// In this order: a state read between the two says "moving", never a download under way.
fn end_move(app: &tauri::AppHandle) {
  packs::end_run();
  MOVING.store(false, Ordering::SeqCst);
  // For a page that reloaded meanwhile: it read "running" and waits to hear the end.
  let _ = app.emit("media-packs-finished", ());
}

/// `report` hears the bytes moved of the total and answers whether to stop.
fn change(
  memory: &Memory,
  default: &Path,
  target: &Place,
  move_files: bool,
  report: &mut dyn FnMut(u64, u64) -> bool,
) -> Result<bool, String> {
  // The leftover of an earlier move first: this one's note replaces that one's, and its folder may be the one chosen.
  settle(memory, default);
  let current = place_in(memory, default);
  target.make()?;
  let choose = || memory.write(FOLDER, target.chosen.then(|| target.root.to_str()).flatten());
  if !move_files || !current.is_there() || !packs::read_installed(&target.root).is_empty() {
    choose()?;
    return Ok(true);
  }
  remember_move(memory, &current.root, Some(&target.root))?;
  let moved = copy_all(&current.root, &target.root, report)
    .and_then(|()| {
      fs::rename(target.root.join(LOOSE_FILE), target.root.join(INSTALLED_FILE)).map_err(|e| e.to_string())
    })
    // From here on the new folder is the one in use, whole and checked.
    .and_then(|()| choose());
  // Whichever of the two is not in use now goes: the old copy, or the part of a new one that did not work out.
  let clean = settle(memory, default);
  moved.map(|()| clean)
}

/// Copies every file the game has in `from`, reading each copy back. `LOOSE_FILE` in `to` lists them from before the
/// first, so an unfinished copy can be cleaned up by name.
fn copy_all(from: &Path, to: &Path, report: &mut dyn FnMut(u64, u64) -> bool) -> Result<(), String> {
  // What a removal cut short left there, whose list this one replaces.
  drop_listed(to, &BTreeSet::new())?;
  packs::write_record(to, LOOSE_FILE, &packs::read_installed(from))?;
  let (files, total) = movable(from);
  let mut done = 0;
  for file in files {
    let out = to.join(file.strip_prefix(from).map_err(|e| e.to_string())?);
    copy_file(&file, &out, &mut |bytes| {
      done += bytes;
      report(done, total)
    })
    .map_err(|e| if e == CANCELLED { e } else { format!("{}: {e}", out.display()) })?;
  }
  Ok(())
}

fn copy_file(from: &Path, to: &Path, report: &mut dyn FnMut(u64) -> bool) -> Result<(), String> {
  let mut source = match fs::File::open(from) {
    Ok(file) => file,
    // Missing here already: it stays on the list, and Repair finds it as it would have.
    Err(e) if e.kind() == ErrorKind::NotFound => return Ok(()),
    Err(e) => return Err(e.to_string()),
  };
  if let Some(parent) = to.parent() {
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
  }
  let tmp = copying(to);
  let mut out = fs::File::create(&tmp).map_err(|e| e.to_string())?;
  let mut buf = vec![0u8; 1 << 20];
  let mut crc = crc32fast::Hasher::new();
  loop {
    if report(0) {
      return Err(CANCELLED.into());
    }
    let n = source.read(&mut buf).map_err(|e| e.to_string())?;
    if n == 0 {
      break;
    }
    crc.update(&buf[..n]);
    out.write_all(&buf[..n]).map_err(|e| e.to_string())?;
    report(n as u64);
  }
  out.sync_all().map_err(|e| e.to_string())?;
  drop(out);
  let mut copy = fs::File::open(&tmp).map_err(|e| e.to_string())?;
  let mut back = crc32fast::Hasher::new();
  loop {
    match copy.read(&mut buf).map_err(|e| e.to_string())? {
      0 => break,
      n => back.update(&buf[..n]),
    }
  }
  drop(copy);
  if back.finalize() != crc.finalize() {
    return Err("the copy does not match".into());
  }
  fs::rename(&tmp, to).map_err(|e| e.to_string())
}

/// The name a file has until its copy is whole.
fn copying(out: &Path) -> PathBuf {
  packs::temp_path(out, "moving")
}

// ---- Cleaning up ----

/// Deletes what a move left in the folder that is not in use, if there was one. True when nothing is left to do; false
/// keeps the note for the next start (the drive is away, or a file would not go).
fn settle(memory: &Memory, default: &Path) -> bool {
  let Some(text) = memory.read(MOVE) else { return true };
  let Ok(note) = serde_json::from_str::<MoveNote>(&text) else {
    return memory.write(MOVE, None).is_ok();
  };
  let now = place_in(memory, default).root;
  let left = match note.to {
    Some(to) if to != now => to,
    _ => note.from,
  };
  // Never the folder in use, whatever the note says.
  if left != now {
    let place = Place { chosen: left != default, root: left };
    if place.is_there() {
      if remove_own(&place, false).is_err() {
        let _ = remember_move(memory, &place.root, None);
        return false;
      }
    } else if !place.root.parent().is_some_and(Path::exists) {
      let _ = remember_move(memory, &place.root, None);
      return false;
    }
  }
  memory.write(MOVE, None).is_ok()
}

/// Cleans up after a move the last run of the game did not finish. Off the main thread, with downloads held meanwhile.
pub fn start(app: &tauri::AppHandle) {
  let (Ok(memory), Ok(default)) = (Memory::of(app), default_root(app)) else { return };
  if memory.read(MOVE).is_none() || packs::begin_run().is_err() {
    return;
  }
  MOVING.store(true, Ordering::SeqCst);
  let app = app.clone();
  std::thread::spawn(move || {
    settle(&memory, &default);
    end_move(&app);
  });
}

/// Deletes the files the game put in `place`, each by name, and the folders that leaves empty. Nothing else there is
/// touched. With `keep` the folder stays the game's, empty. An error starts with `partly:` once nothing counts as installed
/// any more (as `media_packs::clear_root`'s does).
pub fn remove_own(place: &Place, keep: bool) -> Result<(), String> {
  let root = &place.root;
  let record = root.join(INSTALLED_FILE);
  // Cut short earlier: that list first, but not a file a pack installed since holds again.
  drop_listed(root, &packs::files_of(root, &packs::read_installed(root)))?;
  if record.exists() {
    fs::rename(&record, root.join(LOOSE_FILE)).map_err(|e| e.to_string())?;
  }
  let partly = |e: String| format!("partly: {e}");
  drop_listed(root, &BTreeSet::new()).map_err(partly)?;
  for partial in partials_of(root).into_iter().chain(partial_files(root, "zip.moving.mcpart")) {
    gone(fs::remove_file(partial)).map_err(partly)?;
  }
  gone(fs::remove_file(root.join(format!("{INSTALLED_FILE}.tmp")))).map_err(partly)?;
  let _ = fs::remove_dir(root.join(PARTIAL_DIR));
  if !keep {
    gone(fs::remove_file(root.join(MARKER))).map_err(partly)?;
    // Only when nothing of the player's is in it.
    let _ = fs::remove_dir(root);
  }
  Ok(())
}

/// Deletes the files `LOOSE_FILE` lists but those in `keep`, and the list once they are gone.
fn drop_listed(root: &Path, keep: &BTreeSet<PathBuf>) -> Result<(), String> {
  let listed: BTreeMap<_, _> = packs::read_record(root, LOOSE_FILE);
  let mut folders = BTreeSet::new();
  for file in packs::files_of(root, &listed) {
    gone(fs::remove_file(copying(&file)))?;
    if !keep.contains(&file) {
      gone(fs::remove_file(&file))?;
    }
    folders.extend(file.ancestors().skip(1).take_while(|dir| *dir != root).map(Path::to_path_buf));
  }
  // Deepest first. One that is not empty stays.
  for folder in folders.iter().rev() {
    let _ = fs::remove_dir(folder);
  }
  gone(fs::remove_file(root.join(format!("{LOOSE_FILE}.tmp"))))?;
  gone(fs::remove_file(root.join(LOOSE_FILE)))
}

#[cfg(test)]
mod tests {
  use super::*;
  use crate::media_packs::InstalledPack;

  /// A temp folder with a memory of its own; both go at the end.
  struct Desk {
    dir: PathBuf,
    memory: Memory,
  }

  impl Desk {
    fn new(name: &str) -> Desk {
      let id = format!("mc-folder-{name}-{}", std::process::id());
      let dir = std::env::temp_dir().join(&id);
      let _ = fs::remove_dir_all(&dir);
      fs::create_dir_all(dir.join("drive")).unwrap();
      let at = if cfg!(windows) { PathBuf::from(format!(r"Software\{id}")) } else { dir.join("memory") };
      Desk { dir, memory: Memory { at } }
    }

    fn default(&self) -> PathBuf {
      self.dir.join("data/media")
    }

    fn here(&self) -> Place {
      Place { root: self.default(), chosen: false }
    }

    fn there(&self) -> Place {
      Place { root: self.dir.join("drive").join(SUBFOLDER), chosen: true }
    }

    /// Two packs and an unfinished download in the default folder.
    fn download(&self) {
      fill(&self.default());
    }

    fn change(&self, target: &Place, move_files: bool) -> Result<bool, String> {
      change(&self.memory, &self.default(), target, move_files, &mut |_, _| false)
    }

    fn now(&self) -> Place {
      place_in(&self.memory, &self.default())
    }
  }

  impl Drop for Desk {
    fn drop(&mut self) {
      let _ = fs::remove_dir_all(&self.dir);
      #[cfg(windows)]
      let _ = windows_registry::CURRENT_USER.remove_tree(self.memory.at.to_str().unwrap());
    }
  }

  const FILES: [(&str, &str); 3] = [("music/title", "a.mp3"), ("music/title", "sub/b.mp3"), ("art", "c.png")];

  fn fill(root: &Path) {
    let mut map = BTreeMap::new();
    for (dir, file) in FILES {
      let path = root.join(dir).join(file);
      fs::create_dir_all(path.parent().unwrap()).unwrap();
      fs::write(path, file).unwrap();
      map
        .entry(dir.to_string())
        .or_insert_with(|| InstalledPack {
          name: dir.into(),
          sha256: "aa".into(),
          dir: dir.into(),
          bytes: 1,
          files: Vec::new(),
        })
        .files
        .push(file.into());
    }
    packs::write_record(root, INSTALLED_FILE, &map).unwrap();
    fs::create_dir_all(root.join(PARTIAL_DIR)).unwrap();
    fs::write(root.join(PARTIAL_DIR).join(format!("{}.zip", "a".repeat(64))), b"part").unwrap();
  }

  fn is_whole(root: &Path) -> bool {
    packs::read_installed(root).len() == 2
      && FILES.iter().all(|(dir, file)| fs::read(root.join(dir).join(file)).is_ok_and(|b| b == file.as_bytes()))
  }

  #[test]
  fn the_default_folder_is_used_until_another_is_chosen() {
    let desk = Desk::new("default");
    assert_eq!(desk.now(), desk.here());
    assert!(desk.now().is_there());
    assert!(desk.change(&desk.there(), false).unwrap());
    assert_eq!(desk.now(), desk.there());
    assert!(desk.now().is_there());
    desk.change(&desk.here(), false).unwrap();
    assert_eq!(desk.now(), desk.here());
  }

  #[test]
  fn a_path_in_any_alphabet_is_remembered() {
    let desk = Desk::new("alphabet");
    desk.memory.write(FOLDER, Some("D:/Música/ゲーム")).unwrap();
    assert_eq!(desk.memory.read(FOLDER).as_deref(), Some("D:/Música/ゲーム"));
    desk.memory.write(FOLDER, None).unwrap();
    desk.memory.write(FOLDER, None).unwrap();
    assert_eq!(desk.memory.read(FOLDER), None);
  }

  #[test]
  fn moving_takes_everything_and_leaves_no_old_copy() {
    let desk = Desk::new("move");
    desk.download();
    fs::write(desk.dir.join("drive/mine.txt"), b"mine").unwrap();
    assert!(desk.change(&desk.there(), true).unwrap());
    assert_eq!(desk.now(), desk.there());
    assert!(is_whole(&desk.there().root));
    assert_eq!(partials_of(&desk.there().root).len(), 1);
    assert!(!desk.there().root.join(LOOSE_FILE).exists());
    assert!(!desk.default().exists());
    assert_eq!(desk.memory.read(MOVE), None);
    // And back: the game's own folder goes, the player's stays with what is theirs.
    assert!(desk.change(&desk.here(), true).unwrap());
    assert!(is_whole(&desk.default()));
    assert!(!desk.there().root.exists());
    assert_eq!(fs::read(desk.dir.join("drive/mine.txt")).unwrap(), b"mine");
  }

  #[test]
  fn a_file_of_the_players_in_the_games_folder_survives_a_move_and_remove_all() {
    let desk = Desk::new("theirs");
    desk.download();
    desk.change(&desk.there(), true).unwrap();
    let theirs = desk.there().root.join("music/title/theirs.mp3");
    fs::write(&theirs, b"theirs").unwrap();
    remove_own(&desk.there(), true).unwrap();
    assert!(theirs.exists());
    assert!(!desk.there().root.join("music/title/a.mp3").exists());
    assert!(!desk.there().root.join("art").exists());
    assert!(desk.there().is_there() && !desk.there().holds_media());
    fill(&desk.there().root);
    desk.change(&desk.here(), true).unwrap();
    assert!(is_whole(&desk.default()));
    assert!(theirs.exists());
  }

  #[test]
  fn leaving_the_files_changes_only_where_the_next_ones_go() {
    let desk = Desk::new("leave");
    desk.download();
    desk.change(&desk.there(), false).unwrap();
    assert!(is_whole(&desk.default()));
    assert!(!desk.now().holds_media());
    // Back where they were left: used as they are, and nothing is copied over them.
    fill(&desk.there().root);
    fs::write(desk.default().join("art/c.png"), b"kept").unwrap();
    desk.change(&desk.here(), true).unwrap();
    assert_eq!(fs::read(desk.default().join("art/c.png")).unwrap(), b"kept");
    assert!(is_whole(&desk.there().root));
  }

  #[test]
  fn a_move_that_stops_partway_changes_nothing() {
    let desk = Desk::new("stopped");
    desk.download();
    // Cancelled with the first file done.
    let stop = |done: u64, _| done > 5;
    let result = change(&desk.memory, &desk.default(), &desk.there(), true, &mut { stop });
    assert_eq!(result, Err(CANCELLED.to_string()));
    assert_eq!(desk.now(), desk.here());
    assert!(is_whole(&desk.default()));
    assert!(!desk.there().root.exists());
    assert_eq!(desk.memory.read(MOVE), None);
  }

  #[test]
  fn a_copy_that_fails_keeps_the_old_folder_in_use() {
    let desk = Desk::new("fails");
    desk.download();
    // A folder stands where a file must go: the write fails, as on a full disk.
    desk.there().make().unwrap();
    fs::create_dir_all(desk.there().root.join("music/title/a.mp3/theirs")).unwrap();
    assert!(desk.change(&desk.there(), true).is_err());
    assert_eq!(desk.now(), desk.here());
    assert!(is_whole(&desk.default()));
  }

  #[test]
  fn a_start_after_a_crash_deletes_the_copy_that_was_not_finished() {
    let desk = Desk::new("crash-before");
    desk.download();
    let to = desk.there();
    to.make().unwrap();
    remember_move(&desk.memory, &desk.default(), Some(&to.root)).unwrap();
    copy_all(&desk.default(), &to.root, &mut |_, _| false).unwrap();
    // Cut off in the middle of a file.
    let cut = copying(&to.root.join("art/c.png"));
    fs::rename(to.root.join("art/c.png"), &cut).unwrap();
    assert!(settle(&desk.memory, &desk.default()));
    assert!(is_whole(&desk.default()));
    assert!(!to.root.exists());
    assert!(desk.dir.join("drive").exists());
    assert_eq!(desk.memory.read(MOVE), None);
  }

  #[test]
  fn a_start_after_a_crash_deletes_the_old_copy_once_the_new_one_is_in_use() {
    let desk = Desk::new("crash-after");
    fill(&desk.default());
    fill(&desk.there().root);
    desk.there().make().unwrap();
    remember_move(&desk.memory, &desk.default(), Some(&desk.there().root)).unwrap();
    desk.memory.write(FOLDER, desk.there().root.to_str()).unwrap();
    // Cut short while deleting: the list is there, one file is gone already.
    fs::rename(desk.default().join(INSTALLED_FILE), desk.default().join(LOOSE_FILE)).unwrap();
    fs::remove_file(desk.default().join("art/c.png")).unwrap();
    assert!(settle(&desk.memory, &desk.default()));
    assert!(!desk.default().exists());
    assert!(is_whole(&desk.there().root));
  }

  #[test]
  fn a_leftover_on_an_unplugged_drive_waits_for_it() {
    let desk = Desk::new("unplugged-leftover");
    desk.download();
    let to = desk.there();
    to.make().unwrap();
    remember_move(&desk.memory, &desk.default(), Some(&to.root)).unwrap();
    copy_all(&desk.default(), &to.root, &mut |_, _| false).unwrap();
    fs::rename(desk.dir.join("drive"), desk.dir.join("unplugged")).unwrap();
    assert!(!settle(&desk.memory, &desk.default()));
    assert!(is_whole(&desk.default()));
    fs::rename(desk.dir.join("unplugged"), desk.dir.join("drive")).unwrap();
    assert!(settle(&desk.memory, &desk.default()));
    assert!(!to.root.exists());
  }

  #[test]
  fn a_note_never_deletes_the_folder_in_use() {
    let desk = Desk::new("in-use");
    desk.download();
    remember_move(&desk.memory, &desk.default(), None).unwrap();
    assert!(settle(&desk.memory, &desk.default()));
    assert!(is_whole(&desk.default()));
  }

  #[test]
  fn an_unplugged_drive_is_missing_and_is_not_made_up_again() {
    let desk = Desk::new("missing");
    desk.download();
    desk.change(&desk.there(), true).unwrap();
    fs::rename(desk.dir.join("drive"), desk.dir.join("unplugged")).unwrap();
    assert!(!desk.now().is_there());
    // Linux can leave the mount's folder there, empty.
    fs::create_dir(desk.dir.join("drive")).unwrap();
    assert!(!desk.now().is_there());
    assert!(make_dir(&desk.there().root.join(PARTIAL_DIR)).is_err());
    // Another choice while it is away moves nothing and leaves it alone.
    desk.change(&desk.here(), true).unwrap();
    assert!(is_whole(&desk.dir.join("unplugged").join(SUBFOLDER)));
  }

  fn problem(target: &Place, current: &Place, game: &[PathBuf], free: u64) -> Option<&'static str> {
    problem_with(target, current, game, 100, |_| free)
  }

  #[test]
  fn a_folder_that_would_not_work_is_refused() {
    let desk = Desk::new("refused");
    desk.download();
    let (here, there) = (desk.here(), desk.there());
    let chosen = |path: PathBuf| Place { root: subfolder_in(&path), chosen: true };
    assert_eq!(problem(&there, &here, &[], 100), None);
    assert!(!there.root.exists(), "looking leaves nothing behind");
    assert_eq!(problem(&there, &here, &[], 99), Some("noRoom"));
    assert_eq!(problem(&here, &here, &[], 100), Some("same"));
    assert_eq!(problem(&chosen(desk.default()), &here, &[], 100), Some("inside"));
    assert_eq!(problem(&chosen(desk.default().join("art")), &here, &[], 100), Some("inside"));
    assert_eq!(problem(&there, &here, &[desk.dir.join("drive")], 100), Some("game"));
    // A parent that is not there stands in for one that can't be written to.
    assert_eq!(problem(&chosen(desk.dir.join("nowhere")), &here, &[], 100), Some("readOnly"));
    fs::create_dir(&there.root).unwrap();
    assert_eq!(problem(&there, &here, &[], 100), None);
    fs::write(there.root.join("holiday.png"), b"x").unwrap();
    assert_eq!(problem(&there, &here, &[], 100), Some("taken"));
  }

  #[test]
  fn choosing_the_games_own_folder_is_choosing_the_one_around_it() {
    let desk = Desk::new("own");
    let there = desk.there();
    there.make().unwrap();
    assert_eq!(subfolder_in(&there.root), there.root);
    assert_eq!(subfolder_in(&desk.dir.join("drive")), there.root);
    assert_eq!(problem(&there, &there, &[], 100), Some("same"));
    // A missing one may be made again.
    fs::remove_file(there.root.join(MARKER)).unwrap();
    assert_eq!(problem(&there, &there, &[], 100), None);
  }
}
