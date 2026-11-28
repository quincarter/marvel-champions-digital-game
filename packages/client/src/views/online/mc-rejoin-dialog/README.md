# mc-rejoin-dialog

`<mc-rejoin-dialog>`

"Rejoining room ABC123..." and "Resuming your game...": the small sheet shown while a refreshed page reconnects to its room
or loads its save. One line and Cancel. Mounted as an overlay by `scenes/rejoin.ts`.

| Property | Type              | Notes                                         |
| -------- | ----------------- | --------------------------------------------- |
| `model`  | RejoinDialogModel | title, line, the Cancel words and its glyph   |

| Event       | Detail               |
| ----------- | -------------------- |
| `mc-rejoin` | `{ type: "cancel" }` |

Focus stop: `cancel`.

Needs `@mc/ui` defined (`mc-dialog`, `mc-popup-button`).
