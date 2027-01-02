//! Keeps the computer and its display awake while the game is the window in use.
//!
//! A turn can be long, and a controller is not input to every system, so the display slept in the middle of a game (the
//! owner, on Bazzite, 2026-12-22). Held while one of the game's windows has focus and let go when none has, so a game left
//! open behind other work doesn't stop the computer sleeping. It only stops *idle* sleep: the power button, a closed lid
//! and Sleep in a menu work as ever. Steam's Game Mode runs a sleep
//! timer of its own, which this may not reach. The phone apps do the same in their own shells (`MainActivity.java`,
//! `AppDelegate.swift`).
//!
//! Every hold belongs to a thread, a child process or a bus connection of this process, so the system drops it if the
//! game dies. One thread does the asking: Windows ties the state to the thread that set it, and a bus call can block.

use std::collections::HashSet;
use std::sync::mpsc::{channel, RecvTimeoutError, Sender};
use std::sync::Mutex;
use std::time::Duration;

/// How long after the start a window that has reported no focus change is asked for its focus instead.
const SETTLE: Duration = Duration::from_secs(5);
/// How often a hold is looked at again, to ask for what the system didn't give or has lost since (the desktop's service
/// may start after the game, or restart under it). On Windows it is also how soon a change of window is noticed at the
/// latest; the shortest display timeout there is a minute.
const CHECK_EVERY: Duration = Duration::from_secs(if cfg!(windows) { 15 } else { 60 });

/// The game's windows that have focus: the game's own and the chat pop-out's.
#[derive(Default)]
struct Focus {
  windows: HashSet<String>,
  /// Whether any window has reported a focus change yet.
  heard: bool,
}

impl Focus {
  /// The main window counts as focused until it says otherwise.
  fn at_start() -> Self {
    Focus { windows: HashSet::from(["main".to_owned()]), heard: false }
  }

  /// Records a window's focus; answers whether any window has it. Kept by window because moving between two of them
  /// may report the new one's focus before the old one's loss.
  fn set(&mut self, label: &str, focused: bool) -> bool {
    self.heard = true;
    if focused {
      self.windows.insert(label.to_owned());
    } else {
      self.windows.remove(label);
    }
    !self.windows.is_empty()
  }
}

struct Keeper {
  focus: Focus,
  wanted: Sender<bool>,
}

static KEEPER: Mutex<Option<Keeper>> = Mutex::new(None);

/// Steam's Game Mode shows one game at a time, may never report focus, and may report the loss of it to Steam's own
/// overlay without its return: the game is always in front there. Its session names itself the desktop; a gamescope window on a desktop doesn't.
pub(crate) fn in_game_mode() -> bool {
  std::env::var_os("XDG_CURRENT_DESKTOP").is_some_and(|desktop| desktop == "gamescope")
}

/// A window's focus changed, or it closed (`lib.rs`'s window events).
pub fn on_focus(label: &str, focused: bool) {
  if in_game_mode() {
    return;
  }
  if let Some(keeper) = KEEPER.lock().unwrap_or_else(|poisoned| poisoned.into_inner()).as_mut() {
    let want = keeper.focus.set(label, focused);
    let _ = keeper.wanted.send(want);
  }
}

/// Starts holding: the game opens in front. One that opened behind another window may report no focus change, so the
/// window is asked once it has settled; on Windows the thread asks at every look instead.
pub fn start(app: &tauri::AppHandle) {
  let (wanted, asked) = channel::<bool>();
  let window = app.clone();
  let spawned = std::thread::Builder::new().name("keep-awake".into()).spawn(move || {
    let mut want = true;
    let mut held: Option<system::Hold> = None;
    loop {
      if cfg!(windows) {
        want = in_front(&window).unwrap_or(want);
      }
      if want {
        held.get_or_insert_with(Default::default).ensure();
      } else {
        held = None;
      }
      let next = if cfg!(windows) || want {
        asked.recv_timeout(CHECK_EVERY)
      } else {
        asked.recv().map_err(|_| RecvTimeoutError::Disconnected)
      };
      match next {
        Ok(asked) => want = asked,
        Err(RecvTimeoutError::Timeout) => {}
        Err(RecvTimeoutError::Disconnected) => return,
      }
    }
  });
  if let Err(error) = spawned {
    eprintln!("keep awake: could not start: {error}");
    return;
  }
  *KEEPER.lock().unwrap_or_else(|poisoned| poisoned.into_inner()) = Some(Keeper { focus: Focus::at_start(), wanted });
  if !cfg!(windows) && !in_game_mode() {
    ask_window_once_settled(app.clone());
  }
}

fn ask_window_once_settled(app: tauri::AppHandle) {
  let _ = std::thread::Builder::new().name("keep-awake-settle".into()).spawn(move || {
    std::thread::sleep(SETTLE);
    if in_front(&app) != Some(false) {
      return;
    }
    // Decided and recorded under one lock: a focus change that landed while the window was asked wins.
    if let Some(keeper) = KEEPER.lock().unwrap_or_else(|poisoned| poisoned.into_inner()).as_mut() {
      if !keeper.focus.heard {
        let want = keeper.focus.set("main", false);
        let _ = keeper.wanted.send(want);
      }
    }
  });
}

/// Whether the game is the window in front; None when that can't be told.
#[cfg(not(windows))]
fn in_front(app: &tauri::AppHandle) -> Option<bool> {
  tauri::Manager::get_webview_window(app, "main")?.is_focused().ok()
}

/// Asked of Windows itself, any window of the game's. The focus events can't be relied on there: creating a webview
/// reports focus even behind another window, and the real focus after that is then dropped as a repeat.
#[cfg(windows)]
fn in_front(_app: &tauri::AppHandle) -> Option<bool> {
  use windows_sys::Win32::System::Threading::GetCurrentProcessId;
  use windows_sys::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, GetWindowThreadProcessId};
  // SAFETY: plain queries; the process id is written to a local, and a null window (a locked PC) answers no process.
  let owner = unsafe {
    let mut owner = 0;
    GetWindowThreadProcessId(GetForegroundWindow(), &mut owner);
    owner
  };
  Some(owner == unsafe { GetCurrentProcessId() })
}

#[cfg(target_os = "linux")]
mod system {
  use std::time::Duration;
  use zbus::blocking::{connection::Builder, Connection};
  use zbus::zvariant::OwnedFd;

  const WHO: &str = "Marvel Champions";
  const WHY: &str = "Playing a game";
  const SAVER: &str = "org.freedesktop.ScreenSaver";
  /// A stuck service must not hold up the other one, nor the next change of focus: zbus waits forever by default.
  const ANSWER_WITHIN: Duration = Duration::from_secs(3);

  /// Both are asked for, and either may be missing: logind's keeps the computer from idling to sleep, the desktop's
  /// service keeps the display on and unlocked (KDE, GNOME). Each lasts as long as its descriptor or connection.
  #[derive(Default)]
  pub struct Hold {
    idle: Option<OwnedFd>,
    /// The connection, and the bus name of the service that granted it: a service that restarted has forgotten.
    display: Option<(Connection, String)>,
    warned: bool,
  }

  impl Hold {
    /// Asks for what is missing.
    pub fn ensure(&mut self) {
      if self.display.as_ref().is_some_and(|(bus, service)| owner(bus).ok().as_ref() != Some(service)) {
        self.display = None;
      }
      let quiet = std::mem::replace(&mut self.warned, true);
      let warn = |what: &str, error: zbus::Error| {
        if !quiet {
          eprintln!("keep awake: no {what} hold: {error}");
        }
      };
      if self.idle.is_none() {
        self.idle = idle().map_err(|error| warn("idle", error)).ok();
      }
      if self.display.is_none() {
        self.display = display().map_err(|error| warn("display", error)).ok();
      }
    }
  }

  fn owner(bus: &Connection) -> zbus::Result<String> {
    let dbus = "org.freedesktop.DBus";
    bus.call_method(Some(dbus), "/org/freedesktop/DBus", Some(dbus), "GetNameOwner", &(SAVER,))?.body().deserialize()
  }

  fn idle() -> zbus::Result<OwnedFd> {
    let bus = Builder::system()?.method_timeout(ANSWER_WITHIN).build()?;
    let reply = bus.call_method(
      Some("org.freedesktop.login1"),
      "/org/freedesktop/login1",
      Some("org.freedesktop.login1.Manager"),
      "Inhibit",
      &("idle", WHO, WHY, "block"),
    )?;
    reply.body().deserialize()
  }

  fn display() -> zbus::Result<(Connection, String)> {
    let bus = Builder::session()?.method_timeout(ANSWER_WITHIN).build()?;
    bus.call_method(Some(SAVER), "/org/freedesktop/ScreenSaver", Some(SAVER), "Inhibit", &(WHO, WHY))?;
    let service = owner(&bus)?;
    Ok((bus, service))
  }
}

#[cfg(windows)]
mod system {
  use windows::Win32::System::Power::{
    SetThreadExecutionState, ES_CONTINUOUS, ES_DISPLAY_REQUIRED, ES_SYSTEM_REQUIRED,
  };

  /// `powercfg /requests` lists it.
  #[derive(Default)]
  pub struct Hold;

  impl Hold {
    /// Windows keeps the state until this thread changes it; saying it again is harmless.
    pub fn ensure(&mut self) {
      // SAFETY: takes flags and touches only this thread's own power state.
      unsafe { SetThreadExecutionState(ES_CONTINUOUS | ES_DISPLAY_REQUIRED | ES_SYSTEM_REQUIRED) };
    }
  }

  impl Drop for Hold {
    fn drop(&mut self) {
      // SAFETY: as above.
      unsafe { SetThreadExecutionState(ES_CONTINUOUS) };
    }
  }
}

#[cfg(target_os = "macos")]
mod system {
  use std::process::{Child, Command};

  /// macOS's own tool: `-d` the display, `-i` the computer, `-w` until this process ends.
  #[derive(Default)]
  pub struct Hold(Option<Child>);

  impl Hold {
    pub fn ensure(&mut self) {
      if self.0.as_mut().is_some_and(|child| matches!(child.try_wait(), Ok(None))) {
        return;
      }
      let game = std::process::id().to_string();
      self.0 = Command::new("/usr/bin/caffeinate").args(["-d", "-i", "-w", &game]).spawn().ok();
    }
  }

  impl Drop for Hold {
    fn drop(&mut self) {
      if let Some(mut child) = self.0.take() {
        let _ = child.kill();
        let _ = child.wait();
      }
    }
  }
}

#[cfg(not(any(target_os = "linux", windows, target_os = "macos")))]
mod system {
  #[derive(Default)]
  pub struct Hold;

  impl Hold {
    pub fn ensure(&mut self) {}
  }
}

#[cfg(test)]
mod tests {
  use super::Focus;

  #[test]
  fn held_while_the_game_window_has_focus() {
    let mut focus = Focus::at_start();
    assert!(!focus.heard);
    assert!(!focus.set("main", false));
    assert!(focus.heard);
    assert!(focus.set("main", true));
  }

  #[test]
  fn moving_to_the_chat_pop_out_keeps_it_in_either_order() {
    let mut focus = Focus::at_start();
    assert!(focus.set("chat-popout-1", true));
    assert!(focus.set("main", false));
    // Closing the pop-out counts as losing it.
    assert!(!focus.set("chat-popout-1", false));
  }

  #[test]
  fn a_loss_reported_twice_is_one_loss() {
    let mut focus = Focus::at_start();
    assert!(!focus.set("main", false));
    assert!(!focus.set("main", false));
  }

  /// What `powercfg /requests` would show, asked of Windows itself: the state this thread last set.
  #[cfg(windows)]
  #[test]
  fn windows_holds_the_display_and_lets_it_go() {
    use windows::Win32::System::Power::{
      SetThreadExecutionState, ES_CONTINUOUS, ES_DISPLAY_REQUIRED, ES_SYSTEM_REQUIRED,
    };
    let mut hold = super::system::Hold;
    hold.ensure();
    let set = ES_CONTINUOUS | ES_DISPLAY_REQUIRED | ES_SYSTEM_REQUIRED;
    assert_eq!(unsafe { SetThreadExecutionState(set) }, set);
    drop(hold);
    assert_eq!(unsafe { SetThreadExecutionState(ES_CONTINUOUS) }, ES_CONTINUOUS);
  }
}
