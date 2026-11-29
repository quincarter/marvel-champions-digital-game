# mc-sync-chip

Device sync's status line and a **Sync now** button, for the screens where a player checks their progress (the Title
footer, Your stats). The owner draws it only while sync is on.

| Property | Meaning                                                                                 |
| -------- | --------------------------------------------------------------------------------------- |
| `input`  | `SyncChipInput`: the status words, whether they need a look, the button's label, busy.  |
| `action` | What a press reports in `mc-pressed` (default `"sync-now"`; Your stats gives a detail). |

Attributes: `attention` (reflected from the input): the status is drawn in the caution colour, and its words already say
what is wrong.

Events: `mc-pressed` (`PressDetail`, its `action` the chip's). The inner button's own `mc-press` never leaves the chip.
Nothing is raised while `busy`.

Focus: the button is the stop `sync-now` (`SYNC_NOW_STOP`).
