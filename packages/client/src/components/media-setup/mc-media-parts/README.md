# mc-media-parts

"Download the game's art" (#1486): the parts with their sizes, the total, the free space after, and the buttons.

| Property                                                                            | Meaning                                                                |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `heading`, `body`, `totalLabel`, `freeLabel`, `download`, `waitLabel`, `laterLabel` | The words, already translated.                                         |
| `rows`                                                                              | `MediaPartRow[]`: a `required` row is ticked and fixed, others switch. |
| `total`, `freeAfter`                                                                | The formatted sizes.                                                   |
| `addShare`                                                                          | The download's share of the free space now (0 to 1).                   |
| `metered`, `meteredNotice`                                                          | On mobile data: the notice and a Wait for Wi-Fi button.                |
| `blocked`, `blockedNotice`                                                          | The total does not fit: the notice, and Download is off.               |

Events: `mc-media-toggle` (a row id), `mc-media-start` (`{ wifiOnly }`), `mc-media-later`. Slots: none.
Focus stops: `part:<id>`, `download`, `wifi`, `later`.
