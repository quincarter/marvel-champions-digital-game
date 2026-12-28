# mc-layout-picker

The table layouts as tiles: the table in miniature (an inline SVG from the layout's `picture`, with its sample picture from `pictures` over it where the picker is 500px or wider: the tall one on a portrait screen, fetched lazily; the SVG shows until it is in, or instead of it), its name, and the sentence describing it (the layout's `about`, from its own folder). Two to four tiles side by side; one a row under 500px of the picker's own width.

| Property     | Type / attribute         | Meaning                                                        |
| ------------ | ------------------------ | -------------------------------------------------------------- |
| `choices`    | `LayoutChoice[]`         | The tiles, worded; `selected` is the one in use.               |
| `actionOf`   | `(id) => unknown`        | What a press raises. Default `{ type: "layout", id }`.         |
| `stopPrefix` | `stop-prefix`, `layout:` | A tile's focus stop is the prefix and the layout's id.         |
| `label`      | `label`                  | The group's name for assistive technology, already translated. |

CSS: `--mc-layout-picture-max`, the tallest a portrait screen's sample picture is drawn (320px).

Events: `mc-pressed` `{ action, hold }` from the tile (the tap rule of `mc-press-card`). Slots: none.

Needs `@mc/ui` defined.
