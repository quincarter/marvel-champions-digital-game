# mc-face-off-options

This layout's own options, shown under the layout tiles on Table view and in Settings (`loadOptions` in the list): one
`mc-segments` row for the hero's and the villain's cards. It reads and writes the app's settings itself, so the live
table changes at once.

| Property      | Type           | Meaning                       |
| ------------- | -------------- | ----------------------------- |
| `language`    | `CardLanguage` | The app's language.           |
| `stop-prefix` | `string`       | Before each focus stop's key. |

Events: none. Presses of its own controls stop here. Slots: none. Parts: none.
