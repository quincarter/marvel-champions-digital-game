# mc-admin-welcome

The welcome message on the Content page (#1454): what everyone who joins a room is told once in its chat. "Save message"
stays off while nothing differs from what the server holds, and saving an empty field takes the message away.

## Properties

| Property | Type        | Meaning                                                                                               |
| -------- | ----------- | ----------------------------------------------------------------------------------------------------- |
| `value`  | `string`    | The message as the server holds it, or `""`.                                                          |
| `state`  | `FormState` | `busy` turns the button off; `field` `"welcome"` with `error` or `done` is said under the text field. |

## Events

- `mc-admin-welcome-save`: `{ text }`, as typed. The worker tidies it and checks its length.
