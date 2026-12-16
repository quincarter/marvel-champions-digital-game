# mc-unlock-actions

The splash's foot. While the reveal plays it is one control, "Press to skip" (`data-stop="skip"`); at the end it is "Continue to <box> ▸" (`continue`, left out when the win opens no box) and "Back to the saga" (`back`).

| Property | Type                 | Meaning                                                |
| -------- | -------------------- | ------------------------------------------------------ |
| `model`  | `UnlockActionsModel` | The three labels and the key glyph.                    |
| `done`   | boolean attr         | The reveal is over: Continue and Back instead of skip. |

Events: `mc-unlock-splash` with `detail` an `UnlockSplashEvent` (`skip`, `continue`, `back`).
