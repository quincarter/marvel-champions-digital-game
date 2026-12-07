# mc-unlocks-switches

The switches above the list, Unlock everything (`row:all`), Free picks (`row:free`, issue 1302) and print-and-play (`row:pnp`), each an `mc-switch-row`.

| Property       | Type                 | Meaning                    |
| -------------- | -------------------- | -------------------------- |
| `all`          | `UnlocksSwitchInput` | The Unlock everything row. |
| `freePicks`    | `UnlocksSwitchInput` | The Free picks row.        |
| `printAndPlay` | `UnlocksSwitchInput` | The print-and-play row.    |

Events: `mc-unlocks` `{ type: "all" }`, `{ type: "free" }` or `{ type: "pnp" }`.

Needs `@mc/ui` defined.
