# mc-room-run-picker

`<mc-room-run-picker>`

The room host's "Choose a campaign run" dialog, opened over the lobby once the Campaign mode is picked
(`scenes/room-run-picker.ts`). One row for each campaign run in progress on the host's device (name, box and place, heroes)
with a Choose button, and Close. `status` stands in for the list (reading, none, could not read); `note` says why the last
choice failed.

| Property | Type               | Notes                                                |
| -------- | ------------------ | ---------------------------------------------------- |
| `model`  | RoomRunPickerModel | title, intro, status, note, the rows, the Close word |

| Event          | Detail                    |
| -------------- | ------------------------- |
| `mc-room-mode` | `run` (`runId`), `cancel` |

Focus stops: `run:<id>` per row, `cancel`. A Choose is a `mc-popup-button`, so a swipe that lifts over a row presses
nothing (issue #227). Needs `@mc/ui` defined (`mc-dialog`, `mc-popup-button`).
