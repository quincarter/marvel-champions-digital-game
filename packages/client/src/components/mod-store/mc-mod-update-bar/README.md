# mc-mod-update-bar

The bar over the grid: its words and the run's progress bar, Update all or Stop, Show them, and the install side's buttons (`bar.bulk`: Install all, Select; in Select mode Install selected, Select all or none, Cancel; issue #1274). Events: `mc-mod-store` `{ type: "update-all", action }` and `{ type: "bulk", action }`. Each button is a focus stop (`update-all`, `update-all-show`, `bulk-<action>`).

Properties are declared in `mc-mod-update-bar.types.ts`; the element holds no game state and computes nothing. Registered by its parent (`import ".../mc-mod-update-bar/mc-mod-update-bar.js"`), once. Tests: `__tests__/`.
