# Campaign Run (page)

`<mc-run-page>`

Every issue of the campaign in printed order: a row of columns wide, a scrolling list on a phone, and the ink bar with the note and the one big button (`components/run/`). A campaign with a map (`campaign/maps/`) shows `mc-run-map` and `mc-run-plate` instead.

## Properties

| Name    | What it is                                      |
| ------- | ----------------------------------------------- |
| `model` | `RunPageModel` (`components/run/run.types.ts`). |
| `phone` | Reflected from the model: a scrolling list.     |

## Events

- `mc-run`: a `RunEvent` (`open`, `read`, `place`, `inspect`, `market`, `briefing`, `finale`, `back`, `retry`).

## Files

- `mc-run-page.ts`: the element (registered inline: it loads once)
- `mc-run-page.styles.ts`: the stylesheet
- `__tests__/`: the tests
