# mc-room-host-notice

The host hand-over line drawn over the live table (#884), only in a room that offers `succession` and only while the room is
changing hands. A compact cousin of `mc-lobby-host-banner`; `dom/room-host-notice.ts` mounts it in the UI layer, loads it
lazily for a live room, and feeds it from `view/host-notice-model.ts`.

```ts
html`<mc-room-host-notice
  .model=${{ kind, heading, detail, claimsFrom, countdown, claim, decline }}
></mc-room-host-notice>`;
```

| Property | Type                          | Notes                                                               |
| -------- | ----------------------------- | ------------------------------------------------------------------- |
| `model`  | `RoomHostNoticeModel \| null` | null draws nothing and sets `hidden`; every word arrives translated |

| Kind           | Says                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------- |
| `vacant`       | "The host left.", a countdown to `claimsFrom`, then the `claim` button when this device may |
| `finding`      | "The host left. Finding a new host..."                                                      |
| `handing-over` | "Handing over hosting..."                                                                   |
| `offer`        | "Take over hosting?" aimed at this device, "Taking over...", with a `decline` button        |
| `changed`      | "[Name] is hosting now.", for a few seconds                                                 |

`claimsFrom` is `Date.now()` ms; the element ticks every 500 ms while it waits.

Events: `mc-room-host-notice` (bubbles, composed) with `{ action: "claim" | "decline" }`. Buttons are `mc-button`s, so a press
needs the press and the release on the button (no press on a finger lift). The host element takes no pointer; only the strip does.
Attribute `kind` mirrors `model.kind`. No slots, no parts.
