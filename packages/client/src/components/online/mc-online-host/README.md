# mc-online-host

`<mc-online-host>`

The "Host a room" block of Play online: a line saying what hosting does and the big red button (the focus stop `host`).

| Property    | Type    | Notes                                                               |
| ----------- | ------- | ------------------------------------------------------------------- |
| `detail`    | string  | The paragraph, already translated                                   |
| `label`     | string  | The button's words ("Connecting..." while open)                     |
| `disabled`  | boolean | The buttons are inert (a room is opening)                           |
| `lanDetail` | string  | The LAN line (#956), already translated                             |
| `lanLabel`  | string  | "Host on this network"; empty draws no LAN button (stop `host-lan`) |

| Event       | Detail                                     |
| ----------- | ------------------------------------------ |
| `mc-online` | `{ type: "host" }`, `{ type: "host-lan" }` |

Needs `@mc/ui` defined (`mc-chip`). The parent imports `mc-online-host/mc-online-host` once.
