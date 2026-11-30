import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { t as activeSeat } from "./seat-play-DwCKnuP7.js";
import { a as gameScenarios, n as gameDeps } from "./game-deps-B_0NJ16s.js";
import { o as artFor } from "./art-source-BkYxbMUr.js";
import { n as drawArt, t as cardArt } from "./card-art-Bs8oR0pl.js";
import { r as ensurePictureLoaded, t as coverFit } from "./pictures-WLbUCBA8.js";
import { a as villainArtFor, r as outcomeArtFor, t as ART_CATALOG } from "./scenario-art-C13ueZXn.js";
import { S as typeRole, _ as signal, a as accent, b as surface, d as hit, f as ink, s as dotGrid } from "./tokens-73oS1jOt.js";
import { l as textStyle, n as cssOf, t as caseOf } from "./theme-Cwdm7LOU.js";
import { t as cardsRandomizer } from "./civil-war-random-kzGK2hqE.js";
import { O as bindHoldTarget, _ as label, n as McButton, p as fitText, v as paintDotGrid } from "./widgets-BW_6LTr4.js";
import { x as faceOf } from "./board-model-BGIy28j4.js";
import { c as newsParts, d as competitiveGameOverOf, l as rematchActionsOf, s as gameOverModel, u as rematchConfigOf } from "./replay-host-Blb0ZhWZ.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { r as rollSeed } from "./seed-DO1nJUFA.js";
import { n as campaignService, t as appSession } from "./session-DZB5jeGQ.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { c as Unlocks, f as newsBetween, x as withWin } from "./unlocks-CShbzcl5.js";
import { b as extrasNewsBetween, c as extras, d as refreshUnlocks, p as unlocks, w as withEndedGame, x as identityOfSeat, y as Extras } from "./progression-CQTdvYyC.js";
import { c as isLessonSave, s as isCustomSave } from "./game-storage-DtGzLCd2.js";
import { n as seatResultOf } from "./team-outcome-ZLUncJd6.js";
import { a as setGuideRunLevelOverride } from "./guide-store-BNm0s3vv.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { i as openReplay, o as replayErrorKey } from "./replay-files-DVXnqWkd.js";
import { n as introReplay } from "./replay-entry-yGhpnQCE.js";
import { t as floatingThemeSlot } from "./theme-button-9u-X_bff.js";
import { a as hoverCardsOf, l as resetHoverCards, s as noteHoverCard, t as HoverPreview, u as screenHoverArea } from "./card-hover-preview-CFsrLbyE.js";
// src/view/game-over-actions-layout.ts
/**
* Where Game Over's buttons go: the rematch actions (one to three of them: "Play again", "New random scenario",
* "Same seed, same hands") and "Back to title". Both stacks hang from the bottom of the screen, so a button is never
* off it, and say how far the content above them reaches into them (`overflow`) so the scene can give that room back
* (the phone shrinks its art window by that much; the wide screen shortens its buttons to the touch floor first).
*/
var WIDE_GAP = 10;
var WIDE_TIGHT_GAP = 6;
/** Desktop and tablet landscape: a column down the right side, the table panel above it. */
function wideActionsLayout(input) {
	const { sideX, sideWidth, tableBottom, bodyBottom, actions } = input;
	const room = bodyBottom - (tableBottom + 14);
	const tight = hit.primary * actions + hit.target + WIDE_GAP * actions > room;
	const height = tight ? hit.target : hit.primary;
	const gap = tight ? WIDE_TIGHT_GAP : WIDE_GAP;
	const top = bodyBottom - ((height + gap) * actions + hit.target);
	const rects = [];
	let y = top;
	for (let i = 0; i < actions; i++) {
		rects.push({
			x: sideX,
			y,
			width: sideWidth,
			height
		});
		y += height + gap;
	}
	return {
		actions: rects,
		back: {
			x: sideX,
			y,
			width: sideWidth,
			height: hit.target
		},
		status: {
			x: sideX,
			y: tableBottom + 4
		},
		overflow: Math.max(0, tableBottom + 14 - top)
	};
}
var TALL_GAP = 7;
var TALL_BOTTOM = 20;
/** Phone and portrait tablet: the primary action full width, every other one (and Back to title) two to a row beneath it. */
function tallActionsLayout(input) {
	const { pad, column, height, top, actions } = input;
	const quiet = Math.max(0, actions - 1) + 1;
	const rows = Math.ceil(quiet / 2);
	const hasPrimary = actions > 0;
	const stackHeight = (hasPrimary ? hit.primary + 8 : 0) + rows * hit.target + (rows - 1) * TALL_GAP;
	const startY = height - TALL_BOTTOM - stackHeight;
	const half = (column - TALL_GAP) / 2;
	const cell = (index) => ({
		x: pad + index % 2 * (half + TALL_GAP),
		y: startY + (hasPrimary ? hit.primary + 8 : 0) + Math.floor(index / 2) * (hit.target + TALL_GAP),
		width: half,
		height: hit.target
	});
	const rects = [];
	if (actions > 0) rects.push({
		x: pad,
		y: startY,
		width: column,
		height: hit.primary
	});
	for (let i = 0; i < actions - 1; i++) rects.push(cell(i));
	return {
		actions: rects,
		back: cell(Math.max(0, actions - 1)),
		status: {
			x: pad,
			y: startY - 18
		},
		overflow: Math.max(0, top - startY)
	};
}
/** The beats panel ("How it went" / "Where it went wrong"): the heading block, one row per beat, the provenance footer. */
var BEATS_HEAD = 60;
var BEATS_FOOT = 40;
var BEATS_MIN_ROW = 26;
var BEATS_ROW_GAP = 12;
var BEATS_MIN = 100;
/**
* The panel is as tall as what it holds, never taller than `available`: with one line it is a short strip and the
* leader's picture shows below it, rather than a black box that is mostly empty. `rowHeights` are the wrapped text
* heights of the beats that will be drawn, in order; an empty list is the one-line "nothing stood out" strip.
*/
function beatsPanelHeight(rowHeights, available) {
	const rows = rowHeights.length === 0 ? 38 : rowHeights.reduce((sum, h) => sum + Math.max(BEATS_MIN_ROW, h) + BEATS_ROW_GAP, 0);
	return Math.min(Math.max(0, available), Math.max(BEATS_MIN, BEATS_HEAD + rows + BEATS_FOOT));
}
// src/view/competitive-game-over-layout.ts
var GAP = 14;
var PAD = 12;
var CARD_GAP = 8;
var LABEL_HEIGHT = 58;
var PANEL_HEAD = 72;
var PANEL_LINE = 24;
var slots = (inner, count) => {
	const n = Math.max(1, count);
	const width = (inner.width - CARD_GAP * (n - 1)) / n;
	return Array.from({ length: n }, (_, i) => ({
		x: inner.x + i * (width + CARD_GAP),
		y: inner.y,
		width,
		height: inner.height
	}));
};
function column(frame, count) {
	const cardsHeight = Math.round(Math.min(210, Math.max(64, frame.height * .38)));
	const bannerHeight = Math.max(78, frame.height - cardsHeight - 24);
	return {
		frame,
		banner: {
			x: frame.x,
			y: frame.y,
			width: frame.width,
			height: bannerHeight
		},
		label: {
			x: frame.x,
			y: frame.y + bannerHeight - LABEL_HEIGHT,
			width: frame.width,
			height: LABEL_HEIGHT
		},
		cards: slots({
			x: frame.x + PAD,
			y: frame.y + bannerHeight + PAD,
			width: frame.width - 24,
			height: frame.y + frame.height - PAD - (frame.y + bannerHeight + PAD)
		}, count)
	};
}
/** Desktop and tablet landscape: two columns over a panel, filling `main`. */
function competitiveWideLayout(input) {
	const { main, winner, cardCounts, panelLines } = input;
	const panelHeight = Math.min(Math.round(main.height * .4), Math.max(90, PANEL_HEAD + Math.max(1, panelLines) * PANEL_LINE));
	const height = Math.max(120, main.height - panelHeight - GAP);
	const room = main.width - GAP;
	const share = winner === null ? .5 : .56;
	const first = Math.round(room * (winner === 1 ? 1 - share : winner === 0 ? share : .5));
	const frames = [{
		x: main.x,
		y: main.y,
		width: first,
		height
	}, {
		x: main.x + first + GAP,
		y: main.y,
		width: room - first,
		height
	}];
	return {
		columns: [column(frames[0], cardCounts[0]), column(frames[1], cardCounts[1])],
		panel: {
			x: main.x,
			y: main.y + height + GAP,
			width: main.width,
			height: panelHeight
		}
	};
}
var TALL_CARDS = 44;
var TALL_LABEL = 34;
var TALL_MAX = 440;
/** Phone and portrait tablet: two equal columns side by side, each a short picture, its words, and a row of scans. */
function competitiveTallLayout(input) {
	const { x, y, width, cardCounts } = input;
	const half = Math.floor((width - GAP / 2) / 2);
	const total = Math.round(Math.min(TALL_MAX, Math.max(156, input.room ?? 0)));
	const cardsHeight = Math.max(TALL_CARDS, Math.round(total * .34));
	const bannerHeight = total - TALL_LABEL - 6 - cardsHeight;
	const make = (left, count) => {
		return {
			frame: {
				x: left,
				y,
				width: half,
				height: total
			},
			banner: {
				x: left,
				y,
				width: half,
				height: bannerHeight
			},
			label: {
				x: left,
				y: y + bannerHeight,
				width: half,
				height: TALL_LABEL
			},
			cards: slots({
				x: left,
				y: y + bannerHeight + TALL_LABEL + 6,
				width: half,
				height: cardsHeight
			}, count)
		};
	};
	return {
		columns: [make(x, cardCounts[0]), make(x + width - half, cardCounts[1])],
		bottom: y + total
	};
}
// src/scenes/game-over-competitive.ts
/** The leader's own picture (`art/scenarios/<leader>/villain.*`), the same one each time this screen is drawn. */
var leaderPictureOf = (team) => team.leaderScenarioId ? villainArtFor(ART_CATALOG, team.leaderScenarioId, () => 0) : null;
/** One team: the leader's picture, its words, and the scans. `winnerShown` dims the team that did not win. */
function drawTeamColumn(kit, team, layout, options) {
	const { scene } = kit;
	const { frame, banner, label: strip, cards } = layout;
	scene.add.graphics().fillStyle(surface.ink.hex, 1).fillRect(frame.x, frame.y, frame.width, frame.height);
	const picture = leaderPictureOf(team);
	if (picture) kit.picture(picture, banner);
	if (options.winnerShown && !team.winner) scene.add.graphics().fillStyle(surface.void.hex, .5).fillRect(banner.x, banner.y, banner.width, banner.height);
	scene.add.graphics().fillStyle(surface.ink.hex, .86).fillRect(strip.x, strip.y, strip.width, strip.height);
	const pad = 12;
	const title = kit.display(strip.x + pad, strip.y + 6, `${team.sideLabel} · ${team.resultLabel}`, options.displaySize, team.winner ? signal.caution.hex : surface.paper.hex);
	fitText(title, strip.width - 24, options.displaySize);
	const sub = [...team.tags, strip.width >= 260 ? team.leader?.name : void 0].filter((part) => !!part).join("  ·  ");
	const subText = label(scene, strip.x + pad, title.y + title.height + 2, sub, typeRole.label, surface.paper.hex, .9);
	fitText(subText, strip.width - 24, typeRole.label.size);
	const ids = [team.leader?.instanceId, ...team.heroes.map((hero) => hero.instanceId)];
	cards.forEach((slot, index) => {
		const id = ids[index];
		if (id) kit.scan(id, slot, true);
	});
	scene.add.graphics().lineStyle(team.winner ? 6 : 3, surface.paper.hex, 1).strokeRect(frame.x, frame.y, frame.width, frame.height);
}
/** The tie-break (or "how it ended") panel: the heading, then each line with its numbers to the right. */
function drawResultPanel(kit, model, rect) {
	const { scene } = kit;
	const g = scene.add.graphics();
	g.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
	g.lineStyle(4, surface.paper.hex, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);
	const heading = kit.display(rect.x + 20, rect.y + 16, model.panel.heading, 22, surface.paper.hex);
	g.fillStyle(surface.paper.hex, .3).fillRect(heading.x + heading.width + 10, heading.y + heading.height / 2 - 1, rect.x + rect.width - 20 - (heading.x + heading.width + 10), 3);
	let y = heading.y + heading.height + 12;
	for (const line of model.panel.lines) {
		if (y > rect.y + rect.height - 30) break;
		const detail = line.detail ? scene.add.text(rect.x + rect.width - 20, y, line.detail, textStyle(typeRole.emphasis, surface.paper.hex, .85)).setOrigin(1, 0) : null;
		const text = scene.add.text(rect.x + 20, y, line.text, textStyle(line.decided ? typeRole.emphasis : typeRole.body, line.decided ? signal.caution.hex : surface.paper.hex, 1));
		fitText(text, rect.width - 40 - (detail ? detail.width + 16 : 0), typeRole.body.size);
		y += Math.max(text.height, detail?.height ?? 0) + 8;
	}
}
// src/scenes/game-over.ts
/**
* Game over, as the design canvases draw it.
*
* Two shapes, chosen by the space available rather than by device:
*  - **Wide** (Screens - Desktop #12): the whole screen in the outcome's color
*    — Hero Red for a loss, green for a win ("win swaps the ink to green") —
*    a large headline beside a "final blow" box, three stat cards, the rounds
*    where it turned, the table's seats, and the rematch actions.
*  - **Tall** (Screens - Phone P11 / P17): ink ground, the villain's card up
*    top, headline, one summary sentence, three number boxes, actions at the thumb.
*
* Every word comes from `view/game-over-model.ts`, which derives it from the
* game's record; this scene only lays it out. The record is complete even for a
* game resumed after a refresh, because the host rebuilds it from the saved log.
*
* Actions the canvases show that don't exist yet (a replay viewer, a full log
* reader, a deck tuner, exporting) are drawn unavailable with their reason
* rather than omitted — the design system's "dashed = not yet real" — so the
* screen matches the design without pretending those work.
*/
/**
* The result as the table's records read it: a competitive game's per-team result (`result: "teams"`, MC56 p. 17) counts
* as played but unresolved, like a concession, until the competitive game-over screen words it (plan M9).
*/
var tableResult = (outcome) => outcome.result === "teams" ? "conceded" : outcome.result;
/** Dots on the outcome ground, darker than the paper grid so they read on red and green. */
var GROUND_DOTS = {
	spacing: 9,
	radius: 1,
	alpha: .22
};
/** How much of the ground color sits over the wide layout's backdrop picture: enough that the result still reads as red or green and paper text holds its contrast. */
var BACKDROP_WASH = .74;
/** The least the phone's art window shrinks to when the content below it needs the room for its buttons. */
var BAND_FLOOR = 96;
var GameOverScene = class extends __webpack_exports__default.Scene {
	#buttons = [];
	#busy = false;
	#bandShrink = 0;
	#status = null;
	/**
	* Keyboard and pad. The route is the buttons in the order `#button` lays them
	* out, which is the action list's own order (`#actions`) then Back to title —
	* the list is the stated order, so nothing here depends on draw-call order.
	*/
	#route = null;
	#stops = /* @__PURE__ */ new Map();
	#order = [];
	/**
	* The end-of-game scene for this result (`art/scenario-art.ts`), picked once
	* per visit: `#draw` re-runs on every resize and art arrival, and a fresh
	* pick each time would flicker between variants. Null when `art/` has none.
	*/
	#outcomeArt = null;
	/** The picture key whose load is in flight, so a redraw while waiting doesn't queue it twice. */
	#loadingArt = /* @__PURE__ */ new Set();
	/** The desktop hover popover over every card scan this screen shows (a leader, a hero, the card that ended the game). */
	#hover = null;
	/** What this win earned toward progression (`progression/unlocks.ts`), shown as a ribbon. Null on a loss. */
	#news = null;
	/** How many things this game opened in Extras (`progression/extras.ts`), win or lose. */
	#extrasNews = 0;
	constructor() {
		super(SCENES.gameOver);
	}
	create() {
		this.#busy = false;
		const onResize = () => this.#draw();
		this.scale.on("resize", onResize, this);
		const artOff = cardArt(this).onArrived(() => this.#draw());
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.scale.off("resize", onResize, this);
			artOff();
			for (const button of this.#buttons) button.destroy();
			this.#buttons = [];
		});
		this.#route = new FocusRoute(this, { blocked: () => this.scene.isActive(SCENES.inspect) });
		this.#hover = new HoverPreview(this, {
			cards: () => hoverCardsOf(this),
			area: (pointer) => screenHoverArea(this, pointer, { blocked: () => this.scene.isActive(SCENES.inspect) || this.scene.isActive(SCENES.competitiveOver) })
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#hover?.destroy();
			this.#hover = null;
		});
		const { game, config } = appSession().store.state;
		const seated = config ? config.players.map(identityOfSeat).filter((id) => id !== null) : [];
		const competitive = game?.outcome?.result === "teams" ? competitiveGameOverOf(game, config, config?.localSeats) : null;
		const heardResult = game?.outcome ? seatResultOf(game.outcome, game.teams, config?.localSeats) : null;
		this.#outcomeArt = game?.outcome && config ? outcomeArtFor(ART_CATALOG, competitive?.facedScenarioId ?? config.scenarioId, competitive ? heardResult === "win" ? "win" : heardResult === "loss" ? "loss" : "conceded" : tableResult(game.outcome), Math.random, config.villainSetId, seated) : null;
		this.#news = null;
		this.#extrasNews = 0;
		const seatGame = activeSeat() !== null;
		if (game?.outcome && config && !seatGame) {
			const before = extras();
			const heroIds = seated;
			const { guidedRun, guidedRunKind } = appSession();
			const lesson = guidedRun && guidedRunKind !== void 0 && isLessonSave({ guided: guidedRunKind }) || isCustomSave({ config }) || appSession().store.state.adjusted;
			const after = new Extras(lesson ? before.progress : withEndedGame(before.progress, {
				scenarioId: config.scenarioId,
				result: tableResult(game.outcome),
				heroIds,
				gameId: appSession().store.state.gameId ?? null,
				deckCardIds: [...new Set(Object.values(game.instances).map((instance) => instance.cardId))]
			}), { everything: before.everything });
			this.#extrasNews = extrasNewsBetween(before, after);
			this.scene.get(SCENES.musicButton)?.extrasOpened(after);
			if (game.outcome.result !== "win") refreshUnlocks().catch(() => false);
		}
		if (!seatGame && game?.outcome?.result === "win" && config && !isCustomSave({ config }) && !appSession().store.state.adjusted) {
			const before = unlocks();
			const after = new Unlocks({
				progress: withWin(before.progress, config.scenarioId, config.modes?.skirmish ? "standard" : config.difficulty),
				prefs: before.prefs,
				devUnlockAll: before.devUnlockAll
			});
			const news = newsBetween(before, after);
			this.#news = news.points > 0 || news.unlocked.length > 0 ? news : null;
			refreshUnlocks().catch(() => false);
		} else if (!seatGame && game?.outcome?.result === "win") refreshUnlocks().catch(() => false);
		if (game?.outcome && config) {
			const packCode = gameScenarios().find((s) => s.id === config.scenarioId)?.packCode;
			const heard = seatResultOf(game.outcome, game.teams, config.localSeats);
			appSession().music?.playOutcome(config.scenarioId, heard === "tie" ? "conceded" : heard, packCode);
		}
		this.#draw();
		fadeScreenIn(this);
	}
	#draw(bandShrink = 0) {
		this.#bandShrink = bandShrink;
		for (const button of this.#buttons) button.destroy();
		this.#buttons = [];
		destroyChildren(this);
		this.#status = null;
		this.#stops = /* @__PURE__ */ new Map();
		this.#order = [];
		resetHoverCards(this);
		const { store } = appSession();
		const { game, record, config } = store.state;
		const { width, height } = this.scale.gameSize;
		let ringColor;
		const ribbon = this.#news || this.#extrasNews > 0 ? this.#newsRibbon(this.#news, width) : null;
		if (!game) {
			this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
			this.#button("primary", "Back to title", {
				x: (width - 280) / 2,
				y: height / 2 - 26,
				width: 280,
				height: hit.primary
			}, () => goToScreen(this, SCENES.title));
		} else {
			const model = gameOverModel(game, record, config, gameDeps());
			const formFactor = formFactorFor(width, height);
			const tall = formFactor === "phone" || formFactor === "tabletPortrait";
			if (tall) {
				const overflow = this.#drawTall(model, config, width, height, ribbon ? ribbon.rect.y + ribbon.rect.height + 8 : 10);
				if (overflow > 0 && bandShrink === 0) {
					this.#draw(overflow);
					return;
				}
			} else this.#drawWide(model, config, width, height, ribbon ? ribbon.rect.y + ribbon.rect.height + 8 : 0);
			if (!tall && model.tone === "loss") ringColor = surface.ink.hex;
		}
		if (ribbon) this.#drawNews(ribbon);
		this.#route?.set(this.#order, this.#stops, ringColor);
		this.#hover?.onDraw();
	}
	/**
	* A paper ribbon across the top: the points this win earned, anything it opened, and what's new in Extras. The words
	* wrap inside the ribbon (it grows taller) instead of ending in "…"; the ribbon's rect is returned so a layout can
	* keep what it draws clear of it, and `#drawNews` paints it last.
	*/
	#newsRibbon(news, width) {
		const parts = newsParts(news, this.#extrasNews);
		const toggle = floatingThemeSlot({ width });
		const beside = width >= 600;
		const left = beside ? toggle.x + toggle.width + 10 : 16;
		const top = beside ? 10 : toggle.y + toggle.height + 4;
		const room = width - left - 16;
		const text = label(this, 0, 0, parts.join("  ·  "), typeRole.label, surface.ink.hex, 1).setOrigin(.5, .5).setAlign("center").setWordWrapWidth(room - 24);
		const ribbonWidth = Math.min(room, text.width + 40);
		const ribbonHeight = Math.max(34, Math.ceil(text.height) + 18);
		return {
			text,
			rect: {
				x: beside ? left : (width - ribbonWidth) / 2,
				y: top,
				width: ribbonWidth,
				height: ribbonHeight
			}
		};
	}
	#drawNews(ribbon) {
		const { text, rect } = ribbon;
		const ground = this.add.graphics();
		ground.fillStyle(surface.paper.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
		ground.lineStyle(3, surface.ink.hex, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);
		text.setPosition(rect.x + rect.width / 2, rect.y + rect.height / 2);
		this.children.bringToTop(ground);
		this.children.bringToTop(text);
	}
	/** Screens - Desktop #12. */
	#drawWide(model, config, width, height, ribbonClear = 0) {
		const ground = model.tone === "win" ? signal.heal.hex : model.tone === "tie" ? surface.ink.hex : accent.heroRed.hex;
		this.cameras.main.setBackgroundColor(cssOf(ground));
		if (this.#outcomeArt && this.#drawOutcomeArt(this.#outcomeArt, {
			x: 0,
			y: 0,
			width,
			height
		})) this.add.rectangle(0, 0, width, height, ground, BACKDROP_WASH).setOrigin(0, 0);
		paintDotGrid(this, {
			x: 0,
			y: 0,
			width,
			height
		}, "paper", GROUND_DOTS);
		const pad = Math.round(Math.min(48, width * .034));
		const top = Math.max(pad, ribbonClear);
		const gap = Math.round(Math.min(20, width * .014));
		const blowWidth = Math.round(Math.min(280, width * .2));
		const sideWidth = Math.round(Math.min(330, width * .24));
		label(this, pad, top, model.meta, typeRole.label, surface.paper.hex, .85).setFontSize(12);
		const competitive = model.competitive ?? null;
		const headlineWidth = width - pad * 2 - (competitive ? 0 : blowWidth + gap);
		const headlineSize = Math.round(Math.max(44, Math.min(104, width * (competitive ? .06 : .072))));
		const headline = this.#display(pad, top + 22, model.headline, headlineSize, surface.paper.hex, headlineWidth);
		let headerBottom = headline.y + headline.height;
		if (competitive) {
			const line = this.add.text(pad, headerBottom + 6, model.summary, textStyle(typeRole.emphasis, surface.paper.hex, .92)).setWordWrapWidth(headlineWidth);
			headerBottom = line.y + line.height;
		}
		if (model.finalBlow) {
			const box = {
				x: width - pad - blowWidth,
				y: top,
				width: blowWidth,
				height: 0
			};
			const frame = this.add.graphics();
			const caption = label(this, box.x + 16, box.y + 16, "Final blow", typeRole.label, surface.paper.hex, ink.meta);
			const scan = model.finalBlow.cardInstanceId ? this.#causeCard(model.finalBlow.cardInstanceId, {
				x: box.x + 16,
				y: caption.y + caption.height + 8,
				width: blowWidth - 32,
				height: Math.round(Math.min(120, height * .14))
			}) : null;
			const title = this.#display(box.x + 16, (scan ? scan.y + scan.height + 4 : caption.y + caption.height) + 6, model.finalBlow.title, 22, surface.paper.hex, blowWidth - 32);
			const body = this.add.text(box.x + 16, title.y + title.height + 8, model.finalBlow.body, textStyle(typeRole.body, surface.paper.hex, .85)).setWordWrapWidth(blowWidth - 32);
			const boxHeight = body.y + body.height + 16 - box.y;
			frame.fillStyle(surface.ink.hex, 1).fillRect(box.x, box.y, box.width, boxHeight);
			frame.lineStyle(4, surface.paper.hex, 1).strokeRect(box.x, box.y, box.width, boxHeight);
			headerBottom = Math.max(headerBottom, box.y + boxHeight);
		}
		const bodyTop = headerBottom + 26;
		const bodyBottom = height - pad;
		const mainWidth = width - pad * 2 - sideWidth - gap;
		if (competitive) {
			const layout = competitiveWideLayout({
				main: {
					x: pad,
					y: bodyTop,
					width: mainWidth,
					height: bodyBottom - bodyTop
				},
				winner: competitive.teams[0]?.winner ? 0 : competitive.teams[1]?.winner ? 1 : null,
				cardCounts: [competitive.teams[0].heroes.length + 1, competitive.teams[1].heroes.length + 1],
				panelLines: competitive.panel.lines.length
			});
			const winnerShown = competitive.teams.some((team) => team.winner);
			competitive.teams.forEach((team, index) => drawTeamColumn(this.#kit(), team, layout.columns[index], {
				winnerShown,
				displaySize: Math.round(Math.max(18, Math.min(28, width * .02)))
			}));
			drawResultPanel(this.#kit(), competitive, layout.panel);
		}
		const cardGap = 14;
		const cardWidth = (mainWidth - 28) / 3;
		const cardHeight = 96;
		(competitive ? [] : model.stats).forEach((stat, index) => {
			const x = pad + index * (cardWidth + cardGap);
			const g = this.add.graphics();
			g.fillStyle(surface.paper.hex, 1).fillRect(x, bodyTop, cardWidth, cardHeight);
			g.lineStyle(4, surface.ink.hex, 1).strokeRect(x, bodyTop, cardWidth, cardHeight);
			fitText(label(this, x + 16, bodyTop + 14, stat.label, typeRole.label, surface.ink.hex, ink.meta), cardWidth - 32, typeRole.label.size);
			const value = this.#display(x + 16, bodyTop + 32, stat.value, 30, surface.ink.hex);
			fitText(value, cardWidth - 32, 30);
			fitText(this.add.text(x + 16, bodyTop + 68, stat.note, textStyle(typeRole.body, surface.ink.hex, .75)), cardWidth - 32, typeRole.body.size);
		});
		if (!competitive) {
			const beatsTop = bodyTop + cardHeight + 16;
			const beatsHeight = beatsPanelHeight(this.#beatRowHeights(model, mainWidth), Math.max(120, bodyBottom - beatsTop));
			this.#beatsPanel({
				x: pad,
				y: beatsTop,
				width: mainWidth,
				height: beatsHeight
			}, model);
		}
		const sideX = width - pad - sideWidth;
		const tablePanel = this.add.graphics();
		const tableTitle = this.#display(sideX + 16, bodyTop + 14, "The table", 20, surface.paper.hex);
		let rowY = tableTitle.y + tableTitle.height + 10;
		for (const seat of model.seats) {
			const alpha = seat.defeated || seat.satOut ? .55 : 1;
			const name = this.add.text(sideX + 16, rowY, seat.name, textStyle(typeRole.emphasis, surface.paper.hex, alpha));
			const detail = this.add.text(sideX + sideWidth - 16, rowY, seat.detail, textStyle(typeRole.emphasis, surface.paper.hex, .6 * alpha)).setOrigin(1, 0);
			fitText(detail, sideWidth - 32 - name.width - 10, typeRole.emphasis.size);
			rowY += Math.max(name.height, detail.height) + 8;
		}
		const tableHeight = rowY + 8 - bodyTop;
		tablePanel.fillStyle(surface.ink.hex, 1).fillRect(sideX, bodyTop, sideWidth, tableHeight);
		tablePanel.lineStyle(4, surface.paper.hex, 1).strokeRect(sideX, bodyTop, sideWidth, tableHeight);
		const actions = this.#actions(config);
		const stack = wideActionsLayout({
			sideX,
			sideWidth,
			tableBottom: bodyTop + tableHeight,
			bodyBottom,
			actions: actions.length
		});
		actions.forEach((action, index) => {
			this.#button(action.primary ? "secondary" : "quiet", action.label, stack.actions[index], action.run, action.unavailable);
		});
		this.#button("quiet", "Back to title", stack.back, () => goToScreen(this, SCENES.title));
		this.#status = this.add.text(stack.status.x, stack.status.y, "", textStyle(typeRole.emphasis, surface.paper.hex)).setWordWrapWidth(sideWidth);
	}
	/**
	* Covers `panel` with a picture from `art/`, loading it first if this is its first showing. The picture is
	* drawn only by the `#draw` that finds it ready, so one that arrives late redraws rather than landing on top.
	* True when it drew, so a caller can layer over it only once there is something to layer over.
	*/
	#drawOutcomeArt(picture, panel) {
		if (!this.textures.exists(picture.key)) {
			if (this.#loadingArt.has(picture.key)) return false;
			this.#loadingArt.add(picture.key);
			ensurePictureLoaded(this, picture, () => this.#draw());
			return false;
		}
		const fit = coverFit(this.textures.get(picture.key).getSourceImage(), panel);
		this.add.image(panel.x + panel.width / 2, panel.y + panel.height / 2, picture.key).setScale(fit.scale).setCrop(fit.cropX, fit.cropY, fit.cropWidth, fit.cropHeight);
		return true;
	}
	/** Screens - Phone P11 (loss) / P17 (win). */
	#drawTall(model, config, width, height, cardTop = 10) {
		this.cameras.main.setBackgroundColor(cssOf(surface.ink.hex));
		const accentHue = model.tone === "win" ? signal.caution.hex : model.tone === "tie" ? surface.paper.hex : accent.heroRed.hex;
		const pad = 16;
		const bandHeight = Math.max(BAND_FLOOR, Math.round(Math.min(250, height * .3)) - this.#bandShrink);
		const band = this.add.graphics();
		band.fillStyle(surface.void.hex, 1).fillRect(0, 0, width, bandHeight);
		if (this.#outcomeArt) this.#drawOutcomeArt(this.#outcomeArt, {
			x: 0,
			y: 0,
			width,
			height: bandHeight
		});
		else {
			const { store } = appSession();
			const game = store.state.game;
			const villain = game.cardPool[game.instances[model.villainInstanceId]?.cardId ?? ""];
			const key = cardArt(this).request(this, artFor(villain, faceOf(game, model.villainInstanceId)));
			const top = Math.min(cardTop, bandHeight - 80);
			drawArt(this, key, {
				x: pad,
				y: top,
				width: width - 32,
				height: bandHeight - 10 - top
			}, { fit: "contain" });
		}
		band.fillStyle(accentHue, 1).fillRect(0, bandHeight, width, 3);
		paintDotGrid(this, {
			x: 0,
			y: bandHeight + 3,
			width,
			height: height - bandHeight - 3
		}, "ink", dotGrid.onInk);
		let y = bandHeight + 3 + 18;
		const column = width - 32;
		const kicker = label(this, pad, y, model.kicker, typeRole.label, accentHue, 1).setFontSize(10);
		y = kicker.y + kicker.height + 5;
		const headline = this.#display(pad, y, model.headline, Math.round(Math.min(50, width * .13)), surface.paper.hex, column);
		y = headline.y + headline.height + 10;
		if (model.cause) {
			const scan = model.finalBlow?.cardInstanceId ? this.#causeCard(model.finalBlow.cardInstanceId, {
				x: pad,
				y,
				width: 84,
				height: 60
			}) : null;
			const inset = scan ? scan.width + 10 : 0;
			const cause = this.add.text(pad + inset, y, model.cause, textStyle(typeRole.emphasis, surface.paper.hex)).setWordWrapWidth(column - inset);
			y = Math.max(cause.y + cause.height, scan ? scan.y + scan.height : 0) + 10;
		}
		const summary = this.add.text(pad, y, model.summary, textStyle(typeRole.body, surface.paper.hex, .8)).setWordWrapWidth(column);
		y = summary.y + summary.height + 12;
		const competitive = model.competitive ?? null;
		if (competitive) {
			const buttonsTop = tallActionsLayout({
				pad,
				column,
				width,
				height,
				top: 0,
				actions: this.#actions(config).length
			}).actions[0]?.y;
			const layout = competitiveTallLayout({
				x: pad,
				y,
				width: column,
				room: buttonsTop === void 0 ? 0 : buttonsTop - 30 - y,
				cardCounts: [competitive.teams[0].heroes.length + 1, competitive.teams[1].heroes.length + 1]
			});
			const winnerShown = competitive.teams.some((team) => team.winner);
			competitive.teams.forEach((team, index) => drawTeamColumn(this.#kit(), team, layout.columns[index], {
				winnerShown,
				displaySize: 15
			}));
			y = layout.bottom + 12;
		}
		const boxGap = 7;
		const boxWidth = (column - 14) / 3;
		const boxHeight = 58;
		(competitive ? [] : model.quickStats).forEach((stat, index) => {
			const x = pad + index * (boxWidth + boxGap);
			this.add.graphics().lineStyle(2.5, model.tone === "win" ? signal.caution.hex : surface.paper.hex, 1).strokeRect(x, y, boxWidth, boxHeight);
			label(this, x + 9, y + 8, stat.label, typeRole.label, surface.paper.hex, ink.meta).setFontSize(8);
			this.#display(x + 9, y + 22, stat.value, 24, surface.paper.hex);
		});
		if (!competitive) y += 70;
		if (model.mvp) {
			this.add.graphics().lineStyle(2.5, surface.paper.hex, 1).strokeRect(pad, y, column, 52);
			label(this, 27, y + 10, "Table MVP", typeRole.label, surface.paper.hex, ink.meta);
			this.add.text(27, y + 26, `${model.mvp.name} · ${model.mvp.detail}`, textStyle(typeRole.emphasis, surface.paper.hex));
			this.add.text(pad + column - 11, y + 26, "★", textStyle(typeRole.stat, signal.caution.hex)).setOrigin(1, .3);
			y += 64;
		}
		const actions = this.#actions(config);
		const stack = tallActionsLayout({
			pad,
			column,
			width,
			height,
			top: y + 18,
			actions: actions.length
		});
		this.#status = this.add.text(stack.status.x, stack.status.y, "", textStyle(typeRole.emphasis, accent.heroRed.hex)).setWordWrapWidth(column);
		actions.forEach((action, index) => {
			this.#button(index === 0 ? "primary" : "secondary", action.label, stack.actions[index], action.run, action.unavailable);
		});
		this.#button("secondary", "Back to title", stack.back, () => goToScreen(this, SCENES.title));
		return stack.overflow;
	}
	/**
	* The scan of the card that ended the game, fitted whole into `slot` against its left edge, and a press target on
	* it: a tap, a hold or a right-click opens Inspect for that card, and it is a stop on the keyboard route. Returns
	* the rectangle the scan covers, or null while its picture has not arrived (the art cache redraws this screen when
	* it does), so the caller lays the words out around what is really there.
	*/
	#causeCard(instanceId, slot, center = false) {
		const game = appSession().store.state.game;
		const card = game?.cardPool[game.instances[instanceId]?.cardId ?? ""];
		if (!game || !card) return null;
		const key = cardArt(this).request(this, artFor(card, faceOf(game, instanceId)));
		const image = drawArt(this, key, slot, { fit: "contain" });
		if (!image) return null;
		const left = center ? slot.x + (slot.width - image.displayWidth) / 2 : slot.x;
		image.setPosition(left, slot.y);
		const rect = {
			x: left,
			y: slot.y,
			width: image.displayWidth,
			height: image.displayHeight
		};
		noteHoverCard(this, instanceId, rect);
		this.add.graphics().lineStyle(2, surface.paper.hex, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);
		const open = () => {
			if (!this.scene.isActive(SCENES.inspect)) this.scene.launch(SCENES.inspect, { instanceId });
		};
		const zone = this.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0, 0).setInteractive({ useHandCursor: true });
		bindHoldTarget(this, zone, {
			key: `cause:${instanceId}`,
			onTap: open,
			onInspect: open
		});
		const stop = `cause:${this.#order.length}`;
		this.#order.push(stop);
		this.#stops.set(stop, {
			rect,
			activate: open
		});
		return rect;
	}
	/** The campaign screen's own pieces, lent to the competitive result's drawing (`game-over-competitive.ts`). */
	#kit() {
		return {
			scene: this,
			display: (x, y, text, size, color, wrapWidth) => this.#display(x, y, text, size, color, wrapWidth),
			scan: (instanceId, slot, center) => this.#causeCard(instanceId, slot, center),
			picture: (picture, panel) => this.#drawOutcomeArt(picture, panel)
		};
	}
	/** The wrapped height of each beat's text at this panel width, measured on throwaway text. */
	#beatRowHeights(model, panelWidth) {
		return model.beats.map((beat) => {
			const probe = this.add.text(0, 0, beat.text, textStyle(typeRole.body, surface.paper.hex, .85)).setFontSize(12).setWordWrapWidth(panelWidth - 40 - 64);
			const height = probe.height;
			probe.destroy();
			return height;
		});
	}
	#beatsPanel(rect, model) {
		const g = this.add.graphics();
		g.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
		g.lineStyle(4, surface.paper.hex, 1).strokeRect(rect.x, rect.y, rect.width, rect.height);
		const heading = this.#display(rect.x + 20, rect.y + 18, model.beatsHeading, 22, surface.paper.hex);
		g.fillStyle(surface.paper.hex, .3).fillRect(heading.x + heading.width + 10, heading.y + heading.height / 2 - 1, rect.x + rect.width - 20 - (heading.x + heading.width + 10), 3);
		let y = heading.y + heading.height + 14;
		const textWidth = rect.width - 40 - 64;
		if (model.beats.length === 0) this.add.text(rect.x + 20, y, "Nothing in the log stood out as a turning point.", textStyle(typeRole.body, surface.paper.hex, .7));
		for (const beat of model.beats) {
			if (y > rect.y + rect.height - 50) break;
			this.#display(rect.x + 20, y - 3, `R${beat.round}`, 22, signal.caution.hex);
			const text = this.add.text(rect.x + 20 + 64, y, beat.text, textStyle(typeRole.body, surface.paper.hex, .85)).setFontSize(12).setWordWrapWidth(textWidth);
			y += Math.max(26, text.height) + 12;
		}
		label(this, rect.x + 20, rect.y + rect.height - 26, "Derived from the game log — no hidden information used", typeRole.label, surface.paper.hex, .5);
	}
	/**
	* The rematch actions. "Run it back" keeps the scenario and seats with a fresh
	* shuffle; "Same seed" replays the identical deal. "Watch replay" (issue #693) follows them, for every game.
	*
	* A **campaign** game (`config.campaign` set) replaces all of this: there is no rematch — the scenario belongs
	* to a campaign log that has to fold this result first — so the only action is "Continue the campaign ▸", which
	* finds the run this game came from and hands off to Aftermath. A standalone game's actions are unchanged.
	*/
	#actions(config) {
		const sheet = appSession().store.state.game?.outcome?.result === "teams" ? [{
			label: t("comp.over.reopen"),
			primary: false,
			run: () => {
				if (!this.scene.isActive(SCENES.competitiveOver)) this.scene.launch(SCENES.competitiveOver);
			},
			unavailable: void 0
		}] : [];
		return [
			...this.#playActions(config),
			this.#replayAction(),
			...sheet
		];
	}
	#playActions(config) {
		if (activeSeat()) return [];
		if (config?.campaign) {
			const campaign = config.campaign;
			return [{
				label: "Continue the campaign ▸",
				primary: true,
				run: () => void this.#continueCampaign(campaign),
				unavailable: void 0
			}];
		}
		const missing = config ? void 0 : "this game's setup isn't available";
		return rematchActionsOf(config).map((action) => ({
			label: action.label,
			primary: action.primary,
			run: () => config && void this.#rematch(rematchConfigOf(config, action.kind, rollSeed(), cardsRandomizer)),
			unavailable: missing
		}));
	}
	/**
	* "Watch replay": the game just played, from the live host's own log rather than the save, whose last write (the
	* game-ending command) may not have landed yet.
	*/
	#replayAction() {
		const { config, game } = appSession().store.state;
		return {
			label: t("gameOver.watchReplay"),
			primary: false,
			run: () => config && game && void this.#watchReplay(config, game.outcome ?? null, game.round),
			unavailable: config && game ? void 0 : t("replay.error.missing")
		};
	}
	async #watchReplay(config, outcome, round) {
		if (this.#busy) return;
		this.#busy = true;
		try {
			const { initialState, commands } = await appSession().store.save();
			const { cardPool: _pool, ...baseline } = initialState;
			const host = await openReplay({
				kind: "log",
				log: {
					config,
					initialState: baseline,
					commands,
					createdAt: Date.now(),
					outcome,
					round
				}
			});
			if (!this.sys.isActive()) return host.dispose();
			await introReplay(this, host, SCENES.gameOver);
		} catch (cause) {
			this.#status?.setText(t(replayErrorKey(cause)));
		} finally {
			this.#busy = false;
		}
	}
	/**
	* "Continue the campaign ▸": the campaign this game belongs to is found by `campaignId` + `nodeId`
	* (`CampaignService.recordForGame`), never by re-deriving it from `GameState` — the same "ask the store of
	* record, don't reimplement" rule everything else here follows. A run that can't be found (abandoned, storage
	* cleared) shows why instead of silently doing nothing.
	*/
	async #continueCampaign(campaign) {
		if (this.#busy) return;
		this.#busy = true;
		const record = await campaignService().recordForGame(campaign);
		this.#busy = false;
		if (!record) {
			this.#status?.setText("Couldn't find this campaign run — it may have been abandoned or its data cleared.");
			return;
		}
		goToScreen(this, SCENES.campaignAftermath, { runId: record.id });
	}
	async #rematch(config) {
		if (this.#busy) return;
		this.#busy = true;
		const { store } = appSession();
		appSession().guidedRun = false;
		appSession().guidedRunKind = void 0;
		setGuideRunLevelOverride(null);
		await store.start(config);
		if (store.state.status === "failed") {
			this.#busy = false;
			this.#status?.setText(store.state.error ?? "could not start the rematch");
			return;
		}
		goToScreen(this, SCENES.setupDeal);
	}
	/** Bangers display text, uppercased the way the type role asks, wrapped when a width is given. */
	#display(x, y, text, size, color, wrapWidth) {
		const object = this.add.text(x, y, caseOf(typeRole.screenTitle, text), {
			...textStyle(typeRole.screenTitle, color),
			fontSize: `${size}px`
		}).setLetterSpacing(Math.max(1, Math.round(size * .03))).setLineSpacing(-Math.round(size * .14));
		if (wrapWidth) object.setWordWrapWidth(wrapWidth);
		return object;
	}
	#button(kind, text, rect, onClick, unavailable) {
		const key = `button:${this.#order.length}`;
		this.#order.push(key);
		this.#stops.set(key, {
			rect,
			activate: () => unavailable === void 0 ? onClick() : void 0
		});
		this.#buttons.push(new McButton(this, {
			kind,
			label: text,
			type: kind === "primary" ? typeRole.barTitle : typeRole.menuButton,
			rect,
			onClick,
			enabled: unavailable === void 0,
			...unavailable ? { reason: unavailable } : {}
		}));
	}
};
export { GameOverScene };
