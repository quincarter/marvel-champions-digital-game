# mc-replay-menu

What a replay's bar has no room for on an upright phone (#659): a dialog with a grid of buttons, in groups, over Close.
The buttons scroll when they outgrow the screen; Close is a fixed footer.

## Usage

```ts
element.model = {
  heading,
  groups: [[{ key: "share", label, kind: "secondary" }]],
  close: { key: "close", label: closeLabel, kind: "primary" },
  glyphs: {},
};
```

## Properties

| Name    | Type              | Meaning                                                            |
| ------- | ----------------- | ------------------------------------------------------------------ |
| `model` | `ReplayMenuModel` | The heading, the groups of `PopupButton`s, Close and their glyphs. |

`scroller` (getter): the buttons' scroll container.

## Events

`mc-activate` `{ key }` (a button's key, from `mc-popup-button`) and `mc-dialog-dismiss`, bubbling and composed.

## Slots

None. Focus stops: each button's key, then Close's.
