# Run issue

`<mc-run-issue>`

One issue of the run in its state: finished (grey villain or colour page, paper footer, a press to open it and a READ chip), current (ink ground, red frame, teaser), or sealed (a mark, or the page as a few big pixels).

## Properties

| Name     | What it is                  |
| -------- | --------------------------- |
| `model`  | `RunIssueCardModel`.        |
| `layout` | `column`, `stack` or `row`. |

## Events

- `mc-run`: `open`, `read`.

## Files

- `McRunIssue.ts`: the class
- `mc-run-issue.ts`: the define file (registers the element once)
- `mc-run-issue.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
