# mc-settings-layouts

The Table view row: its title, a line about it (or why the layout picked is not here), the table layouts as tiles and, under them, the options of the layout in use (`mc-layout-options`, stops `row:<id>:option:<key>`).

| Property | Type                                | Meaning                            |
| -------- | ----------------------------------- | ---------------------------------- |
| `input`  | `SettingsRowInput` (kind `layouts`) | The words, and the layouts' tiles. |

Events: `mc-pressed` from the tile, with `{ type: "press", key: "<id>:<layoutId>" }` as its action; `mc-settings-sections` raises it as `mc-settings`.

Needs `@mc/ui` defined.
