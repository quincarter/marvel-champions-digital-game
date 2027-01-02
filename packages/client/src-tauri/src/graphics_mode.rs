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
//! in the page's storage, and a change takes effect at the next launch. What goes wrong can only be told from what the
//! player gets to, since a page runs its script behind a blank or broken window too. So the file counts, in a row:
//! - Starts that got nowhere. A launch counts itself before any window exists, so one that crashes while making its
//!   window is counted too. Going on from the first screen (`graphics_mode_seen`) ends the count: a player at a blank
//!   window hardly gets that far, except by a lucky press.
//! - Tables opened without an answer to the question that comes over the first one (`graphics_mode_table`), since the
//!   card pictures and labels there are what came out broken. The answer (`graphics_mode_looks_right`) ends that count
//!   for good. A player who never opens a table is never counted here.
//!
//! Either count at its limit sends the next launch back to the safe path, until the player switches it on again. The
//! limits allow for a game closed early.
//!
//! The answer holds for the WebKit it was given for, so a new one is asked about again. Steam's Game Mode, which shows
//! the window by a path of its own, keeps a choice and an answer of its own, in a file of its own.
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

/// Starts in a row that may get nowhere, once the player has said the picture looks right, and tables in a row that may
/// be left without that answer.
const TRIES: u8 = 3;
/// Starts in a row that may get nowhere before the player has said so: nobody should meet a blank window over and over.
const FIRST_TRIES: u8 = 2;

/// There while NVIDIA's own driver runs (not for nouveau).
const NVIDIA_DRIVER: &str = "/proc/driver/nvidia/version";

/// What the file says. No file is the game's own default (`DEFAULT`), and one that can't be read is `Off`.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Saved {
  Off,
  On(On),
  /// The launches with it never worked, chosen or by default.
  Failed,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct On {
  /// The player switched it on. Otherwise it is the game's own default, which leaves NVIDIA's own driver out.
  chosen: bool,
  /// They have said the picture looks right, on this WebKit.
  seen: bool,
  /// Starts since one got past the first screen, this one included.
  starts: u8,
  /// Tables opened since without an answer.
  tables: u8,
}

const DEFAULT: On = On { chosen: false, seen: false, starts: 0, tables: 0 };
const CHOSEN: On = On { chosen: true, ..DEFAULT };

impl Saved {
  /// "on <starts> <webkit>" once the picture was seen with that WebKit, "new <starts> <tables>" before, each with
  /// "default-" in front where the player has not switched it on themselves.
  fn parse(text: &str, webkit: &str) -> Self {
    let words: Vec<&str> = text.split_whitespace().collect();
    let count = |at: usize| words.get(at).and_then(|word| word.parse().ok()).unwrap_or(0);
    let word = words.first().copied().unwrap_or_default();
    let (state, on) = word.strip_prefix("default-").map_or((word, CHOSEN), |state| (state, DEFAULT));
    match state {
      // Seen on another WebKit says nothing about this one, and the counts start again with it.
      "on" if words.get(2) != Some(&webkit) => Saved::On(on),
      "on" => Saved::On(On { seen: true, starts: count(1), ..on }),
      // Without a second count the first one was of something else, in the build before this.
      "new" if words.len() > 2 => Saved::On(On { starts: count(1), tables: count(2), ..on }),
      "new" => Saved::On(on),
      "failed" => Saved::Failed,
      _ => Saved::Off,
    }
  }

  fn text(self, webkit: &str) -> String {
    match self {
      Saved::Off => "off".into(),
      Saved::Failed => "failed".into(),
      Saved::On(On { chosen, seen, starts, tables }) => {
        let whose = if chosen { "" } else { "default-" };
        if seen { format!("{whose}on {starts} {webkit}") } else { format!("{whose}new {starts} {tables}") }
      }
    }
  }

  /// The default leaves NVIDIA's own driver out, also where the game first ran on another one.
  fn with_driver(self, nvidia: bool) -> Self {
    match self {
      Saved::On(On { chosen: false, .. }) if nvidia => Saved::Off,
      other => other,
    }
  }

  /// Whether this launch draws the fast way, and what the file must say while it does.
  fn launch(self) -> (bool, Saved) {
    match self {
      Saved::On(on) if on.starts < (if on.seen { TRIES } else { FIRST_TRIES }) && on.tables < TRIES => {
        (true, Saved::On(On { starts: on.starts + 1, ..on }))
      }
      Saved::On(_) => (false, Saved::Failed),
      other => (false, other),
    }
  }
}

impl On {
  /// The player went on from the first screen.
  fn got_around(self) -> On {
    On { starts: 0, ..self }
  }

  /// They opened a table. Once they have given the answer, it says no more than any other screen.
  fn at_table(self) -> On {
    On { starts: 0, tables: if self.seen { 0 } else { self.tables.saturating_add(1) }, ..self }
  }

  fn looks_right(self) -> On {
    On { seen: true, starts: 0, tables: 0, ..self }
  }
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
  /// Nothing can be written beside the game's data, so it can't be tried.
  pub unsaved: bool,
  /// This launch draws the new way and the player has not said yet whether the picture looks right.
  pub ask: bool,
  /// For the performance test's result: the WebKit in use, and whether Steam's Game Mode shows the window.
  pub webkit: String,
  pub game_mode: bool,
}

fn mode_of(saved: Saved, active: bool, from_env: Option<&'static str>, can_write: bool) -> GraphicsMode {
  let on = matches!(saved, Saved::On(_));
  GraphicsMode {
    on,
    active,
    failed: saved == Saved::Failed,
    from_env,
    unsaved: on && !active && !can_write,
    ask: active && from_env.is_none() && matches!(saved, Saved::On(On { seen: false, .. })),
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
  let saved = match std::fs::read_to_string(path) {
    Ok(text) => Saved::parse(&text, &webkit()),
    Err(error) if error.kind() == std::io::ErrorKind::NotFound => Saved::On(DEFAULT),
    Err(_) => Saved::Off,
  };
  saved.with_driver(Path::new(NVIDIA_DRIVER).exists())
}

/// Writes the text beside the file, for `write` to move into its place.
fn write_beside(path: &Path, saved: Saved) -> std::io::Result<PathBuf> {
  if let Some(folder) = path.parent() {
    std::fs::create_dir_all(folder)?;
  }
  let beside = path.with_extension(format!("{}.new", std::process::id()));
  let written = std::fs::write(&beside, saved.text(&webkit()));
  if written.is_err() {
    let _ = std::fs::remove_file(&beside);
  }
  written.map(|()| beside)
}

/// A write that fails, on a full disk for example, leaves the file as it was.
fn write(path: &Path, saved: Saved) -> std::io::Result<()> {
  std::fs::rename(write_beside(path, saved)?, path)
}

/// Whether a try could be counted: one that can't would leave no way back. Leaves the file itself alone.
fn can_count(path: &Path, saved: Saved) -> bool {
  write_beside(path, saved).and_then(std::fs::remove_file).is_ok()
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
  // It could be written a moment ago (`choose`). Where it still fails, the next launch finds that out before it tries.
  let _ = write(path, launch.next);
}

/// Writes what this launch has shown about the path it draws by. Nothing where the player has switched it off since.
fn settle(launch: Launch, path: &Path, after: fn(On) -> On) -> std::io::Result<()> {
  match read(path) {
    Saved::On(on) if launch.active && launch.from_env.is_none() && after(on) != on => write(path, Saved::On(after(on))),
    _ => Ok(()),
  }
}

fn settle_this(after: fn(On) -> On) -> std::io::Result<()> {
  match (LAUNCH.get(), file()) {
    (Some(launch), Some(path)) => settle(*launch, &path, after),
    _ => Ok(()),
  }
}

/// The player has gone on from the first screen.
#[tauri::command]
pub fn graphics_mode_seen() {
  let _ = settle_this(On::got_around);
}

/// The player has opened a table.
#[tauri::command]
pub fn graphics_mode_table() {
  let _ = settle_this(On::at_table);
}

/// The player says the picture looks right.
#[tauri::command]
pub fn graphics_mode_looks_right() -> Result<Option<GraphicsMode>, String> {
  settle_this(On::looks_right).map_err(|error| error.to_string())?;
  Ok(graphics_mode())
}

/// What Settings shows, or None where the app has no such choice (Windows and macOS).
#[tauri::command]
pub fn graphics_mode() -> Option<GraphicsMode> {
  let (launch, path) = (LAUNCH.get()?, file()?);
  let saved = read(&path);
  Some(mode_of(saved, launch.active, launch.from_env, can_count(&path, saved)))
}

/// The player's choice, for the next launch.
#[tauri::command]
pub fn set_graphics_mode(on: bool) -> Result<Option<GraphicsMode>, String> {
  let (Some(_), Some(path)) = (LAUNCH.get(), file()) else { return Ok(None) };
  write(&path, if on { Saved::On(CHOSEN) } else { Saved::Off }).map_err(|error| error.to_string())?;
  Ok(graphics_mode())
}

#[cfg(test)]
mod tests {
  use super::*;

  const SEEN: On = On { chosen: true, seen: true, starts: 0, tables: 0 };
  const DEFAULT_SEEN: On = On { chosen: false, ..SEEN };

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

  fn mode(path: &Path, launch: Launch) -> GraphicsMode {
    mode_of(read(path), launch.active, None, true)
  }

  #[test]
  fn a_new_player_gets_it_and_is_asked() {
    in_folder("fresh", |path| {
      let launch = start(path);
      let mode = mode(path, launch);
      assert!(mode.active && mode.on && mode.ask && !mode.failed && !mode.unsaved);
      assert_eq!(read(path), Saved::On(On { starts: 1, ..DEFAULT }));
    });
  }

  #[test]
  fn starts_that_get_nowhere_go_back_to_the_safe_path_and_stay_there() {
    for (at, (on, tries)) in [(DEFAULT, 2), (CHOSEN, 2), (SEEN, 3), (DEFAULT_SEEN, 3)].into_iter().enumerate() {
      in_folder(&format!("nowhere-{at}"), |path| {
        write(path, Saved::On(on)).unwrap();
        for _ in 0..tries {
          assert!(start(path).active);
        }
        for _ in 0..2 {
          let launch = start(path);
          let mode = mode(path, launch);
          assert!(!mode.active && mode.failed && !mode.on && !mode.ask);
        }
      });
    }
  }

  #[test]
  fn tables_left_without_an_answer_go_back_to_the_safe_path_whatever_lies_between() {
    for (at, on) in [DEFAULT, CHOSEN].into_iter().enumerate() {
      in_folder(&format!("tables-{at}"), |path| {
        write(path, Saved::On(on)).unwrap();
        for _ in 0..TRIES {
          settle(start(path), path, On::got_around).unwrap();
          let launch = start(path);
          assert!(launch.active);
          settle(launch, path, On::got_around).unwrap();
          settle(launch, path, On::at_table).unwrap();
        }
        assert!(!start(path).active);
      });
    }
  }

  #[test]
  fn a_player_who_never_opens_a_table_keeps_it() {
    for (at, on) in [DEFAULT, CHOSEN].into_iter().enumerate() {
      in_folder(&format!("decks-{at}"), |path| {
        write(path, Saved::On(on)).unwrap();
        for _ in 0..8 {
          let launch = start(path);
          assert!(launch.active);
          settle(launch, path, On::got_around).unwrap();
          assert!(mode(path, launch).ask);
        }
      });
    }
  }

  #[test]
  fn a_picture_that_looks_right_is_not_asked_about_again() {
    in_folder("works", |path| {
      let launch = start(path);
      settle(launch, path, On::at_table).unwrap();
      settle(launch, path, On::looks_right).unwrap();
      for _ in 0..8 {
        let launch = start(path);
        assert!(launch.active && !mode(path, launch).ask);
        settle(launch, path, On::at_table).unwrap();
        assert_eq!(read(path), Saved::On(DEFAULT_SEEN));
      }
    });
  }

  #[test]
  fn a_choice_from_the_build_before_is_kept() {
    for text in ["new 1", "new 2", "new 3"] {
      assert_eq!(Saved::parse(text, "2.52.6"), Saved::On(CHOSEN));
    }
    assert_eq!(Saved::parse("on 0 2.52.6", "2.52.6"), Saved::On(SEEN));
  }

  #[test]
  fn another_webkit_is_asked_about_again_and_keeps_who_chose_it() {
    for (seen, unseen) in [(SEEN, CHOSEN), (DEFAULT_SEEN, DEFAULT)] {
      let text = Saved::On(On { starts: 1, ..seen }).text("2.52.6");
      assert_eq!(Saved::parse(&text, "2.52.6"), Saved::On(On { starts: 1, ..seen }));
      assert_eq!(Saved::parse(&text, "2.54.0"), Saved::On(unseen));
    }
  }

  #[test]
  fn the_default_leaves_nvidias_own_driver_out_and_a_players_choice_does_not() {
    for on in [DEFAULT, DEFAULT_SEEN] {
      assert_eq!(Saved::On(on).with_driver(true), Saved::Off);
      assert_eq!(Saved::On(on).with_driver(false), Saved::On(on));
    }
    assert_eq!(Saved::On(CHOSEN).with_driver(true), Saved::On(CHOSEN));
  }

  #[test]
  fn where_nothing_can_be_written_it_is_not_tried_and_settings_say_so() {
    in_folder("unwritable", |path| {
      // A file where the folder should be.
      std::fs::create_dir_all(path.parent().unwrap().parent().unwrap()).unwrap();
      std::fs::write(path.parent().unwrap(), "").unwrap();
      assert!(!can_count(path, Saved::On(DEFAULT)));
      assert!(write(path, Saved::On(DEFAULT)).is_err());
    });
    let mode = mode_of(Saved::On(DEFAULT), false, None, false);
    assert!(mode.unsaved && !mode.ask);
  }

  #[test]
  fn trying_whether_it_can_be_written_leaves_nothing_behind() {
    in_folder("probe", |path| {
      assert!(can_count(path, Saved::On(DEFAULT)));
      assert_eq!(std::fs::read_dir(path.parent().unwrap()).unwrap().count(), 0);
      write(path, Saved::On(SEEN)).unwrap();
      assert!(can_count(path, Saved::Off));
      assert_eq!(read(path), Saved::On(SEEN));
      assert_eq!(std::fs::read_dir(path.parent().unwrap()).unwrap().count(), 1);
    });
  }

  #[test]
  fn a_late_answer_does_not_undo_a_no() {
    in_folder("switch", |path| {
      let launch = start(path);
      write(path, Saved::Off).unwrap();
      for after in [On::got_around, On::at_table, On::looks_right] {
        settle(launch, path, after).unwrap();
        assert_eq!(read(path), Saved::Off);
      }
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
    let counted = On { starts: 1, tables: 2, ..DEFAULT };
    for saved in [Saved::Off, Saved::On(DEFAULT), Saved::On(CHOSEN), Saved::On(SEEN), Saved::On(counted), Saved::Failed] {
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
