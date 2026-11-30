import "./dom-ring-DIjOu6gq.js";
import { A as cancelPressesWithin } from "./input-DMPENlYx.js";
// src/dom/busy-gate.ts
/**
* Input ownership while a screen waits on an answer (the deck picker's "Sending your deck"): every panel under the veil
* is disarmed and made inert, so a finger already down on it releases into nothing, no field takes the caret by Tab, and
* no key reaches a control. Lifting it gives the panels back.
*/
function gatePanels(elements, busy) {
	for (const element of elements) {
		if (!element) continue;
		if (busy) {
			cancelPressesWithin(element);
			element.cancelHolds?.();
			(element.shadowRoot?.activeElement)?.blur?.();
		}
		element.inert = busy;
	}
}
// src/scenes/campaign/shared/archive-run.ts
async function archiveRunOf(service, id) {
	const { gamesRetired } = await service.abandon(id);
	if (gamesRetired) return;
	try {
		const record = await service.load(id);
		if (record) await service.retireAbandonedGames(record);
	} catch {}
}
export { gatePanels as n, archiveRunOf as t };
