# Aftermath option row

`<mc-aftermath-option>`

One card a hero may take, with its picture, name and effect. The picked card says YOURS; a card another hero took says WITH THEM and cannot be taken.

## Usage

```html
<mc-aftermath-option></mc-aftermath-option>
```

## Properties

| Name    | What it is              |
| ------- | ----------------------- |
| `model` | `AftermathOptionModel`. |

## Events

- `mc-pressed` (`pick`, and `inspect` for a hold), turned into `mc-aftermath` by its column

## Files

- `McAftermathOption.ts`: the class
- `mc-aftermath-option.ts`: the define file (registers the element once)
- `mc-aftermath-option.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
