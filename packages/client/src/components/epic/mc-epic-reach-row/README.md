# mc-epic-reach-row

One card in another Epic table that my table may attack or thwart: its picture (mouse over opens the card popover, a hold
inspects), its name with what is left on it, its table, and one button per character the engine lists the power for (or the
words saying no hero can).

| Property | Type                        |
| -------- | --------------------------- |
| `model`  | `EpicReachModel` (`.types`) |

Buttons are `mc-chip`s whose `action` is a typed `mc-epic` detail; they raise `mc-pressed`, which the sheet's `FeatureRelay`
turns into the screen's event. Also raises `mc-card-hover`, `mc-card-hover-end`, `mc-card-inspect`. Focus stops: each button's
`row:remote:<card key>:<character>`. Needs `@mc/ui` defined.
