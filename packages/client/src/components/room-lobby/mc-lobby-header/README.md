# mc-lobby-header

The room lobby's top bar (`mc-top-bar`: Leave with its glyph, the title, the player's role) and the ink code strip under it:
the room code, Copy link, the host's Live now toggle when the strip has room, the ping line (`model.ping`, small text under the code, nothing when null) and the connection line.

| Property  | Type               | Notes                        |
| --------- | ------------------ | ---------------------------- |
| `model`   | `LobbyHeaderModel` | `hidden` hides it (keyboard) |
| `compact` | `boolean` (attr)   | a phone's smaller bar        |

| Event           | Detail                                                                   |
| --------------- | ------------------------------------------------------------------------ |
| `mc-room-lobby` | `{ type: "leave" }`, `{ type: "copy-link" }`, `{ type: "setting", key }` |

On a self-hosted server with its own branding (`model.branding`, #1454) the strip also holds `mc-lobby-brand`: left of the code
when the strip is wider than 800 px, a row of its own above it when narrower.

Stops, in DOM order: `back`, `branding`, `copy`, `lan-qr` (a LAN room), `listed`.

On a short screen (height 480 px or less) the mark is a 36 px logo and a one-line name in the strip's one row (`short` in the model), and the button is in the settings panel.
