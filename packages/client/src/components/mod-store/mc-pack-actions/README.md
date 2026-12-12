# mc-pack-actions

The buttons a pack's state offers (Install, Update, Remove, confirm, cancel); an unavailable one stays dimmed and says why. The gear (`gear`: `{ pack, label }`, null for none) follows the buttons at the row's end. Events: `mc-mod-store` `{ type: "pack-action", action }`, and `{ type: "mod-settings", pack }` from the gear (an `mc-icon-button` with the `gear` picture, the `gear` focus stop).

Properties are declared in `mc-pack-actions.types.ts`; the element holds no game state and computes nothing. Registered by its parent (`import ".../mc-pack-actions/mc-pack-actions.js"`), once. Tests: `__tests__/`.
