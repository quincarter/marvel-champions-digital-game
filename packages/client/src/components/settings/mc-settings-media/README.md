# mc-settings-media

The Downloaded media row of Settings in the installed app (#1486): per part (the cards of the card language, the English
cards beside another language, the music) installed or not, its size and a Download or Remove button; a button that cannot
be pressed now (the card language's own cards, no room) says why under the part. A download under way shows a bar, one
line of numbers, a note (what closing the game does to it) and Cancel; free space and a notice close the row. On the desktop a line names the folder it is all kept in (`folder`), with Change folder and, for a chosen one, Use the default folder; it turns into the question whether to move what is downloaded (Move it, Leave it, Cancel; with too little room there only Move it is off, `blocked` saying why), and while the folder is missing into Look again, Choose another folder and Use the default folder, with no parts above it. A line offers Add from a file (`file`: install the parts from one all-media file, with Get the file opening its download page). Once anything is installed a line offers Repair (`repair`: check every file, download damaged ones again). Where Settings can open it, a last line has "Run first launch again" (`restart`: the choose-language-and-download flow once more, nothing removed); it is off, with a reason, while a download runs. On the desktop, once anything is installed, a line has Remove all (`clear`): the first press turns it into the question, with Yes, remove all and Keep them. Settings shows it only where the app can download (`mediaStoreNow()`).

| Property | Meaning                                                                         |
| -------- | ------------------------------------------------------------------------------- |
| `input`  | `SettingsMediaInput` (`components/settings/settings.types.ts`), already worded. |

Events: `mc-settings` with `{ type: "press", key }` for `media:<part>:download`, `media:<part>:wifi` (on mobile data: the wait-for-Wi-Fi choice beside Download), `media:<part>:remove`, `media:repair`, `media:restart`, `media:clear`, `media:clear:link` (Keep them), `media:folder`, `media:folder:<button>` (`pick`, `default`, `leave`, `keep`), `media:cancel`.
Slots: none. Focus stops: `row:media:<part>:download`, `row:media:<part>:wifi`, `row:media:<part>:remove`, `row:media:repair`, `row:media:restart`, `row:media:clear`, `row:media:clear:link`, `row:media:folder`, `row:media:folder:<button>`, `row:media:cancel`.
