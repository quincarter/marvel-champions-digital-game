import { d as formFactorFor } from "./layout-DGbpO-ga.js";
function setupMetrics(width, height) {
	const formFactor = formFactorFor(width, height);
	const phone = formFactor === "phone";
	const short = height < 700;
	return {
		formFactor,
		phone,
		short,
		pad: phone ? 16 : short ? 12 : height < 820 ? 24 : 40,
		gap: phone ? 12 : short ? 8 : 18,
		labelGap: 16,
		smallGap: short ? 2 : 8
	};
}
/** The content column's width alone — every setup screen stacks vertically inside it, same as `title-layout.ts` did. */
function setupColumnWidth(width, height) {
	const { pad } = setupMetrics(width, height);
	return Math.min(width - pad * 2, 640);
}
export { setupMetrics as n, setupColumnWidth as t };
