# mc-inspect-chips

A labelled, wrapping row of outlined chips in Inspect: keywords (open Rules reference), traits (plain), attachments (open that card).
The chips are `mc-chip`s with the body font, set through its `--chip-*` custom properties.

## Properties

| Name  | Type                  | Meaning                    |
| ----- | --------------------- | -------------------------- |
| `row` | `InspectChipRowInput` | The heading and the chips. |

## Events

`mc-pressed` from a chip, `{ type: "keyword" | "card" | "cardId", id, face? }` (`face: "flipSide"` when the chip names a card's back side).

## Slots

None. Focus stops: `chip:<kind>:<id>`, with `:flipSide` for a back side.
