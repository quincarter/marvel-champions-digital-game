# mc-settings-page

Settings as one element: a framed paper page over the dimmed table (`mc-settings-shell look="page"`). Its ink bar holds the title, the search toggle and a worded Close; under it the tabs (or the search field), joined to the page; and one scrolling body of the open tab's sections or, with something typed, the search results (`mc-search-results`). The same six tabs on every screen; on a phone the page fills it.

| Property | Type                | Meaning              |
| -------- | ------------------- | -------------------- |
| `model`  | `SettingsPageModel` | What the page shows. |
| `phone`  | attribute           | Set from the model.  |

Events: `mc-settings` `SettingsEventDetail` from any section; `back`, `search` and `tab` from the bar and rail; `mc-search` and `mc-search-focus` from the field, passed through.

Needs `@mc/ui` defined.
