# mc-unlock-badge

A stamp for one reward of the win ("Expert campaign unlocked", "+3 champion points") that slams down when shown.

| Property | Type                 | Meaning                                      |
| -------- | -------------------- | -------------------------------------------- |
| `text`   | `string`             | The words, already translated.               |
| `kind`   | `expert` \| `points` | Red plate or ink plate.                      |
| `shown`  | boolean attr         | The reveal has reached it (default: hidden). |
| `calm`   | boolean attr         | Reduced motion: no transition.               |
