import { t as CardEvents } from "./card-events-CVmxKsGk.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as HoverPreview, u as screenHoverArea } from "./card-hover-preview-CFsrLbyE.js";
// src/ui/region-card-interaction.ts
function bindRegionCards(scene, region, options) {
	const cards = new CardEvents(region);
	if (options.enrich) cards.enrich = options.enrich;
	if (options.recordOf) cards.recordOf = options.recordOf;
	if (options.inspect === void 0) cards.onInspect = (cardId, face) => scene.scene.launch(SCENES.inspect, { card: {
		cardId,
		face: face ?? options.fallbackFace
	} });
	else if (options.inspect !== null) cards.onInspect = options.inspect;
	const hover = new HoverPreview(scene, {
		cardIds: () => options.cardIds ? options.cardIds(cards.hovered()) : cards.hovered(),
		area: options.area ?? ((pointer) => screenHoverArea(scene, pointer, {
			...options.beneath ? { beneath: options.beneath } : {},
			...options.blocked ? { blocked: options.blocked } : {}
		}))
	});
	const stopForwarding = region.forwardMouseMoves(() => hover.suppress());
	const clearHoles = region.setHoles(() => {
		const popover = hover.shownRect;
		return popover ? [popover] : [];
	});
	let destroyed = false;
	return {
		cards,
		hover,
		destroy: () => {
			if (destroyed) return;
			destroyed = true;
			stopForwarding();
			clearHoles();
			hover.destroy();
			cards.destroy();
		}
	};
}
export { bindRegionCards as t };
