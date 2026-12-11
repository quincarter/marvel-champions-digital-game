# Between scenarios (page)

`<mc-campaign-between-page>`

A guest's page in an online campaign room while the host runs the steps between scenarios: every seat's status, a waiting line, my hero's controls, the questions and the group proposals, in the shared campaign frame (`mc-campaign-page`).

## Properties

| Name                    | What it is          |
| ----------------------- | ------------------- |
| `model`                 | `BetweenPageModel`. |
| `phone`, `wide`, `busy` | Set from the model. |

## Events

- `mc-campaign-between` (`CampaignBetweenEvent`), from any part

## Files

- `McCampaignBetweenPage.ts`: the class
- `mc-campaign-between-page.ts`: the define file (registers the element once)
- `mc-campaign-between-page.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
