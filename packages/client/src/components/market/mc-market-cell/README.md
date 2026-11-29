# Market shelf card

`<mc-market-cell>`

One card of the stall with its price, its text and a tag that says its state in words.

## Usage

```html
<mc-market-cell></mc-market-cell>
```

## Properties

| Name     | What it is         |
| -------- | ------------------ |
| `model`  | `MarketCellModel`. |
| `layout` | `MarketLayout`.    |

## Events

- `mc-pressed` (`toggle`, and `inspect` for a hold), turned into `mc-market` by the stall

## Files

- `McMarketCell.ts`: the class
- `mc-market-cell.ts`: the define file (registers the element once)
- `mc-market-cell.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
