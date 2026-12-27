# mc-settings-layouts

The Table view row: its title, a line about it (or why the layout picked is not here), and the table layouts as tiles.

| Property | Type                                | Meaning                            |
| -------- | ----------------------------------- | ---------------------------------- |
| `input`  | `SettingsRowInput` (kind `layouts`) | The words, and the layouts' tiles. |

Events: `mc-settings` `{ type: "press", key }` for `<id>:<layoutId>`.
