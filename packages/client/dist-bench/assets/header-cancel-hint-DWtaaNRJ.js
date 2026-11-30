import { n as specsForShortcuts } from "./glyph-hints-EN0xHyr5.js";
// src/ui/header-cancel-hint.ts
function hintCancelInHeader(hints, header, title, height = 18) {
	hints.custom((set, snapshot) => set === "pad" || set === "keyboard" ? specsForShortcuts(["cancel"], snapshot) : null, height, ({ height: h }) => {
		return {
			x: title.getBounds().right + 14,
			y: header.y + (header.height - h) / 2
		};
	}, { ground: "ink" });
}
export { hintCancelInHeader as t };
