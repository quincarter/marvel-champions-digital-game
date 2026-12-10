# mc-online-live

`<mc-online-live>`

Play online's "Live now" panel: this device's recent rooms and the public ones, one `mc-list-row` each with a Rejoin /
Join / Watch button in the row's `trailing` slot; or two lines saying there are no rooms yet. Each button is the focus
stop `live:<code>:<action>`.

| Property | Type            | Notes                                                                                     |
| -------- | --------------- | ----------------------------------------------------------------------------------------- |
| `model`  | OnlineLiveModel | heading, `ping` (a small line under the heading, nothing when null), rows, the empty note |

| Event       | Detail                     |
| ----------- | -------------------------- |
| `mc-online` | `{ type: "live", target }` |

Needs `@mc/ui` defined (`mc-section-header`, `mc-list-row`, `mc-chip`, `mc-empty-state`). The parent imports
`mc-online-live/mc-online-live` once.
