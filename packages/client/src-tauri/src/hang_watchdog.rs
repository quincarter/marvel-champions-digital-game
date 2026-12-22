//! Recovers the Linux app's page when WebKitGTK's web process hangs for good.
//!
//! On Bazzite (KDE, an RX 9070 XT, the AppImage) the page sometimes froze after the display slept or the TV went off
//! and on again: nothing redrew and no input landed, while the window, the native audio and the window manager kept
//! working, and Alt+F4 logged "WebProcess didn't exit as expected" (the owner, 2026-10-25). The web process was stuck,
//! under Wayland and X11 and with compositing off. Nothing in the page can fix that, so the shell watches for it.
//!
//! The page sends `hang_watchdog_beat` about once a second from a main-thread timer (`src/platform/hang-watchdog.ts`),
//! saying whether it is hidden. A background thread here checks once a second. It calls the page hung only when that
//! is clear and the window is in use: the window is focused, visible and not minimized, and the page has been silent for
//! `STALL_VISIBLE` of focused time (`STALL_HIDDEN` when its last beat said it was hidden, since WebKit may slow a hidden
//! page's timers). Focused time adds up across switches of window, because a player facing a frozen game switches away
//! and back, and each switch once started the wait over (the owner, 2026-12-22). A page not heard from since focus came
//! back after `AWAY_LONG` gets only `STALL_BACK` from then: a healthy one beats within moments of that. A page still
//! starting can keep its thread busy for long, says so in its beats, and gets `STALL_STARTING`; before the page's first
//! beat it never acts at all, so a slow first load is not mistaken for a hang. Then it kills the web process and loads the page
//! again, at most once per `MIN_RECOVERY_GAP`, and waits for the new page's first beat before judging again. A page it
//! loaded itself that never finishes starting (it can hang too while the display is still off) is loaded again after
//! `STALL_STARTING`, twice as long each time up to `STALL_STARTING_MAX`, and from the start once focus comes back. Every
//! move in the game is already in IndexedDB (`engine/game-storage.ts`), so the reloaded page opens on Title with the game
//! under "Continue".
//!
//! Linux only: elsewhere the command answers false and the page stops beating. `MC_DISABLE_HANG_WATCHDOG=1` turns it
//! off on Linux too (the command then answers false as well).
// The decision logic is compiled (and tested) everywhere but only driven on Linux.
#![cfg_attr(not(target_os = "linux"), allow(dead_code))]

use std::sync::Mutex;
use std::time::{Duration, Instant};

/// Focused time without a beat from a page that last said it was visible.
pub const STALL_VISIBLE: Duration = Duration::from_secs(10);
/// The same from a page that last said it was hidden.
pub const STALL_HIDDEN: Duration = Duration::from_secs(30);
/// Time since focus came back after `AWAY_LONG`, without a beat since then, from a page that last said it was visible,
/// or hidden.
pub const STALL_BACK: Duration = Duration::from_secs(6);
pub const STALL_BACK_HIDDEN: Duration = Duration::from_secs(10);
/// Away for less than this, a page silent on the return may only be busy, as it was before.
pub const AWAY_LONG: Duration = Duration::from_secs(15);
/// How long this turn of focus must have lasted, whatever came before it: a healthy page's beat lands by then.
pub const FOCUS_GRACE: Duration = Duration::from_secs(3);
/// Focused time without a beat from a page that is still starting, or that a recovery loaded and hasn't beaten yet;
/// doubled for each reload in a row that never finished starting.
pub const STALL_STARTING: Duration = Duration::from_secs(60);
pub const STALL_STARTING_MAX: Duration = Duration::from_secs(600);
/// How long after a recovery a beat can still be the old page's, while the new page's load hasn't started.
const OLD_PAGE_GOING: Duration = Duration::from_secs(5);
/// The shortest time between two recoveries.
pub const MIN_RECOVERY_GAP: Duration = Duration::from_secs(30);
/// How often the background thread looks.
const CHECK_EVERY: Duration = Duration::from_secs(1);
/// The environment variable that turns the watchdog off.
const DISABLE_ENV: &str = "MC_DISABLE_HANG_WATCHDOG";

// ---------------------------------------------------------------------------------------------------------------
// Pure parts (compiled everywhere so they are tested on every platform)

/// What a page's beat says it is doing.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Page {
  Starting,
  Visible,
  Hidden,
}

/// What the watchdog knows, fed by beats, focus changes and recoveries; `now` is always passed in.
#[derive(Clone, Debug)]
pub struct Watch {
  /// The last beat and what it said; None until the (re)loaded page's first beat.
  last_beat: Option<(Instant, Page)>,
  /// The window's focus from its last focus event; None before the first one.
  focused: Option<bool>,
  /// When focus last changed, or when watching started.
  focus_since: Instant,
  /// How long the window was without focus before it last came back.
  away_for: Duration,
  /// Focused time the page was silent for, in the turns of focus that ended since it was last heard from (or loaded).
  silent_before: Duration,
  last_recovery: Option<Instant>,
  /// Recoveries since a page last finished starting, or since focus last came back to one that hadn't.
  reloads: u32,
  /// A recovery's page load hasn't started yet: a beat now is the old page's.
  old_page_going: bool,
}

impl Watch {
  pub fn new(now: Instant) -> Self {
    Watch {
      last_beat: None,
      focused: None,
      focus_since: now,
      away_for: Duration::ZERO,
      silent_before: Duration::ZERO,
      last_recovery: None,
      reloads: 0,
      old_page_going: false,
    }
  }

  pub fn beat(&mut self, now: Instant, page: Page) {
    let since_recovery = self.last_recovery.map(|r| now.saturating_duration_since(r));
    if self.old_page_going && since_recovery.is_some_and(|since| since < OLD_PAGE_GOING) {
      return;
    }
    self.last_beat = Some((now, page));
    self.silent_before = Duration::ZERO;
    if page != Page::Starting {
      self.reloads = 0;
    }
  }

  pub fn focus(&mut self, now: Instant, focused: bool) {
    if self.focused != Some(focused) {
      // Nobody had reported focus, and now it comes: the window didn't have it until here.
      let first_gain = self.focused.is_none() && focused;
      self.silent_before = if first_gain { Duration::ZERO } else { self.focused_silence(now) };
      if focused {
        self.reloads = self.reloads.min(1);
        self.away_for = now.saturating_duration_since(self.focus_since);
      }
      self.focused = Some(focused);
      self.focus_since = now;
    }
  }

  /// The window's focus as far as events tell, or None when no event has come yet (ask the window).
  pub fn known_focus(&self) -> Option<bool> {
    self.focused
  }

  /// How long the page has been silent while the window had focus. Focus nobody has reported counts as held.
  fn focused_silence(&self, now: Instant) -> Duration {
    if self.focused == Some(false) {
      return self.silent_before;
    }
    let heard = self.last_beat.map(|(at, _)| at).or(self.last_recovery);
    let from = heard.map_or(self.focus_since, |at| at.max(self.focus_since));
    self.silent_before + now.saturating_duration_since(from)
  }

  /// A recovery started: forget the old page's beats and wait for the new page's first one.
  pub fn recovered(&mut self, now: Instant) {
    self.last_recovery = Some(now);
    self.reloads += 1;
    self.page_load_started();
    self.old_page_going = true;
  }

  /// A page load started (the page's own reload, a save import's, or a recovery's): the old page's beats no longer
  /// say anything, and a slow cold load must not be taken for a hang, so wait for the new page's first beat.
  pub fn page_load_started(&mut self) {
    self.last_beat = None;
    self.silent_before = Duration::ZERO;
    self.old_page_going = false;
  }

  /// `stalled`, and when it is, the recovery recorded in the same step, so a beat that lands in between can't be
  /// overruled by a stale verdict.
  pub fn begin_recovery(&mut self, now: Instant) -> Option<Duration> {
    let stall = self.stalled(now)?;
    self.recovered(now);
    Some(stall)
  }

  /// How long the page has been silent with the window focused, when that is long enough to call it hung and nothing
  /// that this state knows of rules it out. The caller still checks the window is focused (when no focus event has
  /// come), visible and not minimized before acting.
  pub fn stalled(&self, now: Instant) -> Option<Duration> {
    if self.focused == Some(false) || now.saturating_duration_since(self.focus_since) < FOCUS_GRACE {
      return None;
    }
    if self.last_recovery.is_some_and(|r| now.saturating_duration_since(r) < MIN_RECOVERY_GAP) {
      return None;
    }
    let silence = self.focused_silence(now);
    let (limit, back) = match self.last_beat {
      Some((_, Page::Visible)) => (STALL_VISIBLE, STALL_BACK),
      Some((_, Page::Hidden)) => (STALL_HIDDEN, STALL_BACK_HIDDEN),
      // The first load, and one the page asked for, may take as long as they need to beat at all.
      None if self.reloads == 0 => return None,
      Some((_, Page::Starting)) | None => {
        let doubled = 1 << self.reloads.saturating_sub(1).min(8);
        let limit = STALL_STARTING.saturating_mul(doubled).min(STALL_STARTING_MAX);
        (limit, limit)
      }
    };
    let silent_since_back = self.away_for >= AWAY_LONG
      && self.last_beat.is_some_and(|(at, _)| at < self.focus_since)
      && now.saturating_duration_since(self.focus_since) >= back;
    (silence >= limit || silent_since_back).then_some(silence)
  }
}

/// True unless the variable is set to something other than "" or "0".
fn enabled_by_env(value: Option<&std::ffi::OsStr>) -> bool {
  match value {
    None => true,
    Some(v) => v.is_empty() || v == "0",
  }
}

// ---------------------------------------------------------------------------------------------------------------
// The live watchdog

/// None when the watchdog is off (not Linux, turned off, or not started yet).
static WATCH: Mutex<Option<Watch>> = Mutex::new(None);

fn with_watch<R>(f: impl FnOnce(&mut Watch) -> R) -> Option<R> {
  let mut guard = WATCH.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
  guard.as_mut().map(f)
}

/// The page's heartbeat. Answers whether the watchdog is on, so the page stops beating when it is not.
#[tauri::command]
pub fn hang_watchdog_beat(hidden: bool, starting: bool) -> bool {
  let page = match (starting, hidden) {
    (true, _) => Page::Starting,
    (false, true) => Page::Hidden,
    (false, false) => Page::Visible,
  };
  with_watch(|watch| watch.beat(Instant::now(), page)).is_some()
}

/// The main window's focus changed (`lib.rs`'s window events).
pub fn on_focus(focused: bool) {
  with_watch(|watch| watch.focus(Instant::now(), focused));
}

/// A page load started in a webview (`lib.rs`'s `on_page_load`).
pub fn on_page_load_started() {
  with_watch(Watch::page_load_started);
}

/// Starts the watchdog on Linux unless `MC_DISABLE_HANG_WATCHDOG` is set; does nothing elsewhere, nor in a debug build
/// (`tauri dev`, where a devtools breakpoint stops the page's timers on purpose).
#[allow(unused_variables)]
pub fn start(app: &tauri::AppHandle) {
  #[cfg(target_os = "linux")]
  linux::start(app);
}

#[cfg(target_os = "linux")]
mod linux {
  use super::*;
  use tauri::Manager;
  use webkit2gtk::WebViewExt;

  pub fn start(app: &tauri::AppHandle) {
    if cfg!(debug_assertions) {
      eprintln!("hang watchdog: off (debug build)");
      return;
    }
    if !enabled_by_env(std::env::var_os(DISABLE_ENV).as_deref()) {
      eprintln!("hang watchdog: off ({DISABLE_ENV} is set)");
      return;
    }
    *WATCH.lock().unwrap_or_else(|poisoned| poisoned.into_inner()) = Some(Watch::new(Instant::now()));
    let app = app.clone();
    let spawned = std::thread::Builder::new().name("hang-watchdog".into()).spawn(move || loop {
      std::thread::sleep(CHECK_EVERY);
      let Some((Some(_), known_focus)) = with_watch(|watch| (watch.stalled(Instant::now()), watch.known_focus()))
      else {
        continue;
      };
      // Only now ask the window anything: each question is a round trip to the main thread.
      let Some(window) = app.get_webview_window("main").or_else(|| app.webview_windows().into_values().next())
      else {
        continue;
      };
      let focused = known_focus.unwrap_or_else(|| window.is_focused().unwrap_or(false));
      let shown = window.is_visible().unwrap_or(false) && !window.is_minimized().unwrap_or(true);
      if !focused || !shown {
        continue;
      }
      // Those questions block on the GTK main thread, which is also where beats arrive: after a long main-thread stall
      // (the compositor around display sleep) a fresh beat may have landed meanwhile, so decide again.
      let Some(Some(stall)) = with_watch(|watch| watch.begin_recovery(Instant::now())) else {
        continue;
      };
      eprintln!("hang watchdog: no heartbeat from the page for {}s in use; restarting the web process", stall.as_secs());
      let result = window.with_webview(|webview| {
        let view = webview.inner();
        let uri = view.uri().filter(|uri| !uri.is_empty());
        view.terminate_web_process();
        // A new load starts a new web process; the old one is gone (web-process-terminated, "by API").
        match uri {
          Some(uri) => view.load_uri(&uri),
          None => view.reload(),
        }
      });
      if let Err(error) = result {
        eprintln!("hang watchdog: could not reach the webview: {error}");
      }
    });
    if let Err(error) = spawned {
      eprintln!("hang watchdog: could not start: {error}");
      *WATCH.lock().unwrap_or_else(|poisoned| poisoned.into_inner()) = None;
    }
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  fn secs(n: u64) -> Duration {
    Duration::from_secs(n)
  }

  /// A watch started at `t0`, focused at `t0`, beating (visible) at `t0 + 1s`.
  fn steady(t0: Instant) -> Watch {
    let mut watch = Watch::new(t0);
    watch.focus(t0, true);
    watch.beat(t0 + secs(1), Page::Visible);
    watch
  }

  #[test]
  fn a_page_that_keeps_beating_is_not_hung() {
    let t0 = Instant::now();
    let mut watch = steady(t0);
    for n in 2..120 {
      watch.beat(t0 + secs(n), Page::Visible);
      assert_eq!(watch.stalled(t0 + secs(n) + Duration::from_millis(900)), None);
    }
  }

  #[test]
  fn a_visible_page_silent_past_the_limit_is_hung() {
    let t0 = Instant::now();
    let watch = steady(t0);
    assert_eq!(watch.stalled(t0 + secs(1) + STALL_VISIBLE - Duration::from_millis(1)), None);
    assert_eq!(watch.stalled(t0 + secs(1) + STALL_VISIBLE), Some(STALL_VISIBLE));
  }

  #[test]
  fn a_hidden_page_gets_the_longer_limit() {
    let t0 = Instant::now();
    let mut watch = steady(t0);
    watch.beat(t0 + secs(20), Page::Hidden);
    assert_eq!(watch.stalled(t0 + secs(20) + STALL_VISIBLE), None);
    assert_eq!(watch.stalled(t0 + secs(20) + STALL_HIDDEN), Some(STALL_HIDDEN));
  }

  #[test]
  fn nothing_counts_before_the_first_beat() {
    let t0 = Instant::now();
    let mut watch = Watch::new(t0);
    watch.focus(t0, true);
    assert_eq!(watch.stalled(t0 + secs(600)), None);
  }

  #[test]
  fn an_unfocused_window_is_never_hung() {
    let t0 = Instant::now();
    let mut watch = steady(t0);
    watch.focus(t0 + secs(2), false);
    assert_eq!(watch.stalled(t0 + secs(600)), None);
  }

  #[test]
  fn focus_coming_back_gives_the_page_a_grace_period() {
    let t0 = Instant::now();
    let mut watch = steady(t0);
    watch.focus(t0 + secs(2), false);
    // Away for ten minutes, the page's timers slowed or paused. A second of silence came before that.
    let back = t0 + secs(600);
    watch.focus(back, true);
    assert_eq!(watch.stalled(back + STALL_BACK - Duration::from_millis(1)), None);
    // A healthy page beats as soon as it is back...
    let mut healthy = watch.clone();
    healthy.beat(back + secs(1), Page::Visible);
    assert_eq!(healthy.stalled(back + STALL_BACK), None);
    // ...a hung one does not.
    assert_eq!(watch.stalled(back + STALL_BACK), Some(secs(1) + STALL_BACK));
    // One that last said it was hidden may take longer to notice it is back.
    let mut was_hidden = watch.clone();
    was_hidden.focus(back + secs(1), false);
    was_hidden.beat(back + secs(2), Page::Hidden);
    was_hidden.focus(back + secs(100), true);
    assert_eq!(was_hidden.stalled(back + secs(100) + STALL_BACK), None);
    assert!(was_hidden.stalled(back + secs(100) + STALL_BACK_HIDDEN).is_some());
  }

  #[test]
  fn switching_windows_does_not_start_the_wait_over() {
    let t0 = Instant::now();
    let mut watch = steady(t0);
    // The page froze at 1 s. The player looks for 4 s, away for 3 s, looks for 4 s, away for 3 s, and comes back.
    watch.focus(t0 + secs(5), false);
    watch.focus(t0 + secs(8), true);
    // A page that is only busy keeps its full limit through a switch.
    assert_eq!(watch.stalled(t0 + secs(8) + FOCUS_GRACE), None);
    watch.focus(t0 + secs(12), false);
    watch.focus(t0 + secs(15), true);
    assert_eq!(watch.stalled(t0 + secs(15) + FOCUS_GRACE - Duration::from_millis(1)), None);
    assert_eq!(watch.stalled(t0 + secs(15) + FOCUS_GRACE), Some(secs(8) + FOCUS_GRACE));
    // Time away never counts.
    watch.focus(t0 + secs(17), false);
    assert_eq!(watch.stalled(t0 + secs(900)), None);
  }

  #[test]
  fn a_healthy_page_switched_away_from_often_is_never_hung() {
    let t0 = Instant::now();
    let mut watch = steady(t0);
    for n in 0..100 {
      let at = t0 + secs(2 + 10 * n);
      watch.focus(at, false);
      watch.focus(at + secs(5), true);
      watch.beat(at + secs(6), Page::Visible);
      assert_eq!(watch.stalled(at + secs(10)), None);
    }
  }

  #[test]
  fn a_repeated_focus_event_does_not_restart_the_grace() {
    let t0 = Instant::now();
    let mut watch = steady(t0);
    watch.focus(t0 + secs(5), true);
    assert!(watch.stalled(t0 + secs(1) + STALL_VISIBLE).is_some());
  }

  #[test]
  fn the_grace_also_covers_the_start_when_no_focus_event_came() {
    let t0 = Instant::now();
    let mut watch = Watch::new(t0);
    watch.beat(t0, Page::Visible);
    // Focus unknown: the state allows it once the start grace is over, and the caller asks the window.
    assert_eq!(watch.stalled(t0 + STALL_VISIBLE - Duration::from_millis(1)), None);
    assert!(watch.stalled(t0 + STALL_VISIBLE).is_some());
    assert_eq!(watch.known_focus(), None);
  }

  #[test]
  fn after_a_recovery_it_waits_for_the_new_page_and_the_gap() {
    let t0 = Instant::now();
    let mut watch = steady(t0);
    let recovered_at = t0 + secs(12);
    assert!(watch.stalled(recovered_at).is_some());
    watch.recovered(recovered_at);
    watch.page_load_started();
    // No beat from the new page yet: it gets longer than a page that was running.
    assert_eq!(watch.stalled(recovered_at + STALL_STARTING - Duration::from_millis(1)), None);
    // The new page beats once and hangs straight away: still not before the gap is up.
    watch.beat(recovered_at + secs(2), Page::Visible);
    assert_eq!(watch.stalled(recovered_at + MIN_RECOVERY_GAP - Duration::from_millis(1)), None);
    assert!(watch.stalled(recovered_at + MIN_RECOVERY_GAP).is_some());
  }

  #[test]
  fn a_recovered_page_that_never_beats_is_loaded_again_ever_more_slowly() {
    let t0 = Instant::now();
    let mut watch = steady(t0);
    let mut at = t0 + secs(1) + STALL_VISIBLE;
    assert!(watch.begin_recovery(at).is_some());
    // Tauri reports the load the recovery started.
    watch.page_load_started();
    for wait in [60, 120, 240, 480, 600, 600] {
      assert_eq!(watch.stalled(at + secs(wait) - Duration::from_millis(1)), None);
      at += secs(wait);
      assert_eq!(watch.begin_recovery(at), Some(secs(wait)));
      watch.page_load_started();
    }
    // The player is back: the wait is the first one again.
    watch.focus(at + secs(1), false);
    watch.focus(at + secs(100), true);
    assert_eq!(watch.stalled(at + secs(100) + STALL_STARTING - secs(2)), None);
    assert!(watch.stalled(at + secs(100) + STALL_STARTING).is_some());
  }

  #[test]
  fn a_starting_page_gets_the_long_limit_and_keeps_the_reloads_count() {
    let t0 = Instant::now();
    let mut watch = Watch::new(t0);
    watch.focus(t0, true);
    watch.beat(t0 + secs(1), Page::Starting);
    // A quick switch away and back, or a long one, doesn't shorten it.
    watch.focus(t0 + secs(5), false);
    watch.focus(t0 + secs(25), true);
    assert_eq!(watch.stalled(t0 + secs(25) + STALL_HIDDEN), None);
    let mut at = t0 + secs(25) + STALL_STARTING - secs(4);
    assert!(watch.begin_recovery(at).is_some());
    // Each reloaded page beats once as it starts, then hangs.
    for wait in [60, 120, 240] {
      watch.page_load_started();
      watch.beat(at + secs(1), Page::Starting);
      assert_eq!(watch.stalled(at + secs(wait)), None);
      at += secs(wait + 1);
      assert_eq!(watch.begin_recovery(at), Some(secs(wait)));
    }
  }

  #[test]
  fn a_quick_switch_leaves_a_busy_page_its_limit() {
    let t0 = Instant::now();
    let mut watch = steady(t0);
    watch.focus(t0 + secs(2), false);
    watch.focus(t0 + secs(3), true);
    // One second of silence before the switch.
    assert_eq!(watch.stalled(t0 + secs(3) + STALL_VISIBLE - secs(1) - Duration::from_millis(1)), None);
    assert!(watch.stalled(t0 + secs(3) + STALL_VISIBLE - secs(1)).is_some());
  }

  #[test]
  fn the_old_pages_last_beat_is_not_the_new_pages_first() {
    let t0 = Instant::now();
    let mut watch = steady(t0);
    let at = t0 + secs(1) + STALL_VISIBLE;
    assert!(watch.begin_recovery(at).is_some());
    watch.beat(at + Duration::from_millis(50), Page::Visible);
    watch.page_load_started();
    // The new page hangs before its first beat: still noticed.
    assert!(watch.stalled(at + STALL_STARTING).is_some());
    // A recovery that never got to load anything doesn't make a page that carries on look silent.
    let mut kept = steady(t0);
    assert!(kept.begin_recovery(at).is_some());
    kept.beat(at + OLD_PAGE_GOING, Page::Visible);
    assert_eq!(kept.stalled(at + OLD_PAGE_GOING + secs(1)), None);
    assert!(kept.last_beat.is_some());
  }

  #[test]
  fn time_before_the_first_focus_does_not_count() {
    let t0 = Instant::now();
    let mut watch = Watch::new(t0);
    watch.beat(t0 + secs(1), Page::Visible);
    // Opened behind another window, and reached half a minute later.
    watch.focus(t0 + secs(30), true);
    assert_eq!(watch.stalled(t0 + secs(30) + FOCUS_GRACE), None);
    assert!(watch.stalled(t0 + secs(30) + STALL_BACK).is_some());
  }

  #[test]
  fn a_page_load_waits_for_the_new_pages_first_beat() {
    let t0 = Instant::now();
    let mut watch = steady(t0);
    // The page reloads itself (a save import, the startup watchdog's Reload) and takes a while to boot.
    watch.page_load_started();
    assert_eq!(watch.stalled(t0 + secs(300)), None);
    watch.beat(t0 + secs(40), Page::Visible);
    assert_eq!(watch.stalled(t0 + secs(41)), None);
    assert!(watch.stalled(t0 + secs(40) + STALL_VISIBLE).is_some());
  }

  #[test]
  fn begin_recovery_decides_again_and_records_the_recovery() {
    let t0 = Instant::now();
    let mut watch = steady(t0);
    // A beat landed while the window was being asked: no recovery.
    watch.beat(t0 + secs(14), Page::Visible);
    assert_eq!(watch.begin_recovery(t0 + secs(15)), None);
    // Still silent: recover, and only once.
    let at = t0 + secs(14) + STALL_VISIBLE;
    assert_eq!(watch.begin_recovery(at), Some(STALL_VISIBLE));
    assert_eq!(watch.begin_recovery(at + secs(1)), None);
  }

  #[test]
  fn the_env_var_turns_it_off() {
    use std::ffi::OsStr;
    assert!(enabled_by_env(None));
    assert!(enabled_by_env(Some(OsStr::new(""))));
    assert!(enabled_by_env(Some(OsStr::new("0"))));
    assert!(!enabled_by_env(Some(OsStr::new("1"))));
    assert!(!enabled_by_env(Some(OsStr::new("yes"))));
  }
}
