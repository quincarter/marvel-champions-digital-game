import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { t as addPressShield } from "./press-shield-mFTWGQ8Y.js";
import { S as typeRole, _ as signal, b as surface, s as dotGrid } from "./tokens-73oS1jOt.js";
import { l as textStyle, n as cssOf } from "./theme-Cwdm7LOU.js";
import { n as McButton, v as paintDotGrid } from "./widgets-BW_6LTr4.js";
import { c as drawPicture, l as heroPicture } from "./campaign-chrome-CWcGWpa0.js";
import { n as howToWinContent } from "./how-to-win-model-BRUiQlFo.js";
import { t as CARDS_BY_ID } from "./pool-H7vPnMc2.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { C as guideLevelOptions } from "./settings-rows-CjKjObel.js";
import { m as withLevel } from "./guide-prefs-CzNMKVzA.js";
import { a as setGuideRunLevelOverride, i as setGuidePrefs, t as guidePrefs } from "./guide-store-BNm0s3vv.js";
import { t as GlyphHints } from "./glyph-hints-EN0xHyr5.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/view/round-debrief-model.ts
var HEADLINES = [
	"Nice work, recruit.",
	"Solid round.",
	"You're getting the hang of this.",
	"Good instincts out there."
];
/** Varied but deterministic per round, so the same round always reads the same in a test or a replay. */
function headlineFor(round) {
	return HEADLINES[((round - 1) % HEADLINES.length + HEADLINES.length) % HEADLINES.length] ?? HEADLINES[0];
}
/**
* Short and plain, per the design-polish nit in `docs/guided-mode.md` §4 G8: "the Up next subline is wordy". The
* lesson's own `waitingCopy` still exists for the callout/rail's "Next: …" line elsewhere — this row only ever
* says "Next round" (no lesson never says "round" twice), never a full sentence.
*/
function sublineFor(_lesson) {
	return "Next round";
}
/**
* The checklist rows, in `lessonList`'s own order: every `"done"` entry stays `"done"`; the first not-done entry
* — the next lesson the run will pick up — becomes `"upNext"` and gets a "Next round · …" subline built from that
* lesson's own `waitingCopy`; anything further out stays a plain `"upcoming"` row with no tag, since only one
* lesson is ever "next" at a time.
*/
function lessonRowsOf(lessons) {
	const upNextIndex = lessons.findIndex((entry) => entry.status !== "done");
	return lessons.map((entry, index) => {
		if (entry.status === "done") return {
			id: entry.lesson.id,
			title: entry.lesson.title,
			status: "done"
		};
		if (index === upNextIndex) return {
			id: entry.lesson.id,
			title: entry.lesson.title,
			status: "upNext",
			subline: sublineFor(entry.lesson)
		};
		return {
			id: entry.lesson.id,
			title: entry.lesson.title,
			status: "upcoming"
		};
	});
}
/**
* The Log tab's own unlock note (`docs/guided-mode.md` §3.11: "The Log tab and the Log chip unlock after lesson
* 5... Flip is taught in lesson 2, so it's live from the start" — which is why Flip never gets a line here).
* `lessons.length` stands in for "lesson 5" generically, so this still reads right if the run's lesson count ever
* changes: pending until the run's last lesson is done, then a one-line "just unlocked" note.
*/
function newOnBoardLines(lessons) {
	if (lessons.length === 0) return [];
	return lessons[lessons.length - 1].status === "done" ? ["The Log tab just unlocked."] : [`The Log tab unlocks after lesson ${lessons.length}.`];
}
/** Ally instance ids played this round, by the ally's own printed name — from `cardPlayed`, never `GameState`. */
function alliesPlayedThisRound(events) {
	const allies = /* @__PURE__ */ new Map();
	for (const event of events) {
		if (event.type !== "cardPlayed") continue;
		const card = CARDS_BY_ID.get(event.cardId);
		if (card?.type === "ally") allies.set(event.instanceId, card.name);
	}
	return allies;
}
/** An ally played this round later declared as a defender (RRG 1.8 p. 9's defend step) — good use of the play. */
function blockedWithAllyLine(events) {
	const allies = alliesPlayedThisRound(events);
	for (const event of events) {
		if (event.type !== "defenderDeclared") continue;
		const name = allies.get(event.defenderInstanceId);
		if (name) return `You blocked with ${name} — good call. That's what allies are for.`;
	}
	return null;
}
/** The hero took an attack undefended (`defenseDeclined`) at least once this round. */
function tookDamageWithoutDefendingLine(events) {
	if (!events.some((event) => event.type === "defenseDeclined")) return null;
	return "You took a hit without defending. An ally or exhausting yourself can soak it next time.";
}
/** The main scheme gained threat this round (`threatPlaced`) with no thwart landing (`threatRemoved`) to answer it. */
function schemeGrewUnthwartedLine(events) {
	const grew = events.some((event) => event.type === "threatPlaced" && event.amount > 0);
	const thwarted = events.some((event) => event.type === "threatRemoved" && event.amount > 0);
	if (!grew || thwarted) return null;
	return "The scheme gained threat and you didn't thwart. Worth clearing once it's past halfway.";
}
/** A card was paid for with exactly its printed cost — no resources spent past what it needed. */
function paidExactlyLine(events) {
	for (const event of events) {
		if (event.type !== "cardPlayed") continue;
		const card = CARDS_BY_ID.get(event.cardId);
		const cost = card && "cost" in card ? card.cost : void 0;
		if (typeof cost === "number" && cost > 0 && event.resourcesPaid === cost) return `You paid exactly ${cost} for ${card.name} — no resources wasted.`;
	}
	return null;
}
var NO_NOTABLE_EVENTS_LINE = "A clean round — nothing to flag.";
/** Priority order matches `docs/guided-mode.md` §4 G8's own list. First match wins; empty round events fall back. */
var WORTH_REMEMBERING_HEURISTICS = [
	blockedWithAllyLine,
	tookDamageWithoutDefendingLine,
	schemeGrewUnthwartedLine,
	paidExactlyLine
];
function worthRemembering(events) {
	for (const heuristic of WORTH_REMEMBERING_HEURISTICS) {
		const line = heuristic(events);
		if (line) return line;
	}
	return NO_NOTABLE_EVENTS_LINE;
}
function roundDebriefContentOf(input) {
	return {
		title: `End of round ${input.round}`,
		headline: headlineFor(input.round),
		lessons: lessonRowsOf(input.lessons),
		worthRemembering: worthRemembering(input.events),
		newOnBoard: newOnBoardLines(input.lessons),
		level: input.level,
		isFinal: input.isFinal ?? false
	};
}
var PAD = 24;
var NARROW_PAD = 16;
var GAP = 12;
var HEADER_HEIGHT = 80;
var ROW_HEIGHT = 40;
var UP_NEXT_ROW_HEIGHT = 70;
var WORTH_REMEMBERING_HEIGHT = 80;
var NEW_ON_BOARD_HEIGHT = 64;
var GUIDE_LABEL_HEIGHT = 18;
var GUIDE_LEVEL_HEIGHT = 52;
var ACTION_HEIGHT = 52;
var WIDE_ART_WIDTH_RATIO = .4;
var CONTENT_MAX_WIDTH = 1200;
function rowHeightOf(index, upNextIndex) {
	return index === upNextIndex ? UP_NEXT_ROW_HEIGHT : ROW_HEIGHT;
}
function lessonRowRects(x, y, width, lessons) {
	const upNextIndex = lessons.findIndex((row) => row.status === "upNext");
	const rows = [];
	let cy = y;
	lessons.forEach((_row, index) => {
		const height = rowHeightOf(index, upNextIndex);
		rows.push({
			x,
			y: cy,
			width,
			height
		});
		cy += height;
	});
	return rows;
}
function lessonsHeight(lessons) {
	const upNextIndex = lessons.findIndex((row) => row.status === "upNext");
	return lessons.reduce((sum, _row, index) => sum + rowHeightOf(index, upNextIndex), 0);
}
function narrowLayout(width, height, formFactor, lessons) {
	const pad = NARROW_PAD;
	const column = width - 32;
	const header = {
		x: 0,
		y: 0,
		width,
		height: HEADER_HEIGHT
	};
	const banner = {
		x: 0,
		y: 0,
		width: 0,
		height: 0
	};
	let y = 92;
	const lessonRows = lessonRowRects(pad, y, column, lessons);
	y += lessonsHeight(lessons) + GAP;
	const worthRemembering = {
		x: pad,
		y,
		width: column,
		height: WORTH_REMEMBERING_HEIGHT
	};
	y += 92;
	const newOnBoard = {
		x: pad,
		y,
		width: column,
		height: NEW_ON_BOARD_HEIGHT
	};
	y += 76;
	const guideLevelLabel = {
		x: pad,
		y,
		width: column,
		height: GUIDE_LABEL_HEIGHT
	};
	y += 24;
	const guideLevel = {
		x: pad,
		y,
		width: column,
		height: GUIDE_LEVEL_HEIGHT
	};
	const nextRoundY = height - pad - ACTION_HEIGHT;
	return {
		formFactor,
		wide: false,
		art: {
			x: 0,
			y: 0,
			width: 0,
			height: 0
		},
		banner,
		header,
		lessonRows,
		worthRemembering,
		newOnBoard,
		guideLevelLabel,
		guideLevel,
		replayLesson: {
			x: pad,
			y: nextRoundY - GAP - ACTION_HEIGHT,
			width: column,
			height: ACTION_HEIGHT
		},
		nextRound: {
			x: pad,
			y: nextRoundY,
			width: column,
			height: ACTION_HEIGHT
		}
	};
}
function wideLayout(width, height, formFactor, lessons) {
	const artWidth = Math.round(width * WIDE_ART_WIDTH_RATIO);
	const art = {
		x: 0,
		y: 0,
		width: artWidth,
		height
	};
	const banner = {
		x: 20,
		y: height - 96,
		width: Math.min(320, artWidth - 40),
		height: 76
	};
	const contentX = artWidth + PAD;
	const contentWidth = Math.min(CONTENT_MAX_WIDTH, width - contentX - PAD);
	const leftWidth = Math.round(contentWidth * .56);
	const rightWidth = contentWidth - leftWidth - GAP;
	const rightX = contentX + leftWidth + GAP;
	const header = {
		x: contentX,
		y: PAD,
		width: contentWidth,
		height: 48
	};
	let leftY = header.y + header.height + GAP;
	const lessonRows = lessonRowRects(contentX, leftY, leftWidth, lessons);
	leftY += lessonsHeight(lessons) + GAP;
	const guideLevelLabel = {
		x: contentX,
		y: leftY,
		width: leftWidth,
		height: GUIDE_LABEL_HEIGHT
	};
	leftY += 24;
	const guideLevel = {
		x: contentX,
		y: leftY,
		width: leftWidth,
		height: GUIDE_LEVEL_HEIGHT
	};
	let rightY = header.y + header.height + GAP;
	const worthRemembering = {
		x: rightX,
		y: rightY,
		width: rightWidth,
		height: WORTH_REMEMBERING_HEIGHT
	};
	rightY += 92;
	const newOnBoard = {
		x: rightX,
		y: rightY,
		width: rightWidth,
		height: NEW_ON_BOARD_HEIGHT
	};
	const nextRoundY = height - PAD - ACTION_HEIGHT;
	return {
		formFactor,
		wide: true,
		art,
		banner,
		header,
		lessonRows,
		worthRemembering,
		newOnBoard,
		guideLevelLabel,
		guideLevel,
		replayLesson: {
			x: contentX,
			y: nextRoundY,
			width: leftWidth * .42,
			height: ACTION_HEIGHT
		},
		nextRound: {
			x: contentX + leftWidth * .42 + GAP,
			y: nextRoundY,
			width: contentWidth - leftWidth * .42 - GAP,
			height: ACTION_HEIGHT
		}
	};
}
function roundDebriefLayout(width, height, lessons) {
	const formFactor = formFactorFor(width, height);
	return formFactor === "desktop" || formFactor === "tabletLandscape" ? wideLayout(width, height, formFactor, lessons) : narrowLayout(width, height, formFactor, lessons);
}
// src/scenes/round-debrief.ts
/**
* The round debrief (guided mode G8 part 1, `docs/guided-mode.md` §4, tiles P07/D03): read `view/round-debrief-
* model.ts`'s own header for the content/layout split this scene draws.
*
* **Launched as an overlay**, the same shape `hold-on.ts`'s `showHoldOn` uses: it runs over whatever scene asked
* (the Board, once the tutorial's own end-of-round wiring lands — a separate follow-up, not this box), and closes
* itself before either of its two callbacks runs, so nothing is ever left half-drawn under it.
*
* **Never a trap** (§3.10): Escape and "Round N+1 ▸" do exactly the same thing — close and resume. There is no
* dead end here; "Replay a lesson" is the only other way out, and it never blocks "Round N+1" either.
*
* "Replay a lesson" opens the "How to play" hub (`SCENES.howToPlay`, guided mode G6c) by default, unless the
* caller supplies its own `onReplayLesson`. It lands on the hub itself rather than a specific lesson — replaying
* straight to a later lesson is G6c part 2 (`docs/guided-mode.md` §4's own note); today every lesson the hub
* opens starts the tutorial from the top.
*/
var EYEBROW_TYPE = typeRole.label;
var HEADLINE_TYPE = {
	...typeRole.pageTitle,
	size: 26
};
var CAPTION_TYPE = typeRole.label;
var ROW_TITLE_TYPE = typeRole.rowTitle;
var SUBLINE_TYPE = {
	...typeRole.body,
	size: 10
};
var BODY_TYPE = typeRole.body;
var BUTTON_TYPE = typeRole.menuButton;
/** The primary action's own type — Bangers, matching every other red primary CTA (How to win's "Start the fight
* ▸", the chooser's "Suit up") rather than plain body type (`docs/guided-mode.md` §4 G8's own nit). */
var PRIMARY_BUTTON_TYPE = typeRole.barTitle;
var GROUND_DEPTH = -4;
var ART_GROUND_DEPTH = -3;
var ART_SCRIM_DEPTH = -1;
var ART_DEPTH = -2;
var BANNER_DEPTH = 1;
var RoundDebriefScene = class extends __webpack_exports__default.Scene {
	#data;
	/**
	* The live guide level, seeded from `data.level` and updated in place by `#setGuideLevel` — `RoundDebriefInput`
	* itself stays a snapshot (the pure model's contract), so a click on the segmented row has to be reflected here
	* rather than by mutating `#data`.
	*/
	#level;
	#buttons = [];
	#route = null;
	#hints;
	/** Each guide-level cell's own rect, by stop key (the ring frames the cell, not the whole row). */
	#cellRects = /* @__PURE__ */ new Map();
	#artGeneration = 0;
	constructor() {
		super(SCENES.roundDebrief);
	}
	create(data) {
		this.#data = data;
		this.#level = data.level;
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		const onResize = () => this.#rebuild();
		this.scale.on("resize", onResize, this);
		this.#hints = new GlyphHints(this);
		this.#route = new FocusRoute(this, {
			onCancel: () => this.#nextRound(),
			onPause: () => this.#nextRound()
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#hints.dispose();
			this.scale.off("resize", onResize, this);
			for (const button of this.#buttons) button.destroy();
			this.#buttons = [];
		});
		this.#rebuild();
	}
	#rebuild() {
		for (const button of this.#buttons) button.destroy();
		this.#buttons = [];
		destroyChildren(this);
		this.#hints.reset();
		this.#cellRects = /* @__PURE__ */ new Map();
		const { width, height } = this.scale.gameSize;
		const content = roundDebriefContentOf({
			...this.#data,
			level: this.#level
		});
		const layout = roundDebriefLayout(width, height, content.lessons);
		this.add.rectangle(0, 0, width, height, surface.paper.hex).setOrigin(0, 0).setDepth(GROUND_DEPTH);
		addPressShield(this, {
			x: 0,
			y: 0,
			width,
			height
		}).setDepth(GROUND_DEPTH);
		paintDotGrid(this, {
			x: 0,
			y: 0,
			width,
			height
		}, "paper", dotGrid.onPaper).setDepth(GROUND_DEPTH);
		if (layout.wide) this.#drawArt(layout);
		this.#drawHeader(layout, content);
		this.#drawLessons(layout, content);
		this.#drawWorthRemembering(layout, content);
		this.#drawNewOnBoard(layout, content);
		const guideStops = this.#drawGuideLevel(layout, content);
		this.#drawActions(layout, guideStops);
		window.__mcRoundDebriefDebug = {
			content: () => content,
			layout: () => layout
		};
	}
	#drawArt(layout) {
		this.add.rectangle(layout.art.x, layout.art.y, layout.art.width, layout.art.height, surface.ink.hex).setOrigin(0, 0).setDepth(ART_GROUND_DEPTH);
		paintDotGrid(this, layout.art, "ink", dotGrid.onInk).setDepth(ART_GROUND_DEPTH);
		this.add.rectangle(layout.art.x, layout.art.y, layout.art.width, layout.art.height, surface.ink.hex, .28).setOrigin(0, 0).setDepth(ART_SCRIM_DEPTH);
		const generation = ++this.#artGeneration;
		const picture = heroPicture(howToWinContent().heroCardId);
		drawPicture(this, picture, layout.art, () => {
			if (generation === this.#artGeneration && this.sys.isActive()) this.#rebuild();
		}, { focusY: .12 })?.setDepth(ART_DEPTH);
	}
	/** Wide (D03): the yellow banner over the art panel's own foot. Narrow (P07): a full-bleed dark header band. */
	#drawHeader(layout, content) {
		if (layout.wide) {
			const { banner } = layout;
			const g = this.add.graphics().setDepth(BANNER_DEPTH);
			g.fillStyle(surface.ink.hex, 1).fillRect(banner.x + 3, banner.y + 3, banner.width, banner.height);
			g.fillStyle(signal.caution.hex, 1).fillRect(banner.x, banner.y, banner.width, banner.height);
			g.lineStyle(3, surface.inkOnHue.hex, 1).strokeRect(banner.x, banner.y, banner.width, banner.height);
			this.add.text(banner.x + 14, banner.y + 12, content.title.toUpperCase(), textStyle(EYEBROW_TYPE, surface.inkOnHue.hex, .75)).setDepth(BANNER_DEPTH);
			this.add.text(banner.x + 14, banner.y + 30, content.headline.toUpperCase(), {
				...textStyle(HEADLINE_TYPE, surface.inkOnHue.hex),
				fontSize: "20px"
			}).setWordWrapWidth(banner.width - 28).setDepth(BANNER_DEPTH);
			return;
		}
		const { header } = layout;
		this.add.rectangle(header.x, header.y, header.width, header.height, surface.ink.hex).setOrigin(0, 0);
		this.add.text(16, 12, content.title.toUpperCase(), textStyle(EYEBROW_TYPE, surface.paper.hex, .7));
		this.add.text(16, 30, content.headline.toUpperCase(), { ...textStyle(HEADLINE_TYPE, surface.paper.hex) }).setWordWrapWidth(header.width - 32);
	}
	#drawLessons(layout, content) {
		content.lessons.forEach((row, index) => {
			const rect = layout.lessonRows[index];
			this.#drawLessonRow(rect, row);
		});
	}
	#drawLessonRow(rect, row) {
		const g = this.add.graphics();
		const onHue = row.status === "upNext";
		const rowInk = onHue ? surface.inkOnHue.hex : surface.ink.hex;
		const fill = onHue ? signal.caution.hex : surface.card.hex;
		g.fillStyle(fill, 1).fillRect(rect.x, rect.y, rect.width, rect.height - 2);
		g.lineStyle(2, rowInk, 1).strokeRect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 4);
		const iconX = rect.x + 12;
		const iconCy = rect.y + (row.subline ? 18 : rect.height / 2 - 1);
		if (row.status === "done") {
			this.add.graphics().fillStyle(surface.ink.hex, 1).fillRect(iconX, iconCy - 8, 16, 16);
			this.add.text(iconX + 8, iconCy, "✓", {
				...textStyle(CAPTION_TYPE, surface.paper.hex),
				fontSize: "11px"
			}).setOrigin(.5);
		} else this.add.graphics().lineStyle(2, rowInk, .6).strokeRect(iconX, iconCy - 8, 16, 16);
		const textX = iconX + 26;
		this.add.text(textX, iconCy, row.title, textStyle(ROW_TITLE_TYPE, rowInk, row.status === "done" ? .6 : 1)).setOrigin(0, .5).setFontSize(12);
		if (row.subline) {
			this.add.text(textX, iconCy + 15, row.subline, textStyle(SUBLINE_TYPE, rowInk, .7)).setWordWrapWidth(rect.width - (textX - rect.x) - 16, true);
			this.add.text(rect.x + rect.width - 12, rect.y + 10, "UP NEXT", {
				...textStyle(CAPTION_TYPE, rowInk),
				fontSize: "9px"
			}).setOrigin(1, 0);
		}
	}
	#drawWorthRemembering(layout, content) {
		const rect = layout.worthRemembering;
		const g = this.add.graphics();
		g.fillStyle(surface.parchment.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
		g.lineStyle(2, surface.ink.hex, 1).strokeRect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2);
		this.add.text(rect.x + 12, rect.y + 10, "WORTH REMEMBERING", textStyle(CAPTION_TYPE, surface.ink.hex, .7));
		this.add.text(rect.x + 12, rect.y + 28, content.worthRemembering, textStyle(BODY_TYPE, surface.ink.hex)).setWordWrapWidth(rect.width - 24);
	}
	#drawNewOnBoard(layout, content) {
		if (content.newOnBoard.length === 0) return;
		const rect = layout.newOnBoard;
		const g = this.add.graphics();
		g.fillStyle(surface.parchment.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
		g.lineStyle(2, surface.ink.hex, 1).strokeRect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2);
		this.add.text(rect.x + 12, rect.y + 10, "NEW ON YOUR BOARD", textStyle(CAPTION_TYPE, surface.ink.hex, .7));
		this.add.text(rect.x + 12, rect.y + 28, content.newOnBoard.join(" "), textStyle(BODY_TYPE, surface.ink.hex)).setWordWrapWidth(rect.width - 24);
	}
	/** The three-cell "Guide level" segmented row, styled like `scenes/settings.ts`'s own but on paper, not ink. */
	#drawGuideLevel(layout, content) {
		this.add.text(layout.guideLevelLabel.x, layout.guideLevelLabel.y, "GUIDE LEVEL", textStyle(CAPTION_TYPE, surface.ink.hex, .6));
		const rect = layout.guideLevel;
		const gap = 4;
		const cellWidth = (rect.width - gap * (guideLevelOptions().length - 1)) / guideLevelOptions().length;
		const stopIds = [];
		guideLevelOptions().forEach((option, i) => {
			const cellRect = {
				x: rect.x + i * (cellWidth + gap),
				y: rect.y,
				width: cellWidth,
				height: rect.height
			};
			const selected = content.level === option.value;
			const activate = () => this.#setGuideLevel(option.value);
			this.#buttons.push(new McButton(this, {
				kind: "quiet",
				label: "",
				type: typeRole.label,
				rect: cellRect,
				onClick: activate
			}));
			const g = this.add.graphics();
			g.fillStyle(selected ? signal.caution.hex : surface.card.hex, 1).fillRect(cellRect.x, cellRect.y, cellRect.width, cellRect.height);
			g.lineStyle(2, selected ? surface.inkOnHue.hex : surface.ink.hex, 1).strokeRect(cellRect.x + 1, cellRect.y + 1, cellRect.width - 2, cellRect.height - 2);
			this.add.text(cellRect.x + cellRect.width / 2, cellRect.y + 14, option.label.toUpperCase(), {
				...textStyle(ROW_TITLE_TYPE, selected ? surface.inkOnHue.hex : surface.ink.hex),
				fontSize: "12px"
			}).setOrigin(.5);
			this.add.text(cellRect.x + cellRect.width / 2, cellRect.y + 32, option.detail, { ...textStyle(SUBLINE_TYPE, selected ? surface.inkOnHue.hex : surface.ink.hex, .7) }).setOrigin(.5).setWordWrapWidth(cellWidth - 10);
			this.#cellRects.set(`guide-level:${option.value}`, cellRect);
			stopIds.push(`guide-level:${option.value}`);
		});
		return stopIds;
	}
	#drawActions(layout, guideStops) {
		this.#buttons.push(new McButton(this, {
			kind: "secondary",
			label: "Replay a lesson",
			type: BUTTON_TYPE,
			rect: layout.replayLesson,
			onClick: () => this.#replayLesson()
		}), new McButton(this, {
			kind: "primary",
			label: this.#data.isFinal ? "Keep playing ▸" : `Round ${this.#data.round + 1} ▸`,
			type: PRIMARY_BUTTON_TYPE,
			rect: layout.nextRound,
			onClick: () => this.#nextRound()
		}));
		this.#hints.button(this.#buttons.at(-1), ["cancel"], "ink");
		const stops = /* @__PURE__ */ new Map();
		for (const id of guideStops) {
			const option = guideLevelOptions().find((o) => `guide-level:${o.value}` === id);
			stops.set(id, {
				rect: this.#cellRects.get(id) ?? layout.guideLevel,
				activate: () => this.#setGuideLevel(option.value)
			});
		}
		stops.set("replay-lesson", {
			rect: layout.replayLesson,
			activate: () => this.#replayLesson()
		});
		stops.set("next-round", {
			rect: layout.nextRound,
			activate: () => this.#nextRound()
		});
		this.#route?.set([
			...guideStops,
			"replay-lesson",
			"next-round"
		], stops);
	}
	#setGuideLevel(level) {
		setGuideRunLevelOverride(null);
		setGuidePrefs(withLevel(guidePrefs(), level));
		this.#level = level;
		this.#rebuild();
	}
	#replayLesson() {
		if (this.#data.onReplayLesson) {
			this.#data.onReplayLesson();
			return;
		}
		this.scene.stop();
		this.scene.launch(SCENES.howToPlay);
	}
	#nextRound() {
		const { onNextRound } = this.#data;
		this.scene.stop();
		onNextRound();
	}
};
/** Shows the round debrief over `scene` (the same launch/stop shape `hold-on.ts`'s `showHoldOn` uses). */
function showRoundDebrief(scene, data) {
	if (scene.scene.isActive(SCENES.roundDebrief)) return;
	scene.scene.launch(SCENES.roundDebrief, data);
}
export { showRoundDebrief as n, RoundDebriefScene as t };
