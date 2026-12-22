# @mc/room-server

The self-hosted room server ([#1393](https://github.com/quincarter/marvel-champions-digital-game/issues/1393), part of
[#973](https://github.com/quincarter/marvel-champions-digital-game/issues/973)): the official server's live game rooms,
room codes and Live now list in one Node process, with the rooms kept in a SQLite file.

It runs the official server's own code from `@mc/sync-worker` (the request handlers, the Durable Object classes and the
room logic behind them), so the wire protocol is the same and the game can't tell the two apart. Only the host is new:

| File                  | What it does                                                                                                                               |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/sqlite-store.ts` | One SQLite file for every object's rows and alarms; `SqliteStorage` is the `KeyValueStorage` the room logic runs over.                     |
| `src/object-host.ts`  | Plays Cloudflare's runtime: one instance per name, one event at a time per instance, alarms as timers, the Hibernation API's socket calls. |
| `src/server.ts`       | Plays the edge: Node HTTP requests and WebSocket upgrades into what the Worker's handlers expect, plus `GET /health`.                      |
| `src/branding.ts`     | The logo and background an owner uploads: two files in the data folder, served by `/branding/<picture>/<id>`.                              |
| `src/blocks.ts`       | The addresses an admin blocked, from the server or from one room, kept in `rooms.sqlite`.                                                  |
| `src/settings.ts`     | What an owner sets in the panel, kept in the data folder, and what the environment sets over it.                                           |
| `src/home-finder.ts`  | Find on home network: answers games that ask the network (`@mc/sync-worker/lan-protocol`).                                                 |
| `src/native-main.ts`  | `main.ts` for the downloads without Docker: the panel on, the data in the user's own folder.                                               |
| `src/main.ts`         | The command line and container entry, configured by environment variables.                                                                 |
| `src/admin/`          | The admin port: the panel, users, sign-in, sessions, the log and the rooms list, kept in `admin.sqlite`.                                   |

Save transfers, device sync, global stats and replay links stay on the official server: their routes answer 503
"turned off" here.

## Run it

Node 24 or later (it uses the built-in `node:sqlite`). The admin port needs 24.7, for `crypto.argon2`.

```sh
pnpm --filter "@mc/room-server..." build     # the admin panel, then dist/room-server.mjs with everything bundled
node packages/room-server/dist/room-server.mjs
```

| Variable                       | Default                   | Meaning                                                                                                                                                  |
| ------------------------------ | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PORT`                         | `8787`                    | Port to listen on.                                                                                                                                       |
| `HOST`                         | `0.0.0.0`                 | Address to bind.                                                                                                                                         |
| `DATA_DIR`                     | `./data`                  | Folder for all it keeps.                                                                                                                                 |
| `SERVER_NAME`                  | set in the panel          | The name the game shows for this server; `Room server` while nobody named it.                                                                            |
| `SERVER_PASSWORD`              | set in the panel          | What players type to use the server, 8 to 128 characters (below).                                                                                        |
| `WHO_CAN_JOIN`                 | set in the panel          | `name`, `code` (a recovery code or an account) or `account` (below).                                                                                     |
| `OFFICIAL_SERVICE_URL`         | baked into the release    | The sync Worker that confirms codes and accounts. A build from source has none.                                                                          |
| `ALLOWED_ORIGINS`              | the game's sites and apps | Comma-separated origins; `*` in a host or as a port.                                                                                                     |
| `TRUST_PROXY`                  | set in the panel, off     | `true` reads the client address from `X-Forwarded-For`, only behind a proxy you run; `false` never does. Either locks the panel's Behind a proxy switch. |
| `MAX_ROOM_PARTICIPANTS`        | `25`                      | People one room holds.                                                                                                                                   |
| `MAX_ROOM_MESSAGE_BYTES`       | `65536`                   | Bytes in one room message.                                                                                                                               |
| `MAX_ROOM_LOG_BYTES`           | 8 MiB                     | Bytes of commands one table holds.                                                                                                                       |
| `SEND_BUFFER_BYTES`            | 256 MiB                   | Bytes all sockets may have waiting to go out; past it the furthest behind are cut off.                                                                   |
| `ROOMS_PER_IP_PER_DAY`         | `20`                      | Rooms one network address may create per 24 hours.                                                                                                       |
| `ROOM_LOOKUPS_PER_IP_PER_HOUR` | `60`                      | Room codes one network address may look up per hour.                                                                                                     |
| `ADMIN_PORT`                   | off                       | Port for the admin panel (below).                                                                                                                        |
| `ADMIN_HOST`                   | `127.0.0.1`               | Address the admin port binds; the Docker image sets `0.0.0.0`.                                                                                           |
| `ADMIN_TRUST_PROXY`            | off                       | `true` counts wrong admin passwords by `X-Forwarded-For` (below).                                                                                        |

One process runs many rooms at once, one object per room.

`GET /health` answers `{ ok, server: "mc-room-server", name, version, protocol, password, rooms, sockets, branding }`. The version is the
game release the server was built from.

A failed event (a room message, an alarm) is logged and fails alone, as on Cloudflare; a failed alarm is retried with
backoff. An `unhandled rejection:` line in the log is a bug in the server: please report it.

To play through it, run `pnpm dev`, choose Custom under Play online > Change server, and enter
`http://localhost:<port>` and the password (below). On port 8787 the dev build also takes it for its official server. The server's owner can
read every room's log in the SQLite file.

## The password

Every server has one (`src/access.ts`): `SERVER_PASSWORD`, else the one an owner chose in the panel, else one made at
the first start and printed in the log. The last two are kept in `DATA_DIR/access.json`. `POST /access` with `{ "password": "…" }` answers `{ token }`, 401 when it
is wrong, and 429 after ten wrong ones from one address in 15 minutes. Every call but `/health` and `/access` needs
`Authorization: Bearer <token>`; a WebSocket offers the subprotocols `mc-room` and `mc-access.<token>`, and one without a
good token is closed with code 4401. A new password ends every token. The wire format is in `@mc/sync-worker`'s
`room-access-protocol.ts`; what the game does with it is in
[`docs/live-game-rooms.md`](../../docs/live-game-rooms.md), section 8. A damaged `access.json` stops the server only when
it holds the password, that is without `SERVER_PASSWORD`.

## Who can join

With `WHO_CAN_JOIN` (or the panel's setting) at `code` or `account`, `/health` says so in `join`, with the server's `id`
(kept in `settings.json`). The game asks the sync Worker for a pass for that id (`POST /sync/<space>/server-pass`) and
sends it along: `POST /access` with `{ "password": "…", "pass": "…" }`. The server checks the Worker's signature with the
key from `/sync/server-pass-key`, takes each pass once, and puts who the player is (an id that is different on every
server) in the token it answers with, so later calls need no pass. Refusals: 403 `join` (no pass, or not enough), 403
`pass` (not good), 503 `service` (the key could not be fetched). The formats are in `@mc/sync-worker`'s
`server-pass-protocol.ts`.

## The admin port

Set `ADMIN_PORT` (8788, say) to open a second port for whoever runs the server
([#1454](https://github.com/quincarter/marvel-champions-digital-game/issues/1454)), and open it in a browser. The panel
shows the server's state, its rooms, who is in them and their chat, removes and blocks people, takes out chat lines, closes
rooms, and has the server's settings, in English or Spanish. The page is [`@mc/room-admin`](../room-admin), baked into the one-file build
(`src/admin/panel.ts`); `src/admin/server.ts` lists the routes it calls.

- The first start makes the user `admin` and prints a random one-time password in the log. Nothing opens until it is
  replaced with one of 12 characters or more, and every start prints a new one until then.
- A new server's owner is then taken through its setup: name, network, players' password and an invitation to send. All
  of it is on the settings and network pages afterwards (`GET` and `PATCH /api/settings`). A change works at once
  (`RoomServer.configure`): a new password closes every socket with 4401, and the game asks each player for it.
- What the environment sets wins and shows as locked. The address is for the invitation and for the test below.
- **Live now** (`liveList`, on by default) and **Behind a proxy** (`proxy`, off; `TRUST_PROXY` `true` or `false` locks it) are in
  `settings.json` and take effect at once through `RoomServer.configure`, as do the changes the audit log names
  `change-live-list` and `change-proxy`. With Live now off `GET /rooms/live` answers an empty list and `/rooms/live/ws` stays
  open with one; every room's welcome carries the `no-live-list` capability, so the game shows the host's switch off. A LAN
  game's server never turns it off.
- **Content** (owners): the welcome message (`welcome`) and the mods rooms may use (`modRule`: `any`, `chosen` or `none`,
  with `chosenMods`) are in `settings.json` too. The room sends the message to each person who joins a lobby as a
  `server-welcome` chat message, which is not part of the chat's history, and lists the allowed mods in the lobby
  (`modsAllowed`). A `lobby-set` that adds another mod is refused with `server-mods`; mods a room already has stay. A LAN
  game and the official server set neither. `GET /api/mods` lists the mod store for the panel, which may only talk to its own
  server: the server reads the store's public catalog and keeps it for ten minutes.
- `POST /api/network/test` (owners) tries the saved address from the server (`src/address-test.ts`): name, certificate,
  `/health`, a WebSocket carrying a one-time value that `/net-check` accepts once (so it proves the address leads to this
  server), `X-Forwarded-For` against the Behind a proxy setting, and for an internet address whether the players' port answers
  without HTTPS. 409 `no-address` when none is saved, 409 `test-running` while another test is under way. It follows no
  redirect, caps replies, never connects to link-local addresses, and returns only the fields of `AdminAddressTest`.
- The Content page (owners) lists the stored rooms with their sizes (`GET /api/storage`) and backs them up
  (`src/backups`): `POST` and `PATCH /api/backups`, `GET /api/backups/<id>` to download. A backup is one read transaction over
  the live database, written to a `part-` file and renamed, and signed with the key in `backups.json`. A restore has two
  steps: `PUT /api/restore` checks the file and stages it, and `POST /api/restore/<id>` with the ids of the rooms the
  owner was shown swaps every room in one transaction, or changes nothing (409 `rooms-changed` when another has opened).
- Owners can do everything. Moderators see the rooms, act in them and block people, but not the users, the log or the settings.
- `node room-server.mjs reset-admin [user]` (in Docker: `docker compose exec room-server node room-server.mjs
  reset-admin`) gives an owner a new one-time password, with the server running or not. Run it in the folder the server is
  started from, with the same `DATA_DIR`.
- Passwords are stored as Argon2id hashes and sessions as SHA-256 hashes, in `admin.sqlite` beside `rooms.sqlite`.
- The rooms list shows names, devices and network addresses, and never decks or hands. A room's chat is asked for by itself
  (`GET /api/rooms/<id>/chat`), and the game tells players that it can be read (the `admin-reads-chat` capability).
- Each action goes to the running room (`RoomServer.admin`) and into the log. A block is by `clientKey`: an IPv4 address
  or an IPv6 /64. A blocked socket is closed with 4403 and the reason `server` or `room`; a call gets 403
  `{"reason":"blocked"}`. A room's blocks go when it closes.

Players never need this port. Keep it off the internet: in Docker publish it as `127.0.0.1:8788:8788`, and reach it from
elsewhere through a VPN, an SSH tunnel or an HTTPS proxy. A proxy has to pass the `Host` header on as the browser sent
it, port included (nginx: `proxy_set_header Host $http_host`; its `$host` drops the port), or signing in and every
change are refused as coming from another site.

Ten wrong passwords from one address (for IPv6, one /64) mean a 15 minute wait. In Docker or behind a proxy everyone
shares one address, so a browser an admin has signed in with before has ten of its own: someone else's guesses don't
lock it out. A browser new to the server, or one whose user got a new password elsewhere, waits with the rest. Set
`ADMIN_TRUST_PROXY=true` to tell addresses apart by `X-Forwarded-For`, and only when a proxy you run is the one way to
the admin port: anyone who reaches the port directly could make that header up and guess without end.

## Tests

`pnpm --filter @mc/room-server test` runs the server's own tests and then the Worker's room tests
(`packages/sync-worker/src/{game-room,room-}*.test.ts`) again, with every store they make backed by SQLite
(`test/sqlite-setup.ts`). CI runs them in the sync Worker's job.

## Without Docker

`node scripts/native.mjs` packs a built server into one file each for Windows, macOS and Linux, in `dist/native/`: the
server, nodejs.org's own runtime (`scripts/lib/node-runtime.mjs` at the root, with the checksums it must have), a start
file and a README (`native/`). Node's single executables are not used: they are still experimental, and making one breaks
the signature the runtime comes with. Nothing here is signed by us.

`node scripts/check-native.mjs <file>` runs one on the system it is for and checks it from the first start to
`reset-admin`. `.github/workflows/room-server-native.yml` does both on pull requests, on all three systems, and attaches
the files to each release.

## Docker

`Dockerfile` (built from the repository root) and `docker-compose.yml` are here; `docs/self-hosted-room-server.md` is
the setup guide players read. `.github/workflows/room-server-image.yml` builds the image on pull requests that touch the
server, and the release workflow pushes it to `ghcr.io/quincarter/mc-room-server` for linux/amd64 and linux/arm64,
tagged with the game version and `latest`.

GitHub makes a new package private, whatever the repository is, so the first image needs one step by hand: the
[package's settings](https://github.com/users/quincarter/packages/container/mc-room-server/settings) > Danger Zone >
Change visibility > Public. Until then nobody else can pull it, and the workflow's run says so in a warning. To publish
a first image without waiting for a release, run `gh workflow run room-server-image.yml -f push=true`: it builds main
and pushes it as `<version>-dev`, leaving `latest` alone.

The same workflow then copies the image to Docker Hub as `<DOCKERHUB_USERNAME>/mc-room-server`, with the same tags and
digest. It needs, in the repository's `store` environment, `DOCKERHUB_USERNAME` (a variable or a secret) and the secret
`DOCKERHUB_TOKEN` (a Docker Hub personal access token with Read & Write). Without them that job skips with a notice and
GHCR is unaffected.
