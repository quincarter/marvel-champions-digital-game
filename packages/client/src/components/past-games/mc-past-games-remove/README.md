# mc-past-games-remove

The "Remove from history" sheet of Past games (#1159): an ink `mc-dialog` over the page that deletes finished games for
good. For one game (`mode: "one"`) it is a question with the warning that the game also leaves stats and every synced
device. For several (`mode: "many"`) it adds platform and device chips (from each game's `lastPlayedOn`), a From and To
day (on the game's `createdAt`), "older than" presets and a live preview ("12 games, 5 wins"). Nothing is removed until a
filter is chosen.

| Property | Type                            |
| -------- | ------------------------------- |
| `model`  | `PastGamesRemoveModel`, or null |

Stops: `remove:platform:<value>`, `remove:device:<value>`, `remove:older:<days>`, `remove:from`, `remove:to`,
`remove:cancel`, `remove:confirm`.

Events: `mc-past-games` with `remove-toggle`, `remove-older`, `remove-day`, `remove-confirm`, `remove-cancel`. A scrim tap
cancels unless the removal is running. Needs `@mc/ui` defined.
