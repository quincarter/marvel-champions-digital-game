# mc-room-mode-picker

`<mc-room-mode-picker>`

The room host's "Choose a game mode" dialog over the lobby: four boxes (`mc-room-mode-tile`), the info panel for the mode in
focus (`mc-room-mode-info`) and Close / Play. Wide (900px and up) the info sits beside the boxes; narrower it sits under
them. Mounted as an overlay by `scenes/room-mode-picker.ts`.

| Property | Type                | Notes                                                     |
| -------- | ------------------- | --------------------------------------------------------- |
| `model`  | RoomModePickerModel | title, the tiles, the info, button words, why Play is off |

| Event          | Detail                                                     |
| -------------- | ---------------------------------------------------------- |
| `mc-room-mode` | `pick` (`mode`), `over` (`mode` or null), `play`, `cancel` |

Focus stops: `mode:standard`, `mode:epic`, `mode:competitive`, `mode:campaign`, `play`, `cancel`.

Needs `@mc/ui` defined (`mc-dialog`, `mc-press-card`, `mc-popup-button`).
