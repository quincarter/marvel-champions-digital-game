# Finale run panel

`<mc-finale-run>`

What the run took and earned (#1525): fact tiles, champion points, the achievements earned and the ones closest to unlocking, or a note line. Presentational: no events, no focus stops. It scrolls inside itself when its room is short.

## Properties

| Name    | What it is                                           |
| ------- | ---------------------------------------------------- |
| `model` | `FinaleRunModel` (`view/finale-run-stats-model.ts`). |

## Parts

None. Sizing comes from the parent (`max-height`, `flex`).

## Files

- `McFinaleRun.ts`: the class
- `mc-finale-run.ts`: the define file (registers the element once)
- `mc-finale-run.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
