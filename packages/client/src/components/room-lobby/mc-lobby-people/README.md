# mc-lobby-people

Who is in the room. Under a section heading, each person is a card (name, a boxed role such as HOST, the device as words beside a
small platform icon, and the seats / build line); with `compact` each is one line (`line`, as the Epic and Competitive panels
show people). No press; used by `mc-lobby-seats`, `mc-lobby-epic` and `mc-lobby-competitive`.

```ts
html`<mc-lobby-people .model=${{ heading: "People", rows, compact: false }}></mc-lobby-people>`;
```

| Property | Type                       | Notes                                                    |
| -------- | -------------------------- | -------------------------------------------------------- |
| `model`  | `LobbyPeopleModel \| null` | every word arrives translated; `platform` picks the icon |

A card with a `ping` shows it as its own small line under the device (`42 ms · Good`) beside three signal bars; the
bars follow `pingQuality` (`data-quality` = good, fair, poor or none) and the words are always there. Compact lines
already end with the ping.

The heading is `mc-section-heading` (`import "@mc/ui"`).
A person model may carry `ready` (their ready-check answer in words): a boxed `.ready` line on the full card; the compact `line` already ends with it (#1490).

A person model may carry `remove` (the host's Remove `LobbyButtonModel`, for a room that offers `remove`; never on the host's own card or the
viewer's): an `mc-lobby-button` under the card (beside the line when compact). The element has its own `FeatureRelay`, so the press leaves as
the `mc-room-lobby` event (#1598). The scene's keyed action asks first (Remove, Remove and keep out, Cancel).
