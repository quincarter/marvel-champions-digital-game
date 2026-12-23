# mc-account-import

`<mc-account-import>`: a picked save file beside what is on this device, and the choices (#1159). The choices are data
(`model.choices`), so one can be added without changing the element. "Replace my account's data" (`replace`) only opens
the question (`mc-account-replace`), and is left out for an empty file.

| Property | Type                 | Notes                            |
| -------- | -------------------- | -------------------------------- |
| `model`  | `AccountImportModel` | `shared/account-models.types.ts` |

Events: `mc-account` with `import-choice` (`choice`). No slots or parts. Focus stops: `import-<key>`.
