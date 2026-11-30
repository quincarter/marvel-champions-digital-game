// src/view/focus.ts
var BASICS = [
	"attack",
	"thwart",
	"recover",
	"changeForm",
	"endTurn"
];
/**
* The focus ring's route.
*
* While a decision is open the route narrows to the answers: stepping through
* an action bar you cannot use, to reach the one target you can, is the kind of
* keyboard support that is worse than none.
*/
function focusOrder(mode, marks) {
	if (mode.kind === "targeting") return [
		...mode.targets.map((instanceId) => ({
			kind: "card",
			instanceId
		})),
		...mode.confirm ? [{ kind: "confirm" }] : [],
		{ kind: "cancel" }
	];
	if (mode.kind === "paying") {
		const sources = mode.sources.map((instanceId) => ({
			kind: "card",
			instanceId
		}));
		return mode.x ? [
			{ kind: "xLess" },
			{ kind: "xMore" },
			...sources
		] : sources;
	}
	const cards = mode.hand.map((instanceId) => ({
		kind: "card",
		instanceId
	}));
	const tiled = (id) => !mode.hand.includes(id) && (mode.tiled?.(id) ?? true);
	const usable = marks ? [...marks.usableAbilities] : [];
	const tableIds = (mode.table ?? []).filter(tiled);
	const tableCards = [.../* @__PURE__ */ new Set([...tableIds, ...usable.filter(tiled)])].map((instanceId) => ({
		kind: "card",
		instanceId
	}));
	const basics = BASICS.filter((action) => marks?.basics.some((basic) => basic.action === action) ?? false).map((action) => ({
		kind: "basic",
		action
	}));
	const endTurnAt = basics.findIndex((target) => target.kind === "basic" && target.action === "endTurn");
	if (mode.undo) basics.splice(endTurnAt < 0 ? basics.length : endTurnAt, 0, { kind: "undo" });
	const teamUps = (mode.teamUps ?? []).map((pairKey) => ({
		kind: "teamUp",
		pairKey
	}));
	return [
		...Array.from({ length: mode.prompts ?? 0 }, (_, index) => ({
			kind: "prompt",
			index
		})),
		...cards,
		...mode.discard ? [{ kind: "discard" }] : [],
		...tableCards,
		...mode.victoryDisplay ? [{ kind: "victoryDisplay" }] : [],
		...basics,
		...teamUps,
		...mode.watch ? [{ kind: "watch" }] : [],
		...mode.theme ? [{ kind: "theme" }] : [],
		...mode.music ? [{ kind: "music" }] : []
	];
}
/**
* Where focus lands when a player's turn begins (or the board first shows it): the first card in their hand, far left,
* else the route's first stop, else nothing.
*/
function turnStartFocus(hand, order) {
	const first = hand[0];
	if (first !== void 0 && order.some((t) => t.kind === "card" && t.instanceId === first)) return {
		kind: "card",
		instanceId: first
	};
	return null;
}
/**
* The key of the turn the board shows: the round and whose player turn it is, or null with no player turn step (setup,
* the villain phase). Not the viewer's perspective, which also follows a pending choice's player and the seat tabs.
*/
function turnKeyOf(game) {
	const { step } = game;
	if (step.phase !== "player" || step.kind !== "turn" || step.activePlayerId === void 0) return null;
	return `${step.activePlayerId}|${game.round}`;
}
/** Moves focus by `delta`, wrapping. Returns the new index, or -1 when there is nothing to focus. */
function stepFocus(order, current, delta) {
	if (order.length === 0) return -1;
	return (((current < 0 ? delta > 0 ? -1 : 0 : current) + delta) % order.length + order.length) % order.length;
}
/**
* `stepFocus` over a route of plain string keys, for the screens whose stops
* are just their controls (Title, the villain-phase walkthrough, Game Over).
* A key no longer on the route counts as no focus. Null when the route is empty.
*/
function stepKey(order, current, delta) {
	const next = stepFocus(order, current === null ? -1 : order.indexOf(current), delta);
	return next >= 0 ? order[next] ?? null : null;
}
/** True when two focus targets name the same thing, so focus survives a redraw. */
function sameTarget(a, b) {
	if (!a || !b || a.kind !== b.kind) return false;
	if (a.kind === "card" && b.kind === "card") return a.instanceId === b.instanceId;
	if (a.kind === "basic" && b.kind === "basic") return a.action === b.action;
	if (a.kind === "teamUp" && b.kind === "teamUp") return a.pairKey === b.pairKey;
	if (a.kind === "bar" && b.kind === "bar") return a.index === b.index;
	if (a.kind === "prompt" && b.kind === "prompt") return a.index === b.index;
	return a.kind === b.kind;
}
/** The selections whose answers are all buttons on the mode bar: nothing on the table to step through. */
var BUTTON_ONLY_SELECTIONS = /* @__PURE__ */ new Set([
	"choosingForm",
	"choosingCostSelection",
	"choosingCostHelp",
	"confirmingAllianceHelp"
]);
/**
* A decision's route with its mode bar's buttons in it: the route's own stops, then one `bar` stop per button in draw
* order, then Cancel last, once however many times the route already had it (and only when the bar draws one).
*/
function withBarStops(route, bar) {
	const hadCancel = route.some((target) => target.kind === "cancel");
	return [
		...route.filter((target) => target.kind !== "cancel"),
		...Array.from({ length: bar.count }, (_, index) => ({
			kind: "bar",
			index
		})),
		...hadCancel || bar.cancel ? [{ kind: "cancel" }] : []
	];
}
function primaryPressOf(selectionKind, stops, confirmReady = false) {
	if (selectionKind === "idle") return null;
	const index = stops.findIndex((stop) => stop.primary);
	if (index >= 0) return stops[index].enabled ? {
		kind: "bar",
		index
	} : null;
	if ((selectionKind === "choosingInPlayCost" || selectionKind === "dividingPower") && confirmReady) return { kind: "confirmPick" };
	return null;
}
// src/view/spatial-nav.ts
/**
* How much a stop's sideways distance counts against it, relative to its distance straight ahead. Heavier than 1 so
* the next card in the same row beats a nearer-looking card a row away, which is what a player pressing Right means.
*/
var OFF_AXIS_WEIGHT = 3;
/** Larger than any on-screen distance, so it only ranks stops in the same row or column ahead of every other. */
var OFF_ROW_PENALTY = 1e5;
/**
* The key of the stop nearest `from` in `direction`, or null when nothing lies that way (focus then stays put: the
* arrows never wrap, so a press at the edge of the screen does nothing rather than jumping across it).
*
* A candidate counts only when its centre is past `from`'s centre in that direction, and its gap across that
* direction is no larger than how far ahead it is (a 90° cone). Stops that share `from`'s row
* (or column, for Up and Down) come first; within each group the score is the gap between the two rects along the
* direction (0 when they overlap) plus `OFF_AXIS_WEIGHT` times the gap across it; ties go to the nearer centre, then to the earlier candidate, so the route order
* still decides between two stops at the same spot.
*/
function spatialPick(candidates, from, direction, relaxed = false) {
	const horizontal = direction === "left" || direction === "right";
	const sign = direction === "right" || direction === "down" ? 1 : -1;
	const fromCentre = centreOf(from);
	let best = null;
	for (const candidate of candidates) {
		const rect = candidate.rect;
		const centre = centreOf(rect);
		const ahead = horizontal ? (centre.x - fromCentre.x) * sign : (centre.y - fromCentre.y) * sign;
		if (ahead < 1) continue;
		const along = horizontal ? gapBetween(from.x, from.x + from.width, rect.x, rect.x + rect.width) : gapBetween(from.y, from.y + from.height, rect.y, rect.y + rect.height);
		const across = horizontal ? gapBetween(from.y, from.y + from.height, rect.y, rect.y + rect.height) : gapBetween(from.x, from.x + from.width, rect.x, rect.x + rect.width);
		if (!relaxed && across > ahead) continue;
		const score = (across > 0 ? OFF_ROW_PENALTY : 0) + along + across * OFF_AXIS_WEIGHT;
		const centreDistance = Math.hypot(centre.x - fromCentre.x, centre.y - fromCentre.y);
		if (!best || score < best.score - .5 || Math.abs(score - best.score) <= .5 && centreDistance < best.centre) best = {
			key: candidate.key,
			score,
			centre: centreDistance
		};
	}
	return best?.key ?? null;
}
/**
* One arrow press over a keyed route: the stop `spatialPick` finds from the focused one. With nothing focused yet (or
* a focused key whose rect is gone), the press lands on the route's first stop, the same place Tab would.
*/
function spatialStep(order, rectOf, current, direction, reachAcross = false) {
	const from = current === null ? null : rectOf(current);
	if (current === null || !from || !order.includes(current)) return order[0] ?? null;
	const candidates = [];
	for (const key of order) {
		if (key === current) continue;
		const rect = rectOf(key);
		if (rect) candidates.push({
			key,
			rect
		});
	}
	return spatialPick(candidates, from, direction) ?? (reachAcross ? spatialPick(candidates, from, direction, true) : null) ?? current;
}
function centreOf(rect) {
	return {
		x: rect.x + rect.width / 2,
		y: rect.y + rect.height / 2
	};
}
/** The empty space between two ranges on one axis; 0 when they overlap. */
function gapBetween(aStart, aEnd, bStart, bEnd) {
	return Math.max(0, bStart - aEnd, aStart - bEnd);
}
export { sameTarget as a, turnKeyOf as c, primaryPressOf as i, turnStartFocus as l, BUTTON_ONLY_SELECTIONS as n, stepFocus as o, focusOrder as r, stepKey as s, spatialStep as t, withBarStops as u };
