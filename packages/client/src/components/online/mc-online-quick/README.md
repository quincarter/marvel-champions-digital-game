# mc-online-quick

`<mc-online-quick>`

The Quick match block of Play online (#1599): a line, the "Quick match" button (focus stop `quick`) and, while it is open, the
form: a scenario search with its matches as chips (stop `quick-search`, chips `quick:scenario:<id|any>`), the difficulty chips
(`quick:difficulty:<value|any>`), the mode chips (`quick:kind:<value|any>`), the picks in words and "Find a seat" (stop
`quick-go`). While a seat is looked for the form gives way to "Looking for a seat..." and Cancel (stop `quick-cancel`).

| Property | Type               | Notes                                |
| -------- | ------------------ | ------------------------------------ |
| `model`  | `OnlineQuickModel` | Everything shown, already translated |

| Event       | Detail                                                                                                                   |
| ----------- | ------------------------------------------------------------------------------------------------------------------------ |
| `mc-online` | `quick-open`, `quick-query { text }`, `quick-pick { pick, value }`, `quick-go`, `quick-cancel` (the chip's own `action`) |

Needs `@mc/ui` defined (`mc-chip`, `mc-search-bar`). The page imports `mc-online-quick/mc-online-quick` once.
