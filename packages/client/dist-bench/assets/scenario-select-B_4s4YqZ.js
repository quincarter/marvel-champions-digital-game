import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i, a as focusStopsOf, f as mountElement, i as collectStops, p as uiSpecOf, r as bindStopFocus, t as domFocusRing } from "./dom-ring-DIjOu6gq.js";
import { t as reportRoomSetup } from "./room-setup-report-BamsR_hd.js";
import { D as placeScenarioShelves, J as customContentPrefsNow, S as packNameOf, _ as currentPoolKey, f as currentCardsById, m as currentEncounterSets, o as POOL_PACKS, v as currentScenarios, x as isPackScenario } from "./pool-H7vPnMc2.js";
import { l as resetHoverCards } from "./card-hover-preview-CFsrLbyE.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { Ft as encounterSetsCellText, It as lockCaptionOf, Lt as scenarioDetailOf, Rt as shelfSubtitleOf } from "./room-Dz31bzXh.js";
import { c as toggleShelfFold, d as SCENARIO_FILTERS_BREAKPOINT, f as filtersLabel, h as drillOut, i as loadShelfFolds, l as unfoldShelf, m as drillIntoPack, n as areaOf, o as saveShelfFolds, p as ALL_PACKS, r as foldShelves, t as AreaJump, u as PadFilters, v as flattenShelves, y as shelvesOf } from "./focus-areas-74VyHGT9.js";
import { o as padInputTracked } from "./input-device-Dd1CTaHi.js";
import { n as resultsHistoryOf } from "./results-history-BJmuka0-.js";
import { C as setScenarioFilter, S as setScenario, i as clearScenarioFilter } from "./setup-draft-DtQ6zPy2.js";
import { a as enterBuilder, c as isCivilWarScenario, d as setBuilderOrigin, f as shelvesWithBuilderTile, i as customizeEntryOf, s as isBuilderTile } from "./civil-war-entry-DkOD3Z3C.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { o as artFor, s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { i as onLanguageChange, r as onArtChange } from "./language-change-FOdj55m0.js";
import { d as refreshUnlocks, p as unlocks } from "./progression-CQTdvYyC.js";
import { i as unlockOrAsk, r as unlockCostOf } from "./unlock-confirm-CLftUP1f.js";
import { t as rebuildOnPackChange } from "./pack-redraw-CxvlcjR_.js";
import { M as onTap, h as renderNow } from "./input-DMPENlYx.js";
import { a as campaignFrame } from "./campaign-chrome-CWcGWpa0.js";
import { t as DeckSearchClient } from "./deck-search-client-CaGQXRr_.js";
import { r as hasRandomChosenVillain, t as foeWord } from "./foe-words-1gIsln3S.js";
import { g as specsSignature, h as scaledGlyphHeight, i as glyphHeightFor, v as bindInputHints } from "./glyph-placement-Coi3m9df.js";
import { r as glyphsForShortcut } from "./input-glyph-model-Bok7nXPn.js";
import { c as glyphSetOf, l as glyphsExpanded } from "./input-shortcuts-BDd0Axu9.js";
import { a as tPlural, i as t } from "./translate-7QrPtBxA.js";
import { t as formatScaling } from "./scaling-text-Dn211_rV.js";
import { t as loadedPacks } from "./pack-registry-v1TXLJl5.js";
import { u as rankShelvesByScore } from "./deck-search-BIRMHXTh.js";
import { c as scenarioProductsOf, l as withSelectionPinned } from "./roster-filter-f09bs0Cg.js";
import { l as refreshPackArt, s as packPictureFor, t as PackLeases } from "./pack-art-B4J1_eE9.js";
import { a as villainArtFor, i as packCoverFor, t as ART_CATALOG } from "./scenario-art-C13ueZXn.js";
import { r as customBadge } from "./custom-content-DgIElML9.js";
import { t as bindRegionCards } from "./region-card-interaction-BaZgYlRV.js";
import { t as bindExtraInput } from "./extra-input-DVu6WJ6l.js";
import { n as bindTextFieldEscape } from "./text-field-escape-DFcB3uix.js";
import { l as leaveRoomSetup, m as roomSetupActive, p as roomSeatCount, u as placeholderSeats } from "./room-table-setup-C-U6VIJJ.js";
// ../ui/src/shared/fit.ts
/** Shrinks a wrapped text block one step at a time until it fits its box's height (down to `floor` px). */
function fitBlock(element, floor = 9) {
	element.style.fontSize = "";
	if (element.clientHeight === 0) return;
	let size = parseFloat(getComputedStyle(element).fontSize);
	while (element.scrollHeight > element.clientHeight && size > floor) {
		size -= 1;
		element.style.fontSize = `${size}px`;
	}
}
// src/components/scenario-select/scenario-select.types.ts
/**
* What every Scenario select element says to the scene: one `mc-scenario-select` event whose `detail` is a
* `ScenarioSelectDetail`. A feature's own events share one name (`packages/ui/ARCHITECTURE.md`), and that name is in
* `GUARDED_EVENTS` (`dom/dom-region.ts`) so the region holds them back while its scene is not taking input.
*
* The keys are the screen's action keys, the same ones the old panel used: `back`, `scenario-search-toggle`,
* `filters-toggle`, `scenario-chip:<id>`, `random-box`, `random-scenario`, `random-villain`, `drill-back`,
* `stages-toggle`, `customize` and `next` for a press; `entry:<id>`, `fold:<shelf>`, `all:<shelf>` and `clear` for a
* tap in the roster.
*/
var SCENARIO_SELECT_EVENT = "mc-scenario-select";
/** Raises one `mc-scenario-select` from `source`. */
function raiseScenarioSelect(source, detail) {
	source.dispatchEvent(new CustomEvent(SCENARIO_SELECT_EVENT, {
		detail,
		bubbles: true,
		composed: true
	}));
}
/** Re-raises a child's `mc-press` (a button's tap) as a `press` of `key`, and keeps the child's own event from escaping. */
function pressOf(source, key) {
	return (event) => {
		event.stopPropagation();
		raiseScenarioSelect(source, {
			type: "press",
			key
		});
	};
}
// src/components/scenario-select/mc-scenario-actions/mc-scenario-actions.styles.ts
var McScenarioActionsStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  .customize {
    flex: none;
    height: 44px;
  }
  .next {
    flex: none;
    height: 52px;
    --mc-button-size: 22px;
  }
  .caption {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    line-height: 1.3;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .caption.lock {
    opacity: 1;
  }
  :host([ground="ink"]) .caption {
    color: var(--mc-text-paper);
  }
`;
// src/components/scenario-select/mc-scenario-actions/McScenarioActions.ts
/**
* # Scenario actions
* The foot of the screen: "Customize this scenario" when the scenario can be customized, the red "Choose heroes" call to
* action and a small caption under it. On a wide screen it sits at the foot of the ink panel (`ground="ink"`, paper
* words); on a narrow one it is on the page's own ground. Focus stops `customize` and `next`; `next` stays a stop while
* dimmed (it says why in its tooltip), as the pad route's primary only goes forward when it can.
*
* @element mc-scenario-actions
* @prop model - `ScenarioActionsModel`.
* @attr ground - `ink` (the wide side panel) or `paper`.
* @fires mc-scenario-select - `{ type: "press", key: "customize" | "next" }`.
*/
var McScenarioActions = class extends i$1 {
	static styles = [ThemeStyles, McScenarioActionsStyles];
	static properties = {
		model: { attribute: false },
		ground: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.ground = "paper";
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`
      ${m.customize ? b`<mc-button
              class="customize"
              data-stop="customize"
              kind=${this.ground === "ink" ? "onInk" : "secondary"}
              plain
              .label=${m.customize}
              @mc-press=${pressOf(this, "customize")}
            ></mc-button>` : A}
      <mc-hint-button
        class="next"
        data-stop="next"
        kind="primary"
        display
        ?disabled=${m.nextDisabled !== null}
        .reason=${m.nextDisabled ?? ""}
        .label=${m.next}
        .glyph=${m.nextGlyph}
        @mc-press=${pressOf(this, "next")}
      ></mc-hint-button>
      <p class=${m.captionIsLock ? "caption lock" : "caption"}>${m.caption}</p>
    `;
	}
};
// src/components/scenario-select/mc-scenario-actions/mc-scenario-actions.ts
if (!customElements.get("mc-scenario-actions")) customElements.define("mc-scenario-actions", McScenarioActions);
// src/components/scenario-select/mc-scenario-chips/mc-scenario-chips.styles.ts
var McScenarioChipsStyles = i`
  :host {
    display: block;
    min-width: 0;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    align-content: flex-start;
    gap: 8px;
  }
  :host([rail]) .chips {
    flex-wrap: nowrap;
    overflow-x: auto;
    overflow-y: hidden;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }
  :host([rail]) .chips::-webkit-scrollbar {
    display: none;
  }
  mc-filter-chip {
    display: block;
    flex: 0 0 auto;
    max-width: 100%;
    height: 44px;
  }
`;
// src/components/scenario-select/mc-scenario-chips/McScenarioChips.ts
/**
* # Scenario chips
* The product chips of Choose a scenario: one `mc-filter-chip` per pack, as wide as its words, wrapped over as many rows
* as it takes (a wide screen) or one row that scrolls sideways (`rail`: a phone or a tablet). A chosen chip leads with a
* check, so the state never rests on color alone. Each chip is a focus stop, `scenario-chip:<id>`.
*
* @element mc-scenario-chips
* @prop chips - `ScenarioChip[]`, in order.
* @attr rail - One sideways row instead of wrapped rows.
* @fires mc-scenario-select - `{ type: "press", key: "scenario-chip:<id>" }`.
*/
var McScenarioChips = class extends i$1 {
	static styles = [ThemeStyles, McScenarioChipsStyles];
	static properties = {
		chips: { attribute: false },
		rail: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.chips = [];
		this.rail = false;
	}
	/** The chip element for a stop key, so a focus on it can scroll it into view along the rail. */
	elementOf(id) {
		return this.renderRoot.querySelector(`[data-id="${CSS.escape(id)}"]`);
	}
	render() {
		return b`<div class="chips" role="group">
      ${c(this.chips, (chip) => chip.id, (chip) => b`<mc-filter-chip
            data-id=${chip.id}
            data-stop=${`scenario-chip:${chip.id}`}
            .label=${chip.label}
            .value=${chip.id}
            hug
            ?selected=${chip.selected}
            @mc-activate=${pressOf(this, `scenario-chip:${chip.id}`)}
          ></mc-filter-chip>`)}
    </div>`;
	}
};
// src/components/scenario-select/mc-scenario-chips/mc-scenario-chips.ts
if (!customElements.get("mc-scenario-chips")) customElements.define("mc-scenario-chips", McScenarioChips);
// src/components/scenario-select/mc-scenario-inspect-hint/mc-scenario-inspect-hint.styles.ts
var McScenarioInspectHintStyles = i`
  :host {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 44px;
    white-space: nowrap;
  }
  .text {
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
`;
// src/components/scenario-select/mc-scenario-inspect-hint/McScenarioInspectHint.ts
/**
* # Scenario inspect hint
* The pad's View glyph and the word "Inspect" beside the Filters button (a controller is in use, and Y is the filters'
* fold, so View opens Inspect here). Drawn only with a glyph.
*
* @element mc-scenario-inspect-hint
* @attr text - The word, already translated.
* @prop glyph - `HintGlyph`, or null for nothing drawn.
*/
var McScenarioInspectHint = class extends i$1 {
	static styles = [ThemeStyles, McScenarioInspectHintStyles];
	static properties = {
		text: { type: String },
		glyph: { attribute: false }
	};
	constructor() {
		super();
		this.text = "";
		this.glyph = null;
	}
	render() {
		const glyph = this.glyph;
		if (!glyph) return A;
		return b`<mc-glyph
        .specs=${glyph.specs}
        .height=${glyph.height}
        .ground=${glyph.ground}
        .openness=${glyph.expanded ? 1 : 0}
        ?still=${glyph.still}
      ></mc-glyph>
      <span class="text">${this.text}</span>`;
	}
};
// src/components/scenario-select/mc-scenario-inspect-hint/mc-scenario-inspect-hint.ts
if (!customElements.get("mc-scenario-inspect-hint")) customElements.define("mc-scenario-inspect-hint", McScenarioInspectHint);
// src/components/scenario-select/mc-scenario-filters/mc-scenario-filters.styles.ts
/**
* One wrapping `mc-search-bar` row of controls (44px each). Everything in it is a flex item of the bar, so each control
* takes its `order` and basis here: the chips take a full row of their own, or the rest of the toggle's row.
*/
var McScenarioFiltersStyles = i`
  :host {
    display: block;
    min-width: 0;
  }
  mc-search-bar {
    --search-bar-gap: 8px;
    --search-bar-align: center;
  }
  .toggle {
    order: 1;
    flex: none;
  }
  mc-search-bar::part(search) {
    order: 4;
    flex: 1 0 100%;
  }
  .filters {
    order: 2;
    flex: 1 1 0;
    height: 44px;
    min-width: 0;
  }
  .chips {
    order: 3;
    flex: 1 0 100%;
    min-width: 0;
  }
  /* No Filters button: the chips ride the toggle's row as a rail. */
  .chips.inline {
    order: 2;
    flex: 1 1 0;
  }
  /* A wide screen: the field leads its row, with the hint and the Filters button at its end; the chips wrap under. */
  :host([wide]) mc-search-bar::part(search) {
    order: 1;
    flex: 1 1 0;
  }
  :host([wide]) .hint {
    order: 2;
    flex: none;
  }
  :host([wide]) .filters {
    order: 3;
    flex: 0 0 156px;
  }
  :host([wide]) .chips,
  :host([wide]) .chips.inline {
    order: 4;
    flex: 1 0 100%;
  }
`;
// src/components/scenario-select/mc-scenario-filters/McScenarioFilters.ts
/**
* # Scenario filters
* The top of Choose a scenario's list, drawn with one `mc-search-bar` (`@mc/ui`, the bar Seats and the deck pickers
* use): the search field, the magnifier toggle that shows it on a narrow screen, the Filters button (with the pad's
* Inspect hint beside it on a wide one) and the product chips. The bar owns the field (its event, debounce, clear and
* focus); this wrapper keeps the Inspect hint, the events and the arrangement. A wide screen draws the field always,
* with the chips wrapped under it; a narrow one draws the toggle and the chips as one sideways rail, the field only
* while the toggle is on.
*
* Focus stops, in order: `scenario-search-toggle`, `scenario-search`, `filters-toggle`, `scenario-chip:<id>`.
*
* @element mc-scenario-filters
* @prop model - `ScenarioFiltersModel`.
* @attr wide - A wide screen's arrangement (set by the page).
* @fires mc-scenario-select - A `press` of a control or a chip, and a `search` with the typed text.
*/
var McScenarioFilters = class extends i$1 {
	static styles = [ThemeStyles, McScenarioFiltersStyles];
	static properties = {
		model: { attribute: false },
		wide: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.wide = false;
	}
	/** The search field, for its caret (the scene's Escape and focus rules): the one the shared search bar draws. */
	get searchField() {
		return this.renderRoot.querySelector("mc-search-bar")?.field ?? null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const inlineChips = m.filtersButton === null;
		return b`<mc-search-bar
      wrap
      ?hide-search=${!m.searchShown}
      value=${m.searchValue}
      placeholder=${m.placeholder}
      clear-label=${m.clearLabel}
      search-stop="scenario-search"
      .debounce=${140}
      .maxLength=${80}
      escape-clears
      @mc-search=${(event) => {
			event.stopPropagation();
			raiseScenarioSelect(this, {
				type: "search",
				value: event.detail.value
			});
		}}
    >
      ${m.searchToggle ? b`<mc-search-toggle
              slot="start"
              class="toggle"
              data-stop="scenario-search-toggle"
              .label=${m.searchToggle.label}
              ?selected=${m.searchToggle.active}
              @mc-press=${pressOf(this, "scenario-search-toggle")}
            ></mc-search-toggle>` : A}
      ${m.inspectHint ? b`<mc-scenario-inspect-hint
              class="hint"
              .text=${m.inspectHint.text}
              .glyph=${m.inspectHint.glyph}
            ></mc-scenario-inspect-hint>` : A}
      ${m.filtersButton ? b`<mc-hint-button
              class="filters"
              data-stop="filters-toggle"
              plain
              .label=${m.filtersButton.label}
              .glyph=${m.filtersButton.glyph}
              @mc-press=${pressOf(this, "filters-toggle")}
            ></mc-hint-button>` : A}
      ${m.chipsShown ? b`<mc-scenario-chips
              class=${inlineChips ? "chips inline" : "chips"}
              ?rail=${!this.wide}
              .chips=${m.chips}
            ></mc-scenario-chips>` : A}
    </mc-search-bar>`;
	}
};
// src/components/scenario-select/mc-scenario-filters/mc-scenario-filters.ts
if (!customElements.get("mc-scenario-filters")) customElements.define("mc-scenario-filters", McScenarioFilters);
// src/components/scenario-select/mc-scenario-record/mc-scenario-record.styles.ts
var McScenarioRecordStyles = i`
  :host {
    display: block;
    color: var(--mc-text-paper);
  }
  .label {
    display: block;
    margin-bottom: 4px;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .band {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 10px 12px;
    border: 2px solid var(--mc-line-ink-on-hue);
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
  }
  :host([tone="beaten"]) .band {
    background: var(--mc-fill-heal);
    color: var(--mc-text-paper);
  }
  :host([tone="played"]) .band {
    background: var(--mc-fill-red-deep);
    color: var(--mc-text-paper);
  }
  .tally {
    font-weight: 800;
    font-size: 16px;
    line-height: 1.25;
  }
  .subline {
    font-weight: 700;
    font-size: 13px;
  }
`;
// src/components/scenario-select/mc-scenario-record/McScenarioRecord.ts
/**
* # Scenario record
* The played record as a filled band at menu-button size so it reads from the couch: win-state green once beaten, a deep
* red when played but never won, the advisory yellow before it has been played. The tone is the fill and the words say
* the same thing, so the state never rests on color alone.
*
* @element mc-scenario-record
* @attr label - "RECORD", already translated.
* @attr tally - "3 wins · 1 loss", or "Not played yet".
* @attr subline - A second line ("Best clear: round 6"); empty for none.
* @attr tone - `beaten` | `played` | `unplayed`.
*/
var McScenarioRecord = class extends i$1 {
	static styles = [ThemeStyles, McScenarioRecordStyles];
	static properties = {
		label: { type: String },
		tally: { type: String },
		subline: { type: String },
		tone: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.label = "";
		this.tally = "";
		this.subline = "";
		this.tone = "unplayed";
	}
	render() {
		return b`<span class="label">${this.label}</span>
      <div class="band">
        <span class="tally">${this.tally}</span>
        ${this.subline ? b`<span class="subline">${this.subline}</span>` : A}
      </div>`;
	}
};
// src/components/scenario-select/mc-scenario-record/mc-scenario-record.ts
if (!customElements.get("mc-scenario-record")) customElements.define("mc-scenario-record", McScenarioRecord);
// src/components/scenario-select/mc-scenario-stage/mc-scenario-stage.styles.ts
/** Paper on the ink panel: a 1px frame and 40% ink for the stage not in play, a 2px frame at full strength for the one that is. */
var McScenarioStageStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 6px 8px;
    min-height: 44px;
    border: 1px solid var(--mc-line-paper);
    color: var(--mc-text-paper);
    opacity: 0.4;
  }
  :host([current]) {
    border-width: 2px;
    opacity: 1;
  }
  .title {
    font-family: var(--mc-font-display);
    font-size: 15px;
    letter-spacing: 1px;
    line-height: 1;
    text-transform: uppercase;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .stats {
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
`;
// src/components/scenario-select/mc-scenario-stage/McScenarioStage.ts
/**
* # Scenario stage
* One outlined box of the stages panel: the stage and the villain's name over its scheme, hit points and attack. The
* stage the draft's difficulty plays is bright and heavy-framed; the other is dim and thin, and says so by its frame
* as well as its dimness ("used now" against "the other mode").
*
* @element mc-scenario-stage
* @attr name - "I · KLAW", already translated.
* @attr stats - "SCH 2 · HP 12 · ATK 3", already translated.
* @attr current - The stage this difficulty plays.
*/
var McScenarioStage = class extends i$1 {
	static styles = [ThemeStyles, McScenarioStageStyles];
	static properties = {
		name: { type: String },
		stats: { type: String },
		current: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.name = "";
		this.stats = "";
		this.current = false;
	}
	render() {
		return b`<span class="title">${this.name}</span><span class="stats">${this.stats}</span>`;
	}
};
// src/components/scenario-select/mc-scenario-stage/mc-scenario-stage.ts
if (!customElements.get("mc-scenario-stage")) customElements.define("mc-scenario-stage", McScenarioStage);
// src/components/scenario-select/mc-scenario-stat-cell/mc-scenario-stat-cell.styles.ts
var McScenarioStatCellStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    padding: 8px 12px;
  }
  .label {
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    line-height: 1.2;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .value {
    flex: 1 1 0;
    min-height: 0;
    overflow: hidden;
    font-family: var(--mc-font-display);
    font-size: 16px;
    letter-spacing: 1px;
    line-height: 1.1;
    text-transform: uppercase;
  }
`;
// src/components/scenario-select/mc-scenario-stat-cell/McScenarioStatCell.ts
/**
* # Scenario stat cell
* One cell of the stat strip: a small label over a display value. A value too long for the cell steps its type down
* (to the caption floor) before it would need more lines than the cell has, and is never cut with an ellipsis.
*
* @element mc-scenario-stat-cell
* @attr label - The label, already translated.
* @attr value - The value, already translated.
*/
var McScenarioStatCell = class extends i$1 {
	static styles = [ThemeStyles, McScenarioStatCellStyles];
	static properties = {
		label: { type: String },
		value: { type: String }
	};
	constructor() {
		super();
		this.label = "";
		this.value = "";
	}
	updated() {
		const value = this.renderRoot.querySelector(".value");
		if (value) fitBlock(value, 8);
	}
	render() {
		return b`<span class="label">${this.label}</span><span class="value">${this.value}</span>`;
	}
};
// src/components/scenario-select/mc-scenario-stat-cell/mc-scenario-stat-cell.ts
if (!customElements.get("mc-scenario-stat-cell")) customElements.define("mc-scenario-stat-cell", McScenarioStatCell);
// src/components/scenario-select/mc-scenario-stats/mc-scenario-stats.styles.ts
/** A parchment band with a 3px ink border and a 2px ink rule between cells: four across, or two by two. */
var McScenarioStatsStyles = i`
  :host {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    background: var(--mc-fill-parchment);
    border: 3px solid var(--mc-line-ink);
  }
  :host([wide]) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  mc-scenario-stat-cell {
    min-height: 50px;
    border-top: 2px solid var(--mc-line-ink);
    border-left: 2px solid var(--mc-line-ink);
  }
  /* The band's edge is its own border: rules only between cells. */
  mc-scenario-stat-cell:nth-child(-n + 2) {
    border-top: 0;
  }
  mc-scenario-stat-cell:nth-child(odd) {
    border-left: 0;
  }
  :host([wide]) mc-scenario-stat-cell:nth-child(-n + 4) {
    border-top: 0;
  }
  :host([wide]) mc-scenario-stat-cell:nth-child(odd) {
    border-left: 2px solid var(--mc-line-ink);
  }
  :host([wide]) mc-scenario-stat-cell:nth-child(4n + 1) {
    border-left: 0;
  }
`;
// src/components/scenario-select/mc-scenario-stats/McScenarioStats.ts
/**
* # Scenario stats
* The bordered parchment band of the picked scenario's numbers: main scheme, starting threat, villain HP and encounter
* sets, four across (`wide`) or two by two. Reads the same detail the stages panel does, so the two can't disagree.
*
* @element mc-scenario-stats
* @prop cells - `ScenarioStatCell[]`; nothing is drawn when empty.
* @attr wide - Four cells across instead of two by two.
*/
var McScenarioStats = class extends i$1 {
	static styles = [ThemeStyles, McScenarioStatsStyles];
	static properties = {
		cells: { attribute: false },
		wide: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.cells = [];
		this.wide = false;
	}
	render() {
		if (this.cells.length === 0) return A;
		return b`${c(this.cells, (cell) => cell.label, (cell) => b`<mc-scenario-stat-cell .label=${cell.label} .value=${cell.value}></mc-scenario-stat-cell>`)}`;
	}
};
// src/components/scenario-select/mc-scenario-stats/mc-scenario-stats.ts
if (!customElements.get("mc-scenario-stats")) customElements.define("mc-scenario-stats", McScenarioStats);
// src/components/scenario-select/mc-scenario-picked/mc-scenario-picked.styles.ts
var McScenarioPickedStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  /* The wide side column: content scrolls natively inside the ink panel. */
  .body,
  .sheet {
    display: flex;
    flex-direction: column;
    gap: 8px;
    flex: 1 1 0;
    min-height: 0;
    padding: 16px;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  /* The narrow sheet is as tall as its content (it scrolls only when the screen is shorter), so no ink is left empty. */
  .sheet {
    flex: 0 1 auto;
    padding: 12px 16px 16px;
    border-top: 1px solid color-mix(in srgb, var(--mc-line-paper) 40%, transparent);
  }
  .heading {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 18px;
    letter-spacing: 1px;
    line-height: 0.9;
    text-transform: uppercase;
  }
  h2.heading {
    margin-bottom: 4px;
  }
  .note {
    margin: 0;
    font-size: var(--mc-small-9);
    line-height: 1.3;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .stages {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  hr {
    width: 100%;
    height: 1px;
    margin: 8px 0 4px;
    border: 0;
    background: var(--mc-fill-paper);
    opacity: 0.4;
  }
  /* The narrow bar: a touch target the whole width, the heading and what is inside it, and the disclosure arrow. */
  .bar {
    all: unset;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 12px;
    flex: none;
    height: 44px;
    padding: 0 16px;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    user-select: none;
  }
  .bar:focus-visible:not([data-route-ring]) {
    outline: 3px solid var(--mc-line-red);
    outline-offset: -3px;
  }
  .bar.empty {
    cursor: default;
  }
  .summary,
  .hint {
    flex: 1 1 0;
    min-width: 0;
    margin-left: auto;
    overflow: hidden;
    text-align: right;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .heading + .arrow {
    margin-left: auto;
  }
  .arrow {
    font-family: var(--mc-font-display);
    font-size: 18px;
  }
`;
// src/components/scenario-select/mc-scenario-picked/McScenarioPicked.ts
/**
* # Scenario picked
* The ink "scenario stages" panel for the picked scenario: a box per stage (the one this difficulty plays is bright), the
* played record and the encounter and modular sets. A wide screen shows it open as a side column. A narrow one makes it a
* disclosure: shut it is one bar (the `stages-toggle` stop), open it is a sheet over the list with the stat strip inside,
* rising from that same bar so opening and closing never moves what was tapped.
*
* @element mc-scenario-picked
* @prop model - `ScenarioPickedModel`.
* @attr wide - The side column's arrangement (set by the page).
* @fires mc-scenario-select - `{ type: "press", key: "stages-toggle" }`.
*/
var McScenarioPicked = class extends i$1 {
	static styles = [ThemeStyles, McScenarioPickedStyles];
	static properties = {
		model: { attribute: false },
		wide: {
			type: Boolean,
			reflect: true
		}
	};
	#bar = null;
	#stopTap = null;
	constructor() {
		super();
		this.model = null;
		this.wide = false;
	}
	disconnectedCallback() {
		super.disconnectedCallback();
		this.#stopTap?.();
		this.#stopTap = null;
		this.#bar = null;
	}
	updated() {
		const bar = this.renderRoot.querySelector("button.bar");
		if (bar === this.#bar) return;
		this.#stopTap?.();
		this.#bar = bar;
		this.#stopTap = bar ? onTap(bar, () => this.#press()) : null;
	}
	#press() {
		pressOf(this, "stages-toggle")(new Event("mc-press"));
	}
	#details(m) {
		return b`
      ${m.note ? b`<p class="note">${m.note}</p>` : A}
      <div class="stages">
        ${c(m.stages, (stage) => stage.name, (stage) => b`<mc-scenario-stage
              .name=${stage.name}
              .stats=${stage.stats}
              ?current=${stage.current}
            ></mc-scenario-stage>`)}
      </div>
      ${m.record ? b`<hr />
              <mc-scenario-record
                .label=${m.record.label}
                .tally=${m.record.tally}
                .subline=${m.record.subline}
                .tone=${m.record.tone}
              ></mc-scenario-record>` : A}
      ${c(m.sets, (set) => set.heading, (set) => b`<mc-fact size="compact" .label=${set.heading} .text=${set.value}></mc-fact>`)}
    `;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		if (!m.picked) return this.wide ? b`<div class="body">
            <h2 class="heading">${m.heading}</h2>
            <p class="note">${m.emptyText}</p>
          </div>` : b`<div class="bar empty">
            <span class="heading">${m.heading}</span><span class="hint">${m.emptyHint}</span>
          </div>`;
		if (!m.collapsible) return b`<div class="body">
        <h2 class="heading">${m.heading}</h2>
        ${this.#details(m)}
      </div>`;
		return b`
      <button
        type="button"
        class="bar"
        data-stop="stages-toggle"
        aria-expanded=${m.open ? "true" : "false"}
        @click=${(event) => {
			if (event.detail === 0) this.#press();
		}}
      >
        <span class="heading">${m.heading}</span>
        ${m.open ? A : b`<span class="summary">${m.summary}</span>`}
        <span class="arrow" aria-hidden="true">${m.open ? "▾" : "▴"}</span>
      </button>
      ${m.open ? b`<div class="sheet scroller">
              <mc-scenario-stats .cells=${m.stats}></mc-scenario-stats>
              ${this.#details(m)}
            </div>` : A}
    `;
	}
};
// src/components/scenario-select/mc-scenario-picked/mc-scenario-picked.ts
if (!customElements.get("mc-scenario-picked")) customElements.define("mc-scenario-picked", McScenarioPicked);
// src/components/scenario-select/mc-scenario-random-row/mc-scenario-random-row.styles.ts
var McScenarioRandomRowStyles = i`
  :host {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 36px;
    padding-bottom: 8px;
    min-width: 0;
  }
  .back {
    flex: none;
    width: 130px;
    height: 28px;
  }
  .title {
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-family: var(--mc-font-display);
    font-size: 18px;
    letter-spacing: 1px;
    text-transform: uppercase;
    margin-left: 2px;
  }
  /* Wide enough for the longest word in the app languages (a Spanish Random scenario). */
  .random {
    flex: 0 1 210px;
    min-width: 150px;
    height: 28px;
  }
  /* Drilled into a box, the buttons sit at the right: the title takes the room between. */
  .title + .random {
    margin-left: auto;
  }
`;
// src/components/scenario-select/mc-scenario-random-row/McScenarioRandomRow.ts
/**
* # Scenario random row
* The strip above the shelves: "Random box" and "Random scenario" on the full list; drilled into a box, "◂ All packs",
* the box's name and "Random villain". Each button is a focus stop (`drill-back`, `random-box`, `random-scenario`,
* `random-villain`) and a press.
*
* @element mc-scenario-random-row
* @prop model - `ScenarioRandomRowModel`.
* @fires mc-scenario-select - `{ type: "press", key }`.
*/
var McScenarioRandomRow = class extends i$1 {
	static styles = [ThemeStyles, McScenarioRandomRowStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`
      ${m.drillBack ? b`<mc-button
                class="back"
                data-stop="drill-back"
                kind="quiet"
                plain
                .label=${m.drillBack}
                @mc-press=${pressOf(this, "drill-back")}
              ></mc-button>
              <span class="title">${m.title}</span>` : A}
      ${c(m.buttons, (button) => button.id, (button) => b`<mc-button
            class="random"
            data-stop=${button.id}
            kind="secondary"
            .label=${button.label}
            @mc-press=${pressOf(this, button.id)}
          ></mc-button>`)}
    `;
	}
};
// src/components/scenario-select/mc-scenario-random-row/mc-scenario-random-row.ts
if (!customElements.get("mc-scenario-random-row")) customElements.define("mc-scenario-random-row", McScenarioRandomRow);
// src/components/scenario-select/mc-scenario-shelves/mc-scenario-shelves.styles.ts
var McScenarioShelvesStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
  }
  mc-scenario-random-row {
    flex: none;
  }
  mc-shelf-roster {
    flex: 1 1 0;
    min-height: 0;
    height: auto;
  }
`;
// src/components/scenario-select/mc-scenario-shelves/McScenarioShelves.ts
/**
* # Scenario shelves
* The scenario list: the Random row over an `mc-shelf-roster` (one shelf per pack, each a row that scrolls sideways, the
* whole stack scrolling down; or a box opened as a grid). The roster's taps and holds are re-raised as the screen's own
* `mc-scenario-select`, so the scene hears one event. The tiles are focus stops `scenario:<id>`, the fold headers
* `scenario-shelf:<id>`, the empty state's button `scenario-clear`, all marked by the roster.
*
* @element mc-scenario-shelves
* @prop model - `ScenarioShelvesModel`.
* @fires mc-scenario-select - `tile` (a tile, a fold header, See all, Clear) and `inspect` (a hold or right-click).
*/
var McScenarioShelves = class extends i$1 {
	static styles = [ThemeStyles, McScenarioShelvesStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	/** The roster, for its scroller, its rows and the scroll position a visit to Take your seats and back puts back. */
	get roster() {
		return this.renderRoot.querySelector("mc-shelf-roster");
	}
	#forward(type) {
		return (event) => {
			event.stopPropagation();
			raiseScenarioSelect(this, {
				type,
				key: event.detail.key
			});
		};
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`
      <mc-scenario-random-row .model=${m.randomRow}></mc-scenario-random-row>
      <mc-shelf-roster
        .model=${m.roster}
        @mc-activate=${this.#forward("tile")}
        @mc-inspect=${this.#forward("inspect")}
      ></mc-shelf-roster>
    `;
	}
};
// src/components/scenario-select/mc-scenario-shelves/mc-scenario-shelves.ts
if (!customElements.get("mc-scenario-shelves")) customElements.define("mc-scenario-shelves", McScenarioShelves);
// src/views/scenario-select/responsive.styles.ts
/**
* The two arrangements of the scenario screens. The scene says which (`wide`, `phone` on the page: the game's own width
* after couch scaling, which a media query on the browser window would not see), and every section follows by attribute.
*/
var ScenarioSelectResponsive = i`
  :host {
    --gutter: 16px;
  }
  :host([wide]) {
    --gutter: 24px;
  }
`;
// src/views/scenario-select/mc-scenario-select-page/mc-scenario-select-page.styles.ts
/**
* The page: the ink bar over a paper body with a faint halftone. Wide, the body is two columns (the list column, then a
* 300px ink panel the full height); narrow, one stacked column whose stages panel is a bar that opens over the list.
*/
var McScenarioSelectPageStyles = i`
  :host {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
    width: 100%;
    height: 100%;
    background-color: var(--mc-fill-paper);
    background-image: radial-gradient(
      circle,
      color-mix(in srgb, var(--mc-fill-ink) 10%, transparent) 1px,
      transparent 1.6px
    );
    background-size: 6px 6px;
  }
  .body {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--gutter);
    min-height: 0;
    padding: var(--gutter);
  }
  .browse {
    display: flex;
    flex-direction: column;
    gap: 8px;
    flex: 1 1 0;
    min-height: 0;
    min-width: 0;
  }
  mc-scenario-shelves {
    flex: 1 1 0;
    min-height: 0;
  }
  /* Narrow, the stages sheet is open: it covers the list, which keeps its box (and its scroll) under it. */
  .browse[data-covered] {
    position: absolute;
    inset: var(--gutter);
    visibility: hidden;
    pointer-events: none;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: var(--gutter);
    flex: none;
    min-height: 0;
  }
  /* Narrow, the stages sheet open: the ink column is as tall as its content and scrolls when the screen is shorter. */
  .side[data-open] {
    flex: 1 1 0;
    justify-content: space-between;
  }
  mc-scenario-picked {
    flex: none;
  }
  .side[data-open] mc-scenario-picked {
    flex: 0 1 auto;
  }
  mc-scenario-actions {
    flex: none;
  }
  /* Wide: the list column and the ink side panel. */
  :host([wide]) .body {
    flex-direction: row;
  }
  :host([wide]) .browse {
    gap: 8px;
  }
  :host([wide]) mc-scenario-stats {
    flex: none;
    margin-top: calc(var(--gutter) - 8px);
  }
  :host([wide]) .side {
    flex: 0 0 300px;
    gap: 0;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  :host([wide]) mc-scenario-picked {
    flex: 1 1 0;
  }
  :host([wide]) mc-scenario-actions {
    padding: 16px;
  }
`;
// src/views/scenario-select/mc-scenario-select-page/mc-scenario-select-page.ts
/**
* # Choose a scenario (page)
* The whole screen as one element that only composes sections: the ink top bar, the filters (search, Filters button,
* product chips), the shelves (Random row over the pack shelves), the stat strip, the picked scenario's stages panel and
* the actions (Customize, Choose heroes). The scene mounts it in a `DomRegion`, sets `model`, and listens for
* `mc-scenario-select` (and the roster's `mc-image-error`); every control is a `data-stop` the focus route walks.
*
* @element mc-scenario-select-page
* @prop model - `ScenarioSelectPageModel`.
* @attr wide - Set from the model: two columns.
* @attr phone - Set from the model: the phone's bar and gutters.
* @fires mc-scenario-select - `ScenarioSelectDetail`, from any section.
*/
var McScenarioSelectPage = class extends i$1 {
	static styles = [
		ThemeStyles,
		ScenarioSelectResponsive,
		McScenarioSelectPageStyles
	];
	static properties = {
		model: { attribute: false },
		wide: {
			type: Boolean,
			reflect: true
		},
		phone: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.wide = false;
		this.phone = false;
	}
	willUpdate() {
		this.wide = this.model?.wide ?? false;
		this.phone = this.model?.phone ?? false;
	}
	/** The search field, for its caret (the scene's Escape and focus rules). */
	get searchField() {
		return this.renderRoot.querySelector("mc-scenario-filters")?.searchField ?? null;
	}
	/** The shelves' roster: its scroller, the pad's paging and the scroll position put back on a later visit. */
	get roster() {
		return this.renderRoot.querySelector("mc-scenario-shelves")?.roster ?? null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const covered = !m.wide && m.picked.collapsible && m.picked.picked && m.picked.open;
		return b`
      <mc-top-bar
        .heading=${m.topBar.title}
        .right=${m.topBar.right}
        .backLabel=${m.topBar.backLabel}
        .backGlyph=${m.topBar.backGlyph}
        ?compact=${m.phone}
        @mc-press=${pressOf(this, "back")}
      ></mc-top-bar>
      <div class="body">
        <div class="browse" ?data-covered=${covered}>
          <mc-scenario-filters ?wide=${m.wide} .model=${m.filters}></mc-scenario-filters>
          <mc-scenario-shelves .model=${m.shelves}></mc-scenario-shelves>
          ${m.wide && m.stats.length > 0 ? b`<mc-scenario-stats wide .cells=${m.stats}></mc-scenario-stats>` : A}
        </div>
        <div class="side" ?data-open=${covered}>
          <mc-scenario-picked ?wide=${m.wide} .model=${m.picked}></mc-scenario-picked>
          <mc-scenario-actions .ground=${m.wide ? "ink" : "paper"} .model=${m.actions}></mc-scenario-actions>
        </div>
      </div>
    `;
	}
};
if (!customElements.get("mc-scenario-select-page")) customElements.define("mc-scenario-select-page", McScenarioSelectPage);
// src/view/scenario-selection.ts
function selectionAmongVisible(selectedId, visibleIds) {
	if (selectedId === null) return {
		selectedId: null,
		canContinue: false
	};
	if (visibleIds.length === 0) return {
		selectedId,
		canContinue: false
	};
	if (visibleIds.includes(selectedId)) return {
		selectedId,
		canContinue: true
	};
	return {
		selectedId: visibleIds[0],
		canContinue: true
	};
}
// src/view/scenario-search.ts
function scenarioSearchDocumentOf(scenario, cardsById, encounterSets, packName) {
	const hidden = hasRandomChosenVillain(scenario);
	const villain = hidden ? void 0 : cardsById.get(scenario.villainCardId);
	const stages = villain?.type === "villain" ? villain.sides.flatMap((side) => side.stages) : [];
	let detail = null;
	try {
		detail = scenarioDetailOf(scenario, cardsById, encounterSets);
	} catch {}
	const text = (value) => value && value.trim() !== "" ? [value] : [];
	return {
		id: scenario.id,
		primary: [
			scenario.name,
			...detail ? [
				detail.displayName,
				detail.tileTitle,
				...hidden ? [] : [detail.villainName],
				...detail.otherVillainNames
			] : [],
			...text(villain?.name)
		],
		secondary: [
			packName(scenario.packCode),
			...detail ? [
				...detail.fixedEncounterSetNames,
				...detail.recommendedModularSetNames,
				...text(detail.modularSummary ?? "")
			] : [],
			...stages.flatMap((stage) => [...stage.traits.map((t) => t), ...stage.keywords.map((k) => k.name)]),
			"standard",
			"expert"
		],
		notes: [...text(detail?.mainSchemeName), ...stages.flatMap((stage) => text(stage.text.current))]
	};
}
// src/scenes/scenario-select/search.ts
/** Choose a scenario's text search: it runs in a worker (`view/deck-search-client.ts`) and `ranking` is its last answer. */
var ScenarioSearch = class {
	#client = new DeckSearchClient();
	/** Each scenario's score for the text, or null when no search is active. */
	ranking = null;
	/** Hands the worker the pool's scenarios (again when packs load or change in the Mod Store). */
	setDocuments() {
		this.#client.setDocuments(currentScenarios().map((s) => scenarioSearchDocumentOf(s, currentCardsById(), currentEncounterSets(), packNameOf)), currentPoolKey() + ":scenarios");
	}
	/** Drops the search: every scenario shows again. */
	clear() {
		this.#client.cancel();
		this.ranking = null;
	}
	/** Asks the worker to rank the scenarios for `text`; `redraw` runs when the newest answer arrives. Empty text clears at once. */
	run(text, redraw, active) {
		if (text.trim() === "") {
			this.clear();
			redraw();
			return;
		}
		this.#client.search(text, (ranked) => {
			if (!active()) return;
			this.ranking = new Map(ranked.map((r) => [r.id, r.score]));
			redraw();
		});
	}
	destroy() {
		this.#client.destroy();
	}
};
// src/scenes/scenario-select/hints.ts
var SPEC = {
	back: {
		ids: "cancel",
		padOnly: false,
		control: 44,
		ground: "ink"
	},
	filters: {
		ids: "inspect",
		padOnly: true,
		control: 44,
		ground: "paper"
	},
	next: {
		ids: "pause",
		padOnly: true,
		control: 52,
		ground: "ink"
	},
	peek: {
		ids: "peek",
		padOnly: true,
		control: 44,
		ground: "paper"
	}
};
var ScenarioHints = class {
	#snapshot = null;
	#signature = "";
	#binding;
	/** `onChange` redraws the screen when what a glyph shows changed (a new device, a setting), not on every mouse move. */
	constructor(scene, onChange) {
		this.#binding = bindInputHints(scene, (snapshot) => {
			this.#snapshot = snapshot;
			const now = this.#signatureNow();
			if (now === this.#signature) return;
			this.#signature = now;
			onChange();
		});
	}
	dispose() {
		this.#binding.dispose();
	}
	/** Re-reads now (the focused part changed, a setting did). */
	refresh() {
		this.#binding.refresh();
	}
	#signatureNow() {
		const snapshot = this.#snapshot;
		if (!snapshot) return "";
		const { glyphSize, reducedMotion } = snapshot.settings;
		const parts = Object.keys(SPEC).map((key) => {
			const specs = this.#specsOf(key);
			return specs ? specsSignature(specs) : "";
		});
		return [
			glyphsExpanded(snapshot.state),
			glyphSize,
			reducedMotion,
			...parts
		].join("|");
	}
	#specsOf(key) {
		const snapshot = this.#snapshot;
		if (!snapshot) return null;
		const set = glyphSetOf(snapshot.state, snapshot.settings.inputGlyphs, snapshot.settings.glyphSource);
		const spec = SPEC[key];
		if (set === null || spec.padOnly && set !== "pad") return null;
		const specs = glyphsForShortcut(spec.ids, snapshot.state, snapshot.settings, null);
		return specs && specs.length > 0 ? specs : null;
	}
	/** The glyph for a control now, or null when there is none to show (touch only, or a pad-only hint on a keyboard). */
	glyph(key) {
		const snapshot = this.#snapshot;
		const specs = this.#specsOf(key);
		if (!snapshot || !specs) return null;
		return {
			specs: specs.map(uiSpecOf),
			height: scaledGlyphHeight(glyphHeightFor(SPEC[key].control), snapshot.settings.glyphSize),
			ground: SPEC[key].ground,
			expanded: glyphsExpanded(snapshot.state),
			still: snapshot.settings.reducedMotion
		};
	}
};
// src/scenes/scenario-select/picked-model.ts
/**
* What the stages panel and the stat strip of Choose a scenario say about the picked scenario, as the plain models the
* `mc-scenario-picked` and `mc-scenario-stats` elements take. Read off the scenario detail, so the strip, the panel and the
* tile cannot disagree.
*/
var ROMAN = [
	"",
	"I",
	"II",
	"III",
	"IV",
	"V",
	"VI"
];
var roman = (n) => ROMAN[n] ?? String(n);
/** The four cells of the stat strip: label over value. */
function statCellsOf(detail) {
	const lang = artLanguageNow();
	const firstStage = detail.stages[0];
	const accel = detail.startingAcceleration.base > 0 || detail.startingAcceleration.perPlayer > 0 ? t("scenario.accel", { accel: formatScaling(detail.startingAcceleration, lang) }) : "";
	return [
		{
			label: t("scenario.mainScheme"),
			value: detail.mainSchemeName
		},
		{
			label: t("scenario.startingThreat"),
			value: `${t("scenario.threatStart", { threat: formatScaling(detail.startingThreat, lang) })}${accel}`
		},
		{
			label: t("scenario.foeHp", { foe: detail.foeWord }),
			value: detail.villainIsRandom ? t("scenario.varies") : detail.stages.map((stage) => formatScaling(stage.hp, lang).split(" ")[0]).join(" · ") || (firstStage ? formatScaling(firstStage.hp, lang) : "—")
		},
		{
			label: t("scenario.encounterSetsCell"),
			value: encounterSetsCellText(detail)
		}
	];
}
/** The stage range the difficulty plays, so a stage box can read "used now" against "the other mode". */
function stageRangeOf(detail, difficulty) {
	return difficulty === "standard" ? detail.villainStagesStandard : detail.villainStagesExpert;
}
/** The record line, for the dev e2e hook (the played tally and its sentence). */
function recordTextOf(record) {
	if (!(record !== null && record.combined.gamesPlayed > 0)) return t("scenario.notPlayedDot");
	const tally = `${tPlural("scenario.wins", record.combined.wins)} · ${tPlural("scenario.losses", record.combined.losses)}`;
	return t("scenario.recordLine", {
		tally,
		subline: recordSubline(record) ? ` ${recordSubline(record)}.` : ""
	});
}
function recordSubline(record) {
	if (record === null || record.combined.gamesPlayed === 0) return null;
	if (record.combined.bestClearRounds !== null) return t("scenario.bestClear", { round: record.combined.bestClearRounds });
	return record.combined.wins > 0 ? null : t("scenario.notBeaten");
}
function pickedModelOf(input) {
	const { detail, difficulty, record, stagesOpen, collapsible } = input;
	const base = {
		heading: t("scenario.stages"),
		emptyText: t("scenario.pickVillainStages"),
		emptyHint: t("scenario.pickVillain"),
		collapsible
	};
	if (detail === null) return {
		...base,
		picked: false,
		open: false,
		summary: "",
		note: "",
		stages: [],
		record: null,
		sets: [],
		stats: []
	};
	const lang = artLanguageNow();
	const [rangeStart, rangeEnd] = stageRangeOf(detail, difficulty);
	const stages = (detail.villainIsRandom ? detail.stages.slice(0, 1) : detail.stages).map((stage) => {
		const who = detail.villainChoices.length > 0 ? t("scenario.yourVillain") : detail.villainName;
		return {
			name: `${stage.stageLabel ?? roman(stage.stageNumber)} · ${who.toUpperCase()}`,
			stats: detail.villainIsRandom ? t("scenario.drawnAtRandom") : t("scenario.stageStats", {
				sch: stage.sch,
				hp: formatScaling(stage.hp, lang),
				atk: stage.atk
			}),
			current: stage.stageNumber >= rangeStart && stage.stageNumber <= rangeEnd
		};
	});
	const played = record !== null && record.combined.gamesPlayed > 0;
	const beaten = played && record.combined.wins > 0;
	const tally = played ? `${tPlural("scenario.wins", record.combined.wins)} · ${tPlural("scenario.losses", record.combined.losses)}` : t("scenario.notPlayed");
	return {
		...base,
		picked: true,
		open: stagesOpen,
		summary: t("scenario.stageSummary", {
			name: detail.displayName.toUpperCase(),
			from: roman(rangeStart),
			to: rangeEnd > rangeStart ? `–${roman(rangeEnd)}` : ""
		}),
		note: detail.otherVillainNames.length > 0 ? t("scenario.more", {
			count: detail.otherVillainNames.length,
			names: detail.otherVillainNames.join(", ")
		}) : "",
		stages,
		record: {
			label: t("scenario.record"),
			tally,
			subline: recordSubline(record) ?? "",
			tone: beaten ? "beaten" : played ? "played" : "unplayed"
		},
		sets: [{
			heading: t("scenario.encounterSets"),
			value: detail.fixedEncounterSetNames.join(", ") || t("scenario.none")
		}, detail.modularSummary ? {
			heading: t("scenario.modularSets"),
			value: detail.modularSummary
		} : {
			heading: t("scenario.recommendedModular"),
			value: detail.recommendedModularSetNames.join(", ") || t("scenario.none")
		}],
		stats: statCellsOf(detail)
	};
}
// src/scenes/scenario-select/page-model.ts
function pageModelOf(input) {
	const { wide, phone, hints, padMode, selection, lock } = input;
	const back = t("scenario.back");
	const right = t("scenario.step");
	const searchToggle = wide ? null : {
		label: t("scenario.search"),
		active: input.searchOpen || input.filter.text.length > 0
	};
	const filtersButton = input.behindButton ? {
		label: filtersLabel(input.filter.product ? 1 : 0, !input.folded, artLanguageNow()),
		glyph: hints.glyph("filters")
	} : null;
	const peek = padMode && wide && filtersButton !== null ? hints.glyph("peek") : null;
	const picked = pickedModelOf({
		detail: input.detail,
		difficulty: input.difficulty,
		record: input.record,
		stagesOpen: input.stagesOpen && input.scenario !== void 0,
		collapsible: !wide
	});
	return {
		wide,
		phone,
		topBar: {
			backLabel: back,
			title: t("scenario.title"),
			right,
			backGlyph: hints.glyph("back")
		},
		filters: {
			searchValue: input.liveSearchText ?? input.filter.text,
			placeholder: t("scenario.search"),
			clearLabel: t("deckPicker.searchClear"),
			searchShown: wide || input.searchOpen,
			searchToggle,
			filtersButton,
			inspectHint: peek ? {
				text: t("seats.hintInspect"),
				glyph: peek
			} : null,
			chipsShown: !input.folded,
			chips: input.chips
		},
		shelves: input.shelves,
		stats: input.detail ? statCellsOf(input.detail) : [],
		picked,
		actions: {
			customize: input.customize,
			next: lock ? t("scenario.unlockCost", { cost: input.unlockCost }) : t("scenario.chooseHeroes"),
			nextDisabled: selection.canContinue ? null : selection.selectedId === null ? t("scenario.pickVillainFirst") : t("scenario.noneShowing"),
			nextGlyph: selection.canContinue ? hints.glyph("next") : null,
			caption: lock ?? t("scenario.stepFooter"),
			captionIsLock: lock !== null
		}
	};
}
// src/scenes/scenario-select/roster.ts
/**
* Where each scenario is shelved: installed packs' scenarios on a "custom packs" shelf first or last, or beside the wave
* the pack names (issue #734). The product chips are these shelves too (issue #966).
*/
function placementOf() {
	const placed = placeScenarioShelves(POOL_PACKS.map((p) => ({
		code: p.code,
		cycleId: p.cycleId
	})), customContentPrefsNow().placement);
	const packWaves = new Map(loadedPacks().flatMap((pack) => (pack.scenarios ?? []).map((one) => [one.id, pack.wave])));
	return {
		order: placed.order,
		shelfOf: (scenario) => isPackScenario(scenario.id) ? placed.shelfOf(packWaves.get(scenario.id)) : scenario.packCode
	};
}
function rosterShelvesOf(input) {
	const { ranking, product, pickedId, folded } = input;
	const placed = placementOf();
	const candidates = withSelectionPinned(currentScenarios(), () => true, (s) => pickedId === s.id).map((s) => {
		const shelf = placed.shelfOf(s);
		return {
			item: s,
			packCode: shelf,
			searchHaystacks: [],
			passesChips: (!product || shelf === product) && (ranking === null || ranking.has(s.id))
		};
	});
	const shelves = shelvesOf(candidates, placed.order, (code) => code === "custom-packs" ? t("scenario.customPacks") : packNameOf(code), "");
	const ordered = shelvesWithBuilderTile(ranking ? rankShelvesByScore(shelves, (s) => ranking.get(s.id) ?? 0) : shelves);
	return foldShelves(ordered, folded, ranking !== null || !!product);
}
/** The product chips: one per pack (and the custom packs), a chosen one leading with a check. */
function chipsOf(product) {
	const placed = placementOf();
	return scenarioProductsOf(currentScenarios(), placed.shelfOf, placed.order).map((code) => ({
		id: `product:${code}`,
		label: code === "custom-packs" ? t("scenario.customPacks") : packNameOf(code),
		selected: product === code
	}));
}
// src/scenes/scenario-select/render-tree.ts
/**
* Renders every Lit element under `root` (shadow roots included) now, parents first, so a page and the sections it composes
* are drawn in the same frame and the focus stops can be read off them at once instead of a microtask later.
*/
function renderTree(root) {
	if (!root) return;
	for (const element of root.querySelectorAll("*")) {
		renderNow(element);
		if (element.shadowRoot) renderTree(element.shadowRoot);
	}
}
// src/scenes/scenario-select/shelves-model.ts
/** The focus keys the roster marks (`ShelfRosterModel.stops`): `scenario:<id>`, `scenario-shelf:<id>` and `scenario-clear`. */
var STOPS = {
	entry: "scenario:",
	fold: "scenario-shelf:",
	clear: "scenario-clear"
};
function shelvesModelOf(input) {
	const { shelves, drilledPack, tiles, selectedId } = input;
	const drilled = drilledPack !== null;
	const open = drilled ? shelves.find((s) => s.id === drilledPack) : void 0;
	const shelfModels = drilled ? [{
		id: drilledPack,
		title: "",
		count: "",
		cover: null,
		open: void 0,
		seeAll: "",
		items: (open?.items ?? []).map((entry) => tiles.itemOf(entry, selectedId))
	}] : shelves.map((shelf) => {
		const cover = shelf.id === "your-decks" ? null : tiles.coverFor(shelf.id);
		const folded = shelf.collapsed === true;
		return {
			id: shelf.id,
			title: shelf.title,
			count: tPlural("scenario.countCaption", shelf.items.filter((e) => !isBuilderTile(e)).length),
			cover: cover ? {
				src: cover.tileUrl ?? cover.url,
				cover: {
					x: .5,
					y: .5
				}
			} : null,
			open: !folded,
			seeAll: t("scenario.seeAll"),
			items: folded ? [] : shelf.items.map((entry) => tiles.itemOf(entry, selectedId))
		};
	});
	return {
		randomRow: drilled ? {
			drillBack: t("scenario.allPacks"),
			title: open?.title ?? "",
			buttons: [{
				id: "random-villain",
				label: t("scenario.randomVillain")
			}]
		} : {
			drillBack: null,
			title: "",
			buttons: [{
				id: "random-box",
				label: t("scenario.randomBox")
			}, {
				id: "random-scenario",
				label: t("scenario.randomScenario")
			}]
		},
		roster: {
			mode: drilled ? "grid" : "shelves",
			shelves: shelfModels,
			cardWidth: 0,
			cardHeight: 0,
			gap: 12,
			contentWidth: 0,
			previousLabel: t("scenario.rowPrevious"),
			nextLabel: t("scenario.rowNext"),
			emptyText: shelves.length === 0 ? t("scenario.noMatches") : null,
			clearLabel: shelves.length === 0 ? t("scenario.clear") : "",
			stops: STOPS
		}
	};
}
/** Each tile's shelf and place in it, by focus key (`scenario:<id>`), for LT / RT paging. */
function rowOfKeyOf(shelves, drilledPack) {
	const out = /* @__PURE__ */ new Map();
	for (const shelf of shelves) {
		if (drilledPack !== null && shelf.id !== drilledPack) continue;
		if (drilledPack === null && shelf.collapsed) continue;
		shelf.items.forEach((entry, itemIndex) => out.set(`scenario:${entry.id}`, {
			shelfId: shelf.id,
			itemIndex
		}));
	}
	return out;
}
// src/scenes/scenario-select/tiles.ts
/** One tile's face for the hover popover and Inspect: the villain's stage I, or the main scheme when the villain is drawn at random. */
function faceOfScenario(s) {
	if (hasRandomChosenVillain(s)) return {
		kind: "mainSchemeStage",
		stageIndex: 0,
		side: "A"
	};
	return currentCardsById().get(s.villainCardId)?.type === "villain" ? {
		kind: "villainStage",
		sideIndex: 0,
		stageIndex: 0
	} : { kind: "hero" };
}
var ScenarioTiles = class {
	leases = new PackLeases();
	#art = /* @__PURE__ */ new Map();
	#covers = /* @__PURE__ */ new Map();
	/** Dev e2e hook only: every tile drawn so far. */
	debug = /* @__PURE__ */ new Map();
	villainArtFor(scenario) {
		const id = scenario.id;
		if (!this.#art.has(id)) this.#art.set(id, villainArtFor(ART_CATALOG, id));
		return this.#art.get(id) ?? null;
	}
	coverFor(packCode) {
		if (!this.#covers.has(packCode)) this.#covers.set(packCode, packCoverFor(ART_CATALOG, packCode));
		return this.#covers.get(packCode) ?? null;
	}
	/** A tile's picture: a pack's own, else the villain's scene art (its roster-size copy), else its stage-I card scan. */
	#pictureOf(s, custom) {
		const crop = {
			x: .5,
			y: 0
		};
		if (custom) {
			const held = this.leases.image(packPictureFor("villain", s.villainCardId));
			return {
				src: held.src,
				cover: crop,
				...held.retry !== void 0 ? { retry: held.retry } : {}
			};
		}
		const art = this.villainArtFor(s);
		if (art) {
			const focus = art.focus;
			return {
				src: art.tileUrl ?? art.url,
				cover: focus?.y !== void 0 ? {
					x: focus.x ?? .5,
					y: focus.y,
					centered: true
				} : crop
			};
		}
		const villainCard = hasRandomChosenVillain(s) ? void 0 : currentCardsById().get(s.villainCardId);
		if (!villainCard) return {
			src: null,
			cover: crop
		};
		const held = this.leases.image(artFor(villainCard, {
			kind: "villainStage",
			sideIndex: 0,
			stageIndex: 0
		}));
		return {
			src: held.src,
			cover: crop,
			...held.retry !== void 0 ? { retry: held.retry } : {}
		};
	}
	/** One roster entry as a tile; `selectedId` is the picked scenario's id, or null before a pick. */
	itemOf(entry, selectedId) {
		if (isBuilderTile(entry)) return this.#builderItem(entry.id);
		const s = entry;
		const custom = isPackScenario(s.id);
		const picture = this.#pictureOf(s, custom);
		const detail = scenarioDetailOf(s, currentCardsById(), currentEncounterSets(), artLanguageNow());
		const selected = selectedId === s.id;
		const lock = unlocks().scenarioLock(s);
		const tag = lock ? t("scenario.locked") : [custom ? customBadge() : null, selected ? t("scenario.selected") : null].filter(Boolean).join(" · ");
		this.debug.set(s.id, {
			id: s.id,
			title: detail.tileTitle,
			villainArt: !custom && this.villainArtFor(s) !== null,
			baked: picture.src !== null
		});
		const unknown = hasRandomChosenVillain(s);
		return {
			id: s.id,
			cardId: unknown ? s.mainSchemeCardId : s.villainCardId,
			face: faceOfScenario(s),
			picture,
			selected,
			inspect: true,
			card: {
				src: null,
				focusY: 0,
				dim: lock !== null,
				chip: tag,
				chipTone: lock ? "locked" : "action",
				title: detail.tileTitle,
				titleDisplay: true,
				detail: lock ? lockCaptionOf(unlocks().scenarioLockShort(s) ?? lock, unlockCostOf({
					kind: "scenario",
					scenarioId: s.id
				})) : shelfSubtitleOf(detail),
				detailLines: 2,
				detailTone: lock ? "alert" : "meta",
				initial: detail.tileTitle.slice(0, 1).toUpperCase(),
				captionHeight: 76
			}
		};
	}
	/** The "Build your own" tile: the box cover (Captain America against Iron Man over the flag, which says "pick a side"). */
	#builderItem(id) {
		const civilWar = currentScenarios().find((s) => isCivilWarScenario(s));
		const cover = civilWar ? this.coverFor(civilWar.packCode) : null;
		return {
			id,
			cardId: "",
			picture: {
				src: cover ? cover.tileUrl ?? cover.url : null,
				cover: {
					x: .5,
					y: .25
				}
			},
			selected: false,
			inspect: false,
			card: {
				src: null,
				focusY: 0,
				dim: false,
				chip: t("scenario.builder"),
				chipTone: "action",
				title: t("scenario.buildYourOwnTitle"),
				titleDisplay: true,
				detail: t("scenario.buildYourOwnSubtitle"),
				detailLines: 2,
				detailTone: "meta",
				initial: "+",
				captionHeight: 76
			}
		};
	}
};
// src/scenes/scenario-select/route-stops.ts
/**
* The focus stops of the page element for `FocusRoute`: the `[data-stop]` parts the elements mark (`dom/element-stops.ts`),
* those on screen now (the list a phone's open stages sheet covers is not walked), and Y on a stop with no Inspect of its own jumping between the filters and the list.
*/
/**
* Whether a part is under a covered section (`data-covered`: a phone's open stages sheet hides the list), so it is not
* walked. The region's own `visibility` is not read: it is hidden until the scene is shown, and the stops of a screen
* that is still arriving are the route's to hold.
*/
function covered(element, root) {
	let node = element;
	while (node && node !== root) {
		if (node instanceof HTMLElement && node.hasAttribute("data-covered")) return true;
		node = node instanceof ShadowRoot ? node.host : node.parentNode ?? null;
	}
	return false;
}
/** The part of `whole` that shows in `view`, so a tile half out of its list is aimed where it can be pressed; `whole` when none of it shows. */
function shownIn(whole, view) {
	const x = Math.max(whole.x, view.x);
	const y = Math.max(whole.y, view.y);
	const right = Math.min(whole.x + whole.width, view.x + view.width);
	const bottom = Math.min(whole.y + whole.height, view.y + view.height);
	return right > x && bottom > y ? {
		x,
		y,
		width: right - x,
		height: bottom - y
	} : whole;
}
function routeStopsOf(page, toGame, inspectFallback) {
	const elements = /* @__PURE__ */ new Map();
	for (const stop of collectStops(page)) if (!elements.has(stop.key) && !covered(stop.element, page)) elements.set(stop.key, stop.element);
	const stops = /* @__PURE__ */ new Map();
	for (const [key, stop] of focusStopsOf(page, toGame)) {
		if (!elements.get(key)) continue;
		stops.set(key, {
			...stop,
			rect: () => {
				const whole = typeof stop.rect === "function" ? stop.rect() : stop.rect;
				const view = typeof stop.view === "function" ? stop.view() : stop.view;
				return view ? shownIn(whole, view) : whole;
			},
			...stop.inspect ? {} : { inspect: inspectFallback }
		});
	}
	return stops;
}
// src/scenes/scenario-select/focus.ts
/** The stops that are the filters (search and the product chips), and the ones that are the list. */
var FILTER_STOP = /^(scenario-search-toggle|scenario-search|filters-toggle|scenario-chip:.*)$/;
var LIST_STOP = /^(drill-back|random-.*|scenario-clear|scenario:.*|scenario-shelf:.*)$/;
var ScenarioFocus = class {
	stops = /* @__PURE__ */ new Map();
	/** The topmost scenario tile's key as of the last read, where focus starts on arrival. */
	firstTileKey = null;
	#deps;
	#jump = new AreaJump();
	#areas = {
		filters: [],
		entry: null,
		list: []
	};
	constructor(deps) {
		this.#deps = deps;
	}
	/** The area the focus is in (the filters or the list), for B. */
	get areas() {
		return this.#areas;
	}
	/** Reads the stops off the drawn page, in reading order, and gives them to the route. */
	read() {
		const page = this.#deps.page();
		const region = this.#deps.region();
		if (!page || !region) return;
		this.stops = routeStopsOf(page, (target) => region.rectOf(target), () => this.jump(false));
		const order = [...this.stops.keys()];
		this.firstTileKey = order.find((key) => key.startsWith("scenario:")) ?? null;
		this.#areas = {
			filters: order.filter((key) => FILTER_STOP.test(key)),
			entry: order.find((key) => key.startsWith("scenario-chip:")) ?? order.find((key) => key === "filters-toggle") ?? order.find((key) => key === "scenario-search") ?? null,
			list: order.filter((key) => LIST_STOP.test(key))
		};
		this.#deps.route()?.set(order, this.stops);
	}
	/** Y (or the Filters button) while a controller is in use: shows the chips, or folds them away again. */
	toggleFilters() {
		const route = this.#deps.route();
		const focus = route?.focused ?? null;
		const opening = this.#deps.chipsFolded();
		const onChip = focus?.startsWith("scenario-chip:") ?? false;
		const pad = this.#deps.padFilters();
		pad.toggle();
		this.#deps.compose();
		if (focus === null && !pad.padMode) return;
		const target = opening ? this.#jump.toFilters(focus, this.#areas) : onChip ? this.#jump.toList(this.#areas) : null;
		if (target !== null) route?.focusKey(target);
	}
	/** LT / RT: pages the shelf row focus is in, as its chevrons would, and moves focus to the first card in view. */
	pageRow(direction) {
		const route = this.#deps.route();
		const row = this.#deps.rowOfKey().get(route?.focused ?? "");
		const first = row ? this.#deps.page()?.roster?.pageShelf(row.shelfId, direction) : null;
		if (!row || first == null) return;
		const key = `scenario:${first}`;
		if (this.stops.has(key)) route?.focusKey(key);
	}
	/** Y toggles focus between the filters and the list (back to the row it left); B (`fromBack`) also scrolls the list to its start. */
	jump(fromBack) {
		if (this.#deps.chipsFolded()) {
			this.#deps.padFilters().open();
			this.#deps.compose();
		}
		const route = this.#deps.route();
		const focus = route?.focused ?? null;
		const target = fromBack ? this.#jump.toFilters(focus, this.#areas) : this.#jump.toggle(focus, this.#areas);
		if (target === null) return;
		if (fromBack) this.#deps.page()?.roster?.scroller?.scrollTo({ top: 0 });
		route?.focusKey(target);
	}
};
// src/view/scenario-random.ts
var pickOne = (items, random) => items.length === 0 ? null : items[Math.min(items.length - 1, Math.floor(random() * items.length))] ?? null;
/** The shelves that hold at least one scenario, `isScenario` leaving out a tile that is not one ("Build your own"). */
function randomBoxOptions(shelves, isScenario) {
	return shelves.filter((shelf) => shelf.items.some(isScenario));
}
/** Step one, the box: a random shelf of the ones offered, or null when none offers a scenario. */
function randomBox(shelves, isScenario, random) {
	return pickOne(randomBoxOptions(shelves, isScenario), random);
}
/** Step two, the villain: a random scenario of one box, or null when it holds none. */
function randomVillainIn(shelf, isScenario, random) {
	return pickOne(shelf.items.filter(isScenario), random);
}
/** Both steps: a random box, then a random scenario in it. */
function randomScenario(shelves, isScenario, random) {
	const shelf = randomBox(shelves, isScenario, random);
	const item = shelf ? randomVillainIn(shelf, isScenario, random) : null;
	return shelf && item ? {
		shelf,
		item
	} : null;
}
// src/scenes/scenario-select/random.ts
/** What Random may land on: a scenario that is on offer now, so not the builder tile and not one still locked. */
var isPick = (entry) => !isBuilderTile(entry) && unlocks().scenarioLock(entry) === null;
/**
* Step one (`random-box`): a random box of the ones showing. Both steps at once (`random-scenario`): a random box, then a
* random villain in it. Step two (`random-villain`): a random villain of the box that is open.
*/
function randomOutcome(kind, shelves, openBox, random = Math.random) {
	if (kind === "random-box") {
		const shelf = randomBox(shelves, isPick, random);
		return shelf ? {
			kind: "box",
			shelfId: shelf.id
		} : null;
	}
	if (kind === "random-scenario") {
		const pick = randomScenario(shelves, isPick, random);
		return pick && !isBuilderTile(pick.item) ? {
			kind: "scenario",
			shelfId: pick.shelf.id,
			entry: pick.item
		} : null;
	}
	const shelf = shelves.find((s) => s.id === openBox);
	const item = shelf ? randomVillainIn(shelf, isPick, random) : null;
	return shelf && item && !isBuilderTile(item) ? {
		kind: "scenario",
		shelfId: shelf.id,
		entry: item
	} : null;
}
// src/scenes/scenario-select/mount.ts
function mountScenarioPage(scene, rect, deps) {
	const { region, element } = mountElement(scene, "mc-scenario-select-page", rect);
	element.addEventListener(SCENARIO_SELECT_EVENT, (event) => {
		if (!deps.leaving()) deps.onSelect(event.detail);
	});
	element.addEventListener("mc-image-error", (event) => {
		const { key, src } = event.detail;
		if (key) refreshPackArt(key, src ?? void 0);
	});
	let pressing = false;
	element.addEventListener("pointerdown", () => {
		pressing = true;
		setTimeout(() => pressing = false, 0);
	}, true);
	bindStopFocus(element, (key) => {
		if (!pressing) deps.focusKey(key);
	});
	return {
		region,
		element,
		cardUi: bindRegionCards(scene, region, {
			inspect: null,
			blocked: () => element.searchField?.isFocused ?? false
		})
	};
}
// src/scenes/scenario-select/route.ts
/** A page of the shelves, as a share of their height. */
var PAGE = .85;
function createScenarioRoute(scene, deps) {
	const { focus } = deps;
	const covered = () => scene.scene.isActive(SCENES.inspect) || scene.scene.isActive(SCENES.unlockConfirm);
	const typing = () => deps.page()?.searchField?.isFocused ?? false;
	bindTextFieldEscape(scene, () => deps.page()?.searchField ?? null, covered);
	const roster = () => deps.page()?.roster ?? null;
	const route = new FocusRoute(scene, {
		ring: domFocusRing,
		blocked: () => covered() || typing(),
		onInspect: (source) => {
			if (source === "key" || !deps.padFilters().padMode) return false;
			focus.toggleFilters();
			return true;
		},
		onTrigger: (trigger) => focus.pageRow(trigger === "lt" ? -1 : 1),
		onCancel: () => {
			if (areaOf(route.focused, focus.areas) === "list") focus.jump(true);
			else if (deps.drilledPack() !== null) deps.drillOut();
			else deps.back();
		},
		primary: () => deps.canContinue() ? "next" : null,
		onScroll: (_dx, dy) => roster()?.scroller?.scrollBy({ top: dy }),
		onPage: (direction) => {
			const scroller = roster()?.scroller;
			scroller?.scrollBy({ top: direction * scroller.clientHeight * PAGE });
		},
		onHomeEnd: (edge) => roster()?.scroller?.scrollTo({ top: edge === "home" ? 0 : Number.MAX_SAFE_INTEGER })
	});
	bindExtraInput(scene, {
		blocked: () => covered() || typing(),
		intents: { view: () => {
			if (deps.padFilters().padMode && route.focused?.startsWith("scenario:")) route.inspectFocused();
		} }
	});
	return route;
}
// src/scenes/scenario-select/debug-hook.ts
/** Dev e2e hook (never referenced by product code): the tiles drawn, the pick, the folds, the open box, the stops and their rects. */
function installDebugHook(sources) {
	sources.tiles.debug.clear();
	window.__mcScenarioSelectDebug = {
		tiles: () => [...sources.tiles.debug.values()],
		selectedId: sources.selectedId,
		folded: () => [...sources.folded()],
		drilledPack: sources.drilledPack,
		listRect: sources.listRect,
		recordText: sources.recordText,
		hoverKey: sources.hoverKey,
		stops: () => [...sources.stops()].map(([key, stop]) => ({
			key,
			...typeof stop.rect === "function" ? stop.rect() : stop.rect
		}))
	};
}
// src/scenes/scenario-select/leave.ts
/** Back: to the room lobby in room mode (#880, the host set the table up from there), else to the Title menu. */
function goBack(scene) {
	if (roomSetupActive()) {
		leaveRoomSetup();
		goToScreen(scene, SCENES.roomLobby);
		return;
	}
	goToScreen(scene, SCENES.title);
}
/** The builder scene on the draft: "Customize" (this scenario as printed) or "Build your own" (the last build, or the first leader). */
function openBuilder(scene, draft, seedDecks, kind, scenarioId) {
	const entry = enterBuilder(kind, draft, scenarioId);
	setBuilderOrigin("scenarioSelect");
	goToScreen(scene, SCENES.civilWarBuilder, {
		draft: entry.draft,
		step: entry.step,
		...seedDecks.length > 0 ? { seedDecks } : {}
	});
}
/** "Choose heroes ▸" on to the hero step: or, in a room (#880), straight to Table setup, one placeholder per seat. */
function chooseHeroes(scene, draft, seedDecks) {
	if (roomSetupActive()) {
		reportRoomSetup("table", draft.scenarioId);
		goToScreen(scene, SCENES.setup, { draft: {
			...draft,
			seats: placeholderSeats(roomSeatCount())
		} });
		return;
	}
	goToScreen(scene, SCENES.seats, {
		draft,
		...seedDecks.length > 0 ? { seedDecks } : {}
	});
}
/** Opens Inspect on the scenario's villain: a villain drawn at random (Shadows in the Night) is not known yet, so it shows the main scheme. */
function inspectScenario(scene, s) {
	const shownId = hasRandomChosenVillain(s) ? s.mainSchemeCardId : s.villainCardId;
	scene.scene.launch(SCENES.inspect, {
		card: {
			cardId: shownId,
			face: faceOfScenario(s)
		},
		choice: {
			optionId: s.id,
			label: s.multipleVillains ? t("scenario.playThis") : t("scenario.playFoe", { foe: foeWord(s, {
				cardsById: currentCardsById(),
				lower: true,
				lang: artLanguageNow()
			}) })
		}
	});
}
// src/scenes/scenario-select.ts
/**
* Scenario select (docs/phase4-screen-gaps.md §3 W2/W2b, D02/P02): a searchable pack-shelf roster of every scenario in the
* pool (S8), drill-in to one pack as a full grid, a detail panel for whichever scenario is selected (stage boxes, the
* played record, data only: §4, no blurb), Back to the Title menu, and "Choose heroes ▸" into `SeatsScene`.
*
* The screen is one custom element, `mc-scenario-select-page` (`views/scenario-select/`), that only composes sections
* (`components/scenario-select/`). This scene mounts it in a `DomRegion`, hands it the model built from the draft and the
* pool (`scenario-select/page-model.ts`), and handles its `mc-scenario-select` event. It keeps the focus route (its ring
* drawn in the panel layer), the card hover popover and the ground. Layout is the page's own CSS.
*/
/** Where the shelves were scrolled to, kept outside the scene: a trip to Take your seats and back stops and starts it. */
var scrollMemory = {
	top: 0,
	rows: {}
};
var ScenarioSelectScene = class extends __webpack_exports__default.Scene {
	#draft;
	#alive = false;
	/** Whether the phone's stages panel is open. Shut by default: it is reading, not choosing, and it crowds a small screen. */
	#stagesOpen = false;
	/** Narrow only: whether the search field is shown. Off by default: the roster gets the row. */
	#searchOpen = false;
	#search = new ScenarioSearch();
	#region = null;
	#page = null;
	#tiles = new ScenarioTiles();
	#cardUi = null;
	#canContinue = false;
	/** A screen change is under way (Back, Choose heroes): later presses do nothing. */
	#leaving = false;
	#route = null;
	#focus = new ScenarioFocus({
		page: () => this.#page,
		region: () => this.#region,
		route: () => this.#route,
		padFilters: () => this.#padFilters,
		chipsFolded: () => this.#chipsFolded,
		compose: () => this.#compose(),
		rowOfKey: () => this.#rowOfKey
	});
	#hints;
	/** The chips fold away while a controller is in use (`view/pad-filters.ts`). */
	#padFilters;
	#rowOfKey = /* @__PURE__ */ new Map();
	#entries = /* @__PURE__ */ new Map();
	#chipsFolded = false;
	#drill = ALL_PACKS;
	/** The shelves folded to their header, remembered across visits (#753). */
	#folded = loadShelfFolds("scenario-select");
	/** A scenario a Random just picked: scrolled to once the compose has drawn its shelf. */
	#revealId = null;
	#history = /* @__PURE__ */ new Map();
	#recordText = "";
	#seedDecks = [];
	/** A pointer is going down: the focus it gives a native button is the screen's own tap, not the route's to chase. */
	#restored = false;
	constructor() {
		super(SCENES.scenarioSelect);
	}
	init(data) {
		this.#draft = data.draft;
		this.#seedDecks = data.seedDecks ?? [];
		this.#region = null;
		this.#page = null;
		this.#restored = false;
	}
	create() {
		this.#alive = true;
		this.#leaving = false;
		reportRoomSetup("scenario");
		this.#drill = ALL_PACKS;
		this.#stagesOpen = false;
		this.#hints = new ScenarioHints(this, () => this.#compose());
		this.#padFilters = new PadFilters(this, () => this.#compose(), SCENARIO_FILTERS_BREAKPOINT);
		this.#padFilters.reset();
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		appSession().music?.playTitle();
		this.scale.on("resize", this.#compose, this);
		const artOff = onArtChange(() => this.sys.isActive() && this.#compose());
		const languageOff = onLanguageChange(() => this.sys.isActive() && this.#compose());
		installDebugHook({
			tiles: this.#tiles,
			selectedId: () => this.#scenarioPicked() ? this.#draft.scenarioId : null,
			folded: () => this.#folded,
			drilledPack: () => this.#drill.packId,
			listRect: () => this.#listRect(),
			recordText: () => this.#recordText,
			hoverKey: () => this.#cardUi?.hover.shownKey ?? null,
			stops: () => this.#focus.stops
		});
		resetHoverCards(this);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#alive = false;
			this.#cardUi?.destroy();
			this.#cardUi = null;
			this.scale.off("resize", this.#compose, this);
			artOff();
			languageOff();
			this.#hints.dispose();
			this.#tiles.leases.dispose();
			this.#search.destroy();
			const rows = this.#page?.roster?.readScroll();
			if (rows) scrollMemory = rows;
			this.#region = null;
			this.#page = null;
		});
		this.#route = createScenarioRoute(this, {
			page: () => this.#page,
			focus: this.#focus,
			padFilters: () => this.#padFilters,
			canContinue: () => this.#canContinue,
			drilledPack: () => this.#drill.packId,
			drillOut: () => this.#drillOut(),
			back: () => this.#back()
		});
		this.game.events.on("mc-choice-toggle", this.#onInspectChoose, this);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => this.game.events.off("mc-choice-toggle", this.#onInspectChoose, this));
		this.#search.setDocuments();
		rebuildOnPackChange(this, () => {
			this.#search.setDocuments();
			this.#compose();
		});
		this.#compose();
		if (padInputTracked()) {
			const picked = this.#scenarioPicked() ? `scenario:${this.#draft.scenarioId}` : null;
			const key = picked !== null && this.#focus.stops.has(picked) ? picked : this.#focus.firstTileKey;
			if (key !== null) this.#route?.focusKey(key);
		}
		if (this.#draft.scenarioFilter.text.trim() !== "") this.#requestSearch(this.#draft.scenarioFilter.text);
		fadeScreenIn(this);
		refreshUnlocks().then((changed) => {
			if (changed && this.sys.isActive()) this.#compose();
		});
		appSession().store.listSaves().then((saves) => {
			if (!this.sys.isActive()) return;
			this.#history = new Map(resultsHistoryOf(saves).scenarios.map((r) => [r.scenarioId, r]));
			this.#compose();
		});
	}
	/** The box the shelves scroll in, on screen. */
	#listRect() {
		const roster = this.#page?.roster;
		return roster && this.#region ? this.#region.rectOf(roster) : {
			x: 0,
			y: 0,
			width: 0,
			height: 0
		};
	}
	/** False on a fresh New game until the player taps a villain (`SetupDraft.scenarioPicked`). */
	#scenarioPicked() {
		return this.#draft.scenarioPicked !== false;
	}
	#back() {
		if (this.#leaving) return;
		this.#leaving = true;
		this.scale.off("resize", this.#compose, this);
		goBack(this);
	}
	/** Mounts the page once per visit; later composes only resize its region. */
	#mount(rect) {
		if (this.#page && this.#region) {
			this.#region.setRect(rect);
			return this.#page;
		}
		const mounted = mountScenarioPage(this, rect, {
			onSelect: (detail) => this.#onSelect(detail),
			leaving: () => this.#leaving,
			focusKey: (key) => this.#route?.focusKey(key)
		});
		this.#region = mounted.region;
		this.#page = mounted.element;
		this.#cardUi = mounted.cardUi;
		return mounted.element;
	}
	#onSelect(detail) {
		if (detail.type === "search") {
			this.#draft = setScenarioFilter(this.#draft, {
				...this.#draft.scenarioFilter,
				text: detail.value
			});
			this.#requestSearch(detail.value);
			return;
		}
		const { key } = detail;
		if (detail.type === "inspect") {
			const entry = this.#entries.get(key.replace(/^entry:/, ""));
			if (entry && !isBuilderTile(entry)) inspectScenario(this, entry);
			return;
		}
		if (key.startsWith("entry:")) {
			const entry = this.#entries.get(key.slice(6));
			if (entry) this.#activateEntry(entry);
		} else if (key.startsWith("fold:")) this.#toggleFold(key.slice(5));
		else if (key.startsWith("all:")) this.#drillInto(key.slice(4));
		else if (key.startsWith("scenario-chip:")) this.#toggleChip(key.slice(22));
		else if (key === "clear") this.#clearFilters();
		else if (key === "back") this.#back();
		else if (key === "drill-back") this.#drillOut();
		else if (key === "scenario-search-toggle") this.#toggleSearch();
		else if (key === "filters-toggle") this.#focus.toggleFilters();
		else if (key === "stages-toggle") this.#toggleStages();
		else if (key === "random-box" || key === "random-scenario" || key === "random-villain") this.#random(key);
		else if (key === "customize") this.#customize();
		else if (key === "next") this.#next();
	}
	#shelves() {
		return rosterShelvesOf({
			ranking: this.#search.ranking,
			product: this.#draft.scenarioFilter.product ?? null,
			pickedId: this.#scenarioPicked() ? this.#draft.scenarioId : null,
			folded: this.#folded
		});
	}
	/** Builds the page model from the current state, hands it over and reads the focus stops off what it drew. */
	#compose() {
		if (!this.#alive || !this.#padFilters || !this.#hints) return;
		this.#tiles.leases.begin();
		resetHoverCards(this);
		const frame = campaignFrame(this);
		const { width, height } = frame;
		const wide = ["desktop", "tabletLandscape"].includes(formFactorFor(width, height));
		const shelves = this.#shelves();
		const selection = selectionAmongVisible(this.#scenarioPicked() ? this.#draft.scenarioId : null, flattenShelves(shelves).filter((entry) => !isBuilderTile(entry)).map((entry) => entry.id));
		const scenario = currentScenarios().find((candidate) => candidate.id === selection.selectedId);
		if (selection.selectedId !== null) this.#draft = setScenario(this.#draft, scenario, selection.selectedId);
		this.#entries = new Map(flattenShelves(shelves).map((entry) => [entry.id, entry]));
		const drilled = this.#drill.packId;
		this.#rowOfKey = rowOfKeyOf(shelves, drilled);
		const lock = scenario ? unlocks().scenarioLock(scenario) : null;
		const behindButton = this.#padFilters.behindButton(width);
		this.#chipsFolded = this.#padFilters.folded(width);
		const detail = scenario ? scenarioDetailOf(scenario, currentCardsById(), currentEncounterSets(), artLanguageNow()) : null;
		const record = this.#history.get(this.#draft.scenarioId) ?? null;
		this.#recordText = detail ? recordTextOf(record) : "";
		const customize = customizeEntryOf(scenario);
		const page = this.#mount({
			x: 0,
			y: 0,
			width,
			height
		});
		this.#canContinue = selection.canContinue;
		page.model = pageModelOf({
			scene: this,
			width,
			wide,
			phone: frame.phone,
			hints: this.#hints,
			padMode: this.#padFilters.padMode,
			behindButton,
			folded: this.#chipsFolded,
			searchOpen: this.#searchOpen,
			stagesOpen: this.#stagesOpen,
			filter: {
				text: this.#draft.scenarioFilter.text,
				product: this.#draft.scenarioFilter.product ?? null
			},
			chips: chipsOf(this.#draft.scenarioFilter.product ?? null),
			shelves: shelvesModelOf({
				shelves,
				drilledPack: drilled,
				tiles: this.#tiles,
				selectedId: selection.selectedId !== null && this.#scenarioPicked() ? selection.selectedId : null
			}),
			selection,
			scenario,
			detail,
			difficulty: this.#draft.difficulty,
			record,
			lock,
			unlockCost: unlockCostOf(this.#unlockTarget(scenario)),
			customize: customize?.label ?? null,
			liveSearchText: null
		});
		renderNow(page);
		renderTree(page.shadowRoot);
		if (!this.#restored && this.#page?.roster) {
			this.#restored = true;
			this.#page.roster.restoreScroll(scrollMemory);
		}
		this.#focus.read();
		this.#tiles.leases.end();
		this.#revealPicked();
		this.#cardUi?.hover.onDraw();
	}
	#unlockTarget(scenario) {
		return {
			kind: "scenario",
			scenarioId: scenario?.id ?? this.#draft.scenarioId
		};
	}
	/** After a Random pick, brings its tile into view (and the pad's focus onto it). */
	#revealPicked() {
		const id = this.#revealId;
		if (id === null) return;
		this.#revealId = null;
		this.#page?.roster?.elementOf(`entry:${id}`)?.scrollIntoView({
			block: "nearest",
			inline: "nearest"
		});
		if (padInputTracked() && this.#focus.stops.has(`scenario:${id}`)) this.#route?.focusKey(`scenario:${id}`);
	}
	#toggleFold(shelfId) {
		this.#folded = toggleShelfFold(this.#folded, shelfId);
		saveShelfFolds("scenario-select", this.#folded);
		this.#compose();
	}
	#toggleChip(code) {
		const filter = this.#draft.scenarioFilter;
		this.#draft = setScenarioFilter(this.#draft, {
			...filter,
			product: filter.product === code ? null : code
		});
		this.#compose();
	}
	#clearFilters() {
		this.#draft = clearScenarioFilter(this.#draft);
		this.#search.clear();
		this.#compose();
	}
	#toggleStages() {
		this.#stagesOpen = !this.#stagesOpen;
		this.#compose();
	}
	#drillInto(shelfId) {
		this.#drill = drillIntoPack(shelfId);
		this.#compose();
	}
	#drillOut() {
		this.#drill = drillOut();
		this.#compose();
	}
	/** A Random button: opens a box as a grid, or picks a scenario. */
	#random(kind) {
		const outcome = randomOutcome(kind, this.#shelves(), this.#drill.packId);
		if (outcome?.kind === "box") this.#drillInto(outcome.shelfId);
		else if (outcome) this.#pickRandom(outcome.shelfId, outcome.entry);
	}
	/** Picks what Random landed on, opening its shelf if it was folded so the pick is seen. */
	#pickRandom(shelfId, entry) {
		if (this.#folded.has(shelfId)) {
			this.#folded = unfoldShelf(this.#folded, shelfId);
			saveShelfFolds("scenario-select", this.#folded);
		}
		this.#revealId = entry.id;
		this.#activateEntry(entry);
	}
	#requestSearch(text) {
		this.#search.run(text, () => this.#compose(), () => this.sys.isActive());
	}
	#toggleSearch() {
		this.#searchOpen = !this.#searchOpen;
		if (!this.#searchOpen && this.#draft.scenarioFilter.text) {
			this.#draft = setScenarioFilter(this.#draft, {
				...this.#draft.scenarioFilter,
				text: ""
			});
			this.#search.clear();
		}
		this.#compose();
		if (this.#searchOpen) {
			const field = this.#page?.searchField;
			if (field) field.updateComplete.then(() => field.focusInput());
		}
	}
	#onInspectChoose(rowId) {
		const s = currentScenarios().find((candidate) => candidate.id === rowId);
		if (s) {
			this.#draft = setScenario(this.#draft, s, s.id);
			this.#compose();
		}
	}
	/** A roster entry's tap: a scenario becomes the draft's pick; the "Build your own" tile opens the builder. */
	#activateEntry(entry) {
		if (isBuilderTile(entry)) {
			const first = currentScenarios().find((s) => isCivilWarScenario(s));
			if (first) this.#openBuilder("build", first.id);
			return;
		}
		this.#draft = setScenario(this.#draft, entry, entry.id);
		this.#compose();
	}
	#customize() {
		const scenario = currentScenarios().find((s) => s.id === this.#draft.scenarioId);
		const entry = customizeEntryOf(scenario);
		if (entry) this.#openBuilder("customize", entry.scenarioId);
	}
	#openBuilder(kind, scenarioId) {
		this.scale.off("resize", this.#compose, this);
		openBuilder(this, this.#draft, this.#seedDecks, kind, scenarioId);
	}
	/** "Choose heroes ▸": locked, it becomes the door to unlocking this one scenario with champion points, right here. */
	#next() {
		if (this.#leaving || !this.#canContinue) return;
		const scenario = currentScenarios().find((s) => s.id === this.#draft.scenarioId);
		if (scenario && unlocks().scenarioLock(scenario)) {
			unlockOrAsk(this, this.#unlockTarget(scenario), () => this.#compose());
			return;
		}
		this.#leaving = true;
		this.scale.off("resize", this.#compose, this);
		chooseHeroes(this, this.#draft, this.#seedDecks);
	}
};
export { ScenarioSelectScene };
