# mc-unlock-hero

One hero of the cast a campaign win opened. An open hero is in full colour (the mouse over its picture raises `mc-card-hover` for the identity card); a locked one is a dark silhouette with a padlock and the hint that opens it ("Beat Rhino") under the name. The reveal belongs to `mc-unlock-shelf`.

| Property | Type              | Meaning                                  |
| -------- | ----------------- | ---------------------------------------- |
| `hero`   | `UnlockHeroModel` | Name, picture, `open`, `hint`, `cardId`. |

Reflected: `locked`. Events: `mc-card-hover` (from the picture of an open hero).
