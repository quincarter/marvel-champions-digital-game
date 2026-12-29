# mc-own-picture

The player's picture for their mat: choose, place, zoom, darken, use, replace, remove. Presentational: the owner keeps
the picture (`own-picture.ts`) and words a failure.

| Property      | Type                              | Meaning                             |
| ------------- | --------------------------------- | ----------------------------------- |
| `picture`     | `OwnPicture \| "loading" \| null` | The kept picture.                   |
| `in-use`      | `boolean`                         | The player's mat is this picture.   |
| `busy`        | `boolean`                         | A chosen file is being made ready.  |
| `failure`     | `string`                          | What went wrong, translated, or "". |
| `language`    | `CardLanguage`                    | For its words and numbers.          |
| `stop-prefix` | `string`                          | Before each focus stop's key.       |

Events: `mc-own-file` (`{ file }`), `mc-own-fit` (`{ fit }`, on release), `mc-own-use`, `mc-own-remove`.

Placing: drag the preview, or press it (Enter, A), move with the arrows and press again. Zoom and darken are
`mc-volume-slider`s. Slots: none. Parts: none.
