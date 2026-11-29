# Campaign Aftermath (page)

`<mc-aftermath-page>`

The whole Aftermath screen as one element that only composes (`components/aftermath/`): the fold status, the story panel beside every hero's column (or the collection picker) over the ink bar, and the comic summary of a page-based box.

## Properties

| Name    | What it is                                           |
| ------- | ---------------------------------------------------- |
| `model` | `AftermathPageModel` (`mc-aftermath-page.types.ts`). |
| `phone` | Reflected from the model.                            |

## Events

- `mc-aftermath`: an `AftermathEvent`, from any part.

## Files

- `mc-aftermath-page.ts`, `mc-aftermath-page.styles.ts`, `mc-aftermath-page.types.ts`
- `__tests__/`: the tests
