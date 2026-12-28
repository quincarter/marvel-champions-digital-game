# mc-theme-tab

The dark mode toggle: a short ink tab with a paper rim hanging from the top edge of the screen, a moon while the screens are
light and a sun while they are dark.

## Usage

```ts
html`<mc-theme-tab
  data-stop="chrome:theme"
  .action=${"theme"}
  .tab=${{ x: 701, y: 6, width: 38, height: 30 }}
  .area=${{ x: 698, y: 6, width: 44, height: 32 }}
  icon="moon"
  name="Dark mode"
></mc-theme-tab>`;
```

The host is the press area (`area`); the drawn tab (`tab`) is set into it. Its box is published for the top bars through
`setThemeTab` by the client (`scenes/theme-button.ts`).

`--theme-tab-rim` sets the width of its rim (0 in a quiet bar).

## Properties

| Name    | Type                      | Meaning                                      |
| ------- | ------------------------- | -------------------------------------------- |
| `tab`   | `ChromeBox`               | The drawn tab, in the layer's px.            |
| `area`  | `ChromeBox`               | The press area, at least a touch target.     |
| `icon`  | `moon` `sun`              | The picture: where a tap goes.               |
| `name`  | string                    | Assistive text and tooltip.                  |
| `glyph` | `ControlGlyph` (property) | The press glyph hung under it while focused. |

## Events

`mc-pressed` (`PressDetail`) with its `action`.
