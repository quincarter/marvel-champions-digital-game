import { D as zoomPlacement, g as resyncLiveRegions } from "./input-DMPENlYx.js";
import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import "./src-Bd5ah3Vu.js";
import { d as defaultFaceFor, n as CARD_BACKS, p as isStandInArt } from "./art-source-BkYxbMUr.js";
import { n as drawArt, t as cardArt } from "./card-art-Bs8oR0pl.js";
import { U as cardOf, Z as getInstance } from "./setup-DwgtlrGq.js";
import { n as gameDeps, t as gameCardsById } from "./game-deps-B_0NJ16s.js";
import { f as currentCardsById } from "./pool-H7vPnMc2.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { S as typeRole, _ as signal, b as surface } from "./tokens-73oS1jOt.js";
import { n as inspectModel, t as cardInspectModel } from "./inspect-model-x0RNV9Ub.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
import { B as hoverCardSize, G as hoverWorthShowing, H as hoverPlacement, I as clipHoverRect, K as slotOfHoverKey, R as hoverCandidateAt, U as hoverSlotOf, V as hoverKeyOfCardId, W as hoverStateLines, b as paintThreatMeter, f as fieldsOf, h as fitWrapped, p as fitText, q as villainHoverArea, r as McHpPlate, z as hoverCardIdAt } from "./widgets-BW_6LTr4.js";
import { G as perRoundHoverLine, I as schemePanel } from "./board-model-BGIy28j4.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { n as tableGame } from "./table-game-kUCEb_UO.js";
// src/ui/generated-card-face.ts
/** The glyph a resource pip carries, so its type survives colorblindness and a 10 px chip. */
var PIP_GLYPH = {
	physical: "P",
	mental: "M",
	energy: "E",
	wild: "*"
};
var isObject = (v) => typeof v === "object" && v !== null;
/**
* The printed stats of a record, for a face with no game behind it (the inspect model only fills stats from a live
* character): a hero's side, an ally, a minion or a villain's first stage. A per-player HP reads "12/P".
*/
function printedStatsOf(card, face) {
	const raw = card;
	let from = raw;
	if (face.kind === "hero" && isObject(raw.hero)) from = {
		...raw.hero,
		hp: raw.hp
	};
	else if (face.kind === "alterEgo" && isObject(raw.alterEgo)) from = {
		...raw.alterEgo,
		hp: raw.hp
	};
	else if (face.kind === "villainStage" && Array.isArray(raw.sides)) {
		const stage = raw.sides[face.sideIndex]?.stages;
		from = Array.isArray(stage) && isObject(stage[face.stageIndex]) ? stage[face.stageIndex] : raw;
	}
	const value = (v) => {
		if (typeof v === "number") return String(v);
		if (isObject(v) && typeof v.perPlayer === "number" && v.perPlayer > 0) return `${v.perPlayer}/P`;
		if (isObject(v) && typeof v.base === "number") return String(v.base);
		return null;
	};
	return [
		["ATK", from.atk],
		["THW", from.thw],
		["DEF", from.def],
		["SCH", from.sch],
		["REC", from.rec],
		["HP", from.hp ?? from.hitPoints]
	].flatMap(([label, v]) => {
		const text = value(v);
		return text === null ? [] : [{
			label,
			value: text
		}];
	});
}
/** The face's model for a record, which may come from an untrusted preview: a card the model cannot read shows its name. */
function faceModelOf(card, face) {
	try {
		const model = cardInspectModel(card, face);
		return model.stats.length > 0 ? model : {
			...model,
			stats: printedStatsOf(card, face)
		};
	} catch {
		return {
			name: card.name,
			typeLine: "",
			cost: null,
			stats: [],
			traits: [],
			rulesText: "",
			resourceIcons: []
		};
	}
}
/** The stat line: "ATK 3 · THW 1 · DEF 2 · HP 12". */
function statLineOf(stats) {
	return stats.map((stat) => `${stat.label} ${stat.value}`).join("  ·  ");
}
/** The size a face's text scale takes from its width: 1 at 150 px wide. */
var faceScaleOf = (width) => Math.max(.62, Math.min(1.8, width / 150));
/** Draws the face into `rect` and returns every object, for the caller to put in a list row. */
function drawGeneratedFace(scene, rect, model) {
	const objects = [];
	const s = faceScaleOf(rect.width);
	const pad = Math.max(3, Math.round(5 * s));
	const g = scene.add.graphics();
	g.fillStyle(surface.paper.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
	objects.push(g);
	const headerH = Math.round(Math.max(18, 24 * s));
	let nameX = rect.x + pad;
	if (model.cost !== null) {
		const chipW = Math.round(headerH * .85);
		g.fillStyle(signal.cost.hex, 1).fillRect(rect.x, rect.y, chipW, headerH);
		const cost = scene.add.text(rect.x + chipW / 2, rect.y + headerH / 2, String(model.cost), textStyle(typeRole.statSmall, surface.paper.hex)).setOrigin(.5).setFontSize(Math.round(14 * s));
		objects.push(cost);
		nameX = rect.x + chipW + pad;
	}
	const name = scene.add.text(nameX, rect.y + headerH / 2, model.name, textStyle({
		...typeRole.rowTitle,
		weight: 800
	}, surface.ink.hex)).setOrigin(0, .5);
	fitText(name, rect.x + rect.width - nameX - pad, Math.round(13 * s));
	objects.push(name);
	g.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y + headerH, rect.width, 2);
	let y = rect.y + headerH + 2 + Math.round(3 * s);
	const wrap = rect.width - pad * 2;
	const line = (text, size, alpha, lines, weight = 700) => {
		if (text === "") return 0;
		const t = scene.add.text(rect.x + pad, y, text, textStyle({
			...typeRole.body,
			weight
		}, surface.ink.hex, alpha)).setFontSize(size);
		fitWrapped(t, wrap, lines, size);
		objects.push(t);
		const height = t.height + Math.round(2 * s);
		y += height;
		return height;
	};
	line(model.typeLine, Math.round(9 * s), .8, 1);
	line(statLineOf(model.stats), Math.round(9 * s), 1, 2, 800);
	line(model.traits.join(" · "), Math.round(8 * s), .75, 1);
	const pip = Math.round(Math.max(10, 13 * s));
	const pipsH = model.resourceIcons.length > 0 ? pip + pad : 0;
	model.resourceIcons.slice(0, 6).forEach((icon, index) => {
		const x = rect.x + pad + index * (pip + 3);
		const y0 = rect.y + rect.height - pad - pip;
		g.fillStyle(signal.cost.hex, 1).fillRect(x, y0, pip, pip);
		objects.push(scene.add.text(x + pip / 2, y0 + pip / 2, PIP_GLYPH[icon], textStyle(typeRole.label, surface.paper.hex)).setOrigin(.5).setFontSize(Math.round(8 * s)));
	});
	const rulesH = rect.y + rect.height - pad - pipsH - y;
	const rulesSize = Math.max(7, Math.round(8.5 * s));
	if (rulesH > 8 && model.rulesText) {
		const rules = scene.add.text(rect.x + pad, y + 2, model.rulesText, textStyle({
			...typeRole.body,
			weight: 400
		}, surface.ink.hex, .95)).setFontSize(rulesSize).setWordWrapWidth(wrap, true).setMaxLines(Math.max(1, Math.floor(rulesH / (rulesSize * 1.6))));
		objects.push(rules);
	}
	g.lineStyle(2, surface.ink.hex, 1).strokeRect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2);
	return objects;
}
// src/ui/card-hover-preview.ts
/**
* The desktop card hover popover: rest a mouse on a card and see it larger beside the pointer, with the state it is
* in (exhausted, damage, threat, counters, attachments). A scene that shows cards creates one, feeds it after each
* draw, and destroys it on shutdown: the Board for the table (`scenes/board.ts`), the villain phase for its own cards
* (`scenes/villain-phase.ts`). Nothing here changes the game.
*
* It takes no input: its objects are not interactive, so a click, a drag, a target pick or a hold goes to whatever
* was under the pointer exactly as before. It listens to the scene's pointer moves instead of putting a listener on
* every card, and reads where cards are from the scene's own rects for its last draw (`HoverPreviewDeps.cards`). The
* rules for when it may show, how big it is and where it sits are in `view/card-hover.ts`.
*/
/** Above every other thing the Board draws (the phase band is 1150). */
var HOVER_DEPTH = 2e3;
var STRIP_GAP = 6;
/** A card back's shape, for a popover whose scan has not arrived. */
var BACK_SHAPE = {
	x: 0,
	y: 0,
	width: 69,
	height: 100
};
/** The scheme's threat meter under a scheme's popover: the board's own, a little taller to read at a glance. */
var METER_HEIGHT = 26;
/** The health plate a defend option's picture previews (#298): as tall as the table's own, so its numbers read. */
var HP_PLATE_HEIGHT = 44;
var FADE_MS = 90;
/** True when the pointer is a mouse (or pen): a touch has long-press Inspect instead. */
var isMousePointer = (pointer) => !pointer.wasTouch && pointer.event?.pointerType !== "touch";
/**
* Scenes that run over a screen and take its input. Not "any active scene": a screen opened from the Board or Pause
* (Rules) has scenes beneath it that are active too, and scene order does not say which is on top (Inspect is
* registered before Rules but sits over it).
*/
var COVERING_SCENES = [
	SCENES.inspect,
	SCENES.choice,
	SCENES.pause,
	SCENES.rules,
	SCENES.settings,
	SCENES.unlocks,
	SCENES.saveData,
	SCENES.unlockConfirm,
	SCENES.nameConflict,
	SCENES.deckActions,
	SCENES.searchHelp,
	SCENES.poolPick,
	SCENES.endTurnConfirm,
	SCENES.tutorialResumeConfirm,
	SCENES.holdOn,
	SCENES.extrasViewer,
	SCENES.campaignBeat,
	SCENES.teamUpSplash,
	SCENES.teamUpInfo,
	SCENES.evidence,
	SCENES.pileView,
	SCENES.deckLeft,
	SCENES.schemeFan,
	SCENES.roundDebrief,
	SCENES.villainPhase,
	SCENES.reportIssue,
	SCENES.playerStats
];
/**
* The popover's area for a whole-screen scene (the deck screens, Rules, the Aftermath picker): the whole screen on a
* desktop with a mouse, and nothing while a covering scene (Inspect, Settings, a confirm) is running over this one.
* `beneath` names covering scenes that sit under this one (Pause under Rules); `blocked` adds the scene's own modals.
*/
function screenHoverArea(scene, pointer, options = {}) {
	if (options.blocked?.()) return null;
	const { width, height } = scene.scale.gameSize;
	const overlays = COVERING_SCENES.filter((key) => key !== scene.scene.key && !options.beneath?.includes(key) && scene.scene.manager.isActive(key));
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
var HoverPreview = class {
	scene;
	deps;
	/** The held-Inspect zoom (decision 8): while set, the popover shows this card beside its table rect and the pointer does nothing. */
	#pinned = null;
	#pointer = null;
	/** The card the delay is running for. */
	#pendingId = null;
	/** The rect of the picture `#candidate` last found, for the popover's size: one card can be shown in several places. */
	#candidateRect = null;
	/** The health preview noted with that picture (a defend option's), if any. */
	#candidateHp = null;
	#timer = null;
	/** The card the popover is showing. */
	#shownId = null;
	#visual = null;
	#size = {
		width: 0,
		height: 0
	};
	/** The pinned target's `minHeight` while its popover is being built. */
	#minHeight = 0;
	/** A card pressed or scrolled over stays quiet until the pointer moves to another one. */
	#suppressed = null;
	#destroyed = false;
	/** The scan the shown popover is waiting for (a plain frame stands in until it arrives), if any. */
	#waitingKey = null;
	#artOff;
	constructor(scene, deps) {
		this.scene = scene;
		this.deps = deps;
		const { input } = scene;
		input.on(__webpack_exports__default.Input.Events.POINTER_MOVE, this.#onMove, this);
		input.on(__webpack_exports__default.Input.Events.POINTER_DOWN, this.#onDown, this);
		input.on(__webpack_exports__default.Input.Events.GAME_OUT, this.#onOut, this);
		input.on("wheel", this.#onWheel, this);
		scene.events.on(__webpack_exports__default.Scenes.Events.UPDATE, this.#onUpdate, this);
		this.#artOff = cardArt(scene).onArrived(() => {
			const key = this.#waitingKey;
			if (this.#destroyed || key === null || !scene.textures.exists(key)) return;
			this.#waitingKey = null;
			const pointer = this.#pointer;
			this.#clear();
			if (this.#pinned) this.#showPinned(true);
			else if (pointer) this.#update(pointer, true);
		});
	}
	/** Where the popover is on screen, or null while none shows: a screen with a DOM field moves the field aside (`McTextInput.coverWith`). */
	get shownRect() {
		const visual = this.#visual;
		return visual ? {
			x: visual.x,
			y: visual.y,
			width: this.#size.width,
			height: this.#size.height
		} : null;
	}
	/** The key of the card the popover is showing, or null: for the e2e debug hooks. */
	get shownKey() {
		return this.#visual ? this.#shownId : null;
	}
	/**
	* Shows the card `resolve` names beside its rect, with no pointer: the held-Inspect zoom. Call it again (same or new
	* resolver) when the focus moves; the popover follows. `resolve` is read on every call and every Board draw, so a card
	* that moved is followed and one that left (or an area that closed) takes the popover down.
	*/
	pin(resolve) {
		if (this.#destroyed) return;
		this.#pinned = resolve;
		this.#showPinned(false);
	}
	/** Ends the zoom; the popover returns to following the pointer. */
	unpin() {
		if (!this.#pinned) return;
		this.#pinned = null;
		this.#clear();
	}
	get pinned() {
		return this.#pinned !== null;
	}
	#showPinned(instant) {
		const target = this.#pinned?.() ?? null;
		if (!target) {
			this.#clear();
			return;
		}
		if (this.#visual && this.#shownId === target.id) {
			this.#visual.setPosition(...this.#pinnedAt(target));
			this.#coverFields();
			return;
		}
		this.#clear();
		this.#minHeight = target.minHeight ?? 0;
		const built = target.plain ? this.#buildPlain(target.id, target.plain.face, target.rect, target.area) : this.#build(target.id, target.rect, target.area, null);
		this.#minHeight = 0;
		if (!built) return;
		this.#shownId = target.id;
		this.#waitingKey = built.waitingFor;
		this.#visual = built.container;
		this.#size = built.size;
		built.container.setPosition(...this.#pinnedAt(target));
		this.#coverFields();
		if (instant || appSession().settings.reducedMotion) return;
		built.container.setAlpha(0);
		this.scene.tweens.add({
			targets: built.container,
			alpha: 1,
			duration: FADE_MS
		});
	}
	#pinnedAt(target) {
		const at = zoomPlacement(target.rect, this.#size, target.area);
		return [at.x, at.y];
	}
	/** Called at the end of every Board draw: the draw destroyed the popover with the rest of the scene, so it is rebuilt where the pointer still is. */
	onDraw() {
		if (this.#destroyed) return;
		if (this.#pinned) {
			this.#clear();
			this.#showPinned(true);
			return;
		}
		const wasShown = this.#shownId !== null;
		this.#clear();
		const pointer = this.#pointer;
		if (pointer) this.#update(pointer, wasShown);
	}
	/** Removes every listener and the popover itself. The Board calls this on shutdown. */
	destroy() {
		if (this.#destroyed) return;
		this.#destroyed = true;
		this.#artOff();
		this.#clear();
		const { input } = this.scene;
		input.off(__webpack_exports__default.Input.Events.POINTER_MOVE, this.#onMove, this);
		input.off(__webpack_exports__default.Input.Events.POINTER_DOWN, this.#onDown, this);
		input.off(__webpack_exports__default.Input.Events.GAME_OUT, this.#onOut, this);
		input.off("wheel", this.#onWheel, this);
		this.scene.events.off(__webpack_exports__default.Scenes.Events.UPDATE, this.#onUpdate, this);
		this.#pointer = null;
	}
	#onMove(pointer) {
		this.#pointer = pointer;
		if (this.#pinned) return;
		if (pointer.isDown) {
			this.#clear();
			return;
		}
		this.#update(pointer, false);
	}
	#onDown(pointer) {
		this.#pointer = pointer;
		if (this.#pinned) return;
		this.#suppressed = this.#shownId ?? this.#pendingId ?? this.#suppressed;
		this.#clear();
	}
	#onWheel() {
		if (this.#pinned) return;
		this.#suppressed = this.#shownId ?? this.#pendingId ?? this.#suppressed;
		this.#clear();
	}
	#onOut() {
		if (this.#pinned) return;
		this.#suppressed = null;
		this.#clear();
	}
	/** An overlay opening over a popover that is already up (a choice sheet, Pause) takes it down at once. */
	#onUpdate() {
		if (this.#pinned) return;
		if (this.#shownId === null && this.#pendingId === null) return;
		if (this.#area() === null) this.#clear();
	}
	#area() {
		const pointer = this.#pointer;
		return pointer ? this.deps.area(pointer) : null;
	}
	/** The popover's key for the card the pointer is resting on, or null: outside the area, not over a card, or something else drawn on top. */
	#candidate(pointer, area) {
		const { x, y } = pointer;
		if (x < area.x || x > area.x + area.width || y < area.y || y > area.y + area.height) return null;
		const { input } = this.scene;
		const over = input.hitTestPointer(pointer);
		input.sortGameObjects(over, pointer);
		const top = over[0];
		const bounds = top ? top.getBounds() : null;
		const topmost = bounds ? {
			x: bounds.x,
			y: bounds.y,
			width: bounds.width,
			height: bounds.height
		} : null;
		const settings = appSession().settings;
		const piles = this.deps.facedown?.() ?? [];
		if (piles.length > 0) {
			const pile = hoverCandidateAt(x, y, new Map(piles.map((entry) => [entry.key, entry.rect])), topmost);
			if (pile !== null) return pile;
		}
		const found = this.#gameCardAt(x, y, topmost);
		if (found !== null) {
			const { id, rect } = found;
			this.#candidateRect = rect;
			this.#candidateHp = found.hp ?? null;
			const game = tableGame(appSession().store.state.game);
			const type = game ? cardOf(game, id)?.type : void 0;
			if (type === "hero_identity" && !settings.hoverHeroCard) return null;
			if (type === "villain" && !settings.hoverVillainCard) return null;
			return this.deps.skipLarge !== true || hoverWorthShowing(rect) ? id : null;
		}
		const plain = this.deps.cardIds?.();
		if (!plain) return null;
		const slot = hoverCardIdAt(x, y, plain, topmost);
		const cardId = slot === null ? void 0 : plain.get(slot)?.cardId;
		if (slot === null || cardId === void 0) return null;
		const type = (plain.get(slot)?.card ?? hoverCardOf(cardId))?.type;
		if (type === "hero_identity" && !settings.hoverHeroCard) return null;
		if (type === "villain" && !settings.hoverVillainCard) return null;
		return hoverKeyOfCardId(slot);
	}
	/** The game card under the pointer, with the rect of the very picture it is in. */
	#gameCardAt(x, y, topmost) {
		if (this.deps.hits) {
			const hits = this.deps.hits();
			const at = hoverCandidateAt(x, y, new Map(hits.map((hit, i) => [i, hit.rect])), topmost);
			return at === null ? null : hits[at];
		}
		const cards = this.deps.cards?.() ?? EMPTY_RECTS;
		const id = hoverCandidateAt(x, y, cards, topmost);
		const rect = id === null ? void 0 : cards.get(id);
		if (id === null || !rect) return null;
		const hp = hoverCardHitsOf(this.scene).find((hit) => hit.id === id && hit.rect.x === rect.x && hit.rect.width === rect.width)?.hp;
		return hp ? {
			id,
			rect,
			hp
		} : {
			id,
			rect
		};
	}
	#update(pointer, instant) {
		const area = this.#area();
		const id = area ? this.#candidate(pointer, area) : null;
		if (!area || id === null) {
			this.#suppressed = null;
			this.#clear();
			return;
		}
		if (id === this.#suppressed) return;
		this.#suppressed = null;
		if (id === this.#shownId) {
			this.#place(pointer, area);
			return;
		}
		if (id === this.#pendingId) return;
		this.#clear();
		this.#pendingId = id;
		if (instant) this.#show(id);
		else this.#timer = this.scene.time.delayedCall(300, () => this.#show(id));
	}
	#show(id) {
		this.#timer = null;
		const pointer = this.#pointer;
		const area = this.#area();
		if (this.#destroyed || !pointer || !area || pointer.isDown || this.#candidate(pointer, area) !== id) {
			this.#clear();
			return;
		}
		const pile = this.deps.facedown?.().find((entry) => entry.key === id);
		if (pile) {
			const built = this.#buildFacedown(pile, area);
			this.#pendingId = null;
			this.#shownId = id;
			this.#waitingKey = built.waitingFor;
			this.#visual = built.container;
			this.#size = built.size;
			this.#place(pointer, area);
			if (appSession().settings.reducedMotion) return;
			built.container.setAlpha(0);
			this.scene.tweens.add({
				targets: built.container,
				alpha: 1,
				duration: FADE_MS
			});
			return;
		}
		const slot = slotOfHoverKey(id);
		const plain = slot === null ? void 0 : this.deps.cardIds?.().get(slot);
		const rect = slot === null ? this.#candidateRect : plain;
		const built = !rect ? null : plain ? this.#buildPlain(plain.cardId, plain.face, rect, area, plain.art, plain.card) : this.#build(id, rect, area, this.#candidateHp);
		if (!built) {
			this.#clear();
			return;
		}
		this.#pendingId = null;
		this.#shownId = id;
		this.#waitingKey = built.waitingFor;
		this.#visual = built.container;
		this.#size = built.size;
		this.#place(pointer, area);
		if (appSession().settings.reducedMotion) return;
		built.container.setAlpha(0);
		this.scene.tweens.add({
			targets: built.container,
			alpha: 1,
			duration: FADE_MS
		});
	}
	#place(pointer, area) {
		const at = hoverPlacement({
			x: pointer.x,
			y: pointer.y
		}, this.#size, area);
		this.#visual?.setPosition(at.x, at.y);
		this.#coverFields();
	}
	/** A DOM text field draws above the canvas, so the popover cuts its own rect out of any field it overlaps (#308, #470). */
	#coverFields() {
		const rect = this.shownRect;
		for (const field of fieldsOf(this.scene)) field.coverWith(rect);
	}
	#clear() {
		this.#timer?.remove(false);
		this.#timer = null;
		this.#pendingId = null;
		this.#shownId = null;
		this.#visual?.destroy();
		this.#visual = null;
		this.#waitingKey = null;
		if (!this.#destroyed) this.#coverFields();
		resyncLiveRegions();
	}
	/** A press began on a panel over the canvas (it never reaches Phaser's pointer-down): the popover goes down and stays down for this card. */
	suppress() {
		if (this.#pinned || this.#destroyed) return;
		this.#suppressed = this.#shownId ?? this.#pendingId ?? this.#suppressed;
		this.#clear();
	}
	/** The popover for one card: its scan (or a plain frame when the scan is missing) with the state strip under it. */
	#build(id, onTable, area, hp = null) {
		const state = appSession().store.state;
		const game = tableGame(state.game);
		if (!game || state.perspectiveId === null) return null;
		const model = inspectModel(game, id, null, state.perspectiveId, gameDeps());
		if (model.hidden && !isStandInArt(model.art)) return null;
		const instance = getInstance(game, id);
		const card0 = cardOf(game, id);
		const scheme = card0?.type === "main_scheme" || card0?.type === "side_scheme" || card0?.type === "player_side_scheme" ? schemePanel(game, id, gameDeps(), card0?.type === "main_scheme") : null;
		const lines = instance ? hoverStateLines({
			exhausted: instance.exhausted,
			damageNote: hp ? null : model.damageNote,
			damage: hp ? 0 : instance.damage,
			threatNote: scheme ? null : model.threatNote,
			threat: scheme ? 0 : instance.threat,
			counterNote: model.counterNote,
			statuses: instance.statuses,
			attachments: model.attached?.attachments.length ?? 0
		}) : [];
		if (scheme?.perRound) lines.push(perRoundHoverLine(scheme.perRound));
		const key = cardArt(this.scene).request(this.scene, model.art);
		const source = key && this.scene.textures.exists(key) ? this.scene.textures.get(key).getSourceImage() : null;
		const aspect = source && source.width > 0 && source.height > 0 ? source.width / source.height : null;
		const scale = appSession().settings.cardHoverScale;
		const drawn = this.deps.sizeRects?.().get(id) ?? onTable;
		const container = this.scene.add.container(0, 0).setDepth(HOVER_DEPTH);
		let size = hoverCardSize(drawn, aspect, scale, area);
		if (this.#minHeight > size.height) {
			const ratio = size.width / size.height;
			const height = Math.min(this.#minHeight, area.height - 16);
			if (height > size.height) size = {
				width: height * ratio,
				height
			};
		}
		let strip = null;
		let stripHeight = 0;
		const meterHeight = hp ? 58 : scheme ? 40 : 0;
		if ((scheme || hp) && lines.length === 0) {
			const room = {
				...area,
				height: Math.max(1, area.height - meterHeight - STRIP_GAP)
			};
			const fitted = hoverCardSize(drawn, aspect, scale, room);
			if (fitted.width < size.width) size = fitted;
		}
		if (lines.length > 0) {
			strip = this.scene.add.text(0, 0, lines.join("  ·  "), {
				...textStyle({
					...typeRole.body,
					size: 18,
					weight: 700
				}, surface.paper.hex),
				wordWrap: { width: Math.max(1, size.width - 20) }
			});
			stripHeight = strip.height + 14;
			const room = {
				...area,
				height: Math.max(1, area.height - stripHeight - meterHeight - STRIP_GAP)
			};
			const fitted = hoverCardSize(drawn, aspect, scale, room);
			if (fitted.width < size.width) {
				size = fitted;
				strip.setWordWrapWidth(Math.max(1, size.width - 20));
				stripHeight = strip.height + 14;
			}
		}
		const card = {
			x: 0,
			y: 0,
			width: size.width,
			height: size.height
		};
		const shadow = this.scene.add.graphics();
		shadow.fillStyle(surface.ink.hex, .35).fillRect(5, 6, size.width, size.height + (strip || meterHeight ? STRIP_GAP + stripHeight + meterHeight : 0));
		container.add(shadow);
		const image = drawArt(this.scene, key, card);
		if (image) container.add(image);
		else container.add(this.#plainFrame(card, model));
		const bandTop = size.height + STRIP_GAP;
		if (strip || meterHeight) {
			const bar = this.scene.add.graphics();
			bar.fillStyle(surface.ink.hex, 1).fillRect(0, bandTop, size.width, stripHeight + meterHeight);
			container.add(bar);
		}
		if (scheme && instance) {
			const meter = {
				x: 10,
				y: bandTop + 7,
				width: size.width - 20,
				height: METER_HEIGHT
			};
			const mg = this.scene.add.graphics();
			const meterText = this.scene.add.text(0, 0, "", textStyle(typeRole.threatCount, surface.ink.hex)).setOrigin(.5);
			const style = appSession().settings.threatMeterStyle;
			paintThreatMeter(mg, meterText, meter, scheme, instance.threat, 1, null, void 0, style);
			container.add([mg, meterText]);
		}
		if (hp) {
			const plate = new McHpPlate(this.scene, {
				rect: {
					x: 10,
					y: bandTop + 7,
					width: size.width - 20,
					height: HP_PLATE_HEIGHT
				},
				current: hp.current,
				max: hp.max,
				after: hp.low,
				afterHigh: hp.high
			});
			container.add(plate.container);
		}
		if (strip) {
			strip.setPosition(10, bandTop + meterHeight + 7);
			container.add(strip);
		}
		const extra = strip || meterHeight ? STRIP_GAP + stripHeight + meterHeight : 0;
		return {
			container,
			size: {
				width: size.width,
				height: size.height + extra
			},
			waitingFor: image ? cardArt(this.scene).fullOnTheWay(image.texture.key) : model.art?.key ?? null
		};
	}
	/** The popover for a pile of facedown dealt encounter cards: the encounter card back, and under it what it is and why it is there. */
	#buildFacedown(pile, area) {
		const key = cardArt(this.scene).request(this.scene, CARD_BACKS.encounter);
		const source = key && this.scene.textures.exists(key) ? this.scene.textures.get(key).getSourceImage() : null;
		const aspect = source && source.width > 0 && source.height > 0 ? source.width / source.height : null;
		const scale = appSession().settings.cardHoverScale;
		const container = this.scene.add.container(0, 0).setDepth(HOVER_DEPTH);
		let size = hoverCardSize(BACK_SHAPE, aspect, scale, area);
		const caption = this.scene.add.text(0, 0, pile.caption, {
			...textStyle({
				...typeRole.body,
				size: 18,
				weight: 700
			}, surface.paper.hex),
			wordWrap: { width: Math.max(1, size.width - 20) }
		});
		const room = {
			...area,
			height: Math.max(1, area.height - caption.height - 14 - STRIP_GAP)
		};
		const fitted = hoverCardSize(BACK_SHAPE, aspect, scale, room);
		if (fitted.width < size.width) {
			size = fitted;
			caption.setWordWrapWidth(Math.max(1, size.width - 20));
		}
		const stripHeight = caption.height + 14;
		const card = {
			x: 0,
			y: 0,
			width: size.width,
			height: size.height
		};
		const shadow = this.scene.add.graphics();
		shadow.fillStyle(surface.ink.hex, .35).fillRect(5, 6, size.width, size.height + STRIP_GAP + stripHeight);
		container.add(shadow);
		const image = drawArt(this.scene, key, card);
		if (image) container.add(image);
		else {
			const plain = this.scene.add.graphics();
			plain.fillStyle(surface.paper.hex, 1).fillRect(0, 0, size.width, size.height);
			plain.lineStyle(4, surface.ink.hex, 1).strokeRect(2, 2, size.width - 4, size.height - 4);
			container.add(plain);
		}
		const bandTop = size.height + STRIP_GAP;
		const bar = this.scene.add.graphics();
		bar.fillStyle(surface.ink.hex, 1).fillRect(0, bandTop, size.width, stripHeight);
		caption.setPosition(10, bandTop + 7);
		container.add([bar, caption]);
		return {
			container,
			size: {
				width: size.width,
				height: size.height + STRIP_GAP + stripHeight
			},
			waitingFor: image ? cardArt(this.scene).fullOnTheWay(image.texture.key) : key
		};
	}
	/** The popover for a plain card on a deck screen: its scan (or the plain frame) and nothing else, there being no state. */
	#buildPlain(cardId, face, onScreen, area, art, record) {
		const card = record ?? hoverCardOf(cardId);
		if (!card) return null;
		const faceModel = cardInspectModel(card, face ?? defaultFaceFor(card));
		const model = art ? {
			...faceModel,
			art
		} : faceModel;
		const key = cardArt(this.scene).request(this.scene, model.art);
		const source = key && this.scene.textures.exists(key) ? this.scene.textures.get(key).getSourceImage() : null;
		const aspect = source && source.width > 0 && source.height > 0 ? source.width / source.height : null;
		const size = hoverCardSize(onScreen, aspect, appSession().settings.cardHoverScale, area);
		const container = this.scene.add.container(0, 0).setDepth(HOVER_DEPTH);
		const rect = {
			x: 0,
			y: 0,
			width: size.width,
			height: size.height
		};
		const shadow = this.scene.add.graphics();
		shadow.fillStyle(surface.ink.hex, .35).fillRect(5, 6, size.width, size.height);
		container.add(shadow);
		const image = drawArt(this.scene, key, rect);
		container.add(image ?? this.scene.add.container(0, 0, drawGeneratedFace(this.scene, rect, faceModelOf(card, face ?? defaultFaceFor(card)))));
		return {
			container,
			size,
			waitingFor: image ? cardArt(this.scene).fullOnTheWay(image.texture.key) : model.art?.key ?? null
		};
	}
	/** What stands in for a scan that has not arrived or does not exist: name, type line and rules text on paper. */
	#plainFrame(card, model) {
		const frame = this.scene.add.container(0, 0);
		const g = this.scene.add.graphics();
		g.fillStyle(surface.paper.hex, 1).fillRect(0, 0, card.width, card.height);
		g.lineStyle(4, surface.ink.hex, 1).strokeRect(2, 2, card.width - 4, card.height - 4);
		frame.add(g);
		const pad = 14;
		const wrap = { width: Math.max(1, card.width - 28) };
		const name = this.scene.add.text(pad, pad, model.name, {
			...textStyle({
				...typeRole.body,
				size: 20,
				weight: 800
			}, surface.ink.hex),
			wordWrap: wrap
		});
		const type = this.scene.add.text(pad, name.y + name.height + 4, model.typeLine, {
			...textStyle({
				...typeRole.body,
				size: 13,
				weight: 700
			}, surface.ink.hex, .75),
			wordWrap: wrap
		});
		const rules = this.scene.add.text(pad, type.y + type.height + 10, model.rulesText.slice(0, 700), {
			...textStyle({
				...typeRole.body,
				size: 14,
				weight: 400
			}, surface.ink.hex),
			wordWrap: wrap
		});
		rules.setCrop(0, 0, card.width, Math.max(0, card.height - rules.y - pad));
		frame.add([
			name,
			type,
			rules
		]);
		return frame;
	}
};
/**
* A card named by id: the game on the table's own pool while a game is on, else what is installed now (the Mod Store's
* gallery, the hero select), with the other as the fallback.
*/
function hoverCardOf(cardId) {
	return tableGame(appSession().store.state.game) !== null ? gameCardsById().get(cardId) ?? currentCardsById().get(cardId) : currentCardsById().get(cardId) ?? gameCardsById().get(cardId);
}
var EMPTY_RECTS = /* @__PURE__ */ new Map();
var HOVER_CARDS_KEY = "mc-hover-cards";
var HOVER_HITS_KEY = "mc-hover-hits";
var HOVER_CARD_IDS_KEY = "mc-hover-card-ids";
/**
* A plain card (by card id) a deck screen drew at `rect`, for a screen with no game: the plain-card twin of
* `noteHoverCard`, emptied by the same `resetHoverCards`. Cards inside a scrolling list are not noted at draw time
* (the list scrolls without a draw); the scene returns them from `HoverPreviewDeps.cardIds` instead.
*/
function noteHoverCardId(scene, cardId, rect, through = false, face) {
	(scene.data?.get(HOVER_CARD_IDS_KEY))?.set(hoverSlotOf(cardId, `${Math.round(rect.x)},${Math.round(rect.y)}`), {
		...rect,
		cardId,
		...through ? { through: true } : {},
		...face ? { face } : {}
	});
}
/** The plain cards noted since the last `resetHoverCards`. */
function hoverCardIdsOf(scene) {
	return scene.data.get(HOVER_CARD_IDS_KEY) ?? /* @__PURE__ */ new Map();
}
/**
* The card rects a scene's popover reads, kept on the scene itself so a drawing helper several calls deep (the
* villain phase's rail and recap) can note each card it draws without threading a map through every signature. The
* scene clears it before each draw (`resetHoverCards`); a scene with no popover has none, and noting is a no-op.
*/
function noteHoverCard(scene, id, rect, hp) {
	(scene.data?.get(HOVER_CARDS_KEY))?.set(id, rect);
	(scene.data?.get(HOVER_HITS_KEY))?.push(hp ? {
		id,
		rect,
		hp
	} : {
		id,
		rect
	});
}
/** How many card pictures have been noted since the last `resetHoverCards`: pass it to `scrollHoverCards` later. */
function hoverCardMark(scene) {
	return (scene.data?.get(HOVER_HITS_KEY))?.length ?? 0;
}
/**
* The cards noted since `mark` were drawn into a scrolling region's `content` (`McScrollRegion`), which scrolls
* without a redraw: their rects follow the content's offset and are clipped to `viewport`.
*/
function scrollHoverCards(scene, mark, content, viewport) {
	const hits = scene.data?.get(HOVER_HITS_KEY);
	if (!hits) return;
	for (let i = mark; i < hits.length; i++) hits[i].scroll = {
		content,
		viewport
	};
}
/** Every card picture noted since the last `resetHoverCards`, where it is on screen now (`HoverPreviewDeps.hits`). */
function hoverCardHitsOf(scene) {
	const hits = scene.data?.get(HOVER_HITS_KEY) ?? [];
	const out = [];
	for (const { id, rect, scroll, hp } of hits) {
		if (!scroll) {
			out.push(hp ? {
				id,
				rect,
				hp
			} : {
				id,
				rect
			});
			continue;
		}
		if (!scroll.content.active) continue;
		const moved = {
			...rect,
			x: rect.x + scroll.content.x,
			y: rect.y + scroll.content.y
		};
		const shown = clipHoverRect(moved, scroll.viewport);
		if (shown) out.push(hp ? {
			id,
			rect: shown,
			hp
		} : {
			id,
			rect: shown
		});
	}
	return out;
}
/** The scene's hover card map, created empty on first use and emptied on every later call: call it before a draw. */
function resetHoverCards(scene) {
	scene.data.set(HOVER_HITS_KEY, []);
	const ids = scene.data.get(HOVER_CARD_IDS_KEY);
	if (ids) ids.clear();
	else scene.data.set(HOVER_CARD_IDS_KEY, /* @__PURE__ */ new Map());
	const existing = scene.data.get(HOVER_CARDS_KEY);
	if (existing) {
		existing.clear();
		return existing;
	}
	const created = /* @__PURE__ */ new Map();
	scene.data.set(HOVER_CARDS_KEY, created);
	return created;
}
/** The scene's hover card map as its last draw left it (empty before any draw). */
function hoverCardsOf(scene) {
	return scene.data.get(HOVER_CARDS_KEY) ?? /* @__PURE__ */ new Map();
}
export { hoverCardsOf as a, noteHoverCardId as c, scrollHoverCards as d, faceModelOf as f, hoverCardMark as i, resetHoverCards as l, hoverCardHitsOf as n, isMousePointer as o, statLineOf as p, hoverCardIdsOf as r, noteHoverCard as s, HoverPreview as t, screenHoverArea as u };
