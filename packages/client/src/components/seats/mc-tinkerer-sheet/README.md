# mc-tinkerer-sheet

The Tinkerer sheet of Take your seats (#1558): raised when Random, under the "Random hero draws from: Tinkerer" setting,
rolls a hero and aspects the player has no deck for. A scrim over the whole screen, a box with the title, the rolled
aspects as stamps (`mc-aspect-stamps`), the message, Create deck / Import deck / Reroll, and a Back button. It decides
nothing: the scene opens the deck builder, the import box, or rolls again.

```html
<mc-tinkerer-sheet .model="${tinkererSheetModel}"></mc-tinkerer-sheet>
```

Mount it as its own region over the page (it fills its host: `position: absolute; inset: 0`), so the scrim covers the
screen and a tap outside the box closes it and presses nothing beneath. `@mc/ui` must be defined (`mc-button`,
`mc-aspect-stamps`).

| Property | Type                                            | Notes                                       |
| -------- | ----------------------------------------------- | ------------------------------------------- |
| `model`  | `TinkererSheetModel \| null` (`seats.types.ts`) | words arrive translated; null draws nothing |

| Event      | Detail                                                           |
| ---------- | ---------------------------------------------------------------- |
| `mc-seats` | `{ type: "tinkerer", choice: "create" \| "import" \| "reroll" }` |
| `mc-seats` | `{ type: "tinkerer", choice: "close" }`: Back, the scrim, Escape |

Focus stops: `tinkerer-create`, `tinkerer-import`, `tinkerer-reroll`, `tinkerer-close`. The pad's B / Cancel is the
scene's `onCancel`.
