import "./phaser.esm-BDwlYpnm.js";
import { l as guideSpotlight } from "./tokens-73oS1jOt.js";
import { o as boardLayout } from "./layout-DGbpO-ga.js";
// src/view/guide-anchor.ts
/** `LessonAnchor`'s action ids, mapped to the action bar's own `BasicAction` (`scenes/board/action-bar.ts`) —
* exported so a caller building a `scenes/board/guide-gate.ts` `GuideGate` for an `"action"` step (the demo here,
* G5c later) uses the same mapping this module resolves the rect with, rather than a second copy that could drift. */
var ACTION_TO_BASIC = {
	flip: "changeForm",
	thwart: "thwart",
	attack: "attack",
	endTurn: "endTurn"
};
/** `LessonAnchor` zone ids (`docs/guided-mode.md` §4 G4c, and the tutorial's own `guide/tutorial-lessons.ts`), mapped
* to `view/layout.ts`'s `ZoneName`. More than one id can share a zone — `mainScheme` and `sideSchemes` are both
* drawn in the `threat` band, `villain` and `minions` both in `enemies` — because the lesson content names the
* thing being taught, not the zone that happens to hold it. */
var ZONE_ID_TO_NAME = {
	mainScheme: "threat",
	sideSchemes: "threat",
	villain: "enemies",
	minions: "enemies",
	encounter: "encounter",
	me: "me",
	identity: "me",
	playArea: "playArea",
	hand: "hand",
	team: "team",
	log: "log",
	actionBar: "actionBar",
	chrome: "chrome"
};
/** Which phone tab shows each zone — only the zones `PHONE_TABS` actually gates need an entry. */
var ZONE_TAB = {
	threat: "threat",
	enemies: "enemies",
	encounter: "enemies",
	me: "me",
	playArea: "me",
	team: "team",
	log: "log"
};
/** Resolves `anchor` against `viewport`/`layoutOptions` (for a zone) or `frame` (for anything live). Null when the
* anchor names something that either doesn't exist on this layout, or isn't on screen this draw. */
function resolveAnchor(anchor, viewport, layoutOptions, frame) {
	switch (anchor.kind) {
		case "zone":
			if (anchor.id === "mainScheme" && frame.mainSchemeInstanceId != null) {
				const rect = frame.cardRects.get(frame.mainSchemeInstanceId);
				if (rect) return {
					rect,
					tab: null
				};
			}
			return resolveZoneAnchor(anchor.id, viewport, layoutOptions);
		case "action": {
			const rect = frame.focusRects.get(`basic:${ACTION_TO_BASIC[anchor.id]}`);
			return rect ? {
				rect,
				tab: null
			} : null;
		}
		case "card": {
			const instanceId = frame.instanceOfCode(anchor.code);
			const rect = instanceId !== null ? frame.cardRects.get(instanceId) : void 0;
			return rect ? {
				rect,
				tab: null
			} : null;
		}
		case "choice": {
			const rect = frame.choiceRects?.get(anchor.id);
			return rect ? {
				rect,
				tab: null
			} : null;
		}
		case "control": {
			const rect = frame.focusRects.get(anchor.id);
			return rect ? {
				rect,
				tab: null
			} : null;
		}
	}
}
function resolveZoneAnchor(id, viewport, layoutOptions) {
	const zoneName = ZONE_ID_TO_NAME[id];
	if (!zoneName) return null;
	const current = boardLayout(viewport, layoutOptions);
	const currentRect = current.zones[zoneName];
	if (currentRect) return {
		rect: currentRect,
		tab: null
	};
	if (!current.tabbed) return null;
	const tab = ZONE_TAB[zoneName];
	if (!tab) return null;
	const rect = boardLayout(viewport, {
		...layoutOptions,
		activeTab: tab
	}).zones[zoneName];
	return rect ? {
		rect,
		tab
	} : null;
}
/**
* The usual `AnchorFrame.instanceOfCode`: the perspective player's own hand or play area (then the top of the deck), first match. The
* tutorial (and every aspect try-it game, G10d) never has two copies of the same signature card live in the same
* lesson step, so "first match" never has to pick between two.
*/
function instanceOfCode(state, playerId, code) {
	const player = state.players.find((p) => p.playerId === playerId);
	if (!player) return null;
	for (const id of [
		...player.hand,
		...player.playArea,
		...player.deck.slice(0, 1)
	]) if (state.instances[id]?.cardId === code) return id;
	return null;
}
/**
* Whether a resolved card anchor lies past the screen's left or right edge: a hand card the sideways-scrolling phone
* hand has not scrolled to. The ring and the callout's arrow then point at nothing the player can see (wave 7 QA,
* Cable's "The limit is one" at 390), so the guide scrolls the hand to it first (`HandScroll#scrollIntoView`).
*/
function anchorOffScreenX(rect, viewport) {
	return rect.x < viewport.x || rect.x + rect.width > viewport.x + viewport.width;
}
// src/ui/guide-spotlight.ts
var McGuideSpotlight = class {
	#scene;
	#dim;
	#ring;
	constructor(scene) {
		this.#scene = scene;
		this.#dim = scene.add.graphics();
		this.#ring = scene.add.graphics();
		this.hide();
	}
	/**
	* Dims `viewport` outside `cutout`, and rings `cutout`'s edge. Brought to the top of the display list on every
	* call, so a redraw elsewhere on the board (a hand reflow, a status stamp) never buries this back under the
	* table.
	*/
	show(viewport, cutout) {
		this.moveTo(viewport, cutout);
		this.#scene.children.bringToTop(this.#dim);
		this.#scene.children.bringToTop(this.#ring);
	}
	/** Redraws around `cutout` where it already sits in the display list: a glide's frames, which must stay under
	* whatever the board has since put on top of the spotlight (the rail, the callout). */
	moveTo(viewport, cutout) {
		const { dimAlpha, dimColor, ringWidth, ringOffset, ringColor } = guideSpotlight;
		this.#dim.clear().setVisible(true);
		this.#dim.fillStyle(dimColor.hex, dimAlpha);
		const top = Math.max(0, cutout.y - viewport.y);
		const bottom = Math.max(0, viewport.y + viewport.height - (cutout.y + cutout.height));
		const left = Math.max(0, cutout.x - viewport.x);
		const right = Math.max(0, viewport.x + viewport.width - (cutout.x + cutout.width));
		if (top > 0) this.#dim.fillRect(viewport.x, viewport.y, viewport.width, top);
		if (bottom > 0) this.#dim.fillRect(viewport.x, cutout.y + cutout.height, viewport.width, bottom);
		if (left > 0) this.#dim.fillRect(viewport.x, cutout.y, left, cutout.height);
		if (right > 0) this.#dim.fillRect(cutout.x + cutout.width, cutout.y, right, cutout.height);
		this.#ring.clear().setVisible(true);
		const outer = {
			x: cutout.x - ringOffset,
			y: cutout.y - ringOffset,
			width: cutout.width + ringOffset * 2,
			height: cutout.height + ringOffset * 2
		};
		this.#ring.lineStyle(ringWidth, ringColor.hex, 1).strokeRect(outer.x, outer.y, outer.width, outer.height);
	}
	/** Fades the whole highlight, dim included: a fade between two targets on top of each other. */
	setAlpha(alpha) {
		this.#dim.setAlpha(alpha);
		this.#ring.setAlpha(alpha);
	}
	hide() {
		this.#dim.clear().setVisible(false);
		this.#ring.clear().setVisible(false);
	}
	destroy() {
		this.#dim.destroy();
		this.#ring.destroy();
	}
};
export { resolveAnchor as a, instanceOfCode as i, ACTION_TO_BASIC as n, anchorOffScreenX as r, McGuideSpotlight as t };
