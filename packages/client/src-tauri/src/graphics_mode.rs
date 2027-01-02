//! Linux: whether WebKitGTK may draw with the graphics card's faster path, and the way back when that fails.
//!
//! From 2026-10-24 the app ran with `WEBKIT_DISABLE_DMABUF_RENDERER=1`, because the DMA-BUF renderer left canvas-backed
//! textures corrupt or blank on Bazzite and the Steam Deck. The cost is that the web view hands every frame on through
//! main memory: the owner's 4K TV on Bazzite got 17 to 19 fps, and 60 with "Hardware acceleration" on
//! (`docs/bench/README.md`). That leaves the DMA-BUF renderer on, so a frame stays on the graphics card, and has the
//! page's 2D canvases (every label is one) painted in main memory with `WEBKIT_SKIA_ENABLE_CPU_RENDERING=1`, since those
//! were what came out broken.
//!
//! It is on unless the player turns it off, except with NVIDIA's own driver, where this renderer is known to crash or
//! show a blank window (https://v2.tauri.app/develop/debug/linux-graphics/): there the player can turn it on.
//!
//! WebKit reads these once, before the page exists, so the choice lives in a small file of the app's own rather than
//! in the page's storage, and a change takes effect at the next launch. A launch that tries the faster path counts
//! itself in that file before any window exists, so one that crashes while making its window is counted too, and the
//! count goes back to none once the launch is known to work:
//! - Until the player has said the picture looks right (the question over the first table, `graphics_mode_looks_right`),
//!   only that answer does: a page can run its script behind a blank or broken window.
//! - After that, going on from the first screen is enough (`graphics_mode_seen`): a player at a blank
//!   window hardly gets that far, except by a lucky press. It is enough for the game's own default too: someone who
//!   never chose this may play for days without opening a table, and must not lose it for that.
//!
//! That answer holds for the WebKit it was given for, so a new one is asked about again. Steam's Game Mode, which shows
//! the window by a path of its own, keeps a choice and an answer of its own, in a file of its own.
//!
//! Three launches in a row that never got there send the next one back to the safe path for good. Three, because a player
//! can also close the game early, or only look at their decks before they have been asked. Two where the player never
//! chose this: a new player must not meet a blank window over and over.
//!
//! A player who set one of WebKit's variables for this themselves is left alone: nothing is set, marked or changed.
#![cfg_attr(not(target_os = "linux"), allow(dead_code))]

use std::path::{Path, PathBuf};
use std::sync::OnceLock;

const SAFE_ENV: &str = "WEBKIT_DISABLE_DMABUF_RENDERER";
/// Another of WebKit's own switches for the same thing: a player who set it has chosen too.
const SHM_ENV: &str = "WEBKIT_DMABUF_RENDERER_FORCE_SHM";
const CPU_CANVAS_ENV: &str = "WEBKIT_SKIA_ENABLE_CPU_RENDERING";
/// Names the variable of WebKit's this app set itself. A game the app starts (after an update, or for a replay file)
/// inherits both, and must not take the variable for the player's.
const OURS_ENV: &str = "MC_GRAPHICS_SET";
/// The app's identifier (tauri.conf.json), the folder Tauri keeps its data in.
const APP_FOLDER: &str = "com.quincarter.marvelchampions";
const FILE: &str = "graphics-mode";
const GAME_MODE_FILE: &str = "graphics-mode-gamescope";

/// Launches in a row that may fail before the next one goes back to the safe path.
const TRIES: u8 = 3;

/// The same for a player who never chose this. One early close is no verdict; a second blank window is one too many.
const DEFAULT_TRIES: u8 = 2;

/// There while NVIDIA's own driver runs (not for nouveau).
const NVIDIA_DRIVER: &str = "/proc/driver/nvidia/version";

/// What the file says. No file is the game's own default (`unset`), and one that can't be read is `Off`.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Saved {
  Off,
  /// The player has not chosen, and has not said yet that the picture looks right.
  Default { tries: u8 },
  /// The player asked for it. `seen`: they have said the picture looks right. `tries`: launches since it last worked.
  On { seen: bool, tries: u8 },
  /// The player asked for it, and the launches with it never worked.
  Failed,
}

impl Saved {
  /// "on" or "new" (not seen yet), with the launches under way after it, and the WebKit an "on" was given for:
  /// "new 1", "on 0 2.52.6".
  fn parse(text: &str, webkit: &str) -> Self {
    let mut words = text.split_whitespace();
    let word = words.next();
    let tries = words.next().and_then(|count| count.parse().ok()).unwrap_or(0);
    match word {
      // Seen on another WebKit says nothing about this one, and the count starts again with it.
      Some("on") if words.next() == Some(webkit) => Saved::On { seen: true, tries },
      Some("on") => Saved::On { seen: false, tries: 0 },
      Some("default") => Saved::Default { tries },
      Some("new") => Saved::On { seen: false, tries },
      Some("failed") => Saved::Failed,
      _ => Saved::Off,
    }
  }

  fn text(self, webkit: &str) -> String {
    match self {
      Saved::Off => "off".into(),
      Saved::Default { tries } => format!("default {tries}"),
      Saved::On { seen: true, tries } => format!("on {tries} {webkit}"),
      Saved::On { seen: false, tries } => format!("new {tries}"),
      Saved::Failed => "failed".into(),
    }
  }

  /// Whether this launch draws the fast way, and what the file must say while it does.
  fn launch(self) -> (bool, Saved) {
    match self {
      Saved::On { seen, tries } if tries < TRIES => (true, Saved::On { seen, tries: tries + 1 }),
      Saved::Default { tries } if tries < DEFAULT_TRIES => (true, Saved::Default { tries: tries + 1 }),
      Saved::Default { .. } | Saved::On { .. } | Saved::Failed => (false, Saved::Failed),
      Saved::Off => (false, Saved::Off),
    }
  }

  /// The player went on from the first screen: enough for a path they have said works and for the game's own default,
  /// and no news about one they have just switched on.
  fn seen(self) -> Saved {
    match self {
      Saved::On { seen: true, .. } => Saved::On { seen: true, tries: 0 },
      Saved::Default { .. } => Saved::Default { tries: 0 },
      other => other,
    }
  }
}

/// What holds while the player has chosen nothing.
fn unset(nvidia: bool) -> Saved {
  if nvidia { Saved::Off } else { Saved::Default { tries: 0 } }
}

/// What Settings shows: `on` is the player's choice or the default, `active` what this launch draws with.
#[derive(Clone, Debug, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GraphicsMode {
  pub on: bool,
  pub active: bool,
  /// The last launch that tried it never drew.
  pub failed: bool,
  /// The player's own environment variable, which decides instead of the switch.
  pub from_env: Option<&'static str>,
  /// This launch draws the new way and the player has not said yet whether the picture looks right.
  pub ask: bool,
  /// For the performance test's result: the WebKit in use, and whether Steam's Game Mode shows the window.
  pub webkit: String,
  pub game_mode: bool,
}

fn mode_of(saved: Saved, active: bool, from_env: Option<&'static str>) -> GraphicsMode {
  GraphicsMode {
    on: matches!(saved, Saved::On { .. } | Saved::Default { .. }),
    active,
    failed: saved == Saved::Failed,
    from_env,
    // Switched on during this launch, it has not been counted yet, and is asked about in the next one.
    ask: active
      && from_env.is_none()
      && matches!(saved, Saved::Default { .. } | Saved::On { seen: false, tries: 1.. }),
    webkit: webkit(),
    game_mode: crate::keep_awake::in_game_mode(),
  }
}

#[derive(Clone, Copy)]
struct Launch {
  active: bool,
  from_env: Option<&'static str>,
  next: Saved,
}

static LAUNCH: OnceLock<Launch> = OnceLock::new();

/// The WebKit this launch runs on.
#[cfg(target_os = "linux")]
fn webkit() -> String {
  // SAFETY: each returns a constant of the library and needs nothing set up.
  unsafe {
    use webkit2gtk::ffi::{webkit_get_major_version, webkit_get_micro_version, webkit_get_minor_version};
    format!("{}.{}.{}", webkit_get_major_version(), webkit_get_minor_version(), webkit_get_micro_version())
  }
}
#[cfg(not(target_os = "linux"))]
fn webkit() -> String {
  "none".into()
}

/// Tauri's own data folder for the app, worked out here because this runs before Tauri does.
fn file_in(data_home: Option<PathBuf>, home: Option<PathBuf>, game_mode: bool) -> Option<PathBuf> {
  let base = data_home.filter(|path| path.is_absolute()).or_else(|| home.map(|home| home.join(".local/share")))?;
  Some(base.join(APP_FOLDER).join(if game_mode { GAME_MODE_FILE } else { FILE }))
}

fn file() -> Option<PathBuf> {
  let folder = |name| std::env::var_os(name).map(PathBuf::from);
  file_in(folder("XDG_DATA_HOME"), folder("HOME"), crate::keep_awake::in_game_mode())
}

fn read(path: &Path) -> Saved {
  match std::fs::read_to_string(path) {
    Ok(text) => Saved::parse(&text, &webkit()),
    Err(error) if error.kind() == std::io::ErrorKind::NotFound => unset(Path::new(NVIDIA_DRIVER).exists()),
    Err(_) => Saved::Off,
  }
}

fn write(path: &Path, saved: Saved) -> std::io::Result<()> {
  if let Some(folder) = path.parent() {
    std::fs::create_dir_all(folder)?;
  }
  std::fs::write(path, saved.text(&webkit()))
}

/// Whether a try could be counted: one that can't would leave no way back. Changes nothing in the file, and makes it
/// where there is none yet.
fn can_count(path: &Path, saved: Saved) -> bool {
  match std::fs::OpenOptions::new().write(true).open(path) {
    Err(error) if error.kind() == std::io::ErrorKind::NotFound => write(path, saved).is_ok(),
    opened => opened.is_ok(),
  }
}

/// Whether a variable of WebKit's is set to something that turns it on (WebKit reads "0" as off).
fn turns_on(value: Option<std::ffi::OsString>) -> bool {
  value.is_some_and(|value| value != "0")
}

/// The variable the game that started this one had set for itself.
fn inherited(mark: Option<&str>) -> Option<&'static str> {
  [SAFE_ENV, CPU_CANVAS_ENV].into_iter().find(|name| mark == Some(name))
}

#[cfg(target_os = "linux")]
fn set_ours(name: &str) {
  std::env::set_var(name, "1");
  std::env::set_var(OURS_ENV, name);
}

/// Chooses the web view's path. Called first thing in `main`, and counts nothing: a second launch that hands
/// itself to the running game comes through here too, and must not be a try.
#[cfg(target_os = "linux")]
pub fn choose() {
  if let Some(name) = inherited(std::env::var(OURS_ENV).ok().as_deref()) {
    std::env::remove_var(name);
  }
  std::env::remove_var(OURS_ENV);
  let (safe, shm) = (std::env::var_os(SAFE_ENV), std::env::var_os(SHM_ENV));
  let from_env = safe.as_ref().map(|_| SAFE_ENV).or(shm.as_ref().map(|_| SHM_ENV));
  let path = file();
  let saved = path.as_deref().map_or(Saved::Off, read);
  let (active, next) = match from_env {
    Some(_) => (!turns_on(safe) && !turns_on(shm), saved),
    None if matches!(saved, Saved::Off | Saved::Failed) => saved.launch(),
    None if path.as_deref().is_some_and(|path| can_count(path, saved)) => saved.launch(),
    None => (false, saved),
  };
  if active && from_env.is_none() && std::env::var_os(CPU_CANVAS_ENV).is_none() {
    set_ours(CPU_CANVAS_ENV);
  } else if !active && from_env.is_none() {
    set_ours(SAFE_ENV);
  }
  let _ = LAUNCH.set(Launch { active, from_env, next });
}

/// Counts this launch. A plugin, because Tauri starts plugins in `build()` and makes the configured windows only after
/// that, before the app's own `setup`. Registered right behind the single-instance plugin, which ends a second launch.
pub fn plugin<R: tauri::Runtime>() -> tauri::plugin::TauriPlugin<R> {
  tauri::plugin::Builder::new("graphics-mode")
    .setup(|_, _| {
      if let (Some(launch), Some(path)) = (LAUNCH.get(), file()) {
        launched(*launch, &path);
      }
      Ok(())
    })
    .build()
}

fn launched(launch: Launch, path: &Path) {
  if launch.from_env.is_some() || read(path) == launch.next {
    return;
  }
  // A try that can't be counted would leave no way back, so the next launch goes the safe way.
  if write(path, launch.next).is_err() {
    let _ = std::fs::remove_file(path);
  }
}

/// Writes what this launch has shown about the path it is trying.
fn settle(launch: Launch, path: &Path, after: fn(Saved) -> Saved) -> std::io::Result<()> {
  let saved = read(path);
  // What this launch wrote only: the player may have changed the switch since, and that is for the next launch.
  let ours = saved == launch.next || saved == launch.next.seen();
  if !launch.active || launch.from_env.is_some() || !ours || after(saved) == saved {
    return Ok(());
  }
  write(path, after(saved))
}

/// The player has gone on from the first screen.
#[tauri::command]
pub fn graphics_mode_seen() {
  if let (Some(launch), Some(path)) = (LAUNCH.get(), file()) {
    let _ = settle(*launch, &path, Saved::seen);
  }
}

/// The player says the picture looks right.
#[tauri::command]
pub fn graphics_mode_looks_right() -> Result<Option<GraphicsMode>, String> {
  if let (Some(launch), Some(path)) = (LAUNCH.get(), file()) {
    settle(*launch, &path, |_| Saved::On { seen: true, tries: 0 }).map_err(|error| error.to_string())?;
  }
  Ok(graphics_mode())
}

/// What Settings shows, or None where the app has no such choice (Windows and macOS).
#[tauri::command]
pub fn graphics_mode() -> Option<GraphicsMode> {
  let launch = LAUNCH.get()?;
  Some(mode_of(read(&file()?), launch.active, launch.from_env))
}

/// The player's choice, for the next launch.
#[tauri::command]
pub fn set_graphics_mode(on: bool) -> Result<Option<GraphicsMode>, String> {
  let (Some(_), Some(path)) = (LAUNCH.get(), file()) else { return Ok(None) };
  write(&path, if on { Saved::On { seen: false, tries: 0 } } else { Saved::Off }).map_err(|error| error.to_string())?;
  Ok(graphics_mode())
}

#[cfg(test)]
mod tests {
  use super::*;

  const NEW: Saved = Saved::On { seen: false, tries: 0 };
  const SEEN: Saved = Saved::On { seen: true, tries: 0 };
  const DEFAULT: Saved = Saved::Default { tries: 0 };

  /// A launch as the app makes it: choose from the file, then count it in the file.
  fn start(path: &Path) -> Launch {
    let (active, next) = read(path).launch();
    let launch = Launch { active, from_env: None, next };
    launched(launch, path);
    launch
  }

  fn in_folder(name: &str, test: impl FnOnce(&Path)) {
    let folder = std::env::temp_dir().join(format!("mc-graphics-mode-{name}-{}", std::process::id()));
    test(&folder.join("nested").join(FILE));
    let _ = std::fs::remove_dir_all(folder);
  }

  #[test]
  fn launches_that_crash_before_a_page_exists_go_back_to_the_safe_path_and_stay_there() {
    for chosen in [NEW, SEEN] {
      in_folder(if chosen == NEW { "crash-new" } else { "crash-seen" }, |path| {
        write(path, chosen).unwrap();
        assert!(start(path).active);
        // An early close or two is no verdict.
        assert!(start(path).active && start(path).active);
        assert!(!start(path).active);
        assert!(!start(path).active);
        let mode = mode_of(read(path), false, None);
        assert!(mode.failed && !mode.on && !mode.ask);
      });
    }
  }

  #[test]
  fn getting_around_does_not_count_until_the_player_says_the_picture_is_right() {
    in_folder("blank", |path| {
      write(path, NEW).unwrap();
      for _ in 0..TRIES {
        let launch = start(path);
        assert!(launch.active && mode_of(read(path), true, None).ask);
        settle(launch, path, Saved::seen).unwrap();
      }
      assert!(!start(path).active);
    });
  }

  #[test]
  fn a_path_the_player_has_seen_working_stays_on() {
    in_folder("works", |path| {
      write(path, NEW).unwrap();
      let launch = start(path);
      settle(launch, path, |_| SEEN).unwrap();
      assert!(!mode_of(read(path), true, None).ask);
      for _ in 0..5 {
        let launch = start(path);
        assert!(launch.active);
        settle(launch, path, Saved::seen).unwrap();
        assert_eq!(read(path), SEEN);
      }
    });
  }

  #[test]
  fn with_no_choice_made_it_is_on_except_with_nvidias_driver() {
    assert_eq!(unset(false), DEFAULT);
    assert_eq!(unset(true), Saved::Off);
    in_folder("unset", |path| {
      assert!(can_count(path, DEFAULT));
      assert_eq!(read(path), DEFAULT);
      let launch = start(path);
      let mode = mode_of(read(path), launch.active, None);
      assert!(mode.active && mode.on && mode.ask && !mode.failed);
    });
  }

  #[test]
  fn a_default_that_shows_nothing_twice_goes_back_to_the_safe_path() {
    in_folder("default-blank", |path| {
      write(path, DEFAULT).unwrap();
      assert!(start(path).active && start(path).active);
      assert!(!start(path).active);
      assert_eq!(read(path), Saved::Failed);
    });
  }

  #[test]
  fn a_default_stays_on_for_a_player_who_gets_around_and_is_asked_until_they_answer() {
    in_folder("default-seen", |path| {
      write(path, DEFAULT).unwrap();
      for _ in 0..5 {
        let launch = start(path);
        assert!(launch.active);
        settle(launch, path, Saved::seen).unwrap();
        assert!(mode_of(read(path), true, None).ask);
      }
      let launch = start(path);
      settle(launch, path, Saved::seen).unwrap();
      settle(launch, path, |_| SEEN).unwrap();
      assert_eq!(read(path), SEEN);
    });
  }

  #[test]
  fn another_webkit_is_asked_about_again_and_can_fail_again() {
    let text = Saved::On { seen: true, tries: 1 }.text("2.52.6");
    assert_eq!(Saved::parse(&text, "2.52.6"), Saved::On { seen: true, tries: 1 });
    assert_eq!(Saved::parse(&text, "2.54.0"), NEW);
    let (active, next) = Saved::parse(&text, "2.54.0").launch();
    assert!(active && mode_of(next, active, None).ask);
  }

  #[test]
  fn a_try_that_could_not_be_counted_is_not_made() {
    in_folder("readonly", |path| {
      write(path, NEW).unwrap();
      assert!(can_count(path, NEW));
      assert_eq!(read(path), NEW);
      let mut rights = std::fs::metadata(path).unwrap().permissions();
      rights.set_readonly(true);
      std::fs::set_permissions(path, rights.clone()).unwrap();
      assert!(!can_count(path, NEW));
      #[allow(clippy::permissions_set_readonly_false)]
      rights.set_readonly(false);
      std::fs::set_permissions(path, rights).unwrap();
    });
  }

  #[test]
  fn a_late_answer_does_not_undo_a_change_of_the_switch() {
    in_folder("switch", |path| {
      write(path, SEEN).unwrap();
      let launch = start(path);
      write(path, Saved::Off).unwrap();
      settle(launch, path, Saved::seen).unwrap();
      assert_eq!(read(path), Saved::Off);
    });
  }

  #[test]
  fn only_a_variable_the_app_set_itself_is_taken_back() {
    assert_eq!(inherited(None), None);
    assert_eq!(inherited(Some(SAFE_ENV)), Some(SAFE_ENV));
    assert_eq!(inherited(Some(CPU_CANVAS_ENV)), Some(CPU_CANVAS_ENV));
    assert_eq!(inherited(Some("PATH")), None);
  }

  #[test]
  fn a_zero_in_the_players_own_variable_is_off() {
    assert!(!turns_on(None));
    assert!(!turns_on(Some("0".into())));
    assert!(turns_on(Some("1".into())));
  }

  #[test]
  fn a_file_that_says_nothing_sensible_is_the_safe_path() {
    assert_eq!(Saved::parse("", "2.52.6").launch(), (false, Saved::Off));
    assert_eq!(Saved::parse("something else", "2.52.6"), Saved::Off);
  }

  #[test]
  fn the_file_reads_back_what_was_written() {
    let folder = std::env::temp_dir().join(format!("mc-graphics-mode-{}", std::process::id()));
    let path = folder.join("nested").join(FILE);
    for saved in [Saved::Off, DEFAULT, Saved::Default { tries: 1 }, NEW, SEEN, Saved::On { seen: false, tries: 2 }, Saved::Failed] {
      write(&path, saved).unwrap();
      assert_eq!(read(&path), saved);
    }
    std::fs::remove_dir_all(folder).unwrap();
  }

  #[test]
  fn the_file_sits_in_the_apps_data_folder() {
    let home = std::env::temp_dir();
    let expected = home.join(".local/share").join(APP_FOLDER).join(FILE);
    assert_eq!(file_in(None, Some(home.clone()), false), Some(expected.clone()));
    // A relative XDG_DATA_HOME is ignored, as the XDG specification asks.
    assert_eq!(file_in(Some(PathBuf::from("data")), Some(home.clone()), false), Some(expected));
    assert_eq!(file_in(Some(home.join("data")), None, false), Some(home.join("data").join(APP_FOLDER).join(FILE)));
    // Game Mode's answer is its own.
    assert_ne!(file_in(None, Some(home.clone()), true), file_in(None, Some(home), false));
  }
}
