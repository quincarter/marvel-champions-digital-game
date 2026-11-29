# mc-measured-list

The one measured, virtualized, keyed list a pool of cards is made of: `mc-windowed-list` plus the measuring a grid needs. It measures its own width, asks `layout(width)` for the columns and row height, and builds only the items near the viewport. The deck builder's pool and the Decks screen's pool are thin consumers of it.

```html
<mc-measured-list></mc-measured-list>
```

| Property       | Type                         | Notes                                                                               |
| -------------- | ---------------------------- | ----------------------------------------------------------------------------------- |
| count          | number                       | items                                                                               |
| layout         | (width) => MeasuredLayout    | columns, rowHeight, columnGap, rowGap, vars (CSS vars)                              |
| itemAt         | (index) => { key, template } | the item: its identity (a card id) and its look, asked only for items in the window |
| version        | any                          | a changed value draws the built items again                                         |
| topKey         | any                          | a changed value scrolls to the top                                                  |
| fallback-width | number                       | the width asked of `layout` before the first measure                                |

| Method / getter      | Notes                                                              |
| -------------------- | ------------------------------------------------------------------ |
| rectOfIndex(index)   | where item `index` is on screen, built or not (a focus stop)       |
| scrollToIndex(index) | brings the item into view                                          |
| resetScroll()        | back to the top                                                    |
| geometry / measures  | the layout of the measured width (geometry is null until measured) |

Events (`mc-size`, `mc-window`) come from the inner list and bubble.

Identity: a press that began on a card ends on that card, because items are keyed by the item's `key`, not by their place. A list that shrinks under a deep scroll keeps a valid window.
