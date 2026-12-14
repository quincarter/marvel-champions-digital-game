# mc-admin-room-access

A room's name and its password (#1454), each in a panel of its own, on the room page. It reports the change asked for;
the worker checks it, sends `PATCH /api/rooms/<id>` and says what came of it through `state`.

## Properties

| Property   | Attribute  | Type        | Meaning                                                                                 |
| ---------- | ---------- | ----------- | --------------------------------------------------------------------------------------- |
| `name`     | `name`     | `string`    | The room's name, or `""`.                                                               |
| `fallback` | `fallback` | `string`    | What an unnamed room shows as its name ("Priya's room"); the empty name field says it.  |
| `locked`   | `locked`   | `boolean`   | Joining asks for the room's password.                                                   |
| `state`    |            | `FormState` | `busy` turns the buttons off; `field`, `error` and `done` speak for the form last sent. |

## Events

- `mc-admin-room-change`: `{ name }` or `{ password }`; `null` takes the name or the password away.

The password field is plain text on purpose: it is a table password the admin tells their players, not a credential, and
they need to see what they typed.
