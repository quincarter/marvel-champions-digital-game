# Campaign status (page)

`<mc-campaign-status-page>`

A campaign screen with nothing to draw yet or nothing to do but leave: the ink bar and one message, with a Try again button for a failure that can be retried.

## Properties

| Name    | What it is                                                                         |
| ------- | ---------------------------------------------------------------------------------- |
| `model` | `CampaignStatusPageModel` (`components/campaign-status/campaign-status.types.ts`). |
| `phone` | Reflected from the model: tighter gutters.                                         |

## Events

- `mc-campaign-status`: a `CampaignStatusEvent` (`back`, `retry`).

## Files

- `mc-campaign-status-page.ts`: the element (registered inline: it loads once)
- `mc-campaign-status-page.styles.ts`: the stylesheet
- `__tests__/`: the tests
