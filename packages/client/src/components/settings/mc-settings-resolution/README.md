# mc-settings-resolution

The Resolution row of the desktop app: a dropdown field showing the size picked, Apply (live only while the pick differs from what is in effect) and, opened, the list of sizes under the field.

| Property | Type                      | Meaning                                  |
| -------- | ------------------------- | ---------------------------------------- |
| `input`  | `SettingsResolutionInput` | The words, the pick, Apply and the list. |

Events: `mc-settings` `{ type: "press", key }` for resolution:field, resolution:apply, list:<i> and list:close.

Needs `@mc/ui` defined.
