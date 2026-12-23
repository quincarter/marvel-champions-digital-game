# mc-cameo-picker

The dialog that chooses the ally a deck plans to bring with Cameo (#1655), mounted by `scenes/cameo-pick-sheet.ts`.

| Property | Type             | Notes                                              |
| -------- | ---------------- | -------------------------------------------------- |
| model    | CameoPickerModel | title, search, options, empty text and close label |

| Event           | Detail                                               |
| --------------- | ---------------------------------------------------- |
| mc-deck-builder | cameo-search, cameo-pick, cameo-inspect, sheet-close |

Focus stops: cameo-search, cameo-search-clear, cameo:<id>, cameo-close.

Uses: mc-cameo-option, mc-dialog, mc-search-bar.
