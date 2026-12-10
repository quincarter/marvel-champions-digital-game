# mc-lobby-campaign

The banner of a campaign room's lobby (`mc-lobby-seats` draws it above the seats): a "CAMPAIGN" heading, the run's name, the
issue it is on next, its heroes, and the buttons the model offers (Campaign log for anyone holding the room's copy, Stop the
campaign for the host).

```ts
html`<mc-lobby-campaign .model=${{ heading, name, issue, heroes, buttons }}></mc-lobby-campaign>`;
```

| Property | Type                         | Notes                                                                                          |
| -------- | ---------------------------- | ---------------------------------------------------------------------------------------------- |
| `model`  | `LobbyCampaignModel \| null` | words are translated; `buttons` are full button models (stops `campaign-log`, `campaign-stop`) |

Events: a press on a button raises `mc-pressed` with its `command` (`{ type: "campaign", what: "log" | "stop" }`); the section's
`FeatureRelay` turns it into `mc-room-lobby`. No slots.

When the model carries `resume`, the banner ends with an `mc-lobby-resume` (the host's Resume panel, or a guest's copy status
line and conflict prompt); see its README.
