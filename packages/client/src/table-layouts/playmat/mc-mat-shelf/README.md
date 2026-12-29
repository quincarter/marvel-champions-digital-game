# mc-mat-shelf

One side's mats as picture tiles. Presentational: the owner builds the tiles and handles the press.

| Property      | Type                  | Meaning                                          |
| ------------- | --------------------- | ------------------------------------------------ |
| `tiles`       | `MatTileView[]`       | Name, line, picture, chosen, locked.             |
| `side`        | `"hero" \| "villain"` | Said by the press.                               |
| `heading`     | `string`              | The shelf's title, translated.                   |
| `locked-word` | `string`              | Read by a screen reader on a locked tile.        |
| `stop-prefix` | `string`              | A tile's focus stop is `<prefix><side>-<matId>`. |

Events: `mc-pressed` (`MatPickAction`), from the tile, on a tap or the route's Enter. A locked tile raises it too.
Slots: none. Parts: none. Its tiles are not cards, so they open no card hover.
