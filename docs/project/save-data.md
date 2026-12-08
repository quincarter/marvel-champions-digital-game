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

## Keeping a copy

- **Save data → Export** writes everything above (except installed packs) to one file you can keep, or **Import** on
  another device. Import replaces what is on that device, after you confirm. Send to another device and Receive from
  another device do the same over the network.
- **Save data → Sync across devices** (optional, with a recovery code) keeps an encrypted copy on the game's sync
  server and keeps your devices in step. The records are gzipped and sealed with AES-256-GCM under a key derived
  from your recovery code, and their names are HMACs, so the server cannot read them
  ([`sync-records.ts`](../../packages/client/src/sync/sync-records.ts)). Sync carries games, decks, campaigns and the
  `mc-*` keys, except the ones that describe a device rather than the player: `mc-settings`, `mc-break-time-start`,
  `mc-update-dismissed` and `mc-seats-recommended-collapsed`
  ([`sync-local.ts`](../../packages/client/src/sync/sync-local.ts)). Installed packs are not synced: install them again
  from the Mod Store.

Without an export or sync, the only copy is the one on the device.
