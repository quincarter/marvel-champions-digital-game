import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i, a as focusStopsOf, f as mountElement, r as bindStopFocus, t as domFocusRing } from "./dom-ring-DIjOu6gq.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import "./mc-settings-shell-B58HVDq_.js";
import { t as switchRow } from "./switch-row-BenSlhwv.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { T as sceneOpen } from "./input-DMPENlYx.js";
import { t as hintGlyphOf } from "./hint-glyph-H7a-DDLG.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { i as onLanguageChange } from "./language-change-FOdj55m0.js";
import { t as addPressShield } from "./press-shield-mFTWGQ8Y.js";
import { t as OverlayMotion } from "./transitions-BhnwY3dE.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { t as progressionGuideOf } from "./progression-guide-BmmkNL3C.js";
import { a as rowTapOf, c as tapOf, i as printAndPlayTapOf, l as unlockAllRowOf, n as pointsRowOf, o as switchLabel, r as printAndPlayRowOf, s as switchToggleable, u as unlockListRowsOf } from "./unlocks-model-OJujmMci.js";
import { f as setUnlockPrefs, p as unlocks } from "./progression-CQTdvYyC.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { n as askToUnlock } from "./unlock-confirm-CLftUP1f.js";
// src/components/unlocks/mc-unlocks-guide/mc-unlocks-guide.styles.ts
var McUnlocksGuideStyles = i`
  :host {
    display: block;
    min-height: 0;
    color: var(--mc-text-paper);
  }
  .scroller {
    position: relative;
    height: 100%;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding-right: 12px;
  }
  section {
    margin-bottom: 18px;
  }
  h3 {
    margin: 0 0 6px;
    font-family: var(--mc-font-display);
    font-size: 18px;
    font-weight: 400;
    letter-spacing: 0.04em;
  }
  p,
  li {
    font-size: var(--mc-small-12, 12px);
    line-height: 1.5;
    opacity: 0.88;
  }
  p {
    margin: 0 0 6px;
  }
  ul {
    margin: 0;
    padding-left: 18px;
  }
  li {
    margin-bottom: 4px;
  }
`;
// src/components/unlocks/mc-unlocks-guide/McUnlocksGuide.ts
/**
* # Unlocks guide
* "How it works": every section of the progression guide, top to bottom, in one natively scrolling region. Read-only.
*
* @element mc-unlocks-guide
* @prop sections - `GuideSection[]` (heading, paragraphs, bullets), already translated.
*/
var McUnlocksGuide = class extends i$1 {
	static styles = [McUnlocksGuideStyles];
	static properties = { sections: { attribute: false } };
	constructor() {
		super();
		this.sections = [];
	}
	/** The scrolling element. */
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	/** Scrolls so section `index` starts at the top. */
	showSection(index) {
		const section = this.renderRoot.querySelector(`[data-section="${index}"]`);
		const scroller = this.scroller;
		if (section && scroller) scroller.scrollTo({ top: section.offsetTop - scroller.offsetTop });
	}
	render() {
		return b`<div class="scroller" data-key="guide-text">
      ${this.sections.map((section, index) => b`<section data-section=${index}>
            <h3>${section.heading}</h3>
            ${section.paragraphs.map((text) => b`<p>${text}</p>`)}
            ${section.bullets.length > 0 ? b`<ul>
                    ${section.bullets.map((text) => b`<li>${text}</li>`)}
                  </ul>` : ""}
          </section>`)}
    </div>`;
	}
};
// src/components/unlocks/mc-unlocks-guide/mc-unlocks-guide.ts
if (!customElements.get("mc-unlocks-guide")) customElements.define("mc-unlocks-guide", McUnlocksGuide);
// src/components/unlocks/unlocks.types.ts
/**
* Everything Settings ▸ Unlocks' elements say to the scene: one `mc-unlocks` event (bubbles and composed), listed in
* `GUARDED_EVENTS`. The controls raise `mc-pressed` with one of these as the action; `FeatureRelay` turns that into the
* event.
*/
var UNLOCKS_EVENT = "mc-unlocks";
// src/components/unlocks/unlocks.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against UnlocksEventDetail). */
var UNLOCKS_FEATURE = defineFeature(UNLOCKS_EVENT, {
	back: {},
	guide: {},
	all: {},
	pnp: {},
	row: { id: ["string"] }
});
// src/components/unlocks/mc-unlocks-list/mc-unlocks-list.styles.ts
var McUnlocksListStyles = i`
  :host {
    display: block;
    min-height: 0;
    color: var(--mc-text-paper);
  }
  .scroller {
    height: 100%;
    overflow-y: auto;
    overscroll-behavior: contain;
    /* The scrollbar's room is taken from the shell's gutter, not from the rows: the switches above run to the same edge. */
    padding-right: 14px;
    margin-right: -14px;
  }
  .section {
    margin: 14px 0 4px;
    font-size: var(--mc-small-11, 11px);
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    opacity: 0.8;
  }
  .wave {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 2px 12px;
    padding: 12px 0 6px;
    border-bottom: 1px solid color-mix(in srgb, var(--mc-line-paper) 25%, transparent);
  }
  .wave-title {
    font-family: var(--mc-font-display);
    font-size: 18px;
    letter-spacing: 0.04em;
  }
  .wave-status {
    font-size: var(--mc-small-10, 10px);
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    opacity: 0.8;
  }
  .wave[data-open] .wave-status {
    opacity: 1;
  }
  /* The same switch row as the two switches above the list, at the same edges (no indent of its own). */
  mc-switch-row {
    display: block;
  }
`;
// src/components/unlocks/mc-unlocks-list/McUnlocksList.ts
/**
* # Unlocks list
* The scrolling list of every campaign and wave (with what opens it) and every hero in it: a section title, a wave line
* with its status, or an `mc-switch-row` per campaign, scenario or hero. A campaign's or hero's switch is a focus stop
* `row:<id>`; a wave and a scenario are in view only. Native scrolling.
*
* @element mc-unlocks-list
* @prop rows - `UnlocksListRow[]`.
* @fires mc-unlocks - `{ type: "row", id }`.
*/
var McUnlocksList = class extends i$1 {
	static styles = [McUnlocksListStyles];
	static properties = { rows: { attribute: false } };
	constructor() {
		super();
		this.rows = [];
		new FeatureRelay(this, UNLOCKS_FEATURE);
	}
	/** The scrolling element (the stick and the Page keys move it). */
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	/** The element drawn for a row, to bring it into view. */
	rowElement(id) {
		return this.renderRoot.querySelector(`[data-row="${CSS.escape(id)}"]`);
	}
	#row(row) {
		if (row.kind === "section") return b`<h3 class="section" data-row=${row.id}>${row.title}</h3>`;
		if (row.kind === "wave") return b`<div class="wave" data-row=${row.id} ?data-open=${row.open}>
        <span class="wave-title">${row.title}</span>
        <span class="wave-status">${row.status}</span>
      </div>`;
		return switchRow({
			rowId: row.id,
			stop: row.stop ? `row:${row.id}` : "",
			title: row.title,
			detail: row.detail,
			state: row.state,
			on: row.on,
			mode: row.unavailable ? "unavailable" : "editable",
			action: row.stop ? {
				type: "row",
				id: row.id
			} : null
		});
	}
	render() {
		return this.rows.length === 0 ? A : b`<div class="scroller" data-key="list">
          ${c(this.rows, (row) => row.id, (row) => this.#row(row))}
        </div>`;
	}
};
// src/components/unlocks/mc-unlocks-list/mc-unlocks-list.ts
if (!customElements.get("mc-unlocks-list")) customElements.define("mc-unlocks-list", McUnlocksList);
// src/components/unlocks/mc-unlocks-points/mc-unlocks-points.styles.ts
var McUnlocksPointsStyles = i`
  :host {
    display: block;
    color: var(--mc-text-paper);
  }
  .heading {
    margin: 0;
    font-family: var(--mc-font-display);
    font-size: 20px;
    font-weight: 400;
    letter-spacing: 0.04em;
  }
  .detail {
    margin: 4px 0 0;
    font-size: var(--mc-small-12, 12px);
    line-height: 1.4;
    opacity: 0.8;
  }
`;
// src/components/unlocks/mc-unlocks-points/McUnlocksPoints.ts
/**
* # Unlocks points
* The champion points line at the top of Settings ▸ Unlocks: the reason to play for an unlock rather than switch it on.
* Read-only text.
*
* @element mc-unlocks-points
* @attr heading - The points line, already translated.
* @attr detail - The line under it.
*/
var McUnlocksPoints = class extends i$1 {
	static styles = [McUnlocksPointsStyles];
	static properties = {
		heading: { type: String },
		detail: { type: String }
	};
	constructor() {
		super();
		this.heading = "";
		this.detail = "";
	}
	render() {
		return b`<h2 class="heading">${this.heading}</h2>
      <p class="detail">${this.detail}</p>`;
	}
};
// src/components/unlocks/mc-unlocks-points/mc-unlocks-points.ts
if (!customElements.get("mc-unlocks-points")) customElements.define("mc-unlocks-points", McUnlocksPoints);
// src/components/unlocks/mc-unlocks-switches/mc-unlocks-switches.styles.ts
var McUnlocksSwitchesStyles = i`
  :host {
    display: block;
  }
`;
// src/components/unlocks/mc-unlocks-switches/McUnlocksSwitches.ts
/**
* # Unlocks switches
* The two switches above the list: "Unlock everything" (stop `row:all`) and the print-and-play opt-in (stop `row:pnp`),
* each an `mc-switch-row`.
*
* @element mc-unlocks-switches
* @prop all - `UnlocksSwitchInput`.
* @prop printAndPlay - `UnlocksSwitchInput`.
* @fires mc-unlocks - `{ type: "all" }` or `{ type: "pnp" }`.
*/
var McUnlocksSwitches = class extends i$1 {
	static styles = [McUnlocksSwitchesStyles];
	static properties = {
		all: { attribute: false },
		printAndPlay: { attribute: false }
	};
	constructor() {
		super();
		this.all = null;
		this.printAndPlay = null;
		new FeatureRelay(this, UNLOCKS_FEATURE);
	}
	#row(stop, input, action) {
		if (!input) return A;
		return switchRow({
			stop,
			title: input.title,
			detail: input.detail,
			state: input.state,
			on: input.on,
			action
		});
	}
	render() {
		return b`${this.#row("row:all", this.all, { type: "all" })}${this.#row("row:pnp", this.printAndPlay, { type: "pnp" })}`;
	}
};
// src/components/unlocks/mc-unlocks-switches/mc-unlocks-switches.ts
if (!customElements.get("mc-unlocks-switches")) customElements.define("mc-unlocks-switches", McUnlocksSwitches);
// src/views/unlocks/mc-unlocks-page/mc-unlocks-page.styles.ts
/** Unlocks' own part of the shared shell: one column at most 760px wide, the list taking what the points and switches leave. */
var McUnlocksPageStyles = i`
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
    --shell-column: 760px;
    --shell-gap: 10px;
    --shell-pad-top: 14px;
  }
  mc-unlocks-points,
  mc-unlocks-switches {
    flex: none;
  }
  /* The list and the guide scroll themselves and take what the points and switches leave. */
  mc-unlocks-list,
  mc-unlocks-guide {
    flex: 1 1 0;
    min-height: 0;
  }
`;
// src/views/unlocks/mc-unlocks-page/McUnlocksPage.ts
/**
* # Unlocks (page)
* Settings ▸ Unlocks as one element that composes sections and holds no state: the ink `mc-top-bar` (Back, the title, and
* the door to "How it works" in its end slot), then either the champion points, the two switches and the list, or the
* guide text. The scene mounts it, sets `model` and hears `mc-unlocks`.
*
* Needs `@mc/ui` defined (`mc-top-bar`, `mc-switch-row`, `mc-hint-button`).
*
* @element mc-unlocks-page
* @prop model - `UnlocksPageModel`.
* @attr phone - Set from the model.
* @fires mc-unlocks - Any section's `UnlocksEventDetail`.
*/
var McUnlocksPage = class extends i$1 {
	static styles = [ThemeStyles, McUnlocksPageStyles];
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
		new FeatureRelay(this, UNLOCKS_FEATURE);
	}
	willUpdate() {
		this.phone = this.model?.phone ?? false;
	}
	/** The scrolling element on show: the list's, or the guide's. */
	get scroller() {
		return this.#guide?.scroller ?? this.#list?.scroller ?? null;
	}
	/** Scrolls a guide section to the top (a Settings search result). */
	showGuideSection(index) {
		this.#guide?.showSection(index);
	}
	/** Brings a row into view. */
	showRow(id) {
		this.#list?.rowElement(id)?.scrollIntoView({ block: "nearest" });
	}
	get #list() {
		return this.renderRoot.querySelector("mc-unlocks-list");
	}
	get #guide() {
		return this.renderRoot.querySelector("mc-unlocks-guide");
	}
	#say(detail) {
		this.dispatchEvent(new CustomEvent(UNLOCKS_EVENT, {
			detail,
			bubbles: true,
			composed: true
		}));
	}
	#back = (event) => {
		event.stopPropagation();
		this.#say({ type: "back" });
	};
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-settings-shell
      fixed
      .heading=${m.bar.title}
      .backLabel=${m.bar.backLabel}
      .backGlyph=${m.bar.backGlyph}
      ?compact=${m.phone}
      @mc-shell-back=${this.#back}
    >
      <mc-hint-button
        slot="end"
        kind="onInk"
        data-stop="guide"
        hug
        .label=${m.door.label}
        .glyph=${m.door.glyph}
        @mc-press=${(event) => {
			event.stopPropagation();
			this.#say({ type: "guide" });
		}}
      ></mc-hint-button>
      ${m.guide ? b`<mc-unlocks-guide .sections=${m.sections}></mc-unlocks-guide>` : b`<mc-unlocks-points .heading=${m.points.title} .detail=${m.points.detail}></mc-unlocks-points>
              <mc-unlocks-switches .all=${m.all} .printAndPlay=${m.printAndPlay}></mc-unlocks-switches>
              <mc-unlocks-list .rows=${m.rows}></mc-unlocks-list>`}
    </mc-settings-shell>`;
	}
};
// src/views/unlocks/mc-unlocks-page/mc-unlocks-page.ts
if (!customElements.get("mc-unlocks-page")) customElements.define("mc-unlocks-page", McUnlocksPage);
// src/scenes/unlocks.ts
/**
* Settings ▸ Unlocks: the way around the unlock path (`progression/unlocks.ts`) for a player who doesn't want to
* play through the campaigns. Champion points up top, one "Unlock everything" switch, then a scrolling list of the
* campaigns and of every wave (with what opens it) and every hero in it, each campaign and hero with its own switch.
*
* Anything that costs points asks first (`scenes/unlock-confirm.ts`, shared with every screen that unlocks), saying what it costs, that it
* isn't refunded, and how to earn the same thing by play. Switching something off never asks.
*
* Launched over Settings (`scenes/settings.ts`); Back or Escape stops only this overlay, back to Settings. Rows and
* wording come from `view/unlocks-model.ts`; this scene hands them to the page and saves a choice through
* `setUnlockPrefs`, which every picker reads the next time it draws.
*
* **The screen is one custom element**, `mc-unlocks-page` (`views/unlocks/`), composing the sections in
* `components/unlocks/` (points, switches, list, guide) under an `mc-top-bar`. The scene keeps the press shield, the
* entrance and exit motion, the focus route (ring in the panel layer, `dom/dom-ring.ts`) and the choices.
*/
var switchOf = (row) => ({
	title: row.title,
	detail: row.detail,
	state: row.on ? t("settings.toggleOn") : t("settings.toggleOff"),
	on: row.on
});
var rowOf = (row) => row.kind === "section" || row.kind === "wave" ? row : {
	kind: "switch",
	id: row.id,
	title: row.title,
	detail: row.detail,
	state: switchLabel(row.state),
	on: row.state === "on",
	stop: row.kind === "hero" || row.kind === "campaign",
	unavailable: !switchToggleable(row.state)
};
var UnlocksOverlay = class extends __webpack_exports__default.Scene {
	#render = new SceneRender(() => sceneOpen(this));
	#route = null;
	#mounted = null;
	#glyphs;
	#motion = new OverlayMotion();
	#anchor = null;
	/** Showing "How it works" (`view/progression-guide.ts`) in place of the switches. */
	#guide = false;
	#cameForGuide = false;
	#stamp = 0;
	/** The list's rows by id, to answer a tap. */
	#rows = /* @__PURE__ */ new Map();
	constructor() {
		super(SCENES.unlocks);
	}
	create(data = {}) {
		this.#render.reopen();
		this.sys.settings.data = {};
		this.#motion = new OverlayMotion();
		this.#cameForGuide = data.guideSection !== void 0;
		this.#guide = this.#cameForGuide;
		const { width, height } = this.scale.gameSize;
		addPressShield(this, {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#anchor = this.add.graphics();
		const mounted = mountElement(this, "mc-unlocks-page", {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#mounted = mounted;
		mounted.region.follow(this.#anchor);
		mounted.element.addEventListener("mc-unlocks", (event) => this.#heard(event.detail));
		const unbind = bindStopFocus(mounted.element, (key) => this.#route?.focusKey(key));
		this.#glyphs = new ControlGlyphs(this, () => this.#draw());
		this.#route = new FocusRoute(this, {
			ring: domFocusRing,
			blocked: () => this.scene.isActive(SCENES.unlockConfirm),
			onTab: (direction) => {
				if (this.#guide !== (direction === 1)) this.#showGuide(direction === 1);
			},
			onHomeEnd: (edge) => this.#scroller()?.scrollTo({ top: edge === "home" ? 0 : 1e6 }),
			onCancel: () => this.#guide && !this.#cameForGuide ? this.#showGuide(false) : this.#close(),
			onPage: (direction) => this.#scroller()?.scrollBy({ top: direction * Math.max(120, (this.#scroller()?.clientHeight ?? 0) - 60) }),
			onScroll: (_dx, dy) => this.#scroller()?.scrollBy({ top: dy })
		});
		const onResize = () => this.#draw();
		this.scale.on("resize", onResize, this);
		const offLanguage = onLanguageChange(onResize);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#render.close();
			unbind();
			this.#glyphs.dispose();
			this.scale.off("resize", onResize, this);
			offLanguage();
			this.#mounted = null;
		});
		this.#draw(() => {
			const page = this.#mounted?.element;
			if (data.guideSection !== void 0) page?.showGuideSection(data.guideSection);
			if (data.row !== void 0) this.#showRow(data.row);
		});
	}
	#scroller() {
		return this.#mounted?.element.scroller ?? null;
	}
	/** Brings a row into view and puts the ring on it (a Settings search result). A scenario row has no stop: in view only. */
	#showRow(id) {
		this.#mounted?.element.showRow(id);
		this.#route?.focusKey(`row:${id}`);
	}
	#close() {
		this.#motion.exit(this, () => this.scene.stop());
	}
	#heard(detail) {
		if (this.#motion.leaving) return;
		switch (detail.type) {
			case "back": return this.#close();
			case "guide": return this.#showGuide(!this.#guide);
			case "all": {
				const current = unlocks();
				return this.#apply(tapOf(current, { kind: "everything" }, current.prefs.unlockAll));
			}
			case "pnp":
				setUnlockPrefs(printAndPlayTapOf(unlocks()));
				return this.#draw();
			case "row": {
				const row = this.#rows.get(detail.id);
				if (row) this.#apply(rowTapOf(unlocks(), row));
			}
		}
	}
	#apply(tap) {
		if (!tap) return;
		if (tap.kind === "apply") setUnlockPrefs(tap.prefs);
		else askToUnlock(this, tap.confirm.target, () => this.#draw());
		this.#draw();
	}
	#showGuide(on) {
		this.#guide = on;
		this.#draw();
	}
	#draw(after) {
		const mounted = this.#mounted;
		if (this.#motion.leaving || !mounted) return;
		const { region, element } = mounted;
		const { width, height } = this.scale.gameSize;
		const stamp = ++this.#stamp;
		const form = formFactorFor(width, height);
		const phone = form === "phone" || form === "phoneLandscape";
		this.#glyphs.reset();
		const current = unlocks();
		const list = unlockListRowsOf(current);
		this.#rows = new Map(list.map((row) => [row.id, row]));
		const backLabel = phone ? "◂" : "◂ " + t("guide.back");
		const title = this.#guide ? t("unlocks.guideTitle") : t("settings.unlocks.title");
		const door = this.#guide ? "◂ " + t("settings.unlocks.title") : t("unlocks.guideTitle");
		const backGlyph = this.#glyphs.glyph("back", ["cancel"], "ink", 44);
		const doorGlyph = this.#glyphs.glyph("guide", [this.#guide ? "zonePrevious" : "zoneNext"], "ink", 44);
		this.#glyphs.settled();
		region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		element.model = {
			phone,
			bar: {
				title,
				backLabel,
				backGlyph: hintGlyphOf(backGlyph)
			},
			door: {
				label: door,
				glyph: hintGlyphOf(doorGlyph)
			},
			guide: this.#guide,
			points: pointsRowOf(current),
			all: switchOf(unlockAllRowOf(current)),
			printAndPlay: switchOf(printAndPlayRowOf(current)),
			rows: list.map(rowOf),
			sections: this.#guide ? progressionGuideOf() : []
		};
		this.#motion.enter(this, {
			scrim: [],
			panels: this.#anchor ? [this.#anchor] : []
		});
		this.#render.render(element, () => {
			if (stamp !== this.#stamp || !this.#mounted) return;
			const stops = focusStopsOf(element, (target) => region.rectOf(target));
			const order = ["back", "guide"];
			if (!this.#guide) {
				order.push("row:all", "row:pnp");
				for (const row of list) if (row.kind === "hero" || row.kind === "campaign") order.push(`row:${row.id}`);
			}
			this.#route?.set(order.filter((key) => stops.has(key)), stops);
			after?.();
		});
	}
};
export { UnlocksOverlay };
