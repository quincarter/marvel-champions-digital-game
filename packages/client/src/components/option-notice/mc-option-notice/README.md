# mc-option-notice

The "only one option" notice (#412): a dialog listing every option on a card, the one taken solid and marked, the others
faded with why they were not offered. With no option left (#1655) every one is faded. The words scroll; the buttons are a fixed footer.

## Usage

```ts
element.model = { id: 1, heading, lead, rows, buttons, stacked: false, glyphs };
```

## Properties

| Name    | Type                | Meaning                              |
| ------- | ------------------- | ------------------------------------ |
| `model` | `OptionNoticeModel` | The notice at the head of the queue. |

`scroller` (getter): the words' scroll container.

## Events

`mc-activate` `{ key }` (`ok`, `never`) and `mc-dialog-dismiss`, bubbling and composed.

## Slots

None. Focus stops: `ok`, `never`.
