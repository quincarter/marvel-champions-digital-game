# Campaign Rewind (page)

`<mc-rewind-page>`

The villain's taunt after a lost issue and the ways forward: the torn photo, and the sheet with Rewind, Same hands, Edit decks and Shelve (`components/rewind/`).

## Properties

| Name       | What it is                                                                |
| ---------- | ------------------------------------------------------------------------- |
| `model`    | `RewindPageModel` (`components/rewind/rewind.types.ts`).                  |
| `phone`    | Reflected from the model: stacked, tighter gutters.                       |
| `lost`     | Reflected: the page behind the villain is black and white.                |
| `entering` | Set while an entrance plays: `tear` right after a loss, `back` otherwise. |

## Events

- `mc-rewind`: a `RewindEvent` (`rewind`, `same-hands`, `edit-decks`, `saga`, `back`, `retry`).
- `mc-rewind-rendered`: the controls sit where they will stay (after a render, and once an entrance is over).

## Files

- `mc-rewind-page.ts`: the element (registered inline: it loads once)
- `mc-rewind-page.styles.ts`: the stylesheet
- `__tests__/`: the tests
