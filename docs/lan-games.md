# LAN games

Play together on one network, with no internet, no account and no password ([issue #956](https://github.com/quincarter/marvel-champions-digital-game/issues/956)).

## Playing

1. One player opens **Play online** in the desktop app (Windows, macOS or Linux) and presses **Host on this network**.
2. The others, on the same network, open **Play online** in the desktop or Android app. The room is in their **LAN games**
   by itself; **Join** gets in. Typing the room's code there works too.
3. Anyone else joins by the room's link: **Copy link**, or **QR code** for a phone to scan. The link opens the game's
   website in Chrome or Edge, which asks to use the local network: press **Allow**.

The first time, the host's firewall may ask whether to allow **Node.js** or **marvel-champions-node** on private networks.
Allow it, or nobody can reach the room. On Android 17 and later the game asks to use the local network: press **Look for
LAN games** and allow it.

Everyone needs the same version of the game. The room lives in the host's app: closing the app, or the room, ends it for
everyone, and each player keeps their copy of the game to go on with in single player.

| Where                        | Host | LAN games list | Join by link |
| ---------------------------- | ---- | -------------- | ------------ |
| Windows, macOS and Linux app | Yes  | Yes            | Yes          |
| Android app                  | No   | Yes            | Yes          |
| iPhone and iPad app          | No   | No             | Not tested   |
| Website in Chrome or Edge    | No   | No             | Yes          |
| Website in Firefox or Safari | No   | No             | No           |

The same table is in the game (`packages/client/src/view/lan-support-table.ts`) and on the docs site
([LAN games](https://docs.champions-digital-game.com/online/lan-games/), English and Spanish): change all three together.

The apps need no internet. The website has to load first, so a browser needs it at least for that.

Firefox (154) and Safari block a secure page from any server without a certificate, which a LAN game's never has, and do
not ask the player. Every browser on an iPhone is Safari underneath, Chrome too.

### A room doesn't show up

- Check that both devices are on the same network. A guest Wi-Fi often keeps its devices apart.
- On the host, let `marvel-champions-node` through the firewall for private networks (TCP port 8790 and UDP port 47624).
- A VPN on either device may take the traffic away from the network: turn it off.
- Some networks carry no broadcasts. Paste the host's link (**Copy link** in the room) in the code field instead.
- In Chrome or Edge, if you once pressed **Block**: click the icon beside the address, and allow the local network there.

## How it works

- **The server** is the [room server](self-hosted-room-server.md) in LAN mode (`packages/room-server/src/lan-server.ts`): no
  password, every room listed, rooms kept in memory, and connections from outside private networks dropped. A server started
  from the command line or the Docker image still always has a password.
- **The desktop app** ships that server and a Node.js runtime (`scripts/lan-sidecar.mjs`), starts them when a player hosts
  (`packages/client/src-tauri/src/lan.rs`) and stops them when the host leaves the room or the app closes.
- **Finding games:** a game broadcasts a short UDP question to port 47624 every two seconds while Play online is open, and
  each LAN server answers with its port (`packages/sync-worker/src/lan-protocol.ts`). Then it lists that server's rooms over
  the same live socket Live now uses. Android asks through `LanDiscoveryPlugin.java`.
- **A self-hosted server** set up for a home network answers the same question as `mc-home` rather than `mc-lan`
  ([Find on home network](self-hosted-room-server.md#find-on-home-network)). It is listed as a server, not as rooms, and
  **Use** saves it after its password. Games from before that leave it out. Both can run on one computer: they share the port.
- **The saved room server** never changes: a LAN room uses its own server for that room alone.
