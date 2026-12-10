# mc-lobby-resume

The Resume section of a campaign room's banner (`mc-lobby-campaign` draws it): whose copy of the run is where
(docs/online-campaigns.md 6.4). Local to the lobby.

- **Host:** one row per seat holder (hero, holder, standing: up to date, catching up, newer than yours, different from
  yours, no copy; the seat they held last time), a boxed "Start is blocked" note with why and how to clear it, a line
  when the
  host's own copy is older, and who should host instead (the newest holder).
- **Guest:** a status line for this device's copy, the "no copy is kept" line with its way out, and, when the copy is
  another line than the table's, the conflict prompt with Replace and Keep mine.

```ts
html`<mc-lobby-resume .model=${model}></mc-lobby-resume>`;
```

| Property | Type                       | Notes                                                                                                       |
| -------- | -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `model`  | `LobbyResumeModel \| null` | Words are translated. `rows`, `blocked`, `hostBehind`, `handTo`, `own`, `prompt` are each optional content. |

Events: a press on the prompt's button raises `mc-pressed`; the `FeatureRelay` turns it into `mc-room-lobby` with
`{ type: "campaign", what: "replace" | "keep" }` (stops `campaign-replace`, `campaign-keep`). No slots.

Parts: none. Standing is also a mark (check, tilde, bang, dash) and a dashed border, never colour alone.
