# mc-account-page

`<mc-account-page>`

The Account screen (#1159, phase 3) as one element that only composes: the ink top bar, the line "An account is
optional. Your recovery code keeps working", the state's notice (unavailable, offline, error with Try again, "Your account
was deleted", or an unfinished deletion with Finish deleting), the sign-in section (`mc-account-sign-in`), the
signed-in devices (`mc-account-devices`) or "This device already has saves" (`mc-account-existing-saves`), "Your profile" (`mc-account-profile-links`: Cloud sync, Save data, Your stats,
Trophy Room, Past games, in every state, so the page is the profile hub; signed in, it sits above "Delete my account"), and the "Sign out of this device?" or "Delete your account?" question over
everything while it is asked. The route (`views/account/mc-account-route`) sets `model` and hears `mc-account`.

| Property | Type               | Notes                                   |
| -------- | ------------------ | --------------------------------------- |
| `model`  | `AccountPageModel` | `mc-account-page.types.ts`              |
| `phone`  | attribute          | Set from the model: the phone's layout. |

| Event        | Detail                                                                     |
| ------------ | -------------------------------------------------------------------------- |
| `mc-account` | `AccountEventDetail` (`components/account/shared/account-events.types.ts`) |

Focus stops: `back`, `retry`, `delete-finish`, `existing-replace`, `existing-merge`, `existing-cancel`, `existing-backup`, the sections' stops (`profile:<target>`), `recovery-use` and `recovery-keep`, and `ok`,
`cancel` while the question is up. The page is reached from the Title's profile button (`chrome:profile`) and Cloud sync's Account button; nothing redirects
to it. Cloud sync and Save data open over it; Your stats and Past games return to it on Back; the Trophy Room returns to the Title.

Signed in, "Your data" (`mc-account-data`) sits under "Your profile". A picked save file takes the page as
`mc-account-import`, then `mc-account-game-pick` for "Choose games" or `mc-account-replace` for "Replace my account's
data"; Back and Escape leave one step at a time.
