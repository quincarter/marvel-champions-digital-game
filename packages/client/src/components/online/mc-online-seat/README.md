# mc-online-seat

`<mc-online-seat>`

The "You have a seat in room ABC123" card of Play online (#886): the player's seat from another of their devices, and the
Continue here button (the focus stop `continue`). Drawn first in the controls panel, only when the page model has a seat.

| Property   | Type    | Notes                                       |
| ---------- | ------- | ------------------------------------------- |
| `heading`  | string  | The title with the code, already translated |
| `detail`   | string  | The paragraph, already translated           |
| `label`    | string  | The button's words                          |
| `target`   | string  | The room's plain 6-character code           |
| `disabled` | boolean | The button is inert (a room is opening)     |

| Event       | Detail                               |
| ----------- | ------------------------------------ |
| `mc-online` | `{ type: "continue", target: code }` |

Needs `@mc/ui` defined (`mc-chip`). The parent imports `mc-online-seat/mc-online-seat` once.
