# mc-account-import

`<mc-account-import>`: a picked save file beside what is on this device, and the choices (#1159). The choices are data
(`model.choices`), so one can be added without changing the element.

| Property | Type                 | Notes                            |
| -------- | -------------------- | -------------------------------- |
| `model`  | `AccountImportModel` | `shared/account-models.types.ts` |

Events: `mc-account` with `import-choice` (`choice`). No slots or parts. Focus stops: `import-<key>`.
