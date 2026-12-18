# mc-showcase-preview

The Showcase deck picture (#1556) in a shared `mc-dialog`, before it leaves the game: the picture whole, the "Show usage" switch (`mc-switch-row`), the hand-out buttons (Save and Copy on a computer, Share on a phone) and Close. A tap on the scrim, or a swipe down from the grab handle, closes it.

## Properties

| Name      | Type                           | Meaning                                                |
| --------- | ------------------------------ | ------------------------------------------------------ |
| `preview` | `ShowcasePreviewModel \| null` | What it shows, already translated; null draws nothing. |

`ShowcasePreviewModel` (`mc-showcase-preview.types.ts`): `heading`, `src` (the JPEG's object URL, empty while it is made), `alt`, `busy` and `busyLabel`, `usage` (`title`, `detail`, `state`, `on`), `buttons` (`{ id: "save" | "copy" | "share", label }`), `closeLabel`, `status` and `tone` (a one-line result, `role="status"`).

## Events

`mc-deck-check`: `{ type: "showcase-preview", action }`, `action` one of `save`, `copy`, `share`, `usage`, `close`. It cancels the dialog's `mc-dialog-tab`: Deck check's focus route keeps Tab.

## Focus stops

`showcase-usage`, `showcase-save`, `showcase-copy`, `showcase-share`, `showcase-close`.

Registered once by its parent (`mc-deck-check-page`). Tests: `__tests__/`.
