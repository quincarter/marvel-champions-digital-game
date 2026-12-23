# mc-account-replace

`<mc-account-replace>`: the question before a save file takes the place of the account's saves (#1159): what is deleted,
what replaces it, then Export a backup first, the destructive Replace everything and Cancel.

| Property | Type                  | Notes                            |
| -------- | --------------------- | -------------------------------- |
| `model`  | `AccountReplaceModel` | `shared/account-models.types.ts` |

Events: `mc-account` with `replace-backup`, `replace-confirm` or `replace-cancel`. No slots or parts. Focus stops:
`replace-backup`, `replace-confirm`, `replace-cancel`; the route lands the focus on Cancel.
