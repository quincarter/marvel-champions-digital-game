import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { S as typeRole, b as surface } from "./tokens-73oS1jOt.js";
import { l as textStyle } from "./theme-Cwdm7LOU.js";
import { n as McTermText, t as McTooltip } from "./tooltip-Ds9698kY.js";
import { r as tooltipContentOf } from "./term-text-model-DQS9Vdfn.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/scenes/term-text-demo.ts
/**
* Dev-only screenshot/click-through entry point for `McTermText`/`McTooltip` (guided mode G3b,
* `docs/guided-mode.md` §4), reached with `?screen=termtext` (`scenes/boot.ts`'s dev-jump list) — there
* is no in-game way to reach this screen; it exists only so this pair of widgets can be exercised by
* hand and by a headless click-through before any real guide surface (G4a) embeds them.
*
* Two `McTermText` blocks share one `McTooltip`, over a plain paper ground: a short one near the top
* (for an "opens near the top edge, flips below" check) and a longer paragraph lower down. Tab cycles
* keyboard focus across both blocks' terms one at a time (`McTermText#focusNext`), Enter/Space opens the
* focused term, and Escape closes an open tooltip (`McTooltip#handleEscape`, consulted first — this
* scene is the only one on the stack here, so the usual multi-scene Escape ordering gotcha
* (`ui/coach-state.ts`) doesn't apply, but the call shape still matches what a real host scene would do).
*
* **Coordinating `setTermsEnabled` across blocks.** With more than one `McTermText` sharing a tooltip, the
* host — this scene today, a real guide surface later — is the only thing that knows about every block, so
* it's the one that calls `setTermsEnabled` on all of them when any one opens or closes (`McTermText`'s own
* doc comment on that method has the "why": a term zone the open tooltip visually covers is still
* hit-testable unless disabled, and can otherwise steal the pointer on its way to the tooltip's own link).
*/
var TOP_TEXT = "This lesson is about [[threat]]. Once the [[mainScheme]] reaches its printed value, you lose the game.";
var BODY_TEXT = "Every [[villainPhase]], the villain adds [[acceleration]] to the main scheme, then activates against you. If you're in [[heroAlterEgoForm]], playing an [[ally]] or a [[resource]] card can help you [[thwart]] next turn. A card you can't afford to play stays in hand until you [[flip]] or [[recover]]. If you're [[exhausted|exhausted]], you can't act again until something [[ready|readies]] you.";
var TermTextDemoScene = class extends __webpack_exports__default.Scene {
	#tooltip;
	#blocks = [];
	#focusedBlock = -1;
	constructor() {
		super(SCENES.termTextDemo);
	}
	create() {
		this.cameras.main.setBackgroundColor(surface.paper.css);
		this.add.text(24, 16, "MCTERMTEXT DEV DEMO", textStyle(typeRole.pageTitle, surface.ink.hex));
		this.#tooltip = new McTooltip(this);
		const width = Math.min(420, this.scale.width - 48);
		const top = new McTermText(this, {
			x: 24,
			y: 72,
			width,
			text: TOP_TEXT,
			onTermOpen: (term, rect) => this.#openTooltip(term, rect),
			onTermClose: () => this.#closeTooltip()
		});
		this.#blocks.push(top);
		const body = new McTermText(this, {
			x: 24,
			y: 72 + top.height + 32,
			width,
			text: BODY_TEXT,
			onTermOpen: (term, rect) => this.#openTooltip(term, rect),
			onTermClose: () => this.#closeTooltip()
		});
		this.#blocks.push(body);
		window.__mcTermTextDebug = {
			terms: [top, body].flatMap((block, blockIndex) => block.debugTermRects().map((rect) => ({
				blockIndex,
				...rect
			}))),
			linkRect: () => this.#tooltip.linkRect
		};
		this.input.keyboard?.on("keydown", (event) => {
			if (event.key === "Escape") {
				if (this.#tooltip.handleEscape()) event.preventDefault();
				return;
			}
			if (event.key === "Tab") {
				event.preventDefault();
				this.#closeTooltip();
				this.#focusNext(event.shiftKey ? -1 : 1);
				return;
			}
			if (event.key === "Enter" || event.key === " ") this.#blocks[this.#focusedBlock]?.activateFocused();
		});
	}
	#focusNext(direction) {
		if (this.#blocks.length === 0) return;
		if (this.#focusedBlock < 0) this.#focusedBlock = direction > 0 ? 0 : this.#blocks.length - 1;
		let attempts = 0;
		while (attempts < this.#blocks.length) {
			if (this.#blocks[this.#focusedBlock].focusNext(direction)) return;
			this.#blocks[this.#focusedBlock]?.blur();
			this.#focusedBlock = (this.#focusedBlock + direction + this.#blocks.length) % this.#blocks.length;
			attempts += 1;
		}
	}
	#openTooltip(term, anchor) {
		const content = tooltipContentOf(term);
		if (!content) return;
		for (const block of this.#blocks) block.setTermsEnabled((id) => id === term.id);
		const viewport = {
			x: 0,
			y: 0,
			width: this.scale.width,
			height: this.scale.height
		};
		this.#tooltip.show(anchor, content, viewport, () => {
			this.scene.launch(SCENES.rules, {
				initialTab: "glossary",
				initialQuery: content.title
			});
		}, () => this.#setAllTermsEnabled());
	}
	#closeTooltip() {
		this.#tooltip.hide();
		this.#setAllTermsEnabled();
	}
	#setAllTermsEnabled() {
		for (const block of this.#blocks) block.setTermsEnabled(() => true);
	}
};
export { TermTextDemoScene };
