mod app_volume;
mod background;
mod crash_recovery;
mod discord_presence;
mod display_mode;
mod file_type;
mod gamepad_bridge;
mod graphics_mode;
mod hang_watchdog;
mod keep_awake;
mod lan;
mod media_folder;
mod media_packs;
mod native_audio;
#[cfg(any(target_os = "linux", test))]
mod native_audio_engine;
mod opened_file;
mod save_file;
mod self_update;
mod steam_add;
mod steam_install;

#[cfg(target_os = "linux")]
pub use graphics_mode::choose as choose_graphics_mode;
pub use media_folder::remove_media_if_asked;

// The context (and with it all of dist/, embedded) is generated in main.rs, not
// here: expanded in this lib crate, the embedded assets were also written into
// its crate metadata at ~4x their size, and the resulting .rlib passed 4 GB,
// which MSVC's link.exe can't read ("LNK4003: invalid library format").

/// Which of a release's installers this install came from, for the update
/// notice's direct download (src/platform/update-check.ts): "nsis", "msi",
/// "dmg-aarch64", "dmg-x64", "appimage", "deb" or "rpm", or "" when it can't
/// tell, and the notice then links the release page only.
#[tauri::command]
fn installer_kind() -> &'static str {
  detect_installer_kind()
}

/// `installer_kind`'s answer, for the game's own updater (self_update.rs) too.
pub(crate) fn detect_installer_kind() -> &'static str {
  if cfg!(target_os = "windows") {
    // Read from what each installer leaves, not guessed from the folder: the
    // game's own updater runs this installer (self_update.rs).
    self_update::windows_installer_kind()
  } else if cfg!(target_os = "macos") {
    // The build's own architecture, so an Intel build under Rosetta keeps
    // getting the Intel .dmg it was installed from.
    if cfg!(target_arch = "aarch64") {
      "dmg-aarch64"
    } else {
      "dmg-x64"
    }
  } else if std::env::var_os("APPIMAGE").is_some() {
    "appimage"
  } else if std::path::Path::new("/etc/debian_version").exists() {
    "deb"
  } else if ["/etc/redhat-release", "/etc/fedora-release", "/etc/SuSE-release"]
    .iter()
    .any(|p| std::path::Path::new(p).exists())
  {
    "rpm"
  } else {
    ""
  }
}

pub fn run(context: tauri::Context<tauri::Wry>) {
  steam_install::leave_for_running_update();
  // Before the single-instance plugin, which would hand this launch to a game with no window left.
  background::end_old_download();
  // The game's own app identity, set before WebView2 starts, so Windows can name the game's sound after it (#243).
  #[cfg(windows)]
  unsafe {
    let _ = windows::Win32::UI::Shell::SetCurrentProcessExplicitAppUserModelID(windows::core::w!(
      "com.quincarter.marvelchampions"
    ));
  }
  opened_file::on_launch();
  let builder = tauri::Builder::default();
  // First, so a second launch exits before any other plugin starts (#862): it hands its `marvelchampions://` link
  // to the running game, whose deep-link plugin passes it to the page (src/platform/app-links.ts), and the running
  // game's window comes to the front. Not in a dev build: `tauri dev` would hand itself to an installed game that is
  // open and never show its own window.
  #[cfg(not(debug_assertions))]
  let builder = builder.plugin(tauri_plugin_single_instance::init(|app, args, cwd| {
    // Its window closed as this launch began (background.rs).
    if background::open_anew(app, args.get(1..).unwrap_or_default(), std::path::Path::new(&cwd)) {
      return;
    }
    // A replay file opened while the game runs (opened_file.rs); links are the deep-link plugin's.
    if let Some(path) = opened_file::in_arguments(&args, std::path::Path::new(&cwd)) {
      opened_file::open(app, path);
    }
    if let Some(window) = tauri::Manager::get_webview_window(app, "main") {
      let _ = window.unminimize();
      let _ = window.set_focus();
    }
  }));
  builder
    // Linux: counts this launch before its window is made (graphics_mode.rs).
    .plugin(graphics_mode::plugin())
    .plugin(tauri_plugin_deep_link::init())
    // Native HTTP for MarvelCDB deck import, which the page can't make
    // cross-origin; scoped in capabilities/default.json.
    .plugin(tauri_plugin_http::init())
    // Opens links (release notes, an update's download, MarvelCDB) in the
    // default browser: the webview ignores `window.open`. Also scoped in
    // capabilities/default.json.
    .plugin(tauri_plugin_opener::init())
    // The Save and Open dialogs behind save_file::save_text_file, save_bytes_file and open_file, and the folder one of
    // media_folder::media_folder_pick. No dialog permission
    // in capabilities/default.json: the page only reaches it through those commands.
    .plugin(tauri_plugin_dialog::init())
    // Downloaded music and pictures (media_packs.rs, #1486 spike).
    .register_asynchronous_uri_scheme_protocol("mcmedia", |ctx, request, responder| {
      let app = ctx.app_handle().clone();
      std::thread::spawn(move || responder.respond(media_packs::serve(&app, &request)));
    })
    .invoke_handler(tauri::generate_handler![
      installer_kind,
      display_mode::display_modes,
      display_mode::set_display_mode,
      display_mode::restore_display_mode,
      display_mode::linux_distro,
      app_volume::app_volume,
      app_volume::set_app_volume,
      app_volume::master_muted,
      app_volume::start_app_volume_watch,
      app_volume::stop_app_volume_watch,
      save_file::save_text_file,
      save_file::save_bytes_file,
      save_file::open_file,
      opened_file::opened_file_pending,
      opened_file::opened_file_take,
      steam_install::steam_install_info,
      steam_install::steam_update_start,
      steam_install::steam_update_status,
      steam_install::steam_update_quit,
      self_update::self_update_info,
      self_update::self_update_start,
      steam_add::steam_add_info,
      steam_add::steam_add_start,
      discord_presence::discord_set_activity,
      discord_presence::discord_status,
      gamepad_bridge::gamepad_bridge_status,
      graphics_mode::graphics_mode,
      graphics_mode::set_graphics_mode,
      graphics_mode::graphics_mode_seen,
      graphics_mode::graphics_mode_table,
      graphics_mode::graphics_mode_looks_right,
      hang_watchdog::hang_watchdog_beat,
      lan::lan_host_start,
      lan::lan_host_stop,
      lan::lan_probe,
      media_packs::media_packs_state,
      media_packs::media_packs_install,
      media_packs::media_packs_check,
      media_packs::media_packs_pick,
      media_packs::media_packs_prefetch,
      media_packs::media_packs_remove,
      media_packs::media_packs_clear,
      media_packs::media_packs_cancel,
      media_folder::media_folder_pick,
      media_folder::media_folder_default,
      media_folder::media_folder_use,
      native_audio::native_audio_available,
      native_audio::native_audio_load,
      native_audio::native_audio_play,
      native_audio::native_audio_set_volume,
      native_audio::native_audio_set_paused,
      native_audio::native_audio_stop
    ])
    // Exclusive fullscreen gives the monitor back while the game is in the background (display_mode.rs).
    .on_window_event(|window, event| match event {
      tauri::WindowEvent::Focused(focused) => {
        display_mode::on_focus(*focused);
        hang_watchdog::on_focus(*focused);
        keep_awake::on_focus(window.label(), *focused);
      }
      tauri::WindowEvent::Destroyed => keep_awake::on_focus(window.label(), false),
      _ => {}
    })
    // A new page load (a reload the page asks for, or the watchdog's own) waits for that page's first heartbeat.
    .on_page_load(|_, payload| {
      if payload.event() == tauri::webview::PageLoadEvent::Started {
        hang_watchdog::on_page_load_started();
      }
    })
    // No card-art code here on purpose: the scans are bundled into `dist/` at
    // build time (vite-card-art.ts) and load as ordinary same-origin files.
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      // `marvelchampions://` (tauri.conf.json): the installers register it, but the AppImage and a Steam install run
      // from a folder nothing registered, so the game registers it itself each start (#862).
      // Not in a dev build, which would point the links at itself until the installed game started again.
      #[cfg(all(any(windows, target_os = "linux"), not(debug_assertions)))]
      {
        use tauri_plugin_deep_link::DeepLinkExt;
        let _ = app.deep_link().register_all();
      }
      // `.mcreplay` files, for those same installs and with the same exception (file_type.rs).
      if !cfg!(debug_assertions) {
        file_type::register();
      }
      // Cleans up after a move of the downloaded media that the last run did not finish (media_folder.rs).
      media_folder::start(app.handle());
      // Linux: reloads the page if WebKit's web process hangs for good (hang_watchdog.rs).
      hang_watchdog::start(app.handle());
      // The display stays on while the game is the window in use (keep_awake.rs).
      keep_awake::start(app.handle());
      // Windows: reloads the page if WebView2's page process crashes, then a safe mode (crash_recovery.rs, #932).
      crash_recovery::start(app.handle());
      Ok(())
    })
    .build(context)
    .expect("error while building tauri application")
    .run(|app, event| {
      // macOS opens the game that is there rather than starting another.
      #[cfg(target_os = "macos")]
      match &event {
        tauri::RunEvent::Opened { urls } => {
          if !background::open_anew(app, &urls.iter().map(|url| url.to_string()).collect::<Vec<_>>(), std::path::Path::new("/")) {
            opened_file::on_opened(app, urls);
          }
        }
        tauri::RunEvent::Reopen { .. } => {
          background::open_anew(app, &[], std::path::Path::new("/"));
        }
        _ => {}
      }
      // The last window closed (`code` is set when the game itself asked to end).
      if let tauri::RunEvent::ExitRequested { code: None, api, .. } = &event {
        if background::on_last_window_closed(app) {
          api.prevent_exit();
          native_audio::on_window_gone(app);
          on_exit();
          lan::stop_soon();
        }
      }
      // The user's own display mode back on the way out (Windows would also restore it once the process ends).
      if let tauri::RunEvent::Exit = event {
        on_exit();
      }
    });
}

/// What the game gives back when it closes, whether or not a download stays behind (background.rs).
fn on_exit() {
  display_mode::restore(false);
  // Clear the Discord activity so the profile doesn't keep showing the game after it closes.
  discord_presence::on_exit();
  lan::on_exit();
}
