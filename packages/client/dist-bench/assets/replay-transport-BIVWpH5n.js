import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { n as deliverReplayFile, t as deliverGameLog } from "./replay-files-DVXnqWkd.js";
import { a as onReplayInspectChange, c as replayInspecting, l as setReplayInspecting, o as replayInspectChangedIn, t as activeReplay } from "./replay-mode-CzB3mFB4.js";
import { t as seatNoteFor } from "./room-seat-note-CZvwoy3I.js";
import { i as onLanguageChange } from "./language-change-FOdj55m0.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { S as typeRole, a as accent, b as surface } from "./tokens-73oS1jOt.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { t as GlyphHints } from "./glyph-hints-EN0xHyr5.js";
import { a as tapId, n as onTap } from "./tap-Dadqy6dX.js";
import { m as fitTight, n as McButton, y as paintPanel } from "./widgets-BW_6LTr4.js";
import { c as skin, l as textStyle, o as markColor } from "./theme-Cwdm7LOU.js";
import { o as padButtonGlyph } from "./input-glyph-model-Bok7nXPn.js";
import { n as detectPlatform } from "./platform-gHsC5gzk.js";
import { i as shareLinkOf, n as isAbort, r as shareFailureKey, t as deliverReplayLink } from "./replay-share-BmUt27Ua.js";
import "./layout-DGbpO-ga.js";
import { t as exitReplay } from "./replay-entry-yGhpnQCE.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { n as padLayoutUsableHere } from "./pad-mapping-dbUknEPe.js";
// src/view/replay-bar-pref.ts
/**
* Where a phone's replay bar sits, bottom or top of the screen (issue #693): a few bytes in `localStorage`
* (`mc-replay-bar-top`), read when a replay opens, so the choice holds from one replay to the next. Where
* `localStorage` is missing or throws (Vitest, a locked-down webview) the bottom holds for the session.
*/
var KEY = "mc-replay-bar-top";
function readBarOnTop(storage = globalThis.localStorage) {
	try {
		return storage?.getItem(KEY) === "1";
	} catch {
		return false;
	}
}
function writeBarOnTop(onTop, storage = globalThis.localStorage) {
	try {
		storage?.setItem(KEY, onTop ? "1" : "0");
	} catch {}
}
// src/view/replay-transport-model.ts
var SPEEDS = [
	1,
	2,
	4
];
/** The pause between two commands at 1x: long enough to read what the last one did. */
var STEP_INTERVAL_MS = 1200;
function nextSpeed(speed) {
	return SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
}
function stepDelayMs(speed) {
	return STEP_INTERVAL_MS / speed;
}
/** The round the replay is in after `position` commands: the latest moment at or before it. */
function roundAt(moments, position, fallback = 1) {
	let round = fallback;
	for (const moment of moments) {
		if (moment.commandIndex > position) break;
		round = moment.round;
	}
	return round;
}
/** The target of "previous moment": the last one before here, else the start. */
function previousMoment(moments, position) {
	let target = 0;
	for (const moment of moments) {
		if (moment.commandIndex >= position) break;
		target = moment.commandIndex;
	}
	return target;
}
/** The target of "next moment": the first one after here, else the end. */
function nextMoment(moments, position, length) {
	for (const moment of moments) if (moment.commandIndex > position) return Math.min(moment.commandIndex, length);
	return length;
}
/** A tick on the seek bar for each round start (tall) and phase start (short). Position 0 and the end carry none. */
function seekMarkers(moments, length) {
	if (length <= 0) return [];
	return moments.filter((moment) => moment.commandIndex > 0 && moment.commandIndex < length).map((moment) => ({
		fraction: moment.commandIndex / length,
		commandIndex: moment.commandIndex,
		major: moment.kind === "round" || moment.kind === "start",
		label: moment.label
	}));
}
/** The seek bar's position for a pointer at `x` over a track starting at `trackX` and `trackWidth` wide. */
function positionAtX(x, trackX, trackWidth, length) {
	if (length <= 0 || trackWidth <= 0) return 0;
	const fraction = Math.max(0, Math.min(1, (x - trackX) / trackWidth));
	return Math.round(fraction * length);
}
function fractionOf(position, length) {
	return length <= 0 ? 0 : Math.max(0, Math.min(1, position / length));
}
/** What the one-line banner says about the replay, most serious first; null for a replay that plays as it was played. */
function bannerOf(info) {
	if (info.failure) return {
		kind: "failure",
		n: info.failure.commandIndex + 1
	};
	if (info.divergedAt !== null) return {
		kind: info.divergedAt === 0 ? "divergedSetup" : "diverged",
		n: info.divergedAt
	};
	if (info.otherBuild) return {
		kind: "otherBuild",
		n: 0
	};
	return null;
}
/** The scrub repeat for a held d-pad or stick: how many commands to move at `heldMs` since it was pressed, or 0 for none yet. */
function scrubSteps(heldMs, lastMs) {
	if (lastMs < 0) return 1;
	const interval = heldMs > 1500 ? 40 : heldMs > 700 ? 70 : 140;
	if (heldMs < 350) return 0;
	if (heldMs - lastMs < interval) return 0;
	return heldMs > 1500 ? 3 : 1;
}
var STOPPED = {
	playing: false,
	elapsedMs: 0
};
/**
* One frame of the autoplay clock. It counts only while nothing is waited on, so the next command never starts under
* the animation or the villain phase walkthrough of the last, and fires one step when the interval has run out.
* Reaching the end stops it.
*/
function tickAutoPlay(state, deltaMs, context) {
	if (!state.playing) return {
		state,
		step: false
	};
	if (context.waiting) return {
		state: {
			playing: true,
			elapsedMs: 0
		},
		step: false
	};
	if (context.position >= context.length) return {
		state: STOPPED,
		step: false
	};
	const elapsedMs = state.elapsedMs + deltaMs;
	if (elapsedMs < stepDelayMs(context.speed)) return {
		state: {
			playing: true,
			elapsedMs
		},
		step: false
	};
	return {
		state: {
			playing: true,
			elapsedMs: 0
		},
		step: true
	};
}
/** Starting at the end plays from the start, as a video does. */
function playFrom(position, length) {
	return { restart: length > 0 && position >= length };
}
var BUTTON = 40;
var GAP = 4;
var PAD$1 = 8;
var TRACK_HEIGHT = 8;
/**
* The bar's controls in the rect the board's action bar zone gives (`view/layout.ts`: 56 tall on a wide table, 96 where
* the table is tall and the bar stacks into two rows). A wide bar is one row; a narrow one drops Start / End (Home and
* End on a keyboard still go there) and shortens words.
*/
function transportLayout(bar, options = {}) {
	const layout = baseLayout(bar, options);
	if (!options.live) return layout;
	const log = layout.controls.get("exportLog");
	if (!log) return layout;
	const controls = new Map(layout.controls);
	controls.delete("exportLog");
	controls.set("live", log);
	return {
		...layout,
		controls
	};
}
function baseLayout(bar, options) {
	const bannerHeight = options.bannerHeight ?? 22;
	const controls = /* @__PURE__ */ new Map();
	const banner = {
		x: bar.x,
		y: options.onTop ? bar.y + bar.height : bar.y - bannerHeight,
		width: bar.width,
		height: bannerHeight
	};
	const titleBar = options.titleBar ?? null;
	if (titleBar && bar.height >= 88) return phoneLayout(bar, titleBar, banner);
	if (bar.height >= 88) {
		const rowHeight = Math.floor((bar.height - PAD$1) / 2);
		const top = bar.y + 3;
		const bottom = top + rowHeight + 2;
		const size = Math.min(44, Math.floor((bar.width - 16 - 52 - 24) / 5));
		let x = bar.x + PAD$1;
		for (const id of [
			"prevMoment",
			"back",
			"play",
			"forward",
			"nextMoment"
		]) {
			controls.set(id, {
				x,
				y: top,
				width: size,
				height: rowHeight
			});
			x += size + GAP;
		}
		controls.set("speed", {
			x,
			y: top,
			width: 52,
			height: rowHeight
		});
		const inspectX = bar.x + bar.width - PAD$1 - size;
		controls.set("inspect", {
			x: inspectX,
			y: top,
			width: size,
			height: rowHeight
		});
		const label = {
			x: x + 52 + 6,
			y: top,
			width: Math.max(0, inspectX - 6 - (x + 52 + 6)),
			height: rowHeight
		};
		const exitWidth = 60;
		const exportWidth = 74;
		const right = bar.x + bar.width - PAD$1;
		controls.set("exit", {
			x: right - exitWidth,
			y: bottom,
			width: exitWidth,
			height: rowHeight
		});
		controls.set("export", {
			x: right - exitWidth - GAP - exportWidth,
			y: bottom,
			width: exportWidth,
			height: rowHeight
		});
		controls.set("exportLog", {
			x: right - exitWidth - 8 - exportWidth - 66,
			y: bottom,
			width: 66,
			height: rowHeight
		});
		const logRect = controls.get("exportLog");
		controls.set("share", {
			x: logRect.x - GAP - 74,
			y: bottom,
			width: 74,
			height: rowHeight
		});
		const seekX = bar.x + PAD$1;
		const seekRight = controls.get("share").x - 8;
		const seek = {
			x: seekX,
			y: bottom,
			width: Math.max(40, seekRight - seekX),
			height: rowHeight
		};
		return {
			kind: "stacked",
			controls,
			seek,
			track: trackOf(seek),
			label,
			shortLabel: true,
			banner,
			titleCover: null
		};
	}
	const compact = bar.width < 1100;
	const y = bar.y + Math.floor((bar.height - BUTTON) / 2);
	let x = bar.x + PAD$1;
	const left = bar.width < 800 ? [
		"back",
		"play",
		"forward"
	] : compact ? [
		"prevMoment",
		"back",
		"play",
		"forward",
		"nextMoment"
	] : [
		"start",
		"prevMoment",
		"back",
		"play",
		"forward",
		"nextMoment",
		"end"
	];
	for (const id of [...left, "inspect"]) {
		controls.set(id, {
			x,
			y,
			width: BUTTON,
			height: BUTTON
		});
		x += 44;
	}
	const exitWidth = compact ? 52 : 64;
	const exportWidth = compact ? 72 : 112;
	const logWidth = compact ? 64 : 96;
	const shareWidth = compact ? 64 : 104;
	const speedWidth = 52;
	const labelWidth = bar.width < 800 ? 72 : compact ? 96 : 156;
	let rx = bar.x + bar.width - PAD$1;
	rx -= exitWidth;
	controls.set("exit", {
		x: rx,
		y,
		width: exitWidth,
		height: BUTTON
	});
	rx -= GAP + exportWidth;
	controls.set("export", {
		x: rx,
		y,
		width: exportWidth,
		height: BUTTON
	});
	rx -= GAP + logWidth;
	controls.set("exportLog", {
		x: rx,
		y,
		width: logWidth,
		height: BUTTON
	});
	rx -= GAP + shareWidth;
	controls.set("share", {
		x: rx,
		y,
		width: shareWidth,
		height: BUTTON
	});
	rx -= 56;
	controls.set("speed", {
		x: rx,
		y,
		width: speedWidth,
		height: BUTTON
	});
	rx -= GAP + labelWidth;
	const label = {
		x: rx,
		y,
		width: labelWidth,
		height: BUTTON
	};
	const seek = {
		x: x + 6,
		y,
		width: Math.max(40, rx - 10 - (x + 6)),
		height: BUTTON
	};
	return {
		kind: "row",
		controls,
		seek,
		track: trackOf(seek),
		label,
		shortLabel: compact,
		banner,
		titleCover: null
	};
}
function trackOf(seek) {
	return {
		x: seek.x + 6,
		y: seek.y + Math.floor((seek.height - TRACK_HEIGHT) / 2),
		width: seek.width - 12,
		height: TRACK_HEIGHT
	};
}
/** The menu button's width and margin on the phone board's title bar (`scenes/board/chrome.ts`). */
var MENU_ROOM = 56;
/**
* The phone: play / pause and the steps in the title bar, left of the menu button; the bar below (or above) holds a row
* of moments, speed, the position and the move button over a row of the seek bar, the exports and Exit.
*/
function phoneLayout(bar, titleBar, banner) {
	const controls = /* @__PURE__ */ new Map();
	const width = 40;
	const height = Math.min(titleBar.height - 2, 34);
	const y = titleBar.y + Math.floor((titleBar.height - height) / 2);
	const start = titleBar.x + titleBar.width - MENU_ROOM - 128;
	[
		"back",
		"play",
		"forward"
	].forEach((id, index) => {
		controls.set(id, {
			x: start + index * 44,
			y,
			width,
			height
		});
	});
	const titleCover = {
		x: start - 6,
		y: titleBar.y,
		width: titleBar.width - MENU_ROOM - (start - 6) + 4,
		height: titleBar.height
	};
	const rowHeight = Math.floor((bar.height - PAD$1) / 2);
	const top = bar.y + 3;
	const bottom = top + rowHeight + 2;
	const left = bar.x + PAD$1;
	const right = bar.x + bar.width - PAD$1;
	controls.set("prevMoment", {
		x: left,
		y: top,
		width: 44,
		height: rowHeight
	});
	controls.set("nextMoment", {
		x: left + 44 + GAP,
		y: top,
		width: 44,
		height: rowHeight
	});
	controls.set("speed", {
		x: left + 96,
		y: top,
		width: 52,
		height: rowHeight
	});
	controls.set("move", {
		x: right - 44,
		y: top,
		width: 44,
		height: rowHeight
	});
	controls.set("share", {
		x: right - 44 - GAP - 64,
		y: top,
		width: 64,
		height: rowHeight
	});
	const labelX = left + 96 + 52 + 8;
	const label = {
		x: labelX,
		y: top,
		width: Math.max(0, right - 44 - GAP - 64 - 8 - labelX),
		height: rowHeight
	};
	controls.set("exit", {
		x: right - 60,
		y: bottom,
		width: 60,
		height: rowHeight
	});
	controls.set("export", {
		x: right - 60 - GAP - 74,
		y: bottom,
		width: 74,
		height: rowHeight
	});
	controls.set("exportLog", {
		x: right - 60 - 8 - 74 - 66,
		y: bottom,
		width: 66,
		height: rowHeight
	});
	const inspectX = right - 60 - 12 - 74 - 66 - 44;
	controls.set("inspect", {
		x: inspectX,
		y: bottom,
		width: 44,
		height: rowHeight
	});
	const seekRight = inspectX - 8;
	const seek = {
		x: left,
		y: bottom,
		width: Math.max(40, seekRight - left),
		height: rowHeight
	};
	return {
		kind: "phone",
		controls,
		seek,
		track: trackOf(seek),
		label,
		shortLabel: true,
		banner,
		titleCover
	};
}
// src/scenes/replay-transport.ts
/**
* The replay transport (issue #693): the bar over the Board's action bar zone while a saved game is watched back like a
* video. Play / pause, step, previous and next round or phase, start and end, speed, a seek bar with round markers that
* is dragged or tapped, the position, Export replay, Export log and Exit. A banner above it says when the replay was
* made on another version, plays differently from some command on, or stops short.
*
* It decides nothing about the game: `ReplayHost` rebuilds each position (`replay/replay-host.ts`) and the Board draws
* it. A step publishes that command's events, so the Board animates it as it was played; a seek publishes the table
* at the new position and nothing to animate. Autoplay steps one command per interval and holds its clock while the
* previous step is still in flight, the Board is still animating, or the villain-phase walkthrough is still telling the
* phase (`BoardScene.replayIdle`).
*
* Input: Space plays and pauses, Left / Right step, Shift + them or [ ] jump a moment, Home / End, S speed, E export,
* Escape leaves. On a pad: A play / pause, LB / RB step, LT / RT moment, Y speed, X export, R3 export log, View / Start
* to the start / end, B leaves, and the d-pad or left stick scrubs (held, it repeats and speeds up). Presses fire through
* `McButton` / `onTap`; the seek bar is a drag, which seeks on press and keeps seeking as the pointer moves.
*
* Inspect table (the d-pad's down, the down arrow, or its magnifier) pauses, hides the bar and hands the keyboard and
* the pad to the table to look around it read-only (`replay/replay-inspect.ts`, #735). The bar's place then holds only
* "Back to replay" (B, Escape, Start), which brings it back.
*/
/** The overlays that own the keyboard and the pad while they are up. */
var OWNS_INPUT = [
	SCENES.settings,
	SCENES.rules,
	SCENES.controls,
	SCENES.pause,
	SCENES.inspect,
	SCENES.pileView,
	SCENES.deckLeft,
	SCENES.schemeFan,
	SCENES.teamUpInfo,
	SCENES.evidence,
	SCENES.saveData,
	SCENES.syncData,
	SCENES.unlocks
];
/** Standard-layout pad buttons, by what they do here. */
var PAD = {
	play: 0,
	exit: 1,
	export: 2,
	speed: 3,
	back: 4,
	forward: 5,
	prevMoment: 6,
	nextMoment: 7,
	start: 8,
	end: 9,
	exportLog: 11,
	/** Left stick click: moves a phone's bar between the bottom and the top. */
	move: 10,
	/** D-pad up: shares the replay as a link. */
	share: 12,
	/** D-pad down: looks around the table (#735). */
	inspect: 13,
	left: 14,
	right: 15
};
var KEYS = {
	play: "Space",
	back: "←",
	forward: "→",
	prevMoment: "[",
	nextMoment: "]",
	start: "Home",
	end: "End",
	speed: "S",
	export: "E",
	exit: "Esc",
	move: "M",
	share: "L",
	inspect: "↓",
	live: "End"
};
var PAD_OF = {
	play: PAD.play,
	back: PAD.back,
	forward: PAD.forward,
	prevMoment: PAD.prevMoment,
	nextMoment: PAD.nextMoment,
	start: PAD.start,
	end: PAD.end,
	speed: PAD.speed,
	export: PAD.export,
	exportLog: PAD.exportLog,
	exit: PAD.exit,
	move: PAD.move,
	share: PAD.share,
	inspect: PAD.inspect,
	live: PAD.end
};
var GLYPH_HEIGHT = 12;
function triangle(g, cx, cy, size, dir) {
	g.fillTriangle(cx - dir * size * .6, cy - size, cx - dir * size * .6, cy + size, cx + dir * size * .8, cy);
}
function paintIcon(g, icon, rect, color, alpha) {
	const cx = rect.x + rect.width / 2;
	const cy = rect.y + rect.height / 2 - 2;
	const s = Math.min(rect.width, rect.height) * .2;
	g.fillStyle(color, alpha);
	switch (icon) {
		case "play":
			triangle(g, cx, cy, s * 1.25, 1);
			break;
		case "pause":
			g.fillRect(cx - s * .95, cy - s * 1.1, s * .7, s * 2.2);
			g.fillRect(cx + s * .25, cy - s * 1.1, s * .7, s * 2.2);
			break;
		case "back":
			triangle(g, cx, cy, s, -1);
			break;
		case "forward":
			triangle(g, cx, cy, s, 1);
			break;
		case "prevMoment":
			triangle(g, cx - s * .7, cy, s * .85, -1);
			triangle(g, cx + s * .7, cy, s * .85, -1);
			break;
		case "nextMoment":
			triangle(g, cx - s * .7, cy, s * .85, 1);
			triangle(g, cx + s * .7, cy, s * .85, 1);
			break;
		case "up":
			g.fillTriangle(cx - s * 1.1, cy + s * .7, cx + s * 1.1, cy + s * .7, cx, cy - s * .9);
			break;
		case "down":
			g.fillTriangle(cx - s * 1.1, cy - s * .7, cx + s * 1.1, cy - s * .7, cx, cy + s * .9);
			break;
		case "start":
			g.fillRect(cx - s * 1.3, cy - s, s * .45, s * 2);
			triangle(g, cx + s * .3, cy, s, -1);
			break;
		case "end":
			g.fillRect(cx + s * .85, cy - s, s * .45, s * 2);
			triangle(g, cx - s * .3, cy, s, 1);
			break;
		case "inspect": {
			const r = s * .85;
			const lx = cx - s * .3;
			const ly = cy - s * .3;
			g.lineStyle(Math.max(2, s * .32), color, alpha).strokeCircle(lx, ly, r);
			g.lineStyle(Math.max(2.5, s * .42), color, alpha);
			g.lineBetween(lx + r * .72, ly + r * .72, lx + r * 1.9, ly + r * 1.9);
			break;
		}
	}
}
/** A control drawn as an icon: the design's own button panel with a shape in it, a pointer cursor, a tap that fires on release. */
var IconButton = class {
	#g;
	#zone;
	#rect;
	#kind;
	#icon;
	#enabled;
	#hovered = false;
	constructor(scene, rect, kind, icon, enabled, activate, id, onTip = null) {
		this.#rect = rect;
		this.#kind = kind;
		this.#icon = icon;
		this.#enabled = enabled;
		this.#g = scene.add.graphics();
		this.#zone = scene.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0, 0).setInteractive({ useHandCursor: enabled });
		this.#zone.on("pointerover", () => {
			this.#hovered = true;
			this.#paint();
			onTip?.(true);
		});
		this.#zone.on("pointerout", () => {
			this.#hovered = false;
			this.#paint();
			onTip?.(false);
		});
		onTap(this.#zone, () => enabled ? activate() : void 0, tapId("replay", rect, id));
		this.#paint();
	}
	#paint() {
		const state = !this.#enabled ? "unavailable" : this.#hovered ? "hover" : "rest";
		this.#g.clear();
		paintPanel(this.#g, this.#rect, this.#kind, state);
		const s = skin(this.#kind, state);
		paintIcon(this.#g, this.#icon, this.#rect, markColor(s.text), s.textAlpha);
	}
	destroy() {
		this.#g.destroy();
		this.#zone.destroy();
	}
};
var ReplayTransportOverlay = class extends __webpack_exports__default.Scene {
	#host = null;
	#state = null;
	/** The live game's state while one is followed (issue #876), null for an ordinary replay. */
	#live = null;
	#auto = STOPPED;
	#speed = 1;
	#busy = 0;
	#drag = null;
	#track = null;
	#layout = null;
	#drawnKey = "";
	#flash = null;
	#hints;
	#buttons = [];
	#icons = [];
	#padDown = /* @__PURE__ */ new Map();
	#scrub = {
		dir: 0,
		heldMs: 0,
		lastMs: -1
	};
	/** A direction held while looking around ended (it was walking the table): it scrubs only once let go. */
	#scrubLocked = false;
	/** Inspect table was pressed while a step or seek was still in flight: the table is handed over once it lands. */
	#inspectPending = false;
	/** False once the scene is shutting down: a request that fails because the replay closed is then no error. */
	#alive = false;
	/** A phone's bar is at the top of the screen (`view/replay-bar-pref.ts`). */
	#barOnTop = false;
	#tip = [];
	/** The replay is being uploaded for a link. */
	#sharing = false;
	/** The link of this replay once it has been uploaded: Share never uploads twice. */
	#sharedUrl = null;
	constructor() {
		super(SCENES.replayTransport);
	}
	/** What is on the board for a report (`view/issue-report.ts` `playLineOf`): a live game followed, or a replay. */
	get viewing() {
		return this.#live ? "live" : "replay";
	}
	create() {
		const host = activeReplay();
		if (!host) {
			this.scene.stop();
			return;
		}
		this.#host = host;
		this.#alive = true;
		this.#barOnTop = readBarOnTop();
		this.#tip = [];
		this.#sharing = false;
		this.#sharedUrl = null;
		this.#auto = STOPPED;
		this.#speed = 1;
		this.#busy = 0;
		this.#inspectPending = false;
		this.#drag = null;
		this.#drawnKey = "";
		this.#flash = null;
		this.#hints = new GlyphHints(this);
		this.#padDown.clear();
		this.#readPads();
		const unPosition = host.onPosition((state) => {
			this.#state = state;
			this.#draw();
		});
		this.#live = null;
		const unLive = host.onLiveState((state) => {
			this.#live = state;
			if (this.#alive) this.#draw();
		});
		const onResize = () => this.#draw();
		this.scale.on("resize", onResize, this);
		const unLanguage = onLanguageChange(() => this.#draw());
		const unInspect = onReplayInspectChange((on) => {
			if (!on) this.#scrubLocked = true;
			this.#draw();
		});
		this.input.keyboard?.on("keydown", this.#onKey, this);
		this.input.on(__webpack_exports__default.Input.Events.POINTER_MOVE, this.#onMove, this);
		this.input.on(__webpack_exports__default.Input.Events.POINTER_UP, this.#endDrag, this);
		this.input.on(__webpack_exports__default.Input.Events.POINTER_UP_OUTSIDE, this.#endDrag, this);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#alive = false;
			unPosition();
			unLive();
			unLanguage();
			unInspect();
			this.scale.off("resize", onResize, this);
			this.input.keyboard?.off("keydown", this.#onKey, this);
			this.input.off(__webpack_exports__default.Input.Events.POINTER_MOVE, this.#onMove, this);
			this.input.off(__webpack_exports__default.Input.Events.POINTER_UP, this.#endDrag, this);
			this.input.off(__webpack_exports__default.Input.Events.POINTER_UP_OUTSIDE, this.#endDrag, this);
			this.#hints.dispose();
			this.#clear();
			this.#host = null;
			delete globalThis.__mcReplayDebug;
		});
		globalThis.__mcReplayDebug = {
			state: () => ({
				position: this.#state?.position ?? 0,
				playing: this.#auto.playing,
				speed: this.#speed,
				inspecting: replayInspecting()
			}),
			rect: (id) => id === "seek" ? this.#layout?.seek ?? null : this.#layout?.controls.get(id) ?? null,
			togglePlay: () => this.#togglePlay(),
			step: (forward) => forward ? this.#stepForward() : this.#stepBack(),
			seek: (n) => this.#seek(n)
		};
		this.#draw();
	}
	update(_time, delta) {
		const host = this.#host;
		const state = this.#state;
		if (!host || !state) return;
		const board = this.#board();
		if (this.#placementKey(board) !== this.#drawnKey) this.#draw();
		this.#pollPads(delta);
		this.#handOverWhenSettled();
		const wasPlaying = this.#auto.playing;
		const waiting = this.#busy > 0 || this.#drag !== null || !(board?.replayIdle() ?? true);
		const next = tickAutoPlay(this.#auto, delta, {
			speed: this.#speed,
			waiting,
			position: state.position,
			length: state.info.length
		});
		this.#auto = next.state;
		if (next.step) this.#settle(this.#stepForward().then((moved) => !moved && this.#stop()));
		if (wasPlaying !== this.#auto.playing) this.#draw();
	}
	/** Hands the table the keyboard and the pad for Inspect table once no step, seek or drag is in flight. */
	#handOverWhenSettled() {
		if (!this.#inspectPending || this.#busy > 0 || this.#drag !== null) return;
		this.#inspectPending = false;
		setReplayInspecting(true, this.game.loop.frame);
	}
	/** Swallows what a request that outlived its replay throws; any other failure is logged, never unhandled. */
	#settle(job) {
		job.catch((cause) => {
			if (this.#alive && activeReplay() === this.#host) console.warn("replay", cause);
		});
	}
	/** The bar's rect and the title bar's, as the board has them now: what a redraw is keyed on. */
	#placementKey(board) {
		const title = board?.replayTitleBar() ?? null;
		const bar = board?.replayBarRect(title !== null && this.#barOnTop) ?? null;
		const of = (rect) => rect ? `${rect.x},${rect.y},${rect.width},${rect.height}` : "-";
		return `${of(bar)}|${of(title)}|${this.#barOnTop}`;
	}
	#board() {
		return this.scene.isActive(SCENES.board) ? this.scene.get(SCENES.board) : null;
	}
	#stop() {
		if (!this.#auto.playing) return;
		this.#auto = STOPPED;
		this.#draw();
	}
	#togglePlay() {
		this.#inspectPending = false;
		const state = this.#state;
		if (!state) return;
		if (this.#auto.playing) {
			this.#stop();
			return;
		}
		if (playFrom(state.position, state.info.length).restart) this.#settle(this.#seek(0));
		this.#auto = {
			playing: true,
			elapsedMs: stepDelayMs(this.#speed)
		};
		this.#draw();
	}
	async #run(job) {
		this.#busy += 1;
		try {
			return await job();
		} finally {
			this.#busy -= 1;
		}
	}
	async #stepForward() {
		const host = this.#host;
		return host ? this.#run(() => host.step()) : false;
	}
	async #stepBack() {
		const host = this.#host;
		if (!host) return false;
		return this.#run(() => host.stepBack());
	}
	async #seek(n) {
		const host = this.#host;
		if (host) await this.#run(() => host.seek(n));
	}
	#jumpMoment(direction) {
		const state = this.#state;
		if (!state) return;
		const { moments, length } = state.info;
		this.#settle(this.#seek(direction > 0 ? nextMoment(moments, state.position, length) : previousMoment(moments, state.position)));
	}
	#cycleSpeed() {
		this.#speed = nextSpeed(this.#speed);
		this.#draw();
	}
	#say(text, ms = 4e3) {
		this.#flash = text;
		this.#draw();
		this.time.delayedCall(ms, () => {
			if (this.#flash !== text) return;
			this.#flash = null;
			this.#draw();
		});
	}
	async #export(kind) {
		const host = this.#host;
		if (!host) return;
		try {
			if (kind === "replay") {
				const { bytes, name } = await host.exportFile();
				await deliverReplayFile(bytes, name);
			} else {
				const { text, name } = await host.exportLog();
				await deliverGameLog(text, name);
			}
		} catch (cause) {
			if (isAbort(cause)) return;
			console.warn("replay export failed", cause);
			this.#say(t("replay.exportFailed"));
		}
	}
	#exit() {
		this.#auto = STOPPED;
		exitReplay(this);
	}
	#act(control) {
		const state = this.#state;
		switch (control) {
			case "play":
				this.#togglePlay();
				break;
			case "back":
				this.#stop();
				this.#settle(this.#stepBack());
				break;
			case "forward":
				this.#stop();
				this.#settle(this.#stepForward());
				break;
			case "prevMoment":
				this.#stop();
				this.#jumpMoment(-1);
				break;
			case "nextMoment":
				this.#stop();
				this.#jumpMoment(1);
				break;
			case "start":
				this.#stop();
				this.#settle(this.#seek(0));
				break;
			case "end":
			case "live":
				this.#stop();
				if (state) this.#settle(this.#seek(state.info.length));
				break;
			case "speed":
				this.#cycleSpeed();
				break;
			case "export":
				this.#settle(this.#export("replay"));
				break;
			case "exportLog":
				this.#settle(this.#export("log"));
				break;
			case "exit":
				this.#exit();
				break;
			case "share":
				this.#settle(this.#share());
				break;
			case "inspect":
				this.#stop();
				this.#inspectPending = true;
				this.#handOverWhenSettled();
				break;
			case "move":
				if (this.#layout?.kind !== "phone") break;
				this.#barOnTop = !this.#barOnTop;
				writeBarOnTop(this.#barOnTop);
				this.#draw();
		}
	}
	/**
	* Share link: uploads the replay, then hands the link to the system's share sheet where there is one, else copies it
	* and says so in the banner (`replay/replay-share.ts`).
	*/
	async #share() {
		const host = this.#host;
		if (!host || this.#sharing) return;
		if (this.#sharedUrl) {
			await this.#deliverLink(this.#sharedUrl);
			return;
		}
		this.#sharing = true;
		this.#draw();
		let url = null;
		try {
			const { bytes } = await host.exportFile();
			const shared = await shareLinkOf(bytes, detectPlatform() !== "web");
			if (!shared.ok) {
				this.#say(t(shareFailureKey(shared.failure)));
				return;
			}
			url = shared.url;
			this.#sharedUrl = url;
		} catch (cause) {
			if (isAbort(cause) || !this.#alive) return;
			console.warn("replay share failed", cause);
			this.#say(t("replay.link.offline"));
			return;
		} finally {
			this.#sharing = false;
			if (this.#alive) this.#draw();
		}
		if (url && this.#alive) await this.#deliverLink(url);
	}
	/** Hands a link out; a link nothing would take goes in the banner to read, and Share tries again with it. */
	async #deliverLink(url) {
		const delivered = await deliverReplayLink(url, t("replay.title"));
		if (!this.#alive) return;
		if (delivered === "copied") this.#say(t("replay.link.copied"));
		else if (delivered === "manual") this.#say(`${t("replay.link.manual")} ${url}`, 3e4);
	}
	#blocked() {
		return OWNS_INPUT.some((key) => this.scene.isActive(key));
	}
	/** The villain-phase walkthrough takes Escape (it skips) and Enter before the transport does. */
	#walkthroughOwns(code) {
		return this.scene.isActive(SCENES.villainPhase) && (code === "Escape" || code === "Enter");
	}
	/**
	* While the table is being looked around the keys and the pad are the Board's; and in the frame that ended it, the
	* press that ended it (Escape, B) is the Board's too, not also a press here.
	*/
	#lookingAround() {
		return replayInspecting() || replayInspectChangedIn(this.game.loop.frame);
	}
	#onKey(event) {
		if (this.#lookingAround()) return;
		if (this.#blocked() || this.#walkthroughOwns(event.code) || event.ctrlKey || event.metaKey || event.altKey) return;
		const control = (() => {
			switch (event.code) {
				case "Space": return "play";
				case "ArrowLeft": return event.shiftKey ? "prevMoment" : "back";
				case "ArrowRight": return event.shiftKey ? "nextMoment" : "forward";
				case "BracketLeft": return "prevMoment";
				case "BracketRight": return "nextMoment";
				case "Home": return "start";
				case "End": return "end";
				case "KeyS": return "speed";
				case "KeyE": return "export";
				case "KeyL": return "share";
				case "KeyM": return "move";
				case "ArrowDown": return this.scene.isActive(SCENES.villainPhase) ? null : "inspect";
				case "Escape": return "exit";
				default: return null;
			}
		})();
		if (!control) return;
		event.preventDefault();
		if (event.repeat && control !== "back" && control !== "forward") return;
		this.#act(control);
	}
	#readPads() {
		const pads = globalThis.navigator?.getGamepads?.() ?? [];
		const out = [];
		for (const pad of pads) {
			if (!pad?.connected || !padLayoutUsableHere(pad.mapping)) continue;
			out.push({
				index: pad.index,
				pad
			});
			this.#padDown.set(pad.index, pad.buttons.map((button) => button.pressed || button.value > .5));
		}
		return out;
	}
	#pollPads(delta) {
		const blocked = this.#blocked();
		const before = new Map(this.#padDown);
		let dir = 0;
		for (const { index, pad } of this.#readPads()) {
			const was = before.get(index) ?? [];
			const now = this.#padDown.get(index) ?? [];
			const edge = (button) => now[button] === true && was[button] !== true;
			if (blocked || this.scene.isActive(SCENES.villainPhase) || this.#lookingAround()) continue;
			if (edge(PAD.inspect)) {
				this.#act("inspect");
				continue;
			}
			if (edge(PAD.play)) this.#act("play");
			if (edge(PAD.exit)) this.#act("exit");
			if (edge(PAD.move)) this.#act("move");
			if (edge(PAD.share)) this.#act("share");
			if (edge(PAD.export)) this.#act("export");
			if (edge(PAD.exportLog)) this.#act("exportLog");
			if (edge(PAD.speed)) this.#act("speed");
			if (edge(PAD.back)) this.#act("back");
			if (edge(PAD.forward)) this.#act("forward");
			if (edge(PAD.prevMoment)) this.#act("prevMoment");
			if (edge(PAD.nextMoment)) this.#act("nextMoment");
			if (edge(PAD.start)) this.#act("start");
			if (edge(PAD.end)) this.#act("end");
			const stick = pad.axes[0] ?? 0;
			if (now[PAD.left] === true || stick < -.5) dir = -1;
			else if (now[PAD.right] === true || stick > .5) dir = 1;
		}
		if (dir === 0 && !this.#lookingAround()) this.#scrubLocked = false;
		this.#scrubBy(this.#scrubLocked ? 0 : dir, delta);
	}
	/** The d-pad / left stick: held, it moves the position a step at a time and then faster, never a page. */
	#scrubBy(dir, delta) {
		const state = this.#state;
		if (dir === 0 || !state) {
			this.#scrub = {
				dir: 0,
				heldMs: 0,
				lastMs: -1
			};
			return;
		}
		if (dir !== this.#scrub.dir) this.#scrub = {
			dir,
			heldMs: 0,
			lastMs: -1
		};
		else this.#scrub.heldMs += delta;
		const steps = scrubSteps(this.#scrub.heldMs, this.#scrub.lastMs);
		if (steps === 0) return;
		this.#scrub.lastMs = this.#scrub.heldMs;
		this.#stop();
		const target = Math.max(0, Math.min(state.info.length, state.position + dir * steps));
		if (target !== state.position) this.#settle(this.#seek(target));
	}
	#beginDrag(pointer) {
		const track = this.#track;
		const state = this.#state;
		if (!track || !state) return;
		this.#stop();
		this.#drag = {
			pointerId: pointer.id,
			position: state.position
		};
		this.#dragTo(pointer.x);
	}
	#onMove(pointer) {
		if (this.#drag && pointer.id === this.#drag.pointerId) this.#dragTo(pointer.x);
	}
	#dragTo(x) {
		const track = this.#track;
		const state = this.#state;
		const drag = this.#drag;
		if (!track || !state || !drag) return;
		const position = positionAtX(x, track.x, track.width, state.info.length);
		if (position === drag.position && position === state.position) return;
		drag.position = position;
		this.#settle(this.#seek(position));
		this.#draw();
	}
	#endDrag(pointer) {
		if (!this.#drag || pointer.id !== this.#drag.pointerId) return;
		this.#drag = null;
		this.#draw();
	}
	#clear() {
		for (const button of this.#buttons) button.destroy();
		for (const icon of this.#icons) icon.destroy();
		this.#buttons = [];
		this.#icons = [];
	}
	#glyphs(control) {
		return (set, snapshot) => {
			if (set === "keyboard") {
				const key = KEYS[control];
				return key ? [{
					kind: "key",
					label: key,
					name: t("replay.keyName", { key })
				}] : null;
			}
			const glyph = padButtonGlyph(PAD_OF[control], snapshot.state, snapshot.settings);
			return glyph ? [glyph] : null;
		};
	}
	/** A glyph on the control: along its bottom edge for an icon, over its top edge for a word (which fills the middle). */
	#hint(control, rect, onTop = false) {
		this.#hints.custom(this.#glyphs(control), GLYPH_HEIGHT, ({ width, height }) => ({
			x: rect.x + (rect.width - width) / 2,
			y: onTop ? rect.y : rect.y + rect.height - height / 2 - 1
		}), { ground: "ink" });
	}
	#draw() {
		const host = this.#host;
		const state = this.#state;
		this.#clear();
		destroyChildren(this);
		this.#hints.reset();
		const board = this.#board();
		this.#tip = [];
		const titleBar = board?.replayTitleBar() ?? null;
		const onTop = titleBar !== null && this.#barOnTop;
		board?.setReplayBarTop(onTop);
		const bar = board?.replayBarRect(onTop) ?? null;
		this.#drawnKey = this.#placementKey(board);
		if (!host || !state || !bar) return;
		const { info } = state;
		if (replayInspecting()) {
			this.#layout = null;
			this.#track = null;
			this.#drawLookingAround(bar, onTop);
			return;
		}
		const layout = transportLayout(bar, {
			titleBar,
			onTop,
			...onTop ? { bannerHeight: 42 } : {},
			...this.#live && !this.#live.over ? { live: true } : {}
		});
		this.#layout = layout;
		this.#track = layout.track;
		const ground = this.add.graphics();
		ground.fillStyle(surface.ink.hex, 1).fillRect(bar.x, bar.y, bar.width, bar.height);
		ground.fillStyle(surface.paperOnInk.hex, .35).fillRect(bar.x, onTop ? bar.y + bar.height - 1 : bar.y, bar.width, 1);
		if (layout.titleCover) {
			const cover = layout.titleCover;
			ground.fillStyle(surface.ink.hex, 1).fillRect(cover.x, cover.y, cover.width, cover.height);
			this.#swallow(cover);
		}
		const whole = onTop ? {
			...bar,
			height: bar.height + layout.banner.height
		} : bar;
		if (onTop) ground.fillStyle(surface.ink.hex, 1).fillRect(whole.x, whole.y, whole.width, whole.height);
		this.#swallow(whole);
		this.#drawBanner(layout, info, onTop);
		this.#drawSeek(layout, state);
		const shown = this.#drag?.position ?? state.position;
		const round = roundAt(info.moments, shown, 1);
		const label = t(layout.shortLabel ? "replay.positionShort" : "replay.position", {
			round,
			at: shown,
			total: info.length
		});
		const text = this.add.text(layout.label.x + layout.label.width / 2, layout.label.y + layout.label.height / 2, label, textStyle({
			...typeRole.menuButton,
			size: layout.shortLabel ? 13 : 15
		}, surface.paperOnInk.hex)).setOrigin(.5, .5);
		fitTight(text, layout.label.width, layout.shortLabel ? 13 : 15);
		const playing = this.#auto.playing;
		const atStart = state.position <= 0;
		const atEnd = state.position >= info.length;
		const icon = (control, glyph, enabled, kind = "onInk") => {
			const rect = layout.controls.get(control);
			if (!rect) return;
			this.#icons.push(new IconButton(this, rect, kind, glyph, enabled, () => this.#act(control), control, (over) => this.#showTip(over ? rect : null, this.#nameOf(control))));
			this.#hint(control, rect);
		};
		icon("start", "start", !atStart);
		icon("prevMoment", "prevMoment", !atStart);
		icon("back", "back", !atStart);
		icon("play", playing ? "pause" : "play", info.length > 0, "primary");
		icon("forward", "forward", !atEnd);
		icon("nextMoment", "nextMoment", !atEnd);
		icon("end", "end", !atEnd);
		icon("move", onTop ? "down" : "up", true);
		icon("inspect", "inspect", true);
		const word = (control, labelText, kind = "onInk", wrap = false) => {
			const rect = layout.controls.get(control);
			if (!rect) return;
			this.#buttons.push(new McButton(this, {
				kind,
				label: labelText,
				type: {
					...typeRole.label,
					size: 12
				},
				rect,
				wrap,
				enabled: control !== "share" || !this.#sharing,
				onClick: () => this.#act(control),
				...control === "speed" ? { onHover: (over) => this.#showTip(over ? rect : null, this.#nameOf(control)) } : {}
			}));
			this.#hint(control, rect, true);
		};
		word("speed", `${this.#speed}×`);
		const narrow = layout.kind !== "row" || layout.shortLabel;
		word("share", this.#sharing ? t("replay.link.sharing") : t("replay.share"), "onInk", true);
		word("exportLog", t("replay.exportLog"), "onInk", true);
		this.#drawLiveButton(layout, state);
		word("export", narrow ? t("replay.exportShort") : t("replay.export"), "onInk", true);
		word("exit", t("replay.exit"));
	}
	/**
	* Looking around the table (#735): the bar's controls are gone, and its place holds only "Back to replay" and a line
	* saying the table is only being looked at. The table above takes the keyboard and the pad.
	*/
	#drawLookingAround(bar, onTop) {
		const ground = this.add.graphics();
		ground.fillStyle(surface.ink.hex, 1).fillRect(bar.x, bar.y, bar.width, bar.height);
		ground.fillStyle(surface.paperOnInk.hex, .35).fillRect(bar.x, onTop ? bar.y + bar.height - 1 : bar.y, bar.width, 1);
		this.#swallow(bar);
		const height = Math.min(40, bar.height - 12);
		const width = Math.min(150, Math.max(110, bar.width * .3));
		const rect = {
			x: bar.x + 8,
			y: bar.y + Math.floor((bar.height - height) / 2),
			width,
			height
		};
		this.#buttons.push(new McButton(this, {
			kind: "primary",
			label: t("replay.backToReplay"),
			type: {
				...typeRole.label,
				size: 13
			},
			rect,
			wrap: true,
			onClick: () => setReplayInspecting(false, this.game.loop.frame)
		}));
		this.#hints.custom((set, snapshot) => {
			if (set === "keyboard") return [{
				kind: "key",
				label: "Esc",
				name: t("replay.keyName", { key: "Esc" })
			}];
			const glyph = padButtonGlyph(PAD.exit, snapshot.state, snapshot.settings);
			return glyph ? [glyph] : null;
		}, GLYPH_HEIGHT, ({ width: w }) => ({
			x: rect.x + (rect.width - w) / 2,
			y: rect.y
		}), { ground: "ink" });
		const textX = rect.x + rect.width + 12;
		const note = this.add.text(textX, bar.y + bar.height / 2, t("replay.lookingAround"), textStyle({
			...typeRole.rowTitle,
			size: 13
		}, surface.paperOnInk.hex)).setOrigin(0, .5).setWordWrapWidth(Math.max(40, bar.x + bar.width - 8 - textX), true);
		if (note.height > bar.height - 4) note.setFontSize(11);
	}
	/**
	* A live game's way back to the newest move (#876), in Export log's place on the bar: lit while the viewer is behind
	* it, greyed while they are at it. Words (and the bar's own seek position), so nothing rests on colour.
	*/
	#drawLiveButton(layout, state) {
		const rect = layout.controls.get("live");
		if (!rect) return;
		const behind = state.position < state.info.length;
		this.#buttons.push(new McButton(this, {
			kind: behind ? "primary" : "onInk",
			label: t("watch.liveButton"),
			type: {
				...typeRole.label,
				size: 12
			},
			rect,
			wrap: true,
			enabled: behind,
			onClick: () => this.#act("live"),
			onHover: (over) => this.#showTip(over ? rect : null, t("watch.goLiveTip"))
		}));
		this.#hint("live", rect, true);
	}
	/** What an icon control is called: its tooltip on a desktop, where a pointer hovers. */
	#nameOf(control) {
		switch (control) {
			case "play": return t(this.#auto.playing ? "replay.pause" : "replay.play");
			case "back": return t("replay.stepBack");
			case "forward": return t("replay.stepForward");
			case "prevMoment": return t("replay.prevMoment");
			case "nextMoment": return t("replay.nextMoment");
			case "start": return t("replay.toStart");
			case "end": return t("replay.toEnd");
			case "speed": return t("replay.speed", { speed: this.#speed });
			case "move": return t(this.#barOnTop ? "replay.moveBarBottom" : "replay.moveBarTop");
			case "share": return t("replay.share");
			case "export": return t("replay.export");
			case "exportLog": return t("replay.exportLog");
			case "live": return t("watch.goLiveTip");
			case "exit": return t("replay.exit");
			case "inspect": return t("replay.inspect");
		}
	}
	/** A small label by `rect` (above it, or below near the top of the screen); null takes it away. */
	#showTip(rect, text) {
		for (const object of this.#tip) object.destroy();
		this.#tip = [];
		if (!rect) return;
		const label = this.add.text(0, 0, text, textStyle({
			...typeRole.rowTitle,
			size: 12
		}, surface.ink.hex)).setOrigin(.5, .5);
		const width = Math.min(label.width + 16, this.scale.gameSize.width - 8);
		const height = label.height + 8;
		const below = rect.y < 40;
		const x = Math.max(4, Math.min(this.scale.gameSize.width - width - 4, rect.x + rect.width / 2 - width / 2));
		const y = below ? rect.y + rect.height + 4 : rect.y - height - 4;
		const box = this.add.graphics();
		box.fillStyle(surface.paper.hex, 1).fillRect(x, y, width, height);
		box.lineStyle(1, surface.ink.hex, 1).strokeRect(x, y, width, height);
		box.setDepth(1e3);
		label.setPosition(x + width / 2, y + height / 2).setDepth(1001);
		this.#tip = [box, label];
	}
	/** A zone over `rect` that takes every press, so the table under it gets none. */
	#swallow(rect) {
		this.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0, 0).setInteractive();
	}
	#drawBanner(layout, info, onTop) {
		const banner = bannerOf(info);
		const message = this.#flash ? this.#flash : banner ? t(banner.kind === "failure" ? "replay.banner.failure" : banner.kind === "diverged" ? "replay.banner.diverged" : banner.kind === "divergedSetup" ? "replay.banner.divergedSetup" : "replay.banner.otherBuild", { n: banner.n }) : seatNoteFor(this.#host);
		if (!message) return;
		const rect = layout.banner;
		const wide = rect.width >= 640;
		const base = onTop ? rect.height : wide ? rect.height : rect.height * 2 - 2;
		const label = this.add.text(rect.x + 8, 0, message, textStyle({
			...typeRole.rowTitle,
			size: 12
		}, surface.inkOnHue.hex)).setOrigin(0, .5).setWordWrapWidth(rect.width - 16, true);
		if (wide && !this.#flash) fitTight(label, rect.width - 16, 12);
		const height = Math.max(base, Math.ceil(label.height) + 8);
		const strip = {
			x: rect.x,
			y: onTop ? rect.y : rect.y + rect.height - height,
			width: rect.width,
			height
		};
		const g = this.add.graphics();
		g.fillStyle(15904798, 1).fillRect(strip.x, strip.y, strip.width, strip.height);
		this.children.moveTo(g, this.children.getIndex(label));
		label.setY(strip.y + strip.height / 2);
		this.#swallow(strip);
	}
	#drawSeek(layout, state) {
		const { info } = state;
		const track = layout.track;
		const fraction = fractionOf(this.#drag?.position ?? state.position, info.length);
		const g = this.add.graphics();
		g.fillStyle(surface.paperOnInk.hex, .28).fillRect(track.x, track.y, track.width, track.height);
		g.fillStyle(accent.heroRed.hex, 1).fillRect(track.x, track.y, Math.round(track.width * fraction), track.height);
		const midY = track.y + track.height / 2;
		for (const marker of seekMarkers(info.moments, info.length)) {
			const x = Math.round(track.x + track.width * marker.fraction);
			const half = marker.major ? track.height / 2 + 6 : track.height / 2 + 2;
			g.fillStyle(surface.paperOnInk.hex, marker.major ? .95 : .55).fillRect(x - 1, midY - half, 2, half * 2);
		}
		const thumbX = Math.round(track.x + track.width * fraction);
		g.fillStyle(surface.paperOnInk.hex, 1).fillCircle(thumbX, midY, 9);
		g.lineStyle(3, accent.heroRed.hex, 1).strokeCircle(thumbX, midY, 9);
		const zone = this.add.zone(layout.seek.x, layout.seek.y, layout.seek.width, layout.seek.height).setOrigin(0, 0).setInteractive({ useHandCursor: true });
		zone.on("pointerdown", (pointer) => this.#beginDrag(pointer));
		zone.on("pointerover", () => this.#showTip(this.#drag ? null : layout.seek, t("replay.seekBar")));
		zone.on("pointerout", () => this.#showTip(null, ""));
	}
};
export { ReplayTransportOverlay as t };
