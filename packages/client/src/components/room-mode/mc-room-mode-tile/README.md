# mc-room-mode-tile

`<mc-room-mode-tile>`

One box of the room host's game mode picker (Standard, Epic, Competitive): villain art (two split by "VS"), a halftone into
the title band with the tagline, and when picked a red frame plus a check flag. It is an `mc-press-card` with the focus
stop `mode:<id>`.

| Property | Type              | Notes                                                 |
| -------- | ----------------- | ----------------------------------------------------- |
| `model`  | RoomModeTileModel | mode, title, tagline, art URLs, picked, the flag mark |

| Event          | Detail                                                                               |
| -------------- | ------------------------------------------------------------------------------------ |
| `mc-room-mode` | `{ type: "pick", mode }`; `{ type: "over", mode }` for a resting mouse (never touch) |

Needs `@mc/ui` defined (`mc-press-card`).
