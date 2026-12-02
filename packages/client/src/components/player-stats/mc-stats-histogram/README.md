# mc-stats-histogram

The "Show more" popup of a card strip: every card of the list as a bar, most first.

## Usage

```ts
html`<mc-stats-histogram .more=${model} @mc-stats-more-close=${close}></mc-stats-histogram>`;
```

## Properties

| Name   | Type                   | Meaning                               |
| ------ | ---------------------- | ------------------------------------- |
| `more` | `StatsMoreModel`, null | The strip's whole list and its words. |

## Events

| Name                  | Meaning                                |
| --------------------- | -------------------------------------- |
| `mc-stats-more-close` | Close, or a tap on the scrim. Bubbles. |

## Slots

None.
