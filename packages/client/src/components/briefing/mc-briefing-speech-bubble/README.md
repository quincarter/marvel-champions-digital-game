# Briefing speech bubble

`<mc-briefing-speech-bubble>`

The white speech bubble of the story line: a 3px ink border, an offset ink shadow and a tail pointing left at the portrait. The speaker is named in Hero Red capitals over the words when the story names one.

## Usage

```html
<mc-briefing-speech-bubble></mc-briefing-speech-bubble>
```

## Properties

| Name      | Kind      | What it is                                           |
| --------- | --------- | ---------------------------------------------------- |
| `text`    | attribute | The line, already translated.                        |
| `speaker` | attribute | Who says it, already translated; none for narration. |
| `tail`    | attribute | `left` (default), `down` (fills the host) or `up`.   |

## Custom properties

| Name               | What it does                                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| `--bubble-size`    | The words' size (default 15px).                                                                           |
| `--bubble-tail-at` | Where along the bubble a down or up tail leaves it (default 50%).                                         |
| `--bubble-pad`     | The bubble's padding (default 12px 16px).                                                                 |
| `--mc-bubble-pop`  | An `animation` naming `mc-bubble-pop`, such as `mc-bubble-pop 360ms 120ms ease-out both`: the bubble pops |
|                    | open from its tail and settles with a small bounce. Scale and opacity only; the words are always there.   |

## Events

- none

## Files

- `McBriefingSpeechBubble.ts`: the class
- `mc-briefing-speech-bubble.ts`: the define file (registers the element once)
- `mc-briefing-speech-bubble.styles.ts`: the constructible stylesheet
- `mc-briefing-speech-bubble.types.ts`: the property and event types
- `__tests__/`: the tests
