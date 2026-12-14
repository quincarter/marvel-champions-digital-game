# mc-room-text-dialog

`<mc-room-text-dialog>`

The one-line text prompt a room asks for (#1454), over whatever screen the player is on: a guest's room password, the
password a host chooses for its room, the host's password change and a room's name. An `mc-dialog` with the explanation,
one field and Cancel / Continue. Mounted as an overlay by `scenes/room-text.ts`. The name prompt for online play is
`mc-online-name-dialog`; this one is its sibling for text a room asks for.

| Property | Type                | Notes                                                                                                        |
| -------- | ------------------- | ------------------------------------------------------------------------------------------------------------ |
| `model`  | RoomTextDialogModel | title, body, placeholder, the accepted value, `secret` (hides what is typed), the problem line, button words |

| Event          | Detail                                   |
| -------------- | ---------------------------------------- |
| `mc-room-text` | `input` (`text`), `continue` or `cancel` |

Focus stops: `field`, `cancel`, `continue`. `field` is the text field (`restoreValue`, `focusInput`, `blurInput`).

Needs `@mc/ui` defined (`mc-dialog`, `mc-text-field`, `mc-popup-button`).
