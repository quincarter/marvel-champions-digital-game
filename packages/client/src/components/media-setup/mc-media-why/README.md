# mc-media-why

"Art and music now download separately" (#1486): shown once, to a player updating from an older version. Two bars compare
an update before and after; three ticked lines say what stays.

| Property                                               | Meaning                                     |
| ------------------------------------------------------ | ------------------------------------------- |
| `stamp`, `heading`, `body`, `cta`                      | The words, already translated.              |
| `beforeLabel`, `beforeSize`, `afterLabel`, `afterSize` | The two bars' captions and sizes.           |
| `afterShare`                                           | How much of the first bar the second fills. |
| `points`                                               | The reassurances.                           |

Events: `mc-media-next` (Continue), `mc-media-back` (Back). Slots: none. Focus stops: `next`, `back`.

## Controller glyphs

`confirmGlyph` (`ControlGlyph`, property): the Start glyph hung inside the main button while a controller is in use (`media-glyph.ts`, `mc-glyph-hint`); none draws nothing. `backGlyph` and `backLabel` draw a Back button (event `mc-media-back`) with the B glyph; an empty `backLabel` draws none.
