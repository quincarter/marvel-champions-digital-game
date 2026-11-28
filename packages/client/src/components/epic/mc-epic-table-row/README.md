# mc-epic-table-row

One Epic table in words (name, status, round; pod, difficulty, watchers) with the buttons that apply to it: Watch for a
watcher not already following it, and the organizer's Drop table for a table whose host is away.

| Property | Type                        |
| -------- | --------------------------- |
| `model`  | `EpicTableModel` (`.types`) |

Buttons are `mc-chip`s whose `action` is a typed `mc-epic` detail; they raise `mc-pressed` for the sheet's `FeatureRelay`. Focus
stops: `row:watch:<table>`, `row:drop:<table>`. Needs `@mc/ui` defined.
