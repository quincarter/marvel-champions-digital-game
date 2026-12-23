# mc-cameo-option

One ally in Cameo's picker (#1655): picture, name, hero; the chosen one is ticked. A press control (`McPress`).

| Property | Type             | Notes                                |
| -------- | ---------------- | ------------------------------------ |
| model    | CameoOptionModel | id, name, hero, picture and selected |

| Event      | Detail                                                |
| ---------- | ----------------------------------------------------- |
| mc-pressed | tap: cameo-pick, hold: cameo-inspect (cardId: string) |

Focus stop: cameo:<id>. Used by mc-cameo-picker.
