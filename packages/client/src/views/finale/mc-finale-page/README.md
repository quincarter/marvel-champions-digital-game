# Campaign Finale (page)

`<mc-finale-page>`

The campaign's last page: the comic grid beside the copy, or a page spread over the copy band (`components/finale/`).

## Properties

| Name     | What it is                                               |
| -------- | -------------------------------------------------------- |
| `model`  | `FinalePageModel` (`components/finale/finale.types.ts`). |
| `phone`  | Reflected from the model: stacked, scrolling.            |
| `spread` | Reflected from the model: a page spread, not the grid.   |

## Events

- `mc-finale`: a `FinaleEvent` (`primary`, `reread`, `page`, `back`, `retry`).

## Files

- `mc-finale-page.ts`: the element (registered inline: it loads once)
- `mc-finale-page.styles.ts`: the stylesheet
- `__tests__/`: the tests

A campaign with a signature moment of its last win (`model.moment`, `components/campaign/moments/`, #1682) shows it
above the run panel. On a wide screen the moment is compact, it and the run panel share one scroller (with a bottom fade
while there is more) and the headline stands on one line above the buttons (a page spread takes the grid's place beside them). A phone, which scrolls, shows
the moment after the comic, before the headline; held sideways, before the comic.
