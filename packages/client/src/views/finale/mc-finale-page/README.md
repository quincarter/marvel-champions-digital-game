# Campaign Finale (page)

`<mc-finale-page>`

The campaign's last page: the comic grid beside the copy, or a page spread over the copy band (`components/finale/`).

## Properties

| Name     | What it is                                               |
| -------- | -------------------------------------------------------- |
| `model`  | `FinalePageModel` (`components/finale/finale.types.ts`). |
| `phone`  | Reflected from the model: stacked, scrolling.            |
| `spread` | Reflected from the model: a page spread, not the grid.   |

## Events

- `mc-finale`: a `FinaleEvent` (`primary`, `reread`, `page`, `back`, `retry`).

## Files

- `mc-finale-page.ts`: the element (registered inline: it loads once)
- `mc-finale-page.styles.ts`: the stylesheet
- `__tests__/`: the tests
