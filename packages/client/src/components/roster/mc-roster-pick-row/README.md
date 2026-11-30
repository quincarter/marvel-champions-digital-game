# Roster picker row

`<mc-roster-pick-row>`

One deck of the seat picker: the hero's picture, its name, a saved deck's name, the aspect badges (wrapping onto a second line rather than running off the row), where the deck came from (or why it cannot be seated) and, for a recommended hero, a Team-Up tag and the reason. A tap seats it; a hold (or the route's Inspect) opens the hero.

## Usage

```html
<mc-roster-pick-row></mc-roster-pick-row>
```

## Properties

| Name    | What it is            |
| ------- | --------------------- |
| `model` | `RosterPickRowModel`. |

## Events

- `mc-pressed` (the `pick` action; a hold raises `inspect`), turned into `mc-roster` by the picker

## Files

- `McRosterPickRow.ts`: the class
- `mc-roster-pick-row.ts`: the define file (registers the element once)
- `mc-roster-pick-row.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
