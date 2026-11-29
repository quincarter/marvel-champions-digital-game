# mc-pool-card

One card of a card pool, shared by the Collection's grid and the deck builder's Card view: the scan, a cost pip, the name and a caption, a heavier red frame while the deck holds a copy, and a `controls` slot under the face. A tap on the face raises `mc-pressed` with the card id; a mouse over the picture opens the card popover and a hold inspects (`mc-card-art`).

```html
<mc-pool-card variant="boxed" card-id="01022" title-text="Web-Swing" caption="Event · cost 1" copies="1">
  <div slot="controls">...</div>
</mc-pool-card>
```

| Property / attribute | Type          | Notes                                                                         |
| -------------------- | ------------- | ----------------------------------------------------------------------------- |
| picture              | PictureSource | the scan                                                                      |
| card-id              | string        | names the keys and the hover                                                  |
| face                 | unknown       | a non-default face                                                            |
| title-text           | string        | the name, already fitted                                                      |
| cost                 | number        | absent: no pip                                                                |
| caption              | string        | the line under the name                                                       |
| strong               | boolean       | the caption is a note                                                         |
| copies               | number        | any: the heavier frame                                                        |
| show-count           | boolean       | also the "x2" mark on the picture                                             |
| highlighted          | boolean       | the heavier frame with no copies                                              |
| dimmed               | boolean       | dimmed with a dashed frame (a card the deck cannot hold)                      |
| variant              | flat / boxed  | flat (Collection): bare frame; boxed (builder): ink box with a controls strip |

Custom properties: `--cell-width`, `--art-height`, `--caption-height` (flat); `--caption-height` (boxed); `--pool-title-size`, `--pool-line-size`, `--pool-line-clamp`.

| Event      | Detail                               |
| ---------- | ------------------------------------ |
| mc-pressed | `{ action: <card id>, hold: false }` |

Slot: `controls`.

Uses: mc-card-art
