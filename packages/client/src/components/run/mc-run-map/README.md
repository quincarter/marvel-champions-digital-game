# Run map

`<mc-run-map>`

A campaign as a map: every issue a porthole onto its own page, the Market a place between them, the route filled in as far as the crew has flown, and the run's own heroes at the place they have reached. A press selects a place; `mc-run-plate` says the rest. It measures itself (`view/campaign-map-layout.ts`) and scrolls when its box is too small.

## Properties

| Name      | What it is                                                          |
| --------- | ------------------------------------------------------------------- |
| `model`   | `RunMapModel` (`components/run/run-map.types.ts`).                  |
| `setting` | Reflected from the model: what the map is drawn over (`settings/`). |
| `short`   | Reflected: a short box, where places show only a name.              |
| `still`   | Reflected from the model: nothing moves.                            |

## Events

- `mc-run`: `place`.

## Files

- `McRunMap.ts`: the class
- `mc-run-map.ts`: the define file (registers the element once)
- `mc-run-map.styles.ts`: the constructible stylesheet
- `settings/`: what each campaign's map is drawn over, one file each with its drawing and its styles
- `__tests__/`: the tests

## Adding a campaign's map

1. The map in `campaign/maps/<id>.ts`, added to `campaign/maps/index.ts`: a place for every issue in play order, and what each one remembers from its Victory instructions, or from its setup (`from: "setup"`).
2. Its words at the end of `i18n/campaign-map-en.ts` and `campaign-map-es.ts`.
3. A new ground, if none fits: a `MapSetting` name, and a `MapSettingArt` in `settings/<name>.ts` added to `settings/index.ts`. Its scenery rules start with `.<name>`. It must not show what a sealed place's words keep back.
