import { M as preferredCardLanguage } from "./art-source-BkYxbMUr.js";
import { i as t } from "./translate-7QrPtBxA.js";
/** An online name as it is kept: control characters and runs of spaces collapsed, trimmed, cut to the cap. */
function cleanOnlineName(name) {
	return Array.from(name, (ch) => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127 ? " " : ch).join("").replace(/\s+/g, " ").trim().slice(0, 24).trim();
}
/** A stored or dragged music volume brought into range and to a whole percent. */
function clampMusicVolume(volume) {
	if (!Number.isFinite(volume)) return 100;
	return Math.round(Math.min(100, Math.max(0, volume)));
}
/** A stored or dragged hint size brought into range and to a step of 5. */
function clampGlyphSize(percent) {
	if (!Number.isFinite(percent)) return 130;
	const stepped = Math.round(percent / 5) * 5;
	return Math.min(200, Math.max(75, stepped));
}
/**
* How far Undo reaches (issue #791, the owner 2026-11-17): past the start of your turn, a draw, a reveal or a random pick
* without asking ("allow"), only after the "This game won't count" warning ("warn"), or never ("off": Undo keeps to
* your own moves this turn that revealed nothing). Either way past that line marks the game adjusted. Defaults to off
* (BluefireF5ran and the owner, 2026-11-19): a player who never asked for it should never find a game stopped counting;
* turning it on asks first (`cheatUnlockWarningOf`).
*/
var UNDO_PAST_TURN_VALUES = [
	"allow",
	"warn",
	"off"
];
var DECK_SIGNATURE_CARDS_VALUES = [
	"free",
	"standard",
	"hidden"
];
/** Which deck list the Decks screen opens on (#755): every list at once (as it has always opened), one of the three, or the one left open last. */
var DECK_LIST_ON_OPEN_VALUES = [
	"all",
	"precon",
	"build",
	"community",
	"last"
];
var ACHIEVEMENT_POPUP_TIME_VALUES = [
	"off",
	"3s",
	"5s",
	"8s",
	"10s"
];
/** Milliseconds an achievement popup holds for a `achievementPopupTime`; 0 for "off". */
function achievementPopupHoldMs(time) {
	return time === "off" ? 0 : Number.parseInt(time, 10) * 1e3;
}
var HERO_ART_VALUES = [
	"game",
	"card",
	"promo"
];
var ACHIEVEMENT_POPUP_SIZE_VALUES = [
	"small",
	"medium",
	"large"
];
/** The scale an `achievementPopupSize` draws the popup at: medium is the size it was designed at. */
function achievementPopupScale(size) {
	return size === "small" ? .8 : size === "large" ? 1.3 : 1;
}
var ACHIEVEMENT_POPUP_PLACE_VALUES = [
	"titleBar",
	"top",
	"middle",
	"bottom"
];
var RENDER_SCALE_VALUES = [
	"native",
	"2x",
	"1.5x",
	"1x"
];
/** The device pixels per CSS pixel a `renderScale` draws at on a screen of this density. */
function renderScaleFactorOf(choice, devicePixelRatio) {
	const native = Math.min(4, Math.max(1, devicePixelRatio || 1));
	return choice === "native" ? native : Math.min(native, Number.parseFloat(choice));
}
var COUCH_MODE_VALUES = [
	"off",
	"125%",
	"150%",
	"175%",
	"200%",
	"250%",
	"300%"
];
/** The factor a `couchMode` stands for: 1 for "off", 1.5 for "150%". */
function couchModeFactor(mode) {
	return mode === "off" ? 1 : Number.parseInt(mode, 10) / 100;
}
var FRAME_RATE_VALUES = [
	"screen",
	"60",
	"30"
];
/** The game loop's fps limit for a `frameRate`: 0 for none. */
function fpsLimitOf(rate) {
	return rate === "screen" ? 0 : Number(rate);
}
var DISPLAY_MODE_VALUES = [
	"windowed",
	"borderless",
	"fullscreen"
];
/** The width and height a `Resolution` names; null for "native" or anything malformed. */
function resolutionPixelsOf(size) {
	const match = /^(\d{3,5})x(\d{3,5})$/.exec(size);
	if (match === null) return null;
	return {
		width: Number(match[1]),
		height: Number(match[2])
	};
}
var CAMPAIGN_FADE_COLOR_VALUES = [
	"grey",
	"blue",
	"red",
	"purple",
	"green"
];
var SCHEME_FAN_BACKGROUND_VALUES = [
	"0",
	"25",
	"50",
	"75",
	"100"
];
/** The scheme fan's paper as an alpha, 0 to 1. */
function schemeFanBackgroundAlpha(value) {
	return Number(value) / 100;
}
var THREAT_METER_STYLE_VALUES = [
	"box",
	"tall",
	"beside",
	"outline"
];
var PLAY_AREA_ORDER_VALUES = [
	"played",
	"type",
	"cost",
	"name"
];
var FIRST_PLAYER_TOKEN_MOTION_VALUES = [
	"toss",
	"slide",
	"bounce",
	"spin",
	"instant"
];
var CARD_SIZE_VALUES = [
	"standard",
	"same",
	"large",
	"xlarge"
];
/**
* How much larger than a desktop a screen of this size already draws nothing: the factor that brings its cards up to
* a desktop card's size. A phone's slots run about two thirds of a desktop's, a tablet's about four fifths.
*/
function sameSizeFactor(width, height) {
	const short = Math.min(width, height);
	const long = Math.max(width, height);
	if (short < 500) return 1.5;
	if (long < 1280) return 1.25;
	return 1;
}
/**
* The multiplier a `cardSize` stands for on a screen of this size (CSS px, the game's own size): 1 for Fit to screen,
* the screen's own `sameSizeFactor` for Same size everywhere, 1.25 and 1.5 for Large and Extra large.
*/
function cardSizeFactor(size, width = globalThis.innerWidth ?? 1440, height = globalThis.innerHeight ?? 900) {
	switch (size) {
		case "xlarge": return 1.5;
		case "large": return 1.25;
		case "same": return sameSizeFactor(width, height);
		default: return 1;
	}
}
var CARD_HOVER_SCALE_VALUES = [
	"off",
	"1.5x",
	"2x",
	"2.5x",
	"3x",
	"4x"
];
/** The size multiplier a `cardHoverScale` stands for; null for "off". */
function cardHoverFactor(scale) {
	return scale === "off" ? null : Number.parseFloat(scale);
}
var INSPECT_CARD_VALUES = ["large", "sideBySide"];
var VILLAIN_AUTO_ADVANCE_VALUES = [
	"off",
	"afterPause",
	"on"
];
var VILLAIN_BEAT_SPEED_VALUES = [
	"slow",
	"normal",
	"fast"
];
var FLIP_ENCOUNTER_SPEED_VALUES = [
	"slow",
	"normal",
	"off"
];
/** Milliseconds the facedown encounter card takes to turn over; 0 turns it at once (the press still stops on each card). */
function flipDurationMs(speed) {
	switch (speed) {
		case "slow": return 1e3;
		case "normal": return 500;
		case "off": return 0;
	}
}
/** How long the villain-phase recap stays before closing itself under `villainAutoAdvance: "afterPause"`. */
var VILLAIN_RECAP_PAUSE_MS = 6e3;
/** Milliseconds each villain-phase step stays up while the phase runs on its own, for a `villainBeatSpeed`. */
function villainBeatIntervalMs(speed) {
	switch (speed) {
		case "slow": return 900;
		case "normal": return 550;
		case "fast": return 320;
	}
}
/** The engine's table rules a new game is created with, from these settings; undefined when none is on (a game's setup then reads exactly as before the option existed). */
function tableRulesOf(settings) {
	return settings.sameNameHeroAllyConflict ? { sameNameHeroAllyConflict: true } : void 0;
}
/**
* The settings a player who changed nothing gets on this device. Power saving mode turns reduced motion on, text down
* to 1x and the frame rate down to 30 fps while it lasts; a player who set either themselves keeps their own choice (`resolveSettings`).
*/
function defaultSettings(device = {}) {
	const prefersReduced = typeof globalThis.matchMedia === "function" && globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
	const powerSaving = device.powerSaving === true;
	return {
		reducedMotion: prefersReduced || powerSaving,
		textResolution: powerSaving ? 1 : Math.min(2, Math.max(1, globalThis.devicePixelRatio || 1, couchModeFactor(device.couchMode ?? "off"))),
		largeCardText: false,
		darkMode: false,
		customPlacement: "bottom",
		customUnlocked: true,
		sound: true,
		musicShuffle: false,
		musicVolume: 100,
		effectsVolume: 100,
		confirmBeforeEndTurn: true,
		deckSignatureCards: "free",
		deckCopyLimits: false,
		allowExtraModularSets: false,
		undoPastTurn: "off",
		allowManualAdjust: false,
		deckListOnOpen: "all",
		showPreconDecks: true,
		notOfferedNotices: true,
		deckCountsHero: true,
		deckCountsEncounter: false,
		deckBoostAverage: false,
		sameNameHeroAllyConflict: true,
		villainAutoAdvance: "off",
		holdEncounterCards: true,
		discordPresence: true,
		liveWatch: false,
		onlineName: "",
		flipEncounterCards: true,
		flipEncounterSpeed: "normal",
		villainBeatSpeed: "normal",
		villainDockTable: true,
		cardHoverScale: "2.5x",
		cardSize: "standard",
		largeSchemes: false,
		schemeStack: false,
		schemeFanBackground: "0",
		threatMeterStyle: "box",
		playAreaOrder: "played",
		inspectCard: "large",
		hoverHeroCard: true,
		hoverVillainCard: true,
		ultronDroneArt: true,
		fadedCampaignArt: true,
		campaignFadeColor: "grey",
		promoArt: [],
		promoArtOn: true,
		heroArt: "game",
		firstPlayerTokenMotion: "toss",
		displayMode: "windowed",
		resolution: "native",
		powerSavingAdjust: true,
		renderScale: device.screen?.renderScale ?? "native",
		couchMode: "off",
		frameRate: powerSaving ? "30" : device.screen?.frameRate ?? "screen",
		achievementPopupTime: "5s",
		achievementPopupPlace: "titleBar",
		achievementPopupSize: "small",
		cardLanguage: preferredCardLanguage(globalThis.navigator?.languages ?? []),
		padGlyphFamily: "auto",
		nintendoLayout: true,
		keyboardHand: "left",
		inputGlyphs: true,
		glyphSource: "auto",
		glyphSize: 130
	};
}
// src/view/input-mode.ts
var INITIAL_INPUT_MODE = {
	mode: null,
	pad: null,
	mouseMoving: false
};
function nextInputMode(state, event) {
	switch (event.kind) {
		case "key": return {
			...state,
			mode: "keyboard",
			mouseMoving: false
		};
		case "mouseMove": return {
			...state,
			mode: "keyboard",
			mouseMoving: true
		};
		case "mouseRest": return state.mouseMoving ? {
			...state,
			mouseMoving: false
		} : state;
		case "touch": return {
			...state,
			mode: "touch",
			mouseMoving: false
		};
		case "pad": return {
			...state,
			mode: "pad",
			pad: event.pad,
			mouseMoving: false
		};
	}
}
var GLYPH_SOURCE_VALUES = [
	"auto",
	"pad",
	"keyboard"
];
/**
* Which glyph set to draw, or null for none: the setting is off, or touch, or (auto only) no keyboard or pad input yet.
* A pinned source shows its set whatever was pressed last: under Steam's Desktop layout a pad's buttons arrive as keys.
*/
function glyphSetOf(state, glyphsOn, source = "auto") {
	if (!glyphsOn || state.mode === "touch") return null;
	if (source !== "auto") return source;
	return state.mode === "keyboard" || state.mode === "pad" ? state.mode : null;
}
/** Whether the glyphs are drawn expanded (true) or collapsed while the mouse moves (false). */
function glyphsExpanded(state) {
	return !state.mouseMoving;
}
// src/view/key-labels.ts
/**
* Key cap labels by the user's keyboard layout. Shortcuts match by physical position (`KeyboardEvent.code`), so on AZERTY
* the key under the left hand's W is printed Z; where the browser exposes the layout (`navigator.keyboard.getLayoutMap()`,
* Chromium) the glyph says what is printed, otherwise it falls back to the QWERTY label.
*/
var layout = null;
var requested = false;
/** Reads the layout once, in the background; glyphs built after it resolves use it. Safe to call anywhere. */
function primeKeyLabels() {
	if (requested) return;
	requested = true;
	(globalThis.navigator?.keyboard)?.getLayoutMap?.().then((map) => {
		layout = map;
	}).catch(() => void 0);
}
/** The printed letter for a `Key*` code under the user's layout, or null (fall back to the QWERTY cap). */
function keyLabelOfCode(code) {
	primeKeyLabels();
	if (!layout || !/^Key[A-Z]$/.test(code)) return null;
	const printed = layout.get(code);
	return printed && /^[a-zA-Z]$/.test(printed) ? printed.toUpperCase() : null;
}
// src/view/input-shortcuts.ts
var KEYBOARD_HAND_VALUES = ["left", "right"];
/** The View or Act shortcut of seat `index` (0-based, seat order), or null past the fourth seat. */
function seatShortcutId(prefix, index) {
	if (!Number.isInteger(index) || index < 0 || index >= 4) return null;
	return `${prefix}${index + 1}`;
}
var CAP_OF_CODE = {
	Space: "Space",
	Enter: "Enter",
	Escape: "Esc",
	ArrowUp: "↑",
	ArrowDown: "↓",
	ArrowLeft: "←",
	ArrowRight: "→",
	Comma: ",",
	Period: ".",
	Slash: "/",
	Semicolon: ";",
	BracketLeft: "[",
	BracketRight: "]"
};
function capOf(code) {
	if (code.startsWith("Key")) return code.slice(3);
	if (code.startsWith("Digit")) return code.slice(5);
	return CAP_OF_CODE[code] ?? code;
}
/** `chord("KeyE")`, `chord("Space", { shift: true })`, `chord("KeyZ", { ctrl: true })`. */
function chord(code, mods = {}) {
	const shift = mods.shift === true;
	const ctrl = mods.ctrl === true;
	return {
		caps: [
			...ctrl ? ["Ctrl"] : [],
			...shift ? ["Shift"] : [],
			capOf(code)
		],
		code,
		shift,
		ctrl,
		...mods.printed ? { printed: mods.printed } : {}
	};
}
var ARROWS = {
	moveUp: "ArrowUp",
	moveDown: "ArrowDown",
	moveLeft: "ArrowLeft",
	moveRight: "ArrowRight"
};
/** Per hand, the primary chord first, then the chords that work under both hands. */
function bindingsFor(hand) {
	const left = hand === "left";
	const select = [chord(left ? "Space" : "Enter"), ...left ? [chord("Enter")] : []];
	const back = [chord(left ? "KeyQ" : "KeyU"), chord("Escape")];
	const zoneUp = [chord(left ? "KeyR" : "KeyP"), chord("BracketLeft")];
	const zoneDown = [chord(left ? "KeyF" : "Semicolon"), chord("BracketRight")];
	return {
		activate: select,
		select,
		cancel: back,
		back,
		inspect: [chord(left ? "KeyE" : "KeyO")],
		guide: [chord(left ? "KeyG" : "KeyH")],
		moveUp: [chord(left ? "KeyW" : "KeyI"), chord(ARROWS.moveUp)],
		moveDown: [chord(left ? "KeyS" : "KeyK"), chord(ARROWS.moveDown)],
		moveLeft: [chord(left ? "KeyA" : "KeyJ"), chord(ARROWS.moveLeft)],
		moveRight: [chord(left ? "KeyD" : "KeyL"), chord(ARROWS.moveRight)],
		attack: [chord(left ? "KeyZ" : "KeyM")],
		thwart: [chord(left ? "KeyX" : "Comma")],
		recover: [chord(left ? "KeyC" : "Period")],
		changeForm: [chord(left ? "KeyV" : "Slash")],
		ability1: [chord(left ? "Digit1" : "Digit7")],
		ability2: [chord(left ? "Digit2" : "Digit8")],
		ability3: [chord(left ? "Digit3" : "Digit9")],
		ability4: [chord(left ? "Digit4" : "Digit0")],
		endTurn: left ? [chord("Space", { shift: true }), chord("Enter", { shift: true })] : [chord("Enter", { shift: true })],
		undo: [chord("KeyZ", {
			ctrl: true,
			printed: "z"
		})],
		pause: [chord("Escape")],
		confirm: [chord(left ? "KeyP" : "KeyG")],
		recap: [chord(left ? "KeyB" : "KeyN")],
		log: [chord(left ? "KeyB" : "KeyN", { shift: true })],
		zoneUp,
		zoneDown,
		zonePrevious: zoneUp,
		zoneNext: zoneDown,
		peek: [chord(left ? "KeyR" : "KeyP")],
		expand: [chord(left ? "KeyF" : "Semicolon")],
		teamUp: [chord(left ? "KeyT" : "KeyY")],
		evidence: [chord(left ? "KeyE" : "KeyO", { shift: true })],
		discard: [chord(left ? "Digit5" : "Digit6")],
		deckLeft: [chord(left ? "Digit6" : "Digit5")],
		...seatChords("viewSeat", {}),
		...seatChords("actSeat", { shift: true })
	};
}
var SEAT_KEYS = [
	"F1",
	"F2",
	"F3",
	"F4"
];
function seatChords(prefix, mods) {
	return Object.fromEntries(SEAT_KEYS.map((code, index) => [`${prefix}${index + 1}`, [chord(code, mods)]]));
}
var BINDINGS = {
	left: bindingsFor("left"),
	right: bindingsFor("right")
};
/** The caps to draw for a shortcut under this hand: its primary chord. */
function shortcutCaps(id, hand) {
	const primary = BINDINGS[hand][id][0];
	const label = primary.printed ? null : keyLabelOfCode(primary.code);
	if (label === null) return primary.caps;
	return [...primary.caps.slice(0, -1), label];
}
/** True when a keydown (`code`, modifiers) is this chord. Shift and Ctrl/Cmd must match exactly. */
function chordMatches(chordToMatch, event) {
	return (event.code === chordToMatch.code || chordToMatch.printed !== void 0 && event.key?.toLowerCase() === chordToMatch.printed) && event.shiftKey === chordToMatch.shift && (event.ctrlKey || event.metaKey === true) === chordToMatch.ctrl;
}
/** The shortcut a keydown means under this hand, or null. Where two shortcuts share a chord (zones and Peek / Expand), the first listed wins; the caller picks by context. */
function shortcutsFor(event, hand) {
	return Object.keys(BINDINGS[hand]).filter((id) => BINDINGS[hand][id].some((candidate) => chordMatches(candidate, event)));
}
var SHORTCUTS = [
	{
		id: "activate",
		keys: shortcutCaps("activate", "left"),
		padIntent: "activate",
		get label() {
			return t("controls.shortcut.select.play");
		}
	},
	{
		id: "select",
		keys: shortcutCaps("select", "left"),
		padIntent: "activate",
		get label() {
			return t("controls.shortcut.select");
		}
	},
	{
		id: "cancel",
		keys: shortcutCaps("cancel", "left"),
		padIntent: "cancel",
		get label() {
			return t("controls.shortcut.backCancel");
		}
	},
	{
		id: "back",
		keys: shortcutCaps("back", "left"),
		padIntent: "cancel",
		get label() {
			return t("controls.shortcut.back");
		}
	},
	{
		id: "inspect",
		keys: shortcutCaps("inspect", "left"),
		padIntent: "inspect",
		get label() {
			return t("controls.shortcut.inspect");
		}
	},
	{
		id: "guide",
		keys: shortcutCaps("guide", "left"),
		padIntent: "toggleGuide",
		get label() {
			return t("controls.shortcut.guide");
		}
	},
	{
		id: "moveUp",
		keys: shortcutCaps("moveUp", "left"),
		padIntent: "up",
		get label() {
			return t("controls.shortcut.moveUp");
		}
	},
	{
		id: "moveDown",
		keys: shortcutCaps("moveDown", "left"),
		padIntent: "down",
		get label() {
			return t("controls.shortcut.moveDown");
		}
	},
	{
		id: "moveLeft",
		keys: shortcutCaps("moveLeft", "left"),
		padIntent: "left",
		get label() {
			return t("controls.shortcut.moveLeft");
		}
	},
	{
		id: "moveRight",
		keys: shortcutCaps("moveRight", "left"),
		padIntent: "right",
		get label() {
			return t("controls.shortcut.moveRight");
		}
	},
	{
		id: "attack",
		keys: shortcutCaps("attack", "left"),
		padIntent: null,
		get label() {
			return t("controls.shortcut.attack");
		}
	},
	{
		id: "thwart",
		keys: shortcutCaps("thwart", "left"),
		padIntent: null,
		get label() {
			return t("controls.shortcut.thwart");
		}
	},
	{
		id: "recover",
		keys: shortcutCaps("recover", "left"),
		padIntent: null,
		get label() {
			return t("controls.shortcut.recover");
		}
	},
	{
		id: "changeForm",
		keys: shortcutCaps("changeForm", "left"),
		padIntent: null,
		get label() {
			return t("controls.shortcut.changeForm");
		}
	},
	{
		id: "ability1",
		keys: shortcutCaps("ability1", "left"),
		padIntent: null,
		get label() {
			return t("controls.shortcut.ability1");
		}
	},
	{
		id: "ability2",
		keys: shortcutCaps("ability2", "left"),
		padIntent: null,
		get label() {
			return t("controls.shortcut.ability2");
		}
	},
	{
		id: "ability3",
		keys: shortcutCaps("ability3", "left"),
		padIntent: null,
		get label() {
			return t("controls.shortcut.ability3");
		}
	},
	{
		id: "ability4",
		keys: shortcutCaps("ability4", "left"),
		padIntent: null,
		get label() {
			return t("controls.shortcut.ability4");
		}
	},
	{
		id: "endTurn",
		keys: shortcutCaps("endTurn", "left"),
		padIntent: "endTurn",
		get label() {
			return t("controls.shortcut.endTurn");
		}
	},
	{
		id: "undo",
		keys: shortcutCaps("undo", "left"),
		padIntent: "undo",
		get label() {
			return t("controls.shortcut.undo");
		}
	},
	{
		id: "pause",
		keys: shortcutCaps("pause", "left"),
		padIntent: "pause",
		get label() {
			return t("controls.shortcut.pause");
		}
	},
	{
		id: "confirm",
		keys: shortcutCaps("confirm", "left"),
		padIntent: "pause",
		get label() {
			return t("controls.shortcut.confirm");
		}
	},
	{
		id: "recap",
		keys: shortcutCaps("recap", "left"),
		padIntent: "view",
		get label() {
			return t("controls.shortcut.recap");
		}
	},
	{
		id: "log",
		keys: shortcutCaps("log", "left"),
		padIntent: "view",
		get label() {
			return t("controls.shortcut.log");
		}
	},
	{
		id: "zoneUp",
		keys: shortcutCaps("zoneUp", "left"),
		padIntent: "pagePrevious",
		get label() {
			return t("controls.shortcut.zonePrevious");
		}
	},
	{
		id: "zoneDown",
		keys: shortcutCaps("zoneDown", "left"),
		padIntent: "pageNext",
		get label() {
			return t("controls.shortcut.zoneNext");
		}
	},
	{
		id: "zonePrevious",
		keys: shortcutCaps("zonePrevious", "left"),
		padIntent: "pagePrevious",
		get label() {
			return t("controls.shortcut.zonePrevious");
		}
	},
	{
		id: "zoneNext",
		keys: shortcutCaps("zoneNext", "left"),
		padIntent: "pageNext",
		get label() {
			return t("controls.shortcut.zoneNext");
		}
	},
	{
		id: "peek",
		keys: shortcutCaps("peek", "left"),
		padIntent: "view",
		get label() {
			return t("controls.shortcut.peek");
		}
	},
	{
		id: "expand",
		keys: shortcutCaps("expand", "left"),
		padIntent: "expand",
		get label() {
			return t("controls.shortcut.expand");
		}
	},
	{
		id: "teamUp",
		keys: shortcutCaps("teamUp", "left"),
		padIntent: null,
		get label() {
			return t("controls.shortcut.teamUp");
		}
	},
	{
		id: "evidence",
		keys: shortcutCaps("evidence", "left"),
		padIntent: null,
		get label() {
			return t("controls.shortcut.evidence");
		}
	},
	{
		id: "discard",
		keys: shortcutCaps("discard", "left"),
		padIntent: "discard",
		get label() {
			return t("controls.shortcut.discard");
		}
	},
	{
		id: "deckLeft",
		keys: shortcutCaps("deckLeft", "left"),
		padIntent: "expand",
		get label() {
			return t("controls.shortcut.deckLeft");
		}
	},
	...seatShortcuts("viewSeat", "controls.shortcut.viewSeat"),
	...seatShortcuts("actSeat", "controls.shortcut.actSeat")
];
function seatShortcuts(prefix, labelKey) {
	return [
		1,
		2,
		3,
		4
	].map((seat) => {
		const id = `${prefix}${seat}`;
		return {
			id,
			keys: shortcutCaps(id, "left"),
			padIntent: null,
			get label() {
				return t(labelKey, { seat: String(seat) });
			}
		};
	});
}
var BY_ID = new Map(SHORTCUTS.map((shortcut) => [shortcut.id, shortcut]));
function shortcutOf(id) {
	return BY_ID.get(id);
}
export { UNDO_PAST_TURN_VALUES as A, cleanOnlineName as B, FRAME_RATE_VALUES as C, RENDER_SCALE_VALUES as D, PLAY_AREA_ORDER_VALUES as E, achievementPopupScale as F, renderScaleFactorOf as G, defaultSettings as H, cardHoverFactor as I, tableRulesOf as J, resolutionPixelsOf as K, cardSizeFactor as L, VILLAIN_BEAT_SPEED_VALUES as M, VILLAIN_RECAP_PAUSE_MS as N, SCHEME_FAN_BACKGROUND_VALUES as O, achievementPopupHoldMs as P, clampGlyphSize as R, FLIP_ENCOUNTER_SPEED_VALUES as S, INSPECT_CARD_VALUES as T, flipDurationMs as U, couchModeFactor as V, fpsLimitOf as W, villainBeatIntervalMs as Y, COUCH_MODE_VALUES as _, shortcutsFor as a, DISPLAY_MODE_VALUES as b, glyphSetOf as c, ACHIEVEMENT_POPUP_PLACE_VALUES as d, ACHIEVEMENT_POPUP_SIZE_VALUES as f, CARD_SIZE_VALUES as g, CARD_HOVER_SCALE_VALUES as h, shortcutOf as i, VILLAIN_AUTO_ADVANCE_VALUES as j, THREAT_METER_STYLE_VALUES as k, glyphsExpanded as l, CAMPAIGN_FADE_COLOR_VALUES as m, seatShortcutId as n, GLYPH_SOURCE_VALUES as o, ACHIEVEMENT_POPUP_TIME_VALUES as p, schemeFanBackgroundAlpha as q, shortcutCaps as r, INITIAL_INPUT_MODE as s, KEYBOARD_HAND_VALUES as t, nextInputMode as u, DECK_LIST_ON_OPEN_VALUES as v, HERO_ART_VALUES as w, FIRST_PLAYER_TOKEN_MOTION_VALUES as x, DECK_SIGNATURE_CARDS_VALUES as y, clampMusicVolume as z };
