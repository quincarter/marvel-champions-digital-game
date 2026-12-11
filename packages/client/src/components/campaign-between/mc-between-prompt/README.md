# Between scenarios prompt

`<mc-between-prompt>`

One seat's question: the hero, the printed text and its page, the answers, Keep none and Confirm. Read-only on another seat's question; everyone sees every seat's pick.

## Properties

| Name    | What it is            |
| ------- | --------------------- |
| `model` | `BetweenPromptModel`. |

## Events

- `mc-campaign-between` (`pick` from an option, `confirm`, `decline`)

## Files

- `McBetweenPrompt.ts`: the class
- `mc-between-prompt.ts`: the define file (registers the element once)
- `mc-between-prompt.styles.ts`: the constructible stylesheet
- `__tests__/`: the tests
