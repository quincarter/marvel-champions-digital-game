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
| `src/main.ts`         | The command line and container entry, configured by environment variables.                                                                 |

Save transfers, device sync, global stats and replay links stay on the official server: their routes answer 503
"turned off" here.

## Run it

Node 24 or later (it uses the built-in `node:sqlite`).

```sh
pnpm --filter @mc/room-server build     # dist/room-server.mjs, one file with everything bundled
node packages/room-server/dist/room-server.mjs
```

| Variable                       | Default                   | Meaning                                                                                |
| ------------------------------ | ------------------------- | -------------------------------------------------------------------------------------- |
| `PORT`                         | `8787`                    | Port to listen on.                                                                     |
| `HOST`                         | `0.0.0.0`                 | Address to bind.                                                                       |
| `DATA_DIR`                     | `./data`                  | Folder for `rooms.sqlite`.                                                             |
| `SERVER_NAME`                  | `Room server`             | The name the game shows for this server.                                               |
| `ALLOWED_ORIGINS`              | the game's sites and apps | Comma-separated origins; `*` in a host or as a port.                                   |
| `TRUST_PROXY`                  | off                       | `true` reads the client address from `X-Forwarded-For`. Only behind a proxy you run.   |
| `MAX_ROOM_PARTICIPANTS`        | `25`                      | People one room holds.                                                                 |
| `MAX_ROOM_MESSAGE_BYTES`       | `65536`                   | Bytes in one room message.                                                             |
| `MAX_ROOM_LOG_BYTES`           | 8 MiB                     | Bytes of commands one table holds.                                                     |
| `SEND_BUFFER_BYTES`            | 256 MiB                   | Bytes all sockets may have waiting to go out; past it the furthest behind are cut off. |
| `ROOMS_PER_IP_PER_DAY`         | `20`                      | Rooms one network address may create per 24 hours.                                     |
| `ROOM_LOOKUPS_PER_IP_PER_HOUR` | `60`                      | Room codes one network address may look up per hour.                                   |

One process runs many rooms at once, one object per room.

`GET /health` answers `{ ok, server: "mc-room-server", name, version, protocol, rooms, sockets }`. The version is the
game release the server was built from.

A failed event (a room message, an alarm) is logged and fails alone, as on Cloudflare; a failed alarm is retried with
backoff. An `unhandled rejection:` line in the log is a bug in the server: please report it.

The game's dev build already talks to `http://localhost:8787` for rooms, so `pnpm dev` with this server running plays
rooms through it. The server's owner can read every room's log in the SQLite file.

## Tests

`pnpm --filter @mc/room-server test` runs the server's own tests and then the Worker's room tests
(`packages/sync-worker/src/{game-room,room-}*.test.ts`) again, with every store they make backed by SQLite
(`test/sqlite-setup.ts`). CI runs them in the sync Worker's job.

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
digest. It needs, in the repository's `store` environment, the variable `DOCKERHUB_USERNAME` and the secret
`DOCKERHUB_TOKEN` (a Docker Hub personal access token with Read & Write). Without them that job skips with a notice and
GHCR is unaffected.
