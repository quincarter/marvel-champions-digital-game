# mc-account-profile-links

`<mc-account-profile-links>`

The "Your profile" section of the Account page (#1159), the profile hub: a heading and one button per screen about the
player (Cloud sync, Save data, Your stats, Trophy Room, Past games). Always drawn, signed in or not and whether or not
accounts are offered. It holds no state and opens nothing itself: a press says which target, and the Account screen
(`scenes/account/flow.ts`) opens it.

| Property | Type                       | Notes                                                                                                                               |
| -------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `model`  | `AccountProfileLinksModel` | `mc-account-profile-links.types.ts`: heading, links (target, label), busy (links disabled and silent while an account action runs). |

| Event        | Detail                                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------ |
| `mc-account` | `{ type: "profile-link", target }`, `target` one of `cloud-sync` `save-data` `stats` `trophies` `past-games` |

Focus stops: `profile:<target>`. Needs `@mc/ui` defined (`mc-button`). The Account page imports
`mc-account-profile-links/mc-account-profile-links` once.
