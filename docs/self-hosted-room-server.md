# Run your own room server

The game's online rooms (hosting, joining by code, watching, Live now) run on the official server by default. You can
run the same server yourself: on a home server, a NAS, a Raspberry Pi or a small cloud machine. It is the official
room code (`packages/room-server`), packaged as a Docker image for every game release from v1.7.0 on:
`ghcr.io/quincarter/mc-room-server` on GitHub's container registry, and the same image on Docker Hub as
`lquincarter/mc-room-server`. Use either; the files below use GitHub's. There are also downloads for Windows, macOS and
Linux that need [no Docker](#without-docker). The docs site has this guide too, in English and
Spanish: [Run your own room server](https://docs.champions-digital-game.com/online/self-hosting/).

One server runs many rooms at the same time, each with its own code, players, watchers and chat.

Only rooms run on your server. Saving to the cloud, moving saves between devices, global win rates and replay links
keep using the official server.

## 1. Start it

This is the way with Docker, for a server that stays on. For one you start when you play, on the computer you have, skip to
[Without Docker](#without-docker).

You need Docker with Compose. Save this as `docker-compose.yml` (it is also in the repository at
`packages/room-server/docker-compose.yml`):

```yaml
services:
  room-server:
    image: ghcr.io/quincarter/mc-room-server:latest
    restart: unless-stopped
    ports:
      # This machine only. Step 2 opens it to your players.
      - "127.0.0.1:8787:8787"
      # The admin panel. Keep it off the internet.
      - "127.0.0.1:8788:8788"
    environment:
      # The admin panel, where you set the server up.
      ADMIN_PORT: 8788
      # The name and password below can be set in the panel instead. What is set here can't be changed there.
      # SERVER_NAME: "My room server"
      # What players type to use this server, 8 to 128 characters. Left out, the server makes one.
      # SERVER_PASSWORD: ""
    volumes:
      - room-data:/data

volumes:
  room-data:
```

Then start it and read its log:

```sh
docker compose up -d
docker compose logs room-server
```

The log has a one-time password for the admin panel. Open `http://localhost:8788` on the same machine and sign in as
`admin` with it. The first sign-in takes you through the setup: your own password, the server's name, how players reach
it, the password they type, who can join, and a message with the address and password to send them. You can skip it, and change
everything later under **Settings** and **Network** in the panel. Until you have chosen your own password, every start prints a new
one-time password.

**Every server has a password.** Without it nobody can host, join, watch or list rooms on yours. The server makes one at
its first start, and you can choose your own (8 to 128 characters) in the panel or with `SERVER_PASSWORD`. In a compose
file, write a `$` in the password as `$$`: Compose reads a single one as the start of a variable's name.

To check that it runs: `curl http://localhost:8787/health`.

The health check answers with the server's name and version, for example
`{"ok":true,"server":"mc-room-server","name":"Room server","version":"1.7.0","protocol":1,"password":true,"rooms":0,"sockets":0}`. This check is the one thing that needs no password.

Without Compose, this is the same server (`docker logs mc-room-server` shows its log):

```sh
docker run -d --name mc-room-server --restart unless-stopped -p 127.0.0.1:8787:8787 -p 127.0.0.1:8788:8788 -e ADMIN_PORT=8788 -v mc-room-data:/data ghcr.io/quincarter/mc-room-server:latest
```

Compose is the better choice for a server you keep: the settings live in a file, and step 2 builds on it.

The image runs on 64-bit Intel and AMD machines and on 64-bit ARM (a Raspberry Pi 4 or 5 with a 64-bit OS).

**Match the game's version.** Each image is tagged with the game version it was built from (`:1.7.0`), and `:latest`
is the newest full release (only the release GitHub marks Latest moves it; a draft, a pre-release or a rebuild of an
older version never does). Players on a different version than the room's host can watch but not take a seat, the same as on the
official server. If your group updates the game together, `latest` is fine; otherwise pin the tag your group runs and
change it when you update.

### Without Docker

Every release has the room server for Windows, macOS and Linux as one file that needs nothing else installed. Take yours
from the [latest release](https://github.com/quincarter/marvel-champions-digital-game/releases/latest):

| System                                            | File                                   | Start it with               |
| ------------------------------------------------- | -------------------------------------- | --------------------------- |
| Windows (x64)                                     | `RoomServer-<version>-Windows-x64.zip` | `Start room server.cmd`     |
| macOS (Apple silicon and Intel)                   | `RoomServer-<version>-macOS.tar.gz`    | `Start room server.command` |
| Linux (x64 and 64-bit ARM, a Raspberry Pi 4 or 5) | `RoomServer-<version>-Linux.tar.gz`    | `./start-room-server`       |

1. Unpack the whole file, and start it from the folder that makes. On Windows and macOS, double-click; on Linux, run it in
   a terminal.
2. The window shows the password for players, the admin panel's address (`http://localhost:8788`) and, until you have
   chosen your own password, a one-time password for `admin`. Open the panel and sign in. The rest is as above.
3. Keep the window open while people play. Closing it, or Ctrl+C, stops the server.

The first time:

- **Windows** may say it protected your PC, because the start file isn't signed: choose **More info**, then **Run anyway**.
- **macOS** may say it can't check the file: open System Settings, then **Privacy & Security**, and choose **Open Anyway**.
  It may ask again for `node`, the runtime.
- **The firewall** may ask about **Node.js**. Allow it on private networks, or nobody else can reach the server.

The panel is only open to the computer the server runs on. The variables in this guide work here too: set them before you
start the server.

What the server keeps is not in its folder but in one of your own, so an update can't lose it. The first line in the window
names it:

| System  | Data folder                                                  |
| ------- | ------------------------------------------------------------ |
| Windows | `%LOCALAPPDATA%\Marvel Champions Room Server`                |
| macOS   | `~/Library/Application Support/Marvel Champions Room Server` |
| Linux   | `~/.local/share/marvel-champions-room-server`                |

To start with this computer, add the start file to your system's startup programs (or a systemd user service on Linux).

## 2. Open it to your players

### On your home network

[Without Docker](#without-docker) the server is on your network already: choose **Only people on my home network** in the
setup. Games on the network then [find it by themselves](#find-on-home-network).

With Docker, publish the players' port on the network: in the compose file, change `"127.0.0.1:8787:8787"` to `"8787:8787"` (leave the
admin panel's line as it is), then run `docker compose up -d`. If the machine has a firewall, let port 8787 in. In the
setup, choose **Only people on my home network** and enter the machine's address with the port you published, for example
`192.168.1.20:8787`.

Players need the desktop or Android app for this, or the game's website in Chrome or Edge, which asks to use their local
network. Firefox and Safari only open secure connections.

To play together now and then on one network, you don't need a server of your own: the desktop app can host a
[LAN game](lan-games.md).

### Over the internet, with HTTPS

Over the internet, the game's website and phone apps only open secure connections (`https://`, `wss://`). Give the server a domain name
and a certificate with a reverse proxy. With [Caddy](https://caddyserver.com/), which gets the certificate for you,
the whole compose file becomes:

```yaml
services:
  room-server:
    image: ghcr.io/quincarter/mc-room-server:latest
    restart: unless-stopped
    ports:
      # The admin panel only. Caddy reaches the players' port over the compose network.
      - "127.0.0.1:8788:8788"
    environment:
      ADMIN_PORT: 8788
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
proxy adds) rather than the proxy's. You can leave it out and turn on **Behind a proxy** in the panel instead. **Keep the
proxy the only way in:** with it on, anyone who can reach port 8787 directly can claim any address and get around the
limits. So that port is not published here; with a proxy that runs on the host rather than in compose, publish it as
`127.0.0.1:8787:8787` so only that machine reaches it.

Any other reverse proxy works the same way, as long as it passes WebSocket upgrades through, adds the player's address to
`X-Forwarded-For` (in nginx, `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`) and is the only path to the
server.

### Over the internet, with a Cloudflare Tunnel

With a [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/) you
open no port and need no certificate of your own. A small program, `cloudflared`, runs beside your server and connects
out to Cloudflare, which answers players on your domain. The domain has to be on Cloudflare.

1. In Cloudflare's dashboard, go to **Networking**, **Tunnels** and choose **Create a tunnel**. The install command it
   shows has the tunnel's token in it: the long text after `--token`.
2. On the tunnel's **Routes** tab, choose **Add route**, **Published application**. Enter the name your players will
   use, such as `rooms.example.com`, with `http://room-server:8787` as the service URL.
3. Run `cloudflared` as one more service in the compose file. It needs neither Caddy nor a published port for players:

```yaml
services:
  room-server:
    image: ghcr.io/quincarter/mc-room-server:latest
    restart: unless-stopped
    ports:
      - "127.0.0.1:8788:8788"
    environment:
      ADMIN_PORT: 8788
      TRUST_PROXY: "true"
    volumes:
      - room-data:/data

  cloudflared:
    image: cloudflare/cloudflared:latest
    restart: unless-stopped
    command: tunnel --no-autoupdate run
    environment:
      TUNNEL_TOKEN: ${TUNNEL_TOKEN}

volumes:
  room-data:
```

Put the token in a file named `.env` beside the compose file (`TUNNEL_TOKEN=...`) and keep it private: whoever has it can
run your tunnel. Then press **Test the address** in the panel (see [Check the address](#check-the-address)).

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

## Who can join

Everyone needs the server's password. Under **Settings** in the admin panel you can ask for more:

- **Anyone with a name** (the default): nothing but the password is checked.
- **Account or recovery code**: the player needs one or the other. Both are free, and the game helps a player who has
  neither to get one on the way in.
- **Account only**: the player has to be signed in to an account.

With the last two, the official service confirms the player. Their game asks it for a pass that is good for your server
only, once, for a few minutes, and your server checks the pass. So your server needs the internet when somebody new comes
in. Players it let in before don't need the official service again until you change the password, which asks everyone to
come in anew. Your server never gets a player's email, password or recovery code. It gets an ID for that code or account,
which is different on every server.

This makes a block harder to get around, not impossible. A block covers the code or account too, from any address, but a
recovery code is free and somebody can make another. **Account only** makes it harder still. A new password keeps
them out until somebody tells them.

If you ask for more while people are playing, whoever doesn't have it is asked for it at once. Their rooms and seats wait
for them. Asking for less never sends anybody out.

## Settings

The server's name, the players' password and who can join are under **Settings** in the admin panel. The welcome message
and the mods rooms may use are under **Content**. Its address, the Live
now list and **Behind a proxy** are under **Network**. A change there works at once. Players see the name when they add
your server, up to 40 characters of it.

Everything else is an environment variable, and the name, the password, who can join, Behind a proxy and update notices
can be one too.
In Compose they go under `environment:`; with `docker run`, each one is an `-e`. Run `docker compose up -d` again to
apply a change. What you set this way wins over the panel's, which then shows it as locked.

| Variable                       | Default                   | Meaning                                                                          |
| ------------------------------ | ------------------------- | -------------------------------------------------------------------------------- |
| `SERVER_NAME`                  | set in the panel          | The name the game shows for your server.                                         |
| `SERVER_PASSWORD`              | set in the panel          | What players type to use your server, 8 to 128 characters (see step 1).          |
| `WHO_CAN_JOIN`                 | set in the panel          | `name`, `code` or `account` (see [Who can join](#who-can-join)).                 |
| `OFFICIAL_SERVICE_URL`         | the official service      | Who confirms accounts and recovery codes. Set it only if you host that too.      |
| `ADMIN_PORT`                   | off                       | The admin panel's port inside the container; `8788` in the files above.          |
| `PORT`                         | `8787`                    | The port inside the container.                                                   |
| `ALLOWED_ORIGINS`              | the game's sites and apps | Which web pages may use the server. Leave it unless you host the game too.       |
| `TRUST_PROXY`                  | set in the panel          | `true` behind your own reverse proxy (see above), `false` when there is none.    |
| `CHECK_FOR_UPDATES`            | set in the panel          | `false` to never look for a new version (see [Update notices](#update-notices)). |
| `MAX_ROOM_PARTICIPANTS`        | `25`                      | People one room holds.                                                           |
| `MAX_ROOM_MESSAGE_BYTES`       | `65536`                   | The largest single room message.                                                 |
| `MAX_ROOM_LOG_BYTES`           | 8 MiB                     | The largest game one table holds.                                                |
| `SEND_BUFFER_BYTES`            | 256 MiB                   | Memory for messages waiting to go out to slow connections, all rooms together.   |
| `ROOMS_PER_IP_PER_DAY`         | `20`                      | Rooms one network address may create in 24 hours.                                |
| `ROOM_LOOKUPS_PER_IP_PER_HOUR` | `60`                      | Room codes one network address may look up in an hour.                           |

**Many players on one network** (a game night, a club, a tournament) share one network address, so raise the last two:
for example `ROOMS_PER_IP_PER_DAY: "200"` and `ROOM_LOOKUPS_PER_IP_PER_HOUR: "1000"`. Every join by code is one lookup.

`MAX_ROOM_PARTICIPANTS`, `ROOMS_PER_IP_PER_DAY` and `ROOM_LOOKUPS_PER_IP_PER_HOUR` can also be set in the panel, on the
Rooms page under **Rules for new rooms**, without a restart. A variable you set wins: the panel shows that number as set
by the variable and can't change it, and the number you saved there counts again once you take the variable out. The panel
takes whole numbers: 2 to 100 people in a room, 1 to 10,000 rooms a day, 1 to 100,000 lookups an hour (a variable is read up to its
first character that isn't a digit and used if that number is above zero, even outside those ranges; otherwise it is
ignored). The two per-network numbers apply from the next call. The number of people applies to rooms opened after the
change: a room that is open keeps the number it opened with, and after a restart every room has the current one.

**When you change the password**, in the panel or with `SERVER_PASSWORD`, everyone is asked for the new one, also players who are in a room at the time; their rooms and seats wait for them. After ten wrong
passwords in 15 minutes, a network address has to wait before it can try again, even with the right one. Players who are
already in are not affected. Behind a proxy, set `TRUST_PROXY` as above, or all players count as one address.

On a server that can be reached from the internet, keep the password the server made, or
choose a long one, such as four or five words.

### Live now

A host can show their room under **Live now** in the game, to everyone who uses your server. Turn **Live now list** off
under **Network**, and no room is listed. Rooms still work with their code or link. It works at once; a host who is in a
room sees their own switch go off the next time they connect. If you turn it on again, the rooms whose hosts had chosen it
are listed again.

A host on your server lists a room without an account. The list has the same search and filters as the official one (mode,
campaign, difficulty, language, build). Rows from your server offer no
**Report** and no **Hide host**: those are for the official server's rooms, where an account lists each room.

**Quick match** works on your server too: it asks your server for the best open room that fits (same build, a free seat,
not started, no password, no host approval of seats, fullest first; campaign rooms only when the player asks for a campaign). With **Live now list** off it finds none.

### Welcome message and mods

Owners find both under **Content** in the panel, and a change works at once.

- **Welcome message**: up to 280 characters, as one line. Everyone who joins a room sees it in the room's chat, marked as
  the server's own words, and only they see it at that moment. Joining again after a lost connection doesn't repeat it.
  While a host has the chat turned off, it isn't shown. It needs version 1.10 of the game or later; older versions leave it
  out. Save an empty message to take it away.
- **Mods in rooms**: **Any mod**, **Only mods I choose**, or **No mods**. This is what a host can turn on under **Allowed
  mods** in the lobby. A mod that isn't allowed is locked there, with the reason, and a host with an older version of the game
  gets a refusal instead. For your own list, search the game's mod store, or type the exact ID of a mod that isn't in it.
  Some mods can't be played without others: adding one from the store adds those too, and the list says so if one is missing.

Mods still download from the mod store, never from your server. A room that already had a mod when you changed the rule
keeps it until its host turns it off. The rule covers rooms with a lobby; a game that is only shared for watching has none.

### Find on home network

A server that runs [without Docker](#without-docker) and is set up for people on your home network shows up in **Play
online**, under **LAN games**, in the desktop and Android apps on that network. **Use** asks for the server's password, and
from then on the player's rooms are on your server, as if they had typed its address. Other devices still type it.

Turn it off with **Find on home network** under **Network**. It can't work in Docker, whose network doesn't pass on the
games' question, nor when `HOST` names one address. Games ask on UDP port 47624: let it through the firewall if the server
doesn't show up, and see [LAN games](lan-games.md#a-room-doesnt-show-up) for what else can be in the way. Anyone on
your network can see the server's name and address this way, but not get in without the password.

### Behind a proxy

With **Behind a proxy** on, the server reads each player's address from the `X-Forwarded-For` header your proxy adds, so
rate limits and blocks count the player and not the proxy. Turn it on only when the proxy is the **only** way to the
players' port. Anyone who can also connect directly could send that header with any address, get around the limits, or get
somebody else blocked.

### Check the address

Once the panel has your address, press **Test the address** under **Network**. The server tries it and shows:

1. Where the **name** leads, for an `https://` address.
2. Whether **HTTPS** works, and when the certificate runs out.
3. Whether **this server** answers there, or something else does.
4. Whether **live connections** get through and stay open.
5. Whether **Behind a proxy** is set the way the connection came in, and whether your proxy says who is connecting.
6. For an address over the internet, whether the players' port also answers without HTTPS. If it does, make sure your router
   or firewall keeps it closed from outside.

**A failure doesn't always mean players can't get in.** The server tries the address from inside, and many home routers
don't let a machine reach its own public address. If a step fails, try the game from a phone on mobile data before
you change anything.

### When all players count as one address

Some Docker setups hide where a connection came from: Docker Desktop on
Windows and macOS, rootless Docker, and Docker's own port proxy (which it uses for `localhost`, for example). The server
then sees Docker's address for everyone, so ten wrong passwords make everybody wait who still has to enter it, and the
room limits are shared: raise them as for a game night. `TRUST_PROXY` alone does not help, as nothing in between passes
the address on. Docker Engine on Linux shows the real addresses, and so does a reverse proxy that sees them itself.

## The admin panel

Besides the settings, the panel shows the open rooms, who is in them, their devices, pings and IP addresses, and how
long the server has been running. It is there when `ADMIN_PORT` is set. Players never need it, so publish it only on the
server's own machine, as the files above do.

**Rooms and chat.** On a room's page you can:

- **Remove** someone. Their seat opens for another player. The dialog also keeps them out of the room, unless you untick
  that, and can block them from the whole server. Removing the host closes the room. In an Epic room, a table whose host
  you remove after the game has started can't go on. Someone who lost their connection stays on the list while they hold
  a seat.
- Take out a line of the **chat**, for everyone. The game tells players that whoever runs the server can read
  the chat.
- **Close** the room. Each player keeps the game as a single-player save.
- **Name** the room, for a table of friends or a group ("Friday night"). The name shows in the panel, in the lobby's
  header and in Live now. Clearing the field takes it away.
- **Lock** the room with a password, or change or remove it. The lock shows beside the name in the lobby and in Live now.
  Only someone new is asked for it: people already in the room stay while they are connected, and the host, a seat holder
  coming back and an Epic table's host never need it.
  It is asked after the server's own password, and it is the room's alone, so give it to players the way you give them
  the room code. Only a room with a code can be named or locked.

  **How the password is checked.** A player's game sends the typed password to the room's door
  (`POST /room/<room id>/door`, over the same address and server password as everything else) and gets back a ticket that
  is good for an hour; the connection to the room carries the ticket, never the password. A ticket is signed with a key
  only that room holds, so the room can check it without any hashing, and the key is replaced whenever the password is
  set, changed or removed: **a password change makes everyone who is not already connected go through the door again**.
  A phone that wakes up or a player whose connection drops reconnects with its ticket for the hour; after that the
  game goes through the door again with the password it remembers, so nobody retypes it. A room with no password hands
  out a ticket too, which opens nothing until a password is set. The room's hash never leaves the room.

  **How guesses are slowed.** The door spends, in this order, a try from the address (a few tries from one connection
  or one IPv6 network, then one every ten seconds), then one from the room (about one a second for the room as a
  whole), then one from the whole server (a burst of forty, then ten a second, shared by every room and by hosts
  changing their room's password in the lobby, so neither can use up a small machine such as a Raspberry Pi). A
  password chosen as a room opens is hashed outside that budget, since opening rooms has its own daily limit, and so is
  one set in the admin panel. A try refused at any step
  is never hashed. A player over their own limit is told they tried too often; when it is the room's or the server's tries
  that are spent (many people guessing at once), the door says the room is busy and how long to wait, and the game waits
  and asks again by itself with a line saying so. On top of that, each address gets the same floor as the server's own
  password: ten wrong passwords in 15 minutes, then a wait, with a wider allowance for a whole IPv6 /48; a right password
  gives its try back. Someone watching from a watch link is not asked in the middle of a game: the refusal ends their
  view, and they open the link again, where they are asked.

**The host can remove people too** (`remove` capability, issue #1598), and keep them out of that one room: the room
stores a hash of their device key (every client sends one), of their seat key when they sent one (a self-hosted room's
guests send none, so this is usually absent), of their server pass's player (when the server asked for a code or an
account) and of their address (as the limits count it, salted with a random salt the room keeps), and refuses a later
`hello` that matches any of them. A match on the address alone spares someone already seated who comes back with their
seat token. A seat whose player dropped out is opened too when its stored key or device key is one kept out. The host's
own address, device key, seat key and pass player are never kept, and the host's token always opens the room. An Epic
table host's token is spared an address match too, never a key's, and a table whose host is kept out loses its host.
Two people kept out from behind one address stay two entries. This is the host's block, one room, up to 50 people; the
panel's block above is yours and covers the whole server. The room server tells each socket's address and pass to the
room, so all of these keys work here.

**Hosts choose too.** The host of a room can name it and set, change or remove its password from the lobby, and a room
without a name shows as "the host's room" to everyone. Only the host does this, and only on a server with an admin
password, as yours is. You can still rename a room or change its password from the panel.

**Every game room needs a password.** On the panel's Rooms page, the **Rules for new rooms** switch makes every new lobby
room open with a password its host chooses, and a host can't take it away. Watch-only rooms, where a solo game is only
streamed to watchers, are not covered. Rooms already open keep what they have: a room
without a password stays open to everyone, though its host can't take away one it has while the rule is on. Turn the
switch off and hosts may again open and unlock rooms. The same card has the three numbers above (people in one room, rooms one network can open
per day, room code lookups per network per hour). Players' games learn of the rule from `/health` (`roomPassword`
is `required` while it is on; `roomPasswords: true` says the server has room passwords, and with them the door), so they ask the host for a password before they open a room.

A block is by IP address (for IPv6, the /64 it is in), so it also keeps out anyone who shares that connection, such as
the rest of a household. If the server asked the player for a recovery code or an account, the block covers that too, from any
address (see [Who can join](#who-can-join) for what it can't stop). If one of them hosts a room, its game stops until you unblock the address; the panel says so
first. **People** lists who is blocked, with **Unblock**. Don't block while
[all players count as one address](#when-all-players-count-as-one-address), or you block everybody. If players reach
your server through a reverse proxy, set `TRUST_PROXY` for the same reason.

If you lose your password, this prints a new one-time password for `admin`:

```sh
docker compose exec room-server node room-server.mjs reset-admin
```

[Without Docker](#without-docker), stop the server and run its start file with `reset-admin` in a terminal, in the folder you unpacked:

- Windows: `cmd /c "Start room server.cmd" reset-admin`
- macOS: `"./Start room server.command" reset-admin`
- Linux: `./start-room-server reset-admin`

To open the panel from another computer, use a VPN or an SSH tunnel (`ssh -L 8788:localhost:8788 your-server`) rather
than putting the port on the internet. If a reverse proxy of yours is the only way to it, set `ADMIN_TRUST_PROXY` to
`true`, so that wrong passwords are counted for each visitor rather than for the proxy. The proxy has to pass on the
`Host` header as the browser sent it, port included (Caddy does; nginx needs `proxy_set_header Host $http_host`), or
signing in is refused. The proxy must also let a 5 MB body through (the background, below): nginx refuses anything over
1 MB unless you set `client_max_body_size 5m;` for the panel.

## Logo and background

An owner can give the server a logo and a background in the admin panel. The game shows them with this server in the
lobby, and the panel's own sign-in page shows them too.

- **Anyone who can reach the server can see them**, with no password, as they can its name: the panel's sign-in
  page shows them before anyone has signed in. Choose pictures you are happy to show anyone. Players' port:
  `/branding/logo/<id>` and `/branding/background/<id>`; the panel's sign-in page gets them from the admin port.
- Pick a PNG, JPEG or WebP of **up to 20 MB**, under Settings or during the setup. The panel shrinks it in your browser
  (the logo to fit 512 by 512, the background 1920 by 1080) and takes out what a camera wrote in it, such as where a
  photo was taken. The server itself takes up to 1 MB for the logo and 5 MB for the background.
- They are two files in the data folder, `branding-logo` and `branding-background`, and nothing else records them. A change
  works at once and survives a restart. A file that is not a PNG, JPEG or WebP, is animated or is too large is ignored
  rather than stopping the server.
- Only owners can change or remove them, and each change is in the panel's log.

A LAN game's server and the official service have none.

## Not on a self-hosted server yet

Another player taking over when the host leaves (`docs/host-migration.md`) works on the official server only. On yours,
the game waits for the host to come back; if the host closes the room, each player keeps the game as a single-player
save.

## Back up and update

### Back up the rooms from the panel

The panel's **Content** page (owners only) lists the rooms the server stores, with when each was last used and its size,
and backs them up while people play.

- **Back up every day** is off at first. When it is on, the server makes a backup at 09:00 by its own clock (`TZ` sets the
  time zone in Docker), or as it starts if it was off then. A day with no room open makes none.
  Once on, it goes on even when the server is started without `ADMIN_PORT`.
- **Backups to keep** is 7 at first, from 1 to 30, and counts the daily ones and your own together. A new backup removes
  the oldest past that number.
- **Back up now** makes one at once, and **Download** gives you the file. Backups are kept in the `backups` folder of the data
  volume, so download one now and then: a copy on the same disk doesn't help when the disk is lost.
- **Restore from a file** puts every room back as it was in that backup. **It replaces every room on the server.** It first
  names the rooms it would erase and asks, and a room opened after you were asked stops it until you have read the list
  again. Everyone connected is cut off, and the game reconnects those whose room is in the backup. Nothing is erased
  unless the whole backup could be put in place. A game that its host still has open on their device goes on from where the
  host is, not from the backup: the host's game sends the room what it is missing. A Competitive game that started after
  the backup can't: end it and start again in the room.

A backup holds the rooms with their games and chat. A room's own password is in it as a hash only, so a locked room is
still locked afterwards. It does not hold the panel's admins, the server's password, its settings, or who is blocked.
Rooms whose data is damaged are left out, and the page names them. No network address is in it, so after a restore
someone a host kept out is known only by their device and seat, and could come back from a new device on the same network. Chat stays in a backup after its room has closed, so treat the files as private.

A backup can be restored on any room server, so this is also how the rooms move to another machine: install the server
there, open its panel and restore the file. The server has to be the same version as the one that made the backup, or a
newer one. Everyone enters the new server's password.

Each player's device keeps its place in a room by the server's address: a host's for 12 hours after they last played, a
seat for 7 days. So give the new machine the address the old one had, and restore soon. Later, or at another address, the
rooms, their chat and their games are there, but a host doesn't come back as the host, or a player to their seat. The
times hold for a restore on the same server too.

A file that is damaged or cut short is refused. A server can't tell who made or changed a file, so restore only backups
you trust.

If a reverse proxy stands in front of the panel, it has to let a body as large as the backup through (nginx:
`client_max_body_size`). An upload is given an hour. Backups
and restores stop before they fill the server's disk.

### Copy everything

Everything the server keeps is in the `room-data` volume: the rooms (`rooms.sqlite`), the password and the key behind every
player's sign-in (`access.json`), the name, the address, who can join and the server's ID (`settings.json`), the panel's admins (`admin.sqlite`), the backups and their settings (`backups` and `backups.json`), and the logo and background (`branding-logo`, `branding-background`). Copy all of it while the server is stopped:

```sh
docker compose stop room-server
docker run --rm -v <project>_room-data:/data -v "$PWD/room-backup":/backup alpine cp -a /data/. /backup/
docker compose start room-server
```

Players get their IDs from the server's ID. If `settings.json` is lost, the server makes a new one, and blocks then cover
addresses only.

Keep the copy private, since it holds the password. A server that starts without `access.json` makes a new key, and a new
password if you did not set `SERVER_PASSWORD`, so everyone has to enter the password again.

To update, run these two in the folder with your `docker-compose.yml`. Rooms open at the time are kept.

```sh
docker compose pull
docker compose up -d
```

If the file names a version (`:1.7.0`) instead of `latest`, change it there first.

If you started it with `docker run`, pull the image, remove the container (`docker rm -f mc-room-server`) and run the same
`docker run` line again. The volume keeps your rooms and settings.

[Without Docker](#without-docker), everything is in the data folder instead: stop the server and copy that folder. To
update, stop the server, unpack the new download and start that one. It finds the same data, and you can delete the old
folder.

### Update notices

The admin panel's Overview tells owners when a new version is out, with the commands above and a link to what is new. The
panel never installs anything itself. The version your server runs is under **Settings**.

To know, the server asks GitHub for the game's latest release when it starts and every 12 hours after that, or sooner
when GitHub could not be reached. It sends nothing about your server or its players, though GitHub sees the address the
question comes from, as any website does. It asks only while the admin panel is on (`ADMIN_PORT`), and never when it runs
straight from the source code or is a pre-release such as `1.9.0-dev`. A server you build yourself counts as the release
its `package.json` names. A server with no internet runs as usual and shows no notice.

To stop it, turn off **Tell me when a new version is out** under **Settings**, or set `CHECK_FOR_UPDATES: "false"`, which
wins over the panel. Moderators don't see the notice.

## What the server's owner can see

The room server relays the game between players and keeps each table's game log so people can rejoin and watch. Whoever
runs the server can read those logs, the player names and the chat in the SQLite file and in memory. Play on a server
run by someone you trust, the same as you would with any game server.
