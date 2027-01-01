# mc-seats-team

The wide layouts' collapsed seats (#1096): one bubble row with each seat as an avatar (the hero's art crop, or a dashed slot
with its number; the picking seat has the heavy red frame and a filled number tab), a short summary and "Edit seats". On the
narrow layouts, shut, `model.deck` ("<hero> · <deck>") is a third, truncated line, also in the accessible name. The
whole bubble is one focus stop. Pressing it opens the four seat cards under it; pressing it again shuts them.

```html
<mc-seats-team .model="${team}"></mc-seats-team>
```

| Property | Type                                | Notes                                 |
| -------- | ----------------------------------- | ------------------------------------- |
| `model`  | `SeatsTeamModel` (`seats.types.ts`) | words arrive translated; wide layouts |

| Event      | Detail                             |
| ---------- | ---------------------------------- |
| `mc-seats` | `{ type: "toggle", what: "team" }` |

Focus stop: `team-toggle`. An avatar with a hero carries `data-card` (the identity card), so the mouse hover popover
opens on it.
