// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
  let context = tauri::generate_context!();
  // An uninstaller asks the game to delete what it downloaded (media_folder.rs): no window, and nothing else started.
  if let Some(code) = marvel_champions_lib::remove_media_if_asked(&context.config().identifier) {
    std::process::exit(code);
  }
  // Linux: the webview plays audio through GStreamer's PulseAudio sink (PipeWire's pulse server on the Steam Deck and
  // Bazzite). Its default buffer is short enough that the game's audio crackled and popped there (the owner,
  // 2026-10-24); a longer one costs a few tens of milliseconds of latency nobody hears in a card game. Set before the
  // webview starts, and only when the player hasn't chosen their own.
  #[cfg(target_os = "linux")]
  if std::env::var_os("PULSE_LATENCY_MSEC").is_none() {
    std::env::set_var("PULSE_LATENCY_MSEC", "90");
  }
  // Linux: how the webview draws, on the graphics card or the safe way (graphics_mode.rs).
  #[cfg(target_os = "linux")]
  marvel_champions_lib::choose_graphics_mode();
  // Linux: WebKitGTK under Wayland froze the page for good when the screen slept or a TV was switched off (Bazzite,
  // KDE; the owner, 2026-10-25). Under X11 (XWayland) the owner's tests were steadier, though a long screen sleep still
  // hung the page once (`hang_watchdog.rs` recovers that). Wayland stays the fallback where there is no X11 at all. Set
  // only when the player hasn't chosen a backend.
  #[cfg(target_os = "linux")]
  if std::env::var_os("GDK_BACKEND").is_none() {
    std::env::set_var("GDK_BACKEND", "x11,wayland");
  }
  marvel_champions_lib::run(context);
}
