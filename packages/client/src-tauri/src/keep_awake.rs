//! Keeps the computer and its display awake while the game is the window in use.
//!
//! A turn can be long, and a controller is not input to every system, so the display slept in the middle of a game (the
//! owner, on Bazzite, 2026-12-22). Held while one of the game's windows has focus and let go when none has, so a game left
//! open behind other work doesn't stop the computer sleeping. It only stops *idle* sleep: the power button, a closed lid
//! and Sleep in a menu work as ever. The phone apps do the same in their own shells (`MainActivity.java`,
//! `AppDelegate.swift`).
//!
//! Every hold belongs to a thread, a child process or a bus connection of this process, so the system drops it if the
//! game dies. One thread does the asking: Windows ties the state to the thread that set it, and a bus call can block.

use std::collections::HashSet;
use std::sync::mpsc::{channel, Sender};
use std::sync::Mutex;

/// The game's windows that have focus: the game's own and the chat pop-out's.
#[derive(Default)]
struct Focus(HashSet<String>);

impl Focus {
  /// Records a window's focus; answers whether any window has it. Kept by window because moving between two of them
  /// may report the new one's focus before the old one's loss.
  fn set(&mut self, label: &str, focused: bool) -> bool {
    if focused {
      self.0.insert(label.to_owned());
    } else {
      self.0.remove(label);
    }
    !self.0.is_empty()
  }
}

struct Keeper {
  focus: Focus,
  wanted: Sender<bool>,
}

static KEEPER: Mutex<Option<Keeper>> = Mutex::new(None);

/// A window's focus changed, or it closed (`lib.rs`'s window events).
pub fn on_focus(label: &str, focused: bool) {
  if let Some(keeper) = KEEPER.lock().unwrap_or_else(|poisoned| poisoned.into_inner()).as_mut() {
    let want = keeper.focus.set(label, focused);
    let _ = keeper.wanted.send(want);
  }
}

/// Starts holding. The main window counts as focused until it says otherwise: it opens in front, and Steam's Game Mode
/// may never report focus at all.
pub fn start() {
  let (wanted, asked) = channel::<bool>();
  let spawned = std::thread::Builder::new().name("keep-awake".into()).spawn(move || {
    let mut held: Option<system::Hold> = None;
    while let Ok(want) = asked.recv() {
      match (want, held.is_some()) {
        (true, false) => held = Some(system::Hold::new()),
        (false, true) => held = None,
        _ => {}
      }
    }
  });
  if let Err(error) = spawned {
    eprintln!("keep awake: could not start: {error}");
    return;
  }
  *KEEPER.lock().unwrap_or_else(|poisoned| poisoned.into_inner()) = Some(Keeper { focus: Focus::default(), wanted });
  on_focus("main", true);
}

#[cfg(target_os = "linux")]
mod system {
  use zbus::blocking::Connection;
  use zbus::zvariant::OwnedFd;

  const WHO: &str = "Marvel Champions";
  const WHY: &str = "Playing a game";

  /// Both are asked for, and either may be missing: the desktop's service keeps the display on and unlocked (KDE,
  /// GNOME), logind's keeps the computer from idling to sleep. Each lasts as long as its connection or descriptor.
  pub struct Hold {
    _display: Option<Connection>,
    _idle: Option<OwnedFd>,
  }

  impl Hold {
    pub fn new() -> Self {
      let warn = |what: &str, error: zbus::Error| eprintln!("keep awake: no {what} hold: {error}");
      Hold {
        _display: display().map_err(|error| warn("display", error)).ok(),
        _idle: idle().map_err(|error| warn("idle", error)).ok(),
      }
    }
  }

  fn display() -> zbus::Result<Connection> {
    let bus = Connection::session()?;
    let name = "org.freedesktop.ScreenSaver";
    bus.call_method(Some(name), "/org/freedesktop/ScreenSaver", Some(name), "Inhibit", &(WHO, WHY))?;
    Ok(bus)
  }

  fn idle() -> zbus::Result<OwnedFd> {
    let reply = Connection::system()?.call_method(
      Some("org.freedesktop.login1"),
      "/org/freedesktop/login1",
      Some("org.freedesktop.login1.Manager"),
      "Inhibit",
      &("idle", WHO, WHY, "block"),
    )?;
    reply.body().deserialize()
  }
}

#[cfg(windows)]
mod system {
  use windows::Win32::System::Power::{
    SetThreadExecutionState, ES_CONTINUOUS, ES_DISPLAY_REQUIRED, ES_SYSTEM_REQUIRED,
  };

  /// `powercfg /requests` lists it.
  pub struct Hold;

  impl Hold {
    pub fn new() -> Self {
      // SAFETY: takes flags and touches only this thread's own power state.
      if unsafe { SetThreadExecutionState(ES_CONTINUOUS | ES_DISPLAY_REQUIRED | ES_SYSTEM_REQUIRED) }.0 == 0 {
        eprintln!("keep awake: Windows refused");
      }
      Hold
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
  pub struct Hold(Option<Child>);

  impl Hold {
    pub fn new() -> Self {
      let game = std::process::id().to_string();
      let child = Command::new("/usr/bin/caffeinate").args(["-d", "-i", "-w", &game]).spawn();
      Hold(child.map_err(|error| eprintln!("keep awake: no caffeinate: {error}")).ok())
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
  pub struct Hold;

  impl Hold {
    pub fn new() -> Self {
      Hold
    }
  }
}

#[cfg(test)]
mod tests {
  use super::Focus;

  #[test]
  fn held_while_the_game_window_has_focus() {
    let mut focus = Focus::default();
    assert!(focus.set("main", true));
    assert!(!focus.set("main", false));
    assert!(focus.set("main", true));
  }

  #[test]
  fn moving_to_the_chat_pop_out_keeps_it_in_either_order() {
    let mut focus = Focus::default();
    focus.set("main", true);
    assert!(focus.set("chat-popout-1", true));
    assert!(focus.set("main", false));
    // Closing the pop-out counts as losing it.
    assert!(!focus.set("chat-popout-1", false));
  }

  #[test]
  fn a_loss_reported_twice_is_one_loss() {
    let mut focus = Focus::default();
    focus.set("main", true);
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
    let hold = super::system::Hold::new();
    let set = ES_CONTINUOUS | ES_DISPLAY_REQUIRED | ES_SYSTEM_REQUIRED;
    assert_eq!(unsafe { SetThreadExecutionState(set) }, set);
    drop(hold);
    assert_eq!(unsafe { SetThreadExecutionState(ES_CONTINUOUS) }, ES_CONTINUOUS);
  }
}
