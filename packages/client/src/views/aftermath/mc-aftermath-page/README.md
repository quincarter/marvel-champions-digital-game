# Campaign Aftermath (page)

`<mc-aftermath-page>`

The whole Aftermath screen as one element that only composes (`components/aftermath/`): the fold status, the story panel beside every hero's column (or the collection picker) over the ink bar, the comic summary of a page-based box, and the recap of what went in the log. A campaign with a signature moment (`model.moment`, `components/campaign/moments/`) shows it above them; on a short phone layout (a phone held sideways) it also goes above the story panel (the story comes after it in the markup), so it is not played unseen below it.

## Properties

| Name       | What it is                                                 |
| ---------- | ---------------------------------------------------------- |
| `model`    | `AftermathPageModel` (`mc-aftermath-page.types.ts`).       |
| `phone`    | Reflected from the model.                                  |
| `entering` | Set while an entrance plays: `question`, `log` or `comic`. |

## Events

- `mc-aftermath`: an `AftermathEvent`, from any part.
- `mc-aftermath-rendered`: the controls sit where they will stay (once an entrance is over).

## Files

- `mc-aftermath-page.ts`, `mc-aftermath-page.styles.ts`, `mc-aftermath-page.types.ts`
- `__tests__/`: the tests
