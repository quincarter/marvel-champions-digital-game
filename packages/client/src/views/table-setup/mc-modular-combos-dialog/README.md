# mc-modular-combos-dialog

`<mc-modular-combos-dialog>`

Set up the table's saved modular set combinations (#1383), over the screen: an `mc-dialog` in one of two modes. `save`
names the sets chosen now (one name field, Cancel / Save); `load` lists the saved combinations, each with its sets and
Load / Delete (Delete asks once: Delete it / Keep), and Close. Mounted as an overlay by `scenes/modular-combos.ts`.

| Property | Type                     | Notes                                                                    |
| -------- | ------------------------ | ------------------------------------------------------------------------ |
| `model`  | ModularCombosDialogModel | mode, title, body, the accepted name, the problem line, rows, all labels |

| Event               | Detail                                                                               |
| ------------------- | ------------------------------------------------------------------------------------ |
| `mc-modular-combos` | `input` (`text`), `save`, `cancel`, or `load` / `delete` / `confirm` / `keep` (`id`) |

Focus stops: Save mode `field`, `cancel`, `save`; Load mode `load:<id>` and `delete:<id>` per row (`confirm:<id>` and
`keep:<id>` while a row asks), then `cancel`. `field` is the name field (`restoreValue`, `focusInput`, `blurInput`).

Needs `@mc/ui` defined (`mc-dialog`, `mc-text-field`, `mc-popup-button`).
