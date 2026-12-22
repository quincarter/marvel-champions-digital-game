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

  /// `path` without the prefix Windows gives a resolved one, which Explorer can't start.
  pub(super) fn plain_path(path: &str) -> String {
    match path.strip_prefix(r"\\?\UNC\") {
      Some(share) => format!(r"\\{share}"),
      None => path.strip_prefix(r"\\?\").unwrap_or(path).to_string(),
    }
  }

  /// Whether to leave the type alone: it opens with an installed game that is still there, or with this one already.
  /// Another copy that registered itself gives way to the one played now, as it does for links.
  fn settled(command: &str) -> bool {
    let Ok(id) = CLASSES_ROOT.open(EXTENSION).and_then(|key| key.get_string("")) else {
      return false;
    };
    let now = CLASSES_ROOT
      .open(format!("{id}\\shell\\open\\command"))
      .and_then(|key| key.get_string(""))
      .unwrap_or_default();
    if id == PROG_ID {
      return now == command;
    }
    program_of(&now).is_some_and(|program| Path::new(program).exists())
  }

  pub fn register() -> Result<(), Box<dyn std::error::Error>> {
    let exe = plain_path(&tauri::utils::platform::current_exe()?.display().to_string());
    let command = format!("\"{exe}\" \"%1\"");
    if settled(&command) {
      return Ok(());
    }
    let id = format!("Software\\Classes\\{PROG_ID}");
    CURRENT_USER.create(&id)?.set_string("", "Marvel Champions Replay")?;
    CURRENT_USER
      .create(format!("{id}\\DefaultIcon"))?
      .set_string("", format!("\"{exe}\",0"))?;
    CURRENT_USER
      .create(format!("{id}\\shell\\open\\command"))?
      .set_string("", &command)?;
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
  use super::{desktop_entry, knows_type, program_of_entry};
  use std::ffi::{OsStr, OsString};
  use std::io;
  use std::path::{Path, PathBuf};
  use std::process::Command;

  const MIME_TYPE: &str = "application/x-mcreplay";
  const MIME_XML: &str = include_str!("../linux/mcreplay-mime.xml");
  const DESKTOP_FILE: &str = "com.quincarter.marvelchampions.replay.desktop";

  pub fn register() -> Result<(), Box<dyn std::error::Error>> {
    let exe = tauri::utils::platform::current_exe()?;
    let system = System::new()?;
    let ours = system.data_home.join("applications").join(DESKTOP_FILE);
    // The .deb and .rpm put the game here, and their own entries beside it. An AppImage's, for this user, would come
    // before those, and gives way to the copy played now like any other.
    if exe.starts_with("/usr") {
      if ours.exists() {
        std::fs::remove_file(&ours)?;
        system.run("update-desktop-database", &[system.data_home.join("applications").as_os_str()]);
      }
      return Ok(());
    }

    // Resolved, as the game's own path is: the home folder is itself a link on some systems (Bazzite).
    let app_dir = std::env::var_os("APPDIR").map(|dir| std::fs::canonicalize(&dir).unwrap_or(dir.into()));
    // Another AppImage that started this game leaves its own APPIMAGE and APPDIR behind: only believed about a game
    // inside that APPDIR.
    let game = match std::env::var_os("APPIMAGE") {
      Some(appimage) if app_dir.is_none_or(|dir| exe.starts_with(dir)) => PathBuf::from(appimage),
      _ => exe.clone(),
    };
    // Without FUSE an AppImage only starts unpacked (scripts/linux/install-for-steam.sh), so the launcher asks for that.
    let unpacked = std::env::var_os("APPIMAGE_EXTRACT_AND_RUN").is_some()
      || exe.to_string_lossy().contains("/appimage_extracted_");
    let entry = desktop_entry(&game.to_string_lossy(), unpacked);

    let mime = system.data_home.join("mime");
    let package = mime.join("packages/com.quincarter.marvelchampions.xml");
    // Left alone: a type that opens with an installed game still there, or with this one already. Another copy that
    // registered itself gives way to the one played now, as it does for links.
    if let Some((name, now)) = system.default_entry() {
      let ours_is_done = || {
        now == entry
          && std::fs::read_to_string(&package).is_ok_and(|text| text == MIME_XML)
          && std::fs::read_to_string(mime.join("globs2")).is_ok_and(|globs| knows_type(&globs))
      };
      let settled = if name == DESKTOP_FILE {
        ours_is_done()
      } else {
        system.works(&now)
      };
      if settled {
        return Ok(());
      }
    }

    write(&package, MIME_XML)?;
    write(&ours, &entry)?;
    // Each on its own: a system without one of them can still do with the others. Until the type is known and opens
    // with a game, the next launch tries again.
    system.run("update-mime-database", &[mime.as_os_str()]);
    system.run("update-desktop-database", &[system.data_home.join("applications").as_os_str()]);
    system.run("xdg-mime", &["default".as_ref(), DESKTOP_FILE.as_ref(), MIME_TYPE.as_ref()]);
    Ok(())
  }

  fn write(path: &Path, text: &str) -> io::Result<()> {
    if let Some(folder) = path.parent() {
      std::fs::create_dir_all(folder)?;
    }
    std::fs::write(path, text)
  }

  /// The user's desktop as it is outside this game: an AppImage puts its own folders first in these lists, and its own
  /// launcher in there would pass for one that is installed.
  struct System {
    data_home: PathBuf,
    data_dirs: OsString,
    path: OsString,
  }

  impl System {
    fn new() -> Result<Self, Box<dyn std::error::Error>> {
      Ok(Self {
        data_home: std::env::var_os("XDG_DATA_HOME")
          .map(PathBuf::from)
          .filter(|path| path.is_absolute())
          .or_else(|| std::env::var_os("HOME").map(|home| Path::new(&home).join(".local/share")))
          .ok_or("no home folder")?,
        data_dirs: outside_app_dir("XDG_DATA_DIRS", "/usr/local/share:/usr/share"),
        path: outside_app_dir("PATH", "/usr/local/bin:/usr/bin:/bin"),
      })
    }

    /// The launcher replays open with now: its file name and its text.
    fn default_entry(&self) -> Option<(String, String)> {
      let output = self
        .command("xdg-mime")
        .args(["query", "default", MIME_TYPE])
        .output()
        .ok()?;
      let name = String::from_utf8(output.stdout).ok()?;
      let name = name.trim();
      if name.is_empty() {
        return None;
      }
      std::iter::once(self.data_home.clone())
        .chain(std::env::split_paths(&self.data_dirs))
        .find_map(|dir| std::fs::read_to_string(dir.join("applications").join(name)).ok())
        .map(|entry| (name.to_string(), entry))
    }

    /// Whether the program a launcher starts is there.
    fn works(&self, entry: &str) -> bool {
      program_of_entry(entry)
        .is_some_and(|program| std::env::split_paths(&self.path).any(|dir| dir.join(&program).is_file()))
    }

    fn run(&self, program: &str, args: &[&OsStr]) {
      match self.command(program).args(args).status() {
        Ok(status) if status.success() => {}
        Ok(status) => log::warn!("{program} for the replay file type: {status}"),
        Err(error) => log::warn!("{program} for the replay file type: {error}"),
      }
    }

    fn command(&self, program: &str) -> Command {
      let mut command = Command::new(program);
      command.env("XDG_DATA_DIRS", &self.data_dirs).env("PATH", &self.path);
      // The AppImage's own libraries, which the system's tools must not load (as self_update.rs).
      for name in ["LD_LIBRARY_PATH", "LD_PRELOAD", "PYTHONHOME", "PYTHONPATH", "PERLLIB", "PERL5LIB"] {
        command.env_remove(name);
      }
      command
    }
  }

  /// The folders the variable `name` lists that are not the running AppImage's, or `default` with none left.
  fn outside_app_dir(name: &str, default: &str) -> OsString {
    let app_dir = std::env::var_os("APPDIR").filter(|dir| !dir.is_empty()).map(PathBuf::from);
    let list = std::env::var_os(name).unwrap_or_default();
    let outside = std::env::split_paths(&list)
      .filter(|path| !path.as_os_str().is_empty() && !app_dir.as_ref().is_some_and(|dir| path.starts_with(dir)));
    std::env::join_paths(outside)
      .ok()
      .filter(|paths| !paths.is_empty())
      .unwrap_or_else(|| default.into())
  }
}

#[cfg(not(any(windows, target_os = "linux")))]
mod imp {
  /// macOS reads the file type from the app itself, wherever it is.
  pub fn register() -> Result<(), Box<dyn std::error::Error>> {
    Ok(())
  }
}

/// Whether the system's list of file names (`globs2`) has the replay's: `update-mime-database` ran and took it in.
#[cfg(any(target_os = "linux", test))]
fn knows_type(globs: &str) -> bool {
  globs.lines().any(|line| line.ends_with(":application/x-mcreplay:*.mcreplay"))
}

/// What makes an AppImage unpack itself, where it can't be mounted.
#[cfg(any(target_os = "linux", test))]
const UNPACK: &str = "env APPIMAGE_EXTRACT_AND_RUN=1 ";

/// The hidden launcher that opens a replay with the game at `game`, an AppImage that has to unpack itself if `unpacked`.
#[cfg(any(target_os = "linux", test))]
fn desktop_entry(game: &str, unpacked: bool) -> String {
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
  let unpack = if unpacked { UNPACK } else { "" };
  // `%u`, a `file:` address, and not the path of `%f`: a path that isn't UTF-8 stops the deep-link plugin, which reads the
  // arguments as text, and the game with it.
  format!(
    "[Desktop Entry]\nType=Application\nName=Marvel Champions\nExec={unpack}\"{exec}\" %u\nIcon=marvel-champions\n\
     MimeType=application/x-mcreplay;\nNoDisplay=true\nTerminal=false\n"
  )
}

/// The program a launcher starts, as a path or a name on PATH.
#[cfg(any(target_os = "linux", test))]
fn program_of_entry(entry: &str) -> Option<String> {
  let exec = entry.lines().find_map(|line| line.strip_prefix("Exec="))?;
  // The string value's own escape first, then the quoted argument's.
  let mut exec = exec;
  if let Some(mut rest) = exec.strip_prefix("env ") {
    // `env NAME=value … program`: ours (`UNPACK`), or an AppImage manager's.
    while let Some((_, after)) = rest.split_once(' ').filter(|(word, _)| !word.starts_with('"') && word.contains('=')) {
      rest = after;
    }
    exec = rest;
  }
  let exec = exec.replace(r"\\", r"\");
  let mut program = String::new();
  let quoted = exec.starts_with('"');
  let mut chars = exec.chars().skip(usize::from(quoted));
  while let Some(char) = chars.next() {
    match char {
      '\\' if quoted => program.extend(chars.next()),
      '"' if quoted => break,
      ' ' if !quoted => break,
      _ => program.push(char),
    }
  }
  Some(program.replace("%%", "%")).filter(|program| !program.is_empty())
}

#[cfg(test)]
mod tests {
  #[test]
  fn quotes_the_games_path_in_the_launcher() {
    let entry = super::desktop_entry("/home/deck/My Games/100% $new.AppImage", false);
    assert!(entry.contains("\nExec=\"/home/deck/My Games/100%% \\\\$new.AppImage\" %u\n"), "{entry}");
    assert!(entry.contains("\nMimeType=application/x-mcreplay;\n"), "{entry}");
  }

  #[test]
  fn unpacks_an_appimage_that_cannot_be_mounted() {
    let entry = super::desktop_entry("/games/mc.AppImage", true);
    assert!(
      entry.contains("\nExec=env APPIMAGE_EXTRACT_AND_RUN=1 \"/games/mc.AppImage\" %u\n"),
      "{entry}"
    );
  }

  #[test]
  fn finds_the_type_in_the_systems_list() {
    assert!(super::knows_type("# comment\n50:text/plain:*.txt\n50:application/x-mcreplay:*.mcreplay\n"));
    assert!(!super::knows_type("50:text/plain:*.txt\n"));
  }

  #[test]
  fn reads_the_program_back_from_a_launcher() {
    use super::{desktop_entry, program_of_entry};
    for game in ["/games/mc.AppImage", r#"/home/deck/My Games/100% $new `a` "b" \c.AppImage"#] {
      for unpacked in [false, true] {
        assert_eq!(program_of_entry(&desktop_entry(game, unpacked)).as_deref(), Some(game));
      }
    }
    // An installed game's own launcher names the program alone.
    let installed = "[Desktop Entry]\nName=Marvel Champions\nExec=marvel-champions %F\n";
    assert_eq!(program_of_entry(installed).as_deref(), Some("marvel-champions"));
    assert_eq!(program_of_entry("[Desktop Entry]\nExec=\n"), None);
    let managed = "[Desktop Entry]\nExec=env A=1 B=x=y /home/me/old.AppImage %U\n";
    assert_eq!(program_of_entry(managed).as_deref(), Some("/home/me/old.AppImage"));
  }

  #[cfg(windows)]
  #[test]
  fn writes_the_games_path_as_explorer_reads_it() {
    use super::imp::plain_path;
    assert_eq!(plain_path(r"\\?\C:\Games\game.exe"), r"C:\Games\game.exe");
    assert_eq!(plain_path(r"\\?\UNC\nas\games\game.exe"), r"\\nas\games\game.exe");
    assert_eq!(plain_path(r"C:\Games\game.exe"), r"C:\Games\game.exe");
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
