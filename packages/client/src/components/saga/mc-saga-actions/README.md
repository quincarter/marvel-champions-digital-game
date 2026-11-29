# Saga actions

`<mc-saga-actions>`

The two smaller buttons under the big one (Dossier and Start over, New run and Expert run): equal ink buttons in Bangers. A tap raises `mc-saga` `{ type: "alt", index }`.

## Usage

```html
<mc-saga-actions></mc-saga-actions>
```

## Properties

| Name      | What it is                            |
| --------- | ------------------------------------- |
| `alts`    | `SagaButtonModel[]` (none to two).    |
| `compact` | The stacked layout's smaller buttons. |

## Events

- `mc-saga` `{ type: "alt", index }`

## Files

- `McSagaActions.ts`: the class
- `mc-saga-actions.ts`: the define file (registers the element once)
- `mc-saga-actions.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
