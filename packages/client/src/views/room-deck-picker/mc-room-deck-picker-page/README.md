# mc-room-deck-picker-page

The room deck picker (a seated player picks the deck for their seat; the host presets one) as one element that only
composes: `mc-top-bar`, `mc-picker-controls`, `mc-deck-grid`, `mc-deck-details`, an `mc-toast` note and, while a deck is on
its way, an `mc-dialog` veil with the screen under it inert.

| Property | Type                                            |
| -------- | ----------------------------------------------- |
| `model`  | `RoomDeckPickerPageModel` (components `.types`) |

Event: `mc-room-picker` (`back`, `view`, `build`, `import-toggle`, `import-go`, `open`, `pick`, `panel`). The fields raise
`mc-search`, `mc-submit` and `mc-search-focus` themselves; pictures raise `mc-card-hover`, `mc-card-hover-end`,
`mc-card-inspect`. `decksScroller` and `detailsScroller` are the boxes the pad's stick and paging scroll.

Details arrangement: `presentation: "slide"` beside the decks, `"sheet"` over the body under the bar.
Needs `@mc/ui` defined.
