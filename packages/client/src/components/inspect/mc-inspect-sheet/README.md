# mc-inspect-sheet

The phone's bottom sheet in Inspect: a paper bar (cost, name, type line, where the card stands in its list with a swipe
line after a touch, and Close), one scrolling body and an ink footer (the side toggle, then Previous card, the actions and
Next card). The body opens with a small card beside its words, then `mc-inspect-sections`. A press on the picture shows
it across the sheet, and again small. The scan is an image in the picture box (`mc-picture-tile`, from
`input.card.picture`) and scrolls with the body; it is in the page, not the canvas, so it shows over a routed page whose
canvas is hidden (#1148). `input.card.houseRule` draws a tag ("Balanced", #1655) under the type line.

## Properties

| Name       | Type                | Meaning                                |
| ---------- | ------------------- | -------------------------------------- |
| `input`    | `InspectSheetInput` | What the sheet says.                   |
| `expanded` | `boolean`           | Reflected: the picture is shown large. |
| `stacked`  | `boolean`           | Reflected: the scan spans the sheet.   |

`scroller` and `artArea` (getters): the body, and the picture's box (for layout checks).

## Events

`mc-inspect-page` `{ type: "back" | "close" | "side" | "expand" | "step" }` (`step` carries `direction` 1 or -1, from the
footer's arrows); sections and actions raise the rest.

## Slots

None. With `input.back` ("Back to <card>", after a chip led to another card; #1679) its button stands over the bar.
Focus stops: `back`, `expand`, `side`, `step:previous`, `step:next`, `close`, and those of its children.
