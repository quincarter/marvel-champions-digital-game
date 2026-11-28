# mc-epic-sheet

Epic Multiplayer's overlay as one element: an `mc-dialog` with the `tables` list (cards my table may reach, `mc-answer-row` card look,
then every table, `mc-answer-row`), the `rename` field, or the `host` picker, and a Done button. It composes and holds no
state; the list scrolls natively.

| Property | Type                        |
| -------- | --------------------------- |
| `model`  | `EpicSheetModel` (`.types`) |

Event: `mc-epic` (`remote`, `watch`, `drop`, `host`, `done`, `close`); the rename field raises `mc-search` / `mc-search-focus`;
card pictures raise `mc-card-hover`, `mc-card-hover-end`, `mc-card-inspect`. `scroller` is the box the pad's stick and paging
scroll. Focus stops: `row:<command>:<id>` keys (stable across a redraw), `rename-field`, `done`. Needs `@mc/ui` defined.
