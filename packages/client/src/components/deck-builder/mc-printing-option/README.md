# mc-printing-option

One printing of the deck identity (#1186): the printing hero face picture (hover opens the card popover), its name, key stats and traits. A tap (never a swipe lift) or the route Enter chooses it; the chosen one wears a tick and a heavier frame. A McPress: it raises mc-pressed with the event it stands for.

```html
<mc-printing-option></mc-printing-option>
```

| Property | Type                | Notes                                                                          |
| -------- | ------------------- | ------------------------------------------------------------------------------ |
| model    | PrintingOptionModel | id (null: main), name, stats, traits, cardId, picture, selected, selectedLabel |

| Event      | Detail                           |
| ---------- | -------------------------------- |
| mc-pressed | action printing (id string/null) |

Focus stops: printing:<id> (printing:main)

Uses: mc-card-art (@mc/ui)

The parent imports `mc-printing-option/mc-printing-option` once; shared `@mc/ui` elements are defined by the ui entry.
