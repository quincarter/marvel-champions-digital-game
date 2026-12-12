# mc-pack-link

A small tile for a pack the open pack requires or includes: its cover and name, as a press control (`ModStorePress`). A tap, or the focus route's Enter, opens that pack's page. Stop: `link:<group>:<pack id>` (`requires` or `includes`, so a pack in both groups has two stops). Events: `mc-mod-store` `{ type: "open-pack", id, from }`, `from` being that stop, which Back returns the focus to.

The cover is a pack picture, not a card, so it raises no card hover (the grid's pack tiles have none either). Properties are declared in `mc-pack-link.types.ts`; the element holds no game state and computes nothing. Registered by its parent (`mc-pack-links`), once. Tests: `__tests__/`.
