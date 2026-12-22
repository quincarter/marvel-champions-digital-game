# mc-admin-room-mods

Which mods a host may turn on in a room (#1454), on the Content page: any mod, only the ones on the owner's list, or
none. With the list as the rule, the list is shown with a search of the mod store under it; a mod the store doesn't list
is added by its exact ID. Every press is saved at once.

## Properties

| Property | Type                 | Meaning                                                                                     |
| -------- | -------------------- | ------------------------------------------------------------------------------------------- |
| `view`   | `ContentPlayersView` | `rule`, and `mods` (the list and what the search found) while the rule is `chosen`.         |
| `state`  | `FormState`          | `field` `"modRule"` or `"chosenMods"` with `error` or `done` is said under the three rules. |

## Events

- `mc-admin-mod-rule`: `{ rule }`.
- `mc-admin-mod-choose`: `{ id, on }`, to add a mod or take it out.
- `mc-admin-mod-find`: `{ query }`; the worker searches.

## Test ids

`.chosen` and `.found` lists; `[data-mod="<id>"]` on each row's button.
