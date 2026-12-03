# mc-inspect-page

The Inspect overlay as one element that only composes: the scrim, then the card panel beside Rules & state with the hint row
under them (every form factor but a phone), or the bottom sheet (a phone). The card's picture is an image in the card or
sheet (`artArea`), so it shows over a routed page whose canvas is hidden (#1148); the guide's strip is the canvas's, shown
through a hole the scene leaves at `stripArea` (only in a game, where the canvas is up).

## Properties

| Name    | Type               | Meaning                                                     |
| ------- | ------------------ | ----------------------------------------------------------- |
| `input` | `InspectPageInput` | What to draw; its `mode` (`panels` / `sheet`) is reflected. |

Getters: `artArea`, `scroller`, `stripArea`.

## Events

`mc-inspect-page` `InspectEventDetail` from any part, bubbling and composed.
