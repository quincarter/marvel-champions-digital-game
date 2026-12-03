# mc-builder-actions

Preconstructed, Clear and Delete (or a campaign seat's Load a deck, issue #1150) in one row, and below it a campaign optional deck freeze. A button that does nothing now stays in place, dimmed, with its reason; Delete asks first.

```html
<mc-builder-actions></mc-builder-actions>
```

| Property | Type                | Notes                               |
| -------- | ------------------- | ----------------------------------- |
| model    | BuilderActionsModel | load, precon, clear, delete, freeze |
| on-dark  | boolean             |                                     |

| Event           | Detail                              |
| --------------- | ----------------------------------- |
| mc-deck-builder | load, precon, clear, delete, freeze |

Focus stops: load-deck, preconstructed, clear, delete, freeze-deck

Uses: mc-button (@mc/ui)

The parent imports `mc-builder-actions/mc-builder-actions` once; shared `@mc/ui` elements are defined by the ui entry.
