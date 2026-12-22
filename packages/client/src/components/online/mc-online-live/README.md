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

A row with an `action` says that instead: a self-hosted room server found on the network (#1454), stop
`lan-server:<url>`, event `{ type: "lan-server", url }`.

## Search, filters and row menu (#1598)

A model with `filters` draws, between the switch and the rows: an `mc-search-bar` (stop `live-search`, each input says
`{ type: "live-query", text }`), the "Filters" chip (`live-filters`, selected while open) and, when `clear` is set, the
"Clear filters" chip (`live-clear`); while `toggle.open`, each group (its label, then its chips, stop = `chip.key`,
wrapping); then the `note` line. Each chip says its own `action`.

A row with `menu` gets a second trailing chip "⋯" (stop `<row key>:menu`, accessible name `model.moreLabel` or "More").
Its press says `{ type: "live-menu-toggle", row }`; the element keeps no menu state: the row's `open` draws the items
inline under it (one chip per item, stop `item.key`, says `item.action`). The online store owns which menu is open (one at
a time): it closes after an item is pressed, on Escape or B (the route) and when the row leaves the list. A model with
`emptyAction` draws that chip (`live-empty-show`) under the empty note. A row with `hidden` is dimmed
(`data-hidden` on its `.entry`). The route walks `live-search`, `live-filters`, `live-clear` and the filter chips after
`live-both` and before the rows.
