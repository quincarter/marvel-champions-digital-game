# mc-stepper

Previous, what is chosen, next. One control, two variants.

- `chip` (default): two fixed-width arrow chips either side of a chip that says the choice (a hero, a villain). With one choice only the chip shows.
- `button`: three equal-height `mc-button`s for a value that steps through choices (a pack, a trait, a draw count).

## Usage

```ts
html`<mc-stepper
  label="Rhino"
  prev-stop="focus:previous"
  next-stop="focus:next"
  .prevAction=${{ dir: -1 }}
  .nextAction=${{ dir: 1 }}
></mc-stepper>`;
html`<mc-stepper
  variant="button"
  label="All packs"
  prev-stop="pack:prev"
  name-stop="pack:name"
  next-stop="pack:next"
></mc-stepper>`;
```

## Properties

| Name                                            | Type                    | Meaning                                                                      |
| ----------------------------------------------- | ----------------------- | ---------------------------------------------------------------------------- |
| `variant`                                       | `chip` \| `button`      | The look (chip).                                                             |
| `label`                                         | string                  | The choice's words, already translated.                                      |
| `selected`                                      | boolean                 | The middle is chosen: on by default for `chip`, off by default for `button`. |
| `prev-stop / next-stop / name-stop`             | string                  | Focus stop keys (the middle one may be empty).                               |
| `prevAction / nextAction / nameAction`          | unknown (property)      | What a tap raises; the part's name ("prev", "name", "next") when not set.    |
| `prevGlyph / nextGlyph`                         | ControlGlyph (property) | The key or pad glyph on an arrow (chip).                                     |
| `several`                                       | boolean                 | Chip: false means no arrows (true).                                          |
| `prev-label / next-label`                       | string                  | Button: the arrows' words ("<", ">").                                        |
| `prev-disabled / name-disabled / next-disabled` | boolean                 | Button: dimmed, stays in place, a press does nothing.                        |

## Custom properties

`--arrow-width` (chip arrows, 78px); `--stepper-arrow`, `--stepper-gap`, `--stepper-height` (button, 44px / 6px / 44px).

## Events

`mc-pressed` (bubbles, composed) from a part: `{ action, hold: false }`.

## Slots

`prev` and `next` (chip) replace an arrow with the owner's own control; the chip arrows are their fallback.
