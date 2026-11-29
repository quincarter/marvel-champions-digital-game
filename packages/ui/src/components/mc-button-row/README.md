# mc-button-row

Buttons across one row in equal widths, or one under another with `stacked`. Only the layout: the buttons keep their own presses
and focus stops. Used by the confirm prompt, the lobby's paired controls and the option notice.

```html
<mc-button-row style="--button-row-gap: 12px; --button-row-height: 48px">
  <mc-button label="Cancel"></mc-button>
  <mc-button label="OK"></mc-button>
</mc-button-row>
```

| Attribute | Type    | Meaning                       |
| --------- | ------- | ----------------------------- |
| `stacked` | boolean | One column instead of one row |

Slot: the buttons. Custom properties: `--button-row-gap` (8px), `--button-row-height` (none).
