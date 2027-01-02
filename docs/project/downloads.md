# Downloads

[README](../../README.md) · [Current status](current-status.md) · [Architecture](architecture.md) · [Downloads](downloads.md) · [Save data](save-data.md) · [Contributing](../../CONTRIBUTING.md)

Every merge of a release pull request publishes a
[GitHub release](https://github.com/quincarter/marvel-champions-digital-game/releases/latest) with installers. Each
release's notes end with a "Which download do I need?" table. The download buttons at the top of the README show the
latest version and link straight to its installers; they move to a release once it is published with every installer.

One installer per system serves English and Spanish. It carries no card pictures, music or full-size art, so it is
small (about 75 to 120 MB; the Linux AppImage, which brings its own WebKit, about 260 MB). The first time the app starts, you
pick a language, and it downloads that language's card pictures (about 450 MB in English, 520 MB in Spanish), the music
(about 700 MB) and the hero, scenario and comic art (about 230 MB). Music and art are optional, and you can download or
remove any of them later in Settings → More → Downloaded media. After that the game plays fully offline. An update
downloads the installer and, over Wi-Fi, any pictures or music that changed; the title screen says when those are waiting
for Wi-Fi, and offers music or art you were never asked about. Releases up to v1.9.0 had one installer per language (`-EN-` and `-ES-` in the name) with
everything inside, about 1.3 to 1.6 GB each; newer releases still attach `-EN-` and `-ES-` copies of each installer so
older versions find their update, and you don't need them.

- **Windows 11**: `-Windows-x64-Setup.exe` (per user, no admin rights) or `-Windows-x64-AllUsers.msi`.
- **macOS**: `-macOS-AppleSilicon-arm64.dmg` or `-macOS-Intel-x64.dmg`. If the build is unsigned, macOS blocks it on
  first launch: allow it in System Settings → Privacy & Security → Open Anyway, or run
  `xattr -dr com.apple.quarantine "/Applications/Marvel Champions.app"`.
- **Linux**: `.deb`, `.rpm` or `.AppImage` (x64). See [Linux launch options](#linux-launch-options) for the
  environment variables the app sets and how to add your own.
- **Android**: `-Android.apk`, for Android 8 or later.
- **iPhone and iPad**: `-iOS-unsigned.ipa`, for iOS 16 or later, sideloaded with a free Apple ID through SideStore, AltStore or
  Sideloadly. Step by step: [Install the game on an iPhone or iPad](ios-install.md) ([en español](ios-install.es.md)).

Where each app keeps your saves, and how to back them up: [Save data](save-data.md).

The desktop, Android and iOS apps check GitHub for a newer release on launch and show an "Update available" banner on
the Title screen when one exists (on iOS it links the release page: a sideloaded app is updated with the tool that
installed it). The web app always runs the latest version.

## Closing the game during a download

The game downloads its pictures and music after it is installed. On Android the download is a system download and carries
on whatever you do. On Windows, macOS and Linux you can close the game's window: the download finishes without it, with
nothing on screen, and the game then ends by itself. Open the game again at any time and it picks the download up where it
was. Two exceptions: a game started from Steam closes for good, so that Steam does not count it as being played, and so
does Quit (Cmd+Q) on a Mac. Either way nothing is lost: the download carries on the next time the game runs.

On an iPhone or iPad you can switch to another app or lock the screen: iOS carries on with the download, on Wi-Fi only if
that is what you chose (it waits for Wi-Fi by itself, also if you opened the game on mobile data in between), and the game
unpacks what arrived when you come back to it. Swiping the game away in the app
switcher stops the download; what has arrived is kept for the next time the game downloads.

## Choosing where the pictures and music are kept

On Windows, macOS and Linux, **Change folder** in Settings → More → Downloaded media keeps them in a folder you choose,
on another drive if you like. The game makes its own folder there, named `Marvel Champions Media`, and touches nothing
else in the place you chose. If something is downloaded already it asks whether to move it. A move copies everything and
checks the copy before it switches over and deletes the old one, so nothing is lost if the game closes, the disk fills up
or the drive is unplugged halfway: the old folder stays in use. **Use the default folder** goes back to the folder the
game started with, and asks the same question.

Each person on a computer needs a folder of their own: the game refuses one that another copy of the game already uses,
so that one person's **Remove all** never deletes another's pictures.

With the folder on a drive that is not plugged in, the game still starts and plays, with the pictures it carries itself,
and downloads nothing until the drive is back or you choose another folder. The Title screen says so, with **Look again**
for once it is plugged in.

## Uninstalling

The game keeps the pictures and music it downloads (over a gigabyte) apart from your saves, and removing them never
touches your saves or settings:

- **Windows, `-setup.exe`**: the uninstaller asks whether to delete them too. An update never does.
- **Windows, `.msi`**: uninstalling deletes them for the Windows user who uninstalls it. An update never does. If you
  cancel the uninstall partway, the game downloads them again.
- **Linux, `.deb` and `.rpm`**: removing the package deletes them for every user. An update never does.
- **macOS and `.AppImage`**: these have no uninstaller, so before you delete the app choose **Remove all** in Settings →
  More → Downloaded media. It works on every desktop system, clears every folder the game has kept them in, and names
  any it can't reach, such as one on a drive that is not plugged in. An AppImage that the Linux Steam script installed goes with
  its media when you run that script with `--uninstall`.
- **A folder you chose yourself** goes the same way in each case, but only the files the game put in its own
  `Marvel Champions Media` folder there, and only if its drive is plugged in. What could not be deleted stays, and is
  yours to delete: **Remove all**, the `-setup.exe` uninstaller, the Steam script and the Linux package manager name
  the folder; the `.msi` can't. While the app's own data is still there, a new install goes on using the folder. Once
  that data is gone, it doesn't take the folder over: delete it, or choose another place.
- **Android, iPhone and iPad**: the system deletes them with the app, and your saves too:
  [make a copy first](save-data.md#keeping-a-copy).

## Play it from Steam

There is one "Install for Steam" script for each system, and it never changes from release to release: it asks GitHub
for the latest release itself, so the links below always work and an old copy still installs the newest game. It
installs or updates the game, then adds it to Steam as a non-Steam game, with its icon and library art (the grid, wide
and Big Picture banners), so it plays from your library and Big Picture with a controller. The entry is named "Marvel
Champions Digital Edition", which is what Steam and status plugins such as Discord show. Running it again updates the
game and the entry instead of adding a second one, keeps its collections and play time, and also replaces an entry you
added by hand (named after the AppImage or exe file). Steam has to be closed while it runs; the script offers to close
it.

- **Windows**: download
  [`MarvelChampions-Windows-Install-for-Steam.cmd`](https://github.com/quincarter/marvel-champions-digital-game/releases/latest/download/MarvelChampions-Windows-Install-for-Steam.cmd)
  and double-click it. Windows may ask first because the file came from the internet: choose **Run** (or **More
  info**, then **Run anyway**). It needs no execution policy change: the `.cmd` carries the PowerShell script and runs
  it as text, because Windows won't run a downloaded, unsigned `.ps1` under its default policy (#474). The window stays
  open at the end so you can read it. From a terminal it takes the same options, e.g.
  `.\MarvelChampions-Windows-Install-for-Steam.cmd -Uninstall`.
- **macOS**: download
  [`MarvelChampions-macOS-Install-for-Steam.sh`](https://github.com/quincarter/marvel-champions-digital-game/releases/latest/download/MarvelChampions-macOS-Install-for-Steam.sh)
  and run `bash ~/Downloads/MarvelChampions-macOS-Install-for-Steam.sh`.
- **Linux, Steam Deck and Bazzite**: on a Steam Deck, do this in Desktop Mode. Download
  [`MarvelChampions-Linux-Install-for-Steam.tar.gz`](https://github.com/quincarter/marvel-champions-digital-game/releases/latest/download/MarvelChampions-Linux-Install-for-Steam.tar.gz),
  extract it, and run `install-for-steam.sh` from the folder; it is already executable, and the art is beside it. Or
  in one line in a terminal:

  ```bash
  curl -fsSL https://github.com/quincarter/marvel-champions-digital-game/releases/latest/download/MarvelChampions-Linux-Install-for-Steam.sh | bash
  ```

  It installs to `~/Applications/MarvelChampions/`, and works with native and Flatpak Steam on any distro (without
  libfuse2 it adds `APPIMAGE_EXTRACT_AND_RUN=1` to the launch options so the AppImage still starts). An AppImage of the
  latest version next to the script or in Downloads is used instead of downloading it again, and one you name on the
  command line is used whatever its version. The app sets the [launch options](#linux-launch-options) below itself, so
  the entry doesn't need them. Launch options you add in Steam yourself are kept when you run it again.

Every script takes `--help` (`-?` on Windows), `--language es` (`-Language es`), which picks the Spanish installer of a
release up to v1.9.0 (newer releases have one installer for every language, and the game asks for the language itself), and an uninstall
option (`--uninstall`, or `-Uninstall` on Windows) that removes the Steam entry and its art. The scripts live in
`scripts/linux/`, `scripts/macos/` and `scripts/windows/`; the art is in `scripts/linux/steam-art/`, built by
`scripts/linux/make-steam-art.py` from the title screen pictures.

### Updating from inside the game

Each run records the install in a hidden folder in your home directory, `~/.marvel-champions/` (on Windows,
`C:\Users\<you>\.marvel-champions\`): `install.json` and a copy of the script. The game reads that record and shows
"Steam script" beside its version on the Title screen. If you installed with an earlier version of the script, run the
new one once to get this.

When a new release is out, the Title's update banner has an **Update** button instead of a download. It runs the saved
script with its progress on screen, so it works in Game Mode on a Steam Deck, where there is no terminal. Once the
download is done, quit the game to install it, give it a minute, then start the game again from Steam. You can keep playing first: it
installs whenever you quit. Settings → More → Steam install runs the same check at any time. If an update fails, its
output is in `update.log` in the same folder.

An install from the MSI on Windows asks for administrator rights when it installs.

## Linux launch options

The Linux app runs on WebKitGTK, and a few environment variables change how it behaves. The app sets the first four
itself when it starts, and only when you haven't set them, so a value of your own always wins.

| Variable                             | Set by the app                                                    | What it does                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------ | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PULSE_LATENCY_MSEC=90`              | Always on Linux                                                   | A longer audio buffer, so sound doesn't crackle under PipeWire (Steam Deck, Bazzite).                                                                                                                                                                                                                                                                                             |
| `WEBKIT_DISABLE_DMABUF_RENDERER=1`   | On Linux, when Hardware acceleration is off in Settings → Display | Turns off WebKit's DMA-BUF renderer, which drew corrupt or blank card textures on the Steam Deck and Bazzite, but makes a big window slower. Hardware acceleration starts on, except with NVIDIA's own driver, where WebKit's renderer can crash or show a blank window. Setting it yourself takes the switch's place. The Steam script takes it out of the launch options again. |
| `WEBKIT_SKIA_ENABLE_CPU_RENDERING=1` | On Linux, when Hardware acceleration is on                        | Paints the page's 2D pictures, such as card labels, in main memory.                                                                                                                                                                                                                                                                                                               |
| `GDK_BACKEND=x11,wayland`            | Always on Linux                                                   | Runs the window through X11 (XWayland on a Wayland desktop), falling back to Wayland where there is no X11: under Wayland the page could freeze when the screen slept. Set `GDK_BACKEND=wayland` to go back.                                                                                                                                                                      |
| `WEBKIT_DISABLE_COMPOSITING_MODE=1`  | No: set it yourself if needed                                     | Turns off WebKit's GPU compositing. Try it if the game flickers or draws wrongly on your GPU.                                                                                                                                                                                                                                                                                     |
| `G_MESSAGES_DEBUG=all`               | No: for reporting a problem                                       | Prints GTK and WebKit debug messages to the terminal.                                                                                                                                                                                                                                                                                                                             |

To run the AppImage with an option, put it in front of the command in a terminal, for example:

```bash
chmod +x MarvelChampions-*-Linux-x64.AppImage
WEBKIT_DISABLE_COMPOSITING_MODE=1 ./MarvelChampions-*-Linux-x64.AppImage
```

Added to Steam as a non-Steam game (the way to play on a Steam Deck), set it in the game's Properties → Launch Options:
`WEBKIT_DISABLE_COMPOSITING_MODE=1 %command%`.

**If the game freezes for good** (nothing redraws and no input works, often after the display slept or the TV went off
and on), the app restarts WebKit's stuck page process and reloads the game once the page has been unresponsive for 10
seconds while its window is focused, and prints a `hang watchdog:` line to the terminal; your game in progress is
under Continue on the Title screen. `MC_DISABLE_HANG_WATCHDOG=1` turns this off.

**If the window is blank or the cards look broken:** close the game and open it again. Hardware acceleration is on unless
you have NVIDIA's own driver. The game goes back to the safe way by itself after two starts in a row that didn't get past
the first screen (three once you have said the picture looks right), or after three tables that were opened and left
without an answer to "Does the picture look right?". To turn it off sooner, start the game once with `WEBKIT_DISABLE_DMABUF_RENDERER=1` as above, turn Hardware
acceleration off in Settings → Display, then start it without. Steam's Game Mode and the desktop each keep their own
choice, so turn it off in the one that is broken.

**Reporting a freeze or crash on Linux:** run the game from a terminal with its output saved, then attach `mc-log.txt`
to the issue. The last lines before the problem matter most.

```bash
G_MESSAGES_DEBUG=all ./MarvelChampions-*-Linux-x64.AppImage 2>&1 | tee ~/mc-log.txt
```

`RUST_LOG` does nothing in the released app. Errors from the controller bridge and the audio engine print to the
terminal without it.
