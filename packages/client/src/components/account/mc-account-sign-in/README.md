# mc-account-sign-in

`<mc-account-sign-in>`

The signed-out and signing-in sections of the Account page (#1159): Sign in with Google, Continue with Discord, Email
me a code, the address and code fields, and the "sign-in under way" line with Cancel. It keeps no text of its own: the
page holds what was typed and passes it back in `model` (`AccountSignInModel`, `../shared/account-models.types.ts`).

| Property | Type                 | Notes                                                                                                                                                                             |
| -------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `model`  | `AccountSignInModel` | `step` is `choose`, `email-address`, `email-code`, `waiting`, or (installed apps, #1482) `app-browser`, `app-waiting`, `app-code`. `forApp` heads the website's steps for an app. |

| Event        | Detail                                                                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `mc-account` | `sign-in` (`method`), `email-open`, `email-input`, `email-send`, `code-input`, `code-verify`, `cancel`, `app-browser`, `app-code-input`, `app-code-submit`, `app-return` |

Everything is inert while `model.busy`, except Cancel on the `waiting` step. Focus stops: `google`, `discord`, `email`,
`email-field`, `email-send`, `email-other`, `code-field`, `code-verify`, `code-cancel`, `cancel`, `app-browser`, `app-code-field`, `app-code-submit`, `app-again`, `app-return`. The `app-code` step shows the grouped code in `::part(app-code)`, selectable. Needs `@mc/ui` defined
(`mc-button`, `mc-text-field`). The page imports `mc-account-sign-in/mc-account-sign-in` once.

The three ways in are `mc-account-provider-button` (`google`, `discord`, `email`), defined by this element's define file.
