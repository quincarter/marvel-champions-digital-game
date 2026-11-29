# mc-inspect-page

The Inspect overlay as one element that only composes: the scrim, then the card panel beside Rules & state with the hint row
under them (every form factor but a phone), or the bottom sheet (a phone). The card's picture and the guide's strip are
the canvas's, shown through holes the scene leaves at `artArea` and `stripArea`.

## Properties

| Name    | Type               | Meaning                                                     |
| ------- | ------------------ | ----------------------------------------------------------- |
| `input` | `InspectPageInput` | What to draw; its `mode` (`panels` / `sheet`) is reflected. |

Getters: `artArea`, `scroller`, `stripArea`.

## Events

`mc-inspect-page` `InspectEventDetail` from any part, bubbling and composed.
