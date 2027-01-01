//! Linux: whether WebKitGTK may draw with the graphics card's faster path, and the way back when that fails.
//!
//! The app has run with `WEBKIT_DISABLE_DMABUF_RENDERER=1` since 2026-10-24, because the DMA-BUF renderer left
//! canvas-backed textures corrupt or blank on Bazzite and the Steam Deck. The cost is that the web view hands every
//! frame on through main memory: in WebKitGTK 2.52 the Playmat table held 60 fps in a 1280x720 window and 13 in a
//! 3840x2160 one (`docs/bench/README.md`). "Hardware acceleration" in Settings leaves the DMA-BUF renderer on, so a
//! frame stays on the graphics card, and has the page's 2D canvases (every label is one) painted in main memory with
//! `WEBKIT_SKIA_ENABLE_CPU_RENDERING=1`, since those were what came out broken.
//!
//! WebKit reads these once, before the page exists, so the choice lives in a small file of the app's own rather than
//! in the page's storage, and a change takes effect at the next launch. A launch that tries the faster path counts
//! itself in that file before any window exists, so one that crashes while making its window is counted too, and the
//! count goes back to none once the launch is known to work:
//! - Until the player has said the picture looks right (the question on Title, `graphics_mode_looks_right`), only that
//!   answer does: a page can run its script behind a blank or broken window.
//! - After that, drawing some frames is enough (`graphics_mode_drew`).
//! Two launches in a row that never got there send the next one back to the safe path for good. Two, because a player
//! can also close the game before it has finished loading.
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

/// Launches in a row that may fail before the next one goes back to the safe path.
const TRIES: u8 = 2;

/// What the file says. No file, or one that can't be read, is `Off`: the path every version so far has used.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Saved {
  Off,
  /// The player asked for it. `seen`: they have said the picture looks right. `tries`: launches since it last worked.
  On { seen: bool, tries: u8 },
  /// The player asked for it, and the launches with it never worked.
  Failed,
}

impl Saved {
  /// "on" or "new" (not seen yet), with the launches under way after it: "new 1".
  fn parse(text: &str) -> Self {
    let mut words = text.split_whitespace();
    let word = words.next();
    let tries = words.next().and_then(|count| count.parse().ok()).unwrap_or(0);
    match word {
      Some("on") => Saved::On { seen: true, tries },
      Some("new") => Saved::On { seen: false, tries },
      Some("failed") => Saved::Failed,
      _ => Saved::Off,
    }
  }

  fn text(self) -> String {
    match self {
      Saved::Off => "off".into(),
      Saved::On { seen, tries } => format!("{} {tries}", if seen { "on" } else { "new" }),
      Saved::Failed => "failed".into(),
    }
  }

  /// Whether this launch draws the fast way, and what the file must say while it does.
  fn launch(self) -> (bool, Saved) {
    match self {
      Saved::On { seen, tries } if tries < TRIES => (true, Saved::On { seen, tries: tries + 1 }),
      Saved::On { .. } | Saved::Failed => (false, Saved::Failed),
      Saved::Off => (false, Saved::Off),
    }
  }

  /// The page drew: enough for a path the player has seen working, and no news about one they have not.
  fn drew(self) -> Saved {
    match self {
      Saved::On { seen: true, .. } => Saved::On { seen: true, tries: 0 },
      other => other,
    }
  }
}

/// What Settings shows: `on` is the player's choice, `active` what this launch draws with.
#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GraphicsMode {
  pub on: bool,
  pub active: bool,
  /// The last launch that tried it never drew.
  pub failed: bool,
  /// The player's own environment variable decides; the switch does nothing.
  pub from_env: bool,
  /// This launch draws the new way and the player has not said yet whether the picture looks right.
  pub ask: bool,
}

fn mode_of(saved: Saved, active: bool, from_env: bool) -> GraphicsMode {
  GraphicsMode {
    on: matches!(saved, Saved::On { .. }),
    active,
    failed: saved == Saved::Failed,
    from_env,
    ask: active && !from_env && matches!(saved, Saved::On { seen: false, tries } if tries > 0),
  }
}

#[derive(Clone, Copy)]
struct Launch {
  active: bool,
  from_env: bool,
  next: Saved,
}

static LAUNCH: OnceLock<Launch> = OnceLock::new();

/// Tauri's own data folder for the app, worked out here because this runs before Tauri does.
fn file_in(data_home: Option<PathBuf>, home: Option<PathBuf>) -> Option<PathBuf> {
  let base = data_home.filter(|path| path.is_absolute()).or_else(|| home.map(|home| home.join(".local/share")))?;
  Some(base.join(APP_FOLDER).join(FILE))
}

fn file() -> Option<PathBuf> {
  file_in(std::env::var_os("XDG_DATA_HOME").map(PathBuf::from), std::env::var_os("HOME").map(PathBuf::from))
}

fn read(path: &Path) -> Saved {
  std::fs::read_to_string(path).map_or(Saved::Off, |text| Saved::parse(&text))
}

fn write(path: &Path, saved: Saved) -> std::io::Result<()> {
  if let Some(folder) = path.parent() {
    std::fs::create_dir_all(folder)?;
  }
  std::fs::write(path, saved.text())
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

/// Chooses the web view's path. Called first thing in `main`, and only reads: a second launch that hands itself to the
/// running game comes through here too, and must not count as a try.
#[cfg(target_os = "linux")]
pub fn choose() {
  if let Some(name) = inherited(std::env::var(OURS_ENV).ok().as_deref()) {
    std::env::remove_var(name);
  }
  std::env::remove_var(OURS_ENV);
  let (safe, shm) = (std::env::var_os(SAFE_ENV), std::env::var_os(SHM_ENV));
  let from_env = safe.is_some() || shm.is_some();
  let saved = file().map_or(Saved::Off, |path| read(&path));
  let (active, next) = if from_env { (!turns_on(safe) && !turns_on(shm), saved) } else { saved.launch() };
  if active && !from_env && std::env::var_os(CPU_CANVAS_ENV).is_none() {
    set_ours(CPU_CANVAS_ENV);
  } else if !active && !from_env {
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
  if launch.from_env || read(path) == launch.next {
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
  // `next` only: the player may have changed the switch since, and that is for the next launch.
  if !launch.active || launch.from_env || saved != launch.next || after(saved) == saved {
    return Ok(());
  }
  write(path, after(saved))
}

/// The page has drawn its first frames.
#[tauri::command]
pub fn graphics_mode_drew() {
  if let (Some(launch), Some(path)) = (LAUNCH.get(), file()) {
    let _ = settle(*launch, &path, Saved::drew);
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

  /// A launch as the app makes it: choose from the file, then count it in the file.
  fn start(path: &Path) -> Launch {
    let (active, next) = read(path).launch();
    let launch = Launch { active, from_env: false, next };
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
        // One early close is no verdict.
        assert!(start(path).active);
        assert!(!start(path).active);
        assert!(!start(path).active);
        let mode = mode_of(read(path), false, false);
        assert!(mode.failed && !mode.on && !mode.ask);
      });
    }
  }

  #[test]
  fn a_page_that_draws_behind_a_broken_picture_does_not_count_until_the_player_says_so() {
    in_folder("blank", |path| {
      write(path, NEW).unwrap();
      for _ in 0..2 {
        let launch = start(path);
        assert!(launch.active && mode_of(read(path), true, false).ask);
        settle(launch, path, Saved::drew).unwrap();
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
      assert!(!mode_of(read(path), true, false).ask);
      for _ in 0..5 {
        let launch = start(path);
        assert!(launch.active);
        settle(launch, path, Saved::drew).unwrap();
        assert_eq!(read(path), SEEN);
      }
    });
  }

  #[test]
  fn a_late_answer_does_not_undo_a_change_of_the_switch() {
    in_folder("switch", |path| {
      write(path, SEEN).unwrap();
      let launch = start(path);
      write(path, Saved::Off).unwrap();
      settle(launch, path, Saved::drew).unwrap();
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
  fn without_a_choice_the_app_draws_the_way_it_always_has() {
    assert_eq!(Saved::parse("").launch(), (false, Saved::Off));
    assert_eq!(Saved::parse("something else"), Saved::Off);
    assert_eq!(read(Path::new("/no/such/folder/graphics-mode")), Saved::Off);
  }

  #[test]
  fn the_file_reads_back_what_was_written() {
    let folder = std::env::temp_dir().join(format!("mc-graphics-mode-{}", std::process::id()));
    let path = folder.join("nested").join(FILE);
    for saved in [Saved::Off, NEW, SEEN, Saved::On { seen: false, tries: 2 }, Saved::Failed] {
      write(&path, saved).unwrap();
      assert_eq!(read(&path), saved);
    }
    std::fs::remove_dir_all(folder).unwrap();
  }

  #[test]
  fn the_file_sits_in_the_apps_data_folder() {
    let home = std::env::temp_dir();
    let expected = home.join(".local/share").join(APP_FOLDER).join(FILE);
    assert_eq!(file_in(None, Some(home.clone())), Some(expected.clone()));
    // A relative XDG_DATA_HOME is ignored, as the XDG specification asks.
    assert_eq!(file_in(Some(PathBuf::from("data")), Some(home.clone())), Some(expected));
    assert_eq!(file_in(Some(home.join("data")), None), Some(home.join("data").join(APP_FOLDER).join(FILE)));
  }
}
