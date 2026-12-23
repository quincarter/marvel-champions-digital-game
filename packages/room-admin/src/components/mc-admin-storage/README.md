# mc-admin-storage

What the server stores: its rooms with their sizes, and the backups (daily or not, how many are kept, make one now,
download one, restore from a file). A column of the Content page.

| Property  | Type                    | Meaning                                         |
| --------- | ----------------------- | ----------------------------------------------- |
| `view`    | `StorageView`           | Its words, from the worker                      |
| `state`   | `FormState`             | Of the switch and the number of backups to keep |
| `storing` | `StorageWork \| null`   | A backup being made, or a file being read       |
| `stored`  | `StorageResult \| null` | What the last of those came to                  |

It raises no events: its buttons send commands to the worker through the store.
