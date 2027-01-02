# Where your save data lives

[README](../../README.md) · [Current status](current-status.md) · [Architecture](architecture.md) · [Downloads](downloads.md) · [Save data](save-data.md) · [Contributing](../../CONTRIBUTING.md)

The game keeps everything in its own built-in browser storage (IndexedDB and `localStorage`), the same way the web
version does. There is no separate save file on disk. Each app keeps that storage under its app id,
`com.quincarter.marvelchampions`.

## What is saved

| Data                                                                                  | Where in the storage                                  |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Saved games, their replay baselines and command logs (your stats are read from these) | IndexedDB `mc-saves`                                  |
| Imported and player-built decks                                                       | IndexedDB `mc-decks`                                  |
| Campaign runs                                                                         | IndexedDB `mc-campaigns`                              |
| Settings (window, resolution, power, volume)                                          | `localStorage` `mc-settings`                          |
| Unlocks and points, guide preferences, deck feats, seen achievements and ranks        | `localStorage` `mc-unlocks`, `mc-guide`, other `mc-*` |
| Installed community packs                                                             | IndexedDB `mc-packs` (not in an export, not synced)   |

The list of databases an export carries is `SAVED_DATABASES` in
[`packages/client/src/save-data/databases.ts`](../../packages/client/src/save-data/databases.ts), plus every `mc-*`
`localStorage` key.

## Where each app keeps it

| Platform                            | App shell (page origin)                          | Folder                                                                                                                                                   |
| ----------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Windows                             | Tauri 2, WebView2 (`http://tauri.localhost`)     | `%LOCALAPPDATA%\com.quincarter.marvelchampions\EBWebView\Default\`: `IndexedDB\http_tauri.localhost_0.indexeddb.leveldb` and `Local Storage\leveldb`     |
| Linux (`.AppImage`, `.deb`, `.rpm`) | Tauri 2, WebKitGTK (`tauri://localhost`)         | `~/.local/share/com.quincarter.marvelchampions/` (`$XDG_DATA_HOME`); WebKit keeps IndexedDB and local storage in subfolders there                        |
| macOS                               | Tauri 2, WKWebView (`tauri://localhost`)         | `~/Library/WebKit/com.quincarter.marvelchampions/WebsiteData/`                                                                                           |
| Android                             | Capacitor, Android WebView (`https://localhost`) | `/data/data/com.quincarter.marvelchampions/app_webview/Default/` (`IndexedDB/`, `Local Storage/`): the app's private storage, not reachable without root |
| iPhone and iPad                     | Capacitor, WKWebView (`capacitor://localhost`)   | The app's sandbox, under `Library/WebKit/WebsiteData/`: not reachable from the device                                                                    |
| Web                                 | The browser                                      | The browser's site data for the game's address. Clearing site data for it deletes your saves                                                             |

On Windows and Linux, Tauri points the webview's data folder at the app's local data folder (`app_local_data_dir`). On
macOS, WKWebView uses its own default folder for the app id.

Uninstalling the app, clearing its data (on Android, Clear storage in the app's settings) or clearing the site's
data in a browser can delete everything here. These folders are a database, not files to copy by hand: copying them
between machines or app versions can corrupt them.

The pictures and music the desktop app downloads are not saves. They sit in a `media` folder of their own
(`%LOCALAPPDATA%\com.quincarter.marvelchampions\media` on Windows, `~/.local/share/com.quincarter.marvelchampions/media`
on Linux, `~/Library/Application Support/com.quincarter.marvelchampions/media` on macOS),
or in [the folder you chose](downloads.md#choosing-where-the-pictures-and-music-are-kept), and removing them leaves your
saves alone: see [Uninstalling](downloads.md#uninstalling).

## Keeping a copy

- **Save data → Export** writes everything above (except installed packs) to one file you can keep, or **Import** on
  another device. Import replaces what is on that device, after you confirm: the game reloads and puts the file's data in
  before it starts. Other open tabs of the game reload too (unsaved deck edits in them are lost) and wait until it is
  done; if one does not answer (it is frozen), nothing is replaced and the game asks you to close it. No tab starts while an import is running, however long it takes: closing the importing tab lets another finish it. An import cut off
  half way (the app was closed) is finished the next time the game starts, or the game says that the data is incomplete;
  one that had not begun within 10 minutes is dropped, with nothing replaced. If the file lists
  mods that device lacks, the game then offers to reinstall them from the Mod Store. Send to another device and Receive
  from another device do the same over the network.
- **Save data → Sync across devices** (optional, with a recovery code) keeps an encrypted copy on the game's sync
  server and keeps your devices in step. The records are gzipped and sealed with AES-256-GCM under a key derived
  from your recovery code, and their names are HMACs, so the server cannot read them
  ([`sync-records.ts`](../../packages/client/src/sync/sync-records.ts)). Sync carries games, decks, campaigns and the
  `mc-*` keys, except the ones that describe a device rather than the player
  ([`device-keys.ts`](../../packages/client/src/save-data/device-keys.ts); every key's verdict is in
  [`stored-keys.test.ts`](../../packages/client/src/save-data/stored-keys.test.ts)). Settings sync one by one: what you
  prefer follows you, and what suits one device (sound, screen, controller, room server) stays on it
  ([`synced-settings.ts`](../../packages/client/src/save-data/synced-settings.ts)). When devices that already synced get
  this, the first one to sync sets each setting that they have set differently. Installed packs are not synced: install them again
  from the Mod Store.

Without an export or sync, the only copy is the one on the device.

## Accounts (optional, #1159)

An account is never required: the game opens, plays, saves and syncs by recovery code without one, and single player
needs no connection. A device signs in once, trading its Clerk sign-in for its own device session on the sync server
(`POST /auth/session`); it doesn't sign in again on every launch.

The sync server holds these limits against scripted abuse (Quin, 2026-12-10: kept as they are):

| Limit           | Value                                                   | Where                                                                                                         | What the player sees                                                                                                                        |
| --------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Sign-ins        | 30 a day per IP address                                 | `POST /auth/session` (rate limiter Durable Object)                                                            | The Account page says sign-in is unavailable from this network today and to try again tomorrow; play, saves and recovery-code sync carry on |
| Device list     | 120 an hour per IP address                              | `GET`/`PATCH`/`DELETE /auth/devices` (in memory, per Worker instance)                                         | The device list says to try again later                                                                                                     |
| Sign-in methods | 120 an hour per IP address, shared with the device list | `GET /auth/methods`, `DELETE /auth/methods/<id>`, `POST /auth/methods/check` (which also counts as a sign-in) | The methods list says to try again later                                                                                                    |
| Devices         | 20 per account                                          | `POST /auth/session`                                                                                          | Signing in a 21st device signs out the device unused the longest                                                                            |

A household never reaches the sign-in limit; players sharing one public address (a campus, a convention, a mobile
carrier's shared address) could. Turnstile also gates sign-in when it is configured. Accounts stay off (503) unless
`ACCOUNTS_ENABLED`, `ACCOUNT_KEY_SECRET`, `CLERK_ISSUER` and `CLERK_AUTHORIZED_PARTIES` are all set; recovery-code sync
is unaffected either way. The player-facing version is on the docs site's Saves and sync page.

### Ways to sign in

Clerk holds an account's sign-in methods (Google, Discord, email). The sync server lists and removes them with Clerk's
Backend API ([`account-methods.ts`](../../packages/sync-worker/src/account-methods.ts)); each route carries the device
session:

- `GET /auth/methods` answers the verified methods, each with whether it can be removed.
- `DELETE /auth/methods/<id>` removes one and answers the new list. It is refused (409 `last-method`) unless another
  verified method that works on its own would remain. An email that belongs to a linked Google or Discord account can't
  be removed by itself (409 `linked-email`) and doesn't count as that other method. Removals run one at a time for each
  account, and one that may still be landing at Clerk (a timeout, a 5xx) is not counted as that other method for five
  minutes.
- `POST /auth/methods/check` with a Clerk token answers 204 when that sign-in is this account's, else 409
  `other-account`. The game asks it before letting a player add a method. It creates nothing.

Listing and removing need `CLERK_SECRET_KEY` (503 `methods-unavailable` without it).

The signed-in Account page lists them with **Remove** (or why one can't be removed), asking first; devices already
signed in stay signed in. It also adds one: the player first confirms with a way they already use. An installed app
sends them to the website's Account page for that.

The same page says how much cloud space the saves use, from the space's `bytes` and `maxBytes`, and from 80 percent
says to remove old games under Past games. It says nothing when signed out, offline or unable to read it.

### Signing in on a device that already has saves

When this device and the account both hold saves, signing in stops at "This device already has saves" before anything is
sent or stored. It works the same on the web and in the apps, by email, Google or Discord, and for a device that was
syncing by recovery code ([`account-service.ts`](../../packages/client/src/sync/account/account-service.ts)):

- **Use the account's saves** replaces this device's games, campaigns, decks and unlocks. This device's saves are set aside
  first and dropped only once all of the account's have arrived: after a lost connection they come straight back, after
  a closed app at the next start, and the device is signed out either way.
- **Add this device's saves** merges them into the account, and so onto every signed-in device.
- **Cancel** leaves this device, its recovery code and the account as they were, signed out.

"Save a backup file first" is the same export as Settings > Save data. With games, campaigns or decks on only one side
there is nothing to choose between, and nothing is asked: settings and unlocks merge as they always do.

### Exporting and importing with an account

The signed-in Account page has a "Your data" section.

- **Export my data** syncs first when a link is on, then writes the same file as Save data > Export. If the sync fails,
  the export still happens and says that the file holds what is on this device.
- **Import a save file** shows what the file holds beside what is on this device, then offers **Add everything**,
  **Choose games** or **Replace my account's data**. The first two only add ([`add-save-data.ts`](../../packages/client/src/save-data/add-save-data.ts)): a save
  already here is never replaced or removed, and sync is paused while the file goes in and pushes it afterwards.
  Choosing games adds those games alone, not the file's campaigns, decks or unlocks. Cancel writes nothing.
- **Replace my account's data** asks first: it names what is deleted and what takes its place, and offers an export of
  the current saves. It deletes the account's games, campaigns, decks, unlocks and progress on every signed-in device
  and can't be undone; settings (the unlock switches and guide preferences too) and mods stay. A replace that fails changes nothing. An empty file is never offered it.
- What an import joins besides saves: earned unlocks, progress kept from removed games, deck feats, tutorial lessons
  done and achievements already announced. This device's "Unlock everything" and other unlock switches and its guide
  preferences stay as they are. Online campaign copies over the cap are left out and counted. Mods the file lists that
  this device lacks are named, with a button to the same reinstall step Save data > Import has.

### Replace my account's data

It makes this device, the account and every other signed-in device hold the file's saves
([`replace-save-data.ts`](../../packages/client/src/save-data/replace-save-data.ts)). The app syncs first, then asks,
naming what goes and what takes its place; it asks again if the saves change before the answer.

- **Deleted:** the account's games, campaigns, decks, unlocks and progress that the file doesn't have.
- **Kept:** settings (the unlock switches and guide preferences too), installed mods, the language, and online campaign
  copies, which don't sync. The file's copies are added up to the cap. Another device's unsent new save joins the
  file's, and a game played on there after the replace comes back.
- **Recovery:** the old saves are set aside before anything is written. A failure, or an app closed part way, puts them
  back, at once or at the next start. A game played in between is left as it is, and the replaced one comes back beside
  it. A lost connection after the write leaves this device done; the account follows at the next sync.
- **Refused, with nothing changed:** offline; a game open here or in another tab, or a browser that can't tell; a game
  still uploading from another device or waiting on your answer; saves only a newer version of the app can read; a file
  from a newer version, with no games, campaigns or decks, or too big for the account's space; a full disk.

### Moving saves to another account

For two people whose saves were mixed in one account. On the signed-in Account page, **Move to another account**:

1. Choose games (with Past games' device, platform and date filters), campaigns and decks. They are copied into a
   device-only parcel after a finished sync, and the device signs out. Sync, export, import and replace leave the parcel
   alone.
2. Sign in to the other account. After one confirmation, this device's saves are replaced by that account's. That
   happens only if every one of them is confirmed to be in the account you signed out of, which needs a sign-out made
   online. Otherwise nothing changes: sign back in to that account, let it sync and sign out again, or cancel the move.
   What the app writes by itself (which achievements, ranks and splashes were shown, how lists were left, closed
   notices) needs no confirming: it is rewritten even signed out, and is removed with the rest, never carried over.
3. Confirm the add. The parcel is added there, and counts as delivered only once the cloud copy is read back. A save the
   other account already holds differently is left as it is.
4. Back on the first account, **Remove the moved games** (never by itself, and on every device), or keep both. The
   question says when they were last seen in the other account and offers a backup: if that account has been deleted,
   or those saves removed or replaced there since, keep both. Replacing the other account's data, or removing moved games
   from its Past games, on this device counts them as not added again; another device's changes can't be seen.

If something in the move is nowhere else for certain, the parcel is kept after a removal, and the page says what was
removed and what stayed. Remove is offered only while it would take something.

Campaigns and decks are copied: they stay in the first account. So does progress (unlocks, champion points and
achievements). A device that still plays a removed game can bring it back. Cancel drops the parcel and changes no save.

### Signing in from the installed apps (#1482)

The Android, iOS and desktop apps hold no sign-in of their own (Google refuses one inside an app's web view). They sign
in on the game's website, in the player's browser, and the website hands the sign-in back:

1. The app keeps a random secret on the device (`mcsync.app-sign-in`, never exported or synced) and opens
   `https://marvel.champions-digital-game.com/account?app=<SHA-256 of the secret>`
   ([`app-sign-in.ts`](../../packages/client/src/sync/account/app-sign-in.ts)).
2. The player signs in there as on the web. The website asks the sync server for a one-time code for that app
   (`POST /auth/app-grant`). It does not sign the browser itself in, and leaves that browser's saves and sync alone.
3. "Return to the game" opens `marvelchampions://account/<code>`; the code can also be typed into the app.
4. The app trades the code and its secret for its device session (`POST /auth/session`), exactly as a web sign-in ends.

A code works once, for 10 minutes, and only together with the secret of the app that asked, so a code or link someone
else sees opens nothing. Five wrong codes end it. The website's step is the one counted as the sign-in above.

Android opens the website's front page links in the app, but not `/account`, or the app would catch the player's way
back from Google or Discord. A pull request's app build uses the staging sync server, so it signs in on that pull
request's own preview site (`scripts/preview-account-site.mjs`, `VITE_ACCOUNT_SITE_URL`).
