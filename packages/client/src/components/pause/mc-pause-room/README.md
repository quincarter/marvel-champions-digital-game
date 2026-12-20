# mc-pause-room

The host's room controls in Pause (#884): the co-host picker and Hand over hosting, with its confirm under the rows. Pause
shows it in place of the rules / log (wide) or the Table group (phone) while the Room menu button is on; only the host of a
room that offers `succession` has that button.

## Usage

```ts
html`<mc-pause-room .input=${model.room} tone="paper"></mc-pause-room>`;
```

## Properties

| Name    | Type               | Meaning                                                                   |
| ------- | ------------------ | ------------------------------------------------------------------------- |
| `input` | `PauseRoomInput`   | The two groups: rows are the other seated players who are here now.       |
| `tone`  | `"paper" \| "ink"` | The ground it sits on (the wide pane is paper, the phone's sheet is ink). |

## Events

`mc-pause` (bubbles, composed): `{ type: "room-host", id }` with `cohost:<seat>`, `handover:<seat>`, `handover-yes`, `remove:<id>` (the host's Remove, #1598) or
`handover-cancel`. A press needs the press and the release on the button (no press on a finger lift).

## Slots

None. Focus stops: `room:ready` (the host's Ready check, #1490; `input.ready`, and with `input.hosting: false` the only row), `remove-person:<id>` (`input.people`, the host's Remove rows), `room:cohost:<seat>`, `room:handover:<seat>`, `room:handover-yes`, `room:handover-cancel`.
