# Frozen deck (page)

`<mc-frozen-deck-page>`

The read-only summary an Expert campaign shows in place of the deck builder once the freeze has locked a seat's deck: the freeze banner, the breakdown, what is still open, and THE MARKET beside Done (`components/frozen-deck/`).

## Properties

| Name    | What it is                                                              |
| ------- | ----------------------------------------------------------------------- |
| `model` | `FrozenDeckPageModel` (`components/frozen-deck/frozen-deck.types.ts`).  |
| `phone` | Reflected from the model: tighter gutters, two buttons across the bar.  |
| `wide`  | Reflected from the model: the breakdown and the open list side by side. |

## Events

- `mc-frozen-deck`: a `FrozenDeckEvent` (`back`, `done`, `market`, `retry`).

## Files

- `mc-frozen-deck-page.ts`: the element (registered inline: it loads once)
- `mc-frozen-deck-page.styles.ts`: the stylesheet
- `__tests__/`: the tests
