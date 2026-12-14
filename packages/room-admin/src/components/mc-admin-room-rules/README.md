# mc-admin-room-rules

The rules new rooms start with (#1454), on the Rooms page, for owners. For now one: every room needs a password, which
hosts choose when they open a room. The switch shows the change and "Save rules" sends it. Rooms already open keep
theirs.

## Properties

| Property | Type            | Meaning                                                                                  |
| -------- | --------------- | ---------------------------------------------------------------------------------------- |
| `view`   | `RoomRulesView` | The words and the rule as the server holds it.                                           |
| `state`  | `FormState`     | `busy` turns the button off; `field` `"roomRules"` with `error` and `done` speak for it. |

## Events

- `mc-admin-rules-save`: `{ roomsNeedPassword: boolean }`.
