# mc-pack-gear

The gear on an installed pack's page whose pack declares settings (or is a house rule): a 44px icon button (an inline SVG cog, ink with a paper rim) that opens that pack's settings in a sheet over the store. A press control (`ModStorePress`): the press and the release both on it. Stop: `gear`. Events: `mc-mod-store` `{ type: "mod-settings", pack }`.

Properties: `pack` (the pack id) and `label` (tooltip and `aria-label`, already translated), declared in `mc-pack-gear.types.ts`. It holds no state. Registered by its parent (`mc-pack-actions`), once. Tests: `__tests__/`.

It sits on a pack's page, not on a grid tile: a tile is on a scrolling region, where a control must not sit.
