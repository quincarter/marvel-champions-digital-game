# Market price chip

`<mc-market-chip>`

A jump-to-price chip: a tap scrolls the stall to that tier.

## Usage

```html
<mc-market-chip></mc-market-chip>
```

## Properties

| Name         | What it is                  |
| ------------ | --------------------------- |
| `model`      | `MarketChipModel`.          |
| `jump-label` | The accessible name prefix. |

## Events

- `mc-pressed` (the `jump` action), turned into `mc-market` by its owner

## Files

- `McMarketChip.ts`: the class
- `mc-market-chip.ts`: the define file (registers the element once)
- `mc-market-chip.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
