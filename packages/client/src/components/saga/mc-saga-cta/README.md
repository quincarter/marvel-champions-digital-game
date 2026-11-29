# Saga call to action

`<mc-saga-cta>`

The featured volume's one big button: a red row button with the key or pad glyph hung on it while one is in use. A tap raises `mc-saga` `{ type: "cta" }`; it stays in place, dimmed, while it cannot be pressed.

## Usage

```html
<mc-saga-cta></mc-saga-cta>
```

## Properties

| Name    | What it is                                            |
| ------- | ----------------------------------------------------- |
| `model` | `SagaCtaModel`.                                       |
| `size`  | The label size in px (21 wide, 18 in the action bar). |

## Events

- `mc-saga` `{ type: "cta" }`

## Files

- `McSagaCta.ts`: the class
- `mc-saga-cta.ts`: the define file (registers the element once)
- `mc-saga-cta.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
