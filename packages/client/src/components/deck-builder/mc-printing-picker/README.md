# mc-printing-picker

The deck choice of identity printing (#1186), shown only when the hero has alternate printings: one mc-printing-option per printing, the main one first, the deck one ticked. Locked (with a reason) in a campaign frozen deck.

```html
<mc-printing-picker></mc-printing-picker>
```

| Property | Type                | Notes                    |
| -------- | ------------------- | ------------------------ |
| model    | PrintingPickerModel | label, options, disabled |

| Event           | Detail                                   |
| --------------- | ---------------------------------------- |
| mc-deck-builder | printing (id: the printing code or null) |

Focus stops: printing:<id> (printing:main)

Uses: mc-printing-option

The parent imports `mc-printing-picker/mc-printing-picker` once.
