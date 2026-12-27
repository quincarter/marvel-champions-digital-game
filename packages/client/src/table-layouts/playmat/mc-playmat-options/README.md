# mc-playmat-options

This layout's own options, shown under the layout tiles on Table view and in Settings (`loadOptions` in the list). It
composes `mc-mat-shelf` (twice), `mc-own-picture`, `mc-switch-row` and `mc-volume-slider`, and reads and writes the
app's settings itself, so the live table changes at once.

| Property      | Type           | Meaning                       |
| ------------- | -------------- | ----------------------------- |
| `language`    | `CardLanguage` | The app's language.           |
| `stop-prefix` | `string`       | Before each focus stop's key. |

Events: `mc-layout-options-change` after it draws. Presses of its own controls stop here. Slots: none. Parts: none.
