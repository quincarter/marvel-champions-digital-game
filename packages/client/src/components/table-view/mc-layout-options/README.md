# mc-layout-options

The place on Table view and in Settings where the table layout in use shows its own options
(`TableLayoutEntry.loadOptions`). Nothing for a layout without them, or one whose options cannot be fetched (reopening
tries again).

| Property      | Type                 | Meaning                         |
| ------------- | -------------------- | ------------------------------- |
| `layout-id`   | `string`             | The layout in use.              |
| `language`    | `CardLanguage`       | Passed to the layout's element. |
| `stop-prefix` | `string`             | Passed to the layout's element. |
| `layouts`     | `TableLayoutEntry[]` | The list (a test's own).        |

Events: `mc-layout-options-change` when the options come or go. Slots: none. Parts: none.
