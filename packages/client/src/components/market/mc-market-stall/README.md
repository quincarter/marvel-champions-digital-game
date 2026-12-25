# Market stall

`<mc-market-stall>`

The whole stall as price tiers of shelf cards, then the dashed end of the stall.

## Usage

```html
<mc-market-stall></mc-market-stall>
```

## Properties

| Name      | What it is                 |
| --------- | -------------------------- |
| `model`   | `MarketStallModel`.        |
| `layout`  | `MarketLayout`.            |
| `columns` | How many columns of cards. |

## Arrival

The first cards (two rows, six at most) carry `arrive`; while the page is `entering` they fade in and their pictures turn over in turn (`--mc-enter-ware`, `--mc-enter-ware-turn`). Only the picture turns, so a card is pressable where it stands.

## Events

None of its own.

## Files

- `McMarketStall.ts`: the class
- `mc-market-stall.ts`: the define file (registers the element once)
- `mc-market-stall.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
