import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i, a as focusStopsOf, b as o, f as mountElement, r as bindStopFocus, t as domFocusRing } from "./dom-ring-DIjOu6gq.js";
import { t as FeatureElement } from "./feature-element-Cv7aVlLH.js";
import { i as oneOfAt, n as defineFeature } from "./feature-relay-DTyu1jQK.js";
import { t as hintGlyphOf } from "./hint-glyph-H7a-DDLG.js";
import "./mc-filter-chips-Dtn-TkZX.js";
import { o as artFor, s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { r as heroFaceNameAt } from "./hero-names-Ca-JpI-O.js";
import { n as identityFaces } from "./card-side-toggle-Cd1Lx9AM.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { t as poolGridGeometry } from "./deck-pool-grid-c-xe6pqS.js";
import { f as currentCardsById, g as currentPool, l as POOL_VERSION, p as currentDeps } from "./pool-H7vPnMc2.js";
import { l as refreshPackArt, t as PackLeases } from "./pack-art-B4J1_eE9.js";
import { a as deckCountText, c as deckStatsOf, d as outsideDeckGroupsOf, i as costCurveBars, l as filterDeckListGroups, o as deckListGroupsOf, s as deckListSortLabel, u as nextDeckListSort } from "./deck-stats-DrA9y1mD.js";
import { a as addCommunityDeck, g as testedEntryOf, i as testedCatalog } from "./seatable-decks-BZHiajJ1.js";
import { i as onLanguageChange, r as onArtChange } from "./language-change-FOdj55m0.js";
import { n as deckCheckFocusOrder } from "./screen-focus-Bmm8sjJZ.js";
import { _ as signal, a as accent, b as surface, d as hit } from "./tokens-73oS1jOt.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { D as SELECTABLE_ASPECTS, t as appSession } from "./session-DZB5jeGQ.js";
import { a as deckOptionOf } from "./deck-list-model-JTT_Ej7y.js";
import { r as identityLabelOf } from "./deck-names-D_XtwO2N.js";
import { n as deckStatusOf } from "./deck-status-BaC-2uNd.js";
import { n as aspectLabelOf } from "./seat-slots-DE40-gl0.js";
import { t as aspectTipContentOf } from "./aspect-tip-model-D24qrlAw.js";
import { t as aspectName } from "./aspect-stamp-CfxuPBrd.js";
import { t as cardTypeWordOf } from "./card-type-word-CV2cGqh9.js";
import "./chip-layout--ZqKBO8k.js";
import "./widgets-BW_6LTr4.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { t as sheetColor } from "./sheet-color-KUPLWwXO.js";
import { L as cardSizeFactor } from "./input-shortcuts-BDd0Axu9.js";
import { l as resetHoverCards } from "./card-hover-preview-CFsrLbyE.js";
import { r as rememberDeckListSort, t as deckBuilderView } from "./deck-builder-view-DiNUcJVA.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { t as bindRegionCards } from "./region-card-interaction-BaZgYlRV.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { h as renderNow } from "./input-DMPENlYx.js";
import { n as isDesktopType } from "./desktop-type-DeH1_BYe.js";
// src/components/deck-check/shared/deck-check-events.types.ts
var DECK_CHECK_EVENT = "mc-deck-check";
/** Not a press, so not guarded: the page or its card list finished drawing, and the focus stops may have changed. */
var DECK_CHECK_RENDERED = "mc-deck-check-rendered";
// src/components/deck-check/shared/deck-check-events.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against DeckCheckEventDetail). */
var DECK_CHECK_FEATURE = defineFeature(DECK_CHECK_EVENT, {
	back: {},
	edit: {},
	start: {},
	sort: {},
	tab: { tab: oneOfAt()([
		"cards",
		"curve",
		"aspect"
	]) },
	filter: { filter: ["string"] },
	tip: { aspect: ["string"] },
	"tip-link": { aspect: ["string"] },
	"tip-close": {},
	card: { key: ["string"] }
});
// src/components/deck-check/shared/DeckCheckElement.ts
/** The base of Deck check's elements: one typed way to speak to the scene (`mc-deck-check`). */
var DeckCheckElement = class extends FeatureElement {
	feature = DECK_CHECK_FEATURE;
};
// src/components/deck-check/mc-deck-status-badge/mc-deck-status-badge.styles.ts
var McDeckStatusBadgeStyles = i`
  :host {
    display: inline-flex;
    align-items: center;
    height: 32px;
    padding: 0 12px;
    background: var(--mc-fill-heal);
    color: var(--mc-text-paper);
    font-family: var(--mc-font-display);
    font-size: 18px;
    white-space: nowrap;
  }
  :host([tone="illegal"]) {
    background: var(--mc-fill-red);
  }
  :host([tone="unscripted"]),
  :host([tone="poolChanged"]) {
    background: var(--mc-fill-caution);
  }
`;
// src/components/deck-check/mc-deck-status-badge/McDeckStatusBadge.ts
/**
* # Deck status badge
* The legality verdict as a filled badge ("40 CARDS · LEGAL"): the colour says legal, illegal or a warning, and the
* words say it too, so colour is never the only signal.
*
* @element mc-deck-status-badge
*/
var McDeckStatusBadge = class extends i$1 {
	static styles = [ThemeStyles, McDeckStatusBadgeStyles];
	static properties = {
		text: { type: String },
		tone: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.text = "";
		this.tone = "legal";
	}
	render() {
		return b`<span>${this.text}</span>`;
	}
};
// src/components/deck-check/mc-deck-status-badge/mc-deck-status-badge.ts
if (!customElements.get("mc-deck-status-badge")) customElements.define("mc-deck-status-badge", McDeckStatusBadge);
// src/components/deck-check/mc-aspect-segment/mc-aspect-segment.styles.ts
var McAspectSegmentStyles = i`
  :host {
    display: flex;
    height: 44px;
  }
  .tile {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    padding: 0 11px;
    box-shadow: inset 0 0 0 2px var(--mc-line-ink);
    opacity: 0.7;
    font-family: var(--mc-font-display);
    font-size: 16px;
    text-transform: uppercase;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  :host([chosen]) .tile {
    background: var(--mc-fill-heal);
    color: var(--mc-text-paper);
    opacity: 1;
  }
  .info {
    flex: none;
    width: 44px;
  }
`;
// src/components/deck-check/mc-aspect-segment/McAspectSegment.ts
/**
* # Aspect segment
* One aspect of the deck's rail: a tile (green when the deck uses the aspect, dimmed when not, and the name says which
* either way) with an "i" button at its end that opens the aspect's tip. The tile itself is read-only.
*
* @element mc-aspect-segment
* @fires mc-deck-check - `{ type: "tip", aspect }` on a tap on the "i".
*/
var McAspectSegment = class extends DeckCheckElement {
	static styles = [ThemeStyles, McAspectSegmentStyles];
	static properties = {
		aspect: {
			type: String,
			reflect: true
		},
		label: { type: String },
		chosen: {
			type: Boolean,
			reflect: true
		},
		tipLabel: {
			type: String,
			attribute: "tip-label"
		},
		tipOpen: {
			type: Boolean,
			attribute: "tip-open"
		}
	};
	constructor() {
		super();
		this.aspect = "";
		this.label = "";
		this.chosen = false;
		this.tipLabel = "";
		this.tipOpen = false;
	}
	render() {
		return b`<div class="tile">${this.label}</div>
      ${this.tipLabel ? b`<mc-button
              class="info"
              kind="secondary"
              display
              label="i"
              data-key=${`aspect-info:${this.aspect}`}
              aria-label=${this.tipLabel}
              ?selected=${this.tipOpen}
              @mc-press=${() => this.emit({
			type: "tip",
			aspect: this.aspect
		})}
            ></mc-button>` : A}`;
	}
};
// src/components/deck-check/mc-aspect-segment/mc-aspect-segment.ts
if (!customElements.get("mc-aspect-segment")) customElements.define("mc-aspect-segment", McAspectSegment);
// src/components/deck-check/mc-deck-composition/mc-deck-composition.styles.ts
var McDeckCompositionStyles = i`
  :host {
    display: block;
  }
  .heading {
    margin-bottom: 7px;
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .segments {
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .rule {
    height: 3px;
    margin-top: 10px;
    background: var(--mc-fill-ink);
  }
`;
// src/components/deck-check/mc-deck-composition/McDeckComposition.ts
/**
* # Deck composition
* The rail's aspect section: a heading and one `mc-aspect-segment` per selectable aspect, over an ink rule. The
* segments raise the tip events themselves; this only says which tip is open and where each segment is (`anchorOf`),
* so the page can seat the plate beside it.
*
* @element mc-deck-composition
*/
var McDeckComposition = class extends i$1 {
	static styles = [ThemeStyles, McDeckCompositionStyles];
	static properties = {
		heading: { type: String },
		segments: { attribute: false },
		openTip: { attribute: false }
	};
	constructor() {
		super();
		this.heading = "";
		this.segments = [];
		this.openTip = null;
	}
	/** The segment element for an aspect: where the tip's plate anchors. */
	anchorOf(aspect) {
		return this.renderRoot.querySelector(`mc-aspect-segment[aspect="${CSS.escape(aspect)}"]`);
	}
	render() {
		return b`<div class="heading">${this.heading}</div>
      <div class="segments">
        ${c(this.segments, (segment) => segment.aspect, (segment) => b`<mc-aspect-segment
              .aspect=${segment.aspect}
              .label=${segment.label}
              .chosen=${segment.chosen}
              .tipLabel=${segment.tipLabel}
              .tipOpen=${this.openTip === segment.aspect}
            ></mc-aspect-segment>`)}
      </div>
      <div class="rule"></div>`;
	}
};
// src/components/deck-check/mc-deck-composition/mc-deck-composition.ts
if (!customElements.get("mc-deck-composition")) customElements.define("mc-deck-composition", McDeckComposition);
// src/components/deck-check/mc-deck-type-filter/mc-deck-type-filter.styles.ts
/** Deck Check's chips are small ones in the rail: the shared group takes their size from these properties. */
var McDeckTypeFilterStyles = i`
  :host {
    display: block;
  }
  mc-filter-chips {
    --chip-height: 26px;
    --chip-min: 44px;
    --chip-size: var(--mc-small-9, 9px);
  }
`;
// src/components/deck-check/mc-deck-type-filter/McDeckTypeFilter.ts
/**
* # Deck type filter
* The rail's chips (All, Allies, Events, ...) that narrow the card list to one type. A display filter only: it never
* changes the deck. The chips are the shared `mc-filter-chips` group (stop `filter:<id>`); this element translates its
* neutral pick to Deck Check's event.
*
* @element mc-deck-type-filter
* @fires mc-deck-check - `{ type: "filter", filter }` on a tap on a chip.
*/
var McDeckTypeFilter = class extends DeckCheckElement {
	static styles = [McDeckTypeFilterStyles];
	static properties = {
		heading: { type: String },
		chips: { attribute: false },
		selected: { type: String }
	};
	constructor() {
		super();
		this.heading = "";
		this.chips = [];
		this.selected = "all";
	}
	#picked = (event) => {
		event.stopPropagation();
		this.emit({
			type: "filter",
			filter: event.detail.id
		});
	};
	render() {
		return b`<mc-filter-chips
      stop-prefix="filter:"
      .heading=${this.heading}
      .chips=${this.chips}
      .selected=${this.selected}
      @mc-filter-pick=${this.#picked}
    ></mc-filter-chips>`;
	}
};
// src/components/deck-check/mc-deck-type-filter/mc-deck-type-filter.ts
if (!customElements.get("mc-deck-type-filter")) customElements.define("mc-deck-type-filter", McDeckTypeFilter);
// src/components/deck-check/mc-cost-curve/mc-cost-curve.styles.ts
var McCostCurveStyles = i`
  :host {
    display: block;
  }
  .head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 7px;
  }
  .heading {
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .average {
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.75;
  }
  :host([framed]) {
    padding: 10px 12px 6px;
    background: var(--mc-fill-card);
    box-shadow: inset 0 0 0 3px var(--mc-line-ink);
  }
  :host([framed]) .heading {
    font-family: var(--mc-font-display);
    font-size: 18px;
    letter-spacing: 0;
    opacity: 1;
  }
`;
// src/components/deck-check/mc-cost-curve/McCostCurve.ts
/** The chart's whole height, labels included: in the rail, and on the narrow tab's card. */
var RAIL_CHART_HEIGHT = 74;
var FRAMED_CHART_HEIGHT = 96;
/**
* # Cost curve
* How many cards of each cost the deck holds, as a bar chart (`mc-bar-chart`) under a title and the average cost.
*
* @element mc-cost-curve
*/
var McCostCurve = class extends i$1 {
	static styles = [ThemeStyles, McCostCurveStyles];
	static properties = {
		heading: { type: String },
		average: { type: String },
		bars: { attribute: false },
		framed: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.heading = "";
		this.average = "";
		this.bars = [];
		this.framed = false;
	}
	render() {
		return b`<div class="head">
        <span class="heading">${this.heading}</span>
        ${this.average ? b`<span class="average">${this.average}</span>` : A}
      </div>
      <mc-bar-chart
        .bars=${this.bars}
        .height=${this.framed ? FRAMED_CHART_HEIGHT : RAIL_CHART_HEIGHT}
      ></mc-bar-chart>`;
	}
};
// src/components/deck-check/mc-cost-curve/mc-cost-curve.ts
if (!customElements.get("mc-cost-curve")) customElements.define("mc-cost-curve", McCostCurve);
// src/components/deck-check/mc-deck-card-row/mc-deck-card-row.styles.ts
var McDeckCardRowStyles = i`
  :host {
    display: flex;
    align-items: center;
    height: 26px;
    background: var(--mc-fill-card);
    box-shadow: inset 0 0 0 2px var(--mc-line-ink);
  }
  .pip {
    flex: none;
    width: 26px;
    align-self: stretch;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--pip, var(--mc-fill-ink));
    color: var(--mc-text-paper);
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
  }
  .name {
    flex: 1;
    min-width: 0;
    padding: 0 8px;
    font-size: var(--mc-small-11, 11px);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .quantity {
    flex: none;
    padding-right: 10px;
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    opacity: 0.75;
  }
`;
// src/components/deck-check/mc-deck-card-row/McDeckCardRow.ts
/**
* # Deck card row
* One line of the deck on the narrow Curve tab: a pip with the printed cost, the name, and "×copies".
*
* @element mc-deck-card-row
*/
var McDeckCardRow = class extends i$1 {
	static styles = [ThemeStyles, McDeckCardRowStyles];
	static properties = {
		cost: { attribute: false },
		costColor: {
			type: String,
			attribute: "cost-color"
		},
		name: { type: String },
		quantity: { type: Number }
	};
	constructor() {
		super();
		this.cost = null;
		this.costColor = "";
		this.name = "";
		this.quantity = 1;
	}
	render() {
		return b`<span class="pip" style=${o(this.costColor ? { "--pip": this.costColor } : {})}
        >${this.cost ?? ""}</span
      >
      <span class="name">${this.name}</span>
      <span class="quantity">×${this.quantity}</span>`;
	}
};
// src/components/deck-check/mc-deck-card-row/mc-deck-card-row.ts
if (!customElements.get("mc-deck-card-row")) customElements.define("mc-deck-card-row", McDeckCardRow);
// src/components/deck-check/mc-deck-summary/mc-deck-summary.styles.ts
var McDeckSummaryStyles = i`
  :host {
    display: block;
  }
  .tiles {
    display: flex;
    gap: 6px;
    margin-bottom: 12px;
  }
  .rows {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
`;
// src/components/deck-check/mc-deck-summary/McDeckSummary.ts
/**
* # Deck summary
* The narrow Curve tab under its chart: a row of `mc-stat-tile`s (how many resources, allies and events) and the
* deck's lines (`mc-deck-card-row`). The page scrolls it natively when the deck is longer than the screen.
*
* @element mc-deck-summary
*/
var McDeckSummary = class extends i$1 {
	static styles = [ThemeStyles, McDeckSummaryStyles];
	static properties = {
		tiles: { attribute: false },
		rows: { attribute: false }
	};
	constructor() {
		super();
		this.tiles = [];
		this.rows = [];
	}
	render() {
		return b`<div class="tiles">
        ${c(this.tiles, (tile) => tile.id, (tile) => b`<mc-stat-tile data-key=${tile.id} .text=${tile.text}></mc-stat-tile>`)}
      </div>
      <div class="rows">
        ${c(this.rows, (row) => row.id, (row) => b`<mc-deck-card-row
              .cost=${row.cost}
              .costColor=${row.costColor}
              .name=${row.name}
              .quantity=${row.quantity}
            ></mc-deck-card-row>`)}
      </div>`;
	}
};
// src/components/deck-check/mc-deck-summary/mc-deck-summary.ts
if (!customElements.get("mc-deck-summary")) customElements.define("mc-deck-summary", McDeckSummary);
// src/components/deck-check/mc-deck-group-tiles/mc-deck-group-tiles.styles.ts
var McDeckGroupTilesStyles = i`
  :host {
    display: block;
  }
  .heading {
    margin-bottom: 7px;
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 7px;
  }
  .empty {
    font-size: var(--mc-small-11, 11px);
    opacity: 0.75;
  }
`;
// src/components/deck-check/mc-deck-group-tiles/McDeckGroupTiles.ts
/**
* # Deck group tiles
* The narrow Aspect tab: the deck's composition as a grid of `mc-stat-tile`s, three to a row.
*
* @element mc-deck-group-tiles
*/
var McDeckGroupTiles = class extends i$1 {
	static styles = [ThemeStyles, McDeckGroupTilesStyles];
	static properties = {
		heading: { type: String },
		tiles: { attribute: false },
		empty: { type: String }
	};
	constructor() {
		super();
		this.heading = "";
		this.tiles = [];
		this.empty = "";
	}
	render() {
		return b`<div class="heading">${this.heading}</div>
      ${this.tiles.length === 0 ? b`<div class="empty">${this.empty}</div>` : b`<div class="tiles">
              ${c(this.tiles, (tile) => tile.id, (tile) => b`<mc-stat-tile data-key=${tile.id} .text=${tile.text}></mc-stat-tile>`)}
            </div>`}`;
	}
};
// src/components/deck-check/mc-deck-group-tiles/mc-deck-group-tiles.ts
if (!customElements.get("mc-deck-group-tiles")) customElements.define("mc-deck-group-tiles", McDeckGroupTiles);
// src/components/deck-check/mc-deck-actions/mc-deck-actions.styles.ts
var McDeckActionsStyles = i`
  :host {
    display: flex;
    gap: 8px;
    flex-direction: column;
  }
  :host([layout="row"]) {
    flex-direction: row;
  }
  mc-button {
    height: 52px;
  }
  .edit {
    flex: none;
  }
  :host([layout="row"]) .edit {
    width: 130px;
  }
  :host([layout="row"]) .start {
    flex: 1;
  }
`;
// src/components/deck-check/mc-deck-actions/McDeckActions.ts
/**
* # Deck actions
* Edit deck (quiet) and Start game (the screen's one red action), at the foot of the wide panel or in the narrow footer.
* Start game is dimmed, with its reason, when there is no setup flow to continue into.
*
* @element mc-deck-actions
* @fires mc-deck-check - `{ type: "edit" }` and `{ type: "start" }`.
*/
var McDeckActions = class extends DeckCheckElement {
	static styles = [ThemeStyles, McDeckActionsStyles];
	static properties = {
		layout: {
			type: String,
			reflect: true
		},
		editLabel: {
			type: String,
			attribute: "edit-label"
		},
		startLabel: {
			type: String,
			attribute: "start-label"
		},
		startUnavailable: {
			type: String,
			attribute: "start-unavailable"
		}
	};
	constructor() {
		super();
		this.layout = "stack";
		this.editLabel = "";
		this.startLabel = "";
		this.startUnavailable = "";
	}
	render() {
		return b`<mc-button
        class="edit"
        kind="onInk"
        data-stop="edit-deck"
        data-key="edit-deck"
        .label=${this.editLabel}
        @mc-press=${() => this.emit({ type: "edit" })}
      ></mc-button>
      <mc-button
        class="start"
        kind="primary"
        display
        data-stop="start"
        data-key="start"
        .label=${this.startLabel}
        ?disabled=${this.startUnavailable !== ""}
        .reason=${this.startUnavailable}
        @mc-press=${() => this.emit({ type: "start" })}
      ></mc-button>`;
	}
};
// src/components/deck-check/mc-deck-actions/mc-deck-actions.ts
if (!customElements.get("mc-deck-actions")) customElements.define("mc-deck-actions", McDeckActions);
// src/components/deck-check/mc-deck-list-panel/mc-deck-list-panel.styles.ts
var McDeckListPanelStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    padding: 8px 16px 16px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .head {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    height: 44px;
  }
  .heading {
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.75;
  }
  .sort {
    flex: none;
    width: 132px;
    height: 44px;
  }
  .list {
    flex: 1;
    min-height: 0;
    margin-top: 8px;
  }
  .more {
    flex: none;
    padding: 6px 0;
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  ::slotted([slot="actions"]) {
    flex: none;
    margin-top: 8px;
  }
`;
// src/components/deck-check/mc-deck-list-panel/McDeckListPanel.ts
/**
* # Deck list panel
* The wide layout's ink rail: "YOUR DECK", the sort button, the deck's cards by group (`mc-line-list`, each line a card
* the hover popover can show) and, in its `actions` slot, Edit deck and Start game.
*
* @element mc-deck-list-panel
* @slot actions - The panel's foot.
* @fires mc-deck-check - `{ type: "sort" }` on a tap on the sort button.
*/
var McDeckListPanel = class extends DeckCheckElement {
	static styles = [ThemeStyles, McDeckListPanelStyles];
	static properties = {
		heading: { type: String },
		sortLabel: {
			type: String,
			attribute: "sort-label"
		},
		groups: { attribute: false },
		more: { type: String }
	};
	constructor() {
		super();
		this.heading = "";
		this.sortLabel = "";
		this.groups = [];
		this.more = "";
	}
	render() {
		return b`<div class="head">
        <span class="heading">${this.heading}</span>
        <mc-button
          class="sort"
          kind="onInk"
          data-stop="deck-sort"
          data-key="deck-sort"
          .label=${this.sortLabel}
          @mc-press=${() => this.emit({ type: "sort" })}
        ></mc-button>
      </div>
      <mc-line-list class="list scroller" dark .groups=${this.groups}></mc-line-list>
      ${this.more ? b`<div class="more">${this.more}</div>` : A}
      <slot name="actions"></slot>`;
	}
};
// src/components/deck-check/mc-deck-list-panel/mc-deck-list-panel.ts
if (!customElements.get("mc-deck-list-panel")) customElements.define("mc-deck-list-panel", McDeckListPanel);
// src/view/deck-faces.ts
/** An identity's faces in toggle order: Hero, Alter-Ego, then each extra hero form. */
function identityFaceTiles(card) {
	return identityFaces(card).map((face) => {
		const art = artFor(card, face);
		if (face.kind === "alterEgo") return {
			face,
			label: t("deckFaces.alterEgo"),
			name: card.alterEgo.faceName,
			art
		};
		const index = face.kind === "heroForm" ? face.index : 0;
		return {
			face,
			label: index === 0 ? t("aspect.hero") : t("deckFaces.heroForm"),
			name: heroFaceNameAt(card, index) ?? card.hero.faceName,
			art
		};
	});
}
/** A card's printed faces: its front, and its other side when it has one. One tile for a single-faced card. */
function cardFaceTiles(card) {
	const front = {
		face: { kind: "front" },
		label: t("deckFaces.front"),
		name: card.name,
		art: artFor(card, { kind: "front" })
	};
	const back = "flipSide" in card ? card.flipSide : void 0;
	if (!back) return [front];
	const flip = { kind: "flipSide" };
	return [front, {
		face: flip,
		label: t("deckFaces.back"),
		name: back.name,
		art: artFor(card, flip)
	}];
}
/**
* The groups to list: the identity first (when the pool has it), then each card of the deck with more than one face,
* in the deck's own order and once however many copies it runs.
*/
function deckFaceGroups(deck, cardsById) {
	const groups = [];
	const identity = cardsById.get(deck.identityCardId);
	if (identity?.type === "hero_identity") groups.push({
		key: "identity",
		cardId: identity.id,
		title: "Identity",
		identity: true,
		tiles: identityFaceTiles(identity)
	});
	const seen = /* @__PURE__ */ new Set();
	for (const entry of deck.cards) {
		const id = entry.cardId;
		const card = cardsById.get(id);
		if (!card || seen.has(id)) continue;
		seen.add(id);
		const tiles = cardFaceTiles(card);
		if (tiles.length > 1) groups.push({
			key: id,
			cardId: id,
			title: card.name,
			identity: false,
			tiles
		});
	}
	return groups;
}
var TILE_GAP = 8;
var TILE_MAX_WIDTH = 140;
/** A card face is 5 wide to 7 tall. */
var CARD_RATIO = 7 / 5;
/** How a group's tiles wrap into rows within `width`: as many per row as keep each at least 84 wide. */
function deckFaceGroupLayout(width, tileCount) {
	const perRow = Math.max(1, Math.min(tileCount, Math.floor((width + TILE_GAP) / 92)));
	const tileWidth = Math.floor(Math.min(TILE_MAX_WIDTH, (width - TILE_GAP * (perRow - 1)) / perRow));
	const artHeight = Math.round(tileWidth * CARD_RATIO);
	const rowHeight = artHeight + 36 + TILE_GAP;
	const art = [];
	const tiles = [];
	for (let i = 0; i < tileCount; i++) {
		const x = i % perRow * (tileWidth + TILE_GAP);
		const y = 30 + Math.floor(i / perRow) * rowHeight;
		art.push({
			x,
			y,
			width: tileWidth,
			height: artHeight
		});
		tiles.push({
			x,
			y,
			width: tileWidth,
			height: artHeight + 36
		});
	}
	return {
		height: 30 + Math.ceil(tileCount / perRow) * rowHeight + 10,
		art,
		tiles
	};
}
// src/components/deck-check/mc-deck-card-sections/mc-deck-card-sections.styles.ts
var McDeckCardSectionsStyles = i`
  :host {
    display: block;
    position: relative;
    min-width: 0;
    min-height: 0;
    height: 100%;
  }
`;
// src/components/deck-check/mc-deck-card-sections/McDeckCardSections.ts
/** The room a section leaves at its sides and a face tile's own margin, as the card list always had. */
var SIDE = 8;
/**
* # Deck card sections
* The deck's own cards as a natively scrolling list (`mc-card-sections`): the identity's faces, then the cards by
* group. The list's columns and tile sizes depend on how wide the screen leaves it, so this reads its own width
* (a `ResizeObserver`) and gives `mc-card-sections` the geometry the pool grid uses. A tap on a card or a face says so;
* a mouse over a picture or a hold on it raises the card hover and Inspect events (`mc-card-hover`, `mc-card-inspect`).
*
* @element mc-deck-card-sections
* @fires mc-deck-check - `{ type: "card", key }` on a tap on a card cell or face tile.
*/
var McDeckCardSections = class extends DeckCheckElement {
	static styles = [ThemeStyles, McDeckCardSectionsStyles];
	static properties = {
		faces: { attribute: false },
		groups: { attribute: false },
		note: { type: String },
		cardScale: {
			type: Number,
			attribute: "card-scale"
		},
		desktop: { type: Boolean },
		boxWidth: { state: true }
	};
	#resize = null;
	#frame = 0;
	constructor() {
		super();
		this.faces = [];
		this.groups = [];
		this.note = "";
		this.cardScale = 1;
		this.desktop = false;
		this.boxWidth = 0;
	}
	/** The list's native scroller, for the pad's stick and paging. */
	get scroller() {
		return this.renderRoot.querySelector("mc-card-sections")?.scroller ?? null;
	}
	connectedCallback() {
		super.connectedCallback();
		if (typeof ResizeObserver === "undefined") return;
		this.#resize = new ResizeObserver(() => {
			cancelAnimationFrame(this.#frame);
			this.#frame = requestAnimationFrame(() => {
				if (this.clientWidth !== this.boxWidth) this.boxWidth = this.clientWidth;
			});
		});
		this.#resize.observe(this);
	}
	disconnectedCallback() {
		super.disconnectedCallback();
		cancelAnimationFrame(this.#frame);
		this.#resize?.disconnect();
		this.#resize = null;
	}
	/** The sections `mc-card-sections` draws for the width: faces sized to rows, a note, the groups' cells. */
	#sections(width) {
		const faceWidth = width - SIDE - 8;
		const sections = this.faces.map((group) => {
			const art = deckFaceGroupLayout(faceWidth, group.tiles.length).art[0];
			return {
				kind: "faces",
				title: group.title,
				tileWidth: art?.width ?? 84,
				tileHeight: art?.height ?? 118,
				tiles: group.tiles
			};
		});
		if (this.note) sections.push({
			kind: "note",
			text: this.note
		});
		for (const group of this.groups) sections.push({
			kind: "cards",
			title: group.title,
			cells: group.cells
		});
		return sections;
	}
	#modelFor(width) {
		const cells = this.groups.reduce((sum, group) => sum + group.cells.length, 0);
		const geometry = poolGridGeometry(width, cells, this.desktop, this.cardScale);
		return {
			sections: this.#sections(width),
			contentWidth: width - SIDE,
			columns: geometry.columns,
			cellHeight: geometry.cellHeight,
			gap: SIDE
		};
	}
	/** The list drew: its cards and faces are the focus route's stops, so the scene reads them again. */
	updated() {
		this.emitRendered();
	}
	render() {
		if (this.boxWidth <= 0) return b``;
		return b`<mc-card-sections
      .model=${this.#modelFor(this.boxWidth)}
      @mc-activate=${(event) => {
			event.stopPropagation();
			this.emit({
				type: "card",
				key: event.detail.key
			});
		}}
    ></mc-card-sections>`;
	}
};
// src/components/deck-check/mc-deck-card-sections/mc-deck-card-sections.ts
if (!customElements.get("mc-deck-card-sections")) customElements.define("mc-deck-card-sections", McDeckCardSections);
// src/views/deck-check/mc-deck-check-page/mc-deck-check-page.styles.ts
var McDeckCheckPageStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background-color: var(--mc-fill-paper);
    background-image: radial-gradient(
      circle,
      color-mix(in srgb, var(--mc-fill-ink) 10%, transparent) 1px,
      transparent 1px
    );
    background-size: 6px 6px;
  }
  mc-top-bar {
    flex: none;
  }
`;
// src/views/deck-check/mc-deck-check-page/responsive.styles.ts
/**
* Deck check's responsive rules, in one place: the three-column wide layout (a parchment rail, the cards, an ink panel)
* and the one-column narrow and phone layouts (a tab strip, one tab's content, an ink footer). The page's `size`
* attribute picks between them (the scene decides it from the form factor, as `view/deck-check-layout.ts` always did).
*/
var DeckCheckResponsiveStyles = i`
  :host {
    --pad: 24px;
  }
  :host([size="phone"]) {
    --pad: 16px;
  }
  .wide {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: 230px minmax(260px, 1fr) 300px;
    grid-template-rows: minmax(0, 1fr);
    gap: 24px;
    padding: var(--pad);
  }
  .rail {
    display: flex;
    flex-direction: column;
    gap: 13px;
    min-height: 0;
    overflow-y: auto;
    overflow-x: clip;
  }
  .rail mc-cost-curve {
    margin-top: auto;
  }
  .narrow {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .column {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 14px;
    width: min(calc(100% - var(--pad) * 2), 640px);
    margin: var(--pad) auto 0;
  }
  /* The LB / RB hint over the tab strip: a row of its own, only while a keyboard or pad is in use. */
  .tab-hint {
    position: relative;
    flex: none;
    height: 14px;
    margin-bottom: -6px;
  }
  .tab-body {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .tab-body.scroll {
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
  }
  .tab-body mc-deck-card-sections {
    flex: 1;
  }
  .sort {
    flex: none;
    width: 132px;
    height: 44px;
  }
  .footer {
    flex: none;
    display: flex;
    justify-content: center;
    padding: 12px var(--pad);
    background: var(--mc-fill-ink);
  }
  .footer mc-deck-actions {
    width: min(100%, 640px);
  }
`;
// src/views/deck-check/mc-deck-check-page/mc-deck-check-page.ts
/**
* Deck check, the page: only composes. The header, then either the wide layout's three columns (the rail of aspect
* segments, type filter and cost curve; the deck's cards; the ink list panel) or a narrow layout's tab strip, one tab's
* body and the ink footer. Each part is its own element in `components/deck-check/`; this file registers them once
* (shared `@mc/ui` elements are defined by the ui entry) and holds only what crosses them: which tab and filter the
* scene says is current, and where the open aspect tip's plate goes.
*
* In: `size`, `tab`, `typeFilter`, `openTip` and the `model`. Out: `mc-deck-check` (`DeckCheckEventDetail`) from the
* parts, `mc-image-error` and the card hover and Inspect events from the card pictures.
*/
var McDeckCheckPage = class extends DeckCheckElement {
	static styles = [
		ThemeStyles,
		McDeckCheckPageStyles,
		DeckCheckResponsiveStyles
	];
	static properties = {
		size: {
			type: String,
			reflect: true
		},
		tab: { type: String },
		typeFilter: {
			type: String,
			attribute: "type-filter"
		},
		openTip: { attribute: false },
		model: { attribute: false },
		anchorEl: { state: true }
	};
	constructor() {
		super();
		this.size = "wide";
		this.tab = "curve";
		this.typeFilter = "all";
		this.openTip = null;
		this.model = null;
		this.anchorEl = null;
	}
	/** The card list's native scroller: what the pad's stick and paging move. */
	get cardScroller() {
		return this.renderRoot.querySelector("mc-deck-card-sections")?.scroller ?? null;
	}
	updated() {
		const segment = this.openTip ? this.renderRoot.querySelector("mc-deck-composition")?.anchorOf(this.openTip) ?? null : null;
		if (segment !== this.anchorEl) this.anchorEl = segment;
		this.emitRendered();
	}
	#tabBody(model) {
		if (this.tab === "aspect") return b`<div class="tab-body scroll">
        <mc-deck-group-tiles
          .heading=${model.composition.heading}
          .tiles=${model.composition.tiles}
          .empty=${model.composition.empty}
        ></mc-deck-group-tiles>
      </div>`;
		if (this.tab === "cards") return b`<div class="tab-body">
        <mc-button
          class="sort"
          kind="secondary"
          data-stop="deck-sort"
          data-key="deck-sort"
          .label=${model.sortLabel}
          @mc-press=${() => this.emit({ type: "sort" })}
        ></mc-button>
        ${this.#cards(model)}
      </div>`;
		return b`<div class="tab-body scroll">
      <mc-cost-curve
        framed
        .heading=${model.curve.heading}
        .average=${model.curve.average}
        .bars=${model.curve.bars}
      ></mc-cost-curve>
      <mc-deck-summary .tiles=${model.curve.tiles} .rows=${model.curve.rows}></mc-deck-summary>
    </div>`;
	}
	#cards(model) {
		return b`<mc-deck-card-sections
      .faces=${model.cards.faces}
      .groups=${model.cards.groups}
      .note=${model.cards.note}
      .cardScale=${model.cards.cardScale}
      .desktop=${model.cards.desktop}
    ></mc-deck-card-sections>`;
	}
	#actions(model, layout, slot) {
		return b`<mc-deck-actions
      slot=${slot ?? A}
      .layout=${layout}
      .editLabel=${model.actions.editLabel}
      .startLabel=${model.actions.startLabel}
      .startUnavailable=${model.actions.startUnavailable}
    ></mc-deck-actions>`;
	}
	#wide(model) {
		const { rail } = model;
		return b`<div class="wide">
      <aside class="rail">
        <mc-deck-composition
          .heading=${rail.aspectHeading}
          .segments=${rail.aspects}
          .openTip=${this.openTip}
        ></mc-deck-composition>
        <mc-deck-type-filter
          .heading=${rail.filterHeading}
          .chips=${rail.chips}
          .selected=${this.typeFilter}
        ></mc-deck-type-filter>
        <mc-cost-curve .heading=${rail.curveHeading} .bars=${rail.bars}></mc-cost-curve>
      </aside>
      ${this.#cards(model)}
      <mc-deck-list-panel
        .heading=${model.panel.heading}
        .sortLabel=${model.sortLabel}
        .groups=${model.panel.groups}
        .more=${model.panel.more}
      >
        ${this.#actions(model, "stack", "actions")}
      </mc-deck-list-panel>
    </div>`;
	}
	#narrow(model) {
		return b`<div class="narrow">
      <div class="column">
        ${model.tabsGlyph ? b`<div class="tab-hint"><mc-glyph-hint .glyph=${model.tabsGlyph}></mc-glyph-hint></div>` : A}
        <mc-tab-rail
          .tabs=${model.tabs}
          .selected=${this.tab}
          @mc-activate=${(event) => {
			event.stopPropagation();
			this.emit({
				type: "tab",
				tab: event.detail.id
			});
		}}
        ></mc-tab-rail>
        ${this.#tabBody(model)}
      </div>
      <div class="footer">${this.#actions(model, "row")}</div>
    </div>`;
	}
	render() {
		const model = this.model;
		if (!model) return A;
		const tip = this.openTip ? model.rail.tips[this.openTip] : void 0;
		const head = model.header;
		const wide = this.size === "wide";
		return b`<mc-top-bar
        class="bar"
        ?compact=${this.size === "phone"}
        .heading=${head.title}
        .right=${wide ? "" : head.meta}
        .backLabel=${head.backLabel}
        .backGlyph=${hintGlyphOf(head.backGlyph)}
        @mc-press=${(event) => {
			event.stopPropagation();
			this.emit({ type: "back" });
		}}
      >
        ${wide && head.badgeText ? b`<mc-deck-status-badge
                slot="end"
                .text=${head.badgeText}
                .tone=${head.badgeTone}
              ></mc-deck-status-badge>` : A}
      </mc-top-bar>
      ${this.size === "wide" ? this.#wide(model) : this.#narrow(model)}
      ${tip && this.size === "wide" ? b`<mc-tip-plate
              data-key="aspect-tip-plate"
              .anchor=${this.anchorEl}
              .heading=${tip.heading}
              .tagline=${tip.tagline}
              .body=${tip.body}
              .linkLabel=${tip.linkLabel}
              .linkReason=${tip.linkReason}
              .linkAvailable=${tip.linkAvailable}
              link-stop="aspect-tip-link"
              @mc-tip-close=${(event) => {
			event.stopPropagation();
			this.emit({ type: "tip-close" });
		}}
              @mc-tip-link=${(event) => {
			event.stopPropagation();
			if (this.openTip) this.emit({
				type: "tip-link",
				aspect: this.openTip
			});
		}}
            ></mc-tip-plate>` : A}`;
	}
};
if (!customElements.get("mc-deck-check-page")) customElements.define("mc-deck-check-page", McDeckCheckPage);
/** Never let the card grid get squeezed narrower than this by the two rails — unreachable once `WIDE_MIN_WIDTH` holds, kept as a documented floor the way `decks-layout.ts`'s `POOL_MIN_WIDTH` is. */
/** The gap under a tab strip: room for the LB / RB hint (14px tall) between the strip and the content. */
var TAB_HINT_GAP = 22;
var CARDS_MIN_WIDTH = 260;
var FOOTER_PADDING = 12;
var EDIT_DECK_WIDTH = 130;
var BUTTON_GAP = 8;
/** The panel's own foot: Edit deck (quiet) above Start game ▸ (primary) — stacked, the same reason `seats-layout.ts`'s wide `play`/`deckCheck` pair stacks inside its own narrower detail panel rather than sitting side by side. */
var PANEL_CTA_HEIGHT = hit.primary;
var PANEL_CTA_GAP = 8;
var PANEL_INSET = 16;
function deckCheckLayout(input) {
	const { width, height } = input;
	const formFactor = formFactorFor(width, height);
	const wide = (formFactor === "desktop" || formFactor === "tabletLandscape") && width >= 1e3;
	const pad = formFactor === "phone" ? 16 : 24;
	const headerBar = {
		x: 0,
		y: 0,
		width,
		height: 64
	};
	const headerPad = 16;
	const backWidth = 90;
	const metaWidth = Math.min(260, Math.max(120, width * .3));
	const back = {
		x: headerPad,
		y: (64 - hit.target) / 2,
		width: backWidth,
		height: hit.target
	};
	const meta = {
		x: width - headerPad - metaWidth,
		y: (64 - hit.target) / 2,
		width: metaWidth,
		height: hit.target
	};
	const bodyTop = 64 + pad;
	const bodyBottom = height - pad;
	const left = pad;
	if (wide) {
		const bodyHeight = bodyBottom - bodyTop;
		const cardsWidth = Math.max(CARDS_MIN_WIDTH, width - pad * 2 - 230 - 300 - 48);
		const rail = {
			x: left,
			y: bodyTop,
			width: 230,
			height: bodyHeight
		};
		const cards = {
			x: left + 230 + 24,
			y: bodyTop,
			width: cardsWidth,
			height: bodyHeight
		};
		const panel = {
			x: cards.x + cardsWidth + 24,
			y: bodyTop,
			width: 300,
			height: bodyHeight
		};
		const ctaBlockHeight = PANEL_CTA_HEIGHT * 2 + PANEL_CTA_GAP;
		const startGame = {
			x: panel.x + PANEL_INSET,
			y: panel.y + panel.height - PANEL_INSET - PANEL_CTA_HEIGHT,
			width: panel.width - 32,
			height: PANEL_CTA_HEIGHT
		};
		return {
			formFactor,
			wide,
			pad,
			headerBar,
			back,
			meta,
			rail,
			cards,
			panel,
			tabs: null,
			content: null,
			footer: null,
			editDeck: {
				x: panel.x + PANEL_INSET,
				y: panel.y + panel.height - PANEL_INSET - ctaBlockHeight,
				width: panel.width - 32,
				height: PANEL_CTA_HEIGHT
			},
			startGame
		};
	}
	const column = Math.min(width - pad * 2, 640);
	const tabLeft = (width - column) / 2;
	const tabs = {
		x: tabLeft,
		y: bodyTop,
		width: column,
		height: hit.target
	};
	const footerHeight = hit.primary + 24;
	const footer = {
		x: 0,
		y: height - footerHeight,
		width,
		height: footerHeight
	};
	const editDeck = {
		x: tabLeft,
		y: footer.y + FOOTER_PADDING,
		width: EDIT_DECK_WIDTH,
		height: hit.primary
	};
	const startGame = {
		x: tabLeft + EDIT_DECK_WIDTH + BUTTON_GAP,
		y: footer.y + FOOTER_PADDING,
		width: column - EDIT_DECK_WIDTH - BUTTON_GAP,
		height: hit.primary
	};
	const contentTop = tabs.y + tabs.height + TAB_HINT_GAP;
	return {
		formFactor,
		wide,
		pad,
		headerBar,
		back,
		meta,
		rail: null,
		cards: null,
		panel: null,
		tabs,
		content: {
			x: tabLeft,
			y: contentTop,
			width: column,
			height: Math.max(0, footer.y - contentTop)
		},
		footer,
		editDeck,
		startGame
	};
}
// src/ui/deck-stats-widgets.ts
/**
* The per-cost hue P04 and D04 both key a cost to (`0`→blue, `1`→green,
* `2`→red, `3`→amber, `4`-or-more→dark) — the same five `signal`/`accent`
* hues everywhere else in the app, just read off a card's own printed cost
* rather than off a keyword or a status. Shared by `drawRainbowCurveBars`
* below and Deck check's own card-grid cost pip, so a bar's color and a
* card's own pip agree on what "cost 2" looks like.
*/
function costPipColor(cost) {
	const hues = [
		signal.cost.hex,
		signal.heal.hex,
		accent.heroRed.hex,
		signal.caution.hex,
		signal.spent.hex
	];
	return hues[Math.min(Math.max(0, cost), hues.length - 1)] ?? surface.ink.hex;
}
// src/view/deck-check-page-model.ts
/** The rail's type filter: the same seven the deck builder offers. */
var TYPE_FILTERS = [
	{
		id: "all",
		label: "deckCheck.all",
		type: null
	},
	{
		id: "ally",
		label: "cardType.ally",
		type: "ally"
	},
	{
		id: "event",
		label: "cardType.event",
		type: "event"
	},
	{
		id: "upgrade",
		label: "cardType.upgrade",
		type: "upgrade"
	},
	{
		id: "support",
		label: "cardType.support",
		type: "support"
	},
	{
		id: "resource",
		label: "cardType.resource",
		type: "resource"
	},
	{
		id: "scheme",
		label: "cardType.sideScheme",
		type: "player_side_scheme"
	}
];
/** The panel's list is cut to this many lines, the rest named by "+ N more" (the deck builder's own cap). */
var PANEL_LIST_ENTRY_CAP = 12;
/** One flattened, unwrapped line of a card's rules text, for a cell's own short strip: the full text is in Inspect. */
function truncate(text, maxChars) {
	const flat = text.replace(/\s+/g, " ").trim();
	return flat.length > maxChars ? `${flat.slice(0, maxChars - 1)}…` : flat;
}
/** The cost curve as bars: its commonest cost in red, or (the narrow tab) each in its cost's own hue. */
function barsOf(stats, rainbow) {
	const bars = costCurveBars(stats);
	const peak = Math.max(0, ...bars.map((bar) => bar.count));
	return bars.map((bar, cost) => ({
		label: bar.label,
		count: bar.count,
		highlight: !rainbow && peak > 0 && bar.count === peak,
		...rainbow ? { tint: sheetColor(costPipColor(cost), "fill") } : {}
	}));
}
var pipColorOf = (cost) => sheetColor(cost !== null ? costPipColor(cost) : surface.ink.hex, "fill");
function deckCheckPageModel(input) {
	const { deck, verdict, wide, typeFilter } = input;
	const language = artLanguageNow();
	const option = deckOptionOf(deck, currentPool(), POOL_VERSION, currentDeps());
	const stats = deckStatsOf(deck, currentPool());
	const byAspect = deckListGroupsOf(deck, currentPool(), void 0, false, language);
	const sorted = deckListGroupsOf(deck, currentPool(), input.deckSort, true, language);
	const status = verdict?.status ?? deckStatusOf(option, language);
	const verdictWords = `${(verdict?.count ?? deckCountText(stats, language)).toUpperCase()} · ${status.text.toUpperCase()}`;
	const header = wide ? {
		backLabel: input.backLabel,
		title: `${identityLabelOf(option) ?? t("deckCheck.unknown")} — ${aspectLabelOf(deck.aspects, language)}`.toUpperCase(),
		badgeText: verdictWords,
		badgeTone: status.tone,
		meta: "",
		backGlyph: input.backGlyph
	} : {
		backLabel: input.backLabel,
		title: t("deckCheck.yourDeckCount", { count: verdict?.counted ?? stats.countedCards }),
		badgeText: "",
		badgeTone: status.tone,
		meta: input.inFlow ? "3/4" : verdictWords,
		backGlyph: input.backGlyph
	};
	const tips = {};
	const aspects = SELECTABLE_ASPECTS.map((aspect) => {
		const content = aspectTipContentOf(aspect);
		if (content) tips[aspect] = {
			heading: content.title,
			tagline: content.tagline,
			body: content.tipLine,
			linkLabel: content.linkLabel,
			linkReason: content.linkReason ?? "",
			linkAvailable: content.linkAvailable
		};
		return {
			aspect,
			label: aspectName(aspect, language),
			chosen: deck.aspects.includes(aspect),
			tipLabel: content?.title ?? ""
		};
	});
	const average = stats.averageCost !== null ? t("deckCheck.average", { avg: stats.averageCost.toFixed(1) }) : "";
	const typeTile = (label, n) => ({
		id: label,
		text: `${label} ${n}`
	});
	const all = byAspect.flatMap((group) => group.entries);
	let room = PANEL_LIST_ENTRY_CAP;
	let more = 0;
	const panelGroups = sorted.map((group) => {
		const shown = group.entries.slice(0, Math.max(0, room));
		room -= shown.length;
		more += group.entries.length - shown.length;
		return {
			label: `${group.label} · ${group.count}`,
			entries: shown.map((entry) => ({
				name: entry.name,
				quantity: entry.quantity,
				hover: entry.cardId
			}))
		};
	}).filter((group) => group.entries.length > 0);
	const cardGroups = wide ? filterDeckListGroups(sorted, typeFilter) : sorted;
	const faces = /* @__PURE__ */ new Map();
	const faceIds = [];
	const faceGroups = typeFilter === null ? deckFaceGroups(deck, currentCardsById()).map((group) => ({
		title: group.identity ? t("deckCheck.identityFaces", { count: group.tiles.length }) : t("deckCheck.cardFaces", {
			title: group.title.toUpperCase(),
			count: group.tiles.length
		}),
		tiles: group.tiles.map((tile, i) => {
			const id = `${group.cardId}:${tile.face?.kind ?? "front"}:${i}`;
			faceIds.push(id);
			faces.set(`face:${id}`, {
				cardId: group.cardId,
				face: tile.face
			});
			return {
				id,
				cardId: group.cardId,
				picture: input.pictureOf(tile.art),
				label: tile.label,
				name: tile.name,
				face: tile.face
			};
		})
	})) : [];
	const outside = typeFilter === null ? outsideDeckGroupsOf(deck.identityCardId, currentPool(), language) : [];
	const cardIds = [];
	const cellOf = (entry) => {
		const card = currentCardsById().get(entry.cardId);
		const rules = card && "text" in card ? truncate(card.text.current, 120) : "";
		return {
			id: entry.cardId,
			cardId: entry.cardId,
			cost: entry.cost,
			costColor: pipColorOf(entry.cost),
			name: entry.name,
			typeWord: cardTypeWordOf(entry.type),
			picture: input.pictureOf(artFor(card, { kind: "front" })),
			rules,
			quantity: entry.quantity
		};
	};
	const groups = [...cardGroups, ...outside].map((group) => {
		for (const entry of group.entries) if (!cardIds.includes(entry.cardId)) cardIds.push(entry.cardId);
		return {
			title: `${group.label.toUpperCase()} · ${group.count}`,
			cells: group.entries.map(cellOf)
		};
	});
	return {
		model: {
			header,
			tabsGlyph: input.tabsGlyph,
			rail: {
				aspectHeading: t("deckCheck.aspect"),
				aspects,
				tips,
				filterHeading: t("deckCheck.filter"),
				chips: TYPE_FILTERS.map((f) => ({
					id: f.id,
					label: t(f.label)
				})),
				curveHeading: t("deckCheck.costCurve"),
				bars: barsOf(stats, false)
			},
			curve: {
				heading: t("deckCheck.resourceCurve"),
				average,
				bars: barsOf(stats, true),
				tiles: [
					typeTile(t("deckTypes.resource"), stats.countsByType.resource ?? 0),
					typeTile(t("deckTypes.ally"), stats.countsByType.ally ?? 0),
					typeTile(t("deckTypes.event"), stats.countsByType.event ?? 0)
				],
				rows: all.map((entry) => ({
					id: entry.cardId,
					cost: entry.cost,
					costColor: pipColorOf(entry.cost),
					name: entry.name,
					quantity: entry.quantity
				}))
			},
			composition: {
				heading: t("deckCheck.composition"),
				tiles: byAspect.map((g) => ({
					id: g.key,
					text: `${g.label} ${g.count}`
				})),
				empty: t("deckCheck.noCards")
			},
			tabs: [
				{
					id: "curve",
					label: t("deckCheck.tabCurve")
				},
				{
					id: "cards",
					label: t("deckCheck.tabCards")
				},
				{
					id: "aspect",
					label: t("deckCheck.tabAspect")
				}
			],
			panel: {
				heading: t("deckCheck.yourDeck").toUpperCase(),
				groups: panelGroups,
				more: more > 0 ? t("deckList.more", { count: more }) : ""
			},
			sortLabel: deckListSortLabel(input.deckSort, language),
			actions: {
				editLabel: t("deckCheck.editDeck"),
				startLabel: t("deckCheck.startGame"),
				startUnavailable: input.canStart ? "" : t("deckCheck.startUnavailable")
			},
			cards: {
				faces: faceGroups,
				groups,
				note: cardGroups.length === 0 ? t("deckCheck.noMatch") : "",
				cardScale: input.cardScale,
				desktop: input.desktop
			}
		},
		cardIds,
		faceIds,
		faces
	};
}
// src/scenes/deck-check.ts
/**
* Deck check (W1, docs/phase4-screen-gaps.md §3, P04/D04): a deck's resource curve, composition, legality and full card
* list at a glance, with "Edit deck" back into the builder and "Start game ▸" into the setup flow — reached from the
* Decks screen's "Check" button on every row and from Seats' "Deck check ▸" for the active seat.
*
* The whole screen is one page element, `mc-deck-check-page` (`views/deck-check/`), made of section elements
* (`components/deck-check/`): the wide layout's rail, cards and ink panel, or a narrow layout's tab strip, one tab's body
* and footer. This scene only mounts it, sets its properties from the view model (`view/deck-check-page-model.ts`: every
* number is `view/deck-stats.ts`'s and the engine's own legality verdict, `view/deck-list-model.ts`'s), and handles its
* events: back, edit, start, sort, tab, filter, an aspect tip, a tap on a card. It keeps the focus route (the page's
* `data-stop` parts, read by `dom/element-stops.ts`) and the card hover popover (`dom/card-events.ts`).
*
* The rail's type filter chips are a display filter only, like the builder's.
*/
var PAGE = .85;
/** The heights the glyphs hung on Back and over the tab strip are drawn for. */
var BACK_HEIGHT = 44;
var TAB_HINT_HEIGHT = 14;
/** Below this width a narrow layout is a phone's: its title sits under the dark mode tab. */
var PHONE_WIDTH = 600;
/**
* What "Edit deck" opens. A tested community deck is an offer, never stored, so the builder gets the player's own
* editable copy of it (a new id, credited to its MarvelCDB decklist) rather than a deck it would save under the
* offer's id. Any other deck is edited as it is.
*/
function editableCopyOf(deck) {
	const entry = testedEntryOf(deck, testedCatalog());
	return entry ? addCommunityDeck(entry, {
		poolVersion: POOL_VERSION,
		now: () => (/* @__PURE__ */ new Date()).toISOString(),
		newId: () => crypto.randomUUID()
	}) : deck;
}
var DeckCheckScene = class extends __webpack_exports__default.Scene {
	#deck;
	#returnTo;
	#deckSort = "aspect";
	#onStartGame;
	#verdict;
	#activeTab = "curve";
	/** Wide only: the rail's own type filter, applied to the cards (a display filter, never a deckbuilding rule). */
	#typeFilter = null;
	/** Which aspect's tip is open, if any — wide only. */
	#openTip = null;
	#alive = false;
	#leaving = false;
	#page = null;
	#leases = new PackLeases();
	#route = null;
	#cardUi = null;
	#hover = null;
	#unbind = null;
	/** The last view model: the faces for Inspect, and the cards and faces the route's order names. */
	#result = null;
	/** The cards list reads from its top on the next draw (a new filter, sort or tab). */
	#fromTop = false;
	#syncQueued = false;
	#glyphs;
	/** The page's focus stops as last read: Escape's Back is the stop named `back`. */
	#stops = /* @__PURE__ */ new Map();
	constructor() {
		super(SCENES.deckCheck);
	}
	create(data) {
		this.#alive = true;
		this.#leaving = false;
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		this.#deck = data.deck;
		this.#returnTo = data.returnTo ?? { scene: SCENES.decks };
		this.#deckSort = deckBuilderView().deckSort;
		this.#onStartGame = data.onStartGame;
		this.#verdict = data.verdict;
		this.#activeTab = data.tab ?? "curve";
		this.#typeFilter = null;
		this.#openTip = null;
		this.#page = null;
		this.#result = null;
		this.#glyphs = new ControlGlyphs(this, () => this.#compose());
		this.scale.on("resize", this.#compose, this);
		const artOff = onArtChange(() => {
			if (this.sys.isActive()) this.#compose();
		});
		const languageOff = onLanguageChange(() => {
			if (this.sys.isActive()) this.#compose();
		});
		resetHoverCards(this);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#alive = false;
			this.scale.off("resize", this.#compose, this);
			artOff();
			languageOff();
			this.#cardUi?.destroy();
			this.#cardUi = null;
			this.#hover = null;
			this.#unbind?.();
			this.#unbind = null;
			this.#leases.dispose();
			this.#glyphs.dispose();
			this.#page = null;
		});
		this.#mount();
		this.#route = new FocusRoute(this, {
			ring: domFocusRing,
			blocked: () => this.scene.isActive(SCENES.inspect),
			onCancel: () => {
				if (this.#openTip !== null) this.#closeTip();
				else this.#stops.get("back")?.activate();
			},
			onTab: (direction) => {
				if (this.#wide()) {
					this.#pageBy(direction);
					return;
				}
				const order = [
					"curve",
					"cards",
					"aspect"
				];
				const next = order[order.indexOf(this.#activeTab) + direction];
				if (next) this.#setTab(next);
			},
			onScroll: (_dx, dy) => this.#page?.element.cardScroller?.scrollBy({ top: dy }),
			onPage: (direction) => this.#pageBy(direction),
			onHomeEnd: (edge) => this.#page?.element.cardScroller?.scrollTo({ top: edge === "home" ? 0 : Number.MAX_SAFE_INTEGER })
		});
		this.#compose();
		fadeScreenIn(this);
	}
	/** Mounts the page and wires what it says and what hovers over it. */
	#mount() {
		const { width, height } = this.scale.gameSize;
		const mounted = mountElement(this, "mc-deck-check-page", {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#page = mounted;
		const { element, region } = mounted;
		element.addEventListener("mc-deck-check", (event) => this.#heard(event.detail));
		element.addEventListener(DECK_CHECK_RENDERED, () => this.#queueStops());
		element.addEventListener("mc-image-error", (event) => {
			const { key, src } = event.detail;
			if (key) refreshPackArt(key, src ?? void 0);
		});
		this.#unbind = bindStopFocus(element, (key) => this.#route?.focusKey(key));
		this.#cardUi = bindRegionCards(this, region, { fallbackFace: { kind: "front" } });
		this.#hover = this.#cardUi.hover;
	}
	#wide() {
		const { width, height } = this.scale.gameSize;
		return deckCheckLayout({
			width,
			height
		}).wide;
	}
	#pageBy(direction) {
		const scroller = this.#page?.element.cardScroller;
		scroller?.scrollBy({ top: direction * scroller.clientHeight * PAGE });
	}
	#setTab(tab) {
		if (tab === this.#activeTab) return;
		this.#activeTab = tab;
		this.#fromTop = true;
		this.#compose();
	}
	#closeTip() {
		this.#openTip = null;
		if (this.#page) this.#page.element.openTip = null;
	}
	/** The page said something (a tap, or the focus route's click on a stop). */
	#heard(detail) {
		if (this.#leaving) return;
		switch (detail.type) {
			case "back": return this.#goBack();
			case "edit": return this.#edit();
			case "start": return this.#start();
			case "sort":
				this.#deckSort = nextDeckListSort(this.#deckSort);
				rememberDeckListSort(this.#deckSort);
				this.#fromTop = true;
				return this.#compose();
			case "tab": return this.#setTab(detail.tab);
			case "filter":
				this.#typeFilter = TYPE_FILTERS.find((f) => f.id === detail.filter)?.type ?? null;
				this.#fromTop = true;
				return this.#compose();
			case "tip":
				this.#openTip = this.#openTip === detail.aspect ? null : detail.aspect;
				if (this.#page) this.#page.element.openTip = this.#openTip;
				this.#queueStops();
				return;
			case "tip-link":
				this.scene.launch(SCENES.aspectLesson, {
					aspect: detail.aspect,
					backTo: "previous"
				});
				return;
			case "tip-close": return this.#closeTip();
			case "card": return this.#inspect(detail.key);
		}
	}
	#goBack() {
		this.#leaving = true;
		goToScreen(this, this.#returnTo.scene, this.#returnTo.data);
	}
	/** Back in the builder when it opened this screen, on the deck it handed over; else a builder opened on this deck. */
	#edit() {
		this.#leaving = true;
		if (this.#returnTo.scene === SCENES.deckBuilder) goToScreen(this, SCENES.deckBuilder, this.#returnTo.data);
		else goToScreen(this, SCENES.deckBuilder, { deck: editableCopyOf(this.#deck) });
	}
	#start() {
		if (!this.#onStartGame) return;
		this.#leaving = true;
		this.#onStartGame(this);
	}
	/** A tap on a card cell (`card:<id>`) or a face tile (`face:<id>`) opens Inspect on it. */
	#inspect(key) {
		const face = this.#result?.faces.get(key);
		if (face) this.scene.launch(SCENES.inspect, { card: {
			cardId: face.cardId,
			face: face.face
		} });
		else if (key.startsWith("card:")) this.scene.launch(SCENES.inspect, { card: {
			cardId: key.slice(5),
			face: { kind: "front" }
		} });
	}
	/** A scan's picture: its URL (held while shown) cropped toward the top, where a card's art and title sit. */
	#pictureOf(source) {
		const held = this.#leases.image(source);
		return {
			src: held.src,
			cover: {
				x: .5,
				y: .2
			},
			missing: t("deckCheck.noScan"),
			...held.retry !== void 0 ? { retry: held.retry } : {}
		};
	}
	/** Sets the page from the deck and the filters. */
	#compose() {
		if (!this.#alive || !this.#page) return;
		this.#leases.begin();
		this.#glyphs.reset();
		resetHoverCards(this);
		const { width, height } = this.scale.gameSize;
		const layout = deckCheckLayout({
			width,
			height
		});
		const size = layout.wide ? "wide" : width < PHONE_WIDTH ? "phone" : "narrow";
		this.#result = deckCheckPageModel({
			deck: this.#deck,
			verdict: this.#verdict,
			wide: layout.wide,
			inFlow: this.#returnTo.scene === SCENES.seats,
			canStart: this.#onStartGame !== void 0,
			typeFilter: this.#typeFilter,
			deckSort: this.#deckSort,
			pictureOf: (source) => this.#pictureOf(source),
			backLabel: this.#returnTo.scene === SCENES.seats ? t("deckCheck.backToSeats") : t("scenario.back"),
			cardScale: cardSizeFactor(appSession().settings.cardSize),
			desktop: isDesktopType(),
			backGlyph: this.#glyphs.glyph("back", ["cancel"], "ink", BACK_HEIGHT),
			tabsGlyph: layout.wide ? void 0 : this.#glyphs.glyph("tabs", ["zonePrevious", "zoneNext"], "paper", TAB_HINT_HEIGHT)
		});
		this.#glyphs.settled();
		const { region, element } = this.#page;
		region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		element.size = size;
		element.tab = this.#activeTab;
		element.typeFilter = TYPE_FILTERS.find((f) => f.type === this.#typeFilter)?.id ?? "all";
		element.openTip = layout.wide ? this.#openTip : null;
		element.model = this.#result.model;
		renderNow(element);
		this.#leases.end();
		this.#hover?.onDraw();
		this.#queueStops();
	}
	/** Reads the page's stops a frame after it drew, once its parts (the card list waits for its width) have too. */
	#queueStops() {
		if (this.#syncQueued) return;
		this.#syncQueued = true;
		requestAnimationFrame(() => {
			this.#syncQueued = false;
			if (this.#alive) this.#syncStops();
		});
	}
	#syncStops() {
		if (!this.#page || !this.#route || !this.#result) return;
		const { element, region } = this.#page;
		if (this.#fromTop) {
			const scroller = element.cardScroller;
			if (scroller) {
				scroller.scrollTop = 0;
				this.#fromTop = false;
			}
		}
		const stops = new Map(focusStopsOf(element, (target) => region.rectOf(target)));
		for (const [key, stop] of stops) if (key.startsWith("card:") || key.startsWith("face:")) stops.set(key, {
			...stop,
			inspect: stop.activate
		});
		this.#stops = stops;
		const wide = this.#wide();
		const tipLink = wide && this.#openTip !== null && stops.has("aspect-tip-link") ? ["aspect-tip-link"] : [];
		this.#route.set([...tipLink, ...deckCheckFocusOrder({
			wide,
			activeTab: this.#activeTab,
			cardIds: this.#result.cardIds,
			faceIds: this.#result.faceIds,
			filterChipIds: wide ? TYPE_FILTERS.map((f) => f.id) : [],
			showSort: wide || this.#activeTab === "cards"
		})], stops);
	}
};
export { DeckCheckScene };
