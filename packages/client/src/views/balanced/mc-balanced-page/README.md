# Campaign Balanced (page)

`<mc-balanced-page>`

The prompt a Galaxy's Most Wanted run shows before the Roster: the two mode cards, the credit, the coloured pane for the option picked, and Continue (`components/balanced/`).

## Properties

| Name    | What it is                                                     |
| ------- | -------------------------------------------------------------- |
| `model` | `BalancedPageModel` (`components/balanced/balanced.types.ts`). |
| `phone` | Reflected from the model: tighter gutters.                     |
| `split` | Reflected from the model: the pane beside the choice.          |

## Events

- `mc-balanced`: a `BalancedEvent` (`back`, `mode`, `toggle`, `credit`, `continue`).

## Files

- `mc-balanced-page.ts`: the element (registered inline: it loads once)
- `mc-balanced-page.styles.ts`: the stylesheet
- `__tests__/`: the tests
