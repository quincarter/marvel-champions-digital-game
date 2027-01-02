# mc-cameo-section

The deck's planned Cameo ally (#1655), shown in the deck column while the deck holds Cameo.

```html
<mc-cameo-section></mc-cameo-section>
```

| Property | Type              | Notes                                |
| -------- | ----------------- | ------------------------------------ |
| model    | CameoSectionModel | label, ally (or null), buttons, note |

| Event           | Detail                          |
| --------------- | ------------------------------- |
| mc-deck-builder | open, cameo-choose, cameo-clear |

Focus stops: cameo-ally (the picture, opens the card), cameo-choose, cameo-clear (the first and last only with an ally).

Attribute `on-dark` for the ink rail. The builder page slots it into `mc-deck-list`, so it scrolls with the lines.
`ally.need` is a few words on what the ally looks for and the deck lacks (null: nothing to say).
The parent imports `mc-cameo-section/mc-cameo-section` once.
