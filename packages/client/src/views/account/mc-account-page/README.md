# mc-account-page

`<mc-account-page>`

The Account screen (#1159, phase 3) as one element that only composes: the ink top bar, the line "An account is
optional. Your recovery code keeps working", the state's notice (unavailable, offline, error with Try again, "Your account
was deleted", or an unfinished deletion with Finish deleting), the sign-in section (`mc-account-sign-in`) or the
signed-in devices (`mc-account-devices`), and the "Sign out of this device?" or "Delete your account?" question over
everything while it is asked. The route (`views/account/mc-account-route`) sets `model` and hears `mc-account`.

| Property | Type               | Notes                                   |
| -------- | ------------------ | --------------------------------------- |
| `model`  | `AccountPageModel` | `mc-account-page.types.ts`              |
| `phone`  | attribute          | Set from the model: the phone's layout. |

| Event        | Detail                                                                     |
| ------------ | -------------------------------------------------------------------------- |
| `mc-account` | `AccountEventDetail` (`components/account/shared/account-events.types.ts`) |

Focus stops: `back`, `retry`, `delete-finish`, the sections' stops, `recovery-use` and `recovery-keep`, and `ok`,
`cancel` while the question is up. The page is reached only from Cloud sync's Account button; nothing redirects to it.
