# Run map

`<mc-run-map>`

A campaign as a map: every issue a porthole onto its own page, the Market a place between them, the route filled in as far as the crew has flown, and the run's own heroes at the place they have reached. A press selects a place; `mc-run-plate` says the rest. It measures itself (`view/campaign-map-layout.ts`) and scrolls when its box is too small.

## Properties

| Name    | What it is                                             |
| ------- | ------------------------------------------------------ |
| `model` | `RunMapModel` (`components/run/run-map.types.ts`).     |
| `short` | Reflected: a short box, where places show only a name. |
| `still` | Reflected from the model: nothing moves.               |

## Events

- `mc-run`: `place`.

## Files

- `McRunMap.ts`: the class
- `mc-run-map.ts`: the define file (registers the element once)
- `mc-run-map.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
