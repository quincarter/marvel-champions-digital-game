# Saga row

`<mc-saga-row>`

One volume as a row of the list view: an ink block with VOL. over the number, the name, the box code and the status chip, on parchment. The featured volume is ringed in red; a sealed one fades.

## Usage

```html
<mc-saga-row></mc-saga-row>
```

## Properties

| Name    | What it is         |
| ------- | ------------------ |
| `model` | `SagaVolumeModel`. |

## Events

- `mc-pressed` (the `volume` action)

## Files

- `McSagaRow.ts`: the class
- `mc-saga-row.ts`: the define file (registers the element once)
- `mc-saga-row.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
