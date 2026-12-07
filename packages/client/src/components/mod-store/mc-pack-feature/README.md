# mc-pack-feature

The banner at the top of the Mod Store's grid that features a box set: its cover blown up and shaded behind, the cover whole at the left, a "Featured box set" tag, the name in display type, the summary, what one install brings and the state chip. A press control (`McPress`) with the same focus stop as a pack tile (`tile:<pack id>`); a tap, or the focus route's Enter, opens the pack. Events: `mc-mod-store` `{ type: "open-pack", id }`, or in Select mode (`feature.select`) `{ type: "toggle-select", id }`, as a pack tile does.

Properties are declared in `mc-pack-feature.types.ts`; the element holds no game state and computes nothing (`view/mod-store-page-model.ts` picks the pack). Registered by `mc-pack-grid`, once. Tests: `__tests__/`.
