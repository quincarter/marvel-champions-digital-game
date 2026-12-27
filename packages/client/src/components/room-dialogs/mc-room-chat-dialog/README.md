# mc-room-chat-dialog

The in-game room chat over the board: an `mc-dialog` holding `mc-chat-lines`, `mc-chat-compose` (a real text field and Send)
and Close (`mc-popup-button`). The field lives as long as the dialog, so an arriving line or a resize keeps its caret.

```html
<mc-room-chat-dialog .model="${chatModel}"></mc-room-chat-dialog>
```

| Property | Type                  | Notes                                                      |
| -------- | --------------------- | ---------------------------------------------------------- |
| `model`  | `RoomChatDialogModel` | heading, lines, the draft, placeholder, Send's word, Close |

| Event            | Detail                                       |
| ---------------- | -------------------------------------------- |
| `mc-room-dialog` | `{ type: "press", key: "close" }`            |
| `mc-room-chat`   | `{ type: "send", via: "button" \| "enter" }` |

A desktop model sets `movable` (place and the handle's words): the box is a draggable window with Pop out and Close on
its title bar, a move raises `mc-dialog-move`, and Escape in the field closes. `popped` shows words and Bring back.

Stops: `move`, `popout`, `field`, `send`, `close`, `bring-back`. `compose` and `scroller` are for the scene.
