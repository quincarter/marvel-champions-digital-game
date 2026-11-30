import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { t as seatContext } from "./seat-context-C_y0C3I0.js";
import { c as whoseTurnOf, t as handVisibleTo } from "./hand-privacy-DuIY2gOK.js";
import { Ot as playerOrder, Q as getPlayer, U as cardOf, V as activeVillain } from "./setup-DwgtlrGq.js";
import { c as cardRow, d as formFactorFor, t as CARD_ASPECT } from "./layout-DGbpO-ga.js";
import { n as CARD_BACKS } from "./art-source-BkYxbMUr.js";
import { r as heldElsewhere } from "./session-store-Br3D6ePJ.js";
import { n as gameDeps, t as gameCardsById } from "./game-deps-B_0NJ16s.js";
import { S as typeRole, _ as signal, a as accent, b as surface, d as hit, f as ink, s as dotGrid, v as statHue } from "./tokens-73oS1jOt.js";
import { t as GlyphHints } from "./glyph-hints-EN0xHyr5.js";
import { S as setMask, _ as label, d as dashedRect, i as McSelectionRing, n as McButton, p as fitText, q as villainHoverArea, v as paintDotGrid, y as paintPanel } from "./widgets-BW_6LTr4.js";
import { l as textStyle, n as cssOf } from "./theme-Cwdm7LOU.js";
import { n as drawArt, t as cardArt } from "./card-art-Bs8oR0pl.js";
import { c as initialChoiceSelection, r as cardChoiceDisplayOrder, t as canConfirmChoice } from "./choice-focus-DNo7XMYD.js";
import { t as wrapChipsToRows } from "./chip-layout--ZqKBO8k.js";
import { o as stepFocus, t as spatialStep } from "./spatial-nav-roYtT_8u.js";
import { u as directionOf } from "./pad-layer-bindings-CBUsQovO.js";
import { n as addTapTarget, t as HandScroll } from "./hand-scroll-CsyiokI7.js";
import { n as setupMetrics, t as setupColumnWidth } from "./setup-metrics-AqnKm5nj.js";
import { i as setChoiceDock } from "./choice-dock-hsMpyltr.js";
import { I as cardHoverFactor, L as cardSizeFactor } from "./input-shortcuts-BDd0Axu9.js";
import { a as hoverCardsOf, l as resetHoverCards, o as isMousePointer, s as noteHoverCard, t as HoverPreview } from "./card-hover-preview-CFsrLbyE.js";
import { n as VariableListScroll, t as McScrollRegion } from "./scroll-region-CnEyiPF4.js";
import { c as setupWalkthroughFocusOrder } from "./screen-focus-Bmm8sjJZ.js";
import "./src-Bd5ah3Vu.js";
import { I as schemePanel, S as handCardView, et as hpNumber, g as deckAspect, u as characterPanel } from "./board-model-BGIy28j4.js";
import { t as foeWord } from "./foe-words-1gIsln3S.js";
import { n as inspectModel } from "./inspect-model-x0RNV9Ub.js";
import { o as plainLogLine, r as emptyLog, t as appendEvents } from "./log-lines-BpMwm75_.js";
import { c as playerName } from "./names-Bs13_Idf.js";
import { i as holdGameArt, t as appSession } from "./session-DZB5jeGQ.js";
import { r as onArtChange } from "./language-change-FOdj55m0.js";
import { n as bindKeyboard, t as bindGamepad } from "./input-DMPENlYx.js";
import { n as SCENES, t as CHROME_SCENES } from "./keys-cAzz-xfx.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
// src/view/commit-row-nav.ts
var COMMIT_KEYS = ["confirm", "decline"];
/** The commit button whose centre is nearest `card`'s (ties go to Mulligan), or null with no commit rect. */
function nearestCommit(card, rectOf) {
	const mid = card.x + card.width / 2;
	let best = null;
	for (const key of COMMIT_KEYS) {
		const rect = rectOf(key);
		if (!rect) continue;
		const gap = Math.abs(rect.x + rect.width / 2 - mid);
		if (!best || gap < best.gap) best = {
			key,
			gap
		};
	}
	return best?.key ?? null;
}
/** Down from a hand card: the commit button to focus, or null when this is not that case. */
function commitStepDown(focus, rectOf) {
	if (!focus?.startsWith("option:")) return null;
	const card = rectOf(focus);
	return card ? nearestCommit(card, rectOf) : null;
}
/** Up from a commit button: the card it came from while that is still in the route, else null. */
function commitStepUp(focus, cameFrom, route) {
	if (focus !== "confirm" && focus !== "decline") return null;
	return cameFrom !== null && route.includes(cameFrom) ? cameFrom : null;
}
/** Gap between cards in either presentation. */
var CARD_GAP = 8;
/** Room reserved under the strip for the scroll indicator: a 4px track with breathing room above it. */
var INDICATOR_ROOM = 10;
var INDICATOR_HEIGHT = 4;
/** The indicator's thumb never shrinks below this, so a long strip still shows a grabbable-looking bar. */
var MIN_THUMB_WIDTH = 24;
/**
* `fullSize` (an enlarged Card size setting): the cards keep the row's full height and the hand scrolls sideways as
* soon as they no longer fit in one row, instead of shrinking to fit as far as a card still reads.
*/
function openingHandLayout(rect, count, fullSize = false) {
	const row = cardRow(rect, count, {
		gap: CARD_GAP,
		maxHeight: rect.height
	});
	const needed = rect.height * CARD_ASPECT * count + CARD_GAP * (count - 1);
	if (fullSize ? needed <= rect.width : count <= 4 || (row[0]?.width ?? 0) >= 90) return {
		mode: "row",
		slots: row,
		viewport: rect,
		contentWidth: row.reduce((max, slot) => Math.max(max, slot.x + slot.width), rect.x) - rect.x,
		indicator: null
	};
	const viewport = {
		x: rect.x,
		y: rect.y,
		width: rect.width,
		height: Math.max(1, rect.height - INDICATOR_ROOM)
	};
	const slots = cardRow(viewport, count, {
		gap: CARD_GAP,
		maxHeight: viewport.height,
		fan: "expanded",
		align: "start"
	});
	const right = slots.reduce((max, slot) => Math.max(max, slot.x + slot.width), viewport.x);
	const indicator = {
		x: rect.x,
		y: rect.y + rect.height - INDICATOR_HEIGHT,
		width: rect.width,
		height: INDICATOR_HEIGHT
	};
	return {
		mode: "strip",
		slots,
		viewport,
		contentWidth: right - viewport.x,
		indicator
	};
}
/** How far a strip can scroll: the content past the viewport's right edge, never negative. */
function openingHandMaxScroll(layout) {
	return Math.max(0, layout.contentWidth - layout.viewport.width);
}
/**
* The indicator's thumb for a strip at `scrollX`, or null when the strip fits (nothing to indicate — the track
* hides too, so a hand that happens to fit exactly doesn't carry a full-width bar for no reason).
*/
function openingHandThumb(layout, scrollX) {
	const { indicator } = layout;
	if (!indicator || layout.mode !== "strip") return null;
	const maxScroll = openingHandMaxScroll(layout);
	if (maxScroll <= 0) return null;
	const visibleShare = layout.viewport.width / layout.contentWidth;
	const width = Math.max(MIN_THUMB_WIDTH, Math.round(indicator.width * visibleShare));
	const travel = indicator.width - width;
	const progress = Math.min(1, Math.max(0, scrollX / maxScroll));
	return {
		x: indicator.x + Math.round(travel * progress),
		y: indicator.y,
		width,
		height: indicator.height
	};
}
function setupDecisionDock(layout, bottom, gap) {
	if (layout.mode !== "focus" || !layout.split) return null;
	const { revealedPanel, logPanel } = layout;
	if (!revealedPanel || !logPanel) return null;
	const top = revealedPanel.y + revealedPanel.height + gap;
	const dock = {
		x: revealedPanel.x,
		y: top,
		width: revealedPanel.width,
		height: bottom - top
	};
	return dock.width >= 340 && dock.height >= 380 ? dock : null;
}
// src/view/setup-walkthrough.ts
var emptySetupWalkthroughLog = () => ({
	log: emptyLog(),
	revealedInstanceIds: [],
	mulliganedCounts: {},
	seed: null
});
/**
* Folds one command's `events` onto the accumulator. Safe to call with every
* command's events while the setup scene is alive, including the very first
* (which is where every Core scenario's villain/scheme placement and any
* setup-triggered reveal actually happens) — `appendEvents` already skips
* whatever isn't player-readable, and a hand discard there reads as the
* mulligan's (or, from an effect, names its card: issue #1060).
*/
function advanceSetupWalkthroughLog(accumulator, events, state, perspectiveId, deps) {
	const log = appendEvents(accumulator.log, events, state, perspectiveId, deps);
	const revealedInstanceIds = [...accumulator.revealedInstanceIds, ...events.filter((event) => event.type === "encounterCardRevealed").map((event) => event.instanceId)];
	const discardedByPlayer = /* @__PURE__ */ new Map();
	for (const event of events) {
		if (event.type !== "cardDiscardedFromHand" || event.why?.kind !== "mulligan") continue;
		discardedByPlayer.set(event.playerId, (discardedByPlayer.get(event.playerId) ?? 0) + 1);
	}
	return {
		log,
		revealedInstanceIds,
		mulliganedCounts: discardedByPlayer.size === 0 ? accumulator.mulliganedCounts : {
			...accumulator.mulliganedCounts,
			...Object.fromEntries(discardedByPlayer)
		},
		seed: accumulator.seed ?? events.find((event) => event.type === "gameCreated")?.seed ?? null
	};
}
/** The setup steps this screen tracks, in the order `GameStep`'s own "setup" kinds run. */
var SETUP_STEP_ORDER = [
	"drawStartingHands",
	"mulligan",
	"playerSetupAbilities"
];
/**
* True while the scenario has not been set up yet: a campaign instruction that runs before it (an expert campaign's
* "rejoin or sit out", `beforeScenarioSetup`) is asking, over a table with no threat, no setup cards and no hands.
*/
var beforeScenarioSetup = (state) => state.step.phase === "setup" && state.step.kind === "scenarioSetup";
function stateFor(state, stepKind) {
	if (beforeScenarioSetup(state)) return "pending";
	if (state.step.phase !== "setup") return "done";
	const current = SETUP_STEP_ORDER.indexOf(state.step.kind);
	const target = SETUP_STEP_ORDER.indexOf(stepKind);
	if (current < 0) return "done";
	if (current > target) return "done";
	if (current === target) return "current";
	return "pending";
}
function checklistOf(state, deps, revealedCount) {
	const scheme = schemePanel(state, state.mainScheme.instanceId, deps, true);
	const foe = foeWord(cardOf(state, activeVillain(state).instanceId));
	return [
		beforeScenarioSetup(state) ? {
			key: "placed",
			label: `${foe} & main scheme placed`,
			state: "current"
		} : {
			key: "placed",
			label: `${foe} & main scheme placed`,
			state: "done"
		},
		beforeScenarioSetup(state) ? {
			key: "threat",
			label: "Starting threat",
			state: "pending"
		} : {
			key: "threat",
			label: `${scheme.threat} starting threat`,
			state: "done"
		},
		{
			key: "revealed",
			label: `Setup cards revealed — ${revealedCount}`,
			state: stateFor(state, "drawStartingHands")
		},
		{
			key: "mulligan",
			label: "Opening hands — mulligan",
			state: stateFor(state, "mulligan")
		},
		{
			key: "firstPlayer",
			label: "First player token",
			state: stateFor(state, "playerSetupAbilities")
		}
	];
}
/** RRG 1.8 Appendix II step 4: each hero's own obligation card, shuffled into the encounter deck. Read straight off the printed identity, the same field S3's `view/encounter-preview.ts` reads (no engine re-derivation). */
function obligationNoteOf(state, playerId, cardsById) {
	const player = getPlayer(state, playerId);
	if (!player) return null;
	const identity = cardOf(state, player.identity.instanceId);
	if (!identity || identity.type !== "hero_identity") return null;
	const obligation = cardsById.get(identity.obligationCardId);
	return obligation ? `obligation ${obligation.name} shuffled in` : null;
}
function seatStatusOf(state, accumulator, deps, cardsById, playerId, handVisible) {
	const player = getPlayer(state, playerId);
	const step = state.step;
	const stillDeciding = step.phase === "setup" && step.kind === "mulligan" && step.remainingPlayerIds.includes(playerId);
	const isCurrent = state.pendingChoice?.prompt.kind === "mulligan" && state.pendingChoice.playerId === playerId;
	const mulliganed = accumulator.mulliganedCounts[playerId] ?? 0;
	const seatState = isCurrent ? "deciding" : stillDeciding ? "waiting" : mulliganed > 0 ? "mulliganed" : "kept";
	const handSize = player?.hand.length ?? 0;
	const statusLabel = seatState === "deciding" ? "Deciding" : seatState === "waiting" ? "Still deciding" : seatState === "mulliganed" ? `Mulliganed ${mulliganed} · redrawing` : `Kept ${handSize} · ready`;
	const aspect = deckAspect(state, playerId);
	const subtitle = [aspect ? aspect.charAt(0).toUpperCase() + aspect.slice(1) : null, obligationNoteOf(state, playerId, cardsById)].filter((part) => part !== null).join(" · ");
	return {
		playerId,
		name: playerName(state, playerId),
		subtitle,
		state: seatState,
		statusLabel,
		handSize,
		mulliganedCount: seatState === "waiting" || seatState === "deciding" ? null : mulliganed,
		hand: player && handVisible ? player.hand.map((id) => handCardView(state, id, playerId, deps)) : [],
		handHidden: !handVisible
	};
}
/**
* The setup log's own prefix (fidelity pass, 2026-09-18): the facts a real
* table would read straight off what's on it the moment "Deal it out" lands —
* the seed, the villain's stage and HP, the main scheme's starting threat, how
* many obligations were shuffled in, and every seat's dealt hand size. None of
* this is a fabricated event: it is `GameState` (and one real `gameCreated`
* event's `seed`, threaded through the accumulator) worded as the log's own
* beat lines, the same way every other line here is a fact about the state,
* not a new one invented for the screen. Real events the accumulator has
* folded since (an encounter reveal, a later mulligan) are appended after
* these, never before — this is the table as it was dealt, and the log is the
* table as it has changed since.
*/
function staticSetupLines(state, deps, cardsById, seed) {
	const villain = activeVillain(state);
	const villainPanel = characterPanel(state, villain.instanceId, deps);
	const deckSize = state.encounterDecks[villain.encounterDeckId]?.deck.length ?? 0;
	const scheme = schemePanel(state, state.mainScheme.instanceId, deps, true);
	const mainSchemeName = cardOf(state, state.mainScheme.instanceId)?.name ?? "the main scheme";
	const obligationCount = playerOrder(state).filter((player) => obligationNoteOf(state, player.playerId, cardsById) !== null).length;
	const handSizes = playerOrder(state).map((player) => getPlayer(state, player.playerId)?.hand.length ?? 0);
	if (beforeScenarioSetup(state)) return [{
		id: "setup-fact-0",
		ref: "Setup",
		round: 0,
		text: seed !== null ? `Seed ${seed} · waiting on a decision before the table is set up` : "Waiting on a decision before the table is set up",
		tags: [],
		voice: "scenario"
	}];
	return [
		seed !== null ? `Seed ${seed} · encounter deck shuffled (${deckSize})` : null,
		`${villainPanel.name} placed at stage ${villain.stageIndex + 1}${villainPanel.hp ? ` — ${hpNumber(villainPanel.hp.max)} HP` : ""}`,
		`${mainSchemeName} — ${scheme.threat} starting threat`,
		obligationCount > 0 ? `${obligationCount} obligation${obligationCount === 1 ? "" : "s"} shuffled into the encounter deck` : null,
		`Opening hands dealt: ${handSizes.join(" / ")}`
	].filter((text) => text !== null).map((text, index) => ({
		id: `setup-fact-${index}`,
		ref: "Setup",
		round: 0,
		text,
		tags: [],
		voice: "scenario"
	}));
}
function revealedCardOf(state, accumulator, deps) {
	const instanceId = accumulator.revealedInstanceIds.at(-1);
	if (instanceId === void 0) return null;
	const model = inspectModel(state, instanceId, null, state.firstPlayerId, deps);
	return {
		instanceId,
		name: model.name,
		typeLine: model.typeLine,
		rulesText: model.rulesText,
		art: model.art
	};
}
function setupWalkthroughViewOf(state, accumulator, deps, cardsById, handVisible = () => true) {
	const revealedCount = accumulator.revealedInstanceIds.length;
	const checklist = checklistOf(state, deps, revealedCount);
	const currentIndex = checklist.findIndex((item) => item.state === "current");
	const doneCount = checklist.filter((item) => item.state === "done").length;
	const stepIndex = currentIndex >= 0 ? currentIndex : doneCount;
	const current = currentIndex >= 0 ? checklist[currentIndex] : null;
	const stepLabel = `Step ${Math.min(stepIndex + 1, checklist.length)} of ${checklist.length} · ${current ? current.label.toLowerCase() : "handing off to the board"}`;
	const foeCard = cardOf(state, activeVillain(state).instanceId);
	const villainName = foeCard?.name ?? `the ${foeWord(foeCard, { lower: true })}`;
	const mainSchemeName = cardOf(state, state.mainScheme.instanceId)?.name ?? "the main scheme";
	const startingThreat = schemePanel(state, state.mainScheme.instanceId, deps, true).threat;
	const seats = playerOrder(state).map((player) => seatStatusOf(state, accumulator, deps, cardsById, player.playerId, handVisible(player.playerId)));
	return {
		stepLabel,
		checklist,
		villainName,
		mainSchemeName,
		startingThreat,
		decidingPlayerId: state.pendingChoice?.prompt.kind === "mulligan" ? state.pendingChoice.playerId : null,
		seats,
		revealedCard: revealedCardOf(state, accumulator, deps),
		setupLog: [...staticSetupLines(state, deps, cardsById, accumulator.seed), ...accumulator.log.lines.map(plainLogLine)],
		complete: state.step.phase !== "setup"
	};
}
/** Where `titleRow` starts inside the header bar — the padding that keeps Bangers' ascenders off the viewport edge. */
var TITLE_TOP_PAD = 30;
var OTHER_SEAT_ROW_HEIGHT = 44;
/** A compact "other seat" card on tablet-portrait/desktop: monogram + name + status + a row of facedown slots. */
var OTHER_SEAT_CARD_HEIGHT = 96;
var OTHER_SEAT_GAP = 10;
/** The empty "nothing revealed yet" state is one line, not a tall empty panel (fidelity pass). */
var REVEALED_EMPTY_HEIGHT = 56;
/**
* Room for a Bangers section header ("Your opening hand — …", "Other seats") plus its rule (fidelity pass):
* `LABEL_ROOM` (16px) is sized for the small uppercase labels it was built for, and a 22px Bangers line's own
* descenders overflow that — the header ran into the card row directly beneath it.
*/
var SECTION_HEADER_ROOM = 30;
function setupWalkthroughLayout(input) {
	const { width, height } = input;
	const formFactor = formFactorFor(width, height);
	const { pad, gap } = setupMetrics(width, height);
	const headerBar = {
		x: 0,
		y: 0,
		width,
		height: 92
	};
	const titleRow = {
		x: pad,
		y: TITLE_TOP_PAD,
		width: width - pad * 2,
		height: 48
	};
	const checklistRows = Math.max(1, input.checklistRows ?? 1);
	const checklistHeight = checklistRows * 40 + (checklistRows - 1) * 6;
	const checklist = {
		x: pad,
		y: 92 + gap,
		width: width - pad * 2,
		height: checklistHeight
	};
	const bodyTop = checklist.y + checklist.height + gap;
	const hasRevealedCard = input.hasRevealedCard ?? true;
	if (formFactor === "tabletLandscape") return allSeatsLayout({
		width,
		height,
		headerBar,
		titleRow,
		checklist,
		formFactor,
		bodyTop,
		pad,
		gap,
		seatCount: Math.max(1, input.seatCount)
	});
	return focusLayout({
		width,
		height,
		headerBar,
		titleRow,
		checklist,
		formFactor,
		bodyTop,
		pad,
		gap,
		otherSeatCount: Math.max(0, input.otherSeatCount),
		hasRevealedCard,
		cardScale: Math.max(1, input.cardScale ?? 1),
		handCount: input.handCount === void 0 ? null : Math.max(1, input.handCount)
	});
}
/** Floors for the two budgets `focusLayout` shrinks when a tall checklist (two rows, a narrow phone) leaves less room than usual — never below a size that stops reading as a card row or a card panel. */
var MIN_HAND_ROW_HEIGHT = 120;
/**
* The phone's own floor is higher: there the hand is a horizontally scrolling strip of full-height cards
* (`view/opening-hand-layout.ts`), so the row's height *is* each card's height, and a 120px card is the
* unreadable thumbnail that strip exists to get rid of (Pixel 9 Pro XL report, 2026-09-19). 180px keeps a card
* ~129px wide; the revealed-card panel gives up its slack first instead, down to its own floor.
*/
var MIN_HAND_STRIP_HEIGHT = 180;
var MIN_REVEALED_HEIGHT_STACKED = 70;
/** Gap between opening-hand cards (`view/opening-hand-layout.ts`'s own). */
var HAND_CARD_GAP = 8;
/** The smallest revealed-card panel and setup log the wide arrangement leaves beside the commit row and other seats. */
var MIN_REVEALED_HEIGHT = 160;
var MIN_LOG_HEIGHT = 80;
/** The hand must grow by at least this much (over what it draws at now) for the wide arrangement to be worth it. */
var MIN_WIDE_GAIN = 1.1;
/** The card height at which `count` cards fill `rowWidth` in one row. */
function handFitHeight(rowWidth, count) {
	return (rowWidth - HAND_CARD_GAP * (count - 1)) / (count * CARD_ASPECT);
}
/**
* The hand band height for the wide arrangement (desktop and tablet portrait at Fit to screen), or null to keep the
* usual one. The hand spans the full content width and takes the free height below it, no taller than the width lets
* the cards fill, half the screen, or what leaves the commit row, other seats and the sidebar their own room; the
* revealed card and the log move down beside the commit row and other seats. Null when that gains under 10% over the
* cards as drawn now, so a short screen keeps its layout.
*/
function wideHandHeightFor(shared, current) {
	if (!(shared.formFactor === "desktop" || shared.formFactor === "tabletPortrait") || shared.cardScale > 1 || shared.handCount === null) return null;
	const { width, height, pad, gap, handCount, otherSeatCount, hasRevealedCard } = shared;
	const top = current.handRow.y;
	const bottom = height - pad;
	const sidebarMin = (hasRevealedCard ? MIN_REVEALED_HEIGHT : REVEALED_EMPTY_HEIGHT) + gap + MIN_LOG_HEIGHT;
	const seatsBlock = SECTION_HEADER_ROOM + (otherSeatCount > 0 ? OTHER_SEAT_CARD_HEIGHT + gap : 0);
	const byRoom = Math.min(bottom - sidebarMin - gap - top, bottom - (hit.primary + gap + seatsBlock) - gap - top);
	const wide = Math.min(handFitHeight(width - pad * 2, handCount), height / 2, byRoom);
	return wide >= Math.min(current.handRow.height, handFitHeight(current.handRow.width, handCount)) * MIN_WIDE_GAIN ? Math.floor(wide) : null;
}
function focusLayoutAt(shared, handRowHeightOverride, revealedHeightOverride, wideHandHeight) {
	const { width, height, formFactor, bodyTop, pad, gap, otherSeatCount, hasRevealedCard, cardScale } = shared;
	const wide = wideHandHeight !== void 0;
	const split = formFactor !== "phone";
	const commitSticky = formFactor === "phone";
	const bodyWidth = split ? Math.round(width * .64) - pad * 1.5 : setupColumnWidth(width, height);
	const bodyLeft = split ? pad : (width - bodyWidth) / 2;
	const sidebarLeft = split ? bodyLeft + bodyWidth + pad : bodyLeft;
	const sidebarWidth = split ? width - sidebarLeft - pad : bodyWidth;
	const commitRow = commitSticky ? {
		x: bodyLeft,
		y: height - pad - hit.primary,
		width: bodyWidth,
		height: hit.primary
	} : {
		x: 0,
		y: 0,
		width: 0,
		height: 0
	};
	let by = bodyTop + SECTION_HEADER_ROOM;
	const handRowHeight = wideHandHeight ?? handRowHeightOverride ?? Math.min(260, Math.max(160, height * .28)) * cardScale;
	const handWidth = wide ? width - pad * 2 : bodyWidth;
	const handLabel = {
		x: bodyLeft,
		y: bodyTop,
		width: handWidth,
		height: SECTION_HEADER_ROOM
	};
	const handRow = {
		x: bodyLeft,
		y: by,
		width: handWidth,
		height: handRowHeight
	};
	by += handRowHeight + gap;
	let resolvedCommitRow = commitRow;
	if (!commitSticky) {
		resolvedCommitRow = {
			x: bodyLeft,
			y: by,
			width: bodyWidth,
			height: hit.primary
		};
		by += hit.primary + gap;
	}
	const otherSeatsLabel = {
		x: bodyLeft,
		y: by,
		width: bodyWidth,
		height: SECTION_HEADER_ROOM
	};
	by += SECTION_HEADER_ROOM;
	let otherSeats;
	if (split) {
		const seatHeight = OTHER_SEAT_CARD_HEIGHT * cardScale;
		const cols = Math.max(1, otherSeatCount);
		const colWidth = (bodyWidth - OTHER_SEAT_GAP * (cols - 1)) / cols;
		otherSeats = Array.from({ length: otherSeatCount }, (_unused, index) => ({
			x: bodyLeft + index * (colWidth + OTHER_SEAT_GAP),
			y: by,
			width: colWidth,
			height: seatHeight
		}));
		if (otherSeatCount > 0) by += seatHeight + gap;
	} else {
		otherSeats = Array.from({ length: otherSeatCount }, (_unused, index) => ({
			x: bodyLeft,
			y: by + index * 50,
			width: bodyWidth,
			height: OTHER_SEAT_ROW_HEIGHT
		}));
		by += otherSeatCount * 50;
	}
	const floor = commitSticky ? resolvedCommitRow.y - gap : height - pad;
	let revealedPanel = null;
	let logPanel = null;
	if (split) {
		const revealedHeight = !hasRevealedCard ? REVEALED_EMPTY_HEIGHT : revealedHeightOverride ?? Math.min(230, Math.max(160, height * .28)) * cardScale;
		const sidebarTop = wide ? resolvedCommitRow.y : bodyTop;
		const sidebarRoom = height - pad - sidebarTop;
		revealedPanel = {
			x: sidebarLeft,
			y: sidebarTop,
			width: sidebarWidth,
			height: wide && hasRevealedCard ? Math.min(revealedHeight, sidebarRoom - gap - MIN_LOG_HEIGHT) : revealedHeight
		};
		const logTop = revealedPanel.y + revealedPanel.height + gap;
		logPanel = {
			x: sidebarLeft,
			y: logTop,
			width: sidebarWidth,
			height: Math.max(80, height - pad - logTop)
		};
	} else {
		const revealedHeight = !hasRevealedCard ? REVEALED_EMPTY_HEIGHT : revealedHeightOverride ?? 120 * cardScale;
		revealedPanel = {
			x: bodyLeft,
			y: by + gap,
			width: bodyWidth,
			height: revealedHeight
		};
		const logTop = revealedPanel.y + revealedPanel.height + gap;
		logPanel = {
			x: bodyLeft,
			y: logTop,
			width: bodyWidth,
			height: Math.max(60, floor - logTop)
		};
	}
	const rects = [
		handLabel,
		handRow,
		resolvedCommitRow,
		otherSeatsLabel,
		...otherSeats,
		revealedPanel,
		logPanel
	];
	const contentBottom = Math.max(...rects.filter((rect) => rect.width > 0).map((rect) => rect.y + rect.height));
	const viewportBottom = commitSticky ? resolvedCommitRow.y - gap : height - pad;
	const body = {
		viewport: {
			x: 0,
			y: bodyTop,
			width,
			height: Math.max(0, viewportBottom - bodyTop)
		},
		contentHeight: contentBottom - bodyTop
	};
	return {
		formFactor: shared.formFactor,
		mode: "focus",
		headerBar: shared.headerBar,
		titleRow: shared.titleRow,
		checklist: shared.checklist,
		handLabel,
		handRow,
		commitRow: resolvedCommitRow,
		otherSeatsLabel,
		otherSeats,
		revealedPanel,
		logPanel,
		split,
		commitSticky,
		seatColumns: [],
		footerNote: null,
		footerCommit: null,
		body
	};
}
/**
* `focusLayoutAt`'s own defaults fit every size this screen is tested at with one checklist row. A two-row
* checklist (a narrow phone with five labels, `#draw`'s own `wrapChipsToRows` call) pushes everything under it down
* by a row's worth of height, which the phone composition — already the tightest of the three, no sidebar to fold
* the overflow into — has no slack for. Rather than a fixed shrink for "the phone case", this measures the actual
* overflow past the viewport (from the log panel's own floor, the last thing laid out) and takes it out of the two
* budgets built to give room back — the hand row first (down to `MIN_HAND_ROW_HEIGHT`, or `MIN_HAND_STRIP_HEIGHT`
* on phone, where the row is a scrolling strip and its height is every card's height), then the
* revealed-card panel (down to `MIN_REVEALED_HEIGHT_STACKED`, still enough for a name and one line of rules text)
* — never the checklist, the commit row's 44px+ touch targets, or the log panel's own floor.
*/
function focusLayout(shared) {
	const trial = focusLayoutAt(shared);
	const wideHeight = wideHandHeightFor(shared, trial);
	if (wideHeight !== null) return focusLayoutAt(shared, void 0, void 0, wideHeight);
	if (shared.cardScale > 1) return trial;
	if (!trial.logPanel) return trial;
	const floor = trial.commitSticky ? trial.commitRow.y - shared.gap : shared.height;
	const overflow = trial.logPanel.y + trial.logPanel.height - floor;
	if (overflow <= 0) return trial;
	const defaultHandRowHeight = trial.handRow.height;
	const minHandRowHeight = trial.formFactor === "phone" ? MIN_HAND_STRIP_HEIGHT : MIN_HAND_ROW_HEIGHT;
	const takenFromHand = Math.min(overflow, Math.max(0, defaultHandRowHeight - minHandRowHeight));
	const handRowHeightOverride = defaultHandRowHeight - takenFromHand;
	const remaining = overflow - takenFromHand;
	if (remaining <= 0) return focusLayoutAt(shared, handRowHeightOverride);
	const defaultRevealedHeight = trial.revealedPanel?.height ?? MIN_REVEALED_HEIGHT_STACKED;
	const takenFromRevealed = Math.min(remaining, Math.max(0, defaultRevealedHeight - MIN_REVEALED_HEIGHT_STACKED));
	const revealedHeightOverride = defaultRevealedHeight - takenFromRevealed;
	const stillOver = remaining - takenFromRevealed;
	if (stillOver <= 0) return focusLayoutAt(shared, handRowHeightOverride, revealedHeightOverride);
	return focusLayoutAt(shared, handRowHeightOverride - Math.min(stillOver, Math.max(0, handRowHeightOverride - MIN_HAND_ROW_HEIGHT)), revealedHeightOverride);
}
function allSeatsLayout(shared) {
	const { width, height, bodyTop, pad, gap, seatCount } = shared;
	const footerHeight = hit.primary + 8;
	const columnsTop = bodyTop;
	const columnsHeight = Math.max(120, height - columnsTop - footerHeight - gap - pad);
	const columnWidth = (width - pad * 2 - gap * (seatCount - 1)) / seatCount;
	const seatColumns = Array.from({ length: seatCount }, (_unused, index) => ({
		x: pad + index * (columnWidth + gap),
		y: columnsTop,
		width: columnWidth,
		height: columnsHeight
	}));
	const footerTop = columnsTop + columnsHeight + gap;
	const commitWidth = Math.min(260, width * .28);
	const footerNote = {
		x: pad,
		y: footerTop,
		width: width - pad * 3 - commitWidth,
		height: footerHeight
	};
	const footerCommit = {
		x: width - pad - commitWidth,
		y: footerTop,
		width: commitWidth,
		height: footerHeight
	};
	return {
		formFactor: shared.formFactor,
		mode: "allSeats",
		headerBar: shared.headerBar,
		titleRow: shared.titleRow,
		checklist: shared.checklist,
		handLabel: {
			x: 0,
			y: 0,
			width: 0,
			height: 0
		},
		handRow: {
			x: 0,
			y: 0,
			width: 0,
			height: 0
		},
		commitRow: {
			x: 0,
			y: 0,
			width: 0,
			height: 0
		},
		otherSeatsLabel: {
			x: 0,
			y: 0,
			width: 0,
			height: 0
		},
		otherSeats: [],
		revealedPanel: null,
		logPanel: null,
		split: false,
		commitSticky: false,
		seatColumns,
		footerNote,
		footerCommit,
		body: null
	};
}
// src/scenes/setup-deal.ts
/**
* Setup deal & mulligan (W3, docs/phase4-screen-gaps.md §3 — D06, P13, L05).
*
* Shown once, before round 1: `TableSetupScene`'s "Deal it out" starts the
* engine and routes here, never straight to the Board. Everything on screen
* is driven by the engine's own setup steps and events (`view/setup-
* walkthrough.ts` — see its own header for the composition, the checklist
* rule and why an accumulator is needed at all), not a scripted sequence.
*
* **The mulligan itself answers the same `PendingChoice` the generic sheet
* does, with the same `resolveChoice` command.** `view/choice-focus.ts`'s
* `canConfirmChoice`/`cardChoiceDisplayOrder`/`initialChoiceSelection` are
* reused unchanged rather than restated, so the two presentations can never
* disagree about what counts as a legal answer —
* `view/setup-walkthrough-parity.test.ts` proves the resulting command log
* is byte-identical either way.
*
* **A resumed game never reaches this scene.** `EngineSessionCore#resume`
* replays straight past any setup steps a saved log already answered, so
* `scenes/decks.ts`/Title's "Continue" always lands on the Board directly.
* `scenes/board.ts` is unchanged: if a save is somehow resumed exactly mid-
* mulligan (a player quit at that exact instant), the Board's own generic
* `ChoiceOverlay` still answers it, precisely as it did before this scene
* existed.
*
* **A pending choice that isn't the mulligan** (an interrupt during the
* villain/scheme's own "Setup:" ability, an identity's own setup search) is
* not this scene's to answer — it launches the ordinary `ChoiceOverlay` on
* top, exactly the way `BoardScene#syncChoiceOverlay` does, so no rule is
* restated for a decision this screen doesn't otherwise know about.
*
* **Fidelity pass (2026-09-18), against D06/P13/L05 directly rather than the
* structure alone:** section headers ("YOUR OPENING HAND — <hero>", "OTHER
* SEATS") are a Bangers line with a rule running to the column's own right
* edge (`#sectionHeader`), not a small gray label. The header's title and its
* "Step N of M · …" caption sit inline on one line, not a title clipped at
* the viewport's top edge beside a small badge in the far corner. Checklist
* chips are uppercase and letter-spaced with a real state matrix (`CHIP_SKIN`):
* a green-outlined dark wash for done, solid Hero Red for the one in
* progress, a dim outline for what's ahead. The commit row is two compact
* controls — "Mulligan N"/"Keep all N" — beside the mulligan rule's own
* helper text, not two parchment slabs spanning the column; a card marked for
* mulligan gets a dim wash under its art plus the same red tag the tile's
* "DOWNTIME" card shows. Other seats are a side-by-side row of compact cards
* on tablet-portrait/desktop (a monogram square, name, status, and a row of
* facedown hand slots — dashed red for however many were just redrawn),
* stacked only on phone. The sidebar's "Setup card revealed" panel is paper
* with a red label and a Bangers name, and collapses to one line before
* anything has been revealed; "Setup log" is an ink panel with a light
* outline and paper-toned lines, reusing none of `LogPanel`'s parchment rail
* skin (built for the Board's own paper-toned frame, not this screen's ink
* ground). Phone pins the commit row to the bottom of the viewport, like the
* Board's action bar, with "Keep all" on the left and "Mulligan" on the right
* (P13's own order — the opposite of D06's, which is followed everywhere
* else); the per-seat paged carousel P13 draws is still out of scope.
*/
/**
* The checklist's state matrix (fidelity pass): a green-outlined dark wash for a done step ("done fill"/"done
* stroke" sampled off D06's own chips — the stroke lands exactly on `signal.heal`), solid Hero Red for the one in
* progress, a dim paper-on-ink outline for what's still ahead.
*/
var CHIP_SKIN = {
	done: {
		fill: 1845276,
		fillAlpha: 1,
		stroke: signal.heal.hex,
		strokeAlpha: 1,
		text: surface.paper.hex,
		textAlpha: 1
	},
	current: {
		fill: accent.heroRed.hex,
		fillAlpha: 1,
		stroke: accent.heroRed.hex,
		strokeAlpha: 1,
		text: surface.paper.hex,
		textAlpha: 1
	},
	pending: {
		fill: surface.ink.hex,
		fillAlpha: 1,
		stroke: surface.paper.hex,
		strokeAlpha: .3,
		text: surface.paper.hex,
		textAlpha: ink.label
	}
};
var CHIP_TYPE = {
	...typeRole.label,
	size: 10
};
/** The held-Y zoom stays below this y, clear of the A / Y / B legend strip that sits over the focused card. */
var ZOOM_TOP = 204;
/** Section headers ("YOUR OPENING HAND — <hero>", "OTHER SEATS", "SETUP LOG"): Bangers, then a rule to the column's own right edge. */
var SECTION_HEADER_TYPE = typeRole.barTitle;
/** The header's inline step caption, beside the Bangers title. */
var STEP_CAPTION_TYPE = {
	family: typeRole.body.family,
	size: 14,
	weight: 700,
	lineHeight: 1.3,
	letterSpacing: 0,
	uppercase: false
};
/** A color for a seat's monogram square, cycling by seat index. Never Hero Red: that's the screen's one action color. */
var MONOGRAM_PALETTE = [
	statHue.thw.hex,
	statHue.def.hex,
	statHue.sch.hex,
	statHue.rec.hex
];
var OTHER_SEAT_SLOT_WIDTH = 16;
var OTHER_SEAT_SLOT_HEIGHT = 22;
/** "She-Hulk" → "SH", "Ms. Marvel" → "MM", "Captain Marvel" → "CM": first letter of each of the first two words, or the first two letters of one. */
function initialsOf(name) {
	const words = name.split(/\s+/).filter(Boolean);
	if (words.length >= 2) return (words[0].charAt(0) + words[1].charAt(0)).toUpperCase();
	return name.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase() || "?";
}
var SetupDealScene = class extends __webpack_exports__default.Scene {
	#unsubscribe = null;
	#artUnsubscribe = null;
	#version = -1;
	#handedOff = false;
	#choiceOpen = false;
	#log = emptySetupWalkthroughLog();
	#view = null;
	#selected = [];
	#choiceId = null;
	#buttons = [];
	/** Keyboard/pad focus: what is focused, not where — the rect is re-read each rebuild (`ChoiceOverlay`'s own convention). */
	#focus = null;
	#route = [];
	#focusRects = /* @__PURE__ */ new Map();
	#focusRing = null;
	#hints;
	/** The hand card Down left from, so Up from Mulligan / Keep returns to it. */
	#cameFrom = null;
	/**
	* The opening hand's sideways scroll, on a width where the cards would otherwise not read
	* (`view/opening-hand-layout.ts`). Every scrolled pixel redraws the scene, the way the Board's own tabbed hand
	* does (`scenes/board/hand.ts`): the gesture survives the redraw because `ui/hold-target.ts` keeps the press per
	* pointer, not per zone.
	*/
	#hand = new HandScroll(() => this.#draw());
	/** The strip's clip shape — off the display list, so `children.removeAll` never reaches it and `#draw` destroys it by hand. */
	#stripMask = null;
	/** The body's vertical scroll while enlarged cards make it taller than the screen; kept across redraws. */
	#bodyScroll = new VariableListScroll();
	/** The Card size factor this draw uses (`cardSizeFactor`; 1 for Fit to screen). */
	#cardScale = 1;
	/** The desktop hover popover over the hand and the revealed setup card (`ui/card-hover-preview.ts`); takes no input. */
	#hover = null;
	/** How far the body is scrolled, for the hover rects noted in content space; 0 when it is not in a scroll region. */
	#bodyShift = 0;
	get #art() {
		return cardArt(this);
	}
	constructor() {
		super(SCENES.setupDeal);
	}
	/** The opening hand's flick coasts frame by frame (`HandScroll#tick`). */
	update(_time, deltaMs) {
		this.#hand.tick(deltaMs);
	}
	create() {
		holdGameArt(this);
		this.#version = -1;
		this.#handedOff = false;
		this.#choiceOpen = false;
		this.#log = emptySetupWalkthroughLog();
		this.#selected = [];
		this.#choiceId = null;
		this.#focus = null;
		this.#cameFrom = null;
		this.#resolving = false;
		window.__mcSetupDealDebug = {
			focus: () => this.#focus,
			route: () => this.#route,
			selected: () => this.#selected,
			choiceId: () => this.#choiceId,
			rects: () => [...this.#focusRects]
		};
		this.#hints = new GlyphHints(this, () => [...this.#focusRects.values()]);
		this.#hand = new HandScroll(() => this.#draw());
		this.#bodyScroll = new VariableListScroll();
		resetHoverCards(this);
		this.#hover = new HoverPreview(this, {
			cards: () => {
				const shift = this.#bodyShift > 0 ? this.#bodyScroll.offsetPx : 0;
				if (shift === 0) return hoverCardsOf(this);
				return new Map([...hoverCardsOf(this)].map(([id, rect]) => [id, {
					...rect,
					y: rect.y - shift
				}]));
			},
			area: (pointer) => {
				const { width, height } = this.scale.gameSize;
				const overlays = Object.values(SCENES).filter((key) => key !== SCENES.setupDeal && key !== SCENES.board && key !== SCENES.music && !CHROME_SCENES.has(key) && key !== SCENES.choice && this.scene.isActive(key));
				return villainHoverArea({
					formFactor: formFactorFor(width, height),
					mouse: isMousePointer(pointer),
					scale: appSession().settings.cardHoverScale,
					overlays,
					viewport: {
						x: 0,
						y: 0,
						width,
						height
					}
				});
			}
		});
		this.cameras.main.setBackgroundColor(cssOf(surface.void.hex));
		appSession().music?.playSetup(appSession().store.state.config?.scenarioId);
		const { store } = appSession();
		this.#unsubscribe = store.subscribe((state) => this.#onState(state));
		const onResize = () => this.#draw();
		this.scale.on("resize", onResize, this);
		this.#artUnsubscribe = this.#art.onArrived(() => this.#draw());
		const artSourcesOff = onArtChange(() => this.#onState(store.state));
		const binding = {
			blocked: () => this.#choiceOpen || this.scene.isActive(SCENES.inspect),
			onIntent: (intent) => this.#onIntent(intent),
			onInspectZoom: (zooming) => this.#setZoom(zooming),
			zoomEnabled: () => cardHoverFactor(appSession().settings.cardHoverScale) !== null
		};
		bindKeyboard(this, binding);
		bindGamepad(this, binding);
		this.input.on("wheel", this.#hand.onWheel, this.#hand);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.scale.off("resize", onResize, this);
			this.input.off("wheel", this.#hand.onWheel, this.#hand);
			this.#stripMask?.destroy();
			this.#stripMask = null;
			this.#artUnsubscribe?.();
			this.#artUnsubscribe = null;
			artSourcesOff();
			this.#focusRing?.destroy();
			this.#focusRing = null;
			this.#hints.dispose();
			this.#unsubscribe?.();
			this.#unsubscribe = null;
			if (this.scene.isActive(SCENES.choice)) this.scene.stop(SCENES.choice);
			setChoiceDock(null);
			this.#hover?.destroy();
			this.#hover = null;
		});
		fadeScreenIn(this);
	}
	/** The words that say who the setup waits for, when the pending choice is another seat's (#881); null otherwise. */
	#waitingLine = null;
	#heldChoice(choice) {
		const room = seatContext();
		return room !== null && heldElsewhere(room.room, choice.playerId, room.seatGame);
	}
	#waitingWords(choice) {
		const room = seatContext();
		if (!room || !this.#heldChoice(choice)) return null;
		const line = whoseTurnOf(room.room, {
			playerId: choice.playerId,
			kind: "choice"
		});
		return line ? t(line.key, line.params) : null;
	}
	#onState(state) {
		if (!state.game || this.#handedOff) return;
		if (state.version !== this.#version) {
			this.#log = advanceSetupWalkthroughLog(this.#log, state.lastEvents, state.game, state.perspectiveId, gameDeps());
			this.#version = state.version;
		}
		if (state.game.step.phase !== "setup") {
			this.#handedOff = true;
			goToScreen(this, SCENES.board);
			return;
		}
		this.#view = setupWalkthroughViewOf(state.game, this.#log, gameDeps(), gameCardsById(), (playerId) => handVisibleTo({
			room: seatContext()?.room ?? null,
			watching: false,
			handsHidden: false
		}, playerId));
		const choice = state.game.pendingChoice;
		const isMulligan = choice !== null && choice.prompt.kind === "mulligan";
		if (isMulligan && choice.choiceId !== this.#choiceId) {
			this.#choiceId = choice.choiceId;
			this.#selected = [...initialChoiceSelection(choice)];
			this.#focus = null;
		} else if (!isMulligan) this.#choiceId = null;
		this.#draw();
		const openGeneric = choice !== null && !isMulligan && !this.#heldChoice(choice);
		if (openGeneric && !this.#choiceOpen) {
			this.#choiceOpen = true;
			this.scene.launch(SCENES.choice);
		} else if (!openGeneric && this.#choiceOpen) {
			this.#choiceOpen = false;
			this.scene.stop(SCENES.choice);
		}
	}
	#draw() {
		const view = this.#view;
		if (!view) return;
		for (const button of this.#buttons) button.destroy();
		this.#buttons = [];
		this.#focusRing?.destroy();
		this.#focusRing = null;
		this.#focusRects.clear();
		this.#hints.reset();
		destroyChildren(this);
		this.#stripMask?.destroy();
		this.#stripMask = null;
		resetHoverCards(this);
		this.#bodyShift = 0;
		const { width, height } = this.scale.gameSize;
		this.#cardScale = Math.max(1, cardSizeFactor(appSession().settings.cardSize, width, height));
		const otherSeatCount = view.decidingPlayerId ? view.seats.length - 1 : view.seats.length;
		const { pad } = setupMetrics(width, height);
		const checklistRows = wrapChipsToRows(view.checklist.map((item) => ({
			id: item.key,
			text: item.label,
			item
		})), width - pad * 2);
		const mulliganHandCount = this.#mulliganHandCount(view);
		const layout = setupWalkthroughLayout({
			width,
			height,
			otherSeatCount,
			seatCount: view.seats.length,
			checklistRows: checklistRows.length,
			hasRevealedCard: view.revealedCard !== null,
			cardScale: this.#cardScale,
			...mulliganHandCount === null ? {} : { handCount: mulliganHandCount }
		});
		paintDotGrid(this, {
			x: 0,
			y: 0,
			width,
			height
		}, "ink", dotGrid.onInk);
		this.#drawHeader(layout, view);
		this.#drawChecklist(layout, checklistRows);
		const choice = appSession().store.state.game?.pendingChoice ?? null;
		const waitingFor = choice ? this.#waitingWords(choice) : null;
		this.#waitingLine = waitingFor;
		const mulliganChoice = choice && choice.prompt.kind === "mulligan" && waitingFor === null ? choice : null;
		this.#route = mulliganChoice ? setupWalkthroughFocusOrder({ optionIds: cardChoiceDisplayOrder(mulliganChoice.options, this.#selected) }) : [];
		const dock = choice !== null && choice.prompt.kind !== "mulligan" ? setupDecisionDock(layout, height - pad, setupMetrics(width, height).gap) : null;
		if (setChoiceDock(dock) && this.#choiceOpen) this.scene.get(SCENES.choice).refresh?.();
		if (layout.mode === "allSeats") this.#drawAllSeats(layout, view, mulliganChoice);
		else this.#drawFocusScrolled(layout, view, mulliganChoice);
		this.#drawFocusRing();
		this.#hover?.onDraw();
	}
	/** The deciding seat's hand size while its mulligan is pending, else null. */
	#mulliganHandCount(view) {
		const choice = appSession().store.state.game?.pendingChoice ?? null;
		if (choice === null || choice.prompt.kind !== "mulligan") return null;
		return view.seats.find((seat) => seat.playerId === view.decidingPlayerId)?.handSize ?? null;
	}
	/** Title inline with "Step N of M · …" (fidelity pass): the caption follows the title's own measured width, so it always sits right beside it rather than a fixed far-corner box. */
	#drawHeader(layout, view) {
		this.add.graphics().fillStyle(surface.ink.hex, 1).fillRect(layout.headerBar.x, layout.headerBar.y, layout.headerBar.width, layout.headerBar.height);
		const { titleRow } = layout;
		const title = this.add.text(titleRow.x, titleRow.y + titleRow.height / 2, "Setting up the table", textStyle(typeRole.screenTitle, surface.paper.hex)).setOrigin(0, .5);
		fitText(title, titleRow.width * .62, typeRole.screenTitle.size);
		const captionX = titleRow.x + title.width + 16;
		const captionWidth = titleRow.x + titleRow.width - captionX;
		if (captionWidth > 40) {
			const caption = this.add.text(captionX, titleRow.y + titleRow.height / 2, view.stepLabel, textStyle(STEP_CAPTION_TYPE, surface.paper.hex, ink.secondary)).setOrigin(0, .5);
			fitText(caption, captionWidth, STEP_CAPTION_TYPE.size);
		}
	}
	/** A Bangers section label with a rule running to the column's own right edge (D06's "YOUR OPENING HAND — …"/"OTHER SEATS"). */
	#sectionHeader(x, y, width, text) {
		const title = this.add.text(x, y, text, textStyle(SECTION_HEADER_TYPE, surface.paper.hex)).setOrigin(0, .5);
		fitText(title, width * .7, SECTION_HEADER_TYPE.size);
		const ruleX = x + title.width + 12;
		if (ruleX < x + width) this.add.graphics().fillStyle(surface.paper.hex, .3).fillRect(ruleX, y, x + width - ruleX, 1);
	}
	/** `rows` is `wrapChipsToRows`' own split of the checklist's five labels, at the actual viewport width (`#draw`) — a narrow phone gets two rows instead of five truncated chips. */
	#drawChecklist(layout, rows) {
		rows.forEach((row, rowIndex) => {
			const rowY = layout.checklist.y + rowIndex * 46;
			const cellWidth = (layout.checklist.width - (row.length - 1) * 8) / row.length;
			row.forEach((cell, index) => {
				const item = cell.item;
				const rect = {
					x: layout.checklist.x + index * (cellWidth + 8),
					y: rowY,
					width: cellWidth,
					height: 40
				};
				const skin = CHIP_SKIN[item.state];
				const g = this.add.graphics();
				g.fillStyle(skin.fill, skin.fillAlpha).fillRect(rect.x, rect.y, rect.width, rect.height);
				g.lineStyle(2, skin.stroke, skin.strokeAlpha).strokeRect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2);
				const prefix = item.state === "done" ? "✓ " : item.state === "current" ? "▸ " : "";
				const text = this.add.text(rect.x + 10, rect.y + rect.height / 2, `${prefix}${item.label}`, {
					...textStyle(CHIP_TYPE, skin.text, skin.textAlpha),
					fontStyle: "800"
				}).setOrigin(0, .5);
				fitText(text, rect.width - 18, CHIP_TYPE.size);
			});
		});
	}
	/** Phone/tablet-portrait/desktop: the deciding seat's own hand, other seats collapsed, a sidebar (folded on phone). */
	/**
	* `#drawFocus`, inside a vertical scroll region when enlarged cards make the body taller than its viewport (the
	* region translates what was drawn; nothing is cut off, it scrolls). The opening-hand strip's own clip moves with it.
	*/
	#drawFocusScrolled(layout, view, mulliganChoice) {
		const body = layout.body;
		if (!body || body.contentHeight <= body.viewport.height + .5) {
			this.#bodyScroll.reset();
			this.#drawFocus(layout, view, mulliganChoice);
			return;
		}
		const heights = [body.contentHeight];
		const region = new McScrollRegion(this, {
			rect: body.viewport,
			heights,
			scroll: this.#bodyScroll,
			onScroll: (offset) => this.#stripMask?.setY(-offset),
			enabled: () => {
				const pointer = this.input.activePointer;
				const hand = layout.handRow;
				const top = hand.y - this.#bodyScroll.offsetPx;
				return !(pointer.x >= hand.x && pointer.x <= hand.x + hand.width && pointer.y >= top && pointer.y <= top + hand.height && this.#hand.canScroll);
			}
		});
		const before = this.children.list.length;
		this.#bodyShift = 1;
		this.#drawFocus(layout, view, mulliganChoice, !layout.commitSticky);
		const drawn = this.children.list.slice(before);
		region.content.add(drawn);
		this.#stripMask?.setY(-this.#bodyScroll.offsetPx);
		region.refresh();
		const decider = view.seats.find((seat) => seat.playerId === view.decidingPlayerId) ?? null;
		if (layout.commitSticky && decider && mulliganChoice) this.#drawCommit(layout.commitRow, decider, mulliganChoice, true);
	}
	#drawFocus(layout, view, mulliganChoice, withCommit = true) {
		const decider = view.seats.find((seat) => seat.playerId === view.decidingPlayerId) ?? null;
		const others = view.seats.filter((seat) => seat.playerId !== view.decidingPlayerId);
		if (decider && mulliganChoice) {
			this.#sectionHeader(layout.handLabel.x, layout.handLabel.y + layout.handLabel.height / 2, layout.handLabel.width, `Your opening hand — ${decider.name}`);
			this.#drawOpeningHand(layout.handRow, decider);
			if (withCommit) this.#drawCommit(layout.commitRow, decider, mulliganChoice, layout.formFactor === "phone");
		} else {
			this.#sectionHeader(layout.handLabel.x, layout.handLabel.y + layout.handLabel.height / 2, layout.handLabel.width, "Opening hands");
			this.add.text(layout.handRow.x, layout.handRow.y, this.#waitingLine ?? "Waiting on another decision before the mulligan continues…", textStyle(typeRole.body, surface.paper.hex, ink.secondary)).setWordWrapWidth(layout.handRow.width);
			if (decider?.handHidden && decider.handSize > 0) {
				const below = layout.handRow.y + 28;
				this.#drawBacks({
					...layout.handRow,
					y: below,
					height: Math.max(0, layout.handRow.y + layout.handRow.height - below)
				}, decider.handSize);
			}
		}
		if (others.length > 0) this.#sectionHeader(layout.otherSeatsLabel.x, layout.otherSeatsLabel.y + layout.otherSeatsLabel.height / 2, layout.otherSeatsLabel.width, "Other seats");
		others.forEach((seat, index) => {
			const rect = layout.otherSeats[index];
			if (rect) this.#drawOtherSeatCard(rect, seat);
		});
		if (layout.revealedPanel) this.#drawRevealedCard(layout.revealedPanel, view);
		if (layout.logPanel) this.#drawSetupLog(layout.logPanel, view.setupLog);
	}
	/** Tablet landscape (L05): one column per seat, every hand visible at once. */
	#drawAllSeats(layout, view, mulliganChoice) {
		view.seats.forEach((seat, index) => {
			const column = layout.seatColumns[index];
			if (column) this.#drawSeatColumn(column, seat, seat.playerId === view.decidingPlayerId);
		});
		const decider = view.seats.find((seat) => seat.playerId === view.decidingPlayerId) ?? null;
		if (layout.footerNote) {
			const kept = view.seats.filter((seat) => seat.state === "kept" || seat.state === "mulliganed").length;
			const note = decider ? `${kept} seat${kept === 1 ? " has" : "s have"} kept. ${decider.name} is deciding.` : "Every seat has answered — moving on.";
			this.add.text(layout.footerNote.x, layout.footerNote.y + layout.footerNote.height / 2, note, textStyle(typeRole.body, surface.paper.hex, ink.secondary)).setOrigin(0, .5).setWordWrapWidth(layout.footerNote.width);
		}
		if (layout.footerCommit && decider && mulliganChoice) this.#drawCommit(layout.footerCommit, decider, mulliganChoice, false);
	}
	#drawSeatColumn(rect, seat, isDeciding) {
		const g = this.add.graphics();
		paintPanel(g, rect, "card", isDeciding ? "selected" : "rest");
		let y = rect.y + 8;
		const nameColor = isDeciding ? accent.heroRed.hex : surface.ink.hex;
		this.add.text(rect.x + 8, y, seat.name, textStyle(typeRole.rowTitle, nameColor));
		y += 18;
		label(this, rect.x + 8, y, seat.statusLabel.toUpperCase(), typeRole.label, surface.ink.hex, ink.label);
		y += 20;
		if (seat.handHidden) {
			this.add.text(rect.x + 8, y, t("hand.hidden", { count: seat.handSize }), textStyle(typeRole.body, surface.ink.hex));
			return;
		}
		const rowHeight = 32;
		seat.hand.forEach((card, index) => {
			const rowY = y + index * 36;
			if (rowY + rowHeight > rect.y + rect.height) return;
			const picked = isDeciding && this.#selected.includes(card.instanceId);
			const rowRect = {
				x: rect.x + 6,
				y: rowY,
				width: rect.width - 12,
				height: rowHeight
			};
			if (picked) this.add.graphics().fillStyle(accent.heroRed.hex, .15).fillRect(rowRect.x, rowRect.y, rowRect.width, rowRect.height);
			const costText = card.cost !== null ? String(card.cost) : "–";
			this.add.text(rowRect.x + 4, rowRect.y + rowRect.height / 2, costText, textStyle(typeRole.statSmall, surface.ink.hex)).setOrigin(0, .5);
			const nameText = this.add.text(rowRect.x + 26, rowRect.y + rowRect.height / 2, card.name, textStyle(typeRole.body, surface.ink.hex)).setOrigin(0, .5).setMaxLines(1);
			fitText(nameText, rowRect.width - (picked ? 60 : 30), typeRole.body.size);
			if (picked) label(this, rowRect.x + rowRect.width - 4, rowRect.y + rowRect.height / 2, "swap", typeRole.label, accent.heroRed.hex, 1).setOrigin(1, .5);
			if (isDeciding) {
				this.#focusRects.set(`option:${card.instanceId}`, rowRect);
				addTapTarget(this, rowRect, {
					onTap: () => this.#toggle(card.instanceId),
					onInspect: () => this.#inspect(card.instanceId, picked)
				});
			}
		});
	}
	/** A hand that is not this device's to read: card backs and their count, nothing to hover, tap or inspect (#887). */
	#drawBacks(rect, count) {
		const key = this.#art.request(this, CARD_BACKS.player);
		for (const slot of cardRow(rect, count, { maxHeight: rect.height })) {
			const g = this.add.graphics();
			g.fillStyle(surface.ink.hex, 1).fillRect(slot.x - 1, slot.y - 1, slot.width + 2, slot.height + 2);
			g.fillStyle(surface.parchment.hex, 1).fillRect(slot.x, slot.y, slot.width, slot.height);
			drawArt(this, key, slot, { fit: "cover" });
			g.lineStyle(1, surface.paper.hex, .9).strokeRect(slot.x - .5, slot.y - .5, slot.width + 1, slot.height + 1);
		}
	}
	/**
	* A single row for as many cards as read legibly at this width. Where they wouldn't — a five- or six-card hand in
	* a phone's ~360px column — the hand becomes a sideways-scrolling strip of full-height cards instead
	* (`view/opening-hand-layout.ts` decides which, and lays out both). The strip replaced the P13 two-row grid after
	* a Pixel 9 Pro XL report (2026-09-19): halving each card's height to fit two rows made the cards "nearly
	* impossible to see", and a card's height is what its text reads by. Nothing changes at tablet-landscape/desktop
	* widths, where a single row already reads fine (`ScreensDesktop_05-06`).
	*
	* The strip is clipped to its own viewport (a masked container, the same `ui/rex.ts` mask `McScrollRegion` uses,
	* everything drawn eagerly then reparented — `TableSetupScene#captureInto`'s trick), drags sideways on any card
	* (`addTapTarget`'s `onDrag`, exactly the Board's tabbed hand), takes a wheel/trackpad gesture (`create`), and
	* carries a thin indicator under it so the player can see there is more hand to the right.
	*/
	#drawOpeningHand(rect, decider) {
		if (decider.handHidden) {
			this.#drawBacks(rect, decider.handSize);
			return;
		}
		const layout = openingHandLayout(rect, decider.hand.length, this.#cardScale > 1);
		if (layout.mode === "row") {
			decider.hand.forEach((card, index) => {
				const slot = layout.slots[index];
				if (slot) this.#drawMulliganCard(slot, card);
			});
			return;
		}
		this.#hand.measure(layout.viewport, layout.viewport.x + layout.contentWidth);
		const scrollX = this.#hand.scrollX;
		const onDrag = this.#hand.drag;
		const strip = this.add.container(0, 0);
		const mask = this.make.graphics({}, false);
		mask.fillStyle(16777215).fillRect(layout.viewport.x, layout.viewport.y, layout.viewport.width, layout.viewport.height);
		this.#stripMask = mask;
		setMask(strip, mask, "world");
		const before = this.children.list.length;
		decider.hand.forEach((card, index) => {
			const slot = layout.slots[index];
			if (slot) this.#drawMulliganCard({
				...slot,
				x: slot.x - scrollX
			}, card, onDrag);
		});
		const drawn = this.children.list.slice(before);
		if (drawn.length > 0) strip.add(drawn);
		const thumb = openingHandThumb(layout, scrollX);
		if (layout.indicator && thumb) {
			const track = this.add.graphics();
			track.fillStyle(surface.paperOnInk.hex, .15).fillRect(layout.indicator.x, layout.indicator.y, layout.indicator.width, layout.indicator.height);
			track.fillStyle(surface.paperOnInk.hex, .7).fillRect(thumb.x, thumb.y, thumb.width, thumb.height);
		}
	}
	/**
	* A card marked for mulligan gets a dim wash under its art, a red outline (`paintPanel`'s own "selected" skin
	* already draws that), and a red "MULLIGAN" tag near the bottom — D06's "DOWNTIME" card. `onDrag` is given only
	* inside the scrolling strip, where a sideways drag on a card scrolls the hand instead of toggling the card.
	*/
	#drawMulliganCard(slot, card, drag) {
		const picked = this.#selected.includes(card.instanceId);
		this.#focusRects.set(`option:${card.instanceId}`, slot);
		noteHoverCard(this, card.instanceId, slot);
		const g = this.add.graphics();
		paintPanel(g, slot, "card", picked ? "selected" : "rest");
		const inner = {
			x: slot.x + 3,
			y: slot.y + 3,
			width: slot.width - 6,
			height: slot.height - 6
		};
		const key = this.#art.request(this, card.art);
		if (!drawArt(this, key, inner, { fit: "contain" })) this.add.text(inner.x + inner.width / 2, inner.y + inner.height / 2, card.name, textStyle(typeRole.rowTitle, surface.ink.hex)).setOrigin(.5).setWordWrapWidth(inner.width - 8).setMaxLines(3);
		if (picked) {
			this.add.graphics().fillStyle(surface.ink.hex, .55).fillRect(inner.x, inner.y, inner.width, inner.height);
			const tagWidth = Math.min(inner.width - 8, 96);
			const tagHeight = 20;
			const band = {
				x: inner.x + (inner.width - tagWidth) / 2,
				y: inner.y + inner.height - tagHeight - 6,
				width: tagWidth,
				height: tagHeight
			};
			this.add.graphics().fillStyle(accent.heroRed.hex, 1).fillRect(band.x, band.y, band.width, band.height);
			const tagText = this.add.text(band.x + band.width / 2, band.y + band.height / 2, "MULLIGAN", textStyle(typeRole.label, surface.paper.hex)).setOrigin(.5);
			fitText(tagText, band.width - 6, typeRole.label.size);
		}
		addTapTarget(this, slot, {
			onTap: () => this.#toggle(card.instanceId),
			onInspect: () => this.#inspect(card.instanceId, picked),
			onDrag: drag?.onDrag,
			onDragEnd: drag?.onDragEnd,
			key: card.instanceId
		});
	}
	/** A compact seat card: a colored monogram square, the seat's name, its status, and a row of facedown hand slots (dashed red for however many were just redrawn). */
	#drawOtherSeatCard(rect, seat, index = 0) {
		const g = this.add.graphics();
		paintPanel(g, rect, "onInk", "rest");
		const monoSize = Math.min(28, rect.height - 16);
		const monoRect = {
			x: rect.x + 8,
			y: rect.y + 8,
			width: monoSize,
			height: monoSize
		};
		const monoColor = MONOGRAM_PALETTE[Math.abs(hashOf(seat.playerId)) % MONOGRAM_PALETTE.length];
		const monoG = this.add.graphics();
		monoG.fillStyle(monoColor, 1).fillRect(monoRect.x, monoRect.y, monoRect.width, monoRect.height);
		monoG.lineStyle(1.5, surface.ink.hex, 1).strokeRect(monoRect.x, monoRect.y, monoRect.width, monoRect.height);
		this.add.text(monoRect.x + monoRect.width / 2, monoRect.y + monoRect.height / 2, initialsOf(seat.name), textStyle({
			...typeRole.rowTitle,
			size: 11
		}, surface.paper.hex)).setOrigin(.5);
		const textLeft = monoRect.x + monoRect.width + 8;
		this.add.text(textLeft, rect.y + 8, seat.name, textStyle(typeRole.rowTitle, surface.paper.hex)).setMaxLines(1);
		label(this, textLeft, rect.y + 8 + 16, seat.statusLabel.toUpperCase(), typeRole.label, surface.paper.hex, seat.state === "waiting" ? ink.secondary : 1);
		const scale = rect.height > 96 ? this.#cardScale : 1;
		const slotsTop = monoRect.y + monoRect.height + 10;
		const count = Math.max(0, seat.handSize);
		const gap = 3;
		const available = rect.width - 16;
		const slotWidth = count > 0 ? Math.max(9, Math.min(OTHER_SEAT_SLOT_WIDTH * scale, (available - gap * (count - 1)) / count)) : OTHER_SEAT_SLOT_WIDTH * scale;
		const slotHeight = Math.min(OTHER_SEAT_SLOT_HEIGHT * scale, rect.y + rect.height - slotsTop - 4);
		if (slotHeight > 8) {
			const redrawn = seat.state === "mulliganed" ? seat.mulliganedCount ?? 0 : 0;
			for (let i = 0; i < count; i++) {
				const sx = rect.x + 8 + i * (slotWidth + gap);
				const isRedrawn = i >= count - redrawn;
				const slotRect = {
					x: sx,
					y: slotsTop,
					width: slotWidth,
					height: slotHeight
				};
				if (isRedrawn) {
					dashedRect(this.add.graphics(), slotRect, 1.5);
					this.add.graphics().lineStyle(1.5, accent.heroRed.hex, 1).strokeRect(slotRect.x, slotRect.y, slotRect.width, slotRect.height);
				} else {
					const slotG = this.add.graphics();
					slotG.fillStyle(surface.void.hex, 1).fillRect(slotRect.x, slotRect.y, slotRect.width, slotRect.height);
					slotG.lineStyle(1, surface.paper.hex, .3).strokeRect(slotRect.x, slotRect.y, slotRect.width, slotRect.height);
				}
			}
		}
	}
	#drawRevealedCard(rect, view) {
		const g = this.add.graphics();
		paintPanel(g, rect, "card", "rest");
		label(this, rect.x + 10, rect.y + 8, "Setup card revealed", typeRole.label, accent.heroRed.hex, 1);
		if (!view.revealedCard) {
			this.add.text(rect.x + 10, rect.y + 8 + 16, "No setup card revealed yet.", textStyle(typeRole.body, surface.ink.hex, ink.secondary)).setWordWrapWidth(rect.width - 20);
			return;
		}
		const card = view.revealedCard;
		noteHoverCard(this, card.instanceId, rect);
		const nameY = rect.y + 8 + 16;
		const name = this.add.text(rect.x + 10, nameY, card.name, textStyle(typeRole.barTitle, surface.ink.hex));
		fitText(name, rect.width - 20, typeRole.barTitle.size);
		let y = nameY + name.height + 4;
		const artHeight = Math.min((rect.y + rect.height - y) * .5, 90 * this.#cardScale);
		if (artHeight > 30) {
			const artRect = {
				x: rect.x + 10,
				y,
				width: rect.width - 20,
				height: artHeight
			};
			const key = this.#art.request(this, card.art);
			if (!drawArt(this, key, artRect, { fit: "contain" })) this.add.graphics().fillStyle(surface.parchment.hex, 1).fillRect(artRect.x, artRect.y, artRect.width, artRect.height);
			y = artRect.y + artRect.height + 6;
		}
		const rulesHeight = Math.max(0, rect.y + rect.height - y - 8);
		if (rulesHeight > 14) this.add.text(rect.x + 10, y, card.rulesText, textStyle(typeRole.body, surface.ink.hex, ink.secondary)).setWordWrapWidth(rect.width - 20).setMaxLines(Math.max(1, Math.floor(rulesHeight / 15)));
		addTapTarget(this, rect, {
			onTap: () => this.#inspectInstance(card.instanceId),
			onInspect: () => this.#inspectInstance(card.instanceId)
		});
	}
	/** "SETUP LOG": an ink panel with a light outline and paper-toned lines — never `LogPanel`'s parchment rail, which is built for the Board's own paper-toned frame. */
	#drawSetupLog(rect, lines) {
		this.add.graphics().lineStyle(1, surface.paper.hex, .25).strokeRect(rect.x + .5, rect.y + .5, rect.width - 1, rect.height - 1);
		const header = this.add.text(rect.x + 10, rect.y + 8, "Setup log", textStyle(typeRole.barTitle, surface.paper.hex));
		fitText(header, rect.width - 20, typeRole.barTitle.size);
		const top = rect.y + 8 + header.height + 6;
		const bottom = rect.y + rect.height - 8;
		const lineGap = 6;
		let y = top;
		let shown = 0;
		for (const line of lines) {
			const text = this.add.text(rect.x + 10, y, line.text, textStyle(typeRole.body, surface.paper.hex, ink.secondary)).setWordWrapWidth(rect.width - 20);
			if (y + text.height > bottom) {
				text.destroy();
				break;
			}
			y += text.height + lineGap;
			shown += 1;
		}
		const hidden = lines.length - shown;
		if (hidden > 0 && y < bottom) label(this, rect.x + 10, y, `+${hidden} more`, typeRole.label, surface.paper.hex, ink.meta);
	}
	/** "Mulligan N" / "Keep all N" — compact controls, not two column-spanning slabs, plus the mulligan rule's own helper text beside them where there's room (D06). Phone (P13) swaps the order: "Keep all" left, "Mulligan" right, since that's what the phone tile itself draws. */
	#drawCommit(rect, decider, choice, phoneOrder) {
		const canCommit = canConfirmChoice(choice, this.#selected.length);
		const mulliganLabel = this.#selected.length > 0 ? `Mulligan ${this.#selected.length}` : "Mulligan";
		const keepLabel = `Keep all ${decider.handSize}`;
		if (this.#refusal) this.add.text(rect.x, rect.y - 6, `Not accepted: ${this.#refusal}`, textStyle(typeRole.body, surface.paper.hex, 1)).setOrigin(0, 1).setWordWrapWidth(rect.width);
		const mulliganWidth = Math.min(200, rect.width * .4);
		const keepWidth = Math.min(150, rect.width * .32);
		const gap = 12;
		const mulliganRect = phoneOrder ? {
			x: rect.x + keepWidth + gap,
			y: rect.y,
			width: mulliganWidth,
			height: rect.height
		} : {
			x: rect.x,
			y: rect.y,
			width: mulliganWidth,
			height: rect.height
		};
		const keepRect = phoneOrder ? {
			x: rect.x,
			y: rect.y,
			width: keepWidth,
			height: rect.height
		} : {
			x: rect.x + mulliganWidth + gap,
			y: rect.y,
			width: keepWidth,
			height: rect.height
		};
		this.#buttons.push(new McButton(this, {
			kind: "primary",
			label: mulliganLabel,
			type: typeRole.barTitle,
			rect: mulliganRect,
			enabled: canCommit && this.#selected.length > 0,
			reason: "choose at least one card to mulligan",
			onClick: () => void this.#confirm()
		}));
		this.#focusRects.set("confirm", mulliganRect);
		this.#hints.button(this.#buttons.at(-1), ["activate"], "ink", { when: () => this.#focus === "confirm" });
		this.#buttons.push(new McButton(this, {
			kind: "quiet",
			label: keepLabel,
			type: typeRole.barTitle,
			rect: keepRect,
			onClick: () => {
				this.#selected = [];
				this.#confirm();
			}
		}));
		this.#focusRects.set("decline", keepRect);
		this.#hints.button(this.#buttons.at(-1), ["pause"], "paper", { when: (set) => set === "pad" && this.#focus !== "decline" });
		this.#hints.button(this.#buttons.at(-1), ["activate"], "paper", { when: () => this.#focus === "decline" });
		if (!phoneOrder) {
			const noteX = rect.x + mulliganWidth + gap + keepWidth + 16;
			const noteWidth = rect.x + rect.width - noteX;
			if (noteWidth > 100) this.add.text(noteX, rect.y + rect.height / 2, "One mulligan per player: discard any number, draw back up, shuffle the discards in.", textStyle(typeRole.body, surface.paper.hex, ink.secondary)).setOrigin(0, .5).setWordWrapWidth(noteWidth);
		}
	}
	#toggle(instanceId) {
		const choice = appSession().store.state.game?.pendingChoice;
		if (!choice || choice.prompt.kind !== "mulligan") return;
		const id = instanceId;
		if (this.#selected.indexOf(id) >= 0) this.#selected = this.#selected.filter((selectedId) => selectedId !== id);
		else if (this.#selected.length < choice.maxSelections) this.#selected = [...this.#selected, id];
		this.#draw();
	}
	#inspect(instanceId, picked) {
		this.scene.launch(SCENES.inspect, {
			instanceId,
			choice: {
				optionId: instanceId,
				label: picked ? "Deselect" : "Select"
			}
		});
	}
	#inspectInstance(instanceId) {
		this.scene.launch(SCENES.inspect, { instanceId });
	}
	/** True from a commit until the pending choice changes: a double press must not resolve twice. */
	#resolving = false;
	/** Why the last answer was refused, shown beside the mulligan controls until the next try. */
	#refusal = null;
	async #confirm() {
		if (this.#resolving) return;
		this.#resolving = true;
		this.#refusal = null;
		try {
			const accepted = await appSession().store.resolveChoice(this.#selected);
			this.#refusal = accepted ? null : appSession().store.state.error ?? "That answer was not accepted.";
			if (!accepted && this.sys.isActive()) this.#draw();
		} finally {
			this.#resolving = false;
		}
	}
	#onIntent(intent) {
		const choice = appSession().store.state.game?.pendingChoice;
		if (!choice || choice.prompt.kind !== "mulligan") return;
		switch (intent) {
			case "next":
			case "previous":
			case "up":
			case "down":
			case "left":
			case "right": {
				const direction = directionOf(intent);
				const down = direction === "down" ? commitStepDown(this.#focus, (key) => this.#focusRects.get(key)) : null;
				const up = direction === "up" ? commitStepUp(this.#focus, this.#cameFrom, this.#route) : null;
				if (down) {
					this.#cameFrom = this.#focus;
					this.#focus = down;
				} else if (up) this.#focus = up;
				else if (direction) this.#focus = spatialStep(this.#route, (key) => this.#focusRects.get(key), this.#focus, direction);
				else {
					const at = this.#route.indexOf(this.#focus ?? "");
					const next = stepFocus(this.#route, at, intent === "next" ? 1 : -1);
					this.#focus = next >= 0 ? this.#route[next] ?? null : null;
				}
				const focused = this.#focus ? this.#focusRects.get(this.#focus) : void 0;
				if (focused && this.#focus?.startsWith("option:")) this.#hand.scrollIntoView(focused);
				this.#drawFocusRing();
				if (this.#hover?.pinned) this.#hover.onDraw();
				break;
			}
			case "activate":
				this.#activate(choice);
				break;
			case "inspect":
				if (this.#focus?.startsWith("option:")) {
					const instanceId = this.#focus.slice(7);
					this.#inspect(instanceId, this.#selected.includes(this.#focus.slice(7)));
				}
				break;
			case "pause":
				if (this.#selected.length === 0 || canConfirmChoice(choice, this.#selected.length)) this.#confirm();
				break;
			case "cancel":
				this.#focus = null;
				this.#drawFocusRing();
		}
	}
	#activate(choice) {
		const focus = this.#focus;
		if (!focus) return;
		if (focus.startsWith("option:")) {
			this.#toggle(focus.slice(7));
			return;
		}
		if (focus === "decline") {
			this.#selected = [];
			this.#confirm();
			return;
		}
		if (focus === "confirm" && canConfirmChoice(choice, this.#selected.length) && this.#selected.length > 0) this.#confirm();
	}
	/** Hold Y: the focused card enlarged beside it, following the focus while held; release closes it. */
	#setZoom(zooming) {
		if (!zooming) {
			this.#hover?.unpin();
			return;
		}
		this.#hover?.pin(() => {
			const focus = this.#focus;
			const rect = focus?.startsWith("option:") ? this.#focusRects.get(focus) : void 0;
			const { width, height } = this.scale.gameSize;
			return focus && rect ? {
				id: focus.slice(7),
				rect,
				area: {
					x: 0,
					y: ZOOM_TOP,
					width,
					height: height - ZOOM_TOP
				},
				minHeight: rect.height * 1.6
			} : null;
		});
	}
	/** Static, not pulsing: the ring says "here you are", not "act now" — the same convention `ChoiceOverlay` uses. */
	#drawFocusRing() {
		this.#focusRing?.destroy();
		this.#focusRing = null;
		const focus = this.#focus;
		this.#hints.refresh();
		const { width, height } = this.scale.gameSize;
		const cardRect = focus?.startsWith("option:") ? this.#focusRects.get(focus) ?? null : null;
		this.#hints.legend(cardRect, {
			x: 0,
			y: 0,
			width,
			height
		}, "back");
		if (!focus) return;
		if (!this.#route.includes(focus)) {
			this.#focus = null;
			return;
		}
		const rect = this.#focusRects.get(focus);
		if (!rect) return;
		this.#focusRing = new McSelectionRing(this, void 0, true);
		this.#focusRing.show(rect, "static", true);
	}
};
/** A small, stable string hash for picking a monogram color deterministically from a player id — never `Math.random`, so a seat's color doesn't change between redraws. */
function hashOf(value) {
	let hash = 0;
	for (let i = 0; i < value.length; i++) hash = hash * 31 + value.charCodeAt(i) | 0;
	return hash;
}
export { SetupDealScene };
