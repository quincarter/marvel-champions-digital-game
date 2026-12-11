# mc-lobby-host-banner

The host hand-over line of the room lobby (#884), drawn under the header for every device in a room that offers `succession`
(`views/room-lobby/mc-room-lobby-page` places it; the in-game table can reuse it for its "Taking over..." notice).

```ts
html`<mc-lobby-host-banner
  .model=${{ kind, heading, detail, reasons, claimsFrom, countdown, claim, decline }}
></mc-lobby-host-banner>`;
```

| Property | Type                           | Notes                                                               |
| -------- | ------------------------------ | ------------------------------------------------------------------- |
| `model`  | `LobbyHostBannerModel \| null` | null draws nothing and sets `hidden`; every word arrives translated |

| Kind           | Says                                                                                                      |
| -------------- | --------------------------------------------------------------------------------------------------------- |
| `vacant`       | "The host left.", a countdown to `claimsFrom`, then `claim` ("Host this game") when this device may claim |
| `finding`      | "The host left. Finding a new host..." while successors are offered the game                              |
| `handing-over` | "Handing over hosting..." for everyone                                                                    |
| `offer`        | "Take over hosting?" aimed at this device, with `decline`; the claim itself is automatic (see the scene)  |
| `changed`      | "[Name] is hosting now." / "You're hosting now.", for a few seconds                                       |

`claimsFrom` is `Date.now()` ms on this device's clock; the element ticks every 500 ms while it waits, so the count and the
button change without a redraw. `reasons` lists who was tried and why they could not ("Ana: is missing a pack").

Events: a press on `claim` or `decline` raises `mc-pressed` with the model's `command` (`{ type: "setting", key }`); the
section's `FeatureRelay` turns it into `mc-room-lobby`. Attribute `kind` mirrors `model.kind` for the stylesheet. No slots.
