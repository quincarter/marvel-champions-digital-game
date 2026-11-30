import { _ as signal, a as accent, b as surface, y as status } from "./tokens-73oS1jOt.js";
// src/view/sheet-color.ts
/**
* A color as a panel's model gives it to an element: the design token's custom property for its channel (so dark mode
* maps it, `@mc/ui` `TokensStyles`), else the color itself.
*/
/** Token colors by hex, to the name the tokens stylesheet gives them (`--mc-<channel>-<name>`). */
var TOKEN_NAMES = /* @__PURE__ */ new Map([
	[surface.void.hex, "void"],
	[surface.ink.hex, "ink"],
	[surface.paper.hex, "paper"],
	[surface.parchment.hex, "parchment"],
	[surface.card.hex, "card"],
	[surface.inkOnHue.hex, "ink-on-hue"],
	[accent.heroRed.hex, "red"],
	[accent.redDeep.hex, "red-deep"],
	[signal.cost.hex, "cost"],
	[signal.heal.hex, "heal"],
	[signal.caution.hex, "caution"],
	[signal.spent.hex, "spent"],
	[status.stunned.hex, "stunned"],
	[status.confused.hex, "confused"],
	[status.tough.hex, "tough"]
]);
var hex6 = (hex) => `#${hex.toString(16).padStart(6, "0")}`;
/** A color as a panel draws it: the token's variable for a token (so dark mode applies), else the color itself. */
function sheetColor(hex, channel) {
	const name = TOKEN_NAMES.get(hex);
	return name ? `var(--mc-${channel}-${name}, ${hex6(hex)})` : hex6(hex);
}
export { sheetColor as t };
