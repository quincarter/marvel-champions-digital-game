# mc-sync-chip

Device sync's status line and a **Sync now** button with a refresh mark, for the screens where a player checks their
progress (the Title footer, Your stats). The owner draws it only while sync is on. The whole chip is one press control
(`McPress`): the focus stop `sync-now` (`SYNC_NOW_STOP`), pressed by a tap, the focus route's `click()` or Enter / Space.

| Property | Meaning                                                                                       |
| -------- | --------------------------------------------------------------------------------------------- |
| `input`  | `SyncChipInput`: the status words, whether they need a look, the label, `busy`, `cooldown`.   |
| `action` | What a press reports in `mc-pressed` (default `"sync-now"`; Your stats gives its own detail). |

Attributes (reflected): `attention` (the status is one to look at; its words already say what is wrong), `disabled`
(a sync is running, or the two-minute cooldown after one: `view/sync-chip-model.ts`), `spinning` (the mark turns while a
sync runs, and for at least one turn after a press; slower under reduced motion).

Events: `mc-pressed` (`PressDetail`, its `action` the chip's). Nothing is raised while it is disabled.

The press itself does not sync: the owner calls `SyncChipWatch.syncNow()` (`sync/sync-chip-watch.ts`), which applies the
cooldown shared by every screen's Sync now.
