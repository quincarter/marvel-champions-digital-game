# mc-dialog

A paper box with a 4px ink border over a scrim: a heading, a body that scrolls natively and a footer. A tap on the scrim raises mc-dialog-dismiss. It fills the overlay region it is mounted in.

```html
<mc-dialog></mc-dialog>
```

| Property | Type    | Notes                    |
| -------- | ------- | ------------------------ |
| heading  | string  | the title, translated    |
| width    | number  | the box widest, px (520) |
| tall     | boolean | fills the height         |

| Event             | Detail             |
| ----------------- | ------------------ |
| mc-dialog-dismiss | a tap on the scrim |

The parent imports `mc-dialog/mc-dialog` once; shared `@mc/ui` elements are defined by the ui entry.

## Movable

`movable` (with `move-label`) makes the box a small window that stays modal: it starts low on the left, its title bar drags
it (mouse, pen, touch). The handle (`data-stop="move"`), pressed with Enter or a pad's A, takes the arrows and moves it
24px a press, never past an edge; Escape or B (`release`), a second press or a blur gives them back. Each move
raises `mc-dialog-move` `{ x, y }`; the host keeps the place and hands it back as `place`. `heading-end` holds the bar's
buttons, which do not drag it. `--dialog-height` is its height (420px).
