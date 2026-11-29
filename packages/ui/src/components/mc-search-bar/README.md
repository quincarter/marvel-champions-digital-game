# mc-search-bar

The row above a list: a search field with controls before and after it, and room under it for what narrows the list. One
bar serves the room deck picker, the Decks list and Take your seats.

```html
<mc-search-bar value="wasp" placeholder="Search your decks" clear-label="Clear" search-stop="search" escape-clears>
  <mc-button slot="start" label="Filters"></mc-button>
  <mc-chip label="Grid"></mc-chip>
  <div slot="below">...filter chips...</div>
</mc-search-bar>
```

| Attribute           | Type    | Meaning                                              |
| ------------------- | ------- | ---------------------------------------------------- |
| `value`             | string  | The text the screen has taken (never a live draft)   |
| `placeholder`       | string  | While empty, translated                              |
| `focus-placeholder` | string  | While empty and focused (a Steam pad)                |
| `clear-label`       | string  | The clear button name, translated                    |
| `max-length`        | number  | Longest text (80)                                    |
| `debounce`          | number  | Typing pause in ms (140)                             |
| `clear-stop`        | string  | The clear button's focus stop key                    |
| `escape-clears`     | boolean | Escape empties a filled field first                  |
| `keep-focus`        | boolean | Enter keeps the caret in (a field that submits)      |
| `search-stop`       | string  | The field focus stop key (`data-stop`)               |
| `wrap`              | boolean | The row wraps                                        |
| `hide-search`       | boolean | The field is out of the row; the other controls stay |

Slots: `start` (before the field), the default slot (after it), `below` (under the row).
Custom properties: `--search-bar-height` (44px), `--search-bar-gap` and `--search-bar-below-gap` (6px),
`--search-bar-align` (stretch), `--search-bar-field-basis` (0%).

Events: the field's own `mc-search`, `mc-submit` and `mc-search-focus` (composed, so they cross the bar). `field` gives the
`mc-search-field` for a scene caret.
