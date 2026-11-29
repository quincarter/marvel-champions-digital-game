# mc-log-line

One line of a log: a tag column (a beat such as "R3.2", or a round such as "2.04") with the words hanging beside it. It is
the one log line of the pause log's moments and of a card's history in Inspect.

```html
<mc-log-line tag="R3.2" text="Spider-Man attacks Rhino" data-stop="moment:l7" .action=${{ type: "moment", id: "l7" }}></mc-log-line>
<mc-log-line look="history" tag="2.04" text="Played for 2."></mc-log-line>
```

| Property    | Type              | Meaning                                                                                     |
| ----------- | ----------------- | ------------------------------------------------------------------------------------------- |
| `tag`       | string            | The beat or round, left.                                                                    |
| `text`      | string            | The words, already translated.                                                              |
| `look`      | `log` / `history` | `log` (default): the pause moment. `history`: a ruled line (Inspect), `role="listitem"`.    |
| `data-stop` | string            | The Undo target's focus stop key (log look). Null (no attribute) when there is no `action`. |
| `action`    | unknown           | What a tap raises. With one, the log look is outlined, marked ↶ and 44px tall.              |

## Events

`mc-pressed` (bubbles, composed): `{ action, hold: false }`, from a tap (never the lift that ends a swipe) or the route's
`click()` on a line with an Undo target. A line without one raises nothing.

## Slots

None.
