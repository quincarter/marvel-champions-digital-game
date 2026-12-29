# mc-inspect-chips

A labelled, wrapping row of outlined chips in Inspect: words to know (open Rules reference), cards (open that card; with a `picture` and, under a mouse, the card hover).
The chips are `mc-chip`s with the body font, set through its `--chip-*` custom properties.

## Properties

| Name  | Type                  | Meaning                    |
| ----- | --------------------- | -------------------------- |
| `row` | `InspectChipRowInput` | The heading and the chips. |

## Events

`mc-pressed` from a chip, `{ type: "keyword" | "card" | "cardId", id, face?, side? }` (`face: "flipSide"` when the chip names a card's back side,
`side` when it names one side of a villain).

## Slots

None. Focus stops: `chip:<kind>:<id>`, with `:flipSide` for a back side and
`:side<n>` for a villain's side.
