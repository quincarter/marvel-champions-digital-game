# mc-online-host

`<mc-online-host>`

The "Host a room" block of Play online: a line saying what hosting does and the big red button (the focus stop `host`).

| Property   | Type    | Notes                                           |
| ---------- | ------- | ----------------------------------------------- |
| `detail`   | string  | The paragraph, already translated               |
| `label`    | string  | The button's words ("Connecting..." while open) |
| `disabled` | boolean | The button is inert (a room is opening)         |

| Event       | Detail             |
| ----------- | ------------------ |
| `mc-online` | `{ type: "host" }` |

Needs `@mc/ui` defined (`mc-chip`). The parent imports `mc-online-host/mc-online-host` once.
