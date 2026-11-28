# mc-settings-page

Settings as one element: the ink `mc-top-bar` with the search toggle, the tab rail (or the search field), and one scrolling body of the tab sections or, with something typed, the search results (`mc-pause-results`).

| Property | Type                | Meaning              |
| -------- | ------------------- | -------------------- |
| `model`  | `SettingsPageModel` | What the page shows. |
| `phone`  | attribute           | Set from the model.  |

Events: `mc-settings` `SettingsEventDetail` from any section; `back`, `search` and `tab` from the bar and rail; `mc-search` and `mc-search-focus` from the field, passed through.

Needs `@mc/ui` defined.
