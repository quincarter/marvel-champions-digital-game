# mc-seat-move-dialog

`<mc-seat-move-dialog>`

The claim code a seat holder shows to move its seat to another device (#886, `docs/seat-moves.md`): the code as `ROOM-CLAIM`
in the mono face, a QR code of the link, a countdown the element ticks itself, the notes, and the buttons it is given. Also
the notice a device gets about its seat (moved, playing elsewhere, a problem, moving). Mounted as an overlay by
`scenes/seat-move.ts`; the model is built by `scenes/seat-move-page-model.ts`. The body scrolls when it outgrows the screen.

| Property | Type                | Notes                                                       |
| -------- | ------------------- | ----------------------------------------------------------- |
| `model`  | SeatMoveDialogModel | title, lines, code, status, notes, buttons and their glyphs |

A code with `until: null` never runs out and has no countdown: a LAN room's code and link (#956, `sheet: "lan"`).

| Event          | Detail                                                                                         |
| -------------- | ---------------------------------------------------------------------------------------------- |
| `mc-seat-move` | `{ type: "press", key }` (`copy`, `again`, `close`, `claim`, `watch`) or `{ type: "dismiss" }` |

Focus stops: one per button, by key.

Needs `@mc/ui` defined (`mc-dialog`, `mc-popup-button`, `mc-qr-code`).
