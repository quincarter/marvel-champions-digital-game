# mc-lan-support-dialog

`<mc-lan-support-dialog>`

"LAN games: what works where" (#956), opened from Play online on every platform. An `mc-dialog` with one line on what a LAN game needs
(no internet, account or password; the same network and game version), a table of the platforms (`th scope` heads, a row
per platform, Host / Finds games / Joins by link as the words Yes, No or Not tested), two notes and the buttons it is given
(Full guide, Close). Mounted as an overlay by `scenes/lan-support.ts`; the rows are `view/lan-support-table.ts`, kept in
step with `docs/lan-games.md`. The body scrolls when it outgrows the screen; the buttons stay put.

| Property | Type                  | Notes                                                  |
| -------- | --------------------- | ------------------------------------------------------ |
| `model`  | LanSupportDialogModel | title, intro, columns, rows, notes, buttons and glyphs |

| Event            | Detail                                                               |
| ---------------- | -------------------------------------------------------------------- |
| `mc-lan-support` | `{ type: "press", key }` (`guide`, `close`) or `{ type: "dismiss" }` |

Focus stops: one per button, by key (`guide`, `close`).

Needs `@mc/ui` defined (`mc-dialog`, `mc-popup-button`).
