# mc-data-table

Rows of facts under column headings: a real `<table>` whose first column names each row. Under 640px of its
own width each row becomes a card.

```html
<mc-data-table caption="Open rooms" empty="No rooms are open."></mc-data-table>
```

| Property  | Type           | Meaning                                                                   |
| --------- | -------------- | ------------------------------------------------------------------------- |
| `columns` | `DataColumn[]` | Heading and `narrow`: `title`, `line`, `end`, `foot` or `hide` on a phone |
| `rows`    | `DataRow[]`    | A stable `key` and one `DataCell` per column                              |
| `caption` | string         | What the table lists, for a screen reader                                 |
| `empty`   | string         | What it says with no rows                                                 |

A cell is `text`, with an optional `detail` line, `badge` (`{ label, tone }`, a stamp under the words), `href`, `stamp`
tone, `mono` or `alert`. A link is a plain link, and its
owner may route the click. A cell's `actions` are buttons in place of its text: pressing one raises `mc-row-action`
(`{ row, action }`, the two keys).
