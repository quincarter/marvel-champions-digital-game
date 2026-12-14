# mc-admin-branding

The server's logo and background as two `mc-admin-picture` rows, with the note about what may be uploaded and who sees
it. It sends nothing itself: the events of its rows bubble to the page, which sends them to the worker.

## Properties

| Property   | Type                  | Meaning                                     |
| ---------- | --------------------- | ------------------------------------------- |
| `branding` | `RoomBranding`        | The ids of the pictures the server has.     |
| `name`     | `string`              | The server's name, for the logo's initials. |
| `state`    | `FormState`           | Passed to each row.                         |
| `work`     | `PictureWork \| null` | What is being done now, passed to each row. |

## Events

`mc-admin-picture-pick` and `mc-admin-picture-remove`, from the rows (see `mc-admin-picture`).
