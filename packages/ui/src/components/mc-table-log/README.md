# mc-table-log

The game log of the table layouts (issue #659): title and close button, the All / Damage / Threat / Cards filters, then
the rows under their headings. Each row has a picture, its words, a slanted number, an undo square and, for an attack or
a scheme, its sum. Classic's log is `mc-game-log`.

```html
<mc-table-log mode="phone"></mc-table-log>
```

| Property    | Type                 | Notes                                                             |
| ----------- | -------------------- | ----------------------------------------------------------------- |
| groups      | TableLogGroup[]      | the log, newest first                                             |
| words       | TableLogWords        | every word, already translated                                    |
| actionLabel | string               | a full-width button under the title; empty for none               |
| closeGlyph  | ControlGlyph or null | the key or pad glyph on close (give it `place: "left"`)           |
| mode        | "dock" or "phone"    | reflected; dock has the left rule and shadow                      |
| cue         | boolean              | a controller has the log: one control is marked `data-cued`       |
| filter      | TableLogFilter       | the element's own; starts "all"; a change lands on the newest row |
| still       | boolean              | the game's Reduced motion setting                                 |

| Event                                               | Detail      |
| --------------------------------------------------- | ----------- |
| mc-table-log                                        | TableLogAct |
| mc-card-hover / mc-card-hover-end / mc-card-inspect | CardRef     |

Focus stops (`data-stop`): `close`, `action`, `filter:<name>`, `undo:<key>`.

Methods for the scene: `scroller`, `closeButton`, `following`, `jumpToLatest()`, `scrollToLatest()`, `cuedCard`,
`inspectCued()`, `moveCue(step)` (left and right), `moveCueRow(step)` (up and down; false leaves the log).

The newest row is on top, and stays in view while the log is at its top. Rows that arrive there slide in and push the
rest down. Rows have "arrived" when they are over the first old row still there, so an attack's result slides in although
it replaces the rows that led to it, and a move taken back moves nothing.
