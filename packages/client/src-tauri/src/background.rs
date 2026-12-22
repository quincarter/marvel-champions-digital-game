//! A media download carries on when the player closes the game (issue #1621).
//!
//! Closing the last window normally ends the game. While `media_packs.rs` is at work, the game stays instead, with no
//! window, and ends by itself as soon as that is done (or has failed for good). Nothing else of it is left running: the
//! display mode, the Discord activity, a LAN game and the sound all stop as they would at the end.
//!
//! Opening the game meanwhile starts a new one in its place. The old one stops its download first, and the new one picks
//! it up from there, as after any interrupted download. That is simpler than opening a window in a game that has already
//! put everything away.
//!
//! Not from Steam, which would show the game as being played until the download ended; not while an updater waits for the
//! game to close; and not when the game is told to quit (`app.exit`, Quit on a Mac).

use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, Instant};
use tauri::AppHandle;

use crate::{media_packs, steam_add, steam_install};

/// The window is closed and the download is what keeps the game going.
static STAYED: AtomicBool = AtomicBool::new(false);
/// A new game is being started in this one's place.
static GIVING_WAY: AtomicBool = AtomicBool::new(false);
const LOOK_EVERY: Duration = Duration::from_millis(500);
/// How long a stopped download may take to end before the new game starts anyway. A pack cut off as it unpacks is
/// unpacked again from its finished download.
const STOP_WITHIN: Duration = Duration::from_secs(4);

/// Whether a download carries on with the window closed, for the page to say so.
pub fn available() -> bool {
  // A dev build has no single-instance plugin (lib.rs): the next one would run beside this one, on the same files.
  !cfg!(debug_assertions) && !steam_add::launched_by_steam()
}

fn stays(available: bool, downloading: bool, updating: bool) -> bool {
  available && downloading && !updating
}

/// The last window closed. True when the game stays for its download, and the caller must then keep it from ending.
pub fn on_last_window_closed(app: &AppHandle) -> bool {
  if !stays(available(), media_packs::is_running(), steam_install::updater_running()) {
    return false;
  }
  STAYED.store(true, Ordering::SeqCst);
  let app = app.clone();
  std::thread::spawn(move || {
    while media_packs::is_running() {
      std::thread::sleep(LOOK_EVERY);
    }
    if !GIVING_WAY.load(Ordering::SeqCst) {
      app.exit(0);
    }
  });
  true
}

/// The game was opened again, with `args` (without the program itself) in the folder `cwd`. True when this one has no
/// window to show and starts a new game in its place.
#[cfg_attr(all(debug_assertions, not(target_os = "macos")), allow(dead_code))]
pub fn give_way(app: &AppHandle, args: Vec<String>, cwd: &Path) -> bool {
  if !STAYED.load(Ordering::SeqCst) {
    return false;
  }
  // Opened twice in a row: the first is on its way.
  if GIVING_WAY.swap(true, Ordering::SeqCst) {
    return true;
  }
  let (app, cwd) = (app.clone(), cwd.to_path_buf());
  std::thread::spawn(move || {
    media_packs::media_packs_cancel();
    let asked = Instant::now();
    while media_packs::is_running() && asked.elapsed() < STOP_WITHIN {
      std::thread::sleep(Duration::from_millis(50));
    }
    let main = app.clone();
    // The main thread made the single-instance lock, and only it can let go of it.
    let _ = app.run_on_main_thread(move || {
      #[cfg(not(debug_assertions))]
      tauri_plugin_single_instance::destroy(&main);
      let started = tauri::process::current_binary(&tauri::Manager::env(&main)).and_then(|game| {
        let mut command = std::process::Command::new(game);
        command.args(args);
        if cwd.is_dir() {
          command.current_dir(cwd);
        }
        command.spawn()
      });
      if let Err(error) = started {
        log::error!("the game could not be started again: {error}");
      }
      main.exit(0);
    });
  });
  true
}

#[cfg(test)]
mod tests {
  use super::stays;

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
}
