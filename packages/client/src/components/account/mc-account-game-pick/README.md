# mc-account-game-pick

`<mc-account-game-pick>`: a save file's games as a scrolling checklist of `mc-check-row`s (#1159), with Select all and
none above and Add and Cancel below. A game already here is shown, unticked and inert.

| Property | Type                   | Notes                            |
| -------- | ---------------------- | -------------------------------- |
| `model`  | `AccountGamePickModel` | `shared/account-models.types.ts` |

`scroller` is the list's scrolling box. Events: `mc-account` with `pick-toggle` (`id`), `pick-all` (`all`), `pick-add`
or `pick-cancel`. No slots or parts. Focus stops: `pick-all`, `pick-none`, `pick:<id>`, `pick-add`, `pick-cancel`.
