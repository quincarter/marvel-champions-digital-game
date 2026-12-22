//! Registers `.mcreplay` for a game that runs from a folder no installer made:
//! the AppImage, or a Steam install. An installed game's file type is the
//! installer's to add and remove (`fileAssociations` in tauri.conf.json), so
//! this leaves one that works alone. Everything here is for the current user
//! only, and a failure is let go: the replay still opens from Past games.

/// On a thread of its own: it waits on the system's own tools on Linux.
pub fn register() {
  std::thread::spawn(|| {
    if let Err(error) = imp::register() {
      log::warn!("the replay file type could not be registered: {error}");
    }
  });
}

#[cfg(windows)]
mod imp {
  use std::path::Path;
  use windows_registry::{CLASSES_ROOT, CURRENT_USER};

  const EXTENSION: &str = ".mcreplay";
  const PROG_ID: &str = "MarvelChampions.Replay";

  /// The program in a file type's open command: `"C:\Games\game.exe" "%1"`.
  pub(super) fn program_of(command: &str) -> Option<&str> {
    match command.strip_prefix('"') {
      Some(quoted) => quoted.split('"').next(),
      None => command.split(' ').next(),
    }
    .filter(|program| !program.is_empty())
  }

  /// Whether replays already open with a game that is still there.
  fn works() -> bool {
    let command = CLASSES_ROOT
      .open(EXTENSION)
      .and_then(|key| key.get_string(""))
      .and_then(|id| CLASSES_ROOT.open(format!("{id}\\shell\\open\\command")))
      .and_then(|key| key.get_string(""));
    command.is_ok_and(|command| program_of(&command).is_some_and(|program| Path::new(program).exists()))
  }

  pub fn register() -> Result<(), Box<dyn std::error::Error>> {
    if works() {
      return Ok(());
    }
    let exe = tauri::utils::platform::current_exe()?.display().to_string();
    let exe = exe.strip_prefix(r"\\?\").unwrap_or(&exe);
    let id = format!("Software\\Classes\\{PROG_ID}");
    CURRENT_USER.create(&id)?.set_string("", "Marvel Champions Replay")?;
    CURRENT_USER
      .create(format!("{id}\\DefaultIcon"))?
      .set_string("", format!("\"{exe}\",0"))?;
    CURRENT_USER
      .create(format!("{id}\\shell\\open\\command"))?
      .set_string("", format!("\"{exe}\" \"%1\""))?;
    CURRENT_USER
      .create(format!("Software\\Classes\\{EXTENSION}"))?
      .set_string("", PROG_ID)?;
    // Explorer reads file types again, so the icon and the double click work at once.
    unsafe {
      use windows::Win32::UI::Shell::{SHChangeNotify, SHCNE_ASSOCCHANGED, SHCNF_IDLIST};
      SHChangeNotify(SHCNE_ASSOCCHANGED, SHCNF_IDLIST, None, None);
    }
    Ok(())
  }
}

#[cfg(target_os = "linux")]
mod imp {
  use std::io;
  use std::path::{Path, PathBuf};
  use std::process::Command;

  const MIME_TYPE: &str = "application/x-mcreplay";
  const MIME_XML: &str = include_str!("../linux/mcreplay-mime.xml");
  const DESKTOP_FILE: &str = "com.quincarter.marvelchampions.replay.desktop";

  pub fn register() -> Result<(), Box<dyn std::error::Error>> {
    let game = match std::env::var_os("APPIMAGE") {
      Some(appimage) => PathBuf::from(appimage),
      None => tauri::utils::platform::current_exe()?,
    };
    // The .deb and .rpm put the game here, and their own entries beside it.
    if game.starts_with("/usr") {
      return Ok(());
    }
    let data = std::env::var_os("XDG_DATA_HOME")
      .map(PathBuf::from)
      .filter(|path| path.is_absolute())
      .or_else(|| std::env::var_os("HOME").map(|home| Path::new(&home).join(".local/share")))
      .ok_or("no home folder")?;
    let mime = data.join("mime");
    let applications = data.join("applications");
    let new_type = write_changed(&mime.join("packages/com.quincarter.marvelchampions.xml"), MIME_XML)?;
    let new_entry = write_changed(&applications.join(DESKTOP_FILE), &super::desktop_entry(&game.to_string_lossy()))?;
    if new_type {
      run("update-mime-database", &[mime.as_os_str()])?;
    }
    if new_entry {
      run("update-desktop-database", &[applications.as_os_str()])?;
      run("xdg-mime", &["default".as_ref(), DESKTOP_FILE.as_ref(), MIME_TYPE.as_ref()])?;
    }
    Ok(())
  }

  /// Writes `text` unless the file already holds it, and says whether it did.
  fn write_changed(path: &Path, text: &str) -> io::Result<bool> {
    if std::fs::read_to_string(path).is_ok_and(|now| now == text) {
      return Ok(false);
    }
    if let Some(folder) = path.parent() {
      std::fs::create_dir_all(folder)?;
    }
    std::fs::write(path, text)?;
    Ok(true)
  }

  fn run(program: &str, args: &[&std::ffi::OsStr]) -> io::Result<()> {
    let mut command = Command::new(program);
    command.args(args);
    // The AppImage's own libraries, which the system's tools must not load (as self_update.rs).
    for name in ["LD_LIBRARY_PATH", "LD_PRELOAD", "PYTHONHOME", "PYTHONPATH", "PERLLIB", "PERL5LIB"] {
      command.env_remove(name);
    }
    command.status().map(|_| ())
  }
}

#[cfg(not(any(windows, target_os = "linux")))]
mod imp {
  /// macOS reads the file type from the app itself, wherever it is.
  pub fn register() -> Result<(), Box<dyn std::error::Error>> {
    Ok(())
  }
}

/// The hidden launcher that opens a replay with the game at `game`.
#[cfg(any(target_os = "linux", test))]
fn desktop_entry(game: &str) -> String {
  // Quoted as the desktop entry spec asks: in quotes, with these four escaped (the backslash twice, as a string value's
  // own escape), and a percent sign doubled.
  let mut exec = String::new();
  for char in game.chars() {
    match char {
      '\\' => exec.push_str(r"\\\\"),
      '"' | '`' | '$' => {
        exec.push_str(r"\\");
        exec.push(char);
      }
      '%' => exec.push_str("%%"),
      _ => exec.push(char),
    }
  }
  format!(
    "[Desktop Entry]\nType=Application\nName=Marvel Champions\nExec=\"{exec}\" %f\nIcon=marvel-champions\n\
     MimeType=application/x-mcreplay;\nNoDisplay=true\nTerminal=false\n"
  )
}

#[cfg(test)]
mod tests {
  #[test]
  fn quotes_the_games_path_in_the_launcher() {
    let entry = super::desktop_entry("/home/deck/My Games/100% $new.AppImage");
    assert!(entry.contains("\nExec=\"/home/deck/My Games/100%% \\\\$new.AppImage\" %f\n"), "{entry}");
    assert!(entry.contains("\nMimeType=application/x-mcreplay;\n"), "{entry}");
  }

  #[cfg(windows)]
  #[test]
  fn reads_the_program_from_an_open_command() {
    use super::imp::program_of;
    assert_eq!(program_of(r#""C:\My Games\game.exe" "%1""#), Some(r"C:\My Games\game.exe"));
    assert_eq!(program_of(r"C:\game.exe %1"), Some(r"C:\game.exe"));
    assert_eq!(program_of(""), None);
  }
}
