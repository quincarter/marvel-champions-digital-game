# Aftermath keep-none row

`<mc-aftermath-decline>`

The dashed row under an optional choice.

## Usage

```html
<mc-aftermath-decline></mc-aftermath-decline>
```

## Properties

| Name     | What it is              |
| -------- | ----------------------- |
| `label`  | The words.              |
| `seat`   | The seat it speaks for. |
| `chosen` | This hero declined.     |

## Events

- `mc-pressed` (the `decline` action), turned into `mc-aftermath` by its column

## Files

- `McAftermathDecline.ts`: the class
- `mc-aftermath-decline.ts`: the define file (registers the element once)
- `mc-aftermath-decline.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
