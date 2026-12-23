# mc-admin-content-view

The Content page (owners only): what the server stores, and what players see when they join. A shell around its columns, each an element of its own.

| Property            | Type                           | Meaning                                                                     |
| ------------------- | ------------------------------ | --------------------------------------------------------------------------- |
| `view`              | `ContentView`                  | The page's words, from the worker                                           |
| `state`             | `FormState`                    | Of the forms on it                                                          |
| `storing`, `stored` | `StorageWork`, `StorageResult` | Handed to [`mc-admin-storage`](../../components/mc-admin-storage/README.md) |
