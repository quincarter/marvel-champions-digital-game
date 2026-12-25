# Campaign Dossier (page)

`<mc-dossier-page>`

The whole Dossier screen as one element that only composes (`components/dossier/`): the faded box art, the ink top bar, the OVERVIEW / LOG / HEROES / ISSUES tab rail, the chosen tab's body and, on the Heroes tab, the ink action bar with the one edit button.

## Properties

| Name       | What it is                                                                                                  |
| ---------- | ----------------------------------------------------------------------------------------------------------- |
| `model`    | `DossierPageModel` (`mc-dossier-page.types.ts`).                                                            |
| `phone`    | Reflected from the model: tighter gutters and one column.                                                   |
| `entering` | Set while the entrance plays, once a session for a run and how many attempts it holds.                      |
| `turned`   | `next` or `prev`, from the first change of tab: which way the new tab wipes in. Never set with less motion. |

## Events

- `mc-dossier`: a `DossierEvent` (`back`, `tab`, `seat`, `edit-deck`, `issue`), from any part.
- `mc-dossier-rendered`: the controls sit where they will stay (once the entrance is over).

## Files

- `mc-dossier-page.ts`: the element (registered inline: it loads once)
- `mc-dossier-page.styles.ts`: the stylesheet
- `mc-dossier-page.types.ts`: the model
- `../responsive.styles.ts`: the gutters and bar height the phone attribute switches
- `__tests__/`: the tests
