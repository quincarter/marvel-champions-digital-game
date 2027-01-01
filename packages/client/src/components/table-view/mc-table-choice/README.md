# mc-table-choice

"Choose your table" (#659): a sample game on the layout picked, one row per layout with its name and sentence, and a
button that answers with it. A press on a row (click, Enter, Space, pad A) picks it; keys or a controller landing on a row only shows its sample game, and
leaving the rows shows the picked one again. The picked row is ink with a tick (and carries `data-first-stop`, where a
host's focus starts); a row only being looked at is parchment inside a dashed line. It fills its host: the popup over Title
(`scenes/table-choice.ts`) or a step of the first-launch media flow (`mc-media-setup-page`).

| Property        | Type / attribute   | Meaning                                                                          |
| --------------- | ------------------ | -------------------------------------------------------------------------------- |
| `choices`       | `LayoutChoice[]`   | Every layout, worded (`layoutChoicesOf`); the `selected` one is picked at first. |
| `words`         | `TableChoiceWords` | The heading, message, hint and button words (`tableChoiceWords`).                |
| `backLabel`     | `back-label`       | With words, a Back button.                                                       |
| `confirmGlyph`  | property           | The Start glyph on the main button.                                              |
| `backGlyph`     | property           | The B glyph on Back.                                                             |
| `touching`      | property           | Asked on a row's focus: is a finger in use (`touchInUse`)? Then it is no look.   |
| `reducedMotion` | `reduced-motion`   | No fade between pictures (the system's setting does the same).                   |

Events: `mc-table-choice` `{ type: "use", id }` or `{ type: "back" }`. Focus stops: `table:<id>`, `next`, `back`.
Slots: none. Needs `@mc/ui` defined.

The pictures are each layout's own (`table-layouts/<id>/preview-{wide,tall}.webp`, baked from the real table by
`scripts/bake-table-previews.mjs`); portrait screens get the tall one. A layout with none shows its miniature.
