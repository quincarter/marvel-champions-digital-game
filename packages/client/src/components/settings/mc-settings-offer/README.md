# mc-settings-offer

The download a choice needs, drawn under its row in Settings (the version 2 style pictures under Card art style, in the
installed app): one line, a notice when the last try stopped, then Download (with Wait for Wi-Fi on mobile data). While it
runs, the progress bar and its line show above a disabled Download, which stays so the focus on it is not lost. A Download that cannot be pressed now says why.

| Property | Meaning                                                                       |
| -------- | ----------------------------------------------------------------------------- |
| `rowId`  | The id of the choice row it hangs under.                                      |
| `offer`  | `PartDownloadOffer` (`view/part-download-offer.ts`), already worded, or null. |

Events: `mc-settings` with `{ type: "press", key }` for `<rowId>:download` and `<rowId>:download-wifi`.
Slots: none. Focus stops: `row:<rowId>:download`, `row:<rowId>:download-wifi`.

Needs `@mc/ui` defined.
