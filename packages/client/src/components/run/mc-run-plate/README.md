# Run plate

`<mc-run-plate>`

The caption under the campaign map: the selected place's state and title, what it remembers of the run, the cards bought there and what can be done. Its height is fixed, so choosing another place never moves the map.

## Properties

| Name    | What it is                                           |
| ------- | ---------------------------------------------------- |
| `model` | `RunPlateModel` (`components/run/run-map.types.ts`). |
| `phone` | The words over the buttons rather than beside them.  |

## Events

- `mc-run`: `market`, `briefing`, `finale`, `read`, `open`, `place`, `inspect`.

## Files

- `McRunPlate.ts`: the class
- `mc-run-plate.ts`: the define file (registers the element once)
- `mc-run-plate.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
