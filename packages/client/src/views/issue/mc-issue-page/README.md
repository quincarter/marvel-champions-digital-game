# Campaign Issue (page)

`<mc-issue-page>`

One finished issue: the villain with its stamp and recap, the attempts and what the winning attempt wrote to the log, and the previous / next switcher with REREAD (`components/issue/`).

## Properties

| Name    | What it is                                                        |
| ------- | ----------------------------------------------------------------- |
| `model` | `IssuePageModel` (`components/issue/issue.types.ts`).             |
| `phone` | Reflected from the model: the columns stack and the body scrolls. |

## Events

- `mc-issue`: an `IssueEvent` (`back`, `reread`, `prev`, `next`, `retry`).

## Files

- `mc-issue-page.ts`: the element (registered inline: it loads once)
- `mc-issue-page.styles.ts`: the stylesheet
- `__tests__/`: the tests
