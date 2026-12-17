# mc-media-splash

The download splash of the installed app's first launch (#1486): percent and megabytes done, a bar, speed and time left,
what is downloading now, a line per part, and Play now. A failure shows a notice with Try again.

| Property                                                                                                                     | Meaning                                   |
| ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `heading`, `percent`, `doneLabel`, `speed`, `left`, `nowLabel`, `current`, `play`, `playNote`, `progressLabel`, `retryLabel` | The words and numbers, already formatted. |
| `fraction`                                                                                                                   | 0 to 1: the bar.                          |
| `parts`                                                                                                                      | `MediaSplashPart[]`.                      |
| `failure`                                                                                                                    | A notice with Try again, or empty.        |

Events: `mc-media-play`, `mc-media-retry`. Slots: none. Focus stops: `retry`, `play`.
