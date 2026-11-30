import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { A as tapped, C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i, a as focusStopsOf, f as mountElement, m as watchedCard, r as bindStopFocus, t as domFocusRing } from "./dom-ring-DIjOu6gq.js";
import { t as FeatureElement } from "./feature-element-Cv7aVlLH.js";
import { i as oneOfAt, n as defineFeature } from "./feature-relay-DTyu1jQK.js";
import { Z as getInstance } from "./setup-DwgtlrGq.js";
import { t as ownedTabId } from "./tab-activation-DMe6IaD7.js";
import { a as tPlural, i as t } from "./translate-7QrPtBxA.js";
import { l as refreshPackArt, t as PackLeases } from "./pack-art-B4J1_eE9.js";
import { d as defaultFaceFor, n as CARD_BACKS, o as artFor } from "./art-source-BkYxbMUr.js";
import { T as POOL_CARDS, i as POOL_ENCOUNTER_SETS, r as POOL_DEPS, t as CARDS_BY_ID } from "./pool-H7vPnMc2.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { l as resetHoverCards, t as HoverPreview, u as screenHoverArea } from "./card-hover-preview-CFsrLbyE.js";
import { L as cardSizeFactor } from "./input-shortcuts-BDd0Axu9.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { t as hintGlyphOf } from "./hint-glyph-H7a-DDLG.js";
import "./src-Bd5ah3Vu.js";
import { x as faceOf } from "./board-model-BGIy28j4.js";
import { c as villainPhaseOrder, o as rulesGlossaryOf, s as rulesGlossaryPoolOf } from "./rules-reference-B2qmc0io.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { t as CardEvents } from "./card-events-CVmxKsGk.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { n as isDesktopType } from "./desktop-type-DeH1_BYe.js";
import { i as onLanguageChange, r as onArtChange } from "./language-change-FOdj55m0.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as bindTextFieldEscape } from "./text-field-escape-DFcB3uix.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as addPressShield } from "./press-shield-mFTWGQ8Y.js";
import { r as goToScreen, t as OverlayMotion } from "./transitions-BhnwY3dE.js";
// src/components/rules/shared/rules-events.types.ts
/**
* What the Rules reference elements say to the scene: one `mc-rules` event, bubbling and composed, whose `detail` is one of
* these (one name, in `GUARDED_EVENTS`, so the panel region holds it back while its scene is not taking input).
*/
var RULES_EVENT = "mc-rules";
var rulesEvent = (detail) => new CustomEvent(RULES_EVENT, {
	detail,
	bubbles: true,
	composed: true
});
// src/components/rules/shared/rules-events.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against RulesEventDetail). */
var RULES_FEATURE = defineFeature(RULES_EVENT, {
	back: {},
	scope: { scope: oneOfAt()(["all", "table"]) },
	tab: { tab: ["string"] },
	search: { value: ["string"] },
	"search-focus": { focused: ["boolean"] },
	card: { key: ["string"] },
	origin: { boxId: ["string"] }
});
// src/components/rules/shared/RulesElement.ts
/** The base of the Rules reference elements: one typed way to speak to the scene (`mc-rules`). */
var RulesElement = class extends FeatureElement {
	feature = RULES_FEATURE;
};
// src/components/rules/mc-rules-scope/mc-rules-scope.styles.ts
var McRulesScopeStyles = i`
  :host {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 36px;
    padding: 0 16px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .caption {
    flex: 1 1 0;
    min-width: 0;
    font-weight: 800;
    font-size: var(--mc-small-10, 10px);
    letter-spacing: 1.1px;
    text-transform: uppercase;
    opacity: 0.6;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .toggle {
    flex: none;
    display: flex;
    gap: 4px;
  }
  .option {
    box-sizing: border-box;
    min-width: 70px;
    max-width: 150px;
    height: 26px;
    padding: 0 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 2px solid color-mix(in srgb, var(--mc-text-paper) 60%, transparent);
    font-weight: 800;
    font-size: var(--mc-small-10, 10px);
    letter-spacing: 1.1px;
    text-transform: uppercase;
    white-space: nowrap;
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
  .option.on {
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    border-color: var(--mc-fill-paper);
  }
  @media (max-width: 480px) {
    .caption {
      display: none;
    }
    .toggle {
      flex: 1 1 0;
    }
    .option {
      flex: 1 1 0;
      max-width: none;
    }
  }
`;
// src/components/rules/mc-rules-scope/McRulesScope.ts
/**
* # Rules scope
* The row under the title: what the list is filtered to, in words, and, with a game running, the two-way toggle ("All
* rules" / "On your table"). The chosen option is a solid paper pill, the other an outline (never color alone). Each option
* is a focus stop, `scope:all` and `scope:table`.
*
* @element mc-rules-scope
* @fires mc-rules - `{ type: "scope", scope }`.
*/
var McRulesScope = class extends RulesElement {
	static styles = [ThemeStyles, McRulesScopeStyles];
	static properties = {
		caption: { type: String },
		toggle: { attribute: false }
	};
	constructor() {
		super();
		this.caption = "";
		this.toggle = null;
	}
	#option(scope, label, selected) {
		const press = () => this.emit({
			type: "scope",
			scope
		});
		return b`<div
      class=${selected ? "option on" : "option"}
      role="button"
      aria-pressed=${selected ? "true" : "false"}
      data-stop=${`scope:${scope}`}
      ${tapped(press)}
      @click=${(event) => {
			if (event.detail === 0) press();
		}}
    >
      ${label}
    </div>`;
	}
	render() {
		const toggle = this.toggle;
		return b`<span class="caption">${this.caption}</span> ${toggle ? b`<div class="toggle">
              ${this.#option("all", toggle.allLabel, toggle.scope === "all")}
              ${this.#option("table", toggle.tableLabel, toggle.scope === "table")}
            </div>` : A}`;
	}
};
// src/components/rules/mc-rules-scope/mc-rules-scope.ts
if (!customElements.get("mc-rules-scope")) customElements.define("mc-rules-scope", McRulesScope);
// src/components/rules/mc-rules-tabs/mc-rules-tabs.styles.ts
var McRulesTabsStyles = i`
  :host {
    display: block;
  }
  mc-tab-rail {
    display: flex;
    height: 44px;
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
  }
`;
// src/components/rules/mc-rules-tabs/McRulesTabs.ts
/**
* # Rules tabs
* The three tabs (Glossary, Villain phase, Card list) as the generic `mc-tab-rail`. Each is a focus stop, `tab:<id>`.
*
* @element mc-rules-tabs
* @fires mc-rules - `{ type: "tab", tab }`.
*/
var McRulesTabs = class extends RulesElement {
	static styles = [ThemeStyles, McRulesTabsStyles];
	static properties = {
		tabs: { attribute: false },
		selected: { type: String }
	};
	constructor() {
		super();
		this.tabs = [];
		this.selected = "";
	}
	#activate = (event) => {
		const tab = ownedTabId(event, { tabs: this.tabs });
		if (tab !== null) this.emit({
			type: "tab",
			tab
		});
	};
	render() {
		return b`<mc-tab-rail
      .tabs=${this.tabs}
      .selected=${this.selected}
      @mc-activate=${this.#activate}
    ></mc-tab-rail>`;
	}
};
// src/components/rules/mc-rules-tabs/mc-rules-tabs.ts
if (!customElements.get("mc-rules-tabs")) customElements.define("mc-rules-tabs", McRulesTabs);
// src/components/rules/shared/rules-tile.ts
/**
* A card picture tile of the Rules reference: the scan above, its name below, one border round both. Drawn as a template
* (not an element each) because the Card list can hold a thousand of them: a button with the scan as a lazy image, pressed
* by a tap (never the lift that ends a swipe) or the focus route's click, and watched for the card hover popover and a
* hold's Inspect (`watchedCard`). The owner element passes `onPress`.
*/
function cardTile(tile, onPress) {
	const src = tile.picture.src;
	return b`<button
    type="button"
    class="tile"
    tabindex="-1"
    data-stop=${tile.key}
    aria-label=${tile.name}
    ${watchedCard(() => ({
		cardId: tile.cardId,
		face: tile.face
	}))}
    ${tapped(() => onPress(tile.key))}
    @click=${(event) => {
		if (event.detail === 0) onPress(tile.key);
	}}
  >
    <span class="art">
      ${src ? b`<img
                src=${src}
                alt=""
                loading="lazy"
                decoding="async"
                draggable="false"
                @error=${(event) => {
		const img = event.target;
		img.hidden = true;
		img.nextElementSibling?.removeAttribute("hidden");
		const retry = tile.picture.retry;
		if (retry !== void 0) img.dispatchEvent(new CustomEvent("mc-image-error", {
			detail: {
				key: retry,
				src
			},
			bubbles: true,
			composed: true
		}));
	}}
              /><span class="missing" hidden>${t("rules.noScan")}</span>` : b`<span class="missing">${t("rules.noScan")}</span>`}
    </span>
    <span class="name">${tile.name}</span>
  </button>`;
}
var RulesTileStyles = i`
  .tile {
    all: unset;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    width: 100%;
    border: 3px solid var(--mc-line-ink);
    background: var(--mc-fill-card);
    color: var(--mc-text-ink);
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
  }
  .art {
    position: relative;
    display: block;
    aspect-ratio: 5 / 7;
    background: var(--mc-fill-parchment);
    border-bottom: 2px solid var(--mc-line-ink);
    overflow: hidden;
  }
  .art img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .missing {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 4px;
    text-align: center;
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .missing[hidden] {
    display: none;
  }
  .name {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: var(--tile-caption, 26px);
    padding: 2px 6px;
    text-align: center;
    font-weight: 800;
    font-size: var(--tile-name, 11px);
    line-height: 1.15;
    overflow-wrap: anywhere;
  }
`;
// src/components/rules/mc-rules-entry/mc-rules-entry.styles.ts
var McRulesEntryStyles = i`
  :host {
    display: block;
    min-width: 0;
  }
  .card {
    position: relative;
    height: 100%;
    padding: 10px 12px 12px;
    background: var(--mc-fill-card);
    border: 3px solid var(--mc-line-ink);
  }
  .card.status {
    padding-left: 18px;
  }
  .card.status::before {
    content: "";
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 6px;
    background: var(--stripe);
  }
  .stunned {
    --stripe: var(--mc-fill-stunned);
  }
  .confused {
    --stripe: var(--mc-fill-confused);
  }
  .tough {
    --stripe: var(--mc-fill-tough);
  }
  .term {
    font-family: var(--mc-font-display);
    font-size: 24px;
    line-height: 1.1;
  }
  p {
    margin: 6px 0 0;
    overflow-wrap: anywhere;
  }
  .definition {
    font-size: 14px;
    line-height: 1.4;
    opacity: 0.92;
  }
  .cite {
    font-weight: 800;
    font-size: 11px;
    letter-spacing: 1.1px;
    text-transform: uppercase;
    opacity: 0.65;
  }
  .note {
    font-size: 14px;
    line-height: 1.4;
    opacity: 0.75;
  }
  .origin {
    font-size: 14px;
    opacity: 0.75;
  }
  .origin.link {
    font-weight: 700;
    opacity: 0.92;
    cursor: pointer;
  }
  .strip {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 8px;
    margin-top: 12px;
  }
  .thumb {
    width: 64px;
    --tile-caption: 26px;
    --tile-name: 10px;
  }
  .more {
    align-self: center;
    font-weight: 800;
    font-size: var(--mc-small-10, 10px);
    letter-spacing: 1.1px;
    text-transform: uppercase;
    opacity: 0.6;
  }
`;
// src/components/rules/mc-rules-entry/McRulesEntry.ts
/**
* # Rules entry
* One glossary term as a bordered card: the term (Bangers), its definition, its source and any player note, the "Added in
* ..." link (with no game running) and a strip of the cards that carry it right now, each opening Inspect. A status
* (Stunned, Confused, Tough) also wears a colored stripe, but the word is always the term itself. The card is a focus stop,
* `row:entry:<id>`: Enter follows its origin link, or else opens its first card, and Inspect opens the first card.
*
* @element mc-rules-entry
* @fires mc-rules - `card` (a tile) and `origin` (the link).
*/
var McRulesEntry = class extends RulesElement {
	static styles = [
		ThemeStyles,
		RulesTileStyles,
		McRulesEntryStyles
	];
	static properties = { entry: { attribute: false } };
	constructor() {
		super();
		this.entry = null;
	}
	willUpdate() {
		if (this.entry) this.dataset.stop = `row:entry:${this.entry.id}`;
	}
	/** What Enter does: the "Added in" link when it has one, else the first card; a bare term does nothing. */
	click() {
		const entry = this.entry;
		if (!entry) return;
		if (entry.origin?.boxId) this.emit({
			type: "origin",
			boxId: entry.origin.boxId
		});
		else this.inspect();
	}
	/** Inspect: the first card of the strip. */
	inspect() {
		const first = this.entry?.tiles[0];
		if (first) this.emit({
			type: "card",
			key: first.key
		});
	}
	#press = (key) => this.emit({
		type: "card",
		key
	});
	render() {
		const entry = this.entry;
		if (!entry) return A;
		const origin = entry.origin;
		return b`<div class=${entry.status ? `card status ${entry.status}` : "card"}>
      <div class="term">${entry.name}</div>
      <p class="definition">${entry.definition}</p>
      <p class="cite">${entry.cite}</p>
      ${entry.note ? b`<p class="note">${entry.note}</p>` : A}
      ${origin ? origin.boxId ? b`<p class="origin link" ${tapped(() => this.emit({
			type: "origin",
			boxId: origin.boxId
		}))}>
                ${origin.text} ▸
              </p>` : b`<p class="origin">${origin.text}</p>` : A}
      ${entry.tiles.length > 0 ? b`<div class="strip">
              ${c(entry.tiles, (tile) => tile.key, (tile) => b`<div class="thumb">${cardTile(tile, this.#press)}</div>`)}
              ${entry.more > 0 ? b`<span class="more">${t("rules.thumbsMore", { count: entry.more })}</span>` : A}
            </div>` : A}
    </div>`;
	}
};
// src/components/rules/mc-rules-entry/mc-rules-entry.ts
if (!customElements.get("mc-rules-entry")) customElements.define("mc-rules-entry", McRulesEntry);
// src/components/rules/mc-rules-glossary/mc-rules-glossary.styles.ts
/** One to three columns of at least 300px each; the cards of a row are as tall as the tallest. */
var McRulesGlossaryStyles = i`
  :host {
    display: block;
    min-height: 0;
    background: var(--mc-fill-parchment);
    border: 2px solid var(--mc-line-ink);
  }
  .scroller {
    height: 100%;
    padding: 4px 12px 12px 4px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(max(300px, calc((100% - 24px) / 3)), 1fr));
    gap: 12px;
    padding: 2px 4px;
  }
  mc-empty-state {
    padding: 12px;
  }
`;
// src/components/rules/mc-rules-glossary/McRulesGlossary.ts
/**
* # Rules glossary
* The Glossary tab: a natively scrolling grid of `mc-rules-entry` cards, one to three across, or what to say when the
* search matches nothing.
*
* @element mc-rules-glossary
*/
var McRulesGlossary = class extends RulesElement {
	static styles = [ThemeStyles, McRulesGlossaryStyles];
	static properties = {
		entries: { attribute: false },
		empty: { type: String }
	};
	constructor() {
		super();
		this.entries = [];
		this.empty = "";
	}
	/** The scrolling element: the stick and paging move it, and a focused entry scrolls into view in it. */
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	render() {
		if (this.entries.length === 0) return b`<mc-empty-state message=${this.empty}></mc-empty-state>`;
		return b`<div class="scroller">
      <div class="grid">
        ${c(this.entries, (entry) => entry.id, (entry) => b`<mc-rules-entry .entry=${entry}></mc-rules-entry>`)}
      </div>
      ${A}
    </div>`;
	}
};
// src/components/rules/mc-rules-glossary/mc-rules-glossary.ts
if (!customElements.get("mc-rules-glossary")) customElements.define("mc-rules-glossary", McRulesGlossary);
// src/components/rules/mc-rules-step/mc-rules-step.styles.ts
var McRulesStepStyles = i`
  :host {
    display: block;
    padding: 2px 4px;
  }
  .card {
    display: flex;
    gap: 16px;
    min-height: 106px;
    padding: 12px 16px;
    background: var(--mc-fill-card);
    border: 3px solid var(--mc-line-ink);
  }
  .card.current {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .art {
    flex: none;
    width: 96px;
    background: var(--mc-fill-parchment);
  }
  .art img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .words {
    min-width: 0;
  }
  .now {
    font-weight: 800;
    font-size: var(--mc-small-10, 10px);
    letter-spacing: 1.1px;
    text-transform: uppercase;
  }
  .label {
    font-family: var(--mc-font-display);
    font-size: 18px;
    line-height: 1.1;
  }
  .detail {
    margin: 4px 0 0;
    font-size: 13px;
    line-height: 1.45;
    opacity: 0.9;
  }
`;
// src/components/rules/mc-rules-step/McRulesStep.ts
/**
* # Rules step
* One of the villain phase's six steps: its number and name (Bangers), what happens, and, where one applies, the picture
* that illustrates it (the main scheme's or villain's own scan, or the encounter card back). The step the live game is on
* is an ink card marked "HAPPENING NOW" in words as well as by its fill. A step is a focus stop, `row:step:<n>`; it has
* nothing to press, so reading is all there is to do.
*
* @element mc-rules-step
*/
var McRulesStep = class extends RulesElement {
	static styles = [ThemeStyles, McRulesStepStyles];
	static properties = { step: { attribute: false } };
	constructor() {
		super();
		this.step = null;
	}
	willUpdate() {
		if (this.step) this.dataset.stop = `row:step:${this.step.index}`;
	}
	render() {
		const step = this.step;
		if (!step) return A;
		const art = step.picture;
		return b`<div class=${step.current ? "card current" : "card"}>
      ${art ? b`<div class="art" ${watchedCard(() => step.cardId ? {
			cardId: step.cardId,
			face: step.face
		} : null)}>
              ${art.src ? b`<img src=${art.src} alt="" loading="lazy" decoding="async" draggable="false" />` : A}
            </div>` : A}
      <div class="words">
        ${step.current ? b`<div class="now">${t("rules.villain.now")}</div>` : A}
        <div class="label">${step.label}</div>
        <p class="detail">${step.detail}</p>
      </div>
    </div>`;
	}
};
// src/components/rules/mc-rules-step/mc-rules-step.ts
if (!customElements.get("mc-rules-step")) customElements.define("mc-rules-step", McRulesStep);
// src/components/rules/mc-rules-villain-phase/mc-rules-villain-phase.styles.ts
var McRulesVillainPhaseStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-height: 0;
  }
  .scroller {
    flex: 1 1 0;
    min-height: 0;
    background: var(--mc-fill-parchment);
    border: 2px solid var(--mc-line-ink);
    padding: 2px 8px 6px 0;
  }
  .citation {
    flex: none;
    height: 24px;
    display: flex;
    align-items: center;
    font-weight: 800;
    font-size: var(--mc-small-10, 10px);
    letter-spacing: 1.1px;
    text-transform: uppercase;
    opacity: 0.6;
  }
`;
// src/components/rules/mc-rules-villain-phase/McRulesVillainPhase.ts
/**
* # Rules villain phase
* The Villain phase tab: the six steps in order in a scrolling list, with the rules citation under it.
*
* @element mc-rules-villain-phase
*/
var McRulesVillainPhase = class extends RulesElement {
	static styles = [ThemeStyles, McRulesVillainPhaseStyles];
	static properties = {
		steps: { attribute: false },
		citation: { type: String }
	};
	constructor() {
		super();
		this.steps = [];
		this.citation = "";
	}
	/** The scrolling element. */
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	render() {
		return b`<div class="scroller">
        ${this.steps.map((step) => b`<mc-rules-step .step=${step}></mc-rules-step>`)}
      </div>
      <div class="citation">${this.citation}</div>`;
	}
};
// src/components/rules/mc-rules-villain-phase/mc-rules-villain-phase.ts
if (!customElements.get("mc-rules-villain-phase")) customElements.define("mc-rules-villain-phase", McRulesVillainPhase);
// src/components/rules/mc-rules-card-set/mc-rules-card-set.styles.ts
var McRulesCardSetStyles = i`
  :host {
    display: block;
    content-visibility: auto;
    contain-intrinsic-size: auto 520px;
    --tile-caption: var(--caption, 46px);
    --tile-name: 12px;
  }
  .heading {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 4px 4px 8px;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 19px;
    line-height: 1.1;
    text-transform: uppercase;
  }
  .heading::after {
    content: "";
    flex: 1 1 0;
    height: 3px;
    background: var(--mc-fill-ink);
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(calc(130px * var(--card-scale, 1)), 1fr));
    gap: 12px;
    padding: 0 4px 14px;
  }
`;
// src/components/rules/mc-rules-card-set/McRulesCardSet.ts
/**
* # Rules card set
* One encounter set of the Card list: a Bangers heading (name, card count) with a rule filling the rest of its row, over a
* wrapped grid of card tiles. A tile is a focus stop (`row:card:<set>:<card>`) that opens Inspect on a tap, a hold or the
* route's Enter. The browser skips drawing a set that is far off screen (`content-visibility`), so a thousand tiles scroll.
*
* @element mc-rules-card-set
* @fires mc-rules - `{ type: "card", key }`.
*/
var McRulesCardSet = class extends RulesElement {
	static styles = [
		ThemeStyles,
		RulesTileStyles,
		McRulesCardSetStyles
	];
	static properties = { set: { attribute: false } };
	constructor() {
		super();
		this.set = null;
	}
	#press = (key) => this.emit({
		type: "card",
		key
	});
	render() {
		const set = this.set;
		if (!set) return b``;
		return b`<h3 class="heading"><span>${set.heading}</span></h3>
      <div class="grid">
        ${c(set.tiles, (tile) => tile.key, (tile) => b`<div class="cell">${cardTile(tile, this.#press)}</div>`)}
      </div>`;
	}
};
// src/components/rules/mc-rules-card-set/mc-rules-card-set.ts
if (!customElements.get("mc-rules-card-set")) customElements.define("mc-rules-card-set", McRulesCardSet);
// src/components/rules/mc-rules-card-list/mc-rules-card-list.styles.ts
var McRulesCardListStyles = i`
  :host {
    display: block;
    min-height: 0;
    background: var(--mc-fill-parchment);
    border: 2px solid var(--mc-line-ink);
  }
  .scroller {
    height: 100%;
    padding: 8px 8px 8px 4px;
  }
  .label {
    margin: 4px 4px 6px;
    font-weight: 800;
    font-size: 11px;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.65;
  }
  mc-empty-state {
    padding: 12px;
  }
`;
// src/components/rules/mc-rules-card-list/McRulesCardList.ts
/**
* # Rules card list
* The Card list tab: every encounter set the pool knows in a scrolling list, the running game's own first under "IN THIS
* GAME", the rest under "NOT IN THIS GAME", each an `mc-rules-card-set`; or what to say when there are none.
*
* @element mc-rules-card-list
*/
var McRulesCardList = class extends RulesElement {
	static styles = [ThemeStyles, McRulesCardListStyles];
	static properties = {
		items: { attribute: false },
		empty: { type: String },
		cardScale: {
			type: Number,
			attribute: "card-scale"
		},
		caption: { type: Number }
	};
	constructor() {
		super();
		this.items = [];
		this.empty = "";
		this.cardScale = 1;
		this.caption = 46;
	}
	/** The scrolling element. */
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	willUpdate() {
		this.style.setProperty("--card-scale", String(this.cardScale));
		this.style.setProperty("--caption", `${this.caption}px`);
	}
	render() {
		if (this.items.length === 0) return b`<mc-empty-state message=${this.empty}></mc-empty-state>`;
		return b`<div class="scroller">
      ${this.items.map((item) => item.kind === "label" ? b`<div class="label">${item.text}</div>` : b`<mc-rules-card-set .set=${item.set}></mc-rules-card-set>`)}
    </div>`;
	}
};
// src/components/rules/mc-rules-card-list/mc-rules-card-list.ts
if (!customElements.get("mc-rules-card-list")) customElements.define("mc-rules-card-list", McRulesCardList);
// src/views/rules/mc-rules-page/mc-rules-page.styles.ts
/** The page: the reader frame with an auto-height ink header, a paper body with a faint halftone. */
var McRulesPageStyles = i`
  :host {
    display: block;
    width: 100%;
    height: 100%;
  }
  /* The ink head: the shared top bar, then the scope row (the caption and the table / all toggle). */
  .head {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  mc-reader {
    background-color: var(--mc-fill-paper);
    background-image: radial-gradient(
      circle,
      color-mix(in srgb, var(--mc-fill-ink) 10%, transparent) 1px,
      transparent 1.6px
    );
    background-size: 6px 6px;
  }
  .toolbar {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 8px 16px 0;
  }
  mc-search-field {
    height: 44px;
  }
  .body {
    display: flex;
    flex-direction: column;
    padding: 8px 16px 16px;
  }
  .body > * {
    flex: 1 1 0;
    min-height: 0;
  }
`;
// src/views/rules/mc-rules-page/mc-rules-page.ts
/**
* # Rules reference (page)
* The whole screen as one element that only composes, in the shared `mc-reader` frame (`@mc/ui`, with no contents pane):
* the ink header with the scope toggle, the tab rail and, on the Glossary, the search field, then the tab's body: the
* glossary grid, the villain phase steps or the card list. The scene mounts it in a `DomRegion`, sets `model` and listens
* for `mc-rules`.
*
* @element mc-rules-page
* @prop model - `RulesPageModel`.
* @fires mc-rules - `RulesEventDetail`, from any section.
*/
var McRulesPage = class extends i$1 {
	static styles = [ThemeStyles, McRulesPageStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	/** The search field, for its caret (the scene's Escape and pad rules). */
	get searchField() {
		return this.renderRoot.querySelector("mc-search-field");
	}
	/** The tab body's scrolling element: the stick and paging move it. */
	get scroller() {
		return this.renderRoot.querySelector("mc-rules-glossary, mc-rules-villain-phase, mc-rules-card-list")?.scroller ?? null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-reader no-side pane="main">
      <div slot="bar" class="head">
        <mc-top-bar
          compact
          .heading=${m.header.heading}
          .backLabel=${m.header.backLabel}
          .backGlyph=${m.header.backGlyph}
          @mc-press=${(event) => {
			event.stopPropagation();
			this.dispatchEvent(rulesEvent({ type: "back" }));
		}}
        ></mc-top-bar>
        <mc-rules-scope .caption=${m.header.caption} .toggle=${m.header.toggle}></mc-rules-scope>
      </div>
      <div slot="toolbar" class="toolbar">
        <mc-rules-tabs .tabs=${m.tabs} .selected=${m.tab}></mc-rules-tabs>
        ${m.search ? b`<mc-search-field
                data-stop="search"
                .value=${m.search.query}
                .placeholder=${m.search.placeholder}
                @mc-search=${(event) => {
			event.stopPropagation();
			this.dispatchEvent(rulesEvent({
				type: "search",
				value: event.detail.value
			}));
		}}
                @mc-search-focus=${(event) => {
			event.stopPropagation();
			this.dispatchEvent(rulesEvent({
				type: "search-focus",
				focused: event.detail.focused
			}));
		}}
              ></mc-search-field>` : A}
      </div>
      <div slot="main" class="body">
        ${m.glossary ? b`<mc-rules-glossary .entries=${m.glossary.entries} .empty=${m.glossary.empty}></mc-rules-glossary>` : A}
        ${m.villain ? b`<mc-rules-villain-phase
                .steps=${m.villain.steps}
                .citation=${m.villain.citation}
              ></mc-rules-villain-phase>` : A}
        ${m.cards ? b`<mc-rules-card-list
                .items=${m.cards.items}
                .empty=${m.cards.empty}
                .cardScale=${m.cards.cardScale}
                .caption=${m.cards.caption}
              ></mc-rules-card-list>` : A}
      </div>
    </mc-reader>`;
	}
};
if (!customElements.get("mc-rules-page")) customElements.define("mc-rules-page", McRulesPage);
// src/view/rules-card-list.ts
function uniqueCardsOf(cards) {
	const byId = /* @__PURE__ */ new Map();
	for (const card of cards) if (!byId.has(card.id)) byId.set(card.id, {
		cardId: card.id,
		name: card.name
	});
	return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}
/** Every card in the static `pool` naming `setId` among its own `encounterSetIds`. */
function poolCardsForSet(pool, setId) {
	return uniqueCardsOf(pool.filter((card) => "encounterSetIds" in card && card.encounterSetIds.includes(setId)));
}
/** Every encounter-side card with at least one real instance in `game` right now (any zone — deck, discard, in play, set-aside), grouped by each of its own printed `encounterSetIds`. */
function inGameCardsBySet(game) {
	const bySet = /* @__PURE__ */ new Map();
	for (const instance of Object.values(game.instances)) {
		const card = game.cardPool[instance.cardId];
		if (!card || !("encounterSetIds" in card)) continue;
		for (const setId of card.encounterSetIds) {
			const list = bySet.get(setId) ?? [];
			list.push(card);
			bySet.set(setId, list);
		}
	}
	return bySet;
}
/**
* Every encounter set the pool knows, `game`'s own sets first (populated from its live
* instances) sorted by name, then every other set (populated from the static `pool`) sorted by
* name — matching the task's "IN THIS GAME" / "NOT IN THIS GAME" split. With no game, every set is
* `inGame: false` and there is only the one sorted list (nothing to split).
*/
function rulesCardListOf(game, pool, encounterSets) {
	const inGameCards = game ? inGameCardsBySet(game) : /* @__PURE__ */ new Map();
	const inGame = [];
	const notInGame = [];
	for (const set of encounterSets) {
		const setId = set.id;
		const live = inGameCards.get(setId);
		if (live) inGame.push({
			setId,
			setName: set.name,
			inGame: true,
			cards: uniqueCardsOf(live)
		});
		else notInGame.push({
			setId,
			setName: set.name,
			inGame: false,
			cards: poolCardsForSet(pool, setId)
		});
	}
	const byName = (a, b) => a.setName.localeCompare(b.setName);
	return [...inGame.sort(byName), ...notInGame.filter((group) => group.cards.length > 0).sort(byName)];
}
// src/scenes/rules/page-model.ts
var RULES_TABS = [
	"glossary",
	"villainPhase",
	"cardList"
];
var TAB_KEYS = {
	glossary: "rules.tab.glossary",
	villainPhase: "rules.tab.villainPhase",
	cardList: "rules.tab.cardList"
};
/** At most this many cards on a glossary entry's strip. */
var MAX_THUMBS = 6;
var STATUSES = /* @__PURE__ */ new Set([
	"stunned",
	"confused",
	"tough"
]);
function rulesPageModelOf(input) {
	const { game, tab } = input;
	const byKey = /* @__PURE__ */ new Map();
	const byCard = /* @__PURE__ */ new Map();
	const picture = (source) => input.image(source);
	const cardOf = (ref) => game && ref.instanceId ? game.cardPool[ref.cardId] : CARDS_BY_ID.get(ref.cardId);
	const faceOfRef = (ref) => game && ref.instanceId ? faceOf(game, ref.instanceId) : defaultFaceFor(cardOf(ref));
	const tileOf = (ref, key) => {
		const open = () => input.inspectRef(ref);
		byKey.set(key, open);
		byCard.set(ref.cardId, open);
		return {
			key,
			name: ref.name,
			cardId: ref.cardId,
			...game && ref.instanceId ? { face: faceOfRef(ref) } : {},
			picture: picture(artFor(cardOf(ref), faceOfRef(ref)))
		};
	};
	const entryOf = (entry) => {
		const shown = entry.cardRefs.slice(0, MAX_THUMBS);
		return {
			id: entry.id,
			name: entry.displayName,
			definition: entry.definition,
			cite: entry.playerCiteLabel,
			...entry.playerNote ? { note: entry.playerNote } : {},
			...entry.originNote ? { origin: {
				text: entry.originNote,
				boxId: game === null ? entry.originBoxId ?? null : null
			} } : {},
			...STATUSES.has(entry.id) ? { status: entry.id } : {},
			tiles: shown.map((ref) => tileOf(ref, `row:entry:${entry.id}:card:${ref.cardId}`)),
			more: entry.cardRefs.length - shown.length
		};
	};
	const stepArt = (step) => {
		if (!step.art) return { picture: null };
		if (step.art === "encounterBack") return { picture: picture(CARD_BACKS.encounter) };
		if (!game) return { picture: picture(CARD_BACKS.encounter) };
		const instanceId = step.art === "mainScheme" ? game.mainScheme.instanceId : game.activeVillainId;
		const cardId = instanceId ? getInstance(game, instanceId)?.cardId : void 0;
		if (!instanceId || !cardId) return { picture: picture(null) };
		const face = faceOf(game, instanceId);
		return {
			picture: picture(artFor(game.cardPool[cardId], face)),
			cardId,
			face
		};
	};
	let glossary = null;
	let villain = null;
	let cards = null;
	if (tab === "glossary") glossary = {
		entries: (input.scope === "table" && game ? rulesGlossaryOf(game, POOL_DEPS, input.query, { includeConcepts: true }) : rulesGlossaryPoolOf(POOL_CARDS, input.query)).map(entryOf),
		empty: t("rules.glossary.empty")
	};
	else if (tab === "villainPhase") villain = {
		steps: villainPhaseOrder(game ?? void 0).map((step, index) => {
			const art = stepArt(step);
			return {
				index,
				label: step.label,
				detail: step.detail,
				current: step.current,
				picture: art.picture,
				...art.cardId ? {
					cardId: art.cardId,
					face: art.face
				} : {}
			};
		}),
		citation: t("rules.villain.citation")
	};
	else {
		const groups = rulesCardListOf(game, POOL_CARDS, POOL_ENCOUNTER_SETS);
		const visible = input.scope === "table" ? groups.filter((group) => group.inGame) : groups;
		const items = [];
		let sawInGame = false;
		let sawNotInGame = false;
		const poolCard = (card) => game?.cardPool[card.cardId] ?? CARDS_BY_ID.get(card.cardId);
		for (const group of visible) {
			if (group.inGame && !sawInGame) {
				items.push({
					kind: "label",
					text: t("rules.cardList.inGame")
				});
				sawInGame = true;
			} else if (!group.inGame && !sawNotInGame && input.scope === "all") {
				items.push({
					kind: "label",
					text: t("rules.cardList.notInGame")
				});
				sawNotInGame = true;
			}
			items.push({
				kind: "set",
				set: {
					setId: group.setId,
					heading: tPlural("rules.cardList.setHeader", group.cards.length, { name: group.setName }).toUpperCase(),
					tiles: group.cards.map((card) => {
						const key = `row:card:${group.setId}:${card.cardId}`;
						const open = () => input.inspectPool(card.cardId);
						byKey.set(key, open);
						byCard.set(card.cardId, open);
						const source = artFor(poolCard(card), defaultFaceFor(poolCard(card)));
						return {
							key,
							name: card.name,
							cardId: card.cardId,
							picture: picture(source)
						};
					})
				}
			});
		}
		cards = {
			items,
			empty: game ? t("rules.cardList.emptyGame") : t("rules.cardList.emptyPool"),
			cardScale: input.cardScale,
			caption: input.caption
		};
	}
	return {
		model: {
			header: {
				backLabel: t("rules.back"),
				heading: t("rules.title"),
				backGlyph: input.backGlyph,
				caption: game ? input.scope === "table" ? t("rules.scope.captionTable") : t("rules.scope.captionAll") : t("rules.scope.captionPool"),
				toggle: game ? {
					scope: input.scope,
					allLabel: t("rules.scope.all"),
					tableLabel: t("rules.scope.table")
				} : null
			},
			tabs: RULES_TABS.map((id) => ({
				id,
				label: t(TAB_KEYS[id])
			})),
			tab,
			search: tab === "glossary" ? {
				query: input.query,
				placeholder: t("rules.search.placeholder")
			} : null,
			glossary,
			villain,
			cards
		},
		byKey,
		byCard
	};
}
// src/scenes/rules.ts
/**
* Rules Reference (docs/phase4-screen-gaps.md §3 "W4"; view models in `view/rules-reference.ts` and
* `view/rules-card-list.ts`; launched from `scenes/pause.ts#openRules` with `RulesSceneData`).
*
* **A full-screen reference with card art (owner feedback, 2026-09-18).** An ink chrome band (Back, "RULES REFERENCE", the
* scope caption and toggle) edge to edge over a paper body with the tab rail and the glossary's search field:
*
* - **Glossary**: a grid of bordered entry cards: term, definition, citation and a strip of small thumbnails for every
*   card that carries the keyword right now, each opening Inspect. "On your table" (default, with a game) filters to the
*   table and points a thumbnail at the live instance; "All rules" (the only mode with no game) shows every entry and
*   points a thumbnail at any pool card printing it.
* - **Villain phase**: the six RRG 1.8 p. 47 steps, in sequence, the current one highlighted (ink fill, no red: this screen
*   has no forward action to spend it on) with the main scheme's own scan, the villain's own scan, or the bundled
*   encounter card back illustrating a step where one applies.
* - **Card list**: every encounter set the pool knows, the running scenario's own first ("IN THIS GAME") under "On your
*   table" scope, the rest ("NOT IN THIS GAME") under "All rules", each a heading over a wrapped grid of real card
*   thumbnails with name captions, tap or hold or right-click opening Inspect.
*
* No rules text was invented for this pass: every glossary definition and citation is unchanged from `@mc/content`'s
* `schema/glossary.ts` and `view/rules-reference.ts`'s own three table-state entries.
*
* **The screen is one page element**, `mc-rules-page` (`views/rules/`), in the shared `mc-reader` frame, made of the
* section elements of `components/rules/`. This scene keeps the press shield, the scrim, the overlay's entrance and exit
* (the page rises and fades with it, `DomRegion.follow`), the focus route, the card hover popover (`dom/card-events.ts`)
* and what a press does; it sets the page's model (`scenes/rules/page-model.ts`) and handles its `mc-rules` events.
*
* Back returns to Pause (`this.scene.stop()`: Pause is still running underneath, since it launched this the same way
* every other overlay in this app is launched).
*/
/** How far a page (Page Up / Down, a shoulder button) scrolls, as a share of the list's height. */
var PAGE = .85;
var BACK_HEIGHT = 36;
var RulesOverlay = class extends __webpack_exports__default.Scene {
	#render = new SceneRender(() => this.#alive);
	#activeTab = "glossary";
	#query = "";
	#scope = "table";
	#route = null;
	#glyphs;
	/** The blob URLs of the pack pictures the page shows, held while its lazy images may still load them. */
	#leases = new PackLeases();
	#page = null;
	#cards = null;
	#hover = null;
	#unbind = null;
	/** What a card tile's key does, and what a hold on a card does, as of the last model. */
	#result = null;
	/** True while the caret is in the search field (the route stands aside). */
	#searchFocused = false;
	/** The list reads from its top on the next draw (a new tab, scope or query). */
	#fromTop = false;
	#motion = new OverlayMotion();
	#alive = false;
	#drawn = 0;
	constructor() {
		super(SCENES.rules);
	}
	create(data = {}) {
		this.#render.reopen();
		this.#motion = new OverlayMotion();
		this.#alive = true;
		this.#activeTab = data.initialTab ?? "glossary";
		this.#query = data.initialQuery ?? "";
		this.#page = null;
		this.#searchFocused = false;
		this.#fromTop = false;
		this.#scope = data.initialScope ?? (appSession().store.state.game ? "table" : "all");
		const onResize = () => {
			this.#frame();
			this.#compose();
		};
		this.scale.on("resize", onResize, this);
		const offLanguage = onLanguageChange(() => this.#compose());
		const offArt = onArtChange(() => {
			if (this.#alive) this.#compose();
		});
		this.#glyphs = new ControlGlyphs(this, () => this.#compose());
		bindTextFieldEscape(this, () => ({
			focused: this.#searchFocused,
			blur: () => this.#page?.element.searchField?.blurInput()
		}), () => this.scene.isActive(SCENES.inspect));
		this.#route = new FocusRoute(this, {
			ring: domFocusRing,
			blocked: () => this.scene.isActive(SCENES.inspect) || this.#searchFocused,
			onCancel: () => this.#close(),
			onTab: (direction) => {
				const at = RULES_TABS.indexOf(this.#activeTab);
				const next = RULES_TABS[Math.min(RULES_TABS.length - 1, Math.max(0, at + direction))];
				if (next === this.#activeTab) return;
				this.#setTab(next);
				this.#route?.focusKey(`tab:${next}`);
			},
			onScroll: (_dx, dy) => this.#page?.element.scroller?.scrollBy({ top: dy }),
			onPage: (direction) => {
				const scroller = this.#page?.element.scroller;
				scroller?.scrollBy({ top: direction * scroller.clientHeight * PAGE });
			},
			onHomeEnd: (edge) => this.#page?.element.scroller?.scrollTo({ top: edge === "home" ? 0 : Number.MAX_SAFE_INTEGER })
		});
		resetHoverCards(this);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#render.close();
			this.#alive = false;
			offLanguage();
			offArt();
			this.#leases.dispose();
			this.#glyphs.dispose();
			this.scale.off("resize", onResize, this);
			this.#hover?.destroy();
			this.#hover = null;
			this.#cards?.destroy();
			this.#cards = null;
			this.#unbind?.();
			this.#unbind = null;
			this.#page = null;
		});
		this.#mount();
		this.#frame();
		this.#compose();
	}
	/** Mounts the page once and wires what it says and what hovers over it. */
	#mount() {
		const { width, height } = this.scale.gameSize;
		const mounted = mountElement(this, "mc-rules-page", {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#page = mounted;
		const { element, region } = mounted;
		element.addEventListener("mc-rules", (event) => this.#heard(event.detail));
		element.addEventListener("mc-image-error", (event) => {
			const { key, src } = event.detail;
			if (key) refreshPackArt(key, src ?? void 0);
		});
		this.#unbind = bindStopFocus(element, (key) => this.#route?.focusKey(key));
		this.#cards = new CardEvents(region);
		this.#cards.onInspect = (cardId) => this.#result?.byCard.get(cardId)?.();
		this.#hover = new HoverPreview(this, {
			cardIds: () => this.#cards?.hovered() ?? /* @__PURE__ */ new Map(),
			area: (pointer) => screenHoverArea(this, pointer, { beneath: [
				SCENES.pause,
				SCENES.villainPhase,
				SCENES.roundDebrief
			] })
		});
		region.forwardMouseMoves(() => this.#hover?.suppress());
		region.setHoles(() => {
			const popover = this.#hover?.shownRect;
			return popover ? [popover] : [];
		});
	}
	/** The press shield, the scrim and the anchor the page rises with: drawn on open and again on a resize. */
	#frame() {
		if (this.#motion.leaving || !this.#alive) return;
		for (const child of [...this.children.list]) child.destroy();
		const { width, height } = this.scale.gameSize;
		addPressShield(this, {
			x: 0,
			y: 0,
			width,
			height
		});
		const scrim = this.add.graphics();
		scrim.fillStyle(surface.void.hex, 1).fillRect(0, 0, width, height);
		const panelsFrom = this.children.list.length;
		const anchor = this.add.graphics();
		this.#page?.region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		this.#motion.enter(this, {
			scrim: [scrim],
			panels: this.children.list.slice(panelsFrom)
		});
		this.#page?.region.follow(anchor);
	}
	#close() {
		this.#motion.exit(this, () => this.scene.stop());
	}
	/** The page said something (a tap, or the focus route's click on a stop). */
	#heard(detail) {
		if (this.#motion.leaving) return;
		switch (detail.type) {
			case "back": return this.#close();
			case "scope": return this.#setScope(detail.scope);
			case "tab": return this.#setTab(detail.tab);
			case "search":
				this.#query = detail.value;
				this.#fromTop = true;
				return this.#compose();
			case "search-focus":
				this.#searchFocused = detail.focused;
				return;
			case "card": return this.#result?.byKey.get(detail.key)?.();
			case "origin": return this.#openOriginBox(detail.boxId);
		}
	}
	#setTab(tab) {
		if (tab === this.#activeTab) return;
		this.#activeTab = tab;
		this.#fromTop = true;
		this.#compose();
	}
	#setScope(scope) {
		if (scope === this.#scope) return;
		this.#scope = scope;
		this.#fromTop = true;
		this.#compose();
	}
	/** Leaves the Rules reference (and the How to play screens under it) for the box page an entry was added with. */
	#openOriginBox(boxId) {
		for (const key of [SCENES.howToPlay, SCENES.newInBox]) if (this.scene.isActive(key)) this.scene.stop(key);
		goToScreen(this, SCENES.newInBox, { boxId });
	}
	#inspectRef(ref) {
		if (appSession().store.state.game && ref.instanceId) this.scene.launch(SCENES.inspect, { instanceId: ref.instanceId });
		else this.#inspectPool(ref.cardId);
	}
	#inspectPool(cardId) {
		this.scene.launch(SCENES.inspect, { card: {
			cardId,
			face: defaultFaceFor(CARDS_BY_ID.get(cardId))
		} });
	}
	/** Sets the page from the game, the scope, the search and the tab, then, once it has rendered, hands the route its stops. */
	#compose() {
		const mounted = this.#page;
		if (!this.#alive || this.#motion.leaving || !mounted) return;
		this.#leases.begin();
		this.#glyphs.reset();
		resetHoverCards(this);
		const backGlyph = hintGlyphOf(this.#glyphs.glyph("back", ["cancel"], "ink", BACK_HEIGHT));
		this.#glyphs.settled();
		this.#result = rulesPageModelOf({
			game: appSession().store.state.game,
			scope: this.#scope,
			tab: this.#activeTab,
			query: this.#query,
			backGlyph,
			cardScale: cardSizeFactor(appSession().settings.cardSize),
			caption: isDesktopType() ? 58 : 46,
			image: (source) => this.#leases.image(source),
			inspectRef: (ref) => this.#inspectRef(ref),
			inspectPool: (cardId) => this.#inspectPool(cardId)
		});
		mounted.element.model = this.#result.model;
		this.#leases.end();
		const draw = ++this.#drawn;
		this.#render.render(mounted.element, () => draw === this.#drawn && this.#alive && this.#wire(mounted));
	}
	/** After a render: the list's scroll, the route's stops and the dev hook. */
	#wire({ element, region }) {
		if (this.#fromTop) {
			const scroller = element.scroller;
			if (scroller) scroller.scrollTop = 0;
			this.#fromTop = false;
		}
		const stops = focusStopsOf(element, (target) => region.rectOf(target));
		const keys = [...stops.keys()];
		const order = [
			"back",
			"scope:table",
			"scope:all",
			...RULES_TABS.map((tab) => `tab:${tab}`),
			"search",
			...keys.filter((key) => key.startsWith("row:"))
		];
		this.#route?.set(order.filter((key) => stops.has(key)), stops);
		this.#hover?.onDraw();
		window.__mcRulesDebug = {
			hoverKey: () => this.#hover?.shownKey ?? null,
			hoverCards: () => this.#cards?.hovered().size ?? 0
		};
	}
};
export { RulesOverlay };
