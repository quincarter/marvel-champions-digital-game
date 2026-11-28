# mc-online-name-row

`<mc-online-name-row>`

"Playing as {name}" with a Change name button (or "Your name" with "Set a name" while none is set) at the head of Play
online's controls. The button is the focus stop `name`.

| Property       | Type    | Notes                                   |
| -------------- | ------- | --------------------------------------- |
| `label`        | string  | The line, already translated            |
| `change-label` | string  | The button's words                      |
| `disabled`     | boolean | The button is inert (a room is opening) |

| Event       | Detail             |
| ----------- | ------------------ |
| `mc-online` | `{ type: "name" }` |

Needs `@mc/ui` defined (`mc-chip`). The parent imports `mc-online-name-row/mc-online-name-row` once.
