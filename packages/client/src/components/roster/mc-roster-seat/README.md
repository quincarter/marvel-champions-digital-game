# Roster seat

`<mc-roster-seat>`

One of the four seat cards: a filled seat is the hero's picture over a footer (the hero, a saved deck's name, the aspects), an empty one a dashed "+ Seat #n". A tap opens the seat's deck picker; a hold (or the route's Inspect) opens the hero.

## Usage

```html
<mc-roster-seat></mc-roster-seat>
```

## Properties

| Name    | What it is         |
| ------- | ------------------ |
| `model` | `RosterSeatModel`. |

## Events

- `mc-pressed` (the `seat` action; a hold raises `inspect`), turned into `mc-roster` by the page

## Files

- `McRosterSeat.ts`: the class
- `mc-roster-seat.ts`: the define file (registers the element once)
- `mc-roster-seat.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
