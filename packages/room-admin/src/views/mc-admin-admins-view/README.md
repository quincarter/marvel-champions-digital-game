# mc-admin-admins-view

The Admins page (owners only): who can sign in, what each role can do and the admin log.

| Property | Type         | Meaning                        |
| -------- | ------------ | ------------------------------ |
| `view`   | `AdminsView` | The page's words, from worker  |
| `error`  | string       | Why a row's button did nothing |
| `done`   | string       | What just went through         |

It raises no events: its buttons send commands to the worker through the store.
