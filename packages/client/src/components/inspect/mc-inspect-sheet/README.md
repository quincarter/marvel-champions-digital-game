# mc-inspect-sheet

The phone's bottom sheet in Inspect: a grab handle (or, opened on a list of cards such as the hand, a "Card 2 of 5"
stepper with previous / next arrows and, after a touch, a line saying a swipe steps too; #1498), one scrolling body (the scan, name, type line, stats, notes and chips,
the card's words, callouts, keyword definitions, Your play, history) and an ink footer with the action row over a quiet
row (Full rules text / Collapse, Close, side toggle). Full rules text grows the sheet to the whole screen. The scan is an
image in the picture box (`mc-picture-tile`, from `input.card.picture`) and scrolls with the body; it is in the page, not
the canvas, so it shows over a routed page whose canvas is hidden (#1148). `input.card.houseRule` draws a tag
("Balanced", #1655) under the type line.

## Properties

| Name       | Type                | Meaning                                |
| ---------- | ------------------- | -------------------------------------- |
| `input`    | `InspectSheetInput` | What the sheet says.                   |
| `expanded` | `boolean`           | Reflected: the sheet fills the screen. |
| `stacked`  | `boolean`           | Reflected: the scan spans the sheet.   |

`scroller` and `artArea` (getters): the body, and the picture's box (for layout checks).

## Events

`mc-inspect-page` `{ type: "back" | "close" | "side" | "expand" | "step" }` (`step` carries `direction` 1 or -1, from the
stepper's arrows through the feature relay); sections and actions raise the rest.

## Slots

None. With `input.back` ("Back to <card>", after a chip led to another card; #1679) its button takes the grab
handle's place, over the stepper when there is one (whose swipe line then goes). Focus stops: `back`, `close`, `side`, `expand`, `step:previous`, `step:next`, and those of its children.
