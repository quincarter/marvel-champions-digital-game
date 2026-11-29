# mc-inspect-rules

The ink "Rules & state" panel beside the card in Inspect: title and Esc / Close, the side toggle, the sections
(`mc-inspect-sections`, scrolling) and the action buttons at the foot (`mc-inspect-actions`). `compact` is only the action strip.

## Properties

| Name    | Type                | Meaning                                          |
| ------- | ------------------- | ------------------------------------------------ |
| `input` | `InspectRulesInput` | What the panel says; its `compact` is reflected. |

`scroller` (getter): the sections' scroll container.

## Events

`mc-inspect-page` `{ type: "close" | "side" }`; sections and actions raise the rest.

## Slots

None. Focus stops: `close`, `side`, and those of its children.
