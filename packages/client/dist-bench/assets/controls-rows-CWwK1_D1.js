import { i as t } from "./translate-7QrPtBxA.js";
import { R as clampGlyphSize, i as shortcutOf, r as shortcutCaps } from "./input-shortcuts-BDd0Axu9.js";
import { M as PAD_PICK_FACES, g as glyphArtFor, s as padGlyphSpec } from "./input-glyph-model-Bok7nXPn.js";
import { r as layerSheet } from "./pad-layers-DOSOlqOe.js";
import { c as resolvePadFamily, i as padFamilyName, l as usesNintendoSwap, t as PAD_FAMILY_SETTING_VALUES } from "./pad-family-D_HkGtTP.js";
// src/view/controls-rows.ts
/**
* What the Controls screen (`scenes/controls.ts`) says: the status line, the drawing's caption, the three settings
* rows and the button and key lists. Pure data over `view/pad-family.ts`, `view/gamepad.ts` and
* `view/input-shortcuts.ts`, so the wording and the glyphs can't drift from the tables the handlers read.
*/
function drawingKindOf(family, pad) {
	return pad?.handheld ? "handheld" : family;
}
/** A pad's name for the status line, from `Gamepad.id`: the browser's "(STANDARD GAMEPAD Vendor: …)" tail dropped. */
function padDisplayName(id) {
	const name = id.replace(/\(.*?\)/g, "").replace(/^[0-9a-f]{1,4}-[0-9a-f]{1,4}-/i, "").trim();
	return name.length > 0 ? name : id.trim();
}
/**
* The status line at the tab rail's right. `rawId` is the connected `Gamepad.id`, or null when none is. It names the
* DETECTED pad's family, never the label override in settings.
*/
function padStatusOf(rawId, pad) {
	if (rawId === null) return {
		connected: false,
		text: t("controls.status.none")
	};
	if (pad?.steam) return {
		connected: true,
		text: pad.handheld ? t("controls.status.deck") : t("controls.status.steam")
	};
	return {
		connected: true,
		text: t("controls.status.connected", {
			family: padFamilyName(pad?.family ?? "xbox"),
			pad: padDisplayName(rawId)
		})
	};
}
/** The one line under the drawing that says how this layout acts. */
function controllerCaptionOf(family, pad, swap) {
	if (pad?.steam) return t("controls.caption.steam");
	if (family === "nintendo") return swap ? t("controls.caption.switchSwap") : t("controls.caption.switchPos");
	if (family === "playstation") return t("controls.caption.ps");
	return t("controls.caption.xbox");
}
var padFamilyLabels = () => ({
	auto: t("controls.auto"),
	xbox: "Xbox",
	playstation: "PlayStation",
	nintendo: "Switch"
});
function padFamilyRowInfoOf(settings) {
	return {
		title: t("controls.labels.title"),
		detail: t("controls.labels.detail"),
		options: PAD_FAMILY_SETTING_VALUES.map((value) => ({
			value,
			label: padFamilyLabels()[value]
		})),
		selected: settings.padGlyphFamily
	};
}
function nextSettingsAfterPadFamily(settings, value) {
	return {
		...settings,
		padGlyphFamily: value
	};
}
function glyphSourceRowInfoOf(settings) {
	return {
		title: t("controls.source.title"),
		detail: t("controls.source.detail"),
		options: [
			{
				value: "auto",
				label: t("controls.auto")
			},
			{
				value: "pad",
				label: t("controls.source.pad")
			},
			{
				value: "keyboard",
				label: t("controls.source.keyboard")
			}
		],
		selected: settings.glyphSource,
		dimmed: !settings.inputGlyphs
	};
}
function nextSettingsAfterGlyphSource(settings, value) {
	return {
		...settings,
		glyphSource: value
	};
}
var steamNintendoDetail = () => t("controls.nintendo.steam");
function nintendoToggleInfoOf(settings, pad) {
	const steam = pad?.steam === true;
	return {
		id: "nintendo",
		title: t("controls.nintendo.title"),
		detail: steam ? steamNintendoDetail() : t("controls.nintendo.detail"),
		on: steam ? false : settings.nintendoLayout,
		...steam ? { locked: { chip: "STEAM" } } : {}
	};
}
function nextSettingsAfterNintendo(settings) {
	return {
		...settings,
		nintendoLayout: !settings.nintendoLayout
	};
}
function hintsToggleInfoOf(settings) {
	return {
		id: "hints",
		title: t("controls.hints.title"),
		detail: t("controls.hints.detail"),
		on: settings.inputGlyphs
	};
}
function nextSettingsAfterHints(settings) {
	return {
		...settings,
		inputGlyphs: !settings.inputGlyphs
	};
}
function hintSizeRowInfoOf(settings) {
	return {
		id: "hintSize",
		title: t("controls.hintSize.title"),
		detail: t("controls.hintSize.detail"),
		percent: clampGlyphSize(settings.glyphSize),
		dimmed: !settings.inputGlyphs
	};
}
function nextSettingsAfterHintSize(settings, percent) {
	return {
		...settings,
		glyphSize: clampGlyphSize(percent)
	};
}
/** The hint size a press or drag at `x` along the slider's track sets: the share of the track left of it, to a step. */
function glyphSizeAtTrack(x, track) {
	if (track.width <= 0) return 200;
	const share = Math.min(1, Math.max(0, (x - track.x) / track.width));
	return clampGlyphSize(75 + share * 125);
}
/** The knob's share along the track (0 to 1) for a hint size. */
var glyphSizeShare = (percent) => (clampGlyphSize(percent) - 75) / 125;
/** One step of the hint size down (`-1`) or up (`1`): 5 points, kept in range. */
var steppedGlyphSize = (percent, direction) => clampGlyphSize(clampGlyphSize(percent) + direction * 5);
function keyboardHandRowInfoOf(settings) {
	return {
		title: t("controls.hand.title"),
		detail: t("controls.hand.detail"),
		options: [{
			value: "left",
			label: t("controls.hand.left")
		}, {
			value: "right",
			label: t("controls.hand.right")
		}],
		selected: settings.keyboardHand
	};
}
function nextSettingsAfterKeyboardHand(settings, value) {
	return {
		...settings,
		keyboardHand: value
	};
}
var fixedGlyph = (label, shape, name, art) => ({
	spec: {
		kind: "pad",
		label,
		shape,
		symbol: null,
		name
	},
	art
});
/** A fixed glyph as this family draws it: with the family's picture where its set has one. */
function fixedFor(fixed, family) {
	const art = glyphArtFor(family, fixed.art);
	return {
		...fixed.spec,
		...art === null ? {} : { art }
	};
}
var padRowDefs = () => [
	{
		id: "move",
		fixed: fixedGlyph("D-pad", "dpad", "D-pad", "dpad"),
		action: t("controls.pad.move.action"),
		note: t("controls.pad.move.note")
	},
	{
		id: "activate",
		index: 0,
		action: t("controls.pad.activate.action"),
		note: t("controls.pad.activate.note")
	},
	{
		id: "cancel",
		index: 1,
		action: t("controls.pad.cancel.action"),
		note: t("controls.pad.cancel.note")
	},
	{
		id: "guide",
		index: 2,
		action: t("controls.pad.guide.action"),
		note: t("controls.pad.guide.note")
	},
	{
		id: "inspect",
		index: 3,
		action: t("controls.pad.inspect.action"),
		note: t("controls.pad.inspect.note")
	},
	{
		id: "pagePrevious",
		index: 4,
		action: t("controls.pad.pagePrevious.action"),
		note: t("controls.pad.pagePrevious.note")
	},
	{
		id: "pageNext",
		index: 5,
		action: t("controls.pad.pageNext.action"),
		note: t("controls.pad.pageNext.note")
	},
	{
		id: "view",
		index: 8,
		action: t("controls.pad.view.action"),
		note: t("controls.pad.view.note")
	},
	{
		id: "pause",
		index: 9,
		action: t("controls.pad.pause.action"),
		note: t("controls.pad.pause.note")
	},
	{
		id: "scroll",
		fixed: fixedGlyph("RS", "stick", "Right stick", "rstick"),
		action: t("controls.pad.scroll.action"),
		note: t("controls.pad.scroll.note")
	},
	{
		id: "expand",
		index: 11,
		action: t("controls.pad.expand.action"),
		note: t("controls.pad.expand.note")
	},
	{
		id: "discard",
		index: 10,
		action: t("controls.pad.discard.action"),
		note: t("controls.pad.discard.note")
	},
	{
		id: "viewSeat",
		combo: [4, ...PAD_PICK_FACES],
		action: t("controls.pad.viewSeat.action"),
		note: t("controls.pad.viewSeat.note")
	},
	{
		id: "actSeat",
		combo: [5, ...PAD_PICK_FACES],
		action: t("controls.pad.actSeat.action"),
		note: t("controls.pad.actSeat.note")
	}
];
/** What each layer row says it does and where. */
var layerNotes = () => ({
	attack: t("controls.layerNote.attack"),
	thwart: t("controls.layerNote.thwart"),
	recover: t("controls.layerNote.recover"),
	changeForm: t("controls.layerNote.changeForm"),
	undo: t("controls.layerNote.undo"),
	endTurn: t("controls.layerNote.endTurn"),
	ability1: t("controls.layerNote.ability1"),
	ability2: t("controls.layerNote.ability2"),
	ability3: t("controls.layerNote.ability3"),
	ability4: t("controls.layerNote.ability4"),
	pagePrevious: t("controls.layerNote.page"),
	pageNext: t("controls.layerNote.page")
});
function layerRowOf(row, trigger) {
	return {
		id: row.action,
		glyphs: [...trigger ? [trigger] : [], ...row.glyph ? [row.glyph] : []],
		action: row.label,
		note: layerNotes()[row.action] ?? ""
	};
}
/** The "HOLD LT" and "HOLD RT" sections of the BUTTONS list: the trigger plus the button, for this pad. */
function padLayerSectionsOf(family, swap) {
	const section = (layer, id, title) => {
		const sheet = layerSheet(layer, family, swap);
		return {
			id,
			title,
			rows: sheet.rows.map((row) => layerRowOf(row, sheet.trigger))
		};
	};
	return [section("lt", "holdLt", t("controls.holdLt")), section("rt", "holdRt", t("controls.holdRt"))];
}
/** The BUTTONS list for a family, with the Nintendo swap already applied to each glyph. */
function padRowsOf(family, swap) {
	return padRowDefs().map((def) => {
		if (def.combo) {
			const glyphs = def.combo.flatMap((index) => padGlyphSpec(index, family, swap) ?? []);
			return {
				id: def.id,
				glyphs,
				action: def.action,
				note: def.note
			};
		}
		const spec = def.fixed ? fixedFor(def.fixed, family) : def.index === void 0 ? null : padGlyphSpec(def.index, family, swap);
		return {
			id: def.id,
			glyphs: spec ? [spec] : [],
			action: def.action,
			note: def.note
		};
	});
}
var key = (label) => ({
	kind: "key",
	label,
	name: `${label} key`
});
function capsOf(ids, hand) {
	return ids.flatMap((id) => shortcutCaps(id, hand).map(key));
}
function shortcutRow(id, hand, note, action) {
	return {
		id,
		glyphs: shortcutCaps(id, hand).map(key),
		action: action ?? shortcutOf(id).label,
		note
	};
}
/** The team rail's View or Act row: the modifier once, then each seat's key (Shift F1 F2 F3 F4). */
function seatRow(prefix, hand) {
	const first = shortcutCaps(`${prefix}1`, hand);
	const digits = [
		2,
		3,
		4
	].map((seat) => shortcutCaps(`${prefix}${seat}`, hand).at(-1));
	return {
		id: prefix,
		glyphs: [...first, ...digits].map(key),
		action: t(prefix === "viewSeat" ? "controls.kb.viewSeat.action" : "controls.kb.actSeat.action"),
		note: t(prefix === "viewSeat" ? "controls.kb.viewSeat.note" : "controls.kb.actSeat.note")
	};
}
/** The Keyboard tab's groups for the active hand. Arrows, Enter and Esc work under both hands. */
function keyboardGroupsOf(hand = "left") {
	const left = hand === "left";
	return [
		{
			id: "everywhere",
			title: t("controls.group.everywhere"),
			rows: [
				{
					id: "move",
					glyphs: capsOf([
						"moveUp",
						"moveLeft",
						"moveDown",
						"moveRight"
					], hand),
					action: t("controls.kb.move.action"),
					note: t("controls.kb.move.note")
				},
				shortcutRow("select", hand, left ? t("controls.kb.select.leftNote") : t("controls.kb.select.rightNote"), t("controls.kb.select.action")),
				shortcutRow("back", hand, t("controls.kb.back.note"), t("controls.kb.back.action")),
				shortcutRow("inspect", hand, t("controls.kb.inspect.note")),
				shortcutRow("guide", hand, t("controls.kb.guide.note")),
				{
					id: "tab",
					glyphs: [key("Tab")],
					action: t("controls.kb.tab.action"),
					note: t("controls.kb.tab.note")
				},
				{
					id: "page",
					glyphs: [key("PgUp"), key("PgDn")],
					action: t("controls.kb.page.action"),
					note: t("controls.kb.page.note")
				}
			]
		},
		{
			id: "table",
			title: t("controls.group.table"),
			rows: [
				shortcutRow("attack", hand, t("controls.kb.attack")),
				shortcutRow("thwart", hand, t("controls.kb.thwart")),
				shortcutRow("recover", hand, t("controls.kb.recover")),
				shortcutRow("changeForm", hand, t("controls.kb.changeForm")),
				{
					id: "abilities",
					glyphs: capsOf([
						"ability1",
						"ability2",
						"ability3",
						"ability4"
					], hand),
					action: t("controls.kb.abilities.action"),
					note: t("controls.kb.abilities.note")
				},
				shortcutRow("endTurn", hand, t("controls.kb.endTurn")),
				shortcutRow("undo", hand, t("controls.kb.undo")),
				{
					id: "zones",
					glyphs: capsOf(["zoneUp", "zoneDown"], hand),
					action: t("controls.kb.zones.action"),
					note: t("controls.kb.zones.note")
				},
				shortcutRow("recap", hand, t("controls.kb.recap")),
				shortcutRow("log", hand, t("controls.kb.log")),
				shortcutRow("confirm", hand, t("controls.kb.confirm")),
				shortcutRow("teamUp", hand, t("controls.kb.teamUp")),
				shortcutRow("evidence", hand, t("controls.kb.evidence")),
				shortcutRow("discard", hand, t("controls.kb.discard")),
				shortcutRow("deckLeft", hand, t("controls.kb.deckLeft")),
				seatRow("viewSeat", hand),
				seatRow("actSeat", hand)
			]
		},
		{
			id: "popup",
			title: t("controls.group.popup"),
			rows: [
				shortcutRow("peek", hand, t("controls.kb.peek")),
				shortcutRow("expand", hand, t("controls.kb.expand")),
				{
					id: "choose",
					glyphs: capsOf([
						"ability1",
						"ability2",
						"ability3"
					], hand),
					action: t("controls.kb.choose.action"),
					note: t("controls.kb.choose.note")
				}
			]
		}
	];
}
/** The family, swap and drawing the Controls screen shows for these settings and the last pad seen. */
function controllerStateOf(settings, pad) {
	const family = resolvePadFamily(settings.padGlyphFamily, pad);
	return {
		family,
		swap: usesNintendoSwap(family, settings.nintendoLayout, pad),
		kind: drawingKindOf(family, pad)
	};
}
export { steppedGlyphSize as S, padDisplayName as _, glyphSourceRowInfoOf as a, padRowsOf as b, keyboardGroupsOf as c, nextSettingsAfterHintSize as d, nextSettingsAfterHints as f, nintendoToggleInfoOf as g, nextSettingsAfterPadFamily as h, glyphSizeShare as i, keyboardHandRowInfoOf as l, nextSettingsAfterNintendo as m, controllerStateOf as n, hintSizeRowInfoOf as o, nextSettingsAfterKeyboardHand as p, glyphSizeAtTrack as r, hintsToggleInfoOf as s, controllerCaptionOf as t, nextSettingsAfterGlyphSource as u, padFamilyRowInfoOf as v, padStatusOf as x, padLayerSectionsOf as y };
