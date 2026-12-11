# Run your own room server

The game's online rooms (hosting, joining by code, watching, Live now) run on the official server by default. You can
run the same server yourself: on a home server, a NAS, a Raspberry Pi or a small cloud machine. It is the official
room code (`packages/room-server`), packaged as a Docker image for every game release.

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
    volumes:
      - room-data:/data

volumes:
  room-data:
```

Then:

```sh
docker compose up -d
curl http://localhost:8787/health
```

The health check answers with the server's name and version, for example
`{"ok":true,"server":"mc-room-server","name":"My room server","version":"1.7.0","protocol":1,"rooms":0,"sockets":0}`.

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
The game checks it and shows the server's name and version before saving. Everyone who wants to play together picks
the same server. Rooms on your server are not listed on the official Live now list.

## Settings

| Variable                 | Default                   | Meaning                                                                    |
| ------------------------ | ------------------------- | -------------------------------------------------------------------------- |
| `SERVER_NAME`            | `Room server`             | The name the game shows for your server.                                   |
| `PORT`                   | `8787`                    | The port inside the container.                                             |
| `ALLOWED_ORIGINS`        | the game's sites and apps | Which web pages may use the server. Leave it unless you host the game too. |
| `TRUST_PROXY`            | off                       | `true` behind your own reverse proxy (see above).                          |
| `MAX_ROOM_PARTICIPANTS`  | `25`                      | People one room holds.                                                     |
| `MAX_ROOM_MESSAGE_BYTES` | `65536`                   | The largest single room message.                                           |
| `MAX_ROOM_LOG_BYTES`     | 8 MiB                     | The largest game one table holds.                                          |

## Back up and update

Rooms live in one SQLite file, `/data/rooms.sqlite`, in the `room-data` volume. A room lasts only while people use it,
so a backup matters little, but you can copy the volume while the server is stopped:

```sh
docker compose stop room-server
docker run --rm -v <project>_room-data:/data -v "$PWD":/backup alpine cp /data/rooms.sqlite /backup/
docker compose start room-server
```

To update, `docker compose pull && docker compose up -d`. Rooms open at the time are kept.

## What the server's owner can see

The room server relays the game between players and keeps each table's game log so people can rejoin and watch. Whoever
runs the server can read those logs, the player names and the chat in the SQLite file and in memory. Play on a server
run by someone you trust, the same as you would with any game server.
