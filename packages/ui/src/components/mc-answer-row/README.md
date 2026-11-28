# mc-answer-row

A block of words with the chips that answer it: a bold heading, a line under it, an optional note, and the chips
(`mc-chip`). One element for the Epic sheet's table and reach rows and the name-conflict sheet's clash rows.

```ts
html`<mc-answer-row heading="Table 2" detail="Pod A" .answers=${[watch, drop]}></mc-answer-row>`;
html`<mc-answer-row look="boxed" heading=${line} tone="done" .answers=${[replace, keep]}></mc-answer-row>`;
html`<mc-answer-row
  look="card"
  heading=${name}
  .picture=${picture}
  card-id=${id}
  .answers=${[attack]}
></mc-answer-row>`;
```

| Property  | Type                       | Meaning                                                                                                                                            |
| --------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `heading` | string                     | The bold first line.                                                                                                                               |
| `detail`  | string                     | The line under it (a clash's status in words).                                                                                                     |
| `tone`    | `pending` / `done`         | The detail reports an answer given: ticked green in the boxed look. The words say it, not the colour.                                              |
| `note`    | string                     | A line between the words and the chips (why no hero can).                                                                                          |
| `look`    | `plain` / `boxed` / `card` | `plain`: no frame, chips stacked. `boxed`: parchment frame, chips side by side. `card`: a picture at the left, chips stacked, the chosen chip red. |
| `picture` | `PictureSource` or null    | The card look's picture (56x78).                                                                                                                   |
| `card-id` | string                     | The card the picture stands for: hover opens the popover, a hold inspects.                                                                         |
| `answers` | `McAnswerChip[]`           | `stop`, `label`, `action`, and optional `disabled`, `selected`, `tone: "alert"` (red fill).                                                        |

## Events

`mc-pressed` (bubbles, composed): `{ action, hold }` from a chip. `mc-card-hover`, `mc-card-hover-end`, `mc-card-inspect`
from the picture, with a `card-id`.

## Slots and custom properties

No slots. `--chip-size` (13px) sets the chips' lettering. Focus stops: each chip's `stop`.
