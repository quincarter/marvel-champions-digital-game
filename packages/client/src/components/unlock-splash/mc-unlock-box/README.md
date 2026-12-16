# mc-unlock-box

A campaign box drawn as a comic prop for the unlock splash: its cover on the front, a flap across the top, shut by a wax seal in two halves. The stage says what it is doing; the element decides nothing.

| Property  | Type             | Meaning                                                         |
| --------- | ---------------- | --------------------------------------------------------------- |
| `box`     | `UnlockBoxModel` | Name, volume label and cover picture (null draws an ink cover). |
| `kicker`  | `string`         | "New campaign", over the name.                                  |
| `stage`   | `number`         | `UNLOCK_STAGE`: 0 sealed, 1 seal cracked, 2 and up open.        |
| `compact` | boolean attr     | A smaller, secondary box (a second box the win opens).          |
| `calm`    | boolean attr     | Reduced motion: no animation or transition.                     |

Reflected: `state` (`sealed` / `cracked` / `open`). Parts: none. No events, no slots.
