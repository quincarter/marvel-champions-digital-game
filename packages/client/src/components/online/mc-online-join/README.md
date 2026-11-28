# mc-online-join

`<mc-online-join>`

The "Join a room" block of Play online: a line, the room-code field (the focus stop `code`) and the Join button (`join`).
The field is an `mc-text-field` that submits on Enter; it never holds text the scene did not accept (the scene tidies a
pasted link and calls `restoreValue` on the field).

| Property      | Type    | Notes                                  |
| ------------- | ------- | -------------------------------------- |
| `detail`      | string  | The paragraph, already translated      |
| `value`       | string  | The code as the scene accepted it      |
| `placeholder` | string  | What the empty field says              |
| `go-label`    | string  | The button's words                     |
| `disabled`    | boolean | The button and Enter do nothing        |

| Event       | Detail                                        |
| ----------- | --------------------------------------------- |
| `mc-online` | `{ type: "code", text }` or `{ type: "join" }` |

Needs `@mc/ui` defined (`mc-text-field`, `mc-chip`). The parent imports `mc-online-join/mc-online-join` once.
