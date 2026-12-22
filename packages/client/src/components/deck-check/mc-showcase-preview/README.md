# mc-showcase-preview

The Showcase deck picture (#1556) in a shared `mc-dialog`, before it leaves the game: the picture whole, the "Show usage" switch (`mc-switch-row`), the hand-out buttons (Save and Copy on a computer; Share on a phone whose share sheet takes files, else Save) and Close. A tap on the scrim, or a swipe down from the grab handle, closes it. While the picture is made the frame says so; when none could be made it says that instead and offers Try again.

On a short, wide screen (`isShowcaseSideScreen`: landscape and at most 500px tall, a phone held sideways, measured on the screen it is drawn in, `dom/screen-watch.ts`) it lays out side by side, reflected as `layout="side"`: the picture on the left at the full height, the title, the switch, the buttons and the status line stacked on the right (the dialog draws no heading of its own, and keeps the title as its `label`). Everywhere else (`layout="stack"`) the controls sit in the dialog's footer under the picture.

## Properties

| Name      | Type                           | Meaning                                                |
| --------- | ------------------------------ | ------------------------------------------------------ |
| `preview` | `ShowcasePreviewModel \| null` | What it shows, already translated; null draws nothing. |

`ShowcasePreviewModel` (`mc-showcase-preview.types.ts`):

- `heading`, `alt`, `closeLabel`.
- `src`: the JPEG's object URL; empty while it is made, or when it couldn't be.
- `marks`: how many cards the picture marks as most used, on the picture as `data-marks` (the e2e reads it).
- `busy` and `busyLabel`: the picture is being made; the last one stays on show, dimmed, and the switch and hand-out buttons wait.
- `failed`, `failedLabel` and `retryLabel`: no picture could be made and none is being made; the frame says `failedLabel` and offers Try again (`retry`).
- `holding`: a Copy is still making its PNG; the switch and Try again wait, so the picture it copies from stays.
- `usage`: the switch (`title`, `detail`, `state`, `on`).
- `buttons`: `{ id: "save" | "copy" | "share", label }`.
- `status` and `tone`: a one-line result (`role="status"`, `data-tone`).

## Events

`mc-deck-check`: `{ type: "showcase-preview", action }`, `action` one of `save`, `copy`, `share`, `usage`, `retry`, `close`. It cancels the dialog's `mc-dialog-tab`: Deck check's focus route keeps Tab.

## Focus stops

`showcase-usage`, `showcase-save`, `showcase-copy`, `showcase-share`, `showcase-retry` (only when the picture failed), `showcase-close`.

Registered once by its parent (`mc-deck-check-page`). Tests: `__tests__/`.
