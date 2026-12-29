# mc-inspect-sections

The sections Rules & state and the phone sheet's body list under a card's own words: callouts, Right now (green when the card can be
played, red when not) with the lines under it ("Can hit.", "Not Rhino.", "Traits."), Words to know, Cards that matter
here, the per player cost, How this works, timing, notes, chip rows, keyword definitions (`mc-keyword-card`), Your play, history, or a line saying
there is nothing. Presses inside are relayed as the one `mc-inspect-page` event (`dom/feature-relay.ts`).

## Properties

| Name    | Type                   | Meaning                                  |
| ------- | ---------------------- | ---------------------------------------- |
| `input` | `InspectSectionsInput` | What to list; its `ground` is reflected. |

`--inspect-gap` sets the space between sections (16px).

## Events

`mc-inspect-page` `{ type: "keyword" | "card" | "rules", ... }`, bubbling and composed.

## Slots

None. Focus stops: `keyword:<id>`, `chip:<kind>:<id>`, `notice-link`. A second icon of one kind is `chip:keyword:<id>:2`.
