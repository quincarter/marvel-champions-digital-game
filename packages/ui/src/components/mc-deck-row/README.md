# mc-deck-row

One deck on a list: the hero's picture, the deck's name, aspect stamps, where it came from, a legality verdict in words
(with a leading mark, never colour alone) and an action button. Built for Take your seats' "Pick a deck" sheet and
reusable by any deck list.

```html
<mc-deck-row .model="${row}" @mc-deck-pick="${(e) => seat(e.detail.deckId)}"></mc-deck-row>
```

| Property | Type                                      | Notes                         |
| -------- | ----------------------------------------- | ----------------------------- |
| `model`  | `McDeckRowModel` (`mc-deck-row.types.ts`) | every word arrives translated |

`McDeckRowModel`: `deckId`, `name`, `source`, `stamps` (`label`, `fill`, `ink`), `verdict`, `legal`, `picture`
(`PictureSource`), `seatLabel`, `disabled` (the reason, or null), and optional `status` (`ok`, `warning`, `blocked`,
`locked`), `mark` (the verdict's leading word or symbol) and `cardId` (the card the picture stands for).

| Event                                                   | Detail          | When                                                         |
| ------------------------------------------------------- | --------------- | ------------------------------------------------------------ |
| `mc-deck-pick`                                          | `{ deckId }`    | the button was pressed on an enabled row                     |
| `mc-card-hover`, `mc-card-hover-end`, `mc-card-inspect` | see `watchCard` | the picture, when `cardId` is set                            |
| `mc-image-error`                                        | `{ src, key? }` | a picture failed to load (re-raised from the tile, composed) |

A disabled row keeps its button, dimmed, with the reason as its tooltip; a press does nothing.

Focus stop: `deck:<deck id>` on the button (Enter is `click()`, which presses it).

Pictures: the screen keeps each picture's `PictureSource` (key and URL) through its `PictureLeases`, brackets a redraw
with `begin()` / `end()` and `watch(element)`s the page, so a stale pack URL is read again from `mc-image-error`.

## Browsing variant (the room deck picker)

Optional model fields, all backward compatible: `openStop` makes the row itself a press (stop key `openStop`; a tap anywhere
but the button raises `mc-deck-open` `{ deckId }`, the picture still opens the card popover), `pickStop` sets the button's
stop (default `deck:<id>`), `pickWhenDisabled` lets a dimmed button still raise `mc-deck-pick` with `disabled: true` so the
screen can say why, `heavy` wears the heavier frame (chosen or in use), and an empty `verdict` draws no verdict line.

## Seat look (a room's seat)

`look="seat"` is the deck part of a seat of a room (`mc-lobby-seat-row`): frameless, a 56px hero picture (a framed "?" when
`model.blank`), `model.eyebrow` (a small capitals line) over the name, `model.source` and `model.lines` under it, `model.dim`
for a placeholder name. The owner's own content goes in two slots: `words` (after the lines: who holds the seat, a note) and
`actions` (its buttons, at the right, in place of the action button). No verdict, no stamps, no action button.
