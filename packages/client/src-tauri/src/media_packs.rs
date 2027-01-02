//! Media packs in native storage (#1486): the game's music and pictures downloaded after install instead of carried in
//! the installer.
//!
//! The page hands over a list of packs (the media bundles `assets/manifest.json` names: a GitHub release asset, its
//! size, its SHA-256 and the folder it unpacks into). Rust downloads up to three at once on background tasks, resumes a
//! cut-off download with a Range request, checks the checksum, unpacks the zip on a blocking thread and only then
//! records the pack as installed, so a pack is either all there or not listed. A failed pack is tried again after a
//! pause (`RETRIES`), each try resuming where the last stopped; `media_packs_cancel` stops every download, keeping what
//! arrived for the next install. The page only gets progress events.
//!
//! The files live under the app's local data folder (`%LOCALAPPDATA%\<identifier>\media` on Windows: local, never the
//! roaming profile), or in a folder the player chose (media_folder.rs), and are served to the page by the `mcmedia`
//! protocol (`http://mcmedia.localhost/<path>` on Windows, `mcmedia://localhost/<path>` elsewhere), with
//! `Access-Control-Allow-Origin: *` so a worker's `fetch` and WebGL accept them from the page's own origin.

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::BTreeMap;
use std::fs;
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{Emitter, Manager};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_http::reqwest;

use crate::media_folder::{self, Place, LOOSE_FILE};

/// How many packs download at once.
const PARALLEL: usize = 3;
const PROGRESS_EVENT: &str = "media-packs-progress";
pub const INSTALLED_FILE: &str = "installed.json";
/// Downloads not finished, or not unpacked yet.
pub const PARTIAL_DIR: &str = ".partial";
/// Tries after the first, each after a longer pause (2 s, 4 s, 8 s). A try resumes where the last stopped.
const RETRIES: u32 = 3;
/// A download that sends nothing for this long counts as failed (and is tried again).
const STALL: Duration = Duration::from_secs(30);
pub const CANCELLED: &str = "cancelled";
/// A partial download no install asked for in this long is a version that went away; a younger one is a pack the
/// player stopped and will ask for again, so it stays to resume. The Android shell uses the same rule.
const STALE_PARTIAL: Duration = Duration::from_secs(7 * 24 * 60 * 60);

/// The only place packs come from: the content repo's releases (`assets/manifest.json` `repo`; a test there checks it).
const RELEASES: &str = "https://github.com/quincarter/marvel-champions-content/releases/download/";

/// True for a release asset of the content repo: under `RELEASES`, as one tag and one file, with no `..`, escaped
/// separators, query or fragment that could reach another path once the URL is resolved.
fn from_releases(url: &str) -> bool {
  let Some(rest) = url.strip_prefix(RELEASES) else { return false };
  let parts: Vec<&str> = rest.split('/').collect();
  parts.len() == 2
    && parts.iter().all(|p| {
      // Escapes the page writes (a space) are fine; an escaped dot, slash or backslash could reach another path.
      let lower = p.to_ascii_lowercase();
      !p.is_empty()
        && *p != "."
        && *p != ".."
        && !p.contains(['?', '#', '\\'])
        && !["%2e", "%2f", "%5c"].iter().any(|e| lower.contains(e))
    })
}

/// One pack to install, as the page sends it.
#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct PackRequest {
  pub name: String,
  pub url: String,
  pub size: u64,
  pub sha256: String,
  /// Where its files go, under the media root (`music/scenarios`, `assets/card-art/bundles/cards`).
  pub dir: String,
}

/// One installed pack.
#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct InstalledPack {
  pub name: String,
  pub sha256: String,
  pub dir: String,
  pub bytes: u64,
  /// Every file, relative to `dir`.
  pub files: Vec<String>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaState {
  pub root: String,
  pub installed: Vec<InstalledPack>,
  pub running: bool,
  /// What runs is a check: it downloads nothing.
  pub checking: bool,
  /// Free space on the media folder's drive, in bytes. None when the drive can't say, as some network ones.
  pub free_bytes: Option<u64>,
  /// Whether the connection is metered (mobile data). Desktop never says so.
  pub metered: bool,
  /// The folder holds a downloaded file, whether or not a pack names it: an unfinished download, or what a removal left.
  pub files: bool,
  /// So does another folder, one the player used before (media_folder.rs). Not when its drive is away.
  pub elsewhere: bool,
  /// A download carries on when the player closes the game (background.rs).
  pub stays: bool,
  /// The player chose the folder (media_folder.rs).
  pub chosen: bool,
  /// The chosen folder is not there (an unplugged drive): nothing is installed as far as the game can tell, and nothing can
  /// be downloaded.
  pub missing: bool,
  /// What runs moves the files to another folder, or cleans up after that.
  pub moving: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct Progress {
  name: String,
  /// queued, download, retry, verify, unpack, done, failed
  phase: &'static str,
  received: u64,
  total: u64,
  error: Option<String>,
}

static INSTALLED_LOCK: Mutex<()> = Mutex::new(());
/// The files packs still unpacking will write (absolute paths, counted: two packs may write one file). A pack joins
/// installed.json only once unpacked, so a pack update removing its old version's files keeps these too: a card a
/// manifest update moved to another pack that is unpacking alongside must not be deleted after that pack wrote it.
/// Lock order: `INSTALLED_LOCK`, then `CLAIMED`.
static CLAIMED: Mutex<BTreeMap<PathBuf, usize>> = Mutex::new(BTreeMap::new());

/// One unpacking pack's hold on the files it writes: taken before the first is written, given back once the pack is
/// recorded in installed.json (`release`, under `INSTALLED_LOCK`), or when the install fails (on drop).
pub struct Claim {
  paths: Vec<PathBuf>,
}

impl Claim {
  fn take(paths: Vec<PathBuf>) -> Claim {
    let mut claimed = CLAIMED.lock().unwrap_or_else(|e| e.into_inner());
    for path in &paths {
      *claimed.entry(path.clone()).or_insert(0) += 1;
    }
    Claim { paths }
  }

  fn release(&mut self, claimed: &mut BTreeMap<PathBuf, usize>) {
    for path in self.paths.drain(..) {
      if let Some(n) = claimed.get_mut(&path) {
        *n -= 1;
        if *n == 0 {
          claimed.remove(&path);
        }
      }
    }
  }
}

impl Drop for Claim {
  fn drop(&mut self) {
    if !self.paths.is_empty() {
      let mut claimed = CLAIMED.lock().unwrap_or_else(|e| e.into_inner());
      self.release(&mut claimed);
    }
  }
}
/// What is under way: one thing at a time.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Run {
  Download,
  /// Repair reads the files; it downloads nothing.
  Check,
  Remove,
  /// A move of the files to another folder, or the cleanup after one (media_folder.rs).
  Move,
}

/// Lock order: `RUNNING` before `INSTALLED_LOCK`, never the reverse.
static RUNNING: Mutex<Option<Run>> = Mutex::new(None);
static CANCEL: AtomicBool = AtomicBool::new(false);

/// Takes the one run there can be. Given back with `end_run`.
pub fn begin_run(what: Run) -> Result<(), String> {
  let mut run = RUNNING.lock().unwrap();
  if run.is_some() {
    return Err("already installing".into());
  }
  *run = Some(what);
  CANCEL.store(false, Ordering::SeqCst);
  Ok(())
}

pub fn end_run() {
  *RUNNING.lock().unwrap() = None;
}

pub fn is_cancelled() -> bool {
  CANCEL.load(Ordering::SeqCst)
}

/// The folder the files are in, ready to use. An error when the player's own choice of folder is not there: nothing is then
/// written to the default one in its place.
fn media_root(app: &tauri::AppHandle) -> Result<PathBuf, String> {
  ready_place(app).map(|place| place.root)
}

fn ready_place(app: &tauri::AppHandle) -> Result<Place, String> {
  ready(media_folder::place(app)?)
}

fn ready(place: Place) -> Result<Place, String> {
  if !place.is_there() {
    return Err(media_folder::MISSING.into());
  }
  if !place.is_chosen() {
    fs::create_dir_all(&place.root).map_err(|e| e.to_string())?;
  }
  Ok(place)
}

pub fn read_installed(root: &Path) -> BTreeMap<String, InstalledPack> {
  read_record(root, INSTALLED_FILE)
}

/// A list of packs kept in `root`; empty when there is none.
pub fn read_record(root: &Path, file: &str) -> BTreeMap<String, InstalledPack> {
  fs::read(root.join(file))
    .ok()
    .and_then(|bytes| serde_json::from_slice::<Vec<InstalledPack>>(&bytes).ok())
    .map(|list| list.into_iter().map(|p| (p.name.clone(), p)).collect())
    .unwrap_or_default()
}

fn write_installed(root: &Path, map: &BTreeMap<String, InstalledPack>) -> Result<(), String> {
  write_record(root, INSTALLED_FILE, map)
}

pub fn write_record(root: &Path, file: &str, map: &BTreeMap<String, InstalledPack>) -> Result<(), String> {
  let list: Vec<&InstalledPack> = map.values().collect();
  write_whole(&root.join(file), &serde_json::to_vec(&list).map_err(|e| e.to_string())?)
}

/// Writes a file beside itself and renames it over, so a crash never leaves half of one. It is on the disk once this
/// answers, name and all: what is deleted next may count on it.
pub fn write_whole(path: &Path, bytes: &[u8]) -> Result<(), String> {
  let mut tmp = path.as_os_str().to_os_string();
  tmp.push(".tmp");
  let written = (|| {
    let mut file = fs::File::create(&tmp)?;
    file.write_all(bytes)?;
    file.sync_all()?;
    drop(file);
    fs::rename(&tmp, path)
  })();
  if written.is_err() {
    let _ = fs::remove_file(&tmp);
  }
  flush_name(path);
  written.map_err(|e: std::io::Error| e.to_string())
}

/// Puts a rename on the disk. As far as the drive allows it: some file systems (a USB stick, a network folder) can't, and
/// there the rename stands as it is.
pub fn flush_name(path: &Path) {
  // NTFS logs renames in order, and flushing a file writes that log out, earlier renames on the drive included.
  #[cfg(windows)]
  let _ = fs::OpenOptions::new().write(true).open(path).and_then(|file| file.sync_all());
  #[cfg(not(windows))]
  let _ = path.parent().map(|dir| fs::File::open(dir).and_then(|dir| dir.sync_all()));
}

/// Whether `sha` is a SHA-256 in hex: exactly 64 hex digits. It names the partial file, so nothing else may pass.
pub fn valid_sha256(sha: &str) -> bool {
  sha.len() == 64 && sha.bytes().all(|b| b.is_ascii_hexdigit())
}

/// Deletes the partial downloads in `dir` that no pack in `wanted` names and that nothing touched for `max_age`. A
/// download the player stopped stays, even while another pack installs, so asking for it again resumes it.
fn prune_partials(dir: &Path, wanted: &std::collections::BTreeSet<String>, max_age: Duration) {
  let Ok(entries) = fs::read_dir(dir) else {
    return;
  };
  let now = std::time::SystemTime::now();
  for entry in entries.flatten() {
    if wanted.contains(&entry.file_name().to_string_lossy().into_owned()) {
      continue;
    }
    let old = entry
      .metadata()
      .and_then(|m| m.modified())
      .ok()
      .and_then(|modified| now.duration_since(modified).ok())
      .is_some_and(|age| age > max_age);
    if old {
      let _ = fs::remove_file(entry.path());
    }
  }
}

const CHECKSUM_MISMATCH: &str = "checksum mismatch";
const SIZE_MISMATCH: &str = "size mismatch";
const NOT_IN_FILE: &str = "not in the file";

/// An error another try can't mend: the release's file is not the one the page named (a bad upload, or a manifest out of
/// step with the release), so trying again would only download the whole pack again.
fn is_final(error: &str) -> bool {
  [CHECKSUM_MISMATCH, SIZE_MISMATCH, NOT_IN_FILE].iter().any(|start| error.starts_with(start))
}

/// A mismatch over bytes that include an earlier run's partial is tried again (the partial is gone by now, so the next try
/// downloads it all): only a mismatch over one whole fresh download is final.
fn retryable_if(from_partial: bool, error: String) -> String {
  if from_partial {
    format!("damaged partial download, starting over ({error})")
  } else {
    error
  }
}

/// Compares a finished download's digest with the one the page gave; on a mismatch the partial goes, so the next try
/// starts over rather than resuming bad bytes.
fn check_digest(part: &Path, digest: &str, expected: &str) -> Result<(), String> {
  if digest == expected.to_ascii_lowercase() {
    Ok(())
  } else {
    let _ = fs::remove_file(part);
    Err(format!("{CHECKSUM_MISMATCH} ({digest})"))
  }
}

/// A relative path with no `..`, root or drive in it, or None.
pub fn safe_relative(path: &str) -> Option<PathBuf> {
  let p = Path::new(path);
  let mut out = PathBuf::new();
  for c in p.components() {
    match c {
      Component::Normal(part) => out.push(part),
      Component::CurDir => {}
      _ => return None,
    }
  }
  if out.as_os_str().is_empty() {
    None
  } else {
    Some(out)
  }
}

/// Something is under way that is worth finishing with the game closed: a check (Repair) is not, as the page that would
/// download what it finds is gone.
pub fn is_installing() -> bool {
  RUNNING.lock().unwrap().is_some_and(|run| run != Run::Check)
}

/// Anything is under way.
pub fn is_running() -> bool {
  RUNNING.lock().unwrap().is_some()
}

// Off the main thread: it reads or deletes thousands of files, and waits on the lock a running install holds.
#[tauri::command(async)]
pub fn media_packs_state(app: tauri::AppHandle) -> Result<MediaState, String> {
  // Together: a move ends by giving its run back, so this is the folder before it with the move still under way, or the
  // one after it. Let go before INSTALLED_LOCK, as a removal holds that one while its own run is on, and before
  // anything slow: closing the window waits for it.
  let (run, place) = {
    let run = RUNNING.lock().unwrap();
    (*run, media_folder::place(&app)?)
  };
  state_of(&place, media_folder::has_files_elsewhere(&app), run)
}

fn state_of(place: &Place, elsewhere: bool, run: Option<Run>) -> Result<MediaState, String> {
  let missing = !place.is_there();
  // A missing folder has nothing and no room, and is not looked at again: a share that is away can take long each time.
  // One that is there on a drive that can't say its room has as much as it takes, as for choosing it
  // (`media_folder::free_at`).
  let (installed, files, free_bytes) = if missing {
    (Vec::new(), false, Some(0))
  } else {
    ready(place.clone())?;
    let _guard = INSTALLED_LOCK.lock().unwrap();
    (place.installed().into_values().collect(), place.has_files(), fs4::available_space(&place.root).ok())
  };
  Ok(MediaState {
    root: place.root.to_string_lossy().into_owned(),
    installed,
    running: run.is_some(),
    checking: run == Some(Run::Check),
    free_bytes,
    metered: false,
    files,
    elsewhere,
    stays: crate::background::available(),
    chosen: place.is_chosen(),
    missing,
    moving: run == Some(Run::Move),
  })
}

/// Whether anything but the record is in the folder. Stops at the first file.
pub fn holds_files(root: &Path) -> bool {
  fn any(dir: &Path, record: Option<&Path>) -> bool {
    fs::read_dir(dir).into_iter().flatten().flatten().any(|entry| match entry.file_type() {
      Ok(kind) if kind.is_dir() => any(&entry.path(), None),
      _ => record != Some(entry.path().as_path()),
    })
  }
  any(root, Some(&root.join(INSTALLED_FILE)))
}

/// The all-media file the player last chose (`media_packs_pick`). Kept here, so the page never names a path to read.
static PICKED_FILE: Mutex<Option<PathBuf>> = Mutex::new(None);

/// Settings > Downloaded media > Add from a file (#1621): the system's Open dialog, for an all-media file (a zip of the
/// packs' own zips, each named `<sha256>.zip`; `scripts/assets-all-media.mjs` writes it). Answers the checksums of the
/// packs in the chosen file, none for a file that is no such zip, or null when the player closed the dialog.
/// `media_packs_install` with `from_file` then reads the packs from it.
#[tauri::command]
pub async fn media_packs_pick(
  window: tauri::WebviewWindow,
  title: String,
  filter_name: String,
) -> Result<Option<Vec<String>>, String> {
  let mut dialog =
    window.dialog().file().set_parent(&window).set_title(title).add_filter(filter_name, &[FILE_EXTENSION, "zip"]);
  if let Ok(downloads) = window.path().download_dir() {
    dialog = dialog.set_directory(downloads);
  }
  let Some(chosen) = dialog.blocking_pick_file() else { return Ok(None) };
  let path = chosen.into_path().map_err(|e| e.to_string())?;
  let packs = packs_in_file(&path);
  *PICKED_FILE.lock().unwrap() = Some(path);
  Ok(Some(packs))
}

/// The all-media file's extension: not `.zip`, which some browsers unpack on their own once it is downloaded.
const FILE_EXTENSION: &str = "mcmedia";

/// The checksums of the packs an all-media file holds; none when it is not one.
fn packs_in_file(path: &Path) -> Vec<String> {
  let Some(archive) = fs::File::open(path).ok().and_then(|file| zip::ZipArchive::new(file).ok()) else {
    return Vec::new();
  };
  archive.file_names().filter_map(|n| n.strip_suffix(".zip")).filter(|n| valid_sha256(n)).map(String::from).collect()
}

/// Copies `pack`'s zip out of the all-media file `source` to `part`, where a download would have put it. `report` hears
/// the bytes so far and answers whether to stop.
fn copy_from_file(
  source: &Path,
  pack: &PackRequest,
  part: &Path,
  mut report: impl FnMut(u64) -> bool,
) -> Result<(), String> {
  let file = fs::File::open(source).map_err(|e| e.to_string())?;
  let mut archive = zip::ZipArchive::new(file).map_err(|e| e.to_string())?;
  let mut entry = archive
    .by_name(&format!("{}.zip", pack.sha256.to_ascii_lowercase()))
    .map_err(|_| format!("{NOT_IN_FILE}: {}", pack.name))?;
  if entry.size() != pack.size {
    return Err(format!("{SIZE_MISMATCH} ({} bytes, expected {})", entry.size(), pack.size));
  }
  let mut out = fs::File::create(part).map_err(|e| e.to_string())?;
  let mut buf = vec![0u8; 1 << 20];
  let mut have = 0;
  loop {
    if report(have) {
      return Err(CANCELLED.into());
    }
    let n = entry.read(&mut buf).map_err(|e| e.to_string())?;
    if n == 0 {
      return Ok(());
    }
    out.write_all(&buf[..n]).map_err(|e| e.to_string())?;
    have += n as u64;
  }
}

/// Starts installing every pack not already installed at its checksum; answers at once. Progress comes as
/// `media-packs-progress` events. `from_file` reads them from the file `media_packs_pick` chose instead of the network.
// Off the main thread: it reads or deletes thousands of files, and waits on the lock a running install holds.
#[tauri::command(async)]
pub fn media_packs_install(
  app: tauri::AppHandle,
  packs: Vec<PackRequest>,
  from_file: Option<bool>,
) -> Result<(), String> {
  let source = if from_file.unwrap_or(false) {
    Some(PICKED_FILE.lock().unwrap().clone().ok_or("no file chosen")?)
  } else {
    None
  };
  // Packs come only from the content repo's releases (`assets/manifest.json` `repo`): the page names them, but the
  // shell fetches nothing else, whatever it is sent.
  if let Some(bad) = packs.iter().find(|p| !from_releases(&p.url)) {
    return Err(format!("not a media release: {}", bad.url));
  }
  if let Some(bad) = packs.iter().find(|p| !valid_sha256(&p.sha256)) {
    return Err(format!("bad checksum for {}: {}", bad.name, bad.sha256));
  }
  begin_run(Run::Download)?;
  // Only now: a move ending this moment changes which folder it is.
  let root = match media_root(&app) {
    Ok(root) => root,
    Err(error) => {
      end_run();
      return Err(error);
    }
  };
  let installed = {
    let _guard = INSTALLED_LOCK.lock().unwrap();
    read_installed(&root)
  };
  let todo: Vec<PackRequest> =
    packs.into_iter().filter(|p| installed.get(&p.name).map(|i| i.sha256 != p.sha256).unwrap_or(true)).collect();
  // Partial downloads of versions no longer asked for (the manifest moved on) would stay forever; a pack the player
  // stopped and left out of this install is kept, to resume.
  let wanted: std::collections::BTreeSet<String> = todo.iter().map(|p| format!("{}.zip", p.sha256)).collect();
  prune_partials(&root.join(PARTIAL_DIR), &wanted, STALE_PARTIAL);
  for pack in &todo {
    emit(&app, pack, "queued", 0, None);
  }
  let queue = Arc::new(Mutex::new(std::collections::VecDeque::from(todo)));
  let left = Arc::new(Mutex::new(PARALLEL));
  for _ in 0..PARALLEL {
    let (app, root, queue, left, source) = (app.clone(), root.clone(), queue.clone(), left.clone(), source.clone());
    tauri::async_runtime::spawn(async move {
      let client = reqwest::Client::builder().connect_timeout(Duration::from_secs(20)).read_timeout(STALL).build();
      loop {
        if CANCEL.load(Ordering::SeqCst) {
          // Whatever is still queued fails as cancelled, so the page sees every pack end.
          for pack in queue.lock().unwrap().drain(..) {
            emit(&app, &pack, "failed", 0, Some(CANCELLED.into()));
          }
          break;
        }
        // First to last, as Android does: the page orders the packs (the cards before the music, the Core Set first).
        let next = queue.lock().unwrap().pop_front();
        let Some(pack) = next else { break };
        let mut attempt = 0;
        loop {
          let result = match &client {
            Ok(client) => install_one(&app, client, &root, &pack, source.as_deref()).await,
            Err(e) => Err(e.to_string()),
          };
          match result {
            Ok(()) => break,
            Err(error)
              if error != CANCELLED && !is_final(&error) && attempt < RETRIES && !CANCEL.load(Ordering::SeqCst) =>
            {
              attempt += 1;
              emit(&app, &pack, "retry", 0, Some(error));
              // In short steps, so a cancel during the pause stops it.
              for _ in 0..(4u32 << attempt) {
                if CANCEL.load(Ordering::SeqCst) {
                  break;
                }
                tokio::time::sleep(Duration::from_millis(250)).await;
              }
              if CANCEL.load(Ordering::SeqCst) {
                emit(&app, &pack, "failed", 0, Some(CANCELLED.into()));
                break;
              }
            }
            Err(error) => {
              // A cancel that lands mid-read surfaces as a network error: report it as the cancel it is.
              let reason = if CANCEL.load(Ordering::SeqCst) { CANCELLED.to_string() } else { error };
              emit(&app, &pack, "failed", 0, Some(reason));
              break;
            }
          }
        }
      }
      let mut n = left.lock().unwrap();
      *n -= 1;
      if *n == 0 {
        end_run();
        let _ = app.emit("media-packs-finished", ());
      }
    });
  }
  Ok(())
}

/// Every file the packs in `map` hold, as paths under the media root.
pub fn files_of(root: &Path, map: &BTreeMap<String, InstalledPack>) -> std::collections::BTreeSet<PathBuf> {
  let mut out = std::collections::BTreeSet::new();
  for pack in map.values() {
    if let Some(dir) = safe_relative(&pack.dir) {
      out.extend(pack.files.iter().filter_map(|f| safe_relative(f)).map(|rel| root.join(&dir).join(rel)));
    }
  }
  out
}

/// Deletes `files` under `dir`, except any another pack still holds: several packs unpack into one folder. The folders that
/// leaves empty go too, but not one a pack still unpacking is about to write in.
fn remove_files<'a>(
  root: &Path,
  dir: &str,
  files: impl Iterator<Item = &'a String>,
  keep: &std::collections::BTreeSet<PathBuf>,
) {
  let Some(dir) = safe_relative(dir) else {
    return;
  };
  let mut folders = std::collections::BTreeSet::new();
  for file in files {
    if let Some(rel) = safe_relative(file) {
      let path = root.join(&dir).join(rel);
      if !keep.contains(&path) {
        let _ = fs::remove_file(&path);
        folders.extend(path.ancestors().skip(1).take_while(|folder| *folder != root).map(Path::to_path_buf));
      }
    }
  }
  // Deepest first.
  for folder in folders.iter().rev().filter(|folder| !keep.iter().any(|file| file.starts_with(folder))) {
    media_folder::remove_if_empty(folder);
  }
}

/// Stops every download; what arrived stays for the next install to resume.
#[tauri::command]
pub fn media_packs_cancel() {
  CANCEL.store(true, Ordering::SeqCst);
}

/// Records an unpacked pack in installed.json, then removes the files its old version had and this one dropped, unless
/// another installed pack holds them or a pack still unpacking has claimed them (this pack's own files are among its
/// claims). Gives the pack's claim back once it is recorded.
fn record_installed(root: &Path, entry: InstalledPack, claim: &mut Claim) -> Result<(), String> {
  let _guard = INSTALLED_LOCK.lock().unwrap();
  // Held through the removal, so no pack claims and writes a file between the check and the delete.
  let mut claimed = CLAIMED.lock().unwrap_or_else(|e| e.into_inner());
  let mut map = read_installed(root);
  let (name, dir) = (entry.name.clone(), entry.dir.clone());
  let old = map.remove(&name);
  map.insert(name.clone(), entry);
  write_installed(root, &map)?;
  // Deleted only once the new record is saved, so a failed write never leaves the record naming deleted files.
  let mut keep = files_of(root, &map);
  keep.extend(claimed.keys().cloned());
  if let Some(old) = old {
    remove_files(root, &old.dir, old.files.iter(), &keep);
  }
  drop_unpacking(root, &name, &dir, &keep);
  // Recorded: installed.json holds these files now.
  claim.release(&mut claimed);
  Ok(())
}

/// Removes a pack's files and its record.
// Off the main thread: it reads or deletes thousands of files, and waits on the lock a running install holds.
#[tauri::command(async)]
pub fn media_packs_remove(app: tauri::AppHandle, name: String) -> Result<(), String> {
  // Marked running for the removal, as on Android: no install starts and places files this removal then deletes, and
  // the state reports it at once rather than waiting for it.
  begin_run(Run::Remove)?;
  let result = remove_pack(&app, &name);
  end_run();
  result
}

/// Deletes every downloaded file, finished or not, and the record of them: for a player about to delete a game with no
/// uninstaller to do it (a macOS app, an AppImage; #1621). In every folder the game used, and it answers those that may
/// still have files (a drive that is away). A fetch ahead of an update stops first.
#[tauri::command]
pub async fn media_packs_clear(app: tauri::AppHandle) -> Result<Vec<String>, String> {
  let data = media_folder::data_folder(&app)?;
  begin_run(Run::Remove)?;
  let result = match media_folder::place(&app) {
    Ok(place) => {
      let _no_prefetch = stop_prefetch().await;
      tauri::async_runtime::spawn_blocking(move || clear_all(&place, &data)).await.map_err(|e| e.to_string())
    }
    Err(error) => Ok(Err(error)),
  };
  end_run();
  // For a page that reloaded meanwhile: it read "running" and waits to hear the end.
  let _ = app.emit("media-packs-finished", ());
  Ok(result??.into_iter().map(|folder| folder.to_string_lossy().into_owned()).collect())
}

/// Empties the folder in use and deletes the others. One that fails does not stop the rest, and is named with them.
pub fn clear_all(place: &Place, data: &Path) -> Result<Vec<PathBuf>, String> {
  let here = match place.is_there().then(|| clear_place(place)) {
    Some(Ok(())) => Ok(None),
    Some(Err(e)) if !e.starts_with("partly:") => Err(e),
    _ => Ok(Some(place.root.clone())),
  };
  let others = media_folder::clear_others(data).map_err(|e| format!("partly: {e}"));
  Ok(here?.into_iter().chain(others?).collect())
}

/// The default folder goes whole. One the player chose can have files of their own in it, so there only the game's go.
fn clear_place(place: &Place) -> Result<(), String> {
  if !place.is_chosen() {
    clear_root(&place.root)?;
    // A list with nothing on it, as `remove_own` leaves: the player removed it all, none of it was lost.
    return write_installed(&place.root, &BTreeMap::new()).map_err(|e| format!("partly: {e}"));
  }
  let _guard = INSTALLED_LOCK.lock().unwrap();
  media_folder::remove_own(place, true)
}

/// The record goes first: a deletion cut short leaves files no pack names, never a pack named without its files. Its error
/// then starts with `partly:`, so the page knows that nothing is installed any more; any other means nothing went.
fn clear_root(root: &Path) -> Result<(), String> {
  let _guard = INSTALLED_LOCK.lock().unwrap();
  let gone = |result: std::io::Result<()>| match result {
    Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e.to_string()),
    _ => Ok(()),
  };
  gone(fs::remove_file(root.join(INSTALLED_FILE)))?;
  gone(fs::remove_dir_all(root))
    .and_then(|()| fs::create_dir_all(root).map_err(|e| e.to_string()))
    .map_err(|e| format!("partly: {e}"))
}

fn remove_pack(app: &tauri::AppHandle, name: &str) -> Result<(), String> {
  remove_from(&media_root(app)?, name)
}

pub fn remove_from(root: &Path, name: &str) -> Result<(), String> {
  let _guard = INSTALLED_LOCK.lock().unwrap();
  let mut map = read_installed(root);
  if let Some(pack) = map.remove(name) {
    write_installed(root, &map)?;
    let shared = files_of(root, &map);
    remove_files(root, &pack.dir, pack.files.iter(), &shared);
  }
  Ok(())
}

/// One pack to check, as the page sends it: the version it should be, and what its files add up to
/// (`assets/manifest.json` `contents`; a bundle packed before that existed has none).
#[derive(Clone, Debug, Deserialize)]
pub struct PackCheck {
  pub name: String,
  pub sha256: String,
  pub contents: Option<String>,
}

/// Settings > Downloaded media > Repair (#1621): reads every file of the installed packs among `packs` and answers the
/// names of those with a file missing or changed. Their record loses its checksum, so they count as due: the page's next
/// install (or the next launch's catch-up) downloads them again, and until then the game keeps what still works of them.
// Off the main thread: it reads up to a gigabyte.
#[tauri::command(async)]
pub fn media_packs_check(app: tauri::AppHandle, packs: Vec<PackCheck>) -> Result<Vec<String>, String> {
  // Marked running, as for a removal: no install or removal changes the files while they are read.
  begin_run(Run::Check)?;
  let result = media_root(&app).and_then(|root| check_packs(&root, &packs));
  end_run();
  // For a page that reloaded meanwhile: it read "running" and waits to hear the end.
  let _ = app.emit("media-packs-finished", ());
  result
}

fn check_packs(root: &Path, packs: &[PackCheck]) -> Result<Vec<String>, String> {
  let installed = {
    let _guard = INSTALLED_LOCK.lock().unwrap();
    read_installed(root)
  };
  let damaged: Vec<String> = packs
    .iter()
    .filter(|want| {
      // A pack at another version is due for a download already.
      installed
        .get(&want.name)
        .is_some_and(|have| have.sha256.eq_ignore_ascii_case(&want.sha256) && !is_sound(root, have, want.contents.as_deref()))
    })
    .map(|want| want.name.clone())
    .collect();
  if !damaged.is_empty() {
    let _guard = INSTALLED_LOCK.lock().unwrap();
    let mut map = read_installed(root);
    for name in &damaged {
      if let Some(pack) = map.get_mut(name) {
        pack.sha256.clear();
      }
    }
    write_installed(root, &map)?;
  }
  Ok(damaged)
}

/// Whether every file of `pack` is on disk and, where the page knows what they add up to, whole: a SHA-256 over
/// `<name>\n<size>\n<crc32>\n` for each file in the zip's order, as `scripts/lib/assets.mjs` `contentsOf` writes it.
fn is_sound(root: &Path, pack: &InstalledPack, contents: Option<&str>) -> bool {
  let Some(dir) = safe_relative(&pack.dir).map(|dir| root.join(dir)) else { return false };
  let mut digest = Sha256::new();
  let mut buf = vec![0u8; 1 << 20];
  for name in &pack.files {
    let Some(path) = safe_relative(name).map(|rel| dir.join(rel)) else { return false };
    if contents.is_none() {
      if !path.is_file() {
        return false;
      }
      continue;
    }
    let Ok(mut file) = fs::File::open(path) else { return false };
    let mut crc = crc32fast::Hasher::new();
    let mut size: u64 = 0;
    loop {
      match file.read(&mut buf) {
        Ok(0) => break,
        Ok(n) => {
          crc.update(&buf[..n]);
          size += n as u64;
        }
        // A bad sector is damage too.
        Err(_) => return false,
      }
    }
    digest.update(format!("{name}\n{size}\n{:08x}\n", crc.finalize()).as_bytes());
  }
  contents.is_none_or(|want| hex(&digest.finalize()).eq_ignore_ascii_case(want))
}

fn emit(app: &tauri::AppHandle, pack: &PackRequest, phase: &'static str, received: u64, error: Option<String>) {
  let _ = app.emit(PROGRESS_EVENT, Progress { name: pack.name.clone(), phase, received, total: pack.size, error });
}

fn hex(bytes: &[u8]) -> String {
  bytes.iter().map(|b| format!("{b:02x}")).collect()
}

async fn install_one(
  app: &tauri::AppHandle,
  client: &reqwest::Client,
  root: &Path,
  pack: &PackRequest,
  source: Option<&Path>,
) -> Result<(), String> {
  // A bad folder fails before anything downloads.
  safe_relative(&pack.dir).ok_or("bad folder")?;
  let partial_dir = root.join(PARTIAL_DIR);
  make_dirs_in(root, Some(Path::new(PARTIAL_DIR)))?;
  let part = partial_dir.join(format!("{}.zip", pack.sha256));

  if let Some(source) = source {
    let (app, source, pack, part) = (app.clone(), source.to_path_buf(), pack.clone(), part.clone());
    tauri::async_runtime::spawn_blocking(move || {
      let mut last: Option<Instant> = None;
      copy_from_file(&source, &pack, &part, |have| {
        if last.is_none_or(|at| at.elapsed() > Duration::from_millis(250)) {
          last = Some(Instant::now());
          emit(&app, &pack, "download", have, None);
        }
        CANCEL.load(Ordering::SeqCst)
      })
    })
    .await
    .map_err(|e| e.to_string())??;
  }

  let have = fetch_to_partial(client, pack, &part, source.is_none(), &|| CANCEL.load(Ordering::SeqCst), &|phase, have| {
    emit(app, pack, phase, have, None);
  })
  .await?;

  emit(app, pack, "unpack", have, None);
  let part_for_unpack = part.clone();
  let (root_for_unpack, dir_for_unpack, tag) = (root.to_path_buf(), pack.dir.clone(), pack.name.clone());
  let (files, mut claim) =
    tauri::async_runtime::spawn_blocking(move || unpack(&part_for_unpack, &root_for_unpack, &dir_for_unpack, &tag))
      .await
      .map_err(|e| e.to_string())??;

  record_installed(
    root,
    InstalledPack {
      name: pack.name.clone(),
      sha256: pack.sha256.clone(),
      dir: pack.dir.clone(),
      bytes: pack.size,
      files,
    },
    &mut claim,
  )?;
  let _ = fs::remove_file(&part);
  emit(app, pack, "done", have, None);
  Ok(())
}

/// Downloads what `part` lacks of `pack` and checks the whole against its checksum, so `part` ends complete and sound.
/// Nothing is asked of the network when it already is. `resuming` is false when the bytes there were just copied from
/// the player's file, not left by an earlier download. `report` hears the phase and the bytes so far.
async fn fetch_to_partial(
  client: &reqwest::Client,
  pack: &PackRequest,
  part: &Path,
  resuming: bool,
  cancelled: &(dyn Fn() -> bool + Send + Sync),
  report: &(dyn Fn(&'static str, u64) + Send + Sync),
) -> Result<u64, String> {
  // Whatever an earlier run left: hash it first, then ask only for the rest.
  let part_for_hash = part.to_path_buf();
  let (mut hasher, mut have) = tauri::async_runtime::spawn_blocking(move || -> Result<(Sha256, u64), String> {
    let mut hasher = Sha256::new();
    let mut have: u64 = 0;
    if let Ok(mut f) = fs::File::open(&part_for_hash) {
      let mut buf = vec![0u8; 1 << 20];
      loop {
        let n = f.read(&mut buf).map_err(|e| e.to_string())?;
        if n == 0 {
          break;
        }
        hasher.update(&buf[..n]);
        have += n as u64;
      }
    }
    Ok((hasher, have))
  })
  .await
  .map_err(|e| e.to_string())??;
  if have > pack.size {
    let _ = fs::remove_file(part);
    hasher = Sha256::new();
    have = 0;
  }

  // Whether the bytes to check include a partial an earlier run left: a mismatch then may be that file's damage (a power
  // cut mid-write), which a fresh download mends, not a bad release file.
  let mut from_partial = have > 0 && resuming;
  if have < pack.size {
    let mut request = client.get(&pack.url);
    if have > 0 {
      request = request.header(reqwest::header::RANGE, format!("bytes={have}-"));
    }
    // Polled in short slices (the same request, not a new one), so Cancel also ends a connect or a wait for headers.
    let mut sending = std::pin::pin!(request.send());
    let mut response = loop {
      match tokio::time::timeout(Duration::from_millis(250), &mut sending).await {
        Ok(sent) => break sent.map_err(|e| e.to_string())?,
        Err(_) if cancelled() => return Err(CANCELLED.into()),
        Err(_) => {}
      }
    };
    let status = response.status();
    if have > 0 && status != reqwest::StatusCode::PARTIAL_CONTENT {
      // The server sent the whole file again: start over.
      hasher = Sha256::new();
      have = 0;
      from_partial = false;
    }
    if !status.is_success() {
      return Err(format!("HTTP {status}"));
    }
    // A response that can't add up to the pack's size fails at once, before a byte of it is read.
    if let Some(length) = response.content_length() {
      if have + length != pack.size {
        let _ = fs::remove_file(part);
        return Err(format!("{SIZE_MISMATCH} ({} bytes, expected {})", have + length, pack.size));
      }
    }
    let mut file = fs::OpenOptions::new().create(true).write(true).open(part).map_err(|e| e.to_string())?;
    file.set_len(have).map_err(|e| e.to_string())?;
    file.seek(SeekFrom::Start(have)).map_err(|e| e.to_string())?;
    let mut last = Instant::now();
    report("download", have);
    loop {
      // Waits for the next chunk in short slices, so Cancel stops a stalled download straight away; the client's read
      // timeout still counts the whole stall (reqwest keeps it on the body, and a dropped `chunk()` loses no data).
      let next = tokio::time::timeout(Duration::from_millis(250), response.chunk()).await;
      if cancelled() {
        file.flush().map_err(|e| e.to_string())?;
        return Err(CANCELLED.into());
      }
      let Ok(next) = next else { continue };
      let Some(chunk) = next.map_err(|e| e.to_string())? else { break };
      // Never past the pack's size, whatever the server says it sends.
      if have + chunk.len() as u64 > pack.size {
        drop(file);
        let _ = fs::remove_file(part);
        return Err(format!("{SIZE_MISMATCH} (over {} bytes)", pack.size));
      }
      file.write_all(&chunk).map_err(|e| e.to_string())?;
      hasher.update(&chunk);
      have += chunk.len() as u64;
      if last.elapsed() > Duration::from_millis(250) {
        last = Instant::now();
        report("download", have);
      }
    }
    file.flush().map_err(|e| e.to_string())?;
    // Ended cleanly but short (a dropped connection some servers close politely): kept, and the next try resumes it.
    if have < pack.size {
      return Err(format!("incomplete ({have} of {} bytes)", pack.size));
    }
  }

  report("verify", have);
  check_digest(part, &hex(&hasher.finalize()), &pack.sha256).map_err(|e| retryable_if(from_partial, e))?;
  Ok(have)
}

const PREFETCH_EVENT: &str = "media-prefetch-progress";
/// One fetch ahead at a time; the newest call (a newer release, or the page reloaded) stops the one before it, whose
/// partial downloads stay to be resumed.
static PREFETCH: tauri::async_runtime::Mutex<()> = tauri::async_runtime::Mutex::const_new(());
static PREFETCH_RUN: AtomicUsize = AtomicUsize::new(0);

/// Ends a fetch ahead, and keeps another from starting until what this answers is dropped.
pub async fn stop_prefetch() -> impl Sized {
  PREFETCH_RUN.fetch_add(1, Ordering::SeqCst);
  PREFETCH.lock().await
}

/// How far a fetch ahead is; `version` tells its events from those of one it replaced.
#[derive(Clone, Serialize)]
struct PrefetchProgress {
  version: String,
  received: u64,
}

/// Downloads the packs the game's next `version` will want, before the restart that installs it (#1621), and answers
/// once each is here or has failed. They stay under `.partial`, checked but not unpacked: this version still plays from
/// the files of its own packs, and the next one's catch-up unpacks them with no network. The page sends only packs whose
/// checksum this version does not use, so nothing here writes a file an install under way does, and neither waits for
/// the other.
#[tauri::command]
pub async fn media_packs_prefetch(
  app: tauri::AppHandle,
  version: String,
  packs: Vec<PackRequest>,
) -> Result<(), String> {
  if let Some(bad) = packs.iter().find(|p| !from_releases(&p.url) || !valid_sha256(&p.sha256)) {
    return Err(format!("not a media release: {} {}", bad.url, bad.sha256));
  }
  let mine = PREFETCH_RUN.fetch_add(1, Ordering::SeqCst) + 1;
  let replaced = || PREFETCH_RUN.load(Ordering::SeqCst) != mine;
  let _one = PREFETCH.lock().await;
  let root = media_root(&app)?;
  make_dirs_in(&root, Some(Path::new(PARTIAL_DIR)))?;
  let dir = root.join(PARTIAL_DIR);
  let client = reqwest::Client::builder()
    .connect_timeout(Duration::from_secs(20))
    .read_timeout(STALL)
    .build()
    .map_err(|e| e.to_string())?;
  let mut before = 0;
  // One that fails does not stop the rest: whatever is here is one less to download after the restart.
  let mut failed: Vec<String> = Vec::new();
  for pack in &packs {
    let part = dir.join(format!("{}.zip", pack.sha256));
    let report = |_: &'static str, have: u64| {
      let _ = app.emit(PREFETCH_EVENT, PrefetchProgress { version: version.clone(), received: before + have });
    };
    let mut attempt = 0;
    loop {
      if replaced() {
        return Err(CANCELLED.into());
      }
      match fetch_to_partial(&client, pack, &part, true, &replaced, &report).await {
        Ok(_) => break,
        Err(_) if replaced() => return Err(CANCELLED.into()),
        Err(error) if is_final(&error) || attempt >= RETRIES => {
          failed.push(format!("{}: {error}", pack.name));
          break;
        }
        Err(_) => {
          attempt += 1;
          tokio::time::sleep(Duration::from_secs(1 << attempt)).await;
        }
      }
    }
    before += pack.size;
  }
  if failed.is_empty() {
    Ok(())
  } else {
    Err(failed.join("; "))
  }
}

/// The temporary file `out` is written to before it is renamed into place: its whole name plus the pack's, since up to
/// three packs unpack into one folder at once (and `x.png` and `x.webp` must not share one either).
pub fn temp_path(out: &Path, pack: &str) -> PathBuf {
  let tag: String =
    pack.chars().map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '_' }).collect();
  let mut name = out.file_name().unwrap_or_default().to_os_string();
  name.push(format!(".{tag}.mcpart"));
  out.with_file_name(name)
}

/// Unpacks every file of the zip under `target`, each through a temporary file beside it (`temp_path`) renamed into
/// place. Every file is claimed (`Claim`) before the first is written; the caller gives the claim back once the pack is
/// recorded.
pub fn unpack(zip_path: &Path, root: &Path, dir: &str, pack: &str) -> Result<(Vec<String>, Claim), String> {
  let target = safe_relative(dir).ok_or("bad folder")?;
  let file = fs::File::open(zip_path).map_err(|e| e.to_string())?;
  let mut archive = zip::ZipArchive::new(file).map_err(|e| e.to_string())?;
  let (mut paths, mut names) = (Vec::with_capacity(archive.len()), Vec::with_capacity(archive.len()));
  for i in 0..archive.len() {
    let entry = archive.by_index(i).map_err(|e| e.to_string())?;
    if entry.is_dir() {
      continue;
    }
    let name = entry.name().to_owned();
    let rel = safe_relative(&name).ok_or_else(|| format!("bad entry {name}"))?;
    paths.push(root.join(&target).join(rel));
    names.push(name);
  }
  let mut claim = Claim::take(paths);
  note_unpacking(root, pack, dir, names)?;
  let mut files = Vec::with_capacity(archive.len());
  match place_all(&mut archive, root, &target, pack, &mut files) {
    Ok(()) => Ok((files, claim)),
    Err(error) => {
      drop_unrecorded(root, pack, dir, &mut claim);
      Err(error)
    }
  }
}

/// Lists the files `pack` is about to place, with their temporary names, in `LOOSE_FILE`: installed.json has them only once
/// they are all there, and in a folder the player chose only a listed file is ever deleted. Names from an earlier try that
/// was cut off stay on the list.
fn note_unpacking(root: &Path, pack: &str, dir: &str, names: Vec<String>) -> Result<(), String> {
  let _guard = INSTALLED_LOCK.lock().unwrap_or_else(|e| e.into_inner());
  let mut loose = read_record(root, LOOSE_FILE);
  let name = unpacking(pack, dir);
  let before = loose.remove(&name).map(|entry| entry.files).unwrap_or_default();
  let temps: Vec<String> =
    names.iter().map(|name| temp_path(Path::new(name), pack).to_string_lossy().into_owned()).collect();
  let files: std::collections::BTreeSet<String> = before.into_iter().chain(names).chain(temps).collect();
  let files = files.into_iter().collect();
  loose.insert(name.clone(), InstalledPack { name, sha256: String::new(), dir: dir.into(), bytes: 0, files });
  write_record(root, LOOSE_FILE, &loose)
}

fn unpacking(pack: &str, dir: &str) -> String {
  format!("{pack} (unpacking to {dir})")
}

/// Takes `pack`'s files off that list again, and deletes those not in `keep`. Under `INSTALLED_LOCK`.
fn drop_unpacking(root: &Path, pack: &str, dir: &str, keep: &std::collections::BTreeSet<PathBuf>) {
  let mut loose = read_record(root, LOOSE_FILE);
  let Some(entry) = loose.remove(&unpacking(pack, dir)) else { return };
  remove_files(root, dir, entry.files.iter(), keep);
  // One that can't be written keeps names of files that are gone or held: nothing more than that is ever deleted for it.
  let _ = if loose.is_empty() {
    fs::remove_file(root.join(LOOSE_FILE)).map_err(|e| e.to_string())
  } else {
    write_record(root, LOOSE_FILE, &loose)
  };
}

/// Makes the folders of `inside` in `root`, which must be there itself: once an unplugged drive is gone, its path must not
/// be made up again on the disk it was mounted on.
pub fn make_dirs_in(root: &Path, inside: Option<&Path>) -> Result<(), String> {
  let mut dir = root.to_path_buf();
  for part in inside.into_iter().flat_map(Path::components) {
    dir.push(part);
    match fs::create_dir(&dir) {
      Err(e) if e.kind() != std::io::ErrorKind::AlreadyExists => return Err(e.to_string()),
      _ => {}
    }
  }
  Ok(())
}

/// Writes every file of the zip into place, naming each in `files` once it is there.
fn place_all(
  archive: &mut zip::ZipArchive<fs::File>,
  root: &Path,
  target: &Path,
  pack: &str,
  files: &mut Vec<String>,
) -> Result<(), String> {
  for i in 0..archive.len() {
    let mut entry = archive.by_index(i).map_err(|e| e.to_string())?;
    if entry.is_dir() {
      continue;
    }
    let name = entry.name().to_owned();
    let rel = safe_relative(&name).ok_or_else(|| format!("bad entry {name}"))?;
    let rel = target.join(rel);
    let out = root.join(&rel);
    make_dirs_in(root, rel.parent())?;
    let tmp = temp_path(&out, pack);
    let written = (|| -> std::io::Result<()> {
      let mut w = fs::File::create(&tmp)?;
      std::io::copy(&mut entry, &mut w)?;
      // On disk before installed.json lists it: a power cut must not leave a listed pack with empty files.
      w.sync_all()?;
      drop(w);
      fs::rename(&tmp, &out)
    })();
    if let Err(e) = written {
      let _ = fs::remove_file(&tmp);
      return Err(e.to_string());
    }
    files.push(name);
  }
  Ok(())
}

/// After an unpack fails partway (a full disk, most likely): deletes the files it placed that no installed pack lists
/// and no other pack has claimed, since nothing records them and nothing else could ever reclaim their space. Gives the
/// claim back.
fn drop_unrecorded(root: &Path, pack: &str, dir: &str, claim: &mut Claim) {
  let _guard = INSTALLED_LOCK.lock().unwrap_or_else(|e| e.into_inner());
  let mut claimed = CLAIMED.lock().unwrap_or_else(|e| e.into_inner());
  claim.release(&mut claimed);
  let mut keep = files_of(root, &read_installed(root));
  keep.extend(claimed.keys().cloned());
  drop_unpacking(root, pack, dir, &keep);
}

fn mime_of(path: &Path) -> &'static str {
  match path.extension().and_then(|e| e.to_str()).map(|e| e.to_ascii_lowercase()).as_deref() {
    Some("mp3") => "audio/mpeg",
    Some("ogg") => "audio/ogg",
    Some("m4a") => "audio/mp4",
    Some("webp") => "image/webp",
    Some("avif") => "image/avif",
    Some("png") => "image/png",
    Some("jpg") | Some("jpeg") => "image/jpeg",
    Some("json") => "application/json",
    _ => "application/octet-stream",
  }
}

fn hex_digit(b: u8) -> Option<u8> {
  match b {
    b'0'..=b'9' => Some(b - b'0'),
    b'a'..=b'f' => Some(b - b'a' + 10),
    b'A'..=b'F' => Some(b - b'A' + 10),
    _ => None,
  }
}

fn percent_decode(s: &str) -> String {
  let bytes = s.as_bytes();
  let mut out = Vec::with_capacity(bytes.len());
  let mut i = 0;
  while i < bytes.len() {
    if bytes[i] == b'%' && i + 2 < bytes.len() {
      if let (Some(hi), Some(lo)) = (hex_digit(bytes[i + 1]), hex_digit(bytes[i + 2])) {
        out.push(hi << 4 | lo);
        i += 3;
        continue;
      }
    }
    out.push(bytes[i]);
    i += 1;
  }
  String::from_utf8_lossy(&out).into_owned()
}

/// The downloader's own files, which are not media: installed.json and its temp copy, `.partial/`, a file still
/// downloading (`.mcpart`). Compared the way Windows names files: any case, trailing dots and spaces dropped.
fn is_bookkeeping(path: &str) -> bool {
  path.split(['/', '\\']).any(|part| {
    let name = part.trim_end_matches(['.', ' ']).to_ascii_lowercase();
    name.starts_with('.')
      || name == INSTALLED_FILE
      || name == format!("{INSTALLED_FILE}.tmp")
      || name.ends_with(".mcpart")
  })
}

/// The `mcmedia` protocol: a file under the media root, or 404.
pub fn serve(app: &tauri::AppHandle, request: &tauri::http::Request<Vec<u8>>) -> tauri::http::Response<Vec<u8>> {
  let builder = tauri::http::Response::builder().header("Access-Control-Allow-Origin", "*");
  let path = percent_decode(request.uri().path().trim_start_matches('/'));
  if is_bookkeeping(&path) {
    return builder.status(404).body(Vec::new()).unwrap();
  }
  let found = media_root(app)
    .ok()
    .zip(safe_relative(&path))
    .map(|(root, rel)| root.join(rel))
    .and_then(|file| fs::read(&file).ok().map(|bytes| (file, bytes)));
  match found {
    Some((file, bytes)) => builder
      .status(200)
      .header("Content-Type", mime_of(&file))
      .header("Cache-Control", "no-cache")
      .body(bytes)
      .unwrap(),
    None => builder.status(404).body(Vec::new()).unwrap(),
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn the_downloaders_own_files_are_not_served() {
    for path in [
      "installed.json",
      "Installed.JSON",
      "installed.json.",
      "installed.json .",
      "installed.json.tmp",
      ".partial/card-art-core.zip",
      "assets/card-art/x.png.card-art-core.mcpart",
      "assets/card-art/X.PNG.CARD-ART-CORE.MCPART",
    ] {
      assert!(is_bookkeeping(path), "{path} should be hidden");
    }
    for path in ["assets/card-art/01001a.png", "music/title/main-title.mp3", "art/heroes/installed-json.png"] {
      assert!(!is_bookkeeping(path), "{path} should be served");
    }
  }

  #[test]
  fn relative_paths_stay_inside_the_root() {
    assert!(safe_relative("music/scenarios/a.mp3").is_some());
    assert!(safe_relative("../x").is_none());
    assert!(safe_relative("/etc/passwd").is_none());
    assert!(safe_relative("a/../../b").is_none());
    #[cfg(windows)]
    assert!(safe_relative("C:\\Windows").is_none());
  }

  #[test]
  fn removing_a_pack_keeps_files_another_pack_holds() {
    // Two packs unpack into one folder (the English cards and a language's English fill-in): a file both list stays.
    let root = std::env::temp_dir().join(format!("mc-media-test-{}", std::process::id()));
    let dir = root.join("assets/card-art");
    fs::create_dir_all(&dir).unwrap();
    for f in ["a.png", "shared.png"] {
      fs::write(dir.join(f), b"x").unwrap();
    }
    let pack = |name: &str, files: &[&str]| InstalledPack {
      name: name.into(),
      sha256: "00".into(),
      dir: "assets/card-art".into(),
      bytes: 1,
      files: files.iter().map(|f| f.to_string()).collect(),
    };
    let leaving = pack("card-art-core", &["a.png", "shared.png"]);
    let mut others = BTreeMap::new();
    others.insert("card-art-es-fill".to_string(), pack("card-art-es-fill", &["shared.png"]));
    remove_files(&root, &leaving.dir, leaving.files.iter(), &files_of(&root, &others));
    assert!(!dir.join("a.png").exists());
    assert!(dir.join("shared.png").exists());
    let _ = fs::remove_dir_all(&root);
  }

  fn temp_dir(name: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("mc-media-{name}-{}", std::process::id()));
    let _ = fs::remove_dir_all(&dir);
    fs::create_dir_all(&dir).unwrap();
    dir
  }

  /// A stored (uncompressed) zip of `entries` at `path`.
  fn write_zip(path: &Path, entries: &[(&str, &[u8])]) {
    let mut zip = zip::ZipWriter::new(fs::File::create(path).unwrap());
    let options = zip::write::SimpleFileOptions::default().compression_method(zip::CompressionMethod::Stored);
    for (name, bytes) in entries {
      zip.start_file(*name, options).unwrap();
      zip.write_all(bytes).unwrap();
    }
    zip.finish().unwrap();
  }

  #[test]
  fn checksums_must_be_64_hex_digits() {
    assert!(valid_sha256(&"a".repeat(64)));
    assert!(valid_sha256(&"0123456789ABCDEF".repeat(4)));
    assert!(!valid_sha256(&"a".repeat(63)));
    assert!(!valid_sha256(&"a".repeat(65)));
    assert!(!valid_sha256(""));
    assert!(!valid_sha256(&format!("../{}", "a".repeat(61))));
    assert!(!valid_sha256(&"g".repeat(64)));
  }

  #[test]
  fn keeps_recent_and_wanted_partials() {
    let dir = temp_dir("partials");
    let wanted_name = format!("{}.zip", "a".repeat(64));
    let stopped_name = format!("{}.zip", "b".repeat(64));
    let stale_name = format!("{}.zip", "c".repeat(64));
    for name in [&wanted_name, &stopped_name, &stale_name] {
      fs::write(dir.join(name), b"part").unwrap();
    }
    // Untouched for eight days: a version the manifest dropped.
    let eight_days_ago = std::time::SystemTime::now() - Duration::from_secs(8 * 24 * 60 * 60);
    fs::OpenOptions::new().write(true).open(dir.join(&stale_name)).unwrap().set_modified(eight_days_ago).unwrap();
    let wanted: std::collections::BTreeSet<String> = [wanted_name.clone()].into_iter().collect();
    prune_partials(&dir, &wanted, STALE_PARTIAL);
    assert!(dir.join(&wanted_name).exists());
    // Stopped a moment ago and left out of this install (music only): kept to resume later.
    assert!(dir.join(&stopped_name).exists());
    assert!(!dir.join(&stale_name).exists());
    let _ = fs::remove_dir_all(&dir);
  }

  #[test]
  fn unpack_refuses_an_entry_that_climbs_out() {
    let dir = temp_dir("climb");
    let zip_path = dir.join("bad.zip");
    write_zip(&zip_path, &[("ok.txt", b"fine"), ("../escape.txt", b"bad")]);
    let error = unpack(&zip_path, &dir, "out", "bad").err().unwrap();
    assert!(error.contains("bad entry"), "{error}");
    assert!(!dir.join("escape.txt").exists());
    let _ = fs::remove_dir_all(&dir);
  }

  #[test]
  fn unpack_places_every_file() {
    let dir = temp_dir("unpack");
    let zip_path = dir.join("good.zip");
    write_zip(&zip_path, &[("a.mp3", b"one"), ("sub/b.mp3", b"two")]);
    let target = dir.join("out");
    let (files, claim) = unpack(&zip_path, &dir, "out", "music-core").unwrap();
    assert_eq!(files, vec!["a.mp3".to_string(), "sub/b.mp3".to_string()]);
    assert_eq!(fs::read(target.join("sub/b.mp3")).unwrap(), b"two");
    // Claimed until the pack is recorded (or dropped on a failure).
    assert!(CLAIMED.lock().unwrap().contains_key(&target.join("sub/b.mp3")));
    drop(claim);
    assert!(!CLAIMED.lock().unwrap().contains_key(&target.join("sub/b.mp3")));
    let _ = fs::remove_dir_all(&dir);
  }

  #[test]
  fn a_pack_tried_again_cleans_up_after_the_try_that_was_cut_off() {
    let root = temp_dir("again");
    let zip_path = root.join("pack.zip");
    write_zip(&zip_path, &[("old.mp3", b"one"), ("a.mp3", b"one")]);
    drop(unpack(&zip_path, &root, "music", "music-core").unwrap());
    write_zip(&zip_path, &[("a.mp3", b"two")]);
    let (files, mut claim) = unpack(&zip_path, &root, "music", "music-core").unwrap();
    let entry =
      InstalledPack { name: "music-core".into(), sha256: "aa".into(), dir: "music".into(), bytes: 1, files };
    record_installed(&root, entry, &mut claim).unwrap();
    assert!(!root.join("music/old.mp3").exists());
    assert_eq!(fs::read(root.join("music/a.mp3")).unwrap(), b"two");
    assert!(!root.join(LOOSE_FILE).exists());
    let _ = fs::remove_dir_all(&root);
  }

  #[test]
  fn a_removal_takes_the_folders_it_emptied_but_none_a_pack_is_unpacking_into() {
    let root = temp_dir("emptied");
    for dir in ["music/title/sub", "music/next"] {
      fs::create_dir_all(root.join(dir)).unwrap();
    }
    fs::write(root.join("music/title/sub/a.mp3"), b"x").unwrap();
    // The other pack made its folder and has written nothing in it yet.
    let keep = [root.join("music/next/b.mp3")].into();
    remove_files(&root, "music/next", ["gone.mp3".to_string()].iter(), &keep);
    remove_files(&root, "music/title", ["sub/a.mp3".to_string()].iter(), &keep);
    assert!(!root.join("music/title").exists() && root.join("music/next").exists());
    remove_files(&root, "music/next", ["b.mp3".to_string()].iter(), &Default::default());
    assert!(!root.join("music").exists() && root.exists());
    let _ = fs::remove_dir_all(&root);
  }

  #[test]
  fn a_file_that_could_not_be_written_leaves_no_half_of_it() {
    let root = temp_dir("whole");
    fs::create_dir_all(root.join("x/y")).unwrap();
    assert!(write_whole(&root.join("x"), b"x").is_err());
    assert!(!root.join("x.tmp").exists());
    let _ = fs::remove_dir_all(&root);
  }

  #[test]
  fn an_all_media_file_names_its_packs_and_gives_them_out() {
    let dir = temp_dir("file");
    let inner = dir.join("inner.zip");
    write_zip(&inner, &[("a.mp3", b"one")]);
    let bytes = fs::read(&inner).unwrap();
    let sha256 = hex(&Sha256::digest(&bytes));
    let all = dir.join("all.mcmedia");
    write_zip(&all, &[(&format!("{sha256}.zip"), &bytes), ("readme.txt", b"hi"), ("short.zip", b"no")]);
    assert_eq!(packs_in_file(&all), vec![sha256.clone()]);
    fs::write(dir.join("other.bin"), b"not a zip").unwrap();
    assert!(packs_in_file(&dir.join("other.bin")).is_empty());

    let mut pack = PackRequest {
      name: "music-core".into(),
      url: String::new(),
      size: bytes.len() as u64,
      sha256,
      dir: "music".into(),
    };
    let part = dir.join("part.zip");
    copy_from_file(&all, &pack, &part, |_| false).unwrap();
    assert_eq!(fs::read(&part).unwrap(), bytes);
    assert_eq!(copy_from_file(&all, &pack, &part, |_| true).unwrap_err(), CANCELLED);
    pack.size += 1;
    assert!(is_final(&copy_from_file(&all, &pack, &part, |_| false).unwrap_err()));
    pack.sha256 = "a".repeat(64);
    assert!(is_final(&copy_from_file(&all, &pack, &part, |_| false).unwrap_err()));
    let _ = fs::remove_dir_all(&dir);
  }

  #[test]
  fn a_check_finds_changed_and_missing_files_and_marks_their_packs_due() {
    // The digest of a.mp3 = "one", sub/b.mp3 = "two": the same in assets.test.mjs and MediaPacksPluginTest.java.
    const CONTENTS: &str = "879b3357a149a17d13af57eec56f9b195f4dc5aec4279396dcb265f69151eb0c";
    let root = temp_dir("check");
    let mut map = BTreeMap::new();
    for name in ["sound", "changed", "missing", "older", "unknown"] {
      let dir = root.join(name).join("sub");
      fs::create_dir_all(&dir).unwrap();
      fs::write(root.join(name).join("a.mp3"), b"one").unwrap();
      fs::write(dir.join("b.mp3"), b"two").unwrap();
      map.insert(
        name.to_string(),
        InstalledPack {
          name: name.into(),
          sha256: if name == "older" { "old".into() } else { "AA".into() },
          dir: name.into(),
          bytes: 6,
          files: vec!["a.mp3".into(), "sub/b.mp3".into()],
        },
      );
    }
    write_installed(&root, &map).unwrap();
    // The same size, so only its bytes tell.
    fs::write(root.join("changed/a.mp3"), b"onE").unwrap();
    fs::remove_file(root.join("missing/sub/b.mp3")).unwrap();
    fs::remove_file(root.join("older/a.mp3")).unwrap();
    let ask = |name: &str, contents: Option<&str>| PackCheck {
      name: name.into(),
      sha256: "aa".into(),
      contents: contents.map(Into::into),
    };
    let packs = [
      ask("sound", Some(CONTENTS)),
      ask("changed", Some(CONTENTS)),
      ask("missing", Some(CONTENTS)),
      ask("older", Some(CONTENTS)),
      ask("unknown", None),
      ask("not-installed", Some(CONTENTS)),
    ];
    assert_eq!(check_packs(&root, &packs).unwrap(), vec!["changed", "missing"]);
    let after = read_installed(&root);
    // Due for a download, their files still listed so the game keeps using them and a removal finds them.
    assert_eq!(after["changed"].sha256, "");
    assert_eq!(after["changed"].files.len(), 2);
    assert_eq!(after["sound"].sha256, "AA");
    assert_eq!(after["older"].sha256, "old");
    // A bundle with no digest is checked for missing files only.
    fs::remove_file(root.join("unknown/a.mp3")).unwrap();
    assert_eq!(check_packs(&root, &packs[4..5]).unwrap(), vec!["unknown"]);
    let _ = fs::remove_dir_all(&root);
  }

  #[test]
  fn a_failed_unpack_drops_only_the_files_nothing_else_holds() {
    let root = temp_dir("dropped");
    let target = root.join("music");
    fs::create_dir_all(&target).unwrap();
    for name in ["mine.mp3", "shared.mp3", "claimed.mp3"] {
      fs::write(target.join(name), b"x").unwrap();
    }
    let mut map = BTreeMap::new();
    map.insert(
      "music-other".to_string(),
      InstalledPack {
        name: "music-other".into(),
        sha256: "a".into(),
        dir: "music".into(),
        bytes: 1,
        files: vec!["shared.mp3".into()],
      },
    );
    write_installed(&root, &map).unwrap();
    let other = Claim::take(vec![target.join("claimed.mp3")]);
    let placed: Vec<String> = ["mine.mp3", "shared.mp3", "claimed.mp3"].iter().map(|s| s.to_string()).collect();
    note_unpacking(&root, "music-core", "music", placed.clone()).unwrap();
    let mut claim = Claim::take(placed.iter().map(|f| target.join(f)).collect());
    drop_unrecorded(&root, "music-core", "music", &mut claim);
    assert!(!root.join(LOOSE_FILE).exists());
    assert!(!target.join("mine.mp3").exists());
    assert!(target.join("shared.mp3").exists());
    assert!(target.join("claimed.mp3").exists());
    assert!(!CLAIMED.lock().unwrap().contains_key(&target.join("mine.mp3")));
    drop(other);
    let _ = fs::remove_dir_all(&root);
  }

  #[test]
  fn a_mismatch_over_a_resumed_partial_is_tried_again() {
    assert!(is_final(&retryable_if(false, "checksum mismatch (ab)".into())));
    assert!(!is_final(&retryable_if(true, "checksum mismatch (ab)".into())));
  }

  #[test]
  fn only_a_mismatch_is_final() {
    assert!(is_final("checksum mismatch (ab)"));
    assert!(is_final("size mismatch (3 bytes, expected 4)"));
    assert!(!is_final("HTTP 503 Service Unavailable"));
    assert!(!is_final("operation timed out"));
  }

  #[test]
  fn temp_names_differ_per_pack_and_keep_the_whole_name() {
    let out = Path::new("cards").join("x.png");
    assert_eq!(temp_path(&out, "card-art-core"), Path::new("cards").join("x.png.card-art-core.mcpart"));
    assert_ne!(temp_path(&out, "card-art-core"), temp_path(&out, "card-art-es"));
    assert_ne!(temp_path(&out, "a"), temp_path(&Path::new("cards").join("x.webp"), "a"));
    // A pack name is never a path.
    assert_eq!(temp_path(&out, "../a/b"), Path::new("cards").join("x.png.___a_b.mcpart"));
  }

  #[test]
  fn an_update_keeps_files_a_pack_still_unpacking_claims() {
    // card-art-core's update drops moved.png, which card-art-wave1 (not recorded yet) is unpacking into the same folder.
    let root = temp_dir("claimed");
    let dir = root.join("assets/card-art");
    fs::create_dir_all(&dir).unwrap();
    for f in ["moved.png", "gone.png"] {
      fs::write(dir.join(f), b"x").unwrap();
    }
    let pack = |sha: &str, files: &[&str]| InstalledPack {
      name: "card-art-core".into(),
      sha256: sha.into(),
      dir: "assets/card-art".into(),
      bytes: 1,
      files: files.iter().map(|f| f.to_string()).collect(),
    };
    record_installed(&root, pack("old", &["moved.png", "gone.png"]), &mut Claim::take(vec![])).unwrap();
    // card-art-wave1 is still unpacking moved.png when card-art-core's update, which dropped it, is recorded.
    let claim = Claim::take(vec![dir.join("moved.png")]);
    record_installed(&root, pack("new", &[]), &mut Claim::take(vec![])).unwrap();
    assert!(dir.join("moved.png").exists());
    assert!(!dir.join("gone.png").exists());
    assert_eq!(read_installed(&root)["card-art-core"].sha256, "new");
    // Two claims on one file: it stays claimed until both are given back.
    let second = Claim::take(vec![dir.join("moved.png")]);
    drop(claim);
    assert!(CLAIMED.lock().unwrap().contains_key(&dir.join("moved.png")));
    let mut second = second;
    second.release(&mut CLAIMED.lock().unwrap());
    assert!(!CLAIMED.lock().unwrap().contains_key(&dir.join("moved.png")));
    drop(second);
    let _ = fs::remove_dir_all(&root);
  }

  #[test]
  fn a_pack_fetched_ahead_needs_no_network_and_a_damaged_one_starts_over() {
    let dir = temp_dir("fetched-ahead");
    let part = dir.join("pack.zip");
    fs::write(&part, b"pack").unwrap();
    let pack = |sha256: String| PackRequest {
      name: "x".into(),
      // Nothing listens there: any request fails.
      url: "http://127.0.0.1:9/x.zip".into(),
      size: 4,
      sha256,
      dir: "music".into(),
    };
    let fetch = |sha256: String| {
      let client = reqwest::Client::new();
      tauri::async_runtime::block_on(fetch_to_partial(&client, &pack(sha256), &part, true, &|| false, &|_, _| {}))
    };
    assert_eq!(fetch(hex(&Sha256::digest(b"pack"))), Ok(4));
    assert!(part.exists());
    assert!(!is_final(&fetch("0".repeat(64)).unwrap_err()));
    assert!(!part.exists());
    let _ = fs::remove_dir_all(&dir);
  }

  #[test]
  fn a_missing_folder_is_answered_without_looking_at_it_again() {
    let dir = temp_dir("state-missing");
    // Its marker is gone, so it counts as missing, but there is room to read there and a removal that holds the lock.
    let place = media_folder::place_of("id", &dir, Path::new("default"));
    let removing = INSTALLED_LOCK.lock().unwrap();
    let (send, answer) = std::sync::mpsc::channel();
    std::thread::spawn(move || send.send(state_of(&place, false, None)));
    let state = answer.recv_timeout(std::time::Duration::from_secs(5));
    drop(removing);
    let state = state.expect("waits for nothing").unwrap();
    assert!(state.missing && state.installed.is_empty() && !state.files);
    assert_eq!(state.free_bytes, Some(0));
    let _ = fs::remove_dir_all(&dir);
  }

  #[test]
  fn clearing_leaves_an_empty_folder() {
    let root = temp_dir("clear");
    fs::create_dir_all(root.join(".partial")).unwrap();
    fs::create_dir_all(root.join("music/title")).unwrap();
    fs::write(root.join("music/title/a.mp3"), b"a").unwrap();
    fs::write(root.join(INSTALLED_FILE), b"[]").unwrap();
    assert!(holds_files(&root));
    clear_root(&root).unwrap();
    assert_eq!(fs::read_dir(&root).unwrap().count(), 0);
    // An unfinished download counts; the record and the empty folders a removal leaves do not.
    fs::create_dir_all(root.join(".partial")).unwrap();
    fs::write(root.join(INSTALLED_FILE), b"[]").unwrap();
    assert!(!holds_files(&root));
    fs::write(root.join(".partial/a.zip"), b"a").unwrap();
    assert!(holds_files(&root));
    clear_root(&root).unwrap();
    let _ = fs::remove_dir_all(&root);
  }

  #[test]
  fn a_checksum_mismatch_removes_the_partial() {
    let dir = temp_dir("mismatch");
    let part = dir.join("p.zip");
    fs::write(&part, b"not the pack").unwrap();
    let digest = hex(&Sha256::digest(b"not the pack"));
    let error = check_digest(&part, &digest, &"0".repeat(64)).unwrap_err();
    assert!(error.starts_with("checksum mismatch"), "{error}");
    assert!(!part.exists());
    // A match keeps it, whatever case the page wrote the checksum in.
    fs::write(&part, b"not the pack").unwrap();
    assert!(check_digest(&part, &digest, &digest.to_ascii_uppercase()).is_ok());
    assert!(part.exists());
    let _ = fs::remove_dir_all(&dir);
  }

  #[test]
  fn takes_only_a_release_asset_of_the_content_repo() {
    assert!(from_releases(&format!("{RELEASES}media-abc/card-art-core.zip")));
    assert!(!from_releases(&format!("{RELEASES}../../../other/repo/x.zip")));
    assert!(!from_releases(&format!("{RELEASES}tag/%2e%2e/x.zip")));
    assert!(!from_releases(&format!("{RELEASES}tag/%2E%2E")));
    assert!(!from_releases(&format!("{RELEASES}tag%2f..%2fx/y.zip")));
    assert!(from_releases(&format!("{RELEASES}tag/cards%20es.zip")));
    assert!(!from_releases(&format!("{RELEASES}tag/x.zip?y=1")));
    assert!(!from_releases("https://example.com/x.zip"));
  }

  #[test]
  fn decodes_percent_escapes() {
    assert_eq!(percent_decode("music/a%20b.mp3"), "music/a b.mp3");
    assert_eq!(percent_decode("x%"), "x%");
    assert_eq!(percent_decode("x%2"), "x%2");
    assert_eq!(percent_decode("%C3%A9%zz"), "é%zz");
    // A multi-byte character after a % never splits it.
    assert_eq!(percent_decode("%é"), "%é");
  }
}
