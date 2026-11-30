# Campaign Roster (page)

`<mc-roster-page>`

The whole Roster screen as one element that only composes (`components/roster/`): the faded box art, the ink top bar, the banner, the Team-Up strip, the seats, the note, the action bar and the seat's deck picker.

## Properties

| Name    | What it is                                                        |
| ------- | ----------------------------------------------------------------- |
| `model` | `RosterPageModel` (`mc-roster-page.types.ts`).                    |
| `phone` | Reflected from the model: tighter gutters and a 2 by 2 seat grid. |

## Events

- `mc-roster`: a `RosterEvent` (`back`, `cta`, `seat`, `pick`, `close-picker`, `remove-seat`, `search`, `inspect`), from any part.

## Files

- `mc-roster-page.ts`: the element (registered inline: it loads once)
- `mc-roster-page.styles.ts`: the stylesheet
- `mc-roster-page.types.ts`: the model
- `../responsive.styles.ts`: the gutters and bar height the phone attribute switches
- `__tests__/`: the tests
