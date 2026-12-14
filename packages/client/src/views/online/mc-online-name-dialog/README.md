# mc-online-name-dialog

`<mc-online-name-dialog>`

The "Your name" prompt for online play, over the screen that needs a name (Play online the first time, Settings' Online
name row): an `mc-dialog` with the explanation, one name field and Cancel / Continue. Mounted as an overlay by
`scenes/online-name.ts`.

| Property | Type                  | Notes                                                                                          |
| -------- | --------------------- | ---------------------------------------------------------------------------------------------- |
| `model`  | OnlineNameDialogModel | title, body, placeholder, the accepted value, the problem line, button words, the Cancel glyph |

A model with `secret` (a locked room's password, #1454, asked by `scenes/room-lock.ts`) hides the typed text; the dialog is
otherwise the same.

| Event            | Detail                                   |
| ---------------- | ---------------------------------------- |
| `mc-online-name` | `input` (`text`), `continue` or `cancel` |

Focus stops: `field`, `cancel`, `continue`. `field` is the name field (`restoreValue`, `focusInput`, `blurInput`).

Needs `@mc/ui` defined (`mc-dialog`, `mc-text-field`, `mc-popup-button`).
