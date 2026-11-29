# mc-picker-controls

The rows above the room deck picker's list: search and the Grid / List toggle, Build a deck and Import from MarvelCDB, and
(while Import is open) the link field with its Import button. Every control is a tap (`mc-chip`); the fields show the text
the picker has taken, never a live draft.

```html
<mc-picker-controls .model="${controls}"></mc-picker-controls>
```

| Property | Type                             |
| -------- | -------------------------------- |
| `model`  | `PickerControlsModel` (`.types`) |

Event: `mc-room-picker` (`view`, `build`, `import-toggle`, `import-go`); the fields raise `mc-search`, `mc-submit` and
`mc-search-focus` themselves. Focus stops: `search`, `view:grid`, `view:list`, `build`, `import`, `import-field`, `import-go`.
Needs `@mc/ui` defined (`mc-chip`, `mc-search-field`).
