# mc-lobby-seat-banner

The line about the player's own seat on another device (#886, docs/seat-moves.md), drawn under the room lobby's header
beside the host hand-over line (`views/room-lobby/mc-room-lobby-page` places it).

```ts
html`<mc-lobby-seat-banner .model=${{ kind, heading, detail, claim, close }}></mc-lobby-seat-banner>`;
```

| Property | Type                           | Notes                                                               |
| -------- | ------------------------------ | ------------------------------------------------------------------- |
| `model`  | `LobbySeatBannerModel \| null` | null draws nothing and sets `hidden`; every word arrives translated |

| Kind        | Says                                                                                 |
| ----------- | ------------------------------------------------------------------------------------ |
| `moving`    | "Moving your seat here..." while a claim is unanswered                               |
| `problem`   | why the seat did not move, with `claim` (try again) when this device may and `close` |
| `moved`     | "Your seat is on your other device now", with `claim` ("Take it back") when it can   |
| `elsewhere` | "You're playing on another device", with `claim` ("Continue here")                   |

Events: a press on `claim` or `close` raises `mc-pressed` with the model's `command` (`{ type: "setting", key }`); the
section's `FeatureRelay` turns it into `mc-room-lobby`. Attribute `kind` mirrors `model.kind`. No slots.
