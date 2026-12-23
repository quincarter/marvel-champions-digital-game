## Pym Particles

The installers got small: the Android app went from 1.3 GB to 78 MB on a test build, and there is one installer per system for English and Spanish. The app downloads the card pictures, music and art once, on first launch, in the language you pick, and updates no longer carry them (#1486). Settings can repair those files or add them all from one file, and on a computer a download finishes even if you close the game (#1621). Replay files open straight into the game with a tap or a double-click (#1619). Signing in to a sync account on a device that already has saves asks before it mixes them, and your settings and list of mods follow you between synced devices (#1159). So does your online campaign hero (#1481). Couch mode makes the menus bigger again and no longer starts on a black screen, the apps keep the screen on while you play, and a Linux game that froze while the PC slept restarts itself. Titanium Exoskeleton names what each choice costs (#1608), and Energy is back with the basic cards in Spectrum's and Psylocke's decks (#1617). A room server of your own no longer needs Docker, shows up by itself on your home network, and gets pages for its admins, a welcome message and which mods rooms can use (#1454). Thanks to @ZanVanSer (#1617, and testing the first-launch download on a Mac), @bluefireF5ran (#1552), and @GarethMagi (#1608) on Discord.

**[Read the full v1.10.0 report on the site ↗](https://champions-digital-game.com/releases/v1.10.0/)**: the smaller installers and the first launch, the download tools in Settings, replay files that open in the game, sign-in that asks about your saves, running your own room server, Couch mode and the apps on the TV, your reports, and who helped.

**[Lee el informe completo en español ↗](https://champions-digital-game.com/releases/v1.10.0/index.es.html)**

![The numbers: the Android app at 78 MB, 53 changes and one installer per system](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/3a73d3e578e4607f2d3e50e49c0e99485c364ec6/docs/screenshots/releases/v1.10.0/v1-10-0-release-01-the-numbers.jpg)

![Small to download: picking what to download on first launch, the progress bar over the Title, sizes before and after, and what updating from v1.9.0 means](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/3a73d3e578e4607f2d3e50e49c0e99485c364ec6/docs/screenshots/releases/v1.10.0/v1-10-0-release-02-small-to-download.jpg)

![Downloads on your terms: closing the game during a download, updates that bring their media first, Repair, Add from a file and Remove all](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/3a73d3e578e4607f2d3e50e49c0e99485c364ec6/docs/screenshots/releases/v1.10.0/v1-10-0-release-03-downloads-on-your-terms.jpg)

![Tap a replay, watch it: a replay file opens on its versus screen](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/3a73d3e578e4607f2d3e50e49c0e99485c364ec6/docs/screenshots/releases/v1.10.0/v1-10-0-release-04-tap-a-replay-watch-it.jpg)

![Your saves stay yours: signing in asks whether to use the account's saves, add this device's or cancel, and settings, mods and your campaign hero follow you](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/3a73d3e578e4607f2d3e50e49c0e99485c364ec6/docs/screenshots/releases/v1.10.0/v1-10-0-release-05-your-saves-stay-yours.jpg)

![Your server, your rules: a room server without Docker, listed on your home network, with a welcome message and a choice of mods](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/3a73d3e578e4607f2d3e50e49c0e99485c364ec6/docs/screenshots/releases/v1.10.0/v1-10-0-release-06-your-server-your-rules.jpg)

![Back on the couch: six screens in Couch mode, and a card preview at 200%](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/3a73d3e578e4607f2d3e50e49c0e99485c364ec6/docs/screenshots/releases/v1.10.0/v1-10-0-release-07-back-on-the-couch.jpg)

![You asked, we fixed: Titanium Exoskeleton's named costs, and Energy among Spectrum's basic cards](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/3a73d3e578e4607f2d3e50e49c0e99485c364ec6/docs/screenshots/releases/v1.10.0/v1-10-0-release-08-you-asked-we-fixed.jpg)

![Also in v1.10.0: music in the player, one download button per system, old update names and the community pack tests](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/3a73d3e578e4607f2d3e50e49c0e99485c364ec6/docs/screenshots/releases/v1.10.0/v1-10-0-release-09-also-in-v1-10-0.jpg)

![Thank you to @ZanVanSer, @GarethMagi and @bluefireF5ran](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/3a73d3e578e4607f2d3e50e49c0e99485c364ec6/docs/screenshots/releases/v1.10.0/v1-10-0-release-10-thank-you.jpg)

![Code shipped since v1.9.0: 28 pull requests, 773 files, 37,603 lines added and 1,724 removed](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/3a73d3e578e4607f2d3e50e49c0e99485c364ec6/docs/screenshots/releases/v1.10.0/v1-10-0-release-11-code-shipped.jpg)

---

## [v1.10.0] - 2026-12-23

### Added

- The iOS app can download its card pictures and music after install, like the Android and desktop apps (#1486).
- The installed app's music player offers to download the music when it was left out, and shows the download's progress (#1486).
- Settings > Downloaded media can run the first-launch flow again, to pick the language and what to download once more (installed apps, #1486).
- The first-launch art download screens work with a controller: button glyphs, Start to continue and B to go back a step (#1486).
- The Windows, macOS, Linux (desktop mode), Android and iOS apps keep the screen on while the game is in front, instead of letting the device go to sleep mid-game
- Replay files (.mcreplay) open in the game from outside it: tap one in the Files app on Android, iPhone or iPad, or double-click it on Windows, macOS or Linux, and the replay starts, whether or not the game was already open (#1619)
- Your settings follow you between synced devices: dark mode, large card text, house rules, deck rules, card art choices and more. Sound, screen, controller and room server settings stay with each device (#1159)
- Synced devices share the list of mods you use, and the Mod Store offers to install the ones this device doesn't have (#1159)
- Online campaigns: with sync on, the hero you played comes back to you on any of your devices when the campaign is opened again in a new room, without the host doing anything (#1481)
- Repair in Settings > Downloaded media checks every downloaded file and downloads the damaged or missing ones again (#1621)
- Room server admin panel: an Admins page where owners add admins, give one-time passwords, turn admins off, change roles and remove them, and see what each role can do and the admin log.
- The v1.10.0 release report has its own page on the site, at /releases/v1.10.0/
- Settings > Downloaded media can add all the cards, art and music from one file, without a connection (#1621).
- An update on Windows, macOS and Linux downloads the pictures and music the new version changed before it asks you to restart, so the new version starts with everything in. You can also restart without waiting (#1621)
- Self-hosted room servers: the admin panel tells owners when a new version is out, with the commands to update and a link to what is new, and Settings shows the running version. An owner or CHECK_FOR_UPDATES can turn it off (#1454).
- Uninstalling the game on Windows or Linux can remove the pictures and music it downloaded, and Settings > Downloaded media has Remove all for macOS and AppImage players. Saves and settings stay.
- Room server admin panel: a Content page where owners write a welcome message that everyone who joins a room sees in its chat, and choose which mods rooms can use (any, only the ones they pick, or none).
- Room server: downloads for Windows, macOS and Linux that run it without Docker, with the admin panel on and its data in a folder of your own (#1454).
- Play online lists room servers on your home network with the LAN games, in the desktop and Android apps. A room server's admin panel can turn this off (#1454).
- Closing the game's window on Windows, macOS or Linux no longer stops a media download: it finishes with nothing on screen, then the game ends by itself. Opening the game again picks it up where it was.

### Changed

- Groundwork for smaller installers (#1486): the desktop and Android apps gain a downloader for card pictures and music packs, used by the first-launch screens that follow.
- The desktop and Android apps get their first-launch download screens (language, what to download, progress), a download strip and a Settings section for downloaded media; they turn on once the installers ship without media (#1486).
- A pull request's macOS preview builds for Apple silicon only, goes up as a downloadable pre-release, and ships without media under the Media downloads label.
- The community packs are pinned at the mods registry's main, and the pack tests build packs that import the published SDK name or require other packs (#1552)
- One installer per system for English and Spanish, without the card pictures, music or art: the app downloads them on first launch, so installers and updates are much smaller. Releases also attach -EN- and -ES- copies so older versions still find their update (#1486)
- The installed apps now download hero, scenario and comic art after install instead of carrying it in the installer (#1486)

### Fixed

- A build that ships without card pictures still carries the card backs and stand-ins, so deck piles and the loading screen show real backs from the first launch.
- The installed app no longer swaps its first-launch screen for "The game could not draw on this device" after 20 seconds (#1486).
- Titanium Exoskeleton's pay choice names each branch (Remove confused, Remove stunned) instead of two Pay this cost buttons, Haywire, Air Static, Paparazzi and Delusion of Collusion name every branch of their either/or costs, in English and Spanish, and on a phone the choices wrap under the question so no label is cut short (#1608).
- Couch mode, or a resolution other than Native in Borderless (and in Fullscreen on macOS and Linux), no longer starts the game on a black screen; the black bars had covered the menus since v1.3.0
- First-launch setup no longer counts as finished when its Download waits behind another one still starting, and a download that cannot start shows its failure with Try again (#1486).
- Removing a part in Settings no longer starts a card download you never asked for, and the setup screen's total no longer counts English fill-in cards that won't download (#1486).
- Couch mode enlarges the menus again, not only the table, at every size setting
- A Cancel pressed while a media download is still starting now sticks, and on iOS an unknown free space no longer blocks every download (#1486).
- Linux app: a page that froze while the PC or screen was asleep restarts within seconds of coming back, even if you switch windows while you wait
- The first-launch download screen is offered again on Title if leaving Title cancelled its opening (#1486).
- Settings lists a downloaded part from an older release as on your device and lets you remove it, and cancelling a download no longer drops cards that were waiting for Wi-Fi (#1486).
- Downloaded media fixes: removing a multi-pack part on iOS removes all of it, the setup screen's choice of parts replaces a plan waiting for Wi-Fi, and the splash shows each size with its own unit (#1486).
- Removing a part while a download waits for Wi-Fi removes all of it, asking for it again brings it back, and in couch mode the download strip no longer pushes a page's bottom off screen (#1486).
- A removal that fails on one pack still removes the rest and is not recorded as the player's choice, and builds that carry their media no longer write the setup record early (#1486).
- Cards that waited for Wi-Fi behind another download are forgotten once you remove them or change the card language (#1486).
- Removing the English cards while your own language's cards wait for Wi-Fi keeps those cards in the download (#1486).
- Settings says when a removal could not take everything, and holds Download and Remove while a download from before a reload still runs (#1486).
- A Cancel pressed just as one download hands over to the next is no longer lost, and the setup screen no longer ends early on an older download that held only some of your cards (#1486).
- A removal that worked is no longer reported as failed when the device check after it fails (#1486).
- Removing the English cards during a Wi-Fi wait keeps the Spanish fill-in in the download, and a Play now player's leftover music catches up on Wi-Fi only (#1486).
- Deck lists: the basic Energy card is listed with the basic cards in Spectrum's and Psylocke's decks, no longer under Setup beside Spectrum's energy forms (#1617, reported by @ZanVanSer)
- Signing in to an account on a device that already has saves now asks first: use the account's saves, add this device's saves to the account, or cancel. Before, the two were mixed together without asking (#1159)
- Android: Open a replay file (Past games) can pick .mcreplay files, which the file picker used to gray out (#1619)
- The first-launch screen that explains the downloads gives a more accurate size for updates from now on, about 120 MB instead of 40 MB (#1486).
- Signing in to an account now syncs right away. The first sync used to wait until something changed or the game was opened again (#1159)
- Signing back in after a sign-out that was cut short (the game closed midway) no longer deletes from the account what was removed on the device while signed out (#1159)

### Docs

- README, download docs and the landing page show one bilingual download button per system (#1486)

### Special thanks

- @bluefireF5ran reported #1552.
- @GarethMagi reported #1608 on Discord.
- @ZanVanSer reported #1617 and tested the first-launch download on a Mac.
