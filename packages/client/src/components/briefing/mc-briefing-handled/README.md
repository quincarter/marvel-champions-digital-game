# Briefing handled for you

`<mc-briefing-handled>`

"Handled for you": one framed list of what setup did automatically, under the section heading. While the issue waits on a call, or is still composing, a line saying so stands in for the list.

## Usage

```html
<mc-briefing-handled></mc-briefing-handled>
```

## Properties

| Name    | Kind     | What it is      |
| ------- | -------- | --------------- |
| `model` | property | `HandledModel`. |

## Entrance

The rows are a `mc-enter-rows` list: they arrive one after another when a page sets `--mc-enter-row`
(`components/campaign/shared/README.md`).

## Events

- none

## Files

- `McBriefingHandled.ts`: the class
- `mc-briefing-handled.ts`: the define file (registers the element once)
- `mc-briefing-handled.styles.ts`: the constructible stylesheet
- `mc-briefing-handled.types.ts`: the property and event types
- `__tests__/`: the tests
