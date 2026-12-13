# mc-online-live

`<mc-online-live>`

Play online's "Live now" panel: this device's recent rooms and the public ones, one `mc-list-row` each with a Rejoin /
Join / Watch button in the row's `trailing` slot; or two lines saying there are no rooms yet. Each button is the focus
stop `live:<code>:<action>`, with the server on the end when both servers are listed. On a self-hosted server a switch
above the rows (`live-both`) lists the official server's rooms too, and each row then
wears a badge: Official or Self-hosted.

| Property | Type            | Notes                                                                                                                   |
| -------- | --------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `model`  | OnlineLiveModel | heading, `ping` (a small line under the heading, nothing when null), `both` (the switch, or null), rows, the empty note |

| Event       | Detail                                                                                          |
| ----------- | ----------------------------------------------------------------------------------------------- |
| `mc-online` | `{ type: "live", target, server }` (`server` only when both are listed), `{ type: "both", on }` |

Needs `@mc/ui` defined (`mc-section-header`, `mc-list-row`, `mc-chip`, `mc-empty-state`). The parent imports
`mc-online-live/mc-online-live` once.

## LAN games (#956)

A second instance, given a second model, is the "LAN games" list. A row with `url` is a LAN row: stop
`lan:<code>:<action>:<url>`, event `{ type: "lan", target, url }`. A model with `look` shows its line and the chip
`lan-look` (`{ type: "lan-look" }`) in place of the rows.
