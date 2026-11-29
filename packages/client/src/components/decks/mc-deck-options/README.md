# mc-deck-options

What a tap on a deck in Decks & Collection opens on a phone or tablet (#958): a dialog over the Decks page, which stays drawn and dimmed under it. The deck's picture, name and status, Play (or Add) and a grid of the other actions, Back in the footer. An action that is off stays in place, dimmed; a press says why.

```html
<mc-deck-options></mc-deck-options>
```

| Property | Type             | Notes                                                                   |
| -------- | ---------------- | ----------------------------------------------------------------------- |
| model    | DeckOptionsModel | title, meta, status, identityCardId, picture, buttons, notes, backLabel |

| Event             | Detail                                    |
| ----------------- | ----------------------------------------- |
| mc-deck-options   | action, unavailable (both with id), close |
| mc-dialog-dismiss | a tap on the scrim                        |

Focus stops: action:<id>, back

Uses: mc-dialog, mc-button, mc-card-art (@mc/ui)

The parent (the scene) imports `mc-deck-options/mc-deck-options` once; shared `@mc/ui` elements are defined by the ui entry.
