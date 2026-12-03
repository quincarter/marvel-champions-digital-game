# mc-inspect-sheet

The phone's bottom sheet in Inspect: a grab handle, one scrolling body (the scan, name, type line, stats, notes and chips,
the card's words, callouts, keyword definitions, Your play, history) and an ink footer with the action row over a quiet
row (Full rules text / Collapse, Close, side toggle). Full rules text grows the sheet to the whole screen. The scan is an
image in the picture box (`mc-picture-tile`, from `input.card.picture`) and scrolls with the body; it is in the page, not
the canvas, so it shows over a routed page whose canvas is hidden (#1148).

## Properties

| Name       | Type                | Meaning                                |
| ---------- | ------------------- | -------------------------------------- |
| `input`    | `InspectSheetInput` | What the sheet says.                   |
| `expanded` | `boolean`           | Reflected: the sheet fills the screen. |
| `stacked`  | `boolean`           | Reflected: the scan spans the sheet.   |

`scroller` and `artArea` (getters): the body, and the picture's box (for layout checks).

## Events

`mc-inspect-page` `{ type: "close" | "side" | "expand" }`; sections and actions raise the rest.

## Slots

None. Focus stops: `close`, `side`, `expand`, and those of its children.
