# Between scenarios option

`<mc-between-option>`

One answer of a question: a card with its picture (the mouse over it opens the card hover popover) or a plain word. Picked, proposed or in-deck options are framed and say so in words. Only my open question can be pressed; a reward press flips it in or out of the deck.

## Properties

| Name    | What it is            |
| ------- | --------------------- |
| `model` | `BetweenOptionModel`. |

## Events

- `mc-pressed` (`pick`, `reward`, and `inspect` for a hold), turned into `mc-campaign-between` by the element that holds it

## Files

- `McBetweenOption.ts`: the class
- `mc-between-option.ts`: the define file (registers the element once)
- `mc-between-option.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
