# Campaign mark

`<mc-campaign-mark>`

A small word in a coloured box beside a row of the campaign log: "NEW", "HELPS YOU", "AGAINST YOU". The word says it; the
colour only makes it quick to find.

## Usage

```html
<mc-campaign-mark label="New" tone="help"></mc-campaign-mark>
```

## Properties

| Name    | Kind      | What it is                                        |
| ------- | --------- | ------------------------------------------------- |
| `label` | attribute | The word, already translated.                     |
| `tone`  | attribute | `help` (green), `harm` (red) or `plain` (yellow). |

## Events

- none

## Files

- `McCampaignMark.ts`: the class
- `mc-campaign-mark.ts`: the define file (registers the element once)
- `mark-template.ts`: `markTemplate(mark)` and `freshOf(mark)`, for a row that may carry one
- `mc-campaign-mark.styles.ts`: the constructible stylesheet
- `mc-campaign-mark.types.ts`: the tone and the model a row carries
- `__tests__/`: the tests
