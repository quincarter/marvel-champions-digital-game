# mc-seats-part

A tap target around one control of Take your seats that has its own look. It adds no box (`display: contents`): the control inside keeps its `data-stop`. A tap, or the route's `click()` on the control, raises `mc-pressed` with `action` (a `SeatsEvent`; null does nothing), which the section's `FeatureRelay` turns into `mc-seats`.

| Property     | Meaning                          |
| ------------ | -------------------------------- |
| `action`     | What a press raises              |
| `holdAction` | What a hold raises (unused here) |
