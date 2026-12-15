# mc-admin-room-rules

The rules new rooms start with (#1454), on the Rooms page, for owners: whether every room needs a password (hosts choose
it when they open a room), and three numbers: people in one room, rooms one network can open per day, room code lookups
per network per hour. Nothing is sent until "Save rules", which sends the switch and the numbers together and stays off
while nothing differs from what the server holds. A number the environment sets is shown disabled, with what sets it.
Rooms already open keep theirs.

## Properties

| Property | Type            | Meaning                                                                                                                         |
| -------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `view`   | `RoomRulesView` | The words, the switch and the numbers (`limits`) as the server holds them.                                                      |
| `state`  | `FormState`     | `busy` turns the button off; `field` `"roomRules"` (or a number's key) with `error` and `done` speak for the switch or number. |

## Events

- `mc-admin-rules-save`: `{ roomsNeedPassword: boolean, limits }`, `limits` being the typed text of each number that changed
  (never a locked one); the worker reads and checks it.

## Test ids

`[data-key="maxRoomParticipants" | "roomsPerIpPerDay" | "roomLookupsPerIpPerHour"]` on each number's `mc-text-field`;
`.limit` rows; `.error[role=alert]` under a refused number.
