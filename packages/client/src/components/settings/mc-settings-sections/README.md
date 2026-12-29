# mc-settings-sections

A tab's rows, section by section, from the generic row elements: a switch or door is `mc-switch-row` (stop row:<id>), a choice is `mc-segments` with a heading and detail (cells row:<id>:<value>; tiles carry a second line), the Resolution row is `mc-settings-resolution`, a choice with an `offer` has `mc-settings-offer` under it (stops row:<id>:download, row:<id>:download-wifi), a `layouts` row is `mc-settings-layouts` (tiles row:<id>:<layoutId>, press key <id>:<layoutId>).

| Property   | Type                     | Meaning                      |
| ---------- | ------------------------ | ---------------------------- |
| `sections` | `SettingsSectionInput[]` | The sections and their rows. |

Events: `mc-settings` `{ type: "press", key }`.

Needs `@mc/ui` defined.
