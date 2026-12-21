# mc-media-splash

The download splash of the installed app's first launch (#1486): percent and megabytes done, a bar, speed and time left,
what is downloading now, a line per part, and Play now. A failure shows a notice with Try again.

| Property                                                                                                                     | Meaning                                                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `heading`, `percent`, `doneLabel`, `speed`, `left`, `nowLabel`, `current`, `play`, `playNote`, `progressLabel`, `retryLabel` | The words and numbers, already formatted. An empty `retryLabel` hides Try again (the run has not finished). |
| `fraction`                                                                                                                   | 0 to 1: the bar.                                                                                            |
| `parts`                                                                                                                      | `MediaSplashPart[]`.                                                                                        |
| `failure`                                                                                                                    | A notice with Try again, or empty.                                                                          |

`waiting` (with `mobileLabel`): the download waits for Wi-Fi, so the notice offers Download on mobile data now instead of Try again.

Events: `mc-media-play`, `mc-media-retry`, `mc-media-mobile`. Slots: none. Focus stops: `retry`, `mobile`, `play`.

## Controller glyphs

`confirmGlyph` (`ControlGlyph`, property): the Start glyph hung inside the main button while a controller is in use (`media-glyph.ts`, `mc-glyph-hint`); none draws nothing.
