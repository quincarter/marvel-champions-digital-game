import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { S as typeRole, b as surface } from "./tokens-73oS1jOt.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
import { n as guideRailWidthFor, t as McGuidePanel } from "./guide-panel-D4gk2lV_.js";
import { d as formFactorFor, o as boardLayout } from "./layout-DGbpO-ga.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/scenes/guide-panel-demo.ts
/**
* Dev-only screenshot/click-through entry point for `McGuidePanel` (guided mode G4b,
* `docs/guided-mode.md` §4), reached with `?screen=guidepanel` (`scenes/boot.ts`'s dev-jump list) —
* there is no in-game way to reach this screen yet (G5c mounts it on the Board). Mirrors
* `scenes/guide-callout-demo.ts`'s own shape: a board-colored area stands in for the table so the rail's
* own contrast against it is checkable, and number keys switch between the three tile-shaped contents.
*/
var CONTENTS = {
	d01: {
		contextLabel: "First game",
		lessons: [
			{
				id: "how-to-win",
				label: "How to win",
				status: "done"
			},
			{
				id: "threat-thwarting",
				label: "Threat & thwarting",
				status: "current",
				progress: "2 / 3"
			},
			{
				id: "paying-for-cards",
				label: "Paying for cards",
				status: "upcoming"
			},
			{
				id: "villain-phase",
				label: "The villain phase",
				status: "upcoming"
			},
			{
				id: "hero-alter-ego",
				label: "Hero vs alter-ego",
				status: "upcoming"
			}
		],
		title: "Knock threat off with thwart",
		body: "Your hero's THW stat is how much [[threat]] you remove. Spider-Woman has 1 — [[thwart|thwarting]] now takes the plan from 4 down to 3. Thwarting uses your hero's action for the turn, just like attacking. Pick one.",
		tip: "A good habit: if threat is more than halfway, thwart. Otherwise, attack.",
		backLabel: "Back",
		continueHint: "Click Thwart to continue",
		nudge: "Want to do something else? Skip this step"
	},
	t02: {
		contextLabel: "Lesson 3 of 5",
		stepLabel: "Step 2 of 4",
		title: "Pay with other cards",
		body: "Venom Blast costs 2. Discard cards from your hand to pay — each one gives the [[resource|resources]] printed at its bottom. Tap Energy — it's worth 2 by itself.",
		extraHeading: "Resource icons",
		extra: [
			{
				label: "Energy",
				swatch: 2056104
			},
			{
				label: "Mental",
				swatch: 2062924
			},
			{
				label: "Physical",
				swatch: 12857387
			},
			{
				label: "Wild — counts as any",
				swatch: 16052195
			}
		],
		progressTicks: 4,
		progressCurrent: 1,
		backLabel: "Back",
		continueHint: "Tap Energy to continue"
	},
	d02: {
		contextLabel: "Lesson 4 of 5",
		title: "Now it's his turn",
		body: "After you end your turn, the villain always does the same three things, in order. You'll make one choice: who takes his hit.",
		extra: [
			{
				label: "Plan advances · 4 → 6",
				done: true
			},
			{
				label: "He attacks you",
				current: true
			},
			{ label: "Encounter card" }
		],
		backLabel: null,
		continueHint: "Hover any dotted word for its rule"
	}
};
var GuidePanelDemoScene = class extends __webpack_exports__default.Scene {
	#panel;
	#boardGraphics;
	#contentKey = "d01";
	#status;
	constructor() {
		super(SCENES.guidePanelDemo);
	}
	create() {
		this.cameras.main.setBackgroundColor(surface.void.css);
		this.add.text(24, 12, "MCGUIDEPANEL DEV DEMO", textStyle(typeRole.label, surface.paper.hex));
		this.add.text(24, 28, "1/2/3: D01/T02/D02 content (D01 has the nudge line)  ·  c: collapse/expand  ·  Tab: focus  ·  Enter: primary  ·  Esc: skip", {
			...textStyle(typeRole.mono, surface.paper.hex, .6),
			fontSize: "10px"
		});
		this.#boardGraphics = this.add.graphics();
		this.#status = this.add.text(24, this.scale.height - 24, "", textStyle(typeRole.mono, surface.paper.hex, .7));
		this.#panel = new McGuidePanel(this, {
			side: "left",
			onBack: () => this.#log("back"),
			onPrimary: () => this.#log("primary"),
			onSkip: () => this.#log("skip"),
			onStop: () => this.#log("stop"),
			onCollapse: () => this.#log("collapse"),
			onExpand: () => this.#log("expand"),
			onLessonSelect: (id) => this.#log(`lesson:${id}`),
			onOpenGlossary: (query) => {
				this.scene.launch(SCENES.rules, {
					initialTab: "glossary",
					initialQuery: query
				});
			}
		});
		this.#redraw();
		window.__mcGuidePanelDebug = {
			setContent: (key) => {
				this.#contentKey = key;
				this.#redraw();
			},
			toggleCollapse: () => {
				if (this.#panel.collapsed) this.#panel.expand();
				else this.#panel.collapse();
			},
			debugRects: () => this.#panel.debugRects(),
			debugTermRects: () => this.#panel.debugTermRects(),
			isCollapsed: () => this.#panel.collapsed,
			lastStatus: () => this.#status.text
		};
		this.input.keyboard?.on("keydown", (event) => {
			if (event.key === "Escape") {
				if (this.#panel.handleEscape()) event.preventDefault();
				return;
			}
			if (event.key === "1") this.#setContent("d01");
			else if (event.key === "2") this.#setContent("t02");
			else if (event.key === "3") this.#setContent("d02");
			else if (event.key === "c") {
				if (this.#panel.collapsed) this.#panel.expand();
				else this.#panel.collapse();
			} else if (event.key === "Tab") {
				event.preventDefault();
				this.#panel.focusNext(event.shiftKey ? -1 : 1);
			} else if (event.key === "Enter") this.#panel.activatePrimary();
			else if (event.key === " ") this.#panel.activateFocused();
		});
		this.scale.on("resize", () => this.#redraw());
	}
	#setContent(key) {
		this.#contentKey = key;
		this.#redraw();
	}
	#redraw() {
		const viewport = {
			x: 0,
			y: 0,
			width: this.scale.width,
			height: this.scale.height
		};
		const formFactor = formFactorFor(viewport.width, viewport.height);
		const railWidth = guideRailWidthFor(viewport.width, formFactor);
		const layout = boardLayout(viewport, {
			playerCount: 1,
			guideRail: {
				side: "left",
				width: railWidth
			}
		});
		this.#boardGraphics.clear();
		this.#boardGraphics.fillStyle(3814959, 1).fillRect(layout.zones.chrome.x, layout.zones.chrome.y + layout.zones.chrome.height, viewport.width, viewport.height - layout.zones.chrome.height);
		this.#boardGraphics.fillStyle(1709842, 1).fillRect(layout.zones.chrome.x, layout.zones.chrome.y, layout.zones.chrome.width, layout.zones.chrome.height);
		const railRect = {
			x: viewport.x,
			y: layout.zones.chrome.y + layout.zones.chrome.height,
			width: railWidth,
			height: viewport.height - layout.zones.chrome.height
		};
		this.#panel.update(CONTENTS[this.#contentKey], railRect);
	}
	#log(action) {
		this.#status.setText(`last action: ${action}`).setPosition(24, this.scale.height - 24);
	}
};
export { GuidePanelDemoScene };
