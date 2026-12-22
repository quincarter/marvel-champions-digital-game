# mc-account-data

`<mc-account-data>`: "Your data" on the signed-in Account page (#1159): Export my data, Import a save file and a status
line. Slotted into `mc-account-devices` under "Your profile".

| Property | Type               | Notes                            |
| -------- | ------------------ | -------------------------------- |
| `model`  | `AccountDataModel` | `shared/account-models.types.ts` |

Events: `mc-account` with `data-export` or `data-import`. No slots or parts. Focus stops: `data-export`, `data-import`.
