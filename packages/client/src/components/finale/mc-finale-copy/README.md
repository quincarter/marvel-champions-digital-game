# Finale copy

`<mc-finale-copy>`

The finale's words and buttons: the caption, the headline, the stat boxes, the big button and the outline button that reads the run again.

## Properties

| Name    | What it is          |
| ------- | ------------------- |
| `model` | `FinaleCopyModel`.  |
| `phone` | A smaller headline. |

## Events

- `mc-finale`: `primary`, `reread`.

## Files

- `McFinaleCopy.ts`: the class
- `mc-finale-copy.ts`: the define file (registers the element once)
- `mc-finale-copy.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests

The `compact` attribute puts the headline on one line where it fits and tightens the boxes, for a column the campaign
moment shares (#1682).
