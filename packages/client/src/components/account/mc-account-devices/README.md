# mc-account-devices

`<mc-account-devices>`

The signed-in section of the Account page (#1159): the account's devices (name, platform, last seen, a "This device"
badge on the current one), Rename on each, Sign out on every other one, then "Sign out all other devices" and "Sign out
of this device". Renaming swaps the row's name for a text field with Save and Cancel; the typed name lives in the page's
state and comes back in `model` (`AccountDevicesModel`, `../shared/account-models.types.ts`).

| Property | Type                  | Notes |
| -------- | --------------------- | ----- |
| `model`  | `AccountDevicesModel` |       |

| Event        | Detail                                                                                                                                                |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mc-account` | `rename-start` (`id`), `rename-input`, `rename-save`, `rename-cancel`, `device-sign-out` (`id`), `sign-out-others`, `sign-out-this`, `delete-account` |

Everything is inert while `model.busy`. Slot: the default slot sits between the sign-out buttons and the danger zone ("Your profile" on the Account page).

Focus stops: `device:<id>:rename`, `:sign-out`, `:name`, `:save`, `:cancel`,
`sign-out-others`, `sign-out-this`, `delete-account` (red, set apart at the bottom). Needs `@mc/ui` defined
(`mc-button`, `mc-text-field`). The page imports `mc-account-devices/mc-account-devices` once.
