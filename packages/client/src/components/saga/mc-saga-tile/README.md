# Saga tile

`<mc-saga-tile>`

One volume of the shelf as a dark tile: the box code, a big VOL. N, the box's name, a status chip and, when the box has art, a dimmed picture behind it all. The featured volume wears a red ring; a sealed one dims under a dark scrim. A tap raises `mc-pressed` with `{ type: "volume", number }`.

## Usage

```html
<mc-saga-tile></mc-saga-tile>
```

## Properties

| Name    | What it is         |
| ------- | ------------------ |
| `model` | `SagaVolumeModel`. |

## Events

- `mc-pressed` (the `mc-saga` `volume` action, turned into `mc-saga` by the shelf)

## Files

- `McSagaTile.ts`: the class
- `mc-saga-tile.ts`: the define file (registers the element once)
- `mc-saga-tile.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
