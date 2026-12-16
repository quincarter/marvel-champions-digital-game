# mc-unlock-splash-page

The campaign unlock splash (#1524) as a page: title, the next box (`mc-unlock-box`), the heroes and scenarios (`mc-unlock-shelf`), the rewards (`mc-unlock-badge`) and the foot (`mc-unlock-actions`). It only composes: the scene sets `model.stage` as the reveal advances (`scenes/campaign/unlocks/`), and any click while it plays says `skip`. The body scrolls; the foot never does.

| Property | Type                    | Meaning                                  |
| -------- | ----------------------- | ---------------------------------------- |
| `model`  | `UnlockSplashPageModel` | Everything it shows, already translated. |

Reflected: `phone`. Events: `mc-unlock-splash` (`UnlockSplashEvent`). Focus stops: `skip` while it plays, then `continue` and `back`. Routed by `mc-unlock-splash-route` at `/campaign/unlocks`.
