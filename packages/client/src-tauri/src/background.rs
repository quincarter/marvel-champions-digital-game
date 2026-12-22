//! A media download carries on when the player closes the game (issue #1621).
//!
//! Closing the last window normally ends the game. While `media_packs.rs` is at work, the game stays instead, with no
//! window, and ends by itself as soon as that is done (or has failed for good). Nothing else of it is left running: the
//! display mode, the Discord activity, a LAN game and the sound all stop as they would at the end.
//!
//! Opening the game meanwhile starts a new one, which asks the old one to end before it does anything else, and picks
//! the download up from there as after any interrupted one. The two meet in `~/.marvel-champions/`: the old one holds a
//! lock on `downloading` for as long as it lives, and ends when a `give-way` file appears. The Install for Steam scripts
//! ask the same way. A lock goes with its process, so a game that died leaves nothing to wait for.
//!
//! Not from Steam, which would show the game as being played until the download ended; not while an updater waits for the
//! game to close; and not when the game is told to quit (`app.exit`, Quit on a Mac).

use fs4::fs_std::FileExt;
use std::fs::{self, File};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::AppHandle;

use crate::{media_packs, steam_add, steam_install};

const LOCK_FILE: &str = "downloading";
const GIVE_WAY_FILE: &str = "give-way";
/// The lock of a game that stayed: held until the process ends.
static STAYED: Mutex<Option<File>> = Mutex::new(None);
/// A new game was started in this one's place (`open_anew`): a second click must not start another.
static REPLACED: AtomicBool = AtomicBool::new(false);
const LOOK_EVERY: Duration = Duration::from_millis(100);
/// How long a stopped download may take to end before the game ends anyway. A pack cut off as it unpacks is unpacked
/// again from its finished download.
const STOP_WITHIN: Duration = Duration::from_secs(4);
/// How long a new game waits for the old one: its `STOP_WITHIN` and a moment to end.
const WAIT_FOR_OLD: Duration = Duration::from_secs(8);

/// Whether a download carries on with the window closed, for the page to say so.
pub fn available() -> bool {
  // A dev build has no single-instance plugin (lib.rs): it runs beside an installed game and must not end it.
  !cfg!(debug_assertions) && !steam_add::launched_by_steam()
}

fn stays(available: bool, downloading: bool, updating: bool) -> bool {
  available && downloading && !updating
}

/// Takes the lock in `dir`, and forgets an earlier request to give way. None when it can't be had.
fn lock(dir: &Path) -> Option<File> {
  fs::create_dir_all(dir).ok()?;
  let file = File::options().create(true).truncate(false).write(true).open(dir.join(LOCK_FILE)).ok()?;
  let _ = fs::remove_file(dir.join(GIVE_WAY_FILE));
  if matches!(file.try_lock_exclusive(), Ok(true)) {
    return Some(file);
  }
  None
}

fn is_held(dir: &Path) -> bool {
  let Ok(file) = File::options().write(true).open(dir.join(LOCK_FILE)) else { return false };
  match file.try_lock_exclusive() {
    Ok(true) => {
      let _ = FileExt::unlock(&file);
      false
    }
    Ok(false) => true,
    // A home folder that can't lock files: nothing stayed there (`lock` failed too), so there is nothing to wait for.
    Err(_) => false,
  }
}

/// Asks a game that stayed for its download to end, and waits until it has or `within` is over.
fn end_old(dir: &Path, within: Duration) {
  if !is_held(dir) {
    return;
  }
  let asked = Instant::now();
  let _ = fs::write(dir.join(GIVE_WAY_FILE), b"");
  while is_held(dir) && asked.elapsed() < within {
    std::thread::sleep(Duration::from_millis(50));
  }
  let _ = fs::remove_file(dir.join(GIVE_WAY_FILE));
}

/// Called as the game starts, before anything that only one game may hold.
pub fn end_old_download() {
  if cfg!(debug_assertions) {
    return;
  }
  if let Some(dir) = steam_install::state_folder() {
    end_old(&dir, WAIT_FOR_OLD);
  }
}

/// The last window closed. True when the game stays for its download, and the caller must then keep it from ending.
pub fn on_last_window_closed(app: &AppHandle) -> bool {
  if !stays(available(), media_packs::is_installing(), steam_install::updater_running()) {
    return false;
  }
  let Some(dir) = steam_install::state_folder() else { return false };
  // Without the lock the next game could not ask this one to end.
  let Some(file) = lock(&dir) else { return false };
  *STAYED.lock().unwrap() = Some(file);
  let game = steam_install::running_game().map(PathBuf::from);
  let app = app.clone();
  std::thread::spawn(move || {
    let asked = || dir.join(GIVE_WAY_FILE).exists() || game.as_ref().is_some_and(|game| !game.exists());
    // Until the download ends, another game asks, or the game itself is removed.
    while media_packs::is_running() && !asked() {
      std::thread::sleep(LOOK_EVERY);
    }
    media_packs::media_packs_cancel();
    let stopping = Instant::now();
    while media_packs::is_running() && stopping.elapsed() < STOP_WITHIN {
      std::thread::sleep(LOOK_EVERY);
    }
    app.exit(0);
  });
  true
}

/// This game was opened again although it only stayed for its download: macOS opens the one already there instead of
/// starting another, and elsewhere a launch can overlap the window closing. Starts a new game with `args` (a link or a file
/// to open, if any) in the folder `cwd`, which then asks this one to end. False when this game still has its window.
#[cfg_attr(all(debug_assertions, not(target_os = "macos")), allow(dead_code))]
pub fn open_anew(app: &AppHandle, args: &[String], cwd: &Path) -> bool {
  if STAYED.lock().unwrap().is_none() {
    return false;
  }
  if REPLACED.swap(true, Ordering::SeqCst) {
    return true;
  }
  let cwd = if cwd.is_dir() { cwd } else { Path::new(".") };
  if let Err(error) = new_game(app).and_then(|mut game| game.args(args).current_dir(cwd).spawn()) {
    REPLACED.store(false, Ordering::SeqCst);
    eprintln!("the game could not be opened again: {error}");
  }
  true
}

/// Through the system, which is how an app hears of the link or file it is to open.
#[cfg(target_os = "macos")]
fn new_game(_app: &AppHandle) -> std::io::Result<Command> {
  let exe = std::env::current_exe()?;
  let bundle = exe.ancestors().find(|path| path.extension().is_some_and(|ext| ext == "app"));
  let mut open = Command::new("open");
  open.arg("-n").arg("-a").arg(bundle.ok_or(std::io::ErrorKind::NotFound)?);
  Ok(open)
}

#[cfg(not(target_os = "macos"))]
#[cfg_attr(debug_assertions, allow(dead_code))]
fn new_game(app: &AppHandle) -> std::io::Result<Command> {
  tauri::process::current_binary(&tauri::Manager::env(app)).map(Command::new)
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn stays_only_for_a_download() {
    assert!(stays(true, true, false));
    assert!(!stays(true, false, false));
  }

  #[test]
  fn an_updater_waiting_for_the_game_to_close_is_not_kept_waiting() {
    assert!(!stays(true, true, true));
  }

  #[test]
  fn never_from_steam() {
    assert!(!stays(false, true, false));
  }

  #[test]
  fn a_new_game_asks_the_old_one_and_waits_for_it() {
    let dir = std::env::temp_dir().join(format!("mc-background-{}", std::process::id()));
    let _ = fs::remove_dir_all(&dir);
    // Nothing there, or a lock file a dead game left: no wait.
    end_old(&dir, WAIT_FOR_OLD);
    fs::create_dir_all(&dir).unwrap();
    fs::write(dir.join(LOCK_FILE), b"").unwrap();
    assert!(!is_held(&dir));
    fs::write(dir.join(GIVE_WAY_FILE), b"").unwrap();
    let held = lock(&dir).unwrap();
    assert!(!dir.join(GIVE_WAY_FILE).exists(), "an old request must not end a new download");
    assert!(is_held(&dir));
    let old = dir.clone();
    let ends = std::thread::spawn(move || {
      while !old.join(GIVE_WAY_FILE).exists() {
        std::thread::sleep(Duration::from_millis(10));
      }
      drop(held);
    });
    end_old(&dir, WAIT_FOR_OLD);
    ends.join().unwrap();
    assert!(!is_held(&dir));
    assert!(!dir.join(GIVE_WAY_FILE).exists());
    let _ = fs::remove_dir_all(&dir);
  }
}
