# mc-extras-mods

The Mod settings tab: an `@mc/ui` `mc-settings-list` on an ink panel with a heading per loaded pack that declares settings, a switch row per toggle and a strip of cells per choice. Every switch and cell is a focus stop, `mod:<pack>:<setting>` (a choice's cells add `:<value>`). Presses are relayed as `mc-extras` (`ExtrasRelay`). Rows come from `view/mod-settings-model.ts`.

## Properties

| Name    | Type              | Meaning                        |
| ------- | ----------------- | ------------------------------ |
| `rows`  | `McSettingsRow[]` | Headings, switches and choices |
| `empty` | string            | What it says with none.        |

## Events

`mc-extras` `{ type: "mod-setting", pack, setting, value }`. `scroller` gives the list's scrolling element.
