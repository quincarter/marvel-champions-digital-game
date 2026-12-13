# Run your own room server

The game's online rooms (hosting, joining by code, watching, Live now) run on the official server by default. You can
run the same server yourself: on a home server, a NAS, a Raspberry Pi or a small cloud machine. It is the official
room code (`packages/room-server`), packaged as a Docker image for every game release from v1.7.0 on:
`ghcr.io/quincarter/mc-room-server` on GitHub's container registry, and the same image on Docker Hub as
`lquincarter/mc-room-server`. Use either; the files below use GitHub's. The docs site has this guide too, in English and
Spanish: [Run your own room server](https://docs.champions-digital-game.com/online/self-hosting/).

One server runs many rooms at the same time, each with its own code, players, watchers and chat.

Only rooms run on your server. Saving to the cloud, moving saves between devices, global win rates and replay links
keep using the official server.

## 1. Start it

You need Docker with Compose. Save this as `docker-compose.yml` (it is also in the repository at
`packages/room-server/docker-compose.yml`):

```yaml
services:
  room-server:
    image: ghcr.io/quincarter/mc-room-server:latest
    restart: unless-stopped
    ports:
      # This machine only, for the check below. Step 2 replaces this with HTTPS.
      - "127.0.0.1:8787:8787"
    environment:
      SERVER_NAME: "My room server"
      # What players type to use this server, 8 to 128 characters. Left out, the server makes one.
      # SERVER_PASSWORD: ""
    volumes:
      - room-data:/data

volumes:
  room-data:
```

**Every server has a password.** Without it nobody can host, join, watch or list rooms on yours. Choose it with
`SERVER_PASSWORD` (8 to 128 characters) and give it to your players with the address. If you leave it out, the server
makes one at its first start, keeps it, and prints it in the log (`docker compose logs room-server`). In a compose file,
write a `$` in the password as `$$`: Compose reads a single one as the start of a variable's name.

Then:

```sh
docker compose up -d
curl http://localhost:8787/health
```

The health check answers with the server's name and version, for example
`{"ok":true,"server":"mc-room-server","name":"My room server","version":"1.7.0","protocol":1,"password":true,"rooms":0,"sockets":0}`. This check is the one thing that needs no password.

Without Compose, this is the same server (`docker logs mc-room-server` shows the password it made, or add
`-e SERVER_PASSWORD=...` with your own):

```sh
docker run -d --name mc-room-server --restart unless-stopped -p 127.0.0.1:8787:8787 -e SERVER_NAME="My room server" -v mc-room-data:/data ghcr.io/quincarter/mc-room-server:latest
```

Compose is the better choice for a server you keep: the settings live in a file, and step 2 adds HTTPS to it.

The image runs on 64-bit Intel and AMD machines and on 64-bit ARM (a Raspberry Pi 4 or 5 with a 64-bit OS).

**Match the game's version.** Each image is tagged with the game version it was built from (`:1.7.0`), and `:latest`
is the newest full release (only the release GitHub marks Latest moves it; a draft, a pre-release or a rebuild of an
older version never does). Players on a different version than the room's host can watch but not take a seat, the same as on the
official server. If your group updates the game together, `latest` is fine; otherwise pin the tag your group runs and
change it when you update.

## 2. Put it behind HTTPS

The game's website and phone apps only open secure connections (`https://`, `wss://`). Give the server a domain name
and a certificate with a reverse proxy. With [Caddy](https://caddyserver.com/), which gets the certificate for you,
the whole compose file becomes:

```yaml
services:
  room-server:
    image: ghcr.io/quincarter/mc-room-server:latest
    restart: unless-stopped
    # No ports: only Caddy reaches it, over the compose network.
    environment:
      SERVER_NAME: "My room server"
      # What players type to use this server, 8 to 128 characters. Left out, the server makes one.
      # SERVER_PASSWORD: ""
      TRUST_PROXY: "true"
    volumes:
      - room-data:/data

  caddy:
    image: caddy:2
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile
      - caddy-data:/data

volumes:
  room-data:
  caddy-data:
```

with a `Caddyfile` of:

```
rooms.example.com {
  reverse_proxy room-server:8787
}
```

`TRUST_PROXY` lets the server's rate limits see each player's own address (from the `X-Forwarded-For` header the
proxy adds) rather than the proxy's. **Keep the proxy the only way in:** with `TRUST_PROXY` on, anyone who can reach
port 8787 directly can claim any address and get around the limits. So the room server publishes no port here; with a
proxy that runs on the host rather than in compose, publish it as `127.0.0.1:8787:8787` so only that machine reaches
it.

A Cloudflare Tunnel or any other reverse proxy works the same way, as long as it passes WebSocket upgrades through and
is the only path to the server.

## 3. Use it in the game

In the game, open **Play online** and press **Change server** (or open **Settings > More > Room server**), choose **Custom**, and enter your address (`https://rooms.example.com`).
The game checks it, shows the server's name and version, and asks for the server's password before saving. A device is
asked once: it keeps a key the server gave it, not the password. Everyone who wants to play together picks
the same server. Rooms on your server are not listed on the official Live now list.

On Android 17 or later, the app asks to use your local network when the address leads to a machine on the Wi-Fi the phone
is on. Allow it, or the phone can't reach the server from home.

On your own server, Live now has an **Official rooms too** button. Press it to list the official server's rooms with
yours in one list, newest first; each room has a badge, **Official** or **Self-hosted**. Joining an official room uses the official server
for that room only, and the rooms you host stay on yours.

## Settings

Settings are environment variables. In Compose they go under `environment:`; with `docker run`, each one is an `-e`.

**Name your server** with `SERVER_NAME`. Players see the name when they add your server, up to 40 characters of it:

```yaml
environment:
  SERVER_NAME: "Friday Game Night"
```

Then run `docker compose up -d` again to apply it.

| Variable                       | Default                   | Meaning                                                                        |
| ------------------------------ | ------------------------- | ------------------------------------------------------------------------------ |
| `SERVER_NAME`                  | `Room server`             | The name the game shows for your server.                                       |
| `SERVER_PASSWORD`              | made by the server        | What players type to use your server, 8 to 128 characters (see step 1).        |
| `PORT`                         | `8787`                    | The port inside the container.                                                 |
| `ALLOWED_ORIGINS`              | the game's sites and apps | Which web pages may use the server. Leave it unless you host the game too.     |
| `TRUST_PROXY`                  | off                       | `true` behind your own reverse proxy (see above).                              |
| `MAX_ROOM_PARTICIPANTS`        | `25`                      | People one room holds.                                                         |
| `MAX_ROOM_MESSAGE_BYTES`       | `65536`                   | The largest single room message.                                               |
| `MAX_ROOM_LOG_BYTES`           | 8 MiB                     | The largest game one table holds.                                              |
| `SEND_BUFFER_BYTES`            | 256 MiB                   | Memory for messages waiting to go out to slow connections, all rooms together. |
| `ROOMS_PER_IP_PER_DAY`         | `20`                      | Rooms one network address may create in 24 hours.                              |
| `ROOM_LOOKUPS_PER_IP_PER_HOUR` | `60`                      | Room codes one network address may look up in an hour.                         |

**Many players on one network** (a game night, a club, a tournament) share one network address, so raise the last two:
for example `ROOMS_PER_IP_PER_DAY: "200"` and `ROOM_LOOKUPS_PER_IP_PER_HOUR: "1000"`. Every join by code is one lookup.

**Change the password** by changing `SERVER_PASSWORD` and running `docker compose up -d`. Everyone is then asked for
the new one, also players who are in a room at the time; their rooms and seats wait for them. After ten wrong
passwords in 15 minutes, a network address has to wait before it can try again, even with the right one. Players who are
already in are not affected. Behind a proxy, set `TRUST_PROXY` as above, or all players count as one address.

On a server that can be reached from the internet, leave `SERVER_PASSWORD` out and use the password the server makes, or
choose a long one, such as four or five words.

**When all players count as one address.** Some Docker setups hide where a connection came from: Docker Desktop on
Windows and macOS, rootless Docker, and Docker's own port proxy (which it uses for `localhost`, for example). The server
then sees Docker's address for everyone, so ten wrong passwords make everybody wait who still has to enter it, and the
room limits are shared: raise them as for a game night. `TRUST_PROXY` alone does not help, as nothing in between passes
the address on. Docker Engine on Linux shows the real addresses, and so does a reverse proxy that sees them itself.

## See who is on it

Set `ADMIN_PORT` to 8788 to open an admin panel: the open rooms, who is in them, their devices, pings and IP addresses,
and how long the server has been running. Players never need it, so publish it only on the server's own machine. Add these
lines to what you have, and leave the players' port as it is (behind a proxy it has none):

```yaml
services:
  room-server:
    environment:
      ADMIN_PORT: 8788
    ports:
      - "127.0.0.1:8788:8788"
```

Then open `http://localhost:8788` there. The user name is `admin`, and the first start prints a one-time password in
the log (`docker compose logs room-server`); the panel asks you to replace it. If you lose it, this prints a new one:

```sh
docker compose exec room-server node room-server.mjs reset-admin
```

To open the panel from another computer, use a VPN or an SSH tunnel (`ssh -L 8788:localhost:8788 your-server`) rather
than putting the port on the internet. If a reverse proxy of yours is the only way to it, set `ADMIN_TRUST_PROXY` to
`true`, so that wrong passwords are counted for each visitor rather than for the proxy. The proxy has to pass on the
`Host` header as the browser sent it, port included (Caddy does; nginx needs `proxy_set_header Host $http_host`), or
signing in is refused.

## Not on a self-hosted server yet

Another player taking over when the host leaves (`docs/host-migration.md`) works on the official server only. On yours,
the game waits for the host to come back; if the host closes the room, each player keeps the game as a single-player
save.

## Back up and update

Everything the server keeps is in the `room-data` volume: the rooms (`rooms.sqlite`), the password and the key behind every
player's sign-in (`access.json`), and the panel's admins (`admin.sqlite`). Copy all of it while the server is stopped:

```sh
docker compose stop room-server
docker run --rm -v <project>_room-data:/data -v "$PWD/room-backup":/backup alpine cp -a /data/. /backup/
docker compose start room-server
```

Keep the copy private, since it holds the password. A server that starts without `access.json` makes a new key, and a new
password if you did not set `SERVER_PASSWORD`, so everyone has to enter the password again.

To update, `docker compose pull && docker compose up -d`. Rooms open at the time are kept.

## What the server's owner can see

The room server relays the game between players and keeps each table's game log so people can rejoin and watch. Whoever
runs the server can read those logs, the player names and the chat in the SQLite file and in memory. Play on a server
run by someone you trust, the same as you would with any game server.
