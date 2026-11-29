# mc-name-conflict-sheet

The "Cards that can't be played" overlay as one element: an `mc-dialog` with the list of clashes (`mc-answer-row` boxed look) or, after
Replace, the picker of legal replacements (`mc-replacement-row`), and a footer of Back and Continue (Replace in the picker),
each with its pad glyph. It composes and holds no state.

| Property | Type                                |
| -------- | ----------------------------------- |
| `model`  | `NameConflictSheetModel` (`.types`) |

Event: `mc-name-conflict` (`replace`, `keep`, `select`, `inspect`, `confirm`, `cancel`, `back`, `continue`); card pictures
raise `mc-card-hover`, `mc-card-hover-end`. `scroller` is the box the pad's stick and paging scroll. Focus stops: `replace:<n>`,
`keep:<n>`, `back`, `continue`; `pick:<card id>`, `cancel`, `confirm`. Needs `@mc/ui` defined.
