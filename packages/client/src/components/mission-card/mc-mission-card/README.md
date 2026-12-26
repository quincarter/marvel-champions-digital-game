# mc-mission-card

What this mission does that a normal game does not (issue #1681), shown as a campaign battle opens, where the game log's
panel stands. A comic page: the mission's name and a heading, one line of story (the Briefing's speech bubble, or the
narrator's yellow caption box), the points, and a footer that never scrolls.

It fills the box its host gives it (`height: 100%`), so the host must have a definite height. Container queries: bigger
type in a tall column; under 260px of height the header is one line, and from 560px wide the buttons stand at the side.

| Property        | Type                       | Notes                                                      |
| --------------- | -------------------------- | ---------------------------------------------------------- |
| `model`         | `MissionCardModel \| null` | null draws nothing; every word already translated          |
| `reducedMotion` | boolean (`reduced-motion`) | the app's setting; set it with or before the first `model` |

`scroller` is the scrolling part (the pad's right stick).

**Events:** `mc-mission-card` `{ type: "more" | "guide" | "close" }` (bubbles, composed). The element keeps no state of
its own: on `more` the owner passes a model with `open` flipped and the matching `labels.more`.

**Focus stops:** `more` (only when a point has more to say than its lead), `guide`, `close`. No slots or parts.

**Entrance:** once a session for each `mission` (`campaign/shared/entrance.controller.ts`), under 1.2 s; none under
reduced motion; any press ends it.
