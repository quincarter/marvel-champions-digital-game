# Roster seat picker

`<mc-roster-picker>`

The seat's deck picker over the roster: a scrim that closes on a tap (never on the lift of a drag), a panel with the seat's title, a close button, "Remove from this seat", the search field and the list of decks (the recommended heroes under their own heading, then everyone else, then the ones that cannot be seated).

## Usage

```html
<mc-roster-picker></mc-roster-picker>
```

## Properties

| Name    | What it is           |
| ------- | -------------------- |
| `model` | `RosterPickerModel`. |

## Events

- `mc-roster` `close-picker`, `remove-seat`, `search`, `pick` and `inspect`

## Files

- `McRosterPicker.ts`: the class
- `mc-roster-picker.ts`: the define file (registers the element once)
- `mc-roster-picker.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
