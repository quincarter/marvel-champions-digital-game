# mc-replacement-row

One legal replacement in the "Cards that can't be played" picker: an `mc-media-row` (card picture, name, type line, cost,
aspect) inside an `mc-press-card`. A tap chooses it (a tap on the chosen row confirms, as A does on a pad), a hold or the
route's Inspect raises the card Inspect, a mouse over the picture raises the card hover (`watchCard`). The chosen row has the
heavy border and a tick on its name; on a pad it also says "Start Replace" with `mc-glyph-hint`.

| Property | Type                          |
| -------- | ----------------------------- |
| `model`  | `ReplacementModel` (`.types`) |

Events: `mc-pressed` (`{ action, hold }`, typed `mc-name-conflict` details; the sheet's `FeatureRelay` raises the screen's
event), `mc-card-hover`, `mc-card-hover-end`. Focus stop: `pick:<card id>`. Needs `@mc/ui` defined.
