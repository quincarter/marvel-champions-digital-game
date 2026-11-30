# Aftermath picker card

`<mc-aftermath-picker-cell>`

One card of the collection picker.

## Usage

```html
<mc-aftermath-picker-cell></mc-aftermath-picker-cell>
```

## Properties

| Name    | What it is                  |
| ------- | --------------------------- |
| `model` | `AftermathPickerCellModel`. |
| `seat`  | The seat whose turn it is.  |

## Events

- `mc-pressed` (`pick`, and `inspect` for a hold), turned into `mc-aftermath` by the picker

## Files

- `McAftermathPickerCell.ts`: the class
- `mc-aftermath-picker-cell.ts`: the define file (registers the element once)
- `mc-aftermath-picker-cell.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
