# Aftermath collection picker

`<mc-aftermath-picker>`

Seat statuses, a search field, aspect chips and a grid of cards from the whole collection.

## Usage

```html
<mc-aftermath-picker></mc-aftermath-picker>
```

## Properties

| Name    | What it is                 |
| ------- | -------------------------- |
| `model` | `AftermathPickerModel`.    |
| `seat`  | The seat whose turn it is. |

## Events

- `mc-aftermath` (`aspect`, `search`, `pick`, `inspect`)

## Files

- `McAftermathPicker.ts`: the class
- `mc-aftermath-picker.ts`: the define file (registers the element once)
- `mc-aftermath-picker.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
