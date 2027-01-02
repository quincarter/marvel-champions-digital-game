//! Where the downloaded media (media_packs.rs) is kept: the game's own data folder, or a folder the player chose in
//! Settings > Downloaded media (#1827).
//!
//! In a chosen folder everything goes into one subfolder of the game's own (`SUBFOLDER`), which holds a marker file with
//! this install's id. The game touches a chosen place only with that marker there, so nothing else in the player's folder,
//! and nothing of another player's game, is ever at risk. A chosen folder whose marker can't be found (an unplugged drive)
//! is "missing": nothing is read from it or written to it, and nothing downloads to the default place instead.
//!
//! One small file in the data folder (`RECORD_FILE`) holds the choice, and every other folder that has files of the game's
//! in it. It is on the disk before anything relies on it.
//!
//! A move copies every file, reads each copy back, and only then changes the choice: one write, which also notes the old
//! folder as a leftover. The folder being filled is noted from before the first file. So a start after a crash, a full disk
//! or a pulled plug knows which files have to go (`settle`), and they go only while the folder in use has its own copies.
//!
//! Every uninstaller runs the game itself with `--remove-media` (`remove_media_if_asked`), so only this code deletes
//! files in a chosen folder: windows/uninstall-media.*, linux/preremove-media.sh, scripts/linux/install-for-steam.sh.
//! The Steam script also deletes the default folder itself.

use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};
use std::ffi::OsStr;
use std::fs;
use std::hash::{BuildHasher, Hasher};
use std::io::{ErrorKind, Read, Write};
use std::path::{Path, PathBuf};
use std::sync::{mpsc, Mutex};
use std::time::{Duration, Instant};
use tauri::{Emitter, Manager};
use tauri_plugin_dialog::DialogExt;

use crate::media_packs::{self as packs, InstalledPack, Run, CANCELLED, INSTALLED_FILE, PARTIAL_DIR};
use crate::{background, steam_install};

/// The one folder the game makes in the folder the player chose.
const SUBFOLDER: &str = "Marvel Champions Media";
/// Says that a chosen subfolder is the game's own, and which install's (its last line).
const MARKER: &str = ".marvel-champions-media";
/// The choice, in the data folder. scripts/linux/install-for-steam.sh looks for it by this name.
const RECORD_FILE: &str = "media-folder.json";
/// Files that are here but that no installed pack holds: a copy or an unpacking pack not finished yet, or a folder being
/// cleaned up. Listed before the first of them is there, so that a run cut short leaves none nobody knows of.
pub const LOOSE_FILE: &str = ".moving.json";
/// There while a setup that installs the game again has the old version removed (windows/uninstall-media.nsh).
const KEEP_FILE: &str = "keep-media";
/// What must stay free beside the files moved in, and the least a folder needs to be worth choosing.
const SPARE_BYTES: u64 = 200_000_000;
const PROGRESS_EVENT: &str = "media-folder-progress";
pub const MISSING: &str = "the media folder is missing";

/// The folder the player was last asked about (`media_folder_pick`, `media_folder_default`). Kept here, so the page never
/// names a path to write to.
static PICKED: Mutex<Option<PathBuf>> = Mutex::new(None);

// ---- What is remembered ----

/// A folder that has files of the game's in it and is not the one in use.
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
struct Leftover {
  root: PathBuf,
  /// A move was filling it: only what that move copied goes. Else it was moved out of, and all the game's files go.
  copy: bool,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
struct Record {
  /// This install, as it signs the folders it makes (`MARKER`).
  id: String,
  /// The folder the player chose; None for the default one.
  folder: Option<PathBuf>,
  /// What a move has still to delete.
  #[serde(default)]
  leftovers: Vec<Leftover>,
  /// Folders the player left with the files in them: only uninstalling deletes those.
  #[serde(default)]
  left: Vec<PathBuf>,
}

impl Record {
  fn new() -> Record {
    // No secret, only unlikely to be another install's.
    let random = || std::collections::hash_map::RandomState::new().build_hasher().finish();
    Record { id: format!("{:016x}{:016x}", random(), random()), folder: None, leftovers: Vec::new(), left: Vec::new() }
  }

  fn at(&self, root: &Path, default: &Path) -> Place {
    place_of(&self.id, root, default)
  }

  /// The folder in use, there or not.
  fn place(&self, default: &Path) -> Place {
    self.at(self.folder.as_deref().unwrap_or(default), default)
  }
}

/// Where the record is kept.
#[derive(Clone)]
struct Memory {
  file: PathBuf,
}

impl Memory {
  fn in_data(data: &Path) -> Memory {
    Memory { file: data.join(RECORD_FILE) }
  }

  fn read(&self) -> Result<Record, String> {
    match fs::read(&self.file) {
      // Written whole or not at all, so one that can't be read was spoiled by something else: back to the default folder.
      Ok(bytes) => Ok(serde_json::from_slice(&bytes).unwrap_or_else(|_| Record::new())),
      Err(e) if e.kind() == ErrorKind::NotFound => Ok(Record::new()),
      Err(e) => Err(e.to_string()),
    }
  }

  fn write(&self, record: &Record) -> Result<(), String> {
    if let Some(data) = self.file.parent() {
      fs::create_dir_all(data).map_err(|e| e.to_string())?;
    }
    packs::write_whole(&self.file, &serde_json::to_vec(record).map_err(|e| e.to_string())?)
  }
}

/// A media folder: the default one, or the game's subfolder in a folder the player chose.
#[derive(Clone, Debug, PartialEq)]
pub struct Place {
  pub root: PathBuf,
  /// The id a chosen folder's marker must have; None for the default folder, which needs no marker.
  owner: Option<String>,
}

impl Place {
  pub fn is_chosen(&self) -> bool {
    self.owner.is_some()
  }

  /// Whether it can be used now. The default always can (it is made when it is not there).
  pub fn is_there(&self) -> bool {
    self.owner.as_ref().is_none_or(|id| {
      fs::read_to_string(self.root.join(MARKER)).is_ok_and(|text| text.lines().last() == Some(id.as_str()))
    })
  }

  /// The packs in it. None in a folder that is missing, also when only its marker is: nothing is read from it then.
  pub fn installed(&self) -> BTreeMap<String, InstalledPack> {
    if self.is_there() { packs::read_installed(&self.root) } else { BTreeMap::new() }
  }

  /// Whether it holds something the game downloaded, finished or not. In a chosen folder a file of the player's own does
  /// not count.
  pub fn holds_media(&self) -> bool {
    !packs::read_installed(&self.root).is_empty()
      || self.root.join(LOOSE_FILE).is_file()
      || !partial_files(&self.root).is_empty()
  }

  /// Whether there is anything of the game's to delete in it. The default folder is the game's, whatever is in it.
  pub fn has_files(&self) -> bool {
    self.is_there() && if self.is_chosen() { self.holds_media() } else { packs::holds_files(&self.root) }
  }

  /// Makes the folder, and signs a chosen one. Never the folder around it: that one is the player's.
  fn make(&self) -> Result<(), String> {
    let Some(id) = &self.owner else {
      return fs::create_dir_all(&self.root).map_err(|e| e.to_string());
    };
    match fs::create_dir(&self.root) {
      Err(e) if e.kind() != ErrorKind::AlreadyExists => return Err(e.to_string()),
      _ => {}
    }
    if self.is_there() {
      return Ok(());
    }
    let text = format!("Marvel Champions keeps its downloaded pictures and music in this folder.\n{id}\n");
    packs::write_whole(&self.root.join(MARKER), text.as_bytes())
  }
}

pub fn place_of(id: &str, root: &Path, default: &Path) -> Place {
  Place { root: root.to_path_buf(), owner: (root != default).then(|| id.to_string()) }
}

pub fn data_folder(app: &tauri::AppHandle) -> Result<PathBuf, String> {
  app.path().app_local_data_dir().map_err(|e| e.to_string())
}

fn default_root(data: &Path) -> PathBuf {
  data.join("media")
}

/// The media folder in use, there or not.
pub fn place(app: &tauri::AppHandle) -> Result<Place, String> {
  place_in(&data_folder(app)?)
}

/// Every picture the game draws comes through here, so it reads the record and nothing else: looking at a folder used
/// before can take many seconds, on a network share that is away.
fn place_in(data: &Path) -> Result<Place, String> {
  Ok(Memory::in_data(data).read()?.place(&default_root(data)))
}

/// Whether a folder the game used before still has files of its, as far as half a second tells: one on a share that is
/// away counts as having none.
pub fn has_files_elsewhere(app: &tauri::AppHandle) -> bool {
  let Ok(data) = data_folder(app) else { return false };
  within(Duration::from_millis(500), move || any_elsewhere(&data)).unwrap_or(false)
}

fn any_elsewhere(data: &Path) -> bool {
  let default = default_root(data);
  Memory::in_data(data)
    .read()
    .is_ok_and(|record| others_in(data, &record).iter().any(|root| record.at(root, &default).has_files()))
}

/// What `work` answers, or None when it takes longer than `time`. It then ends on its own.
fn within<T: Send + 'static>(time: Duration, work: impl FnOnce() -> T + Send + 'static) -> Option<T> {
  let (send, answer) = mpsc::channel();
  std::thread::spawn(move || send.send(work()));
  answer.recv_timeout(time).ok()
}

// ---- What is in a folder ----

/// The files of `PARTIAL_DIR` named `<sha256>.zip`: only names the downloader gives.
fn partial_files(root: &Path) -> Vec<PathBuf> {
  let named = |name: &str| name.strip_suffix(".zip").is_some_and(packs::valid_sha256);
  let dir = root.join(PARTIAL_DIR);
  if is_link(&dir) {
    return Vec::new();
  }
  let entries = fs::read_dir(dir).into_iter().flatten().flatten();
  entries.filter(|entry| entry.file_name().to_str().is_some_and(named)).map(|entry| entry.path()).collect()
}

fn is_link(path: &Path) -> bool {
  // A junction counts on Windows, as it does for std.
  fs::symlink_metadata(path).is_ok_and(|found| found.file_type().is_symlink())
}

/// What a file manager leaves in any folder it shows, and what is left of a marker that could not be written.
fn is_stray(name: &OsStr) -> bool {
  let name = name.to_string_lossy();
  let strays = [".DS_Store", "Thumbs.db", "desktop.ini", ".marvel-champions-media.tmp"];
  name.starts_with("._") || strays.iter().any(|stray| name.eq_ignore_ascii_case(stray))
}

/// The strays in a folder that holds nothing else, or None.
fn only_strays(dir: &Path) -> Option<Vec<PathBuf>> {
  let entries: Vec<_> = fs::read_dir(dir).ok()?.collect::<Result<_, _>>().ok()?;
  entries.iter().all(|e| is_stray(&e.file_name())).then(|| entries.iter().map(|e| e.path()).collect())
}

/// Whether nothing is in a folder but strays, and folders of which that is true too.
fn holds_nothing(dir: &Path) -> bool {
  let is_nothing = |entry: fs::DirEntry| {
    is_stray(&entry.file_name()) || (entry.file_type().is_ok_and(|kind| kind.is_dir()) && holds_nothing(&entry.path()))
  };
  fs::read_dir(dir).is_ok_and(|mut entries| entries.all(|entry| entry.is_ok_and(is_nothing)))
}

/// Deletes a folder unless something of the player's is in it. A link is the player's.
pub fn remove_if_empty(dir: &Path) {
  if is_link(dir) {
    return;
  }
  for stray in only_strays(dir).unwrap_or_default() {
    let _ = fs::remove_file(stray);
  }
  let _ = fs::remove_dir(dir);
}

/// A folder that is not there although its drive is. An empty folder around it is where a drive that is away would show up,
/// so that proves nothing. Another drive in its place does pass for it: what is on the first one then stays there.
fn is_deleted(root: &Path) -> bool {
  fs::symlink_metadata(root).is_err_and(|e| e.kind() == ErrorKind::NotFound)
    && root.parent().and_then(|parent| fs::read_dir(parent).ok()).is_some_and(|mut entries| entries.next().is_some())
}

/// What a move takes from one folder to another.
struct Load {
  packs: BTreeMap<String, InstalledPack>,
  /// Every file of those packs, and the unfinished downloads.
  files: Vec<PathBuf>,
  bytes: u64,
}

/// The packs of `from` that `to` lacks, or has in another version or not whole, and the unfinished downloads it lacks. One
/// that Repair found damaged (it has no checksum) never replaces a whole one.
fn load_for(from: &Path, to: &Path) -> Load {
  let there = packs::read_installed(to);
  let mut packs = packs::read_installed(from);
  packs.retain(|name, pack| {
    !there.get(name).is_some_and(|other| {
      let one = BTreeMap::from([(name.clone(), other.clone())]);
      (other.sha256 == pack.sha256 || pack.sha256.is_empty())
        && packs::files_of(to, &one).iter().all(|file| file.is_file())
    })
  });
  let mut files: Vec<PathBuf> = packs::files_of(from, &packs).into_iter().collect();
  let partials = partial_files(from);
  files.extend(partials.into_iter().filter(|p| !to.join(PARTIAL_DIR).join(p.file_name().unwrap_or_default()).exists()));
  let bytes = files.iter().map(|file| fs::metadata(file).map(|m| m.len()).unwrap_or(0)).sum();
  Load { packs, files, bytes }
}

// ---- Choosing ----

/// What the player is told about a folder before anything changes.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderChoice {
  path: String,
  /// Why it can't be used: `same`, `inside`, `game`, `other`, `taken`, `readOnly` or `noRoom`; None when it can.
  problem: Option<&'static str>,
  /// Something is downloaded that could be moved there: ask first.
  asks: bool,
  /// The free space it needs, in bytes: to move what is downloaded when it asks, else to be used at all.
  needed: u64,
  /// What is downloaded fits there.
  fits: bool,
}

/// The game's own folder in the folder the player chose; that folder itself when it is one already.
fn subfolder_in(chosen: &Path) -> PathBuf {
  let is_ours = chosen.join(MARKER).is_file() || !packs::read_installed(chosen).is_empty();
  if is_ours && chosen.file_name().is_some_and(|name| name == SUBFOLDER) {
    chosen.to_path_buf()
  } else {
    chosen.join(SUBFOLDER)
  }
}

/// `path` with links resolved, also when its last folders are not there yet.
fn resolved(path: &Path) -> PathBuf {
  #[cfg(test)]
  tests::RESOLVED.with(|count| count.set(count.get() + 1));
  if let Ok(real) = fs::canonicalize(path) {
    return real;
  }
  match (path.parent(), path.file_name()) {
    (Some(parent), Some(name)) => resolved(parent).join(name),
    _ => path.to_path_buf(),
  }
}

/// Whether two paths are one folder, however each leads there. What may be deleted is decided with this alone: a folder in
/// use can have been chosen through a link, and noted without it.
fn is_same(one: &Path, other: &Path) -> bool {
  resolved(one) == resolved(other)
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

/// The free space where `root` is or will be.
fn free_at(root: &Path) -> u64 {
  let on_disk = root.ancestors().find(|p| p.exists()).unwrap_or(root);
  fs4::available_space(on_disk).unwrap_or(u64::MAX)
}

/// Why `target` can't be the media folder, if it can't. `game_folders` are the game's own (its program, its data).
fn problem_with(target: &Place, current: &Place, game_folders: &[PathBuf], free: u64) -> Option<&'static str> {
  let (to, from) = (resolved(&target.root), resolved(&current.root));
  let again = to == from;
  if again {
    // A missing folder may be made again where it was.
    if current.is_there() {
      return Some("same");
    }
  } else if to.starts_with(&from) || from.starts_with(&to) {
    return Some("inside");
  }
  if target.is_chosen() {
    if game_folders.iter().any(|folder| to.starts_with(resolved(folder))) {
      return Some("game");
    }
    if !target.is_there() {
      // Another player's game, or one that was here before this one: what is in it may be in use.
      if target.root.join(MARKER).is_file() {
        return Some("other");
      }
      // A folder of that name that is not the game's: whatever is in it is the player's. One with a list of packs is the
      // game's, its marker lost.
      let free_to_use = again || holds_nothing(&target.root) || !packs::read_installed(&target.root).is_empty();
      if target.root.exists() && !free_to_use {
        return Some("taken");
      }
    }
  }
  // A path that can't be written down is as good as no path.
  if target.root.to_str().is_none() || !can_write(&target.root) {
    return Some("readOnly");
  }
  (free < SPARE_BYTES).then_some("noRoom")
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

fn choice_of(target: &Place, current: &Place, game_folders: &[PathBuf], free: u64) -> FolderChoice {
  let problem = problem_with(target, current, game_folders, free);
  let load = (problem.is_none() && current.is_there()).then(|| load_for(&current.root, &target.root));
  let bytes = load.as_ref().map_or(0, |load| load.bytes);
  FolderChoice {
    path: target.root.to_string_lossy().into_owned(),
    problem,
    asks: load.is_some_and(|load| !load.files.is_empty()),
    needed: SPARE_BYTES + bytes,
    fits: free >= SPARE_BYTES + bytes,
  }
}

/// `root` is the folder asked about; None for the default one.
fn look_at(app: &tauri::AppHandle, root: Option<PathBuf>) -> Result<FolderChoice, String> {
  let data = data_folder(app)?;
  let (record, default) = (Memory::in_data(&data).read()?, default_root(&data));
  let target = record.at(root.as_deref().unwrap_or(&default), &default);
  let choice = choice_of(&target, &record.place(&default), &game_folders(app), free_at(&target.root));
  *PICKED.lock().unwrap() = choice.problem.is_none().then_some(target.root);
  Ok(choice)
}

/// Settings > Downloaded media > Change folder: the system's own folder dialog. Answers what choosing it would mean, or
/// null when the player closed the dialog. Nothing changes until `media_folder_use`.
#[tauri::command]
pub async fn media_folder_pick(window: tauri::WebviewWindow, title: String) -> Result<Option<FolderChoice>, String> {
  let Some(chosen) = window.dialog().file().set_parent(&window).set_title(title).blocking_pick_folder() else {
    return Ok(None);
  };
  let chosen = chosen.into_path().map_err(|e| e.to_string())?;
  look_at(window.app_handle(), Some(subfolder_in(&chosen))).map(Some)
}

/// The same for the way back to the default folder.
#[tauri::command(async)]
pub fn media_folder_default(app: tauri::AppHandle) -> Result<FolderChoice, String> {
  look_at(&app, None)
}

// ---- Moving ----

#[derive(Clone, Serialize)]
struct Progress {
  done: u64,
  total: u64,
  /// The new folder is in use and only the old copy is still to go: nothing to cancel any more.
  cleaning: bool,
}

/// Uses the folder the player was asked about from now on: with `move_files` once what is downloaded is there too, else
/// at once, leaving the files where they are. Answers whether the old copy is all gone (always true when nothing moved);
/// what would not go is tried again at each start.
#[tauri::command]
pub async fn media_folder_use(app: tauri::AppHandle, move_files: bool) -> Result<bool, String> {
  let root = PICKED.lock().unwrap().take().ok_or("no folder chosen")?;
  let data = data_folder(&app)?;
  // As for a removal: no download, check or removal meanwhile.
  packs::begin_run(Run::Move)?;
  let reporter = app.clone();
  let result = {
    let _no_prefetch = packs::stop_prefetch().await;
    tauri::async_runtime::spawn_blocking(move || {
      let mut last: Option<Instant> = None;
      let mut report = |done, total| {
        if last.is_none_or(|at| at.elapsed() > Duration::from_millis(250)) {
          last = Some(Instant::now());
          let _ = reporter.emit(PROGRESS_EVENT, Progress { done, total, cleaning: false });
        }
        packs::is_cancelled()
      };
      let mut cleaning = || {
        let _ = reporter.emit(PROGRESS_EVENT, Progress { done: 0, total: 0, cleaning: true });
      };
      change(&Memory::in_data(&data), &default_root(&data), &root, move_files, &mut report, &mut cleaning)
    })
    .await
    .map_err(|e| e.to_string())
  };
  end_move(&app);
  result?
}

fn end_move(app: &tauri::AppHandle) {
  packs::end_run();
  // For a page that reloaded meanwhile: it read "running" and waits to hear the end.
  let _ = app.emit("media-packs-finished", ());
}

/// `report` hears the bytes moved of the total and answers whether to stop. `cleaning` hears that the files are moved,
/// and only the old copy is still to be deleted.
fn change(
  memory: &Memory,
  default: &Path,
  root: &Path,
  move_files: bool,
  report: &mut dyn FnMut(u64, u64) -> bool,
  cleaning: &mut dyn FnMut(),
) -> Result<bool, String> {
  let mut record = memory.read()?;
  // The folder chosen now is no leftover any more, whatever is in it. Only an unfinished copy there is undone first.
  record.leftovers.retain(|left| left.copy || !is_same(&left.root, root));
  memory.write(&record)?;
  settle(memory, default);
  record = memory.read()?;
  let (from, to) = (record.place(default), record.at(root, default));
  let again = is_same(&from.root, &to.root);
  let moves = move_files && !again;
  if moves && !is_usable(&from) {
    return Err(MISSING.into());
  }
  to.make()?;
  // What a removal cut short left there.
  drop_listed(&to.root, &held(&to.root))?;
  if moves {
    record.leftovers.retain(|left| !is_same(&left.root, &to.root));
    record.leftovers.push(Leftover { root: to.root.clone(), copy: true });
    memory.write(&record)?;
    if let Err(error) = copy_all(&from, &to, report) {
      settle(memory, default);
      return Err(error);
    }
  }
  record.leftovers.retain(|left| !is_same(&left.root, &to.root));
  record.left.retain(|left| !is_same(left, &to.root) && !is_same(left, &from.root));
  record.folder = to.is_chosen().then(|| to.root.clone());
  if moves {
    record.leftovers.push(Leftover { root: from.root.clone(), copy: false });
  } else if from.is_chosen() && !again {
    record.left.push(from.root.clone());
  }
  // The one write that decides which folder is in use. With a move, the new one is whole and checked by now.
  if let Err(error) = memory.write(&record) {
    settle(memory, default);
    return Err(error);
  }
  if moves {
    cleaning();
  }
  settle(memory, default);
  Ok(!memory.read()?.leftovers.iter().any(|left| is_same(&left.root, &from.root)))
}

/// There, folder and all: a default folder counts as there even before it is made.
fn is_usable(place: &Place) -> bool {
  place.is_there() && place.root.is_dir()
}

/// The files the packs installed in `root` hold, and the unfinished downloads there.
fn held(root: &Path) -> BTreeSet<PathBuf> {
  packs::files_of(root, &packs::read_installed(root)).into_iter().chain(partial_files(root)).collect()
}

/// Copies every file of the game's that `to` lacks, reading each copy back, and then lists both folders' packs there.
/// `LOOSE_FILE` lists what is on its way from before the first file until `settle`, so an unfinished copy can be undone by
/// name.
fn copy_all(from: &Place, to: &Place, report: &mut dyn FnMut(u64, u64) -> bool) -> Result<(), String> {
  let load = load_for(&from.root, &to.root);
  let before = packs::read_installed(&to.root);
  let mut joined = before.clone();
  let mut loose = load.packs.clone();
  for name in load.packs.keys() {
    // Another version of it there is replaced: its files go too.
    if let Some(old) = joined.remove(name) {
      add_beside(&mut loose, old);
    }
  }
  let partial_dir = from.root.join(PARTIAL_DIR);
  let partial = |file: &PathBuf| Some(file.strip_prefix(&partial_dir).ok()?.to_str()?.to_string());
  let files = load.files.iter().filter_map(partial).collect();
  let name = "unfinished downloads".to_string();
  add_beside(&mut loose, InstalledPack { name, sha256: String::new(), dir: PARTIAL_DIR.into(), bytes: 0, files });
  packs::write_record(&to.root, LOOSE_FILE, &loose)?;
  if joined.len() != before.len() {
    packs::write_record(&to.root, INSTALLED_FILE, &joined)?;
  }
  let (mut done, mut folders) = (0, BTreeSet::new());
  for file in &load.files {
    if report(done, load.bytes) {
      return Err(CANCELLED.into());
    }
    if !file.exists() {
      // One file missing from a folder that is there: it stays listed, and Repair finds it as it would have.
      if is_usable(from) {
        continue;
      }
      return Err(MISSING.into());
    }
    let inside = file.strip_prefix(&from.root).map_err(|e| e.to_string())?;
    let out = to.root.join(inside);
    packs::make_dirs_in(&to.root, inside.parent())?;
    copy_file(file, &out, &mut |bytes| {
      done += bytes;
      report(done, load.bytes)
    })
    .map_err(|e| if e == CANCELLED { e } else { format!("{}: {e}", out.display()) })?;
    folders.extend(out.ancestors().skip(1).take_while(|dir| dir.starts_with(&to.root)).map(Path::to_path_buf));
  }
  if !is_usable(from) || !is_usable(to) {
    return Err(MISSING.into());
  }
  // The names of the new files, before the list that says they are there.
  folders.iter().for_each(|folder| packs::flush_name(&folder.join(MARKER)));
  joined.extend(load.packs);
  packs::write_record(&to.root, INSTALLED_FILE, &joined)
}

/// Lists `pack` too, under another name when its own is taken.
fn add_beside(list: &mut BTreeMap<String, InstalledPack>, mut pack: InstalledPack) {
  while list.contains_key(&pack.name) {
    pack.name.push('+');
  }
  list.insert(pack.name.clone(), pack);
}

fn copy_file(from: &Path, to: &Path, report: &mut dyn FnMut(u64) -> bool) -> Result<(), String> {
  let mut source = fs::File::open(from).map_err(|e| e.to_string())?;
  let tmp = copying(to);
  let mut out = fs::File::create(&tmp).map_err(|e| e.to_string())?;
  let mut buf = vec![0u8; 1 << 20];
  let mut crc = crc32fast::Hasher::new();
  loop {
    let n = source.read(&mut buf).map_err(|e| e.to_string())?;
    if n == 0 {
      break;
    }
    crc.update(&buf[..n]);
    out.write_all(&buf[..n]).map_err(|e| e.to_string())?;
    if report(n as u64) {
      return Err(CANCELLED.into());
    }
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

/// Deletes what moves left in folders not in use. True when nothing is left to do; what has to wait (a drive is away, a
/// file would not go, the folder in use is not whole) stays noted for the next start.
fn settle(memory: &Memory, default: &Path) -> bool {
  let Ok(mut record) = memory.read() else { return false };
  if record.leftovers.is_empty() {
    return true;
  }
  let now = record.place(default);
  if now.is_there() {
    // A finished move's own list, with the files of versions it replaced.
    let _ = drop_listed(&now.root, &held(&now.root));
  }
  let before = record.leftovers.len();
  record.leftovers.retain(|left| {
    // Never the folder in use, whatever the note says.
    if is_same(&left.root, &now.root) {
      return false;
    }
    let place = place_of(&record.id, &left.root, default);
    if !place.is_there() {
      // Without its marker it is done with already, or not this game's.
      return !left.root.exists() && !is_deleted(&left.root);
    }
    let gone = may_go(left, &now) && if left.copy { undo_copy(&place) } else { remove_own(&place, false) }.is_ok();
    !gone
  });
  let clean = record.leftovers.is_empty();
  if record.leftovers.len() != before && memory.write(&record).is_err() {
    return false;
  }
  clean
}

/// Whether the files in `left` can be spared: the folder in use is there, and has every file it should have that `left`
/// has too. A folder moved out of also needs the other's list of packs to be there.
fn may_go(left: &Leftover, now: &Place) -> bool {
  let listed = |root: &Path| root.join(INSTALLED_FILE).is_file();
  is_usable(now)
    && (left.copy || listed(&now.root) || !listed(&left.root))
    && held(&now.root).iter().all(|file| {
      file.is_file() || !file.strip_prefix(&now.root).is_ok_and(|inside| left.root.join(inside).is_file())
    })
}

/// Cleans up after a move the last run of the game did not finish. Off the main thread, with downloads held meanwhile.
pub fn start(app: &tauri::AppHandle) {
  let Ok(data) = data_folder(app) else { return };
  let memory = Memory::in_data(&data);
  let Ok(record) = memory.read() else { return };
  if record.leftovers.is_empty() {
    return;
  }
  let app = app.clone();
  std::thread::spawn(move || {
    // Looked at before the run is taken: a share that is away can take long to say so, and downloads would wait for it.
    if can_settle(&record, &default_root(&data)) && packs::begin_run(Run::Move).is_ok() {
      settle(&memory, &default_root(&data));
      end_move(&app);
    }
  });
}

/// Whether `settle` can do anything now: the folder in use is there, and so is a leftover, or the player deleted it.
fn can_settle(record: &Record, default: &Path) -> bool {
  record.place(default).is_there()
    && record.leftovers.iter().any(|left| left.root.exists() || is_deleted(&left.root))
}

/// Deletes what an unfinished move copied to `place`. What was there before it stays, and a folder made for it goes.
fn undo_copy(place: &Place) -> Result<(), String> {
  let root = &place.root;
  let copied: BTreeMap<_, _> = packs::read_record(root, LOOSE_FILE);
  let mut stays = packs::read_installed(root);
  let before = stays.len();
  stays.retain(|name, pack| !copied.get(name).is_some_and(|copy| copy.sha256 == pack.sha256));
  if stays.len() != before {
    packs::write_record(root, INSTALLED_FILE, &stays)?;
  }
  drop_listed(root, &packs::files_of(root, &stays))?;
  if stays.is_empty() && partial_files(root).is_empty() {
    // A link there was the player's before the move.
    return remove_own(place, is_link(root));
  }
  Ok(())
}

/// Deletes the files the game put in `place`, each by name, and the folders that leaves empty. Nothing else there is
/// touched, and no link in it is followed. One that will not go does not stop the rest: the first error is the answer, and
/// what is left stays listed. With `keep` the folder stays the game's, empty. An error starts with `partly:` once nothing
/// counts as installed any more (as `media_packs::clear_root`'s does).
pub fn remove_own(place: &Place, keep: bool) -> Result<(), String> {
  if !place.is_there() {
    return Err(MISSING.into());
  }
  // The folder itself can be a link: a player keeps `media` on another drive with one. Its files go from where they are.
  let linked = is_link(&place.root);
  let real = if linked { fs::canonicalize(&place.root).map_err(|_| MISSING.to_string())? } else { place.root.clone() };
  let root = &real;
  if linked && !place.is_chosen() && root.join(MARKER).exists() {
    // It leads to a folder that was chosen, maybe by another install: only the link is this one's.
    return if keep { Ok(()) } else { drop_link(&place.root) };
  }
  let record = root.join(INSTALLED_FILE);
  // Cut short earlier: that list first, but not a file a pack installed since holds again.
  if drop_listed(root, &held(root)).is_ok() {
    gone(fs::rename(&record, root.join(LOOSE_FILE)))?;
  } else {
    let mut loose = packs::read_record(root, LOOSE_FILE);
    packs::read_installed(root).into_values().for_each(|pack| add_beside(&mut loose, pack));
    packs::write_record(root, LOOSE_FILE, &loose)?;
    gone(fs::remove_file(&record))?;
  }
  let partly = |e: String| format!("partly: {e}");
  let result = drop_listed(root, &BTreeSet::new())
    .and(drop_all(partial_files(root)))
    .and(gone(fs::remove_file(root.join(format!("{INSTALLED_FILE}.tmp")))));
  remove_if_empty(&root.join(PARTIAL_DIR));
  result.map_err(partly)?;
  if keep {
    return packs::write_record(root, INSTALLED_FILE, &BTreeMap::new()).map_err(partly);
  }
  if place.is_chosen() {
    // Last, and it must have been there still: on a drive pulled out meanwhile every file above was "gone" too.
    fs::remove_file(root.join(MARKER)).map_err(|e| partly(e.to_string()))?;
  }
  if linked {
    return drop_link(&place.root).map_err(partly);
  }
  remove_if_empty(root);
  Ok(())
}

/// Deletes every one of `files` that will go, and answers the first error.
fn drop_all(files: impl IntoIterator<Item = PathBuf>) -> Result<(), String> {
  files.into_iter().fold(Ok(()), |result, file| result.and(gone(fs::remove_file(file))))
}

/// Deletes a link and not what it leads to. On Windows one to a folder goes as a folder does.
fn drop_link(link: &Path) -> Result<(), String> {
  gone(fs::remove_dir(link).or_else(|_| fs::remove_file(link)))
}

/// Deletes `path` with everything in it that will go, following no link, and answers the first error.
fn drop_whole(path: &Path) -> Result<(), String> {
  if is_link(path) {
    return drop_link(path);
  }
  if !path.is_dir() {
    return gone(fs::remove_file(path));
  }
  let entries = fs::read_dir(path).map_err(|e| e.to_string())?;
  let inside = entries.flatten().fold(Ok(()), |result, entry| result.and(drop_whole(&entry.path())));
  inside.and(gone(fs::remove_dir(path)))
}

/// A removal's result, where what was not there is fine too.
fn gone(result: std::io::Result<()>) -> Result<(), String> {
  match result {
    Err(e) if e.kind() != ErrorKind::NotFound => Err(e.to_string()),
    _ => Ok(()),
  }
}

/// Deletes the files `LOOSE_FILE` lists but those in `keep`, and the list once they are all gone. A file behind a link
/// stays. Answers the first error, with every other file gone.
fn drop_listed(root: &Path, keep: &BTreeSet<PathBuf>) -> Result<(), String> {
  /// Whether `dir` is in `root` by real folders only.
  fn is_inside(dir: &Path, root: &Path, seen: &mut BTreeMap<PathBuf, bool>) -> bool {
    if dir == root {
      return true;
    }
    if let Some(inside) = seen.get(dir) {
      return *inside;
    }
    let inside = !is_link(dir) && dir.parent().is_some_and(|parent| is_inside(parent, root, seen));
    seen.insert(dir.to_path_buf(), inside);
    inside
  }
  let listed: BTreeMap<_, _> = packs::read_record(root, LOOSE_FILE);
  let (mut folders, mut result) = (BTreeMap::new(), Ok(()));
  for file in packs::files_of(root, &listed) {
    if !file.parent().is_some_and(|dir| is_inside(dir, root, &mut folders)) {
      continue;
    }
    result = result.and(gone(fs::remove_file(copying(&file))));
    if !keep.contains(&file) {
      result = result.and(gone(fs::remove_file(&file)));
    }
  }
  // Deepest first. One that is not empty stays.
  for (folder, _) in folders.iter().rev().filter(|(_, inside)| **inside) {
    remove_if_empty(folder);
  }
  result?;
  drop_all([root.join(format!("{LOOSE_FILE}.tmp")), root.join(LOOSE_FILE)])
}

// ---- Uninstalling ----

/// An uninstaller runs the game with `--remove-media` before it deletes the program: the downloaded files go, saves and
/// settings stay. With `--ask` (Windows) the player is asked first, and told what could not be deleted. The answer is the
/// program's exit code; None when the game was started to be played.
pub fn remove_media_if_asked(identifier: &str) -> Option<i32> {
  let args: Vec<_> = std::env::args_os().skip(1).collect();
  if args.first().is_none_or(|arg| arg != "--remove-media") {
    return None;
  }
  let Some(data) = dirs::data_local_dir().map(|dir| dir.join(identifier)) else { return Some(1) };
  let ask = args.get(1).is_some_and(|arg| arg == "--ask");
  match removal_in(&data, ask) {
    Removal::Delete => {}
    Removal::Ask(folders) if confirm_removal(&folders) => {}
    Removal::Ask(_) | Removal::Keep => return Some(0),
    Removal::Tell(away) => {
      tell_left(&away);
      return Some(3);
    }
  }
  // A closed game may still be finishing a download.
  background::end_old_download();
  let left = remove_everywhere(&data);
  for folder in &left {
    println!("{}", folder.display());
  }
  if ask && !left.is_empty() {
    tell_left(&left);
  }
  Some(if left.is_empty() { 0 } else { 3 })
}

/// What `--remove-media` does.
#[derive(Debug, PartialEq)]
enum Removal {
  Keep,
  Delete,
  /// Only once the player says yes to these folders going.
  Ask(Vec<PathBuf>),
  /// Nothing can be deleted now, but these folders are on a drive that is away.
  Tell(Vec<PathBuf>),
}

fn removal_in(data: &Path, ask: bool) -> Removal {
  // The setup's file is for the .msi version's removal, which asks nobody. Who is asked can choose No.
  if !data.is_dir() || (!ask && data.join(KEEP_FILE).exists()) {
    return Removal::Keep;
  }
  if !ask {
    return Removal::Delete;
  }
  let record = Memory::in_data(data).read().unwrap_or_else(|_| Record::new());
  let default = default_root(data);
  let (here, mut away): (Vec<_>, Vec<_>) = folders_in(data, &record).into_iter().partition(|root| root.exists());
  // The default folder is simply not made yet, unless it is a link to a drive.
  away.retain(|root| is_link(root) || (*root != default && !is_deleted(root)));
  let full: Vec<_> = here.iter().filter(|root| record.at(root, &default).has_files()).cloned().collect();
  if !full.is_empty() {
    Removal::Ask(full)
  } else if !away.is_empty() {
    Removal::Tell(away)
  } else if !here.is_empty() {
    // Empty ones go without a question.
    Removal::Delete
  } else {
    Removal::Keep
  }
}

/// Every folder the game has files in, the default one first. That one can be a link to another of them: then the link and
/// the folder each go on their own.
fn folders_in(data: &Path, record: &Record) -> Vec<PathBuf> {
  let mut out = vec![default_root(data)];
  let others = record.leftovers.iter().map(|left| &left.root).chain(&record.left);
  for root in record.folder.iter().chain(others) {
    if *root != out[0] && !out[1..].iter().any(|seen| is_same(seen, root)) {
      out.push(root.clone());
    }
  }
  out
}

/// Those but the one in use.
fn others_in(data: &Path, record: &Record) -> Vec<PathBuf> {
  let now = record.place(&default_root(data)).root;
  folders_in(data, record).into_iter().filter(|root| !is_same(root, &now)).collect()
}

/// Deletes the game's files in `root`, one of the folders on record. False when some may still be there.
fn remove_at(id: &str, root: &Path, default: &Path) -> bool {
  if root == default && !is_link(root) {
    // The game's own, whole.
    return drop_whole(root).is_ok();
  }
  let place = place_of(id, root, default);
  if place.is_there() { remove_own(&place, false).is_ok() } else { is_deleted(root) }
}

/// Settings > Downloaded media > Remove all, for the folders not in use: on macOS and with an AppImage nothing else ever
/// deletes those. Answers the ones that may still have files, which stay on record.
pub fn clear_others(data: &Path) -> Result<Vec<PathBuf>, String> {
  let (memory, default) = (Memory::in_data(data), default_root(data));
  let before = memory.read()?;
  let mut left = others_in(data, &before);
  left.retain(|root| !remove_at(&before.id, root, &default));
  let stays = |root: &Path| left.iter().any(|other| is_same(other, root));
  let mut record = before.clone();
  record.leftovers.retain(|leftover| stays(&leftover.root));
  record.left.retain(|root| stays(root));
  // Nothing is written for a player who never chose a folder. One that can't be written only names too many folders.
  if record != before {
    let _ = memory.write(&record);
  }
  Ok(left)
}

/// Deletes the downloaded files everywhere, and answers the folders that may still have some. Only those stay on record.
fn remove_everywhere(data: &Path) -> Vec<PathBuf> {
  let (memory, default) = (Memory::in_data(data), default_root(data));
  let record = memory.read();
  let mut left = Vec::new();
  for root in folders_in(data, record.as_ref().unwrap_or(&Record::new())) {
    if !remove_at(record.as_ref().map_or("", |r| &r.id), &root, &default) {
      left.push(root);
    }
  }
  let Ok(mut record) = record else {
    left.push(memory.file);
    return left;
  };
  if left.iter().all(|root| *root == default) {
    let _ = fs::remove_file(&memory.file);
  } else {
    record.leftovers.clear();
    record.left = left.iter().filter(|root| **root != default && Some(*root) != record.folder.as_ref()).cloned().collect();
    record.folder = record.folder.filter(|folder| left.contains(folder));
    let _ = memory.write(&record);
  }
  // Only when no save or setting is in it either.
  let _ = fs::remove_dir(data);
  left
}

#[cfg(windows)]
fn confirm_removal(folders: &[PathBuf]) -> bool {
  use windows_sys::Win32::UI::WindowsAndMessaging::{IDYES, MB_ICONQUESTION, MB_YESNO};
  message(&removal_question(is_spanish(), folders), MB_YESNO | MB_ICONQUESTION) == IDYES
}

#[cfg(windows)]
fn tell_left(left: &[PathBuf]) {
  message(&removal_left(is_spanish(), left), windows_sys::Win32::UI::WindowsAndMessaging::MB_ICONWARNING);
}

#[cfg(not(windows))]
fn confirm_removal(_folders: &[PathBuf]) -> bool {
  true
}

#[cfg(not(windows))]
fn tell_left(_left: &[PathBuf]) {}

#[cfg(windows)]
fn message(text: &str, kind: u32) -> i32 {
  use windows_sys::Win32::UI::WindowsAndMessaging::{MessageBoxW, MB_SETFOREGROUND, MB_TOPMOST};
  let wide = |text: &str| text.encode_utf16().chain([0]).collect::<Vec<u16>>();
  let (text, title) = (wide(text), wide("Marvel Champions"));
  unsafe { MessageBoxW(std::ptr::null_mut(), text.as_ptr(), title.as_ptr(), kind | MB_SETFOREGROUND | MB_TOPMOST) }
}

/// Windows' own language, as the uninstaller around it is only in English.
#[cfg(windows)]
fn is_spanish() -> bool {
  (unsafe { windows_sys::Win32::Globalization::GetUserDefaultUILanguage() }) & 0x3ff == 0x0a
}

#[cfg(any(windows, test))]
fn lines_of(folders: &[PathBuf]) -> String {
  folders.iter().map(|folder| folder.display().to_string()).collect::<Vec<_>>().join("\n")
}

#[cfg(any(windows, test))]
fn removal_question(spanish: bool, folders: &[PathBuf]) -> String {
  let (ask, note) = if spanish {
    (
      "¿Eliminar también las imágenes y la música que descargó el juego?",
      "Tus partidas guardadas y tus opciones se quedan en cualquier caso. Elige No si vas a volver a instalar el juego.",
    )
  } else {
    (
      "Delete the pictures and music the game downloaded too?",
      "Your saved games and settings stay either way. Choose No if you are about to install the game again.",
    )
  };
  format!("{ask}\n\n{}\n\n{note}", lines_of(folders))
}

#[cfg(any(windows, test))]
fn removal_left(spanish: bool, left: &[PathBuf]) -> String {
  let text = if spanish {
    "No se pudieron eliminar todas las imágenes y la música. Puede que queden archivos aquí, si no has borrado ya la \
     carpeta:"
  } else {
    "Not all the pictures and music could be deleted. There may still be files here, unless you deleted the folder \
     already:"
  };
  format!("{text}\n\n{}", lines_of(left))
}

#[cfg(test)]
mod tests {
  use super::*;

  thread_local! {
    /// How often this test looked at a folder to resolve its links.
    pub static RESOLVED: std::cell::Cell<usize> = const { std::cell::Cell::new(0) };
  }

  /// A temp folder with a data folder and a drive in it; it goes at the end.
  struct Desk {
    dir: PathBuf,
    memory: Memory,
  }

  impl Desk {
    fn new(name: &str) -> Desk {
      let dir = std::env::temp_dir().join(format!("mc-folder-{name}-{}", std::process::id()));
      let _ = fs::remove_dir_all(&dir);
      fs::create_dir_all(dir.join("drive")).unwrap();
      let memory = Memory::in_data(&dir.join("data"));
      memory.write(&Record::new()).unwrap();
      Desk { dir, memory }
    }

    fn default(&self) -> PathBuf {
      default_root(&self.dir.join("data"))
    }

    fn at(&self, root: &Path) -> Place {
      self.memory.read().unwrap().at(root, &self.default())
    }

    fn here(&self) -> Place {
      self.at(&self.default())
    }

    fn there(&self) -> Place {
      self.at(&self.dir.join("drive").join(SUBFOLDER))
    }

    /// Another drive.
    fn elsewhere(&self) -> Place {
      let drive = self.dir.join("other drive");
      fs::create_dir_all(&drive).unwrap();
      self.at(&drive.join(SUBFOLDER))
    }

    /// Two packs and an unfinished download in the default folder.
    fn download(&self) {
      fill(&self.default());
    }

    fn change(&self, target: &Place, move_files: bool) -> Result<bool, String> {
      change(&self.memory, &self.default(), &target.root, move_files, &mut |_, _| false, &mut || {})
    }

    fn settle(&self) -> bool {
      settle(&self.memory, &self.default())
    }

    fn now(&self) -> Place {
      self.memory.read().unwrap().place(&self.default())
    }

    fn leftovers(&self) -> Vec<Leftover> {
      self.memory.read().unwrap().leftovers
    }

    fn note(&self, folder: Option<&Path>, leftovers: &[(&Path, bool)]) {
      let mut record = self.memory.read().unwrap();
      record.folder = folder.map(Path::to_path_buf);
      record.leftovers = leftovers.iter().map(|(root, copy)| Leftover { root: root.to_path_buf(), copy: *copy }).collect();
      self.memory.write(&record).unwrap();
    }

    /// The drive goes, and comes back.
    fn unplug(&self) {
      fs::rename(self.dir.join("drive"), self.dir.join("unplugged")).unwrap();
    }

    fn plug_in(&self) {
      let _ = fs::remove_dir(self.dir.join("drive"));
      fs::rename(self.dir.join("unplugged"), self.dir.join("drive")).unwrap();
    }
  }

  impl Drop for Desk {
    fn drop(&mut self) {
      let _ = fs::remove_dir_all(&self.dir);
    }
  }

  const FILES: [(&str, &str); 3] = [("music/title", "a.mp3"), ("music/title", "sub/b.mp3"), ("art", "c.png")];

  fn install(root: &Path, name: &str, sha256: &str, files: &[&str]) {
    for file in files {
      let path = root.join(name).join(file);
      fs::create_dir_all(path.parent().unwrap()).unwrap();
      fs::write(path, format!("{file} {sha256}")).unwrap();
    }
    let mut map = packs::read_installed(root);
    let files = files.iter().map(|f| f.to_string()).collect();
    map.insert(name.into(), InstalledPack { name: name.into(), sha256: sha256.into(), dir: name.into(), bytes: 1, files });
    packs::write_record(root, INSTALLED_FILE, &map).unwrap();
  }

  fn fill(root: &Path) {
    install(root, "music/title", "aa", &["a.mp3", "sub/b.mp3"]);
    install(root, "art", "aa", &["c.png"]);
    fs::create_dir_all(root.join(PARTIAL_DIR)).unwrap();
    fs::write(root.join(PARTIAL_DIR).join(format!("{}.zip", "a".repeat(64))), b"part").unwrap();
  }

  fn is_whole(root: &Path) -> bool {
    packs::read_installed(root).len() == 2
      && FILES.iter().all(|(dir, file)| {
        fs::read_to_string(root.join(dir).join(file)).is_ok_and(|text| text == format!("{file} aa"))
      })
  }

  /// A junction on Windows, which needs no special rights; a symbolic link elsewhere.
  fn link(at: &Path, to: &Path) {
    #[cfg(windows)]
    assert!(std::process::Command::new("cmd").args(["/c", "mklink", "/J"]).arg(at).arg(to).output().unwrap().status.success());
    #[cfg(not(windows))]
    std::os::unix::fs::symlink(to, at).unwrap();
  }

  // ---- Choosing and moving ----

  #[test]
  fn the_default_folder_is_used_until_another_is_chosen() {
    let desk = Desk::new("default");
    fs::remove_file(&desk.memory.file).unwrap();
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
    let drive = desk.dir.join("Música/ゲーム");
    fs::create_dir_all(&drive).unwrap();
    desk.change(&desk.at(&drive.join(SUBFOLDER)), false).unwrap();
    assert_eq!(desk.now().root, drive.join(SUBFOLDER));
    assert!(desk.now().is_there());
  }

  #[test]
  fn moving_takes_everything_and_leaves_no_old_copy() {
    let desk = Desk::new("move");
    desk.download();
    fs::write(desk.dir.join("drive/mine.txt"), b"mine").unwrap();
    assert!(desk.change(&desk.there(), true).unwrap());
    assert_eq!(desk.now(), desk.there());
    assert!(is_whole(&desk.there().root));
    assert_eq!(partial_files(&desk.there().root).len(), 1);
    assert!(!desk.there().root.join(LOOSE_FILE).exists());
    assert!(!desk.default().exists());
    assert_eq!(desk.leftovers(), []);
    // And back: the game's own folder goes, the player's stays with what is theirs.
    assert!(desk.change(&desk.here(), true).unwrap());
    assert!(is_whole(&desk.default()));
    assert!(!desk.there().root.exists());
    assert_eq!(fs::read(desk.dir.join("drive/mine.txt")).unwrap(), b"mine");
  }

  #[test]
  fn a_move_adds_to_the_packs_already_there() {
    let desk = Desk::new("merge");
    desk.download();
    let there = desk.there();
    there.make().unwrap();
    // One pack only there, one in another version with a file this one has not.
    install(&there.root, "music/extra", "ee", &["x.mp3"]);
    install(&there.root, "art", "old", &["c.png", "gone.png"]);
    assert!(desk.change(&there, true).unwrap());
    let installed = packs::read_installed(&there.root);
    assert_eq!(installed.len(), 3);
    assert_eq!(installed["art"].sha256, "aa");
    assert_eq!(fs::read_to_string(there.root.join("art/c.png")).unwrap(), "c.png aa");
    assert!(!there.root.join("art/gone.png").exists());
    assert!(there.root.join("music/extra/x.mp3").exists());
    assert!(!desk.default().exists());
  }

  #[test]
  fn a_stopped_move_keeps_the_packs_that_were_there() {
    let desk = Desk::new("merge-stopped");
    desk.download();
    let there = desk.there();
    there.make().unwrap();
    install(&there.root, "music/extra", "ee", &["x.mp3"]);
    let stop = change(&desk.memory, &desk.default(), &there.root, true, &mut |done, _| done > 5, &mut || {});
    assert_eq!(stop, Err(CANCELLED.to_string()));
    assert!(is_whole(&desk.default()));
    assert_eq!(packs::read_installed(&there.root).into_keys().collect::<Vec<_>>(), ["music/extra"]);
    assert!(there.root.join("music/extra/x.mp3").exists());
    assert!(!there.root.join("art").exists() && !there.root.join("music/title").exists());
    assert_eq!(desk.leftovers(), []);
  }

  #[test]
  fn a_stopped_move_takes_back_the_unfinished_downloads_it_copied_and_no_others() {
    for packs_there in [true, false] {
      let desk = Desk::new("partials-stopped");
      desk.download();
      let there = desk.there();
      there.make().unwrap();
      if packs_there {
        install(&there.root, "music/extra", "ee", &["x.mp3"]);
      }
      let theirs = there.root.join(PARTIAL_DIR).join(format!("{}.zip", "b".repeat(64)));
      fs::create_dir_all(theirs.parent().unwrap()).unwrap();
      fs::write(&theirs, b"before").unwrap();
      // Stopped with everything copied, as by a crash before the switch.
      desk.note(None, &[(&there.root, true)]);
      copy_all(&desk.here(), &there, &mut |_, _| false).unwrap();
      assert_eq!(partial_files(&there.root).len(), 2);
      assert!(desk.settle());
      assert_eq!(partial_files(&there.root), [theirs]);
      assert!(is_whole(&desk.default()) && partial_files(&desk.default()).len() == 1);
    }
  }

  #[test]
  fn a_folder_is_gone_after_a_part_was_removed_and_the_rest_moved_away() {
    let desk = Desk::new("part-removed");
    desk.change(&desk.there(), false).unwrap();
    fill(&desk.there().root);
    packs::remove_from(&desk.there().root, "music/title").unwrap();
    assert!(!desk.there().root.join("music").exists());
    desk.change(&desk.here(), true).unwrap();
    assert!(!desk.there().root.exists());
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
    fill(&desk.there().root);
    desk.change(&desk.here(), false).unwrap();
    assert!(is_whole(&desk.default()) && is_whole(&desk.there().root));
  }

  #[test]
  fn a_move_that_stops_partway_changes_nothing() {
    let desk = Desk::new("stopped");
    desk.download();
    // Cancelled with the first file done.
    let result = change(&desk.memory, &desk.default(), &desk.there().root, true, &mut |done, _| done > 5, &mut || {});
    assert_eq!(result, Err(CANCELLED.to_string()));
    assert_eq!(desk.now(), desk.here());
    assert!(is_whole(&desk.default()));
    assert!(!desk.there().root.exists());
    assert_eq!(desk.leftovers(), []);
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
  fn a_move_says_when_only_the_old_copy_is_left_to_delete() {
    let desk = Desk::new("cleaning");
    desk.download();
    let mut heard = Vec::new();
    let mut change_to = |target: &Place, move_files: bool| {
      let mut cleaning = || heard.push((desk.now(), is_whole(&desk.default()) && is_whole(&desk.there().root)));
      change(&desk.memory, &desk.default(), &target.root, move_files, &mut |_, _| false, &mut cleaning).unwrap();
    };
    change_to(&desk.there(), true);
    // Nothing is deleted when nothing moved.
    change_to(&desk.elsewhere(), false);
    assert_eq!(heard, [(desk.there(), true)]);
  }

  #[test]
  fn finding_the_folder_in_use_looks_at_no_folder_used_before() {
    let desk = Desk::new("serving");
    let data = desk.dir.join("data");
    desk.change(&desk.there(), false).unwrap();
    desk.change(&desk.elsewhere(), false).unwrap();
    RESOLVED.set(0);
    assert_eq!(place_in(&data).unwrap(), desk.elsewhere());
    assert_eq!(RESOLVED.get(), 0);
    assert!(!any_elsewhere(&data));
    assert!(RESOLVED.get() > 0);
    // And what does look at them is not waited for.
    assert_eq!(within(Duration::from_millis(20), || std::thread::sleep(Duration::from_secs(2))), None);
    assert_eq!(within(Duration::from_secs(20), || 1), Some(1));
  }

  #[test]
  fn a_source_that_vanishes_is_a_failed_move() {
    let desk = Desk::new("source-gone");
    desk.change(&desk.there(), false).unwrap();
    fill(&desk.there().root);
    let mut pulled = false;
    let moved = change(&desk.memory, &desk.default(), &desk.default(), true, &mut |_, _| {
      if !pulled {
        desk.unplug();
        pulled = true;
      }
      false
    }, &mut || {});
    assert!(moved.is_err());
    assert_eq!(desk.now(), desk.there());
    desk.plug_in();
    assert!(desk.settle());
    assert!(is_whole(&desk.there().root));
    // And one that is away before it starts.
    desk.unplug();
    assert_eq!(desk.change(&desk.here(), true), Err(MISSING.to_string()));
    assert_eq!(desk.now(), desk.there());
  }

  #[test]
  fn a_target_that_vanishes_is_not_made_up_again() {
    let desk = Desk::new("target-gone");
    desk.download();
    let mut pulled = false;
    let moved = change(&desk.memory, &desk.default(), &desk.there().root, true, &mut |_, _| {
      if !pulled {
        desk.unplug();
        // Linux can leave the mount's folder there, empty.
        fs::create_dir(desk.dir.join("drive")).unwrap();
        pulled = true;
      }
      false
    }, &mut || {});
    assert!(moved.is_err());
    assert!(!desk.there().root.exists());
    assert_eq!(desk.now(), desk.here());
    assert!(is_whole(&desk.default()));
    // Noted until the drive is back.
    assert_eq!(desk.leftovers().len(), 1);
    desk.plug_in();
    assert!(desk.settle());
    assert!(!desk.there().root.exists());
  }

  // ---- Cleaning up later ----

  #[test]
  fn a_start_after_a_crash_deletes_the_copy_that_was_not_finished() {
    let desk = Desk::new("crash-before");
    desk.download();
    let to = desk.there();
    to.make().unwrap();
    desk.note(None, &[(&to.root, true)]);
    copy_all(&desk.here(), &to, &mut |_, _| false).unwrap();
    // Cut off in the middle of a file.
    let cut = copying(&to.root.join("art/c.png"));
    fs::rename(to.root.join("art/c.png"), &cut).unwrap();
    assert!(desk.settle());
    assert!(is_whole(&desk.default()));
    assert!(!to.root.exists());
    assert!(desk.dir.join("drive").exists());
    assert_eq!(desk.leftovers(), []);
  }

  #[test]
  fn a_start_after_a_crash_deletes_the_old_copy_once_the_new_one_is_in_use() {
    let desk = Desk::new("crash-after");
    fill(&desk.default());
    fill(&desk.there().root);
    desk.there().make().unwrap();
    desk.note(Some(&desk.there().root), &[(&desk.default(), false)]);
    // Cut short while deleting: the list is there, one file is gone already.
    fs::rename(desk.default().join(INSTALLED_FILE), desk.default().join(LOOSE_FILE)).unwrap();
    fs::remove_file(desk.default().join("art/c.png")).unwrap();
    assert!(desk.settle());
    assert!(!desk.default().exists());
    assert!(is_whole(&desk.there().root));
  }

  #[test]
  fn nothing_is_deleted_that_the_folder_in_use_lacks() {
    let desk = Desk::new("spare");
    fill(&desk.default());
    fill(&desk.there().root);
    desk.there().make().unwrap();
    desk.note(Some(&desk.there().root), &[(&desk.default(), false)]);
    // A file that did not reach the disk before the power went.
    fs::remove_file(desk.there().root.join("art/c.png")).unwrap();
    assert!(!desk.settle());
    assert!(is_whole(&desk.default()));
    // Nor the list itself.
    fs::remove_file(desk.there().root.join(INSTALLED_FILE)).unwrap();
    assert!(!desk.settle());
    assert!(is_whole(&desk.default()));
    // Nor with that folder away.
    desk.unplug();
    assert!(!desk.settle());
    assert!(is_whole(&desk.default()));
    desk.plug_in();
    fill(&desk.there().root);
    assert!(desk.settle());
    assert!(!desk.default().exists());
  }

  #[test]
  fn a_leftover_on_an_unplugged_drive_waits_for_it() {
    let desk = Desk::new("unplugged-leftover");
    desk.change(&desk.there(), false).unwrap();
    fill(&desk.there().root);
    desk.change(&desk.here(), false).unwrap();
    fill(&desk.default());
    desk.note(None, &[(&desk.there().root, false)]);
    desk.unplug();
    assert!(!desk.settle());
    // The mount's folder, empty: no proof that the drive is there.
    fs::create_dir(desk.dir.join("drive")).unwrap();
    assert!(!desk.settle());
    desk.plug_in();
    assert!(desk.settle());
    assert!(!desk.there().root.exists());
  }

  #[test]
  fn a_leftover_the_player_deleted_is_not_waited_for() {
    let desk = Desk::new("deleted-leftover");
    desk.download();
    fs::write(desk.dir.join("drive/mine.txt"), b"mine").unwrap();
    desk.note(None, &[(&desk.there().root, false)]);
    assert!(desk.settle());
    assert_eq!(desk.leftovers(), []);
  }

  #[test]
  fn every_leftover_is_remembered() {
    let desk = Desk::new("two-leftovers");
    desk.download();
    // One is waiting for its drive when the next move starts.
    let old = desk.there().root;
    desk.change(&desk.elsewhere(), true).unwrap();
    desk.note(Some(&desk.elsewhere().root), &[(&old, false)]);
    desk.unplug();
    desk.change(&desk.here(), true).unwrap();
    assert_eq!(desk.leftovers(), [Leftover { root: old, copy: false }]);
    assert!(!desk.elsewhere().root.exists());
  }

  #[test]
  fn choosing_a_folder_about_to_be_cleaned_up_keeps_what_is_in_it() {
    let desk = Desk::new("chosen-leftover");
    desk.download();
    desk.there().make().unwrap();
    fill(&desk.there().root);
    desk.note(None, &[(&desk.there().root, false)]);
    desk.change(&desk.there(), false).unwrap();
    assert!(is_whole(&desk.there().root));
    assert!(desk.settle());
    assert!(is_whole(&desk.there().root));
  }

  #[test]
  fn a_note_never_deletes_the_folder_in_use() {
    let desk = Desk::new("in-use");
    desk.download();
    desk.note(None, &[(&desk.default(), false)]);
    assert!(desk.settle());
    assert!(is_whole(&desk.default()));
  }

  #[test]
  fn an_unplugged_drive_is_missing_and_is_not_made_up_again() {
    let desk = Desk::new("missing");
    desk.download();
    desk.change(&desk.there(), true).unwrap();
    desk.unplug();
    assert!(!desk.now().is_there());
    fs::create_dir(desk.dir.join("drive")).unwrap();
    assert!(!desk.now().is_there());
    assert!(packs::make_dirs_in(&desk.there().root, Some(Path::new(PARTIAL_DIR))).is_err());
    // Another choice while it is away moves nothing and leaves it alone.
    desk.change(&desk.here(), false).unwrap();
    assert!(is_whole(&desk.dir.join("unplugged").join(SUBFOLDER)));
  }

  #[test]
  fn a_folder_chosen_again_through_a_link_is_never_cleaned_up() {
    let desk = Desk::new("linked-in-use");
    let there = desk.there();
    desk.change(&there, false).unwrap();
    fill(&there.root);
    desk.change(&desk.elsewhere(), false).unwrap();
    // A move out of it ended before its files went, and then the player goes back to it another way.
    desk.note(Some(&desk.elsewhere().root), &[(&there.root, false)]);
    link(&desk.dir.join("link"), &desk.dir.join("drive"));
    let again = desk.at(&desk.dir.join("link").join(SUBFOLDER));
    desk.change(&again, false).unwrap();
    assert!(is_whole(&there.root));
    // And with the note still there, whatever wrote it.
    desk.note(Some(&again.root), &[(&there.root, false)]);
    assert!(desk.settle());
    assert!(is_whole(&there.root) && there.is_there());
    // Moving "to" the same folder moves nothing and deletes nothing.
    desk.change(&there, true).unwrap();
    assert!(is_whole(&there.root) && there.is_there());
  }

  #[test]
  fn moving_out_of_a_default_folder_that_is_a_link_empties_what_it_leads_to() {
    let desk = Desk::new("linked-default");
    let real = desk.dir.join("mc");
    fs::create_dir_all(real.join("art")).unwrap();
    fs::create_dir_all(desk.dir.join("data")).unwrap();
    link(&desk.default(), &real);
    desk.download();
    fs::write(real.join("art/theirs.png"), b"theirs").unwrap();
    assert!(desk.change(&desk.there(), true).unwrap());
    assert!(is_whole(&desk.there().root));
    assert_eq!(desk.leftovers(), []);
    assert!(fs::symlink_metadata(desk.default()).is_err());
    assert!(!real.join("music").exists() && !real.join("art/c.png").exists());
    assert!(real.join("art/theirs.png").exists());
  }

  #[test]
  fn one_file_that_will_not_go_leaves_only_itself() {
    let desk = Desk::new("stuck");
    let there = desk.there();
    desk.change(&there, false).unwrap();
    fill(&there.root);
    // A folder in a file's place: it won't be deleted as a file. First in the list, by name.
    let stuck = there.root.join("art/c.png");
    fs::remove_file(&stuck).unwrap();
    fs::create_dir_all(stuck.join("x")).unwrap();
    assert!(remove_own(&there, false).unwrap_err().starts_with("partly:"));
    assert!(!there.root.join("music").exists() && !there.root.join(PARTIAL_DIR).exists());
    assert!(there.is_there() && there.holds_media() && there.installed().is_empty());
    // More installed since: that goes too, and what is stuck stays on the list.
    install(&there.root, "art", "bb", &["d.png"]);
    assert!(remove_own(&there, false).is_err());
    assert!(!there.root.join("art/d.png").exists() && stuck.exists());
    assert_eq!(remove_everywhere(&desk.dir.join("data")), [there.root.clone()]);
    fs::remove_dir_all(&stuck).unwrap();
    fs::write(&stuck, b"c").unwrap();
    remove_own(&there, false).unwrap();
    assert!(!there.root.exists());
  }

  /// A file another program has open and does not share.
  #[cfg(windows)]
  #[test]
  fn one_open_file_leaves_only_itself_in_the_default_folder() {
    use std::os::windows::fs::OpenOptionsExt;
    let desk = Desk::new("open");
    desk.download();
    let path = desk.default().join("art/c.png");
    let open = fs::OpenOptions::new().read(true).share_mode(0).open(&path).unwrap();
    assert_eq!(remove_everywhere(&desk.dir.join("data")), [desk.default()]);
    assert!(path.exists() && !desk.default().join("music").exists() && !desk.default().join(PARTIAL_DIR).exists());
    drop(open);
    assert!(remove_everywhere(&desk.dir.join("data")).is_empty());
    assert!(!desk.default().exists());
  }

  #[test]
  fn a_pack_cut_off_while_unpacking_goes_with_the_rest() {
    let desk = Desk::new("cut-off");
    let there = desk.there();
    desk.change(&there, false).unwrap();
    let zip_path = desk.dir.join("pack.zip");
    let mut zip = zip::ZipWriter::new(fs::File::create(&zip_path).unwrap());
    for name in ["x.png", "sub/y.png"] {
      zip.start_file(name, zip::write::SimpleFileOptions::default()).unwrap();
      zip.write_all(b"x").unwrap();
    }
    zip.finish().unwrap();
    // Cut off before installed.json lists it, one file still under its temporary name.
    drop(packs::unpack(&zip_path, &there.root, "cards", "card-art-core").unwrap());
    let x = there.root.join("cards/x.png");
    fs::rename(&x, packs::temp_path(&x, "card-art-core")).unwrap();
    assert!(there.holds_media());
    assert!(remove_everywhere(&desk.dir.join("data")).is_empty());
    assert!(!there.root.exists());
  }

  #[test]
  fn a_folder_without_its_marker_has_nothing_installed() {
    let desk = Desk::new("none-installed");
    desk.change(&desk.there(), false).unwrap();
    fill(&desk.there().root);
    assert_eq!(desk.now().installed().len(), 2);
    fs::remove_file(desk.there().root.join(MARKER)).unwrap();
    assert!(desk.now().installed().is_empty());
  }

  #[test]
  fn a_damaged_pack_never_replaces_a_whole_one() {
    let desk = Desk::new("damaged");
    desk.download();
    let there = desk.there();
    there.make().unwrap();
    install(&there.root, "art", "aa", &["c.png"]);
    // What Repair does to one it found damaged.
    install(&desk.default(), "art", "", &["c.png"]);
    desk.change(&there, true).unwrap();
    assert!(is_whole(&there.root));
    assert_eq!(there.installed()["art"].sha256, "aa");
  }

  // ---- What can be chosen ----

  fn problem(target: &Place, current: &Place, game: &[PathBuf]) -> Option<&'static str> {
    problem_with(target, current, game, SPARE_BYTES)
  }

  #[test]
  fn a_folder_that_would_not_work_is_refused() {
    let desk = Desk::new("refused");
    desk.download();
    let (here, there) = (desk.here(), desk.there());
    let chosen = |path: PathBuf| desk.at(&subfolder_in(&path));
    assert_eq!(problem(&there, &here, &[]), None);
    assert!(!there.root.exists(), "looking leaves nothing behind");
    assert_eq!(problem_with(&there, &here, &[], SPARE_BYTES - 1), Some("noRoom"));
    assert_eq!(problem(&here, &here, &[]), Some("same"));
    assert_eq!(problem(&chosen(desk.default()), &here, &[]), Some("inside"));
    assert_eq!(problem(&chosen(desk.default().join("art")), &here, &[]), Some("inside"));
    assert_eq!(problem(&there, &here, &[desk.dir.join("drive")]), Some("game"));
    // A parent that is not there stands in for one that can't be written to.
    assert_eq!(problem(&chosen(desk.dir.join("nowhere")), &here, &[]), Some("readOnly"));
    fs::create_dir(&there.root).unwrap();
    assert_eq!(problem(&there, &here, &[]), None);
    fs::create_dir_all(there.root.join("music/title")).unwrap();
    assert_eq!(problem(&there, &here, &[]), None, "empty folders are nobody's files");
    fs::write(there.root.join("music/holiday.png"), b"x").unwrap();
    assert_eq!(problem(&there, &here, &[]), Some("taken"));
  }

  #[test]
  fn what_a_file_manager_left_does_not_take_a_folder() {
    let desk = Desk::new("strays");
    desk.download();
    let there = desk.there();
    fs::create_dir(&there.root).unwrap();
    // The last one is a marker that could not be written.
    for stray in [".DS_Store", "Thumbs.db", "desktop.ini", "._x", &format!("{MARKER}.tmp")] {
      fs::write(there.root.join(stray), b"x").unwrap();
    }
    assert_eq!(problem(&there, &desk.here(), &[]), None);
    desk.change(&there, true).unwrap();
    fs::write(there.root.join("art/.DS_Store"), b"x").unwrap();
    desk.change(&desk.here(), true).unwrap();
    assert!(!there.root.exists());
  }

  #[test]
  fn too_little_room_to_move_still_lets_the_folder_be_used() {
    let desk = Desk::new("no-room");
    desk.download();
    let choice = choice_of(&desk.there(), &desk.here(), &[], SPARE_BYTES + 1);
    assert_eq!((choice.problem, choice.asks, choice.fits), (None, true, false));
    assert!(choice.needed > SPARE_BYTES + 1);
    assert!(choice_of(&desk.there(), &desk.here(), &[], choice.needed).fits);
  }

  #[test]
  fn any_folder_that_lacks_something_asks_and_the_default_one_too() {
    let desk = Desk::new("asks");
    desk.download();
    desk.change(&desk.there(), false).unwrap();
    install(&desk.there().root, "music/title", "aa", &["a.mp3", "sub/b.mp3"]);
    install(&desk.there().root, "art", "newer", &["c.png"]);
    assert!(choice_of(&desk.here(), &desk.now(), &[], u64::MAX).asks);
    install(&desk.default(), "art", "newer", &["c.png"]);
    assert!(!choice_of(&desk.here(), &desk.now(), &[], u64::MAX).asks);
    // On the list, but not whole.
    fs::remove_file(desk.default().join("art/c.png")).unwrap();
    assert!(choice_of(&desk.here(), &desk.now(), &[], u64::MAX).asks);
  }

  #[test]
  fn choosing_the_games_own_folder_is_choosing_the_one_around_it() {
    let desk = Desk::new("own");
    let there = desk.there();
    there.make().unwrap();
    assert_eq!(subfolder_in(&there.root), there.root);
    assert_eq!(subfolder_in(&desk.dir.join("drive")), there.root);
    assert_eq!(problem(&there, &there, &[]), Some("same"));
    // A missing one may be made again.
    fs::remove_file(there.root.join(MARKER)).unwrap();
    assert_eq!(problem(&there, &there, &[]), None);
  }

  #[test]
  fn a_lost_marker_is_written_again() {
    let desk = Desk::new("marker");
    desk.change(&desk.there(), false).unwrap();
    fill(&desk.there().root);
    fs::remove_file(desk.there().root.join(MARKER)).unwrap();
    assert!(!desk.now().is_there());
    assert_eq!(subfolder_in(&desk.there().root), desk.there().root);
    assert_eq!(problem(&desk.there(), &desk.now(), &[]), None);
    assert_eq!(problem(&desk.there(), &desk.here(), &[]), None);
    desk.change(&desk.there(), false).unwrap();
    assert!(desk.now().is_there());
    assert!(is_whole(&desk.there().root));
  }

  #[test]
  fn another_installs_folder_is_refused_and_never_deleted() {
    let desk = Desk::new("another");
    desk.download();
    let theirs = Record::new().at(&desk.there().root, &desk.default());
    theirs.make().unwrap();
    fill(&theirs.root);
    assert_eq!(problem(&desk.there(), &desk.here(), &[]), Some("other"));
    desk.note(None, &[(&theirs.root, false)]);
    desk.settle();
    assert!(is_whole(&theirs.root));
    desk.note(Some(&theirs.root), &[]);
    assert_eq!(remove_everywhere(&desk.dir.join("data")), [theirs.root.clone()]);
    assert!(is_whole(&theirs.root) && theirs.is_there());
  }

  #[test]
  fn a_default_folder_that_leads_to_another_installs_loses_only_the_link() {
    let desk = Desk::new("linked-another");
    let theirs = Record::new().at(&desk.there().root, &desk.default());
    theirs.make().unwrap();
    fill(&theirs.root);
    link(&desk.default(), &theirs.root);
    assert!(remove_everywhere(&desk.dir.join("data")).is_empty());
    assert!(fs::symlink_metadata(desk.default()).is_err());
    assert!(is_whole(&theirs.root) && theirs.is_there());
  }

  // ---- Remove all ----

  #[test]
  fn remove_all_clears_the_folders_used_before_and_names_those_it_cannot_reach() {
    let desk = Desk::new("clear-others");
    let data = desk.dir.join("data");
    let others = || others_in(&data, &desk.memory.read().unwrap());
    let any = || any_elsewhere(&data);
    desk.download();
    for place in [desk.there(), desk.elsewhere()] {
      desk.change(&place, false).unwrap();
      fill(&place.root);
    }
    // In use: a third one, with nothing in it yet.
    fs::create_dir(desk.dir.join("third")).unwrap();
    let third = desk.at(&desk.dir.join("third").join(SUBFOLDER));
    desk.change(&third, false).unwrap();
    assert!(any());
    desk.unplug();
    assert_eq!(packs::clear_all(&third, &data).unwrap(), [desk.there().root]);
    assert!(!desk.default().exists() && !desk.dir.join("other drive").join(SUBFOLDER).exists());
    assert!(third.is_there() && desk.now() == third);
    assert!(!any());
    // The drive is back: still known, and now it goes.
    desk.plug_in();
    assert!(any());
    assert!(packs::clear_all(&third, &data).unwrap().is_empty());
    assert!(!desk.there().root.exists());
    assert_eq!(others(), [desk.default()]);
  }

  #[test]
  fn remove_all_names_the_folder_in_use_too_when_a_file_there_will_not_go() {
    let desk = Desk::new("clear-stuck");
    let data = desk.dir.join("data");
    desk.change(&desk.there(), false).unwrap();
    fill(&desk.there().root);
    desk.change(&desk.elsewhere(), false).unwrap();
    fill(&desk.elsewhere().root);
    // A folder where the picture was: it does not go as a file.
    let stuck = desk.elsewhere().root.join("art/c.png");
    fs::remove_file(&stuck).unwrap();
    fs::create_dir_all(stuck.join("theirs")).unwrap();
    desk.unplug();
    let left = packs::clear_all(&desk.now(), &data).unwrap();
    assert_eq!(left, [desk.elsewhere().root, desk.there().root]);
  }

  #[test]
  fn remove_all_with_the_folder_in_use_away_clears_the_others_and_keeps_the_choice() {
    let desk = Desk::new("clear-away");
    let data = desk.dir.join("data");
    desk.download();
    desk.change(&desk.there(), false).unwrap();
    fill(&desk.there().root);
    desk.unplug();
    assert_eq!(packs::clear_all(&desk.now(), &data).unwrap(), [desk.there().root]);
    assert!(!desk.default().exists());
    desk.plug_in();
    assert!(desk.now() == desk.there() && is_whole(&desk.there().root));
  }

  #[test]
  fn remove_all_writes_nothing_for_a_player_who_never_chose() {
    let desk = Desk::new("clear-none");
    fs::remove_file(&desk.memory.file).unwrap();
    desk.download();
    assert!(clear_others(&desk.dir.join("data")).unwrap().is_empty());
    assert!(is_whole(&desk.default()) && !desk.memory.file.exists());
  }

  // ---- Uninstalling ----

  #[test]
  fn uninstalling_deletes_every_copy_and_the_choice() {
    let desk = Desk::new("uninstall");
    let data = desk.dir.join("data");
    desk.download();
    for place in [desk.there(), desk.elsewhere()] {
      desk.change(&place, false).unwrap();
      fill(&place.root);
    }
    fs::write(data.join("save.json"), b"save").unwrap();
    let theirs = desk.there().root.join("art/theirs.png");
    fs::write(&theirs, b"theirs").unwrap();
    assert!(remove_everywhere(&data).is_empty());
    assert!(!desk.default().exists() && !desk.memory.file.exists());
    assert!(!desk.dir.join("other drive").join(SUBFOLDER).exists());
    assert!(theirs.exists() && !theirs.with_file_name("c.png").exists());
    assert_eq!(fs::read(data.join("save.json")).unwrap(), b"save");
  }

  #[test]
  fn uninstalling_with_the_drive_away_says_so_and_remembers_it() {
    let desk = Desk::new("uninstall-away");
    desk.change(&desk.there(), false).unwrap();
    fill(&desk.there().root);
    let root = desk.there().root;
    desk.unplug();
    fs::create_dir(desk.dir.join("drive")).unwrap();
    assert_eq!(remove_everywhere(&desk.dir.join("data")), [root.clone()]);
    assert_eq!(desk.now().root, root);
    desk.plug_in();
    assert!(is_whole(&root));
    assert!(remove_everywhere(&desk.dir.join("data")).is_empty());
    assert!(!root.exists());
    assert!(!desk.dir.join("data").exists(), "nothing of the player's was in it");
  }

  #[test]
  fn who_is_asked_before_uninstalling() {
    let desk = Desk::new("asked");
    let data = desk.dir.join("data");
    assert_eq!(removal_in(&desk.dir.join("none"), true), Removal::Keep);
    // Nothing downloaded: nothing to ask.
    assert_eq!(removal_in(&data, true), Removal::Keep);
    assert_eq!(removal_in(&data, false), Removal::Delete);
    desk.download();
    assert_eq!(removal_in(&data, true), Removal::Ask(vec![desk.default()]));
    // A setup is open: it replaces the .msi version without a word, but its own Uninstall still asks.
    fs::write(data.join(KEEP_FILE), b"").unwrap();
    assert_eq!(removal_in(&data, false), Removal::Keep);
    assert_eq!(removal_in(&data, true), Removal::Ask(vec![desk.default()]));
  }

  #[test]
  fn a_drive_that_is_away_is_named_when_nothing_can_be_deleted() {
    let desk = Desk::new("asked-away");
    let data = desk.dir.join("data");
    desk.download();
    desk.change(&desk.there(), true).unwrap();
    desk.unplug();
    assert_eq!(removal_in(&data, true), Removal::Tell(vec![desk.there().root]));
    // With something here the question comes first, and the rest is named after it.
    desk.download();
    assert_eq!(removal_in(&data, true), Removal::Ask(vec![desk.default()]));
    assert_eq!(remove_everywhere(&data), [desk.there().root]);
    // Deleted by the player: nothing to say.
    fs::create_dir(desk.dir.join("drive")).unwrap();
    fs::write(desk.dir.join("drive/mine.txt"), b"mine").unwrap();
    assert_eq!(removal_in(&data, true), Removal::Keep);
  }

  #[test]
  fn uninstalling_asks_about_no_empty_folder() {
    let desk = Desk::new("asked-empty");
    let data = desk.dir.join("data");
    desk.download();
    desk.change(&desk.there(), false).unwrap();
    assert!(desk.there().root.exists());
    assert_eq!(removal_in(&data, true), Removal::Ask(vec![desk.default()]));
    // As after Remove all, which leaves the list of packs.
    fs::remove_dir_all(desk.default()).unwrap();
    fs::create_dir(desk.default()).unwrap();
    packs::write_record(&desk.default(), INSTALLED_FILE, &BTreeMap::<String, InstalledPack>::new()).unwrap();
    assert!(desk.default().exists());
    assert_eq!(removal_in(&data, true), Removal::Delete);
  }

  #[test]
  fn a_start_cleans_up_only_what_it_can_reach() {
    let desk = Desk::new("start-away");
    let can = || can_settle(&desk.memory.read().unwrap(), &desk.default());
    desk.download();
    desk.change(&desk.there(), false).unwrap();
    fill(&desk.there().root);
    // The old folder is on the drive that is away, then the one in use is.
    desk.note(None, &[(&desk.there().root, false)]);
    assert!(can());
    desk.unplug();
    assert!(!can());
    desk.note(Some(&desk.there().root), &[(&desk.default(), false)]);
    assert!(!can());
    desk.plug_in();
    assert!(can());
    // Deleted by the player: the note can go.
    desk.note(None, &[(&desk.there().root, false)]);
    fs::write(desk.dir.join("drive/mine.txt"), b"mine").unwrap();
    fs::remove_dir_all(&desk.there().root).unwrap();
    assert!(can());
  }

  #[test]
  fn no_link_is_followed() {
    let desk = Desk::new("links");
    let data = desk.dir.join("data");
    let photos = desk.dir.join("photos");
    fs::create_dir(&photos).unwrap();
    for file in ["c.png", "holiday.png"] {
      fs::write(photos.join(file), b"photo").unwrap();
    }
    desk.change(&desk.there(), false).unwrap();
    fill(&desk.there().root);
    // In the folder, where the game has a file of the same name; and for the whole default folder.
    fs::remove_dir_all(desk.there().root.join("art")).unwrap();
    link(&desk.there().root.join("art"), &photos);
    link(&desk.default(), &photos);
    assert!(remove_everywhere(&data).is_empty());
    assert!(photos.join("c.png").exists() && photos.join("holiday.png").exists());
    assert!(!desk.there().root.join("music").exists());
    assert!(!desk.default().exists());
  }

  #[test]
  fn the_question_names_every_folder_in_both_languages() {
    let folders = [PathBuf::from("C:/media"), PathBuf::from("D:/Música/100% mine")];
    for text in [removal_question(false, &folders), removal_question(true, &folders), removal_left(true, &folders)] {
      assert!(text.contains("C:/media\nD:/Música/100% mine"), "{text}");
    }
    assert!(removal_question(true, &folders).starts_with("¿Eliminar"));
  }

  /// The scripts and setups around the game name these in their own languages.
  #[test]
  fn the_uninstallers_use_the_names_here() {
    for (script, names) in [
      (include_str!("../windows/uninstall-media.nsh"), &["--remove-media --ask", KEEP_FILE][..]),
      (include_str!("../windows/uninstall-media.wxs"), &["--remove-media"]),
      (include_str!("../linux/preremove-media.sh"), &["--remove-media"]),
      (include_str!("../../../../scripts/linux/install-for-steam.sh"), &["--remove-media", RECORD_FILE]),
    ] {
      for name in names {
        assert!(script.contains(name), "{name}");
      }
    }
  }
}
