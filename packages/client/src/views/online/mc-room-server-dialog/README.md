# mc-room-server-dialog

`<mc-room-server-dialog>`

Play online > Change server and Settings > More > Room server (issue #1395): which server hosts online rooms. An `mc-dialog` with a short explanation
(Custom is for a server you or a friend run; everyone in a room must use the same one), an Official / Custom choice,
for Custom an address field and a Check button, the notes the check left (what was found, a version warning, or a plain
error), a password field when the server found wants its password, and Cancel / Save. Mounted as an overlay by `scenes/room-server.ts`, which keeps the choice, the text and the
check, and lets Save through only after the typed text passed its check. On the way into a room or a live game (#1456) Save reads "Join" or "Watch",
and `model.fixed` leaves out the Official / Custom choice when the link named the server. `model.locked` asks for a room's own server's password
and nothing else: the address is words, and Check shows only until the server answered.

| Property | Type                  | Notes                                                                                         |
| -------- | --------------------- | --------------------------------------------------------------------------------------------- |
| `model`  | RoomServerDialogModel | words, mode, address value, check and save availability (a string says why not), notes, glyph |

| Event            | Detail                                                                                                                       |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `mc-room-server` | `choose` (`mode`), `input` (`text`), `password` (`text`), `check`, `open` (`where`: `account` or `code`), `save` or `cancel` |

`model.need` (a self-hosted server that asks for an account or a recovery code this device doesn't have) draws a title, text
and stacked full-width actions after the notes; the first is primary, and pressing one raises `open`. `model.privacy` is a
small muted paragraph at the end of the body.

Focus stops: `official`, `custom`, `field` and `check` (Custom only), `password` (while the server wants one), `account` and `code` (the need block's actions, when set), `cancel`, `save`. `field` is the address field
(`restoreValue`, `focusInput`, `blurInput`).

Needs `@mc/ui` defined (`mc-dialog`, `mc-text-field`, `mc-popup-button`).
