# mc-stat-tile

One boxed fact, in six variants of the one frame.

```html
<mc-stat-tile text="Events 14"></mc-stat-tile>
<mc-stat-tile
  variant="small"
  label="Favorite aspect"
  value="Justice"
  detail="6 games"
  data-stop="tile:aspect"
></mc-stat-tile>
```

| Variant    | Reads                                                                 |
| ---------- | --------------------------------------------------------------------- |
| `count`    | `text`: a boxed count, sized by its parent (the default)              |
| `small`    | `label`, `value` (Bangers), `detail`                                  |
| `figures`  | `label`, `lines` (`{ label, value }[]`)                               |
| `split`    | `label`, `parts` (a labelled stacked bar), `detail`                   |
| `record`   | `label`, `rate`, `record`, `fraction`, `detail` (the ink headline)    |
| `portrait` | `label`, `name`, `detail`, `extra`, `picture`; `layout` hero \| stack |

`dark` puts any tile on ink. A tile with `data-stop` is a focus stop with nothing to press. No events. Used by `mc-stat-tiles`,
the deck check summary, the Decks Stats tab and the Stats Overview.
