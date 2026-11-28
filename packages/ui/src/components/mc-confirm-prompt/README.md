# mc-confirm-prompt

A yes/no pop-up: an `mc-dialog` with a title, a sentence and a row of `mc-popup-button`s. Used by the End turn confirm
(and the adjusted-game warning) and by Unlock this by hand.

## Usage

```ts
html`<mc-confirm-prompt
  .heading=${"End your turn?"}
  .body=${"You can still play a card."}
  .buttons=${[
    { key: "cancel", label: "Keep playing", kind: "secondary" },
    { key: "ok", label: "End turn", kind: "primary" },
  ]}
  .glyphs=${glyphs}
></mc-confirm-prompt>`;
```

## Properties

| Name      | Type             | Meaning                                                                      |
| --------- | ---------------- | ---------------------------------------------------------------------------- |
| `heading` | `string`         | The title, translated.                                                       |
| `body`    | `string`         | The sentence; a blank line is a paragraph.                                   |
| `buttons` | `PopupButton[]`  | The buttons, left to right.                                                  |
| `glyphs`  | `ControlGlyphs`  | The key or pad glyph on a button, by its key.                                |
| `width`   | `number`         | The box's widest, px (560).                                                  |
| `tone`    | `paper` \| `ink` | `ink`: Pause's Concede, a bold sentence and Bangers buttons above the sheet. |
| `locked`  | `boolean`        | A tap on the scrim answers nothing.                                          |
| `alert`   | `boolean`        | The box is an alertdialog.                                                   |
| `label`   | `string`         | The box's assistive name when it has no heading.                             |

## Events

`mc-activate` `{ key }` from a button; `mc-dialog-dismiss` from the scrim. Both bubble and are composed.

## Slots

None. Focus stops: each button's `key`.
