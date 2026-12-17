# mc-settings-media

The Downloaded media row of Settings in the installed app (#1486): per part (the cards of the card language, the English
cards beside another language, the music) installed or not, its size and a Download or Remove button; a button that cannot
be pressed now (the card language's own cards, no room) says why under the part. A download under way shows a bar, one
line of numbers and Cancel; free space and a notice close the row. Settings shows it only where `mediaDownload().available`.

| Property | Meaning                                                                         |
| -------- | ------------------------------------------------------------------------------- |
| `input`  | `SettingsMediaInput` (`components/settings/settings.types.ts`), already worded. |

Events: `mc-settings` with `{ type: "press", key }` for `media:<part>:download`, `media:<part>:remove`, `media:cancel`.
Slots: none. Focus stops: `row:media:<part>:download`, `row:media:<part>:remove`, `row:media:cancel`.
