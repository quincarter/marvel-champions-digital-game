# mc-account-existing-saves

`<mc-account-existing-saves>`

"This device already has saves" (#1159): asked during a sign-in when this device and the account both hold saves. The
heading, what this device holds, what the account holds, then three choices each with a line saying what it does
(replace first and primary, merge, cancel), and "Save a backup file first" with its status line. Its words come in
`model` (`AccountExistingSavesModel`, `../shared/account-models.types.ts`).

| Property | Type                        | Notes |
| -------- | --------------------------- | ----- |
| `model`  | `AccountExistingSavesModel` |       |

| Event        | Detail                                                                         |
| ------------ | ------------------------------------------------------------------------------ |
| `mc-account` | `existing-saves` (`choice`: `replace`, `merge` or `cancel`), `existing-backup` |

Every control is disabled while `model.busy`.

Focus stops: `existing-replace`, `existing-merge`, `existing-cancel`, `existing-backup`. Needs `@mc/ui` defined
(`mc-button`). The page imports `mc-account-existing-saves/mc-account-existing-saves` once.
