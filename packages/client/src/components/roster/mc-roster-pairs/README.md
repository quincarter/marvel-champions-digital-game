# Roster Team-Up strip

`<mc-roster-pairs>`

The Team-Up marker above the seat cards: per pair, a bracket from each partner's card up to a line with a pill on it (the pair's picture where there is one). It shares the seat grid's columns, so each stem lands on its card. Not interactive.

## Usage

```html
<mc-roster-pairs></mc-roster-pairs>
```

## Properties

| Name      | What it is                                      |
| --------- | ----------------------------------------------- |
| `pairs`   | `RosterPairModel[]` (three at most).            |
| `columns` | The seat grid's columns (4 wide, 2 on a phone). |

## Events

- none

## Files

- `McRosterPairs.ts`: the class
- `mc-roster-pairs.ts`: the define file (registers the element once)
- `mc-roster-pairs.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
