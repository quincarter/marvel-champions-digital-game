# Campaign Market (page)

`<mc-market-page>`

The whole Market screen as one element that only composes (`components/market/`): by layout, art | wallets, chips and the stall | This visit (wide), or the pinned header over one scrolling stall (a phone, an upright tablet, a phone on its side), the ink cart bar and the receipt sheet. A box with a stall keeper (`shelf.keeper`) shows `mc-market-keeper` beside the art, or as a compact row at the head of the list on a phone (where it takes the place of the small picture). The first time a session shows a visit's shelf (`openingKey`) the arrival plays once (`EntranceController`, `entering` on the host); a press, key or controller button ends it and still does its job, and it never plays with reduced motion.

## Properties

| Name                | What it is                                     |
| ------------------- | ---------------------------------------------- |
| `model`             | `MarketPageModel` (`mc-market-page.types.ts`). |
| `layout`, `desktop` | Reflected from the model.                      |

## Events

- `mc-market`: a `MarketEvent` (`back`, `retry`, `toggle`, `jump`, `affordable`, `receipt`, `done`, `inspect`), from any part.
- `mc-market-rendered`: the arrival ended, so rects are read again.

## Files

- `mc-market-page.ts`, `mc-market-page.styles.ts`, `mc-market-page.types.ts`
- `__tests__/`: the tests
