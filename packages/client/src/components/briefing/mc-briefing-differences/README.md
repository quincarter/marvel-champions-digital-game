# mc-briefing-differences

"What's different in this mission" (issue #1681): what this scenario does that a normal game does not, near the top of
the campaign Briefing. A headline per point; opened, each has its words and rulebook page. The points come already true
for the run (`view/mission-differences-model.ts`, data in `campaign/differences/`).

It starts open on a wide screen with no question waiting, and closed (headlines only) on a phone or under a pending call,
so the story and the call stay in reach. That is fixed the first time the player sees the issue's section; after that
only their own press changes it. A point with `items` shows them as a list under its words.

| Property | Type                       | Notes                       |
| -------- | -------------------------- | --------------------------- |
| `model`  | `DifferencesModel \| null` | nothing is drawn without it |

**Events:** `mc-briefing` `{ type: "mission-guide", section: "differences" }` (the guide button);
`mc-briefing-rendered` after each draw. The open / close press is the element's own.

**Focus stops:** `differences-more`, `differences-guide`. No slots or parts.
