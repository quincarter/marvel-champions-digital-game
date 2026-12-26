# mc-moment-board

Agents of S.H.I.E.L.D.'s signature moment on the Aftermath and the Finale (#1682): the Executive Board round a table, a lamp that burns lower as
secrets mount, a flipped member's chair turned away (MC50 pp. 6, 9). It never reads or says who the mole is.

```html
<mc-moment-board .model="${boardMomentModel}"></mc-moment-board>
```

| Property | Type               | Meaning                                                          |
| -------- | ------------------ | ---------------------------------------------------------------- |
| `model`  | `BoardMomentModel` | From `view/campaign-moment/aos.ts`; every string already worded. |

No events, slots, parts or focus stops. While it plays the host carries `entering` (`EntranceController`): a press or a
key ends it, and less motion (system or app setting) shows the end at once.
