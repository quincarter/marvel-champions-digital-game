# mc-media-language

First step of the installed app's first launch (#1486): choose the language of the menus and the cards.

| Property                                    | Meaning                                        |
| ------------------------------------------- | ---------------------------------------------- |
| `kicker`, `heading`, `body`, `later`, `cta` | The words, already translated.                 |
| `options`                                   | `MediaLanguageOption[]`: id, own name, a line. |
| `picked`                                    | The chosen language's id.                      |

Events: `mc-media-pick` (detail: the id, on each pick), `mc-media-next` (Continue). Slots: none. Parts: none.
Focus stops: `language:<id>`, `next`.
