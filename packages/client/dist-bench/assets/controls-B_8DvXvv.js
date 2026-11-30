import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { D as layoutGlyph, G as i$1, J as b, K as A, O as measureGlyphText, V as ThemeStyles, X as i, a as focusStopsOf, b as o, f as mountElement, h as svgOpTemplate, p as uiSpecOf, r as bindStopFocus, t as domFocusRing } from "./dom-ring-DIjOu6gq.js";
import { t as ownedTabId } from "./tab-activation-DMe6IaD7.js";
import { i as oneOfAt, n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import "./mc-settings-shell-B58HVDq_.js";
import { c as font } from "./tokens-73oS1jOt.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { t as sheetColor } from "./sheet-color-KUPLWwXO.js";
import { a as padGlyphOf, n as detectPad } from "./pad-family-D_HkGtTP.js";
import { s as padGlyphSpec, x as padGlyphArtOf } from "./input-glyph-model-Bok7nXPn.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { T as sceneOpen } from "./input-DMPENlYx.js";
import { t as hintGlyphOf } from "./hint-glyph-H7a-DDLG.js";
import { i as onLanguageChange } from "./language-change-FOdj55m0.js";
import { i as onInputDeviceChange, t as inputDevice } from "./input-device-Dd1CTaHi.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { h as scaledGlyphHeight, i as glyphHeightFor, y as notifyHintSettingsChanged } from "./glyph-placement-Coi3m9df.js";
import { t as addPressShield } from "./press-shield-mFTWGQ8Y.js";
import { t as OverlayMotion } from "./transitions-BhnwY3dE.js";
import { S as steppedGlyphSize, a as glyphSourceRowInfoOf, b as padRowsOf, c as keyboardGroupsOf, d as nextSettingsAfterHintSize, f as nextSettingsAfterHints, g as nintendoToggleInfoOf, h as nextSettingsAfterPadFamily, i as glyphSizeShare, l as keyboardHandRowInfoOf, m as nextSettingsAfterNintendo, n as controllerStateOf, o as hintSizeRowInfoOf, p as nextSettingsAfterKeyboardHand, r as glyphSizeAtTrack, s as hintsToggleInfoOf, t as controllerCaptionOf, u as nextSettingsAfterGlyphSource, v as padFamilyRowInfoOf, x as padStatusOf, y as padLayerSectionsOf } from "./controls-rows-CWwK1_D1.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { t as padLayoutUsable } from "./pad-mapping-dbUknEPe.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/view/controller-shapes.ts
var CONTROLLER_SHAPES = {
	handheld: {
		width: 760,
		height: 470,
		ops: [
			{
				fill: 16777215,
				stroke: 1315086,
				sw: 2,
				k: "rect",
				x: 40,
				y: 6,
				w: 96,
				h: 26
			},
			{
				fill: 16777215,
				stroke: 1315086,
				sw: 2,
				k: "rect",
				x: 624,
				y: 6,
				w: 96,
				h: 26
			},
			{
				k: "text",
				text: "$lt",
				x: 88,
				y: 24,
				size: 12,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "text",
				text: "$rt",
				x: 672,
				y: 24,
				size: 12,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				fill: 1315086,
				k: "path",
				d: "M36,70 C40,50 70,42 120,42 L156,46 L156,66 L44,74 Z"
			},
			{
				fill: 1315086,
				k: "path",
				d: "M724,70 C720,50 690,42 640,42 L604,46 L604,66 L716,74 Z"
			},
			{
				k: "text",
				text: "$lb",
				x: 100,
				y: 62,
				size: 12,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "$rb",
				x: 660,
				y: 62,
				size: 12,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				fill: 16777215,
				stroke: 1315086,
				sw: 3,
				k: "path",
				d: "M70,70 L690,70 C724,70 740,90 742,124 L748,240 C750,282 742,320 724,340 L700,360 L60,360 L36,340 C18,320 10,282 12,240 L18,124 C20,90 36,70 70,70 Z"
			},
			{
				stroke: 1315086,
				sw: 2.5,
				k: "path",
				d: "M44,170 C50,180 52,230 64,260 C78,296 100,316 126,360"
			},
			{
				stroke: 1315086,
				sw: 2.5,
				k: "path",
				d: "M716,170 C710,180 708,230 696,260 C682,296 660,316 634,360"
			},
			{
				fill: 1315086,
				k: "rect",
				x: 212,
				y: 80,
				w: 336,
				h: 250
			},
			{
				k: "text",
				text: "SCREEN",
				x: 380,
				y: 210,
				size: 22,
				weight: 400,
				display: true,
				anchor: "middle",
				color: 1315086,
				alpha: .5,
				spacing: 2
			},
			{
				fill: 16777215,
				stroke: 1315086,
				sw: 3,
				k: "path",
				d: "M50,110 h16 v-16 h16 v16 h16 v16 h-16 v16 h-16 v-16 h-16 Z"
			},
			{
				fill: 15393747,
				stroke: 1315086,
				sw: 3,
				k: "circle",
				cx: 150,
				cy: 126,
				r: 28
			},
			{
				fill: 16777215,
				stroke: 1315086,
				sw: 3,
				k: "circle",
				cx: 150,
				cy: 126,
				r: 18
			},
			{
				fill: 16777215,
				stroke: 1315086,
				sw: 2.5,
				k: "rect",
				x: 104,
				y: 178,
				w: 72,
				h: 68,
				rx: 6
			},
			{
				fill: 1315086,
				k: "rect",
				x: 118,
				y: 80,
				w: 50,
				h: 20,
				rx: 4
			},
			{
				fill: 16777215,
				stroke: 1315086,
				sw: 2.5,
				k: "rect",
				x: 106,
				y: 266,
				w: 64,
				h: 24,
				rx: 12
			},
			{
				stroke: 1315086,
				sw: 2.5,
				alpha: .6,
				k: "line",
				x1: 116,
				y1: 302,
				x2: 160,
				y2: 302
			},
			{
				stroke: 1315086,
				sw: 2.5,
				alpha: .6,
				k: "line",
				x1: 120,
				y1: 312,
				x2: 156,
				y2: 312
			},
			{
				fill: 15393747,
				stroke: 1315086,
				sw: 3,
				k: "circle",
				cx: 610,
				cy: 126,
				r: 28
			},
			{
				fill: 16777215,
				stroke: 1315086,
				sw: 3,
				k: "circle",
				cx: 610,
				cy: 126,
				r: 18
			},
			{
				fill: 1315086,
				k: "circle",
				cx: 690,
				cy: 146,
				r: 14
			},
			{
				fill: 1315086,
				k: "circle",
				cx: 716,
				cy: 120,
				r: 14
			},
			{
				fill: 1315086,
				k: "circle",
				cx: 664,
				cy: 120,
				r: 14
			},
			{
				fill: 1315086,
				k: "circle",
				cx: 690,
				cy: 94,
				r: 14
			},
			{
				k: "text",
				text: "$f0",
				x: 690,
				y: 152,
				size: 15,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "$f1",
				x: 716,
				y: 126,
				size: 15,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "$f2",
				x: 664,
				y: 126,
				size: 15,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "$f3",
				x: 690,
				y: 100,
				size: 15,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				fill: 16777215,
				stroke: 1315086,
				sw: 2.5,
				k: "rect",
				x: 584,
				y: 178,
				w: 72,
				h: 68,
				rx: 6
			},
			{
				fill: 1315086,
				k: "rect",
				x: 592,
				y: 80,
				w: 50,
				h: 20,
				rx: 4
			},
			{
				fill: 16777215,
				stroke: 1315086,
				sw: 2.5,
				k: "rect",
				x: 590,
				y: 266,
				w: 64,
				h: 24,
				rx: 12
			},
			{
				stroke: 1315086,
				sw: 2.5,
				alpha: .6,
				k: "line",
				x1: 600,
				y1: 302,
				x2: 644,
				y2: 302
			},
			{
				stroke: 1315086,
				sw: 2.5,
				alpha: .6,
				k: "line",
				x1: 604,
				y1: 312,
				x2: 640,
				y2: 312
			},
			{
				k: "text",
				text: "$view",
				x: 143,
				y: 94,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "$menu",
				x: 617,
				y: 94,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "L3",
				x: 150,
				y: 130,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "text",
				text: "R3",
				x: 610,
				y: 130,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "text",
				text: "Trackpad",
				x: 140,
				y: 216,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "text",
				text: "Trackpad",
				x: 620,
				y: 216,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "text",
				text: "STEAM",
				x: 138,
				y: 282,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "text",
				text: "QUICK",
				x: 622,
				y: 282,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				stroke: 1315086,
				sw: 2,
				dash: [6, 5],
				k: "rect",
				x: 40,
				y: 384,
				w: 70,
				h: 26
			},
			{
				stroke: 1315086,
				sw: 2,
				dash: [6, 5],
				k: "rect",
				x: 120,
				y: 384,
				w: 70,
				h: 26
			},
			{
				stroke: 1315086,
				sw: 2,
				dash: [6, 5],
				k: "rect",
				x: 570,
				y: 384,
				w: 70,
				h: 26
			},
			{
				stroke: 1315086,
				sw: 2,
				dash: [6, 5],
				k: "rect",
				x: 650,
				y: 384,
				w: 70,
				h: 26
			},
			{
				k: "text",
				text: "L4",
				x: 75,
				y: 402,
				size: 12,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "text",
				text: "L5",
				x: 155,
				y: 402,
				size: 12,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "text",
				text: "R4",
				x: 605,
				y: 402,
				size: 12,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "text",
				text: "R5",
				x: 685,
				y: 402,
				size: 12,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "text",
				text: "Back buttons (dashed): set them in Steam Input",
				x: 380,
				y: 438,
				size: 12,
				weight: 700,
				display: false,
				anchor: "middle",
				color: 1315086,
				alpha: .75
			},
			{
				k: "text",
				text: "STEAM and QUICK stay Steam's. Steam + X opens its keyboard.",
				x: 380,
				y: 458,
				size: 12,
				weight: 400,
				display: false,
				anchor: "middle",
				color: 1315086,
				alpha: .75
			},
			{
				k: "text",
				text: "hold: actions",
				x: 146,
				y: 24,
				size: 12,
				weight: 700,
				display: false,
				anchor: "start",
				color: 1315086,
				alpha: .75
			},
			{
				k: "text",
				text: "hold: abilities",
				x: 614,
				y: 24,
				size: 12,
				weight: 700,
				display: false,
				anchor: "end",
				color: 1315086,
				alpha: .75
			},
			{
				k: "text",
				text: "Prev zone",
				x: 160,
				y: 56,
				size: 12,
				weight: 700,
				display: false,
				anchor: "start",
				color: 1315086,
				alpha: .75
			},
			{
				k: "text",
				text: "Next zone",
				x: 600,
				y: 56,
				size: 12,
				weight: 700,
				display: false,
				anchor: "end",
				color: 1315086,
				alpha: .75
			}
		]
	},
	xbox: {
		width: 454,
		height: 372,
		ops: [
			{
				k: "image",
				src: "xbox",
				x: 6,
				y: 60,
				w: 440,
				h: 305.5
			},
			{
				k: "rect",
				x: 8,
				y: 8,
				w: 32,
				h: 22,
				fill: 16777215,
				stroke: 1315086,
				sw: 2
			},
			{
				k: "text",
				text: "$lt",
				x: 24,
				y: 23,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "text",
				text: "hold: actions",
				x: 46,
				y: 24,
				size: 12,
				weight: 700,
				display: false,
				anchor: "start",
				color: 1315086,
				alpha: .75
			},
			{
				k: "rect",
				x: 8,
				y: 34,
				w: 32,
				h: 22,
				fill: 1315086,
				stroke: 1315086,
				sw: 2
			},
			{
				k: "text",
				text: "$lb",
				x: 24,
				y: 49,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "Prev zone",
				x: 46,
				y: 50,
				size: 12,
				weight: 700,
				display: false,
				anchor: "start",
				color: 1315086,
				alpha: .75
			},
			{
				k: "rect",
				x: 414,
				y: 8,
				w: 32,
				h: 22,
				fill: 16777215,
				stroke: 1315086,
				sw: 2
			},
			{
				k: "text",
				text: "$rt",
				x: 430,
				y: 23,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "text",
				text: "hold: abilities",
				x: 408,
				y: 24,
				size: 12,
				weight: 700,
				display: false,
				anchor: "end",
				color: 1315086,
				alpha: .75
			},
			{
				k: "rect",
				x: 414,
				y: 34,
				w: 32,
				h: 22,
				fill: 1315086,
				stroke: 1315086,
				sw: 2
			},
			{
				k: "text",
				text: "$rb",
				x: 430,
				y: 49,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "Next zone",
				x: 408,
				y: 50,
				size: 12,
				weight: 700,
				display: false,
				anchor: "end",
				color: 1315086,
				alpha: .75
			},
			{
				k: "rect",
				x: 170,
				y: 155,
				w: 48,
				h: 20,
				fill: 16777215,
				stroke: 1315086,
				sw: 2
			},
			{
				k: "text",
				text: "$view",
				x: 194,
				y: 169.5,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "rect",
				x: 234,
				y: 155,
				w: 48,
				h: 20,
				fill: 16777215,
				stroke: 1315086,
				sw: 2
			},
			{
				k: "text",
				text: "$menu",
				x: 258,
				y: 169.5,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "text",
				text: "L3",
				x: 113,
				y: 147,
				size: 12,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "R3",
				x: 283,
				y: 213,
				size: 12,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			}
		]
	},
	playstation: {
		width: 467,
		height: 368,
		ops: [
			{
				k: "image",
				src: "playstation",
				x: 6,
				y: 60,
				w: 455,
				h: 302
			},
			{
				k: "rect",
				x: 8,
				y: 8,
				w: 32,
				h: 22,
				fill: 16777215,
				stroke: 1315086,
				sw: 2
			},
			{
				k: "text",
				text: "$lt",
				x: 24,
				y: 23,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "text",
				text: "hold: actions",
				x: 46,
				y: 24,
				size: 12,
				weight: 700,
				display: false,
				anchor: "start",
				color: 1315086,
				alpha: .75
			},
			{
				k: "rect",
				x: 8,
				y: 34,
				w: 32,
				h: 22,
				fill: 1315086,
				stroke: 1315086,
				sw: 2
			},
			{
				k: "text",
				text: "$lb",
				x: 24,
				y: 49,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "Prev zone",
				x: 46,
				y: 50,
				size: 12,
				weight: 700,
				display: false,
				anchor: "start",
				color: 1315086,
				alpha: .75
			},
			{
				k: "rect",
				x: 427,
				y: 8,
				w: 32,
				h: 22,
				fill: 16777215,
				stroke: 1315086,
				sw: 2
			},
			{
				k: "text",
				text: "$rt",
				x: 443,
				y: 23,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "text",
				text: "hold: abilities",
				x: 421,
				y: 24,
				size: 12,
				weight: 700,
				display: false,
				anchor: "end",
				color: 1315086,
				alpha: .75
			},
			{
				k: "rect",
				x: 427,
				y: 34,
				w: 32,
				h: 22,
				fill: 1315086,
				stroke: 1315086,
				sw: 2
			},
			{
				k: "text",
				text: "$rb",
				x: 443,
				y: 49,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "Next zone",
				x: 421,
				y: 50,
				size: 12,
				weight: 700,
				display: false,
				anchor: "end",
				color: 1315086,
				alpha: .75
			},
			{
				k: "rect",
				x: 64,
				y: 85,
				w: 58,
				h: 22,
				fill: 16777215,
				stroke: 1315086,
				sw: 2
			},
			{
				k: "text",
				text: "$view",
				x: 93,
				y: 100,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "rect",
				x: 346,
				y: 66,
				w: 62,
				h: 22,
				fill: 16777215,
				stroke: 1315086,
				sw: 2
			},
			{
				k: "text",
				text: "$menu",
				x: 377,
				y: 81,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "text",
				text: "L3",
				x: 162,
				y: 210,
				size: 12,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "text",
				text: "R3",
				x: 306,
				y: 210,
				size: 12,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			}
		]
	},
	nintendo: {
		width: 458,
		height: 397,
		ops: [
			{
				k: "image",
				src: "switch",
				x: 6,
				y: 60,
				w: 446,
				h: 331
			},
			{
				k: "rect",
				x: 8,
				y: 8,
				w: 32,
				h: 22,
				fill: 16777215,
				stroke: 1315086,
				sw: 2
			},
			{
				k: "text",
				text: "$lt",
				x: 24,
				y: 23,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "text",
				text: "hold: actions",
				x: 46,
				y: 24,
				size: 12,
				weight: 700,
				display: false,
				anchor: "start",
				color: 1315086,
				alpha: .75
			},
			{
				k: "rect",
				x: 8,
				y: 34,
				w: 32,
				h: 22,
				fill: 1315086,
				stroke: 1315086,
				sw: 2
			},
			{
				k: "text",
				text: "$lb",
				x: 24,
				y: 49,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "Prev zone",
				x: 46,
				y: 50,
				size: 12,
				weight: 700,
				display: false,
				anchor: "start",
				color: 1315086,
				alpha: .75
			},
			{
				k: "rect",
				x: 418,
				y: 8,
				w: 32,
				h: 22,
				fill: 16777215,
				stroke: 1315086,
				sw: 2
			},
			{
				k: "text",
				text: "$rt",
				x: 434,
				y: 23,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "text",
				text: "hold: abilities",
				x: 412,
				y: 24,
				size: 12,
				weight: 700,
				display: false,
				anchor: "end",
				color: 1315086,
				alpha: .75
			},
			{
				k: "rect",
				x: 418,
				y: 34,
				w: 32,
				h: 22,
				fill: 1315086,
				stroke: 1315086,
				sw: 2
			},
			{
				k: "text",
				text: "$rb",
				x: 434,
				y: 49,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "Next zone",
				x: 412,
				y: 50,
				size: 12,
				weight: 700,
				display: false,
				anchor: "end",
				color: 1315086,
				alpha: .75
			},
			{
				k: "rect",
				x: 114,
				y: 34,
				w: 24,
				h: 22,
				fill: 16777215,
				stroke: 1315086,
				sw: 2
			},
			{
				k: "text",
				text: "$view",
				x: 126,
				y: 49,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "rect",
				x: 314,
				y: 34,
				w: 24,
				h: 22,
				fill: 16777215,
				stroke: 1315086,
				sw: 2
			},
			{
				k: "text",
				text: "$menu",
				x: 326,
				y: 49,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "text",
				text: "$f3",
				x: 344,
				y: 125,
				size: 13,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "$f1",
				x: 369,
				y: 150,
				size: 13,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "$f0",
				x: 344,
				y: 175,
				size: 13,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "$f2",
				x: 320,
				y: 150,
				size: 13,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "▲",
				x: 115,
				y: 213,
				size: 9,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "▶",
				x: 139,
				y: 238,
				size: 9,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "▼",
				x: 115,
				y: 263,
				size: 9,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "◀",
				x: 90,
				y: 238,
				size: 9,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "L3",
				x: 115,
				y: 151,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "R3",
				x: 344,
				y: 240,
				size: 11,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 16052195
			},
			{
				k: "text",
				text: "Capture",
				x: 132,
				y: 322,
				size: 9,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			},
			{
				k: "text",
				text: "Home",
				x: 328,
				y: 321,
				size: 9,
				weight: 800,
				display: false,
				anchor: "middle",
				color: 1315086
			}
		]
	}
};
// src/view/controller-labels.ts
/**
* What the controller drawing says (`view/controller-shapes.ts`, drawn by `mc-controller-diagram`): the button label
* each `$` reference stands for on a pad family, and the drawing's own captions in the player's language.
*/
/** The drawing's labels by the reference the shapes use. */
var LABEL_INDEX = {
	$f0: 0,
	$f1: 1,
	$f2: 2,
	$f3: 3,
	$lb: 4,
	$rb: 5,
	$lt: 6,
	$rt: 7,
	$view: 8,
	$menu: 9
};
/** The drawing's own captions, in the current language (`controls.drawing.*`). */
var DRAWING_TEXT = {
	"Prev zone": () => t("controls.drawing.prevZone"),
	"Next zone": () => t("controls.drawing.nextZone"),
	"hold: actions": () => t("controls.drawing.holdActions"),
	"hold: abilities": () => t("controls.drawing.holdAbilities"),
	Trackpad: () => t("controls.drawing.trackpad"),
	"Back buttons (dashed): set them in Steam Input": () => t("controls.drawing.backButtons"),
	"STEAM and QUICK stay Steam's. Steam + X opens its keyboard.": () => t("controls.drawing.steamKeys")
};
function labelOf(ref, family) {
	const index = LABEL_INDEX[ref];
	if (index === void 0) return DRAWING_TEXT[ref]?.() ?? ref;
	return padGlyphOf(family, index)?.label ?? "";
}
/** Controllers drawn from a picture instead of vector shapes (`public/assets/controllers/`). */
var IMAGE_FILES = {
	xbox: "xbox.png",
	switch: "switch.png",
	playstation: "playstation.png"
};
var controllerImageUrl = (src) => `/assets/controllers/${IMAGE_FILES[src]}`;
/** Which picture a pad kind's drawing uses, or null for a vector one. */
function controllerPictureOf(kind) {
	return kind === "xbox" ? "xbox" : kind === "playstation" ? "playstation" : kind === "nintendo" ? "switch" : null;
}
// src/view/controller-diagram.ts
/** A stroke never draws thinner than one screen pixel (`max(1, sw * scale)`): the element passes its scale in `minStroke`. */
function styleOf(op) {
	return {
		...op.fill !== void 0 ? { fill: sheetColor(op.fill, "fill") } : {},
		...op.stroke !== void 0 ? { stroke: sheetColor(op.stroke, "line") } : {},
		...op.stroke !== void 0 ? { sw: op.sw ?? 1 } : {},
		...op.alpha !== void 0 ? { alpha: op.alpha } : {},
		...op.dash ? { dash: op.dash } : {}
	};
}
/** The controller for `kind` wearing `family`'s labels. */
function controllerDiagramOf(kind, family) {
	const shape = CONTROLLER_SHAPES[kind];
	const ops = [];
	const glyphs = [];
	for (let i = 0; i < shape.ops.length; i++) {
		const op = shape.ops[i];
		const label = shape.ops[i + 1];
		if (op.k === "rect" && label?.k === "text") {
			const index = LABEL_INDEX[label.text];
			if (index !== void 0 && padGlyphArtOf(family, index) !== null) {
				const spec = padGlyphSpec(index, family, false);
				if (spec) {
					glyphs.push({
						x: op.x + op.w / 2,
						y: op.y + op.h / 2,
						height: op.h * 1.2,
						maxWidth: op.w * 1.2,
						spec: uiSpecOf(spec)
					});
					i++;
					continue;
				}
			}
		}
		switch (op.k) {
			case "image":
				ops.push({
					k: "image",
					href: controllerImageUrl(op.src),
					x: op.x,
					y: op.y,
					w: op.w,
					h: op.h
				});
				break;
			case "text":
				ops.push({
					k: "text",
					x: op.x,
					y: op.y,
					text: labelOf(op.text, family),
					size: op.size,
					weight: op.weight === 800 || op.weight === 700 ? 800 : 400,
					anchor: op.anchor,
					fill: sheetColor(op.color, "text"),
					...op.alpha !== void 0 ? { alpha: op.alpha } : {},
					...op.spacing ? { spacing: op.spacing } : {},
					font: op.display ? "display" : "body"
				});
				break;
			case "rect":
				ops.push({
					k: "rect",
					x: op.x,
					y: op.y,
					w: op.w,
					h: op.h,
					...op.rx ? { rx: op.rx } : {},
					...styleOf(op)
				});
				break;
			case "circle":
				ops.push({
					k: "circle",
					cx: op.cx,
					cy: op.cy,
					r: op.r,
					...styleOf(op)
				});
				break;
			case "line":
				ops.push({
					k: "line",
					x1: op.x1,
					y1: op.y1,
					x2: op.x2,
					y2: op.y2,
					...styleOf(op)
				});
				break;
			case "path": ops.push({
				k: "path",
				d: op.d,
				...styleOf(op)
			});
		}
	}
	return {
		viewBox: [shape.width, shape.height],
		ops,
		glyphs,
		missing: controllerPictureOf(kind) === null ? void 0 : t("controls.pictureFailed")
	};
}
// src/components/controls/mc-controller-diagram/mc-controller-diagram.styles.ts
var McControllerDiagramStyles = i`
  :host {
    display: block;
    width: 100%;
  }
  .frame {
    position: relative;
    width: 100%;
    aspect-ratio: var(--aspect, 1);
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-line-paper);
    outline-offset: -1px;
  }
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  .glyph {
    position: absolute;
  }
  .missing {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    padding: 12px;
    text-align: center;
    background: var(--mc-fill-parchment);
    color: var(--mc-text-ink);
    font-size: var(--mc-small-12, 12px);
  }
`;
// src/components/controls/mc-controller-diagram/McControllerDiagram.ts
var BODY_MEASURE = (label, size) => measureGlyphText(label, size, `"${font.body}", sans-serif`);
/**
* # Controller diagram
* The Controls screen's controller drawing: its shapes and labels as one inline SVG (the labels stay text nodes, so a
* screen reader and a find-in-page read them) scaled to the element's width, and each button's picture as an `mc-glyph`
* laid over the drawing where the shape's label box is. A label never draws smaller than 8px on screen, and a stroke
* never thinner than one pixel. When the drawing's picture fails to load it says so in words.
*
* @element mc-controller-diagram
* @prop diagram - `ControllerDiagram` (view/controller-diagram.ts): the ops, the glyphs and the viewBox.
*/
var McControllerDiagram = class extends i$1 {
	static styles = [McControllerDiagramStyles];
	static properties = {
		diagram: { attribute: false },
		scale: { state: true },
		failed: { state: true }
	};
	#resize = null;
	constructor() {
		super();
		this.diagram = null;
		this.scale = 1;
		this.failed = false;
	}
	connectedCallback() {
		super.connectedCallback();
		if (typeof ResizeObserver === "undefined") return;
		this.#resize = new ResizeObserver(() => this.#measure());
		this.#resize.observe(this);
	}
	disconnectedCallback() {
		super.disconnectedCallback();
		this.#resize?.disconnect();
		this.#resize = null;
	}
	willUpdate() {
		const box = this.diagram?.viewBox;
		if (box) this.style.setProperty("--aspect", `${box[0]} / ${box[1]}`);
	}
	updated() {
		this.#measure();
	}
	#measure() {
		const width = this.clientWidth;
		const box = this.diagram?.viewBox[0] ?? 0;
		if (width > 0 && box > 0 && Math.abs(this.scale - width / box) > .001) this.scale = width / box;
	}
	/** A label never draws smaller than `MIN_DIAGRAM_FONT` on screen, nor a stroke thinner than one pixel. */
	#scaled(op) {
		if (op.k === "text") return {
			...op,
			size: Math.max(op.size, 8 / this.scale)
		};
		if ("stroke" in op && op.stroke !== void 0) return {
			...op,
			sw: Math.max(op.sw ?? 1, 1 / this.scale)
		};
		return op;
	}
	render() {
		const diagram = this.diagram;
		if (!diagram) return A;
		const [width, height] = diagram.viewBox;
		const hasImage = diagram.ops.some((op) => op.k === "image");
		return b`<div class="frame">
      <svg viewBox=${`0 0 ${width} ${height}`} data-key="controller" aria-hidden="true">
        ${diagram.ops.map((op) => svgOpTemplate(this.#scaled(op), () => this.failed = true))}
      </svg>
      ${diagram.glyphs.map((glyph) => this.#glyph(glyph))}
      ${this.failed && hasImage && diagram.missing ? b`<div class="missing"><span>${diagram.missing}</span></div>` : A}
    </div>`;
	}
	#glyph(glyph) {
		const scale = this.scale;
		const laid = layoutGlyph([glyph.spec], glyph.height * scale, BODY_MEASURE);
		const fit = Math.min(1, glyph.maxWidth * scale / laid.fullWidth);
		const height = glyph.height * scale * fit;
		const width = layoutGlyph([glyph.spec], height, BODY_MEASURE).fullWidth;
		return b`<mc-glyph
      class="glyph"
      style=${o({
			left: `${glyph.x * scale - width / 2}px`,
			top: `${glyph.y * scale - height / 2}px`
		})}
      .specs=${[glyph.spec]}
      .height=${height}
      ground="paper"
      still
    ></mc-glyph>`;
	}
};
// src/components/controls/mc-controller-diagram/mc-controller-diagram.ts
if (!customElements.get("mc-controller-diagram")) customElements.define("mc-controller-diagram", McControllerDiagram);
// src/components/controls/mc-controls-diagram/mc-controls-diagram.styles.ts
var McControlsDiagramStyles = i`
  :host {
    display: block;
    color: var(--mc-text-paper);
  }
  .caption {
    margin: 10px 0 0;
    font-size: var(--mc-small-12, 12px);
    line-height: 1.45;
    opacity: 0.8;
  }
  .test {
    margin: 6px 0 0;
    font-size: var(--mc-small-12, 12px);
    font-weight: 800;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    opacity: 0.75;
  }
`;
// src/components/controls/mc-controls-diagram/McControlsDiagram.ts
/**
* # Controls diagram
* The controller tab's top: the drawing (`mc-controller-diagram`), the caption under it saying what the drawing shows, and,
* while a pad is connected, the line of what the browser reports from it (a pad that is detected but never moves the game
* shows here whether its presses reach the page at all). Read-only.
*
* @element mc-controls-diagram
* @prop input - `ControlsDiagramInput`.
*/
var McControlsDiagram = class extends i$1 {
	static styles = [McControlsDiagramStyles];
	static properties = { input: { attribute: false } };
	constructor() {
		super();
		this.input = null;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		return b`<mc-controller-diagram .diagram=${input.diagram}></mc-controller-diagram>
      <p class="caption"><span>${input.caption}</span></p>
      ${input.testLine === null ? A : b`<p class="test" data-key="input-test"><span>${input.testLine}</span></p>`}`;
	}
};
// src/components/controls/mc-controls-diagram/mc-controls-diagram.ts
if (!customElements.get("mc-controls-diagram")) customElements.define("mc-controls-diagram", McControlsDiagram);
// src/components/controls/mc-controls-list/mc-controls-list.styles.ts
var McControlsListStyles = i`
  :host {
    display: block;
    color: var(--mc-text-paper);
  }
  section {
    margin-top: 16px;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 44px;
    padding: 6px 0;
    border-bottom: 1px solid color-mix(in srgb, var(--mc-line-paper) 25%, transparent);
  }
  .glyphs {
    flex: 0 0 var(--glyph-column, 120px);
    display: flex;
    align-items: center;
    padding-left: 12px;
    min-height: 24px;
  }
  .words {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .action {
    font-size: var(--mc-small-12, 12px);
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }
  .note {
    font-size: var(--mc-small-10, 10px);
    line-height: 1.3;
    opacity: 0.75;
  }
  @media (max-width: 520px) {
    .glyphs {
      flex-basis: 96px;
    }
  }
`;
// src/components/controls/mc-controls-list/McControlsList.ts
/**
* # Controls list
* The lists of what each button or key does, a titled section at a time: each row is its glyph or glyphs, the action and
* where it applies, with a faint rule under it. Read-only. The glyphs are `mc-glyph`s drawn from the live bindings, so a
* remapped or Switch-swapped pad shows what it really presses.
*
* @element mc-controls-list
* @prop sections - `ControlsListSection[]`.
*/
var McControlsList = class extends i$1 {
	static styles = [McControlsListStyles];
	static properties = { sections: { attribute: false } };
	constructor() {
		super();
		this.sections = [];
	}
	render() {
		return b`${this.sections.map((section) => b`<section data-section=${section.id}>
          <mc-section-heading onink .label=${section.title}></mc-section-heading>
          ${section.rows.map((row) => b`<div class="row" data-row=${row.id}>
                <span class="glyphs">
                  ${row.glyphs.length > 0 ? b`<mc-glyph .specs=${row.glyphs} .height=${24} ground="ink" still></mc-glyph>` : A}
                </span>
                <span class="words">
                  <span class="action">${row.action}</span>
                  <span class="note">${row.note}</span>
                </span>
              </div>`)}
        </section>`)}`;
	}
};
// src/components/controls/mc-controls-list/mc-controls-list.ts
if (!customElements.get("mc-controls-list")) customElements.define("mc-controls-list", McControlsList);
// src/components/controls/controls.types.ts
/**
* Everything Settings ▸ Controls' elements say to the scene: one `mc-controls` event (bubbles and composed), listed in
* `GUARDED_EVENTS`. The controls raise `mc-pressed` with one of these as the action; `FeatureRelay` turns that into the
* event.
*/
var CONTROLS_EVENT = "mc-controls";
// src/components/controls/controls.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against ControlsEventDetail). */
var CONTROLS_FEATURE = defineFeature(CONTROLS_EVENT, {
	back: {},
	tab: { id: oneOfAt()(["controller", "keyboard"]) },
	choose: {
		row: oneOfAt()([
			"source",
			"labels",
			"hand"
		]),
		value: ["string"]
	},
	toggle: { row: oneOfAt()(["hints", "nintendo"]) },
	"hint-slide": { share: ["number"] },
	"hint-step": { direction: oneOfAt()([1, -1]) }
});
// src/components/controls/mc-controls-settings/mc-controls-settings.styles.ts
var McControlsSettingsStyles = i`
  :host {
    display: block;
  }
  mc-settings-list {
    --settings-gap: 14px;
    --segments-width: 440px;
  }
  .preview {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
  }
`;
// src/components/controls/mc-controls-settings/McControlsSettings.ts
/**
* # Controls settings
* The settings rows on the ink, an `@mc/ui` `mc-settings-list`: a choice row is `mc-segments` with a heading
* (the pad's labels, the glyph source, the keyboard hand; stops `row:<id>:<value>`), a switch row is `mc-switch-row`
* (the Switch layout and the hints; stop `row:<id>`, dimmed and inert when the platform sets it), and Hint size is
* `mc-volume-slider` with a heading and a live preview (stop `row:hintSize`; its - and + are `hint-size:down` and
* `hint-size:up`). Turning the hints off dims Hint size but leaves it adjustable.
*
* @element mc-controls-settings
* @prop rows - `ControlsSettingRow[]`.
* @fires mc-controls - `choose`, `toggle`, `hint-slide` and `hint-step`.
*/
var McControlsSettings = class extends i$1 {
	static styles = [McControlsSettingsStyles];
	static properties = { rows: { attribute: false } };
	constructor() {
		super();
		this.rows = [];
		new FeatureRelay(this, CONTROLS_FEATURE);
	}
	#say(detail) {
		this.dispatchEvent(new CustomEvent(CONTROLS_EVENT, {
			detail,
			bubbles: true,
			composed: true
		}));
	}
	/** The list's rows: a choice and a switch are generic, the slider is a slot this element fills. */
	#listRow(row) {
		if (row.kind === "choice") return {
			kind: "choice",
			id: row.id,
			heading: row.heading,
			detail: row.detail,
			dimmed: row.dimmed,
			options: row.options.map((option) => ({
				stop: `row:${row.id}:${option.value}`,
				label: option.label,
				selected: option.selected,
				action: {
					type: "choose",
					row: row.id,
					value: option.value
				}
			}))
		};
		if (row.kind === "toggle") return {
			kind: "switch",
			id: row.id,
			stop: `row:${row.id}`,
			title: row.title,
			detail: row.detail,
			state: row.state,
			on: row.on,
			unavailable: row.locked,
			action: {
				type: "toggle",
				row: row.id
			}
		};
		return {
			kind: "slot",
			id: row.id,
			name: row.id
		};
	}
	#slider(row) {
		return b`<mc-volume-slider
      slot="hintSize"
      data-stop=${`row:${row.id}`}
      data-key="hint-size"
      .heading=${row.heading}
      .detail=${row.detail}
      ?dimmed=${row.dimmed}
      .value=${row.value}
      .label=${row.label}
      down-stop="hint-size:down"
      up-stop="hint-size:up"
      @mc-slide=${(event) => {
			event.stopPropagation();
			this.#say({
				type: "hint-slide",
				share: event.detail.share
			});
		}}
      @mc-step=${(event) => {
			event.stopPropagation();
			this.#say({
				type: "hint-step",
				direction: event.detail.direction
			});
		}}
    >
      <span slot="preview" class="preview">
        ${row.preview.map((glyph) => b`<mc-glyph .specs=${[glyph.spec]} .height=${glyph.height} ground="ink" still></mc-glyph>`)}
      </span>
    </mc-volume-slider>`;
	}
	render() {
		if (this.rows.length === 0) return A;
		return b`<mc-settings-list .rows=${this.rows.map((row) => this.#listRow(row))}>
      ${this.rows.map((row) => row.kind === "slider" ? this.#slider(row) : A)}
    </mc-settings-list>`;
	}
};
// src/components/controls/mc-controls-settings/mc-controls-settings.ts
if (!customElements.get("mc-controls-settings")) customElements.define("mc-controls-settings", McControlsSettings);
// src/components/controls/mc-controls-status/mc-controls-status.styles.ts
var McControlsStatusStyles = i`
  :host {
    display: inline-flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    color: var(--mc-text-paper);
    font-size: var(--mc-small-12, 12px);
    font-weight: 700;
    letter-spacing: 0.04em;
    opacity: 0.85;
  }
  .dot {
    flex: none;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    border: 2px solid var(--mc-line-paper);
    opacity: 0.6;
    box-sizing: border-box;
  }
  :host([connected]) .dot {
    background: var(--mc-fill-heal);
    border-color: var(--mc-fill-heal);
    opacity: 1;
  }
  .text {
    min-width: 0;
    overflow-wrap: anywhere;
  }
`;
// src/components/controls/mc-controls-status/McControlsStatus.ts
/**
* # Controls status
* Whether a controller is connected, in words: "Xbox controller connected: <pad>" with a filled dot, or "No controller
* connected" with a hollow one. The words carry the state; the dot only repeats it (a filled and a hollow shape, never
* colour alone). A polite live region, so a pad plugged in is announced.
*
* @element mc-controls-status
* @attr connected - A pad is connected.
* @attr text - The status line, already translated.
*/
var McControlsStatus = class extends i$1 {
	static styles = [McControlsStatusStyles];
	static properties = {
		connected: {
			type: Boolean,
			reflect: true
		},
		text: { type: String }
	};
	constructor() {
		super();
		this.connected = false;
		this.text = "";
	}
	render() {
		return b`<span class="dot" aria-hidden="true"></span><span class="text" role="status">${this.text}</span>`;
	}
};
// src/components/controls/mc-controls-status/mc-controls-status.ts
if (!customElements.get("mc-controls-status")) customElements.define("mc-controls-status", McControlsStatus);
// src/views/controls/mc-controls-page/mc-controls-page.styles.ts
/** Controls' own part of the shared shell: the tab rail and status on one line, then a column at most 860px wide that scrolls. */
var McControlsPageStyles = i`
  :host {
    display: block;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  mc-settings-shell {
    --shell-column: 860px;
    --shell-gap: 18px;
    --shell-pad-top: 8px;
  }
  :host([phone]) mc-settings-shell {
    --shell-gutter: 16px;
  }
  .tabs {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 16px;
    width: 100%;
    max-width: calc(860px + var(--gutter, 24px) * 2);
    margin: 0 auto;
    padding: 12px var(--gutter, 24px) 4px;
    --gutter: 24px;
  }
  :host([phone]) .tabs {
    --gutter: 16px;
  }
  mc-tab-rail {
    flex: 1 1 260px;
    max-width: 360px;
    height: 44px;
  }
  mc-controls-status {
    flex: 1 1 200px;
  }
  .footer {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-top: 12px;
  }
  .footer mc-button {
    width: 200px;
    height: 44px;
  }
`;
// src/views/controls/mc-controls-page/McControlsPage.ts
/**
* # Controls (page)
* Settings ▸ Controls as one element that composes sections and holds no state: the ink `mc-top-bar`, the tab rail (the
* controller and the keyboard) with the pad status line, then one natively scrolling body: the controller drawing and its
* caption, the settings rows, the lists of what each button or key does, and the Remap buttons (dashed, disabled and
* saying why until remapping lands). The scene mounts it, sets `model` and hears `mc-controls`.
*
* Needs `@mc/ui` defined (`mc-top-bar`, `mc-tab-rail`, `mc-segments`, `mc-switch-row`, `mc-volume-slider`, `mc-glyph`,
* `mc-section-heading`, `mc-button`).
*
* @element mc-controls-page
* @prop model - `ControlsPageModel`.
* @attr phone - Set from the model.
* @fires mc-controls - Any section's `ControlsEventDetail`.
*/
var McControlsPage = class extends i$1 {
	static styles = [ThemeStyles, McControlsPageStyles];
	static properties = {
		model: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.phone = false;
		new FeatureRelay(this, CONTROLS_FEATURE);
	}
	willUpdate() {
		this.phone = this.model?.phone ?? false;
	}
	/** The scrolling body (the stick and the Page keys move it). */
	get scroller() {
		return this.renderRoot.querySelector("mc-settings-shell")?.scroller ?? null;
	}
	#say(detail) {
		this.dispatchEvent(new CustomEvent(CONTROLS_EVENT, {
			detail,
			bubbles: true,
			composed: true
		}));
	}
	#back = (event) => {
		event.stopPropagation();
		this.#say({ type: "back" });
	};
	#activate = (event) => {
		const id = ownedTabId(event, { tabs: this.model?.tabs ?? [] });
		if (id !== null) this.#say({
			type: "tab",
			id
		});
	};
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-settings-shell
      .heading=${m.bar.title}
      .backLabel=${m.bar.backLabel}
      .backGlyph=${m.bar.backGlyph}
      .max=${1120}
      ?compact=${m.phone}
      body-key="controls-body"
      @mc-shell-back=${this.#back}
    >
      <div slot="tabs" class="tabs">
        <mc-tab-rail .tabs=${m.tabs} .selected=${m.tab} prefix="tab:" @mc-activate=${this.#activate}></mc-tab-rail>
        <mc-controls-status .connected=${m.status.connected} .text=${m.status.text}></mc-controls-status>
      </div>
      ${m.diagram ? b`<mc-controls-diagram .input=${m.diagram}></mc-controls-diagram>` : A}
      <mc-controls-settings .rows=${m.settings}></mc-controls-settings>
      <mc-controls-list .sections=${m.sections}></mc-controls-list>
      <div class="footer">
        ${m.footer.labels.map((label, index) => b`<mc-button
              kind="quiet"
              data-key=${`footer:${index}`}
              .label=${label}
              disabled
              .reason=${m.footer.reason}
            ></mc-button>`)}
      </div>
    </mc-settings-shell>`;
	}
};
// src/views/controls/mc-controls-page/mc-controls-page.ts
if (!customElements.get("mc-controls-page")) customElements.define("mc-controls-page", McControlsPage);
// src/view/pad-input-test.ts
/**
* The Controls screen's input test: what the browser itself reports from the connected pad, read straight from
* `navigator.getGamepads()` rather than through Phaser, so a pad that is detected but never moves the game shows
* whether its presses reach the page at all (the Linux webview, 2026-10-24).
*/
/** A stick past this reads as moved. */
var AXIS_MOVED = .5;
/** What is pressed or pushed right now on the first connected pad, e.g. "button 0, axis 1", or null for nothing. */
function padInputNow(pads) {
	const pad = pads.find((candidate) => candidate?.connected);
	if (!pad) return null;
	const parts = [];
	pad.buttons.forEach((button, index) => {
		if (button.pressed) parts.push(`button ${index}`);
	});
	pad.axes.forEach((value, index) => {
		if (Math.abs(value) >= AXIS_MOVED) parts.push(`axis ${index}`);
	});
	return parts.length > 0 ? parts.join(", ") : null;
}
/** The test line: the last input seen (kept after release), and a note when the game cannot read the pad's layout. */
function padInputTestLine(lastSeen, mapping, userAgent = globalThis.navigator?.userAgent ?? "") {
	const seen = lastSeen === null ? t("controls.test.press") : t("controls.test.last", { input: lastSeen });
	return mapping === null || padLayoutUsable(mapping, userAgent) ? seen : t("controls.test.nonStandard", {
		seen,
		mapping
	});
}
// src/scenes/controls/controls-compose.ts
var remapButtonsLabel = () => t("controls.remap.buttons");
var remapKeysLabel = () => t("controls.remap.keys");
var choiceRow = (id, info, phone) => ({
	kind: "choice",
	id,
	heading: info.title,
	detail: info.detail,
	dimmed: info.dimmed === true,
	options: info.options.map((option) => ({
		value: option.value,
		label: phone && option.value === "playstation" ? "PS" : option.label,
		selected: option.value === info.selected
	}))
});
var sectionOf = (id, title, rows) => ({
	id,
	title,
	rows: rows.map((row) => ({
		id: row.id,
		glyphs: row.glyphs.map((spec) => uiSpecOf(spec)),
		action: row.action,
		note: row.note
	}))
});
function composeControls(input) {
	const { settings, tab, pad } = input;
	const state = controllerStateOf(settings, pad);
	const nintendo = nintendoToggleInfoOf(settings, pad);
	const hints = hintsToggleInfoOf(settings);
	const hintSize = hintSizeRowInfoOf(settings);
	const toggle = (info) => ({
		kind: "toggle",
		id: info.id,
		title: info.title,
		detail: info.detail,
		state: info.locked ? info.locked.chip : info.on ? t("settings.toggleOn") : t("settings.toggleOff"),
		on: info.on,
		locked: info.locked !== void 0
	});
	const first = padGlyphSpec(0, state.family, state.swap);
	const specs = [...first ? [first] : [], {
		kind: "key",
		label: "Space",
		name: "Space"
	}];
	const previewHeight = scaledGlyphHeight(glyphHeightFor(40), hintSize.percent);
	const slider = {
		kind: "slider",
		id: "hintSize",
		heading: hintSize.title,
		detail: hintSize.detail,
		value: glyphSizeShare(hintSize.percent) * 100,
		label: `${hintSize.percent}%`,
		dimmed: hintSize.dimmed,
		preview: specs.map((spec) => ({
			spec: uiSpecOf(spec),
			height: previewHeight
		}))
	};
	const controller = tab === "controller";
	const settingRows = controller ? [
		choiceRow("labels", padFamilyRowInfoOf(settings), input.phone),
		toggle(nintendo),
		toggle(hints),
		choiceRow("source", glyphSourceRowInfoOf(settings), input.phone),
		slider
	] : [
		choiceRow("hand", keyboardHandRowInfoOf(settings), input.phone),
		toggle(hints),
		choiceRow("source", glyphSourceRowInfoOf(settings), input.phone),
		slider
	];
	const sections = controller ? [sectionOf("buttons", t("controls.section.buttons"), padRowsOf(state.family, state.swap)), ...padLayerSectionsOf(state.family, state.swap).map((layer) => sectionOf(layer.id, layer.title, layer.rows))] : keyboardGroupsOf(settings.keyboardHand).map((group) => sectionOf(group.id, group.title, group.rows));
	const status = padStatusOf(input.connectedId, pad);
	return {
		phone: input.phone,
		bar: {
			title: t("settings.controls.title"),
			backLabel: input.backLabel,
			backGlyph: input.backGlyph
		},
		tabs: [{
			id: "controller",
			label: t("controls.tab.controller")
		}, {
			id: "keyboard",
			label: t("controls.tab.keyboard")
		}],
		tab,
		status,
		diagram: controller ? {
			diagram: controllerDiagramOf(state.kind, state.family),
			caption: controllerCaptionOf(state.family, pad, state.swap),
			testLine: input.testMapping === null ? null : padInputTestLine(input.inputSeen, input.testMapping)
		} : null,
		settings: settingRows,
		sections,
		footer: {
			labels: controller ? [remapButtonsLabel(), t("controls.reset")] : [remapKeysLabel()],
			reason: t("controls.remap.reason")
		}
	};
}
// src/scenes/controls.ts
/**
* Settings ▸ Controls (`docs/controller-support.md` "Controls screen"): the controller drawn for the active family
* with the button list beside it, and the keyboard's shortcuts. Read-only for now; the Remap buttons are drawn dashed
* and disabled.
*
* Thin by rule: every word comes from `view/controls-rows.ts`, the drawing from `view/controller-diagram.ts`, the page's
* shape from `scenes/controls/controls-compose.ts`. Settings changes go through `appSession().settings`, the same set path
* `scenes/settings.ts` uses.
*
* **The screen is one custom element**, `mc-controls-page` (`views/controls/`), composing the sections in
* `components/controls/` (the controller drawing, the settings rows, the lists, the pad status) under an `mc-top-bar`.
* The key and pad legend is built from the live bindings every time the scene composes, so a different pad or a changed
* setting shows at once. The scene keeps the focus route (ring in the panel layer, `dom/dom-ring.ts`), the press shield, the
* entrance and exit motion and the choices.
*/
/** The tab Controls last showed, so it reopens where the player left it (the keyboard when no pad is in use). */
var lastTab = null;
/** The connected pad, or null: read fresh each compose. */
function connectedPad() {
	const pads = globalThis.navigator?.getGamepads?.() ?? [];
	for (const pad of pads) if (pad?.connected) return pad;
	return null;
}
var ControlsOverlay = class extends __webpack_exports__default.Scene {
	#render = new SceneRender(() => sceneOpen(this));
	#route = null;
	#mounted = null;
	#glyphs;
	#motion = new OverlayMotion();
	#anchor = null;
	#tab = "controller";
	/** The last input the test line under the caption has seen, and whether it is showing (a pad is connected). */
	#inputSeen = null;
	#hasTestLine = false;
	#stamp = 0;
	constructor() {
		super(SCENES.controls);
	}
	create(data = {}) {
		this.#render.reopen();
		this.sys.settings.data = {};
		this.#motion = new OverlayMotion();
		this.input.enabled = true;
		this.#tab = data.tab ?? lastTab ?? (inputDevice().mode === "keyboard" ? "keyboard" : "controller");
		this.#inputSeen = null;
		const { width, height } = this.scale.gameSize;
		addPressShield(this, {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#anchor = this.add.graphics();
		const mounted = mountElement(this, "mc-controls-page", {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#mounted = mounted;
		mounted.region.follow(this.#anchor);
		mounted.element.addEventListener("mc-controls", (event) => this.#heard(event.detail));
		const unbind = bindStopFocus(mounted.element, (key) => this.#route?.focusKey(key));
		this.#glyphs = new ControlGlyphs(this, () => this.#draw());
		const pollInput = () => {
			if (!this.#hasTestLine) return;
			const now = padInputNow(globalThis.navigator?.getGamepads?.() ?? []);
			if (now === null || now === this.#inputSeen) return;
			this.#inputSeen = now;
			this.#draw();
		};
		this.events.on(__webpack_exports__default.Scenes.Events.UPDATE, pollInput);
		const redraw = () => {
			if (this.sys.isActive()) this.#draw();
		};
		this.scale.on("resize", redraw, this);
		const offLanguage = onLanguageChange(redraw);
		let lastMode = inputDevice().mode;
		let lastPad = inputDevice().pad;
		const unsubscribe = onInputDeviceChange((state) => {
			if (state.mode === lastMode && state.pad === lastPad) return;
			lastMode = state.mode;
			lastPad = state.pad;
			redraw();
		});
		window.addEventListener("gamepadconnected", redraw);
		window.addEventListener("gamepaddisconnected", redraw);
		this.#route = new FocusRoute(this, {
			ring: domFocusRing,
			onCancel: () => this.#close(),
			onScroll: (_dx, dy) => this.#scroller()?.scrollBy({ top: dy }),
			onPage: (direction) => this.#scroller()?.scrollBy({ top: direction * Math.max(120, (this.#scroller()?.clientHeight ?? 0) - 60) })
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#render.close();
			this.scale.off("resize", redraw, this);
			this.events.off(__webpack_exports__default.Scenes.Events.UPDATE, pollInput);
			offLanguage();
			unsubscribe();
			unbind();
			this.#glyphs.dispose();
			window.removeEventListener("gamepadconnected", redraw);
			window.removeEventListener("gamepaddisconnected", redraw);
			this.#mounted = null;
		});
		this.#exposeDebug();
		this.#draw();
	}
	/** Headless click-through hook only: the hint slider's parts where they are drawn now, for the e2e specs. */
	#exposeDebug() {
		window.__mcControlsDebug = {
			hintSlider: () => {
				const mounted = this.#mounted;
				if (!mounted) return null;
				const box = (mounted.element.shadowRoot?.querySelector("mc-controls-settings")?.shadowRoot?.querySelector("mc-volume-slider"))?.shadowRoot;
				const rectOf = (target) => target ? mounted.region.rectOf(target) : null;
				const [down, up] = [...box?.querySelectorAll("mc-button") ?? []];
				const track = rectOf(box?.querySelector(".track"));
				const percent = rectOf(box?.querySelector(".label"));
				const viewport = rectOf(this.#scroller());
				const downRect = rectOf(down);
				const upRect = rectOf(up);
				return viewport && track && downRect && upRect && percent ? {
					track,
					down: downRect,
					up: upRect,
					percent,
					viewport
				} : null;
			},
			revealHintSlider: () => mountedSlider(this.#mounted?.element)?.scrollIntoView({ block: "center" })
		};
	}
	#scroller() {
		return this.#mounted?.element.scroller ?? null;
	}
	#close() {
		this.#motion.exit(this, () => this.scene.stop());
	}
	#setTab(tab) {
		if (tab === this.#tab) return;
		this.#tab = tab;
		lastTab = tab;
		this.#scroller()?.scrollTo({ top: 0 });
		this.#draw();
	}
	#set(next) {
		appSession().settings = next;
		notifyHintSettingsChanged();
		this.#draw();
	}
	/** The Hint size row's new value (a tap or drag on the track, a step): saved and the hints on the board resized. */
	#setHintSize(value) {
		const current = appSession().settings;
		if (current.glyphSize !== value) appSession().settings = nextSettingsAfterHintSize(current, value);
		notifyHintSettingsChanged();
		this.#draw();
	}
	#heard(detail) {
		if (this.#motion.leaving) return;
		const settings = appSession().settings;
		switch (detail.type) {
			case "back": return this.#close();
			case "tab": return this.#setTab(detail.id);
			case "choose":
				if (detail.row === "labels") this.#set(nextSettingsAfterPadFamily(settings, detail.value));
				else if (detail.row === "source") this.#set(nextSettingsAfterGlyphSource(settings, detail.value));
				else this.#set(nextSettingsAfterKeyboardHand(settings, detail.value));
				return;
			case "toggle": return this.#set(detail.row === "nintendo" ? nextSettingsAfterNintendo(settings) : nextSettingsAfterHints(settings));
			case "hint-slide": return this.#setHintSize(glyphSizeAtTrack(detail.share, {
				x: 0,
				width: 1
			}));
			case "hint-step": return this.#setHintSize(steppedGlyphSize(settings.glyphSize, detail.direction));
		}
	}
	#draw() {
		const mounted = this.#mounted;
		if (this.#motion.leaving || !mounted) return;
		const { region, element } = mounted;
		const { width, height } = this.scale.gameSize;
		const stamp = ++this.#stamp;
		const form = formFactorFor(width, height);
		const phone = form === "phone" || form === "phoneLandscape";
		const connected = connectedPad();
		const pad = inputDevice().pad ?? (connected === null ? null : detectPad(connected.id));
		const testPad = this.#tab === "controller" ? connected : null;
		this.#hasTestLine = testPad !== null;
		this.#glyphs.reset();
		const backGlyph = this.#glyphs.glyph("back", ["cancel"], "ink", 44);
		this.#glyphs.settled();
		region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		element.model = composeControls({
			settings: appSession().settings,
			tab: this.#tab,
			phone,
			pad,
			connectedId: connected?.id ?? null,
			testMapping: testPad?.mapping ?? null,
			inputSeen: this.#inputSeen,
			backLabel: phone ? "◂" : "◂ " + t("guide.back"),
			backGlyph: hintGlyphOf(backGlyph)
		});
		this.#motion.enter(this, {
			scrim: [],
			panels: this.#anchor ? [this.#anchor] : []
		});
		this.#render.render(element, () => {
			if (stamp !== this.#stamp || !this.#mounted) return;
			const stops = focusStopsOf(element, (target) => region.rectOf(target));
			const size = stops.get("row:hintSize");
			if (size) stops.set("row:hintSize", {
				...size,
				adjust: (direction) => this.#setHintSize(steppedGlyphSize(appSession().settings.glyphSize, direction))
			});
			const order = [
				"back",
				"tab:controller",
				"tab:keyboard",
				...[...stops.keys()].filter((key) => key.startsWith("row:"))
			];
			this.#route?.set(order.filter((key) => stops.has(key)), stops);
		});
	}
};
/** The Hint size slider element, through the page's open shadow roots. */
function mountedSlider(page) {
	return page?.shadowRoot?.querySelector("mc-controls-settings")?.shadowRoot?.querySelector("mc-volume-slider") ?? null;
}
export { ControlsOverlay };
