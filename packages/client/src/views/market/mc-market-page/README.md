# Campaign Market (page)

`<mc-market-page>`

The whole Market screen as one element that only composes (`components/market/`): by layout, art | wallets, chips and the stall | This visit (wide), or the pinned header over one scrolling stall (a phone, an upright tablet, a phone on its side), the ink cart bar and the receipt sheet.

## Properties

| Name                | What it is                                     |
| ------------------- | ---------------------------------------------- |
| `model`             | `MarketPageModel` (`mc-market-page.types.ts`). |
| `layout`, `desktop` | Reflected from the model.                      |

## Events

- `mc-market`: a `MarketEvent` (`back`, `retry`, `toggle`, `jump`, `affordable`, `receipt`, `done`, `inspect`), from any part.

## Files

- `mc-market-page.ts`, `mc-market-page.styles.ts`, `mc-market-page.types.ts`
- `__tests__/`: the tests
