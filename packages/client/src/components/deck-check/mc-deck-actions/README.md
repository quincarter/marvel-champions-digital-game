# mc-deck-actions

Edit deck, Showcase and Start game (dimmed with its reason when no setup flow continues from here); `layout` is stack or row.

Properties are declared in `mc-deck-actions.types.ts`; the element holds no game state and computes nothing. Events: `mc-deck-check` `{ type: "edit" }`, `{ type: "showcase" }` and `{ type: "start" }`.

Showcase: `showcaseLabel`, `showcaseBusy` (disabled, label becomes `showcaseBusyLabel`), `showcaseStatus` (a one-line result under the buttons, `role="status"`, empty for none) and `showcaseTone` (`success`, `error` or empty, colors the status). In the narrow `row` layout Edit and Showcase share one line and Start game takes the line below.

Registered by its parent (`import "../mc-deck-actions/mc-deck-actions"`), once. Tests: `__tests__/`.
