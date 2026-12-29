# mc-table-view-page

Table view (#659): the panel beside the live table. The page fills the screen but draws only the panel at `fit.panelRect` and, beside a side panel with room under the table, the `live` line; everything else is clear and takes no press.

| Property / method | Type                         | Meaning                                                                |
| ----------------- | ---------------------------- | ---------------------------------------------------------------------- |
| `model`           | `TableViewPageModel \| null` | What the panel shows, in the screen's coordinates.                     |
| `reducedMotion`   | `reduced-motion`             | The game's setting; set it before the model. The system's is read too. |
| `leave()`         | `Promise<void>`              | Slides the panel out (at once under reduced motion), presses off.      |

Attributes reflected: `panel` = `side` | `sheet`. Events: `mc-table-view` (bubbles, composed): `{ type: "layout", id }`, `{ type: "all-settings" }`, `{ type: "done" }`. Slots: none. Focus stops: `layout:<id>`, `option:<key>` (the layout's own, `mc-layout-options`), `done`, `all-settings`. `scroller` is the body.

Needs `@mc/ui` defined.
