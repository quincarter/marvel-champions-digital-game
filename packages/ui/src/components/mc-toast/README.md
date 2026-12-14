# mc-toast

A short note at the foot of a screen: a link copied, why an action failed. It stands over its positioned parent, takes no
press and draws nothing while `text` is empty. The screen decides how long it stays (it sets and clears `text`).

```html
<mc-toast text="Link copied"></mc-toast>
```

| Property | Attribute | Type   | Meaning                                 |
| -------- | --------- | ------ | --------------------------------------- |
| `text`   | `text`    | string | What it says (translated); empty hides. |

CSS: `--mc-toast-bottom` (16px). It announces itself politely (`role="status"`). No events, no slots.

## `ready` variant (the room's ready check, #1490)

`variant="ready"` with a `ReadyToast` model (`mc-toast.types.ts`): the ink panel of the room toast with a `heading`, a
`detail` line, the `time` left at the right of the heading and a thin bar (`fraction`, 0 to 1, no transition: the scene
sets it each second). `rows` list each person's name and answer in words (`tone` only picks a small mark and colour); the
list scrolls inside the box (up to 8 rows). `buttons` are `mc-button`s (`primary`; `selected` is drawn pressed and
announced with `aria-pressed`; `glyph` is a small key hint). A toast with buttons is `role="alertdialog"`, else a group;
rows are announced politely. `closeName` (not null) adds a close button.

Events: `mc-toast-action` with `{ key, action }`, `action` being the button's `action`, or `dismiss` for the close button.
Parts: none. Slots: none.
