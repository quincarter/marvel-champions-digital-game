# mc-moment-photograph

NeXt Evolution's signature moment on the campaign Briefing (#1682): Hope's worn photograph, a scratch for each damage the
log records for her, and the Morlocks saved written under it. It drops onto the wall, is taped down, then the scratches
and tally marks draw, within 1.8 s.

```html
<mc-moment-photograph .model="${photographMomentModel}"></mc-moment-photograph>
```

| Property | Type                    | Meaning                                                                |
| -------- | ----------------------- | ---------------------------------------------------------------------- |
| `model`  | `PhotographMomentModel` | From `view/campaign-moment/next_evol.ts`; every string already worded. |

No events, slots, parts or focus stops. While it plays the host carries `entering` (`EntranceController`): a press or a
key ends it, and less motion (system or app setting) shows the end at once.
