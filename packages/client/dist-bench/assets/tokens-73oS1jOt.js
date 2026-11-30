// src/tokens.ts
var token = (hex) => ({
	hex,
	css: `#${hex.toString(16).padStart(6, "0")}`
});
/** Section 01 — surfaces. Five grounds; depth comes from swapping between them. */
var surface = {
	/** Canvas behind screens. Never inside a screen. */
	void: token(920586),
	/** All text, all borders, chrome bars, action bar. */
	ink: token(1315086),
	/** Default screen ground; also the text color on dark grounds. */
	paper: token(16052195),
	/** Recessed strips: tab rails, seat rows, settings groups. */
	parchment: token(15393747),
	/** Anything liftable off the paper: cards, rows, stat tiles. */
	card: token(16777215),
	/**
	* Ink text or an ink icon on a hue (caution yellow, an aspect color): ink to the eye, but one step off `ink` so dark
	* mode (`view/color-scheme.ts`), which turns ink text light, leaves it dark on its bright ground.
	*/
	inkOnHue: token(1315087),
	/**
	* A bright mark on an ink ground (a bar's track, a scroll thumb, a chart column): paper to the eye, but one step off
	* `paper` so dark mode, which turns paper fills into a charcoal ground, leaves it bright.
	*/
	paperOnInk: token(16052196),
	/**
	* The same on a paper ground (a bar's track, a tick): ink in light mode, a step off `ink` so dark mode, which keeps
	* ink fills dark, turns it cream and it still shows on the charcoal ground.
	*/
	inkMark: token(1315084)
};
/** Section 01 — the accent. Hero Red has exactly one job per screen. */
var accent = {
	heroRed: token(13111342),
	/** Hover and pressed only; also link hover. */
	redDeep: token(9308960),
	/** Outer ring of the targeting pulse. Never a fill. */
	redGlowAlpha: .3
};
/** Section 01 — signals. Four colors, each with one meaning. */
var signal = {
	/** Resource pips, cost chips, low curve bars. */
	cost: token(2056104),
	/** Recover, HP gain, deck legal, win state. */
	heal: token(2062924),
	/** Advisory banners, pending choice, status dot. Ink text on it. */
	caution: token(15904798),
	/** Exhausted, discarded, 4+ cost bucket. */
	spent: token(2827292)
};
/**
* Section 05 — status tokens. Three hues that exist nowhere else in the system,
* so a status can never be mistaken for a cost, a warning, or an action. Each
* one owns a concrete control: stunned grays Attack, confused grays Thwart,
* tough hatches the HP bar.
*/
var status = {
	stunned: token(7248687),
	confused: token(9329312),
	tough: token(14251039),
	/**
	* Exposed (Sentinel's Expose insert, the `sentinel-tw` community pack; #890 item 10): the red of its status card, its
	* text in ink as the card prints it. Carried as `exposed` counters, shown as a status (`statusPips`).
	*/
	exposed: token(15217722)
};
/** The control each status disables (section 06, "status owns a button"). */
var STATUS_DISABLES = {
	stunned: "attack",
	confused: "thwart",
	tough: null,
	exposed: null
};
/**
* Stat badge hues — the starburst a printed hero card puts behind THW, ATK and
* DEF, redrawn so a live number can sit in it (`McStatBadge`).
*
* THW blue, ATK red and DEF green are taken from the card's own icons, because
* a player already reads those shapes and colors as those stats. SCH and REC
* are *chosen*, not taken from a card: change them freely if the printed
* villain and alter-ego icons are wanted instead.
*
* Two constraints hold for all five. None collides with the status hues above,
* which the design reserves as hues that exist nowhere else — so DEF is a
* blue-leaning green well clear of stunned's olive, and neither SCH nor REC is
* purple or orange. And none is ever the only signal: a badge always carries
* its label and its number as text.
*/
var statHue = {
	thw: token(2388408),
	atk: token(12857387),
	def: token(2328410),
	sch: token(4869742),
	rec: token(1536638)
};
/**
* Section 01 — the ink opacity ladder. Opacity carries hierarchy so the palette
* stays at five values.
*/
var ink = {
	body: 1,
	secondary: .75,
	label: .6,
	meta: .5,
	/** 0.5, not 0.4: a disabled label or icon keeps 3:1 against its fill in both schemes (WCAG non-text contrast). */
	disabled: .5,
	/** "Dim, don't hide": present but illegal this instant. */
	illegal: .38
};
/**
* Section 06 — the entire depth model. 3px ink = a real object (screen, card,
* CTA); 2.5px = a control inside one; 2px = a detail box inside that; dashed =
* a slot that isn't filled.
*/
var border = {
	object: 3,
	control: 2.5,
	detail: 2,
	/** Drawn dashed at `object` weight for an empty seat or a locked mode. */
	dashSegment: 6,
	dashGap: 5
};
/** Section 02 — type. Bangers shouts, Public Sans explains, Mono specs. */
var font = {
	/** Sign painter, not a narrator: never below 12px, never a sentence. */
	display: "Bangers",
	body: "Public Sans",
	mono: "IBM Plex Mono",
	/** The community icon font (`fonts/champions-icons.css`): resource and hero icons drawn as letters. */
	icons: "Champions Icons"
};
/**
* The faces the Boot scene waits for before drawing. They are bundled
* (`@fontsource/*`, imported by `main.ts`); these are the `document.fonts.load` specifiers, which need
* a size and a weight to identify a face.
*/
var WEB_FONTS = [
	"12px Bangers",
	"400 12px 'Public Sans'",
	"700 12px 'Public Sans'",
	"800 12px 'Public Sans'",
	"400 12px 'IBM Plex Mono'",
	"400 12px 'Champions Icons'"
];
/**
* The text `document.fonts.load` loads each of `WEB_FONTS` for. A face only loads for characters in its
* unicode-range, and the default sample is a space, so the 7 is named: Bangers' crossed 7 is its own face
* (`fonts/bangers-seven.css`, issue #660), and a Phaser text drawn before it arrived would keep the old 7.
*/
var WEB_FONT_SAMPLE = "Aa 7";
var display = (size, lineHeight, letterSpacing = 2) => ({
	family: font.display,
	size,
	weight: 400,
	lineHeight,
	letterSpacing,
	uppercase: true
});
var typeRole = {
	/** Screen titles, hero names. */
	screenTitle: display(64, .86),
	/** A setup-flow page's own title beside its Back button ("CHOOSE A SCENARIO", "TAKE YOUR SEATS" — D02/D03). */
	pageTitle: display(28, .9),
	/** The Back button's own label, smaller than the page title beside it. */
	backLabel: display(18, .9),
	/** A shelf/panel section header ("CORE SET", "SCENARIO STAGES", a stage box's "I · KLAW"). */
	sectionHeader: display(18, .9),
	/** A scenario card's own villain-name footer (D02) — the single largest word on the roster. */
	villainTitle: display(32, .85),
	/** Bar titles, CTA labels, section rules. */
	barTitle: display(22, .9),
	/** Every number the player reads at a glance. */
	stat: display(20, .9, 1),
	statSmall: display(17, .9, 1),
	/**
	* The count on a threat bar ("0 / 7 THREAT"). Public Sans, not Bangers: at the bar's 12 to 13 px Bangers draws a 7
	* almost as a 1 (click-through F14: "0 / 7" read "0 / 1"), and a count the table is racing against must not be
	* misread. Public Sans 800 keeps the 7's bar and a 1's flag apart.
	*/
	threatCount: {
		family: font.body,
		size: 12,
		weight: 800,
		lineHeight: 1,
		letterSpacing: .5,
		uppercase: true
	},
	/** An aspect stamp ("JUSTICE") — on a hero card's art and on the aspect filter chips that match it. */
	stamp: display(15, .9, 1.2),
	/** Public Sans 9/800, 1.2px tracking, uppercase. */
	label: {
		family: font.body,
		size: 9,
		weight: 800,
		lineHeight: 1.2,
		letterSpacing: 1.2,
		uppercase: true
	},
	/** Strong row title, 11/800. */
	rowTitle: {
		family: font.body,
		size: 11,
		weight: 800,
		lineHeight: 1.25,
		letterSpacing: 0,
		uppercase: false
	},
	/** A full-width menu button's label (title screen, game-over side column): a row title sized to read at desk distance. */
	menuButton: {
		family: font.body,
		size: 16,
		weight: 800,
		lineHeight: 1.25,
		letterSpacing: 0,
		uppercase: false
	},
	emphasis: {
		family: font.body,
		size: 11,
		weight: 700,
		lineHeight: 1.4,
		letterSpacing: 0,
		uppercase: false
	},
	/** Rules text, card effects, advisory copy. Two sentences maximum on the table. */
	body: {
		family: font.body,
		size: 11,
		weight: 400,
		lineHeight: 1.45,
		letterSpacing: 0,
		uppercase: false
	},
	/** Specs, tokens, version stamps only. */
	mono: {
		family: font.mono,
		size: 11,
		weight: 400,
		lineHeight: 1.4,
		letterSpacing: 0,
		uppercase: false
	}
};
/** Section 02 — minimum sizes, per form factor. */
var minType = {
	phoneBody: 10,
	phoneLabel: 8,
	desktopBody: 11
};
/** Section 02 / 06 — touch targets. The action bar parks at the thumb on phone. */
var hit = {
	/** Row action caps and the abilities row. */
	target: 44,
	/** The primary CTA / commit row. */
	primary: 52
};
/**
* Section 06 — "numbers before prose": rules text on the table is capped, and
* anything longer goes to the Inspect overlay. The cap is enforced by
* `view/card-text.ts`, which is why it lives here as a number.
*/
var RULES_TEXT_TABLE_LINES = 2;
/** Section 01 — the dot grid that marks the table felt, and nothing else. */
var dotGrid = {
	onPaper: {
		spacing: 6,
		radius: 1,
		alpha: .1
	},
	onInk: {
		spacing: 8,
		radius: 1,
		alpha: .13
	}
};
/** Section 04 — the threat meter. Fill is always Hero Red: threat is the clock you lose to. */
var threatMeter = {
	fill: accent.heroRed,
	/**
	* A player side scheme's fill: a player's scheme, so never the villain side's red, and light enough that the ink
	* count reads on it (issue #763).
	*/
	playerFill: token(7315416),
	/** The hatched tail previews next phase's gain, so the loss is visible a round early. */
	previewAlpha: .45
};
/** A pile the next round will empty (issue #769): a light wash of Hero Red, with the words "LOW" beside it. */
var pileRunOut = {
	alpha: .38,
	name: "LOW"
};
/**
* Section 03 — the selection ring, the one shadow in the system.
* Static ring = committed choice. Pulsing ring = awaiting your tap.
*/
var selectionRing = {
	width: 3,
	/** Gap between the object's own border and the ring. */
	offset: 3,
	color: accent.heroRed,
	glowWidth: 6,
	glowAlpha: accent.redGlowAlpha,
	pulseMs: 900,
	/** A focus ring's edge under the red (pad / keyboard focus), so it still reads against a red button. */
	focusEdge: 16777215,
	focusEdgeExtra: 4
};
/**
* Section 06 — guided mode's spotlight (G4c, `docs/guided-mode.md` §4): the yellow ring a "do this" step draws on
* the thing it's teaching, and the `TRY THIS`/`GUIDE PICK` stamp on its top edge. Caution yellow, since it's the
* guide's own hue everywhere else (`McGuideCallout`, `McGuidePanel`) — never Hero Red, which stays the one forward
* action a screen has. `ringWidth` is heavier than `selectionRing.width` on purpose: the design tiles (D01/P03)
* draw this ring thick enough to read as "look here" at a glance, distinct from a targeting pulse's thinner "pick
* one of these".
*/
var guideSpotlight = {
	ringWidth: 5,
	/** Gap between the target's own edge and the ring. */
	ringOffset: 6,
	ringColor: signal.caution,
	/** How dark the board reads outside the cut-out. */
	dimAlpha: .62,
	dimColor: surface.ink
};
/** Section 06 — the `TRY THIS` / `GUIDE PICK` stamp guided mode drops on a step's own target (G4c). Both variants
* are caution yellow: neither is a rules warning (that's the hint overlay, G9b) nor the forward action (Hero Red). */
var guideTag = {
	fill: signal.caution,
	height: 22,
	pad: 9
};
/**
* How long each kind of motion runs. Every one is "enough to make the state
* change readable, not spectacle" (PLAN.md Phase 4): a card is never seen
* to *arrive* so much as to have been *put down*. Under reduced motion the
* information stays and the movement goes — a beat is held still, a wipe is
* a plain caption, a panel appears in place (`ui/transitions.ts`).
*/
var motion = {
	/** A ghost card traveling between two zones (`view/travel.ts`). */
	cardMoveMs: 220,
	/** A card flying from the deck into the hand (`view/travel.ts`): longer than a move, so the deal is seen. */
	cardDrawMs: 340,
	/** A damage or heal beat, and the HP number counting to its new value. */
	damageMs: 260,
	/** The threat meter's fill sliding to its new length. */
	threatMs: 300,
	/** The band that wipes across the table when the phase or the round turns. */
	phaseWipeMs: 420,
	/** A status stamped onto a card: STUNNED, CONFUSED, TOUGH. */
	statusStampMs: 340,
	/** A card in play turning a quarter turn as it exhausts, and back as it readies. */
	exhaustTurnMs: 240,
	/** An overlay (Inspect, a decision, Pause) rising into place over the table. */
	overlayEnterMs: 180,
	/** The same overlay leaving. Shorter: the player has already decided. */
	overlayExitMs: 120,
	/** The docked villain phase sliding in from its edge as the phase begins (rail, band, tab). */
	dockSlideInMs: 320,
	/** The villain phase sliding back out after its recap. */
	dockSlideOutMs: 260,
	/** One full screen giving way to the next (Title → Scenario, Setup → Board). */
	screenFadeMs: 200,
	/**
	* The longest a screen waits on the void for its text to be painted and its first data to arrive before it fades in
	* anyway (`fadeScreenIn`): long enough for a slow device's text worker, short enough that a tap still feels answered.
	*/
	screenHoldMaxMs: 450,
	/** New content inside a screen (an Extras tab's shelf) fading in once its labels are painted (`revealWhenPainted`). */
	revealMs: 140,
	/** The longest that content waits for its labels before it fades in anyway. */
	revealMaxMs: 250,
	/** The guide's highlight gliding to its next target (`view/guide-glide.ts`). */
	guideGlideMs: 360,
	/** The highlight fading out, and in again, when its next target sits on top of the last one. */
	guideFadeMs: 200,
	/** The table left undimmed between that fade out and fade in, so the player sees what just happened. */
	guideFadeHoldMs: 320
};
export { typeRole as S, signal as _, accent as a, surface as b, font as c, hit as d, ink as f, selectionRing as g, pileRunOut as h, WEB_FONT_SAMPLE as i, guideSpotlight as l, motion as m, STATUS_DISABLES as n, border as o, minType as p, WEB_FONTS as r, dotGrid as s, RULES_TEXT_TABLE_LINES as t, guideTag as u, statHue as v, threatMeter as x, status as y };
