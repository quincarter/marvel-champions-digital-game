# Balanced option

`<mc-balanced-option>`

One whole-row choice on the Balanced prompt (a mode radio or a toggle switch), with its state said in words.

## Properties

| Name    | What it is                            |
| ------- | ------------------------------------- |
| `model` | `BalancedOptionModel`.                |
| `event` | The `BalancedEvent` a press raises.   |

## Events

- `mc-balanced`: the `event` it was given.

## Files

- `McBalancedOption.ts`: the class
- `mc-balanced-option.ts`: the define file (registers the element once)
- `mc-balanced-option.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
