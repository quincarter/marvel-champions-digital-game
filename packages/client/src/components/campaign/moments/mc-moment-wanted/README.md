# mc-moment-wanted

Mutant Genesis's signature moment on the campaign Briefing (#1682): a brick wall with a poster for every mutant the log
tracks and the run's heroes in the middle, each stamped At large (free in the log), Taken
(recorded as held) or Missing (not in the log).

```html
<mc-moment-wanted .model="${wantedMomentModel}"></mc-moment-wanted>
```

| Property | Type                | Meaning                                                              |
| -------- | ------------------- | -------------------------------------------------------------------- |
| `model`  | `WantedMomentModel` | From `view/campaign-moment/mut_gen.ts`; every string already worded. |

No events, slots, parts or focus stops. While it plays the host carries `entering` (`EntranceController`): a press or a
key ends it, and less motion (system or app setting) shows the end at once.
