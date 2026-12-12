# mc-mod-settings-sheet

One installed mod's settings, as a sheet over the Mod Store (the gear on its page opens it, #1424). It draws the same `mc-settings-list` as Extras' Mod settings tab (`mc-extras-mods`) from the same rows (`modPackSettingsRowsOf`), so switches, choices and a house rule's "on by default" save the same way, through the same press (`applyModSetting`).

Properties: `size` (`wide` | `phone`) and `sheet` (`ModSettingsSheetModel`: the pack's name, the "Mod settings" kicker, the close button's words and the rows), declared in `mc-mod-settings-sheet.types.ts`. Events: `mc-mod-store` `{ type: "mod-setting", pack, setting, value }` (a row) and `{ type: "mod-settings-close" }` (Close). Focus stops: `settings-close` and one `mod:<pack>:<setting>[:<value>]` per control. Back, B and Escape close it from the flow. It is a shared `mc-dialog` (ink tone): a tap on the scrim, or a swipe down from the grab handle on a phone or tablet, closes it like Close; the store's focus route keeps Tab.

Registered by the page (`mc-mod-store-page`), once. Tests: `__tests__/`.
