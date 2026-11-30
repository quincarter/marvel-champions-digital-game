// src/view/gamepad.ts
/**
* Indices from the Web Gamepad API's "standard" layout, which browsers map
* the overwhelming majority of controllers onto and which Phaser's own
* `Input.Gamepad.Configs.XBOX_360` numbering matches: face buttons 0-3,
* D-pad 12-15. A controller the browser can't normalize to "standard" (rare)
* simply doesn't navigate the board, the same way an unrecognized keyboard
* layout wouldn't.
*/
var GAMEPAD_BUTTON = {
	a: 0,
	b: 1,
	x: 2,
	y: 3,
	l1: 4,
	r1: 5,
	l2: 6,
	r2: 7,
	view: 8,
	menu: 9,
	l3: 10,
	r3: 11,
	dpadUp: 12,
	dpadDown: 13,
	dpadLeft: 14,
	dpadRight: 15,
	/** The pad's own home / guide / PS button. Browsers often keep it for themselves; never bound. */
	home: 16
};
/** The standard layout's stick axes: left stick X/Y, right stick X/Y, each -1 (left/up) to 1 (right/down). */
var GAMEPAD_AXIS = {
	leftX: 0,
	leftY: 1,
	rightX: 2,
	rightY: 3
};
var INTENT_BY_BUTTON = {
	[GAMEPAD_BUTTON.dpadRight]: "right",
	[GAMEPAD_BUTTON.dpadDown]: "down",
	[GAMEPAD_BUTTON.dpadLeft]: "left",
	[GAMEPAD_BUTTON.dpadUp]: "up",
	[GAMEPAD_BUTTON.a]: "activate",
	[GAMEPAD_BUTTON.y]: "inspect",
	[GAMEPAD_BUTTON.b]: "cancel",
	[GAMEPAD_BUTTON.l1]: "pagePrevious",
	[GAMEPAD_BUTTON.r1]: "pageNext",
	[GAMEPAD_BUTTON.x]: "toggleGuide",
	[GAMEPAD_BUTTON.menu]: "pause",
	[GAMEPAD_BUTTON.view]: "view",
	[GAMEPAD_BUTTON.r3]: "expand",
	[GAMEPAD_BUTTON.l3]: "discard"
};
/**
* The button bound to an intent, for drawing its glyph: the first standard-layout index whose intent it is, or null
* when no button means it. Indices are before any Switch-layout swap (`view/pad-family.ts#physicalIndexOf`).
*/
function gamepadButtonFor(intent) {
	for (const [index, bound] of Object.entries(INTENT_BY_BUTTON)) if (bound === intent) return Number(index);
	return null;
}
/** The intent one button press means, or `null` for a button this board doesn't use. */
function gamepadIntentFor(buttonIndex) {
	return INTENT_BY_BUTTON[buttonIndex] ?? null;
}
/** The direction an arrow or D-pad intent points, or null for every other intent. */
function directionOf(intent) {
	return intent === "up" || intent === "down" || intent === "left" || intent === "right" ? intent : null;
}
/**
* The route step a direction falls back to on a surface with no on-screen layout to move through (Inspect's ◂ ▸
* card stepper): Right and Down are "next", Left and Up are "previous". Every other intent is returned as it is.
*/
function linearIntent(intent) {
	if (intent === "right" || intent === "down") return "next";
	if (intent === "left" || intent === "up") return "previous";
	return intent;
}
// src/view/pad-layer-bindings.ts
/** The standard-layout index of each trigger, for the glyph that says which one to hold. */
var LAYER_TRIGGER_INDEX = {
	lt: 6,
	rt: 7
};
/** Face and bumper positions a layer binds, in the order the sheet lists them. */
var LAYER_BUTTONS = {
	lt: [
		[0, "attack"],
		[2, "thwart"],
		[3, "recover"],
		[1, "changeForm"],
		[4, "undo"],
		[5, "endTurn"]
	],
	rt: [
		[0, "ability1"],
		[2, "ability2"],
		[3, "ability3"],
		[1, "ability4"],
		[4, "pagePrevious"],
		[5, "pageNext"]
	]
};
/** The action a button means while `layer` is held, from the press's standard-layout index (after the swap). */
function layerActionOf(layer, meaningIndex) {
	return LAYER_BUTTONS[layer].find(([index]) => index === meaningIndex)?.[1] ?? null;
}
/** The ability's slot (0-3) an action is, or null when it is not an ability action. */
function abilitySlotOf(action) {
	const slot = [
		"ability1",
		"ability2",
		"ability3",
		"ability4"
	].indexOf(action);
	return slot < 0 ? null : slot;
}
/** The layer and standard-layout index that do an action, or null for an action no layer has. */
function layerBindingOf(action) {
	for (const layer of ["lt", "rt"]) {
		const found = LAYER_BUTTONS[layer].find(([, id]) => id === action);
		if (found) return {
			layer,
			index: found[0]
		};
	}
	return null;
}
/** The standard-layout index of each pick modifier (LB 4, RB 5, LT 6, RT 7). */
var PICK_MODIFIER_INDEX = {
	lb: 4,
	rb: 5,
	lt: 6,
	rt: 7
};
/** The bumper a standard-layout index is, or null. */
function pickBumperOf(meaningIndex) {
	return meaningIndex === 4 ? "lb" : meaningIndex === 5 ? "rb" : null;
}
export { layerActionOf as a, GAMEPAD_AXIS as c, gamepadButtonFor as d, gamepadIntentFor as f, abilitySlotOf as i, GAMEPAD_BUTTON as l, LAYER_TRIGGER_INDEX as n, layerBindingOf as o, linearIntent as p, PICK_MODIFIER_INDEX as r, pickBumperOf as s, LAYER_BUTTONS as t, directionOf as u };
