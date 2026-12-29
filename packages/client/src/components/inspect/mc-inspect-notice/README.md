# mc-inspect-notice

A callout in Inspect: Right now, How this works, Spent for good (with its link to the rule), the Team-Up callout.

## Properties

| Name     | Type                 | Meaning                                                                                      |
| -------- | -------------------- | -------------------------------------------------------------------------------------------- |
| `notice` | `InspectNoticeInput` | Tone (`yes`, `red`, `plain`, `blue`, `caution`, `team`, `team-quiet`), heading, words, link. |

## Events

The link is an `mc-chip` and raises `mc-pressed` `{ action: { type: "rules", query } }`; the section above relays it as `mc-inspect-page`.

## Slots

None. Focus stop: `notice-link`.
