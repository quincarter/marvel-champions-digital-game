# mc-conflict-row

One clash in the "Cards that can't be played" list: the line, what has been answered in words, and Replace / Keep as a
resource (a hero's own card with no qualifying Team-Up has Keep alone, across the whole row).

| Property | Type                          |
| -------- | ----------------------------- |
| `model`  | `ConflictRowModel` (`.types`) |

Its buttons are `mc-chip`s whose `action` is a typed `mc-name-conflict` detail; they raise `mc-pressed`, which the sheet's
`FeatureRelay` turns into the screen's event. Focus stops: `replace:<n>`, `keep:<n>`. Needs `@mc/ui` defined.
