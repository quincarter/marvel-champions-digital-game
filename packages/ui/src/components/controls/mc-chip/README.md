# mc-chip

A chip or segment: ink fill and paper words when chosen, paper and ink words otherwise. `link` draws words only.

## Usage

```ts
html`<mc-chip label="II" ?selected=${on} data-stop="option:set-ii" .action=${"set-ii"}></mc-chip>`;
```

Press controls take no keyboard focus: the screen's focus route presses them (`press()`, `click()`) and, where there is a hold action, Inspects them (`inspect()`). A tap is a press and release on the control with nothing scrolled between (`shared/tap.ts`), never the lift that ends a swipe.

## Properties

| Name         | Type               | Meaning                        |
| ------------ | ------------------ | ------------------------------ |
| `label`      | string             | Its words, already translated. |
| `selected`   | boolean            | Chosen.                        |
| `link`       | boolean            | Words only, no box.            |
| `disabled`   | boolean            | Dimmed; a press does nothing.  |
| `picture`    | PictureSource      | A small picture before it.     |
| `data-stop`  | string             | Its focus stop's key.          |
| `action`     | unknown (property) | What a tap raises.             |
| `holdAction` | unknown (property) | What a hold or Inspect raises. |

## Events

`mc-pressed` (bubbles, composed): `{ action, hold }`. `action` is whatever the owner set; `hold` is true for a hold or Inspect.

## Slots

None.

## Custom properties

`--chip-fill`, `--chip-color`, `--chip-line`, `--chip-border`, `--chip-pad`, `--chip-height`, `--chip-size`, `--chip-case` (uppercase), the chosen state `--chip-on-fill` and `--chip-on-color`, and the lettering: `--chip-font` (Bangers by default), `--chip-weight` (400) and `--chip-tracking` (2px). Inspect sets the body font, bold and a tight tracking for its keyword and trait chips.
