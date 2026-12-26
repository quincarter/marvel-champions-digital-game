# mc-moment-front-page

Fear No Evil's signature moment on the campaign Aftermath and Finale (#1682): the Daily Bugle's front page, with a headline on the
case just closed, the run's first hero still standing in newsprint and the run's other cases as side stories (MC60 pp. 8, 28).

```html
<mc-moment-front-page .model="${frontPageMomentModel}"></mc-moment-front-page>
```

| Property | Type                   | Meaning                                                          |
| -------- | ---------------------- | ---------------------------------------------------------------- |
| `model`  | `FrontPageMomentModel` | From `view/campaign-moment/fne.ts`; every string already worded. |

No events, slots, parts or focus stops. While it plays the host carries `entering` (`EntranceController`): a press or a
key ends it, and less motion (system or app setting) shows the end at once.

The `compact` attribute (`momentTemplate(moment, { compact: true })`, the Finale on a wide screen) prints a small page:
the earlier cases as their names and stamps, their sentences kept for a screen reader.
