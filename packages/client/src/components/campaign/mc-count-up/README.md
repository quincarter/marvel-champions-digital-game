# Count-up number

`<mc-count-up>`

A number that counts up from nothing while the page around it arrives, then stands. The final value is always the text; the
count is drawn over it.

## Usage

```html
<mc-count-up value="3" sign="+"></mc-count-up>
```

## Properties

| Name    | Kind      | What it is                                   |
| ------- | --------- | -------------------------------------------- |
| `value` | attribute | The whole number it ends on.                 |
| `sign`  | attribute | What stands before it ("+"); empty for none. |

## Custom properties

| Name              | What it does                                                                                    |
| ----------------- | ----------------------------------------------------------------------------------------------- |
| `--mc-count-up`   | An `animation` naming `mc-count-up`, such as `mc-count-up 600ms 400ms ease-out both`.           |
| `--mc-count-hide` | `0` while it counts, so the number under the count is hidden; unset (1), the number just shows. |

## Events

- none

## Files

- `McCountUp.ts`: the class
- `mc-count-up.ts`: the define file (registers the element once)
- `mc-count-up.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
