# mc-chat-lines

The room chat's lines in one natively scrolling column (the lobby's Chat panel and the in-game chat dialog). Mine are in a
heavier frame, and the server's own words (`server`, its welcome message) are on a caution fill. A change of `model.toEnd` scrolls the column to the newest line.

```html
<mc-chat-lines .model="${{ lines, empty: "No messages yet", toEnd }}" list-key="list:chat"></mc-chat-lines>
```

| Property   | Type             | Notes                                     |
| ---------- | ---------------- | ----------------------------------------- |
| `model`    | `ChatLinesModel` | lines, the empty words, the `toEnd` count |
| `list-key` | `string`         | the scroller's `data-key` (`list:chat`)   |

Raises no events. `scroller` is the column, for the pad's stick.

Right-click or a touch hold (`onHold`) on a line opens an `mc-context-menu` in its own shadow root with one entry, "Copy" (`model.copy`; no menu without it): a bottom sheet with a Cancel row (`model.cancel`) on a touch press or a viewport under 600px, an anchored popup otherwise. Copy writes the selection if it lies inside that line, else the line's message without the name. Focus returns to what had it when the menu closes.

Copy is a mouse and touch route only (right-click, or a touch hold); the keyboard route is Ctrl+C on a selected piece of a line, which the lines keep selectable. A line arriving while the menu is open scrolls the column, and a scroll dismisses the menu: that is expected. A right-click that would open no menu (no `copy` label, or off a line) is left to the browser. A held left mouse button never opens it.

After Copy a polite status line inside the element (`model.copied` / `model.copyFailed`) says "Copied" or "Couldn't copy" for about two seconds. The write uses `navigator.clipboard.writeText`, then `document.execCommand("copy")` on a scratch field; only when both fail does it say it failed. The text to copy (the selection inside the line, else the line's message) is taken when the menu opens.
