# Campaign issue pips

`<mc-campaign-pips>`

The issues of a campaign as a strip of boxes on an ink ground: a filled light box for an issue done, the red one (ringed in light) for the issue up next, an outlined one for the rest. The state is the fill and the ring, and the strip carries its words as one label for assistive technology.

## Usage

```html
<mc-campaign-pips></mc-campaign-pips>
```

## Properties

| Name     | What it is                                                 |
| -------- | ---------------------------------------------------------- |
| `pips`   | `PipState[]`: `done`, `current` or `empty`, one per issue. |
| `label`  | The strip's accessible name, already translated.           |
| `height` | Box height in px (7).                                      |

## Events

- none

## Files

- `McCampaignPips.ts`: the class
- `mc-campaign-pips.ts`: the define file (registers the element once)
- `mc-campaign-pips.styles.ts`: the constructible stylesheet
- `mc-campaign-pips.types.ts`: the property and event types
- `__tests__/`: the tests
