# mc-inspect-page

The Inspect overlay as one element that only composes: the scrim, then the card panel beside Rules & state with Previous card,
how to close and Next card under them (every form factor but a phone), or the bottom sheet (a phone). The card's picture is an image in the card or
sheet (`artArea`), so it shows over a routed page whose canvas is hidden (#1148); the guide's strip is the canvas's, shown
through a hole the scene leaves at `stripArea` (only in a game, where the canvas is up).

A sideways swipe of a finger or pen anywhere on the page (`dom/swipe-step.controller.ts`) raises `{ type: "step" }`
when `input.stepper` is set: the card view steps through the list it was opened from, and the card that comes in slides
in from that side (#1498). The page and its scrollers pan up and down only, so the browser leaves sideways moves to the
swipe.

## Properties

| Name    | Type               | Meaning                                                     |
| ------- | ------------------ | ----------------------------------------------------------- |
| `input` | `InspectPageInput` | What to draw; its `mode` (`panels` / `sheet`) is reflected. |

Getters: `artArea`, `scroller`, `stripArea`.

## Events

`mc-inspect-page` `InspectEventDetail` from any part, bubbling and composed.
