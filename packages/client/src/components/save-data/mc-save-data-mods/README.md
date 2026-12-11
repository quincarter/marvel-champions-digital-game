# mc-save-data-mods

After an import whose file lists mods this device lacks (issue #1424): the list (name, version, where each stands in
words), then Reinstall missing mods (stop `reinstall`, only while any can be reinstalled) and Done (stop `done`).

| Property | Type                | Meaning                                                           |
| -------- | ------------------- | ----------------------------------------------------------------- |
| `input`  | `SaveDataModsInput` | Title, body, the offline note, the rows, button words and `busy`. |

Events: `mc-save-data` `{ type: "reinstall" }` or `{ type: "done" }` (neither while `busy`).

Needs `@mc/ui` defined.
