# Saga volumes

`<mc-saga-volumes>`

The shelf: every volume in release order as tiles or rows, then (when a pack ships a campaign) a Custom campaigns heading and those. In the wide layout it scrolls on its own, three rows of tiles to a screen, with a "scroll for more" cue; stacked, it is as tall as its list and the page scrolls.

## Usage

```html
<mc-saga-volumes></mc-saga-volumes>
```

## Properties

| Name     | What it is                                           |
| -------- | ---------------------------------------------------- |
| `model`  | `SagaVolumesModel`.                                  |
| `inline` | The page scrolls, not the list (the stacked layout). |

## Events

- `mc-saga` `{ type: "volume", number }`

## Files

- `McSagaVolumes.ts`: the class
- `mc-saga-volumes.ts`: the define file (registers the element once)
- `mc-saga-volumes.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
