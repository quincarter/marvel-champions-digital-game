import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { B as BlockStyles, C as c, G as i$1, I as TileTypeStyles, J as b, K as A, L as TextClipStyles, S as glyphLabelShift, U as InkTextStyles, V as ThemeStyles, W as BaseStyles, X as i, _ as McPress, a as focusStopsOf, b as o, c as scrollRegionBy, f as mountElement, i as collectStops, l as pageRows, r as bindStopFocus, s as ScrollRegionController, t as domFocusRing, u as revealDeltas } from "./dom-ring-DIjOu6gq.js";
import { t as isBarOwnPress } from "./top-bar-press-B60EvcEj.js";
import { c as cellLookOf, d as legendOf, f as readoutOf, l as designerLines, m as tilesOf, o as MATCHUP_VIEWS, p as shelvesOf, s as TIER_MARKS, u as flipGrid } from "./player-stats-model-BG1toRls.js";
import { t as FeatureElement } from "./feature-element-Cv7aVlLH.js";
import { i as oneOfAt, n as defineFeature } from "./feature-relay-DTyu1jQK.js";
import { t as hintGlyphOf } from "./hint-glyph-H7a-DDLG.js";
import { t as ownedTabId } from "./tab-activation-DMe6IaD7.js";
import "./mc-sync-chip-BMdpepUi.js";
import { t as ScrollMemory } from "./scroll-memory-BJh9r3du.js";
import { f as currentCardsById, v as currentScenarios } from "./pool-H7vPnMc2.js";
import { t as PictureLeases } from "./picture-leases-DYgvZ6sq.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { l as resetHoverCards, t as HoverPreview, u as screenHoverArea } from "./card-hover-preview-CFsrLbyE.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { M as onTap, h as renderNow } from "./input-DMPENlYx.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { n as loadPlayerStats } from "./player-stats-client-CD8WA0V1.js";
import { _ as statsTabsFor, f as globalTabViewOf, g as sharingOnLabel, h as shareLine, m as shareLabel, p as settleSource, u as globalRowFailed, v as switchSource } from "./global-stats-ui-Cuy38Dcg.js";
import { o as readConsent } from "./global-consent-DAJNIse5.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { t as formatCount } from "./number-format-xQjwX8ve.js";
import { n as aspectStampOf } from "./aspect-stamp-CfxuPBrd.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { n as onSyncApplied } from "./sync-events-D2L_f6vR.js";
import { a as watchSyncChip } from "./sync-chip-watch-CspPa8yl.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as loadedPacks } from "./pack-registry-v1TXLJl5.js";
import { o as artFor } from "./art-source-BkYxbMUr.js";
import { a as villainSourceOf, r as heroSourceOf, t as heroFocusOf } from "./matchup-pictures-DrmV4fB5.js";
import { o as scenarioCardIdOf } from "./foe-words-1gIsln3S.js";
import { r as onArtChange } from "./language-change-FOdj55m0.js";
import { t as cardArt } from "./card-art-Bs8oR0pl.js";
import { o as cardFaces } from "./lazy-text-Co7sUOnp.js";
import { n as backfillProgress, r as onBackfillProgress } from "./stats-backfill-D457pxsp.js";
import { c as drawPicture } from "./campaign-chrome-CWcGWpa0.js";
import { a as titleArtSizeOf, i as pickTitleArtFor, t as TITLE_ART } from "./title-art-BtbCBIWf.js";
import { i as drawnDensity } from "./screen-settings-CqjeaOsQ.js";
import { n as loadGlobalStats, t as shareFinishedGamesNow } from "./share-now-BBSqfrg2.js";
import { i as askAnswerAllowed } from "./global-ask-D-4ePsxE.js";
import { t as POOL_STATS_NAMES } from "./player-stats-names-BDSg95Sk.js";
import { n as specsForShortcuts } from "./glyph-hints-EN0xHyr5.js";
import { a as layerTriggerGlyph } from "./input-glyph-model-Bok7nXPn.js";
import { t as CardEvents } from "./card-events-CVmxKsGk.js";
import { t as settleElements } from "./element-settle-mwDfdOgy.js";
import { r as pageTarget } from "./focus-list-B8ctrRKt.js";
// src/components/player-stats/mc-stats-credited/mc-stats-credited.styles.ts
var McStatsCreditedStyles = i`
  :host {
    display: flex;
    min-width: 0;
    gap: 4px;
    align-items: baseline;
  }
  :host([lines="2"]),
  :host([lines="3"]) {
    flex-direction: column;
    gap: 0;
    align-items: stretch;
  }
  .name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  :host([lines="2"]) .name,
  :host([lines="3"]) .name {
    white-space: normal;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: var(--name-lines, 1);
    line-clamp: var(--name-lines, 1);
  }
  /* The credit never gives way: a custom pack's content is never read as an official card. */
  .credit {
    flex: none;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    opacity: 0.8;
    font-size: 0.85em;
  }
`;
// src/components/player-stats/mc-stats-credited/McStatsCredited.ts
/**
* # Credited name
* A Matchups name that keeps a custom pack's designer credit in sight (issue #937): a name with no credit is cut by an
* ellipsis as any name is; a credited one cuts the name and leaves the credit whole (after it on one line, on a line of its
* own with two or more).
*
* @element mc-stats-credited
* @attr label - The name, with "(by Designer)" when credited.
* @attr lines - The most lines the name may take (1).
*/
var McStatsCredited = class extends i$1 {
	static styles = [McStatsCreditedStyles];
	static properties = {
		label: { type: String },
		lines: {
			type: Number,
			reflect: true
		}
	};
	constructor() {
		super();
		this.label = "";
		this.lines = 1;
	}
	willUpdate() {
		this.style.setProperty("--name-lines", String(Math.max(1, this.lines - 1)));
	}
	render() {
		const parts = designerLines(this.label);
		if (!parts) return b`<span class="name" title=${this.label}>${this.label}</span>`;
		return b`<span class="name" title=${this.label}>${parts[0]}</span>${parts[1] ? b`<span class="credit">${parts[1]}</span>` : A}`;
	}
};
// src/components/player-stats/mc-stats-credited/mc-stats-credited.ts
if (!customElements.get("mc-stats-credited")) customElements.define("mc-stats-credited", McStatsCredited);
// src/components/player-stats/shared/stats-type.styles.ts
/** Your stats' own type scale, over the shared layers: a name in Bangers, the small capitals caption and the body line. */
var StatsTypeStyles = TileTypeStyles;
// src/components/player-stats/mc-stats-matchup-legend/mc-stats-matchup-legend.styles.ts
var McStatsMatchupLegendStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	TextClipStyles,
	StatsTypeStyles,
	i`
    :host {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 16px;
      padding: 2px 0 8px;
    }
    .entry {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      opacity: 0.9;
    }
    .swatch {
      width: 14px;
      height: 14px;
      flex: none;
    }
    .swatch[data-kind="tier"] {
      background: var(--swatch);
    }
    .swatch[data-kind="unplayed"] {
      background: var(--mc-fill-parchment);
    }
    .swatch[data-kind="played"] {
      border: 2px solid var(--mc-line-ink);
    }
  `
];
// src/components/player-stats/mc-stats-matchup-legend/McStatsMatchupLegend.ts
/**
* # Matchups key
* The key every Matchups view shares: a swatch and a word for each look on show (the tiers beaten, played and not beaten,
* not played). A look has its word beside it, so no tier is told by colour alone.
*
* @element mc-stats-matchup-legend
* @prop entries - The key's entries, easiest tier first (`StatsLegendEntry`).
*/
var McStatsMatchupLegend = class extends i$1 {
	static styles = McStatsMatchupLegendStyles;
	static properties = { entries: { attribute: false } };
	constructor() {
		super();
		this.entries = [];
	}
	render() {
		return b`${this.entries.map((entry) => b`<span class="entry"
          ><span class="swatch" data-kind=${entry.kind} style=${o({ "--swatch": entry.color })}></span
          ><span>${entry.label}</span></span
        >`)}`;
	}
};
// src/components/player-stats/mc-stats-matchup-legend/mc-stats-matchup-legend.ts
if (!customElements.get("mc-stats-matchup-legend")) customElements.define("mc-stats-matchup-legend", McStatsMatchupLegend);
// src/components/player-stats/shared/stats-events.types.ts
var STATS_EVENT = "mc-player-stats";
/** The event for `detail`, ready to dispatch. */
var statsEvent = (detail) => new CustomEvent(STATS_EVENT, {
	detail,
	bubbles: true,
	composed: true
});
/** Not a press, so not guarded: the page finished drawing, and the focus stops may have changed. */
var STATS_RENDERED = "mc-player-stats-rendered";
// src/components/player-stats/shared/stats-events.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against StatsEventDetail). */
var STATS_FEATURE = defineFeature(STATS_EVENT, {
	back: {},
	source: { source: oneOfAt()(["you", "everyone"]) },
	tab: { tab: oneOfAt()([
		"cards",
		"overview",
		"heroes",
		"villains",
		"matchups",
		"aspects",
		"encounter",
		"records",
		"all-cards",
		"decks"
	]) },
	filter: { filter: oneOfAt()([
		"toggle",
		"hero",
		"villain",
		"difficulty",
		"clear"
	]) },
	share: {},
	sync: {},
	"hero-step": { direction: oneOfAt()([1, -1]) },
	"focus-step": { direction: oneOfAt()([1, -1]) },
	"focus-row": { row: ["number"] },
	"open-focus": { row: ["number"] },
	view: { view: oneOfAt()([
		"heat",
		"stamps",
		"shelves",
		"focus"
	]) },
	grid: { kind: oneOfAt()(["heroes", "modulars"]) },
	"grid-toggle": { toggle: oneOfAt()([
		"counts",
		"played",
		"flip"
	]) },
	"grid-cursor": {
		row: ["number"],
		column: ["number"]
	},
	"hide-signature": {},
	"open-game": { gameId: ["string"] },
	card: { cardId: ["string"] }
});
// src/components/player-stats/shared/StatsElement.ts
/**
* The base of Your stats' container elements: one typed way to speak to the scene (`mc-player-stats`). The relay turns a
* control's `mc-pressed` (`mc-chip`, `mc-button`, a row or card) into the screen's own event.
*/
var StatsElement = class extends FeatureElement {
	feature = STATS_FEATURE;
	pressRelay = {};
};
// src/components/player-stats/mc-stats-source-switch/mc-stats-source-switch.styles.ts
/** The pair sits on the ink bar: the chosen segment is filled Hero Red, the other is an outline in paper. */
var McStatsSourceSwitchStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	TextClipStyles,
	StatsTypeStyles,
	i`
    :host {
      display: flex;
      flex: none;
    }
    .segment {
      position: relative;
      min-width: var(--segment-width, 96px);
    }
    mc-chip {
      --chip-height: 44px;
      --chip-size: 17px;
      --chip-fill: transparent;
      --chip-color: var(--mc-text-paper);
      --chip-line: var(--mc-text-paper);
      --chip-pad: 6px;
    }
    .segment[data-chosen] mc-chip {
      --chip-fill: var(--mc-fill-red);
      --chip-on-fill: var(--mc-fill-red);
      --chip-line: var(--mc-fill-red);
    }
    :host([compact]) {
      /* Two of them end clear of the dark mode tab's press zone on the narrowest phone (320 wide). */
      --segment-width: 62px;
    }
    :host([compact]) mc-chip {
      --chip-size: 15px;
    }
  `
];
// src/components/player-stats/mc-stats-source-switch/McStatsSourceSwitch.ts
/**
* # Source switch
* The You / Everyone pair in the ink bar: two segments, one at a time, the chosen one filled. The segment that is not
* chosen wears the glyph of the key or button that switches (View on a pad, Shift+B on a keyboard). Each is a focus stop
* (`source:you`, `source:everyone`).
*
* @element mc-stats-source-switch
* @fires mc-player-stats - `{ type: "source", source }`.
*/
var McStatsSourceSwitch = class extends StatsElement {
	static styles = McStatsSourceSwitchStyles;
	static properties = {
		source: {
			type: String,
			reflect: true
		},
		youLabel: {
			type: String,
			attribute: "you-label"
		},
		everyoneLabel: {
			type: String,
			attribute: "everyone-label"
		},
		glyph: { attribute: false },
		compact: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.source = "you";
		this.youLabel = "";
		this.everyoneLabel = "";
		this.glyph = void 0;
		this.compact = false;
	}
	#segment(which, label) {
		const chosen = this.source === which;
		const glyph = chosen ? void 0 : this.glyph;
		return b`<div
      class="segment"
      ?data-chosen=${chosen}
      style=${o({ "--mc-label-shift": `${glyphLabelShift(glyph)}px` })}
    >
      <mc-chip
        label=${label}
        .stop=${`source:${which}`}
        .action=${{
			type: "source",
			source: which
		}}
        ?selected=${chosen}
      ></mc-chip>
      <mc-glyph-hint .glyph=${glyph}></mc-glyph-hint>
    </div>`;
	}
	render() {
		return b`${this.#segment("you", this.youLabel)}${this.#segment("everyone", this.everyoneLabel)}`;
	}
};
// src/components/player-stats/mc-stats-source-switch/mc-stats-source-switch.ts
if (!customElements.get("mc-stats-source-switch")) customElements.define("mc-stats-source-switch", McStatsSourceSwitch);
// src/components/player-stats/mc-stats-tabs/mc-stats-tabs.styles.ts
var McStatsTabsStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	TextClipStyles,
	StatsTypeStyles,
	i`
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 8px;
      align-items: stretch;
    }
    .hint {
      grid-column: 1 / -1;
      position: relative;
      height: 14px;
      margin-bottom: -6px;
    }
    /* The rail swipes sideways where its tabs do not fit; on a wide screen it fills the row. */
    .scroll {
      min-width: 0;
      overflow-x: auto;
      overflow-y: hidden;
      overscroll-behavior-x: contain;
      scrollbar-width: none;
    }
    .scroll::-webkit-scrollbar {
      display: none;
    }
    mc-tab-rail {
      min-width: calc(var(--tab-count, 1) * 112px);
      height: 44px;
    }
    :host([mode="phone"]) mc-tab-rail {
      min-width: calc(var(--tab-count, 1) * 104px);
    }
    .toggle {
      position: relative;
      width: 124px;
    }
    mc-chip {
      --chip-height: 44px;
      --chip-size: 16px;
      --chip-pad: 8px;
      --chip-on-fill: var(--mc-fill-red);
      --chip-on-color: var(--mc-text-paper);
    }
  `
];
// src/components/player-stats/mc-stats-tabs/McStatsTabs.ts
/**
* # Stats tabs
* The tab row (`mc-tab-rail`) with LB / RB's glyphs over it. Where the tabs do not fit (a phone) the rail swipes sideways
* and the chosen tab is brought into view; a phone's Filters chip takes the right end of the same row. Each tab is a focus
* stop (`tab:<id>`).
*
* @element mc-stats-tabs
* @fires mc-player-stats - `{ type: "tab", tab }`; the Filters chip's `filter` event passes through.
*/
var McStatsTabs = class extends StatsElement {
	static styles = McStatsTabsStyles;
	static properties = {
		tabs: { attribute: false },
		selected: { type: String },
		glyph: { attribute: false },
		toggle: { attribute: false },
		mode: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.tabs = [];
		this.selected = "";
		this.glyph = void 0;
		this.toggle = null;
		this.mode = "wide";
	}
	updated(changed) {
		if (!changed.has("selected")) return;
		const scroll = this.renderRoot.querySelector(".scroll");
		const rail = this.renderRoot.querySelector("mc-tab-rail");
		if (scroll && rail) rail.revealSelected(scroll);
	}
	#activate = (event) => {
		const tab = ownedTabId(event, { tabs: this.tabs });
		if (tab !== null) this.emit({
			type: "tab",
			tab
		});
	};
	render() {
		return b`${this.glyph ? b`<div class="hint"><mc-glyph-hint .glyph=${this.glyph}></mc-glyph-hint></div>` : A}
      <div class="scroll">
        <mc-tab-rail
          style=${o({ "--tab-count": String(this.tabs.length) })}
          .tabs=${this.tabs}
          .selected=${this.selected}
          @mc-activate=${this.#activate}
        ></mc-tab-rail>
      </div>
      ${this.toggle ? b`<div
              class="toggle"
              style=${o({ "--mc-label-shift": `${glyphLabelShift(this.toggle.glyph)}px` })}
            >
              <mc-chip
                label=${this.toggle.label}
                ?selected=${this.toggle.selected}
                .stop=${this.toggle.key}
                .action=${this.toggle.action}
              ></mc-chip>
              <mc-glyph-hint .glyph=${this.toggle.glyph}></mc-glyph-hint>
            </div>` : A}`;
	}
};
// src/components/player-stats/mc-stats-tabs/mc-stats-tabs.ts
if (!customElements.get("mc-stats-tabs")) customElements.define("mc-stats-tabs", McStatsTabs);
// src/components/player-stats/mc-stats-chip-row/mc-stats-chip-row.styles.ts
var McStatsChipRowStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	TextClipStyles,
	StatsTypeStyles,
	i`
    :host {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    :host([swipe]) {
      flex-wrap: nowrap;
      overflow-x: auto;
      overflow-y: hidden;
      overscroll-behavior-x: contain;
      scrollbar-width: none;
    }
    :host([swipe])::-webkit-scrollbar {
      display: none;
    }
    .cell {
      position: relative;
      flex: none;
      max-width: 100%;
    }
    mc-chip {
      --chip-height: 44px;
      --chip-size: 18px;
      --chip-pad: 14px;
      --chip-on-fill: var(--mc-fill-red);
      --chip-on-color: var(--mc-text-paper);
      min-width: 56px;
    }
    :host([swipe]) mc-chip {
      --chip-size: 16px;
    }
  `
];
// src/components/player-stats/mc-stats-chip-row/McStatsChipRow.ts
/**
* # Chip row
* A row of chips (`mc-chip`): the filters, the Matchups views and toggles, "Hide hero cards". Each chip is a focus stop
* under its own key and says what its press means as one `mc-player-stats` event; a chip that is on is filled. A phone's
* row swipes sideways instead of wrapping.
*
* @element mc-stats-chip-row
* @prop chips - The chips, in order (`StatsChipModel`).
* @attr swipe - One swiping row.
* @fires mc-player-stats - The pressed chip's `action`.
*/
var McStatsChipRow = class extends StatsElement {
	static styles = McStatsChipRowStyles;
	static properties = {
		chips: { attribute: false },
		swipe: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.chips = [];
		this.swipe = false;
	}
	render() {
		return b`${c(this.chips, (chip) => chip.key, (chip) => b`<div class="cell" style=${o({ "--mc-label-shift": `${glyphLabelShift(chip.glyph)}px` })}>
          <mc-chip label=${chip.label} ?selected=${chip.selected} .stop=${chip.key} .action=${chip.action}></mc-chip>
          <mc-glyph-hint .glyph=${chip.glyph}></mc-glyph-hint>
        </div>`)}`;
	}
};
// src/components/player-stats/mc-stats-chip-row/mc-stats-chip-row.ts
if (!customElements.get("mc-stats-chip-row")) customElements.define("mc-stats-chip-row", McStatsChipRow);
// src/components/player-stats/mc-stats-share/mc-stats-share.styles.ts
var McStatsShareStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	TextClipStyles,
	StatsTypeStyles,
	i`
    :host {
      display: flex;
      flex-direction: column;
      gap: 6px;
      align-items: flex-start;
    }
    .line {
      font-size: var(--mc-small-12, 12px);
      line-height: 1.35;
      opacity: 0.8;
      max-width: 62ch;
    }
    .on {
      font-weight: 800;
      font-size: var(--mc-small-11, 11px);
      letter-spacing: 0.1em;
      text-transform: uppercase;
    }
  `
];
// src/components/player-stats/mc-stats-share/McStatsShare.ts
/**
* # Share my games
* Under Everyone's tabs: the "Share my games" chip and the one fixed line saying what is sent (never where the tabs were
* a moment ago, so a tap on a tab from habit cannot turn sharing on), or "Sharing on" once it is.
*
* @element mc-stats-share
* @prop input - Offer or on (`StatsShareInput`).
* @fires mc-player-stats - `{ type: "share" }`.
*/
var McStatsShare = class extends StatsElement {
	static styles = McStatsShareStyles;
	static properties = { input: { attribute: false } };
	constructor() {
		super();
		this.input = null;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		if (input.kind === "on") return b`<div class="on">${input.label}</div>`;
		return b`<mc-stats-chip-row .chips=${[input.chip]}></mc-stats-chip-row>
      <div class="line">${input.line}</div>`;
	}
};
// src/components/player-stats/mc-stats-share/mc-stats-share.ts
if (!customElements.get("mc-stats-share")) customElements.define("mc-stats-share", McStatsShare);
// src/components/player-stats/mc-stats-controls/mc-stats-controls.styles.ts
var McStatsControlsStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	TextClipStyles,
	StatsTypeStyles,
	i`
    :host {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    mc-stepper {
      --chip-on-fill: var(--mc-fill-red);
      --arrow-width: 78px;
    }
    :host([mode="phone"]) mc-stepper {
      --arrow-width: 64px;
    }
  `
];
// src/components/player-stats/mc-stats-controls/McStatsControls.ts
/**
* # Stats controls
* What sits between the tabs and the stats, in order: the filter chips, the Matchups chips, Share my games, a hero or
* villain stepper, "Hide hero cards". Each row is one of the small elements (a chip row, a stepper, the share line); this
* only stacks them.
*
* @element mc-stats-controls
* @prop rows - The rows, top to bottom (`StatsControlRow`).
* @fires mc-player-stats - Whatever a row's controls say.
*/
var McStatsControls = class extends StatsElement {
	static styles = McStatsControlsStyles;
	static properties = {
		rows: { attribute: false },
		mode: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.rows = [];
		this.mode = "wide";
	}
	#row(row) {
		switch (row.kind) {
			case "chips": return b`<mc-stats-chip-row .chips=${row.chips} ?swipe=${row.scroll}></mc-stats-chip-row>`;
			case "stepper": return b`<mc-stepper
          label=${row.label}
          prev-stop=${row.prevStop}
          next-stop=${row.nextStop}
          name-stop=${row.nameStop}
          .prevAction=${row.prevAction}
          .nextAction=${row.nextAction}
          .prevGlyph=${row.prevGlyph}
          .nextGlyph=${row.nextGlyph}
          ?several=${row.several}
        ></mc-stepper>`;
			case "share": return b`<mc-stats-share .input=${row.input}></mc-stats-share>`;
		}
	}
	render() {
		return b`${c(this.rows, (row) => row.id, (row) => this.#row(row))}`;
	}
};
// src/components/player-stats/mc-stats-controls/mc-stats-controls.ts
if (!customElements.get("mc-stats-controls")) customElements.define("mc-stats-controls", McStatsControls);
// src/components/player-stats/mc-stats-overview/mc-stats-overview.styles.ts
/**
* The Overview's tiles in a column grid: two across on a phone, four on a tablet, and on a wide screen with a favorite
* hero the hero stands tall at the left with the others stacked beside it, three across. A tile that would not fit
* beside it simply continues below.
*/
var McStatsOverviewStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	TextClipStyles,
	StatsTypeStyles,
	i`
    :host {
      display: block;
      container-type: inline-size;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      grid-auto-rows: auto;
      gap: 14px;
    }
    .grid > * {
      min-height: 92px;
    }
    .grid > [data-kind="record"] {
      grid-column: span 2;
      min-height: 128px;
    }
    .grid > [data-kind="split"],
    .grid > [data-kind="figures"] {
      grid-column: span 2;
      min-height: 96px;
    }
    .grid > [data-kind="figures"] {
      min-height: 118px;
    }
    .grid > [data-kind="portrait"] {
      min-height: 170px;
    }
    .grid > [data-kind="portrait"][layout="hero"] {
      grid-column: span 2;
      min-height: 132px;
    }
    @container (min-width: 600px) {
      .grid {
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }
      .grid > * {
        min-height: 100px;
      }
      .grid > [data-kind="record"] {
        min-height: 150px;
      }
      .grid > [data-kind="split"],
      .grid > [data-kind="figures"] {
        grid-column: span 1;
        min-height: 150px;
      }
      .grid > [data-kind="portrait"] {
        min-height: 230px;
      }
      .grid > [data-kind="portrait"][layout="hero"] {
        min-height: 150px;
      }
    }
    /* A tablet's four columns are narrow for the figures: they take two. */
    @container (min-width: 600px) and (max-width: 959px) {
      .grid > [data-kind="figures"] {
        grid-column: span 2;
      }
    }
    @container (min-width: 960px) {
      .grid.showcase {
        grid-template-columns: clamp(300px, 30%, 440px) repeat(3, minmax(0, 1fr));
      }
      .grid.showcase > [data-kind="portrait"][layout="hero"] {
        grid-column: 1;
        grid-row: 1 / span 3;
        min-height: 0;
        /* Stands tall as a card does: its rows grow to hold it, and the tiles beside it share them. */
        aspect-ratio: 63 / 88;
      }
      .grid.showcase > [data-kind="record"] {
        grid-column: span 2;
      }
    }
  `
];
// src/components/player-stats/mc-stats-overview/McStatsOverview.ts
/**
* # Stats Overview
* The first tab: the record, how you lose, the figures of each game, the favorite hero and villain and the small facts, as
* tiles of a column grid (`tile:<id>` focus stops, nothing to press). Which tile stands where is CSS: the favorite hero
* stands tall at the left on a wide screen, a banner on a narrow one.
*
* @element mc-stats-overview
* @prop tiles - The tiles in order (`StatsTileModel`).
*/
var McStatsOverview = class extends StatsElement {
	static styles = McStatsOverviewStyles;
	static properties = { tiles: { attribute: false } };
	constructor() {
		super();
		this.tiles = [];
	}
	#tile(tile) {
		const stop = `tile:${tile.id}`;
		switch (tile.kind) {
			case "record": return b`<mc-stat-tile
          variant="record"
          data-kind="record"
          .stop=${stop}
          .label=${tile.caption}
          .record=${tile.record}
          .rate=${tile.rate}
          .fraction=${tile.fraction}
          .detail=${tile.detail}
        ></mc-stat-tile>`;
			case "split": return b`<mc-stat-tile
          variant="split"
          data-kind="split"
          .stop=${stop}
          .label=${tile.label}
          .parts=${tile.parts}
          .summary=${tile.summary}
          .detail=${tile.detail}
        ></mc-stat-tile>`;
			case "figures": return b`<mc-stat-tile
          variant="figures"
          data-kind="figures"
          .stop=${stop}
          .label=${tile.label}
          .lines=${tile.lines}
        ></mc-stat-tile>`;
			case "portrait": return b`<mc-stat-tile
          variant="portrait"
          data-kind="portrait"
          .stop=${stop}
          .layout=${tile.hero ? "hero" : "stack"}
          .label=${tile.label}
          .name=${tile.name}
          .detail=${tile.detail}
          .extra=${tile.extra}
          .picture=${tile.picture}
        ></mc-stat-tile>`;
			case "small": return b`<mc-stat-tile
          variant="small"
          data-kind="small"
          .stop=${stop}
          .label=${tile.label}
          .value=${tile.value}
          .detail=${tile.detail}
        ></mc-stat-tile>`;
		}
	}
	render() {
		const showcase = this.tiles.some((tile) => tile.kind === "portrait" && tile.hero);
		return b`<div class=${showcase ? "grid showcase" : "grid"}>
      ${c(this.tiles, (tile) => tile.id, (tile) => this.#tile(tile))}
    </div>`;
	}
};
// src/components/player-stats/mc-stats-overview/mc-stats-overview.ts
if (!customElements.get("mc-stats-overview")) customElements.define("mc-stats-overview", McStatsOverview);
// src/components/player-stats/mc-stats-note/mc-stats-note.styles.ts
var McStatsNoteStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	TextClipStyles,
	StatsTypeStyles,
	i`
    :host {
      padding: 8px 4px;
      font-size: var(--mc-small-11, 11px);
      font-weight: 700;
      letter-spacing: 0.06em;
      opacity: 0.7;
      line-height: 1.35;
    }
  `
];
// src/components/player-stats/mc-stats-note/McStatsNote.ts
/**
* # Stats note
* A line of small print between the rows: why a tab is empty, that older games are being read, what a filter does not
* apply to. Words only, written as given.
*
* @element mc-stats-note
* @attr text - The note's words.
*/
var McStatsNote = class extends i$1 {
	static styles = McStatsNoteStyles;
	static properties = { text: { type: String } };
	constructor() {
		super();
		this.text = "";
	}
	render() {
		return b`<span>${this.text}</span>`;
	}
};
// src/components/player-stats/mc-stats-note/mc-stats-note.ts
if (!customElements.get("mc-stats-note")) customElements.define("mc-stats-note", McStatsNote);
// src/components/player-stats/mc-stats-row/mc-stats-row.styles.ts
var McStatsRowStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	TextClipStyles,
	StatsTypeStyles,
	i`
    :host {
      display: block;
      background: var(--mc-fill-parchment);
      border: 2px solid var(--mc-line-ink);
      outline: none;
    }
    :host([linked]) {
      cursor: pointer;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
      -webkit-tap-highlight-color: transparent;
    }
    :host([highlight]) {
      background: var(--mc-fill-ink);
      color: var(--mc-text-paper);
    }
    .row {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 10px;
      padding: 5px 12px 5px 6px;
      min-height: 58px;
    }
    :host(:not([has-card])) .row {
      grid-template-columns: minmax(0, 1fr);
      padding-left: 12px;
    }
    .thumb {
      align-self: stretch;
      aspect-ratio: 63 / 88;
      min-height: 46px;
    }
    .main {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: start;
      column-gap: 12px;
      row-gap: 2px;
      min-width: 0;
      padding-top: 3px;
    }
    .label {
      font-size: 15px;
      font-weight: 800;
      line-height: 1.2;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .value {
      max-width: 14em;
      font-size: 15px;
      font-weight: 800;
      line-height: 1.2;
      text-align: right;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .detail {
      grid-column: 1 / -1;
      font-size: 12px;
      line-height: 1.3;
      opacity: 0.75;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      overflow: hidden;
    }
    :host([highlight]) .detail {
      opacity: 0.85;
    }
    .loss {
      grid-column: 1 / -1;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 10px;
      margin-top: 4px;
    }
    .loss mc-segment-bar {
      flex: 0 0 min(30%, 220px);
      min-width: 120px;
    }
    .legend {
      flex: 1 1 160px;
      min-width: 0;
      font-size: 12px;
      opacity: 0.85;
    }
    .link {
      grid-column: 1 / -1;
      justify-self: end;
      font-size: 12px;
      font-weight: 800;
      text-decoration: underline;
      text-underline-offset: 3px;
    }
  `
];
// src/components/player-stats/mc-stats-row/McStatsRow.ts
/**
* # Stats row
* One boxed fact of a list tab: its label and figure, a line under it, a picture of its card (a mouse over it opens the
* card popover), a small bar of why its games were lost, and a "View game" link when it comes from one game. The row is one
* focus stop, `row:<id>`: a tap opens the game when it names one; a hold, or the route's Inspect, opens its card; the
* route's Enter does what a tap does, and on a card row with no game it inspects the card.
*
* @element mc-stats-row
* @prop row - The row (`StatsRowModel`).
* @fires mc-pressed - A tap: `{ type: "open-game", gameId }`; a hold: `{ type: "card", cardId }`.
*/
var McStatsRow = class extends McPress {
	static styles = McStatsRowStyles;
	static properties = {
		...McPress.properties,
		row: { attribute: false },
		highlight: {
			type: Boolean,
			reflect: true
		},
		linked: {
			type: Boolean,
			reflect: true
		},
		hasCard: {
			type: Boolean,
			reflect: true,
			attribute: "has-card"
		}
	};
	constructor() {
		super();
		this.row = null;
		this.highlight = false;
		this.linked = false;
		this.hasCard = false;
	}
	willUpdate(changed) {
		if (!changed.has("row")) return;
		const row = this.row;
		this.highlight = row?.highlight ?? false;
		this.linked = row?.gameId != null;
		this.hasCard = row?.cardId != null && row.picture !== null;
		this.action = row?.gameId != null ? {
			type: "open-game",
			gameId: row.gameId
		} : null;
		this.holdAction = row?.cardId != null ? {
			type: "card",
			cardId: row.cardId
		} : null;
	}
	/** The route's Enter: what a tap does, and on a card row with no game, Inspect. */
	click() {
		if (this.row?.gameId != null) this.press();
		else if (this.row?.cardId != null) this.inspect();
	}
	render() {
		const row = this.row;
		if (!row) return A;
		return b`<div class="row">
      ${row.cardId !== null && row.picture ? b`<mc-picture-tile
              class="thumb"
              card-id=${row.cardId}
              .picture=${row.picture}
              ground="parchment"
            ></mc-picture-tile>` : A}
      <div class="main">
        <span class="label" title=${row.label}>${row.label}</span>
        <span class="value">${row.value}</span>
        ${row.detail ? b`<span class="detail">${row.detail}</span>` : A}
        ${row.losses.length > 0 ? b`<div class="loss">
                <mc-segment-bar .parts=${row.losses} .summary=${row.lossSummary} .height=${12}></mc-segment-bar>
                <span class="legend">${row.lossLegend}</span>
              </div>` : A}
        ${row.gameId !== null ? b`<span class="link">${row.linkLabel}</span>` : A}
      </div>
    </div>`;
	}
};
// src/components/player-stats/mc-stats-row/mc-stats-row.ts
if (!customElements.get("mc-stats-row")) customElements.define("mc-stats-row", McStatsRow);
// src/components/player-stats/mc-stats-aspects-donut/mc-stats-aspects-donut.styles.ts
var McStatsAspectsDonutStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	TextClipStyles,
	StatsTypeStyles,
	i`
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 16px 28px;
      padding: 12px 8px 8px;
    }
    mc-donut-chart {
      flex: none;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 8px;
      min-width: 0;
      flex: 1 1 260px;
    }
    li {
      display: grid;
      grid-template-columns: 18px minmax(86px, 124px) minmax(0, 1fr);
      align-items: center;
      gap: 10px;
    }
    .swatch {
      width: 18px;
      height: 18px;
      background: var(--swatch);
      border: 2px solid var(--mc-line-ink);
    }
    .name {
      font-size: var(--mc-small-11, 11px);
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
    }
    .text {
      font-size: 12px;
      opacity: 0.85;
    }
  `
];
// src/components/player-stats/mc-stats-aspects-donut/McStatsAspectsDonut.ts
/**
* # Aspects donut
* The Aspects tab's ring: each aspect's share of your games in its stamp colour (`mc-donut-chart`), and beside it a legend
* that names every aspect with its share, games and win rate in words, so a share is never told by colour alone.
*
* @element mc-stats-aspects-donut
* @prop shares - The aspects, most played first (`StatsAspectShare`).
*/
var McStatsAspectsDonut = class extends i$1 {
	static styles = McStatsAspectsDonutStyles;
	static properties = {
		chartKey: {
			type: String,
			attribute: "chart-key"
		},
		caption: { type: String },
		shares: { attribute: false }
	};
	constructor() {
		super();
		this.chartKey = "";
		this.caption = "";
		this.shares = [];
	}
	render() {
		return b`<mc-donut-chart
        chart-key=${this.chartKey}
        center=${this.caption}
        .size=${156}
        .thickness=${32}
        .slices=${this.shares.map((share) => ({
			value: share.games,
			color: share.fill
		}))}
      ></mc-donut-chart>
      <ul>
        ${c(this.shares, (share) => share.aspect, (share) => b`<li>
              <span class="swatch" style=${o({ "--swatch": share.fill })}></span>
              <span class="name">${share.label}</span>
              <span class="text">${share.text}</span>
            </li>`)}
      </ul>`;
	}
};
// src/components/player-stats/mc-stats-aspects-donut/mc-stats-aspects-donut.ts
if (!customElements.get("mc-stats-aspects-donut")) customElements.define("mc-stats-aspects-donut", McStatsAspectsDonut);
// src/components/player-stats/mc-stats-aspect-stamps/mc-stats-aspect-stamps.styles.ts
var McStatsAspectStampsStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	TextClipStyles,
	StatsTypeStyles,
	i`
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 18px;
      padding: 6px 0;
    }
    .caption {
      margin-right: 4px;
    }
    .entry {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .stamp {
      padding: 5px 8px;
      background: var(--stamp-fill);
      color: var(--stamp-ink);
      border: 2px solid var(--mc-line-ink);
      font-size: var(--mc-small-11, 11px);
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .detail {
      font-size: 12px;
      opacity: 0.85;
    }
    /* One aspect to a line on a narrow screen. */
    @container (max-width: 600px) {
      :host {
        flex-direction: column;
        align-items: flex-start;
      }
    }
  `
];
// src/components/player-stats/mc-stats-aspect-stamps/McStatsAspectStamps.ts
/**
* # Aspect stamps
* The aspects a hero has been played with, each as its colour stamp with its name on it and, beside it, what you did with
* it ("5 games · 3 won"). The word is on the stamp, so the aspect is never told by colour alone.
*
* @element mc-stats-aspect-stamps
* @attr caption - "ASPECTS".
* @prop aspects - The stamps (`StatsAspectStamp`).
*/
var McStatsAspectStamps = class extends i$1 {
	static styles = McStatsAspectStampsStyles;
	static properties = {
		caption: { type: String },
		aspects: { attribute: false }
	};
	constructor() {
		super();
		this.caption = "";
		this.aspects = [];
	}
	render() {
		return b`<span class="caption">${this.caption}</span> ${c(this.aspects, (entry) => entry.aspect, (entry) => b`<span class="entry">
            <span class="stamp" style=${o({
			"--stamp-fill": entry.fill,
			"--stamp-ink": entry.ink
		})}
              >${entry.label}</span
            >
            <span class="detail">${entry.detail}</span>
          </span>`)}`;
	}
};
// src/components/player-stats/mc-stats-aspect-stamps/mc-stats-aspect-stamps.ts
if (!customElements.get("mc-stats-aspect-stamps")) customElements.define("mc-stats-aspect-stamps", McStatsAspectStamps);
// src/components/player-stats/mc-stats-card/mc-stats-card.styles.ts
var McStatsCardStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	TextClipStyles,
	StatsTypeStyles,
	i`
    :host {
      display: block;
      width: var(--card-width, 118px);
      cursor: pointer;
      outline: none;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
      -webkit-tap-highlight-color: transparent;
    }
    mc-picture-tile {
      display: block;
      aspect-ratio: 63 / 88;
    }
    .value {
      margin-top: 6px;
      font-size: 14px;
      font-weight: 800;
      line-height: 1.2;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .detail {
      font-size: 11px;
      line-height: 1.3;
      opacity: 0.75;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      overflow: hidden;
    }
  `
];
// src/components/player-stats/mc-stats-card/McStatsCard.ts
/**
* # Stats card
* A card the stats name, as its picture with what you did with it under it (how many times, in how many games). A mouse
* over the picture opens the card popover; a tap does nothing (it is a picture to read, not a button); a hold, the route's
* Inspect and Enter open the card in Inspect.
*
* @element mc-stats-card
* @prop card - The card (`StatsCardModel`).
* @fires mc-pressed - A hold or Inspect: `{ type: "card", cardId }`.
*/
var McStatsCard = class extends McPress {
	static styles = McStatsCardStyles;
	static properties = {
		...McPress.properties,
		card: { attribute: false }
	};
	constructor() {
		super();
		this.card = null;
	}
	willUpdate(changed) {
		if (!changed.has("card")) return;
		this.stop = this.card?.key ?? "";
		this.holdAction = this.card ? {
			type: "card",
			cardId: this.card.cardId
		} : null;
	}
	/** The route's Enter: a card's one action is Inspect. */
	click() {
		this.inspect();
	}
	render() {
		const card = this.card;
		if (!card) return A;
		return b`<mc-picture-tile card-id=${card.cardId} .picture=${card.picture ?? { src: null }}></mc-picture-tile>
      <div class="value">${card.value}</div>
      <div class="detail">${card.detail}</div>`;
	}
};
// src/components/player-stats/mc-stats-card/mc-stats-card.ts
if (!customElements.get("mc-stats-card")) customElements.define("mc-stats-card", McStatsCard);
// src/components/player-stats/mc-stats-matchup-shelf/mc-stats-matchup-shelf.styles.ts
var McStatsMatchupShelfStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	TextClipStyles,
	StatsTypeStyles,
	i`
    :host {
      display: block;
      background: var(--mc-fill-parchment);
      border: 2px solid var(--mc-line-ink);
      cursor: pointer;
      outline: none;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
      -webkit-tap-highlight-color: transparent;
    }
    .shelf {
      display: grid;
      grid-template-columns: 64px minmax(0, 1fr);
      gap: 8px 10px;
      align-items: center;
      padding: 6px 10px 6px 6px;
      min-height: 80px;
    }
    .thumb {
      width: 64px;
      height: 64px;
      grid-row: span 2;
    }
    .who {
      min-width: 0;
    }
    .name {
      font-family: var(--mc-font-display);
      font-size: 18px;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      line-height: 1.1;
    }
    .summary {
      font-size: 12px;
      opacity: 0.85;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .long {
      display: none;
    }
    .detail {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      min-width: 0;
    }
    .bars {
      flex: 1;
      min-width: 0;
      display: grid;
      gap: 6px;
    }
    .pips {
      display: none;
      flex-wrap: wrap;
      gap: 3px;
    }
    .pip {
      width: 12px;
      height: 12px;
      flex: none;
    }
    .pip[data-kind="tier"] {
      background: var(--pip);
    }
    .pip[data-kind="unplayed"] {
      background: var(--mc-fill-paper);
    }
    .pip[data-kind="played"] {
      border: 2px solid var(--mc-line-ink);
    }
    .badge {
      display: none;
      flex: none;
      min-width: 92px;
      padding: 8px 6px;
      text-align: center;
      background: var(--badge);
      color: var(--badge-ink);
      border: 2px solid var(--mc-line-ink);
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
    }
    @container (min-width: 640px) {
      .shelf {
        grid-template-columns: 64px 230px minmax(0, 1fr);
      }
      .thumb {
        grid-row: auto;
      }
      .long {
        display: block;
      }
      .short {
        display: none;
      }
      .pips {
        display: flex;
      }
      .badge {
        display: block;
      }
    }
  `
];
// src/components/player-stats/mc-stats-matchup-shelf/McStatsMatchupShelf.ts
/**
* # Matchups shelf
* One villain in the Shelves view: its picture and record, a bar of its wins by tier, one pip per hero (wins first, then
* played, then not played) and a badge naming the hardest tier beaten. A press opens the Focus view on that villain (the
* focus stop is `row:shelf:<row>`). The pictures open the card popover.
*
* @element mc-stats-matchup-shelf
* @prop shelf - The shelf (`StatsShelfModel`).
* @fires mc-pressed - `{ type: "open-focus", row }`.
*/
var McStatsMatchupShelf = class extends McPress {
	static styles = McStatsMatchupShelfStyles;
	static properties = {
		...McPress.properties,
		shelf: { attribute: false }
	};
	constructor() {
		super();
		this.shelf = null;
	}
	willUpdate(changed) {
		if (!changed.has("shelf")) return;
		this.stop = this.shelf ? `row:shelf:${this.shelf.row}` : "";
		this.action = this.shelf ? {
			type: "open-focus",
			row: this.shelf.row
		} : null;
	}
	render() {
		const shelf = this.shelf;
		if (!shelf) return A;
		return b`<div class="shelf">
      <mc-picture-tile
        class="thumb"
        card-id=${shelf.cardId ?? ""}
        .picture=${shelf.picture ?? { src: null }}
        ground="parchment"
      ></mc-picture-tile>
      <div class="who">
        <mc-stats-credited class="name" label=${shelf.name.toUpperCase()}></mc-stats-credited>
        <div class="summary"><span class="long">${shelf.summary}</span><span class="short">${shelf.short}</span></div>
      </div>
      <div class="detail">
        <div class="bars">
          <mc-segment-bar
            .parts=${shelf.bar}
            .total=${shelf.total}
            .summary=${shelf.barSummary}
            .height=${12}
          ></mc-segment-bar>
          <div class="pips">
            ${shelf.pips.map((pip) => b`<span class="pip" data-kind=${pip.kind} style=${o({ "--pip": pip.color })}></span>`)}
          </div>
        </div>
        ${shelf.best ? b`<div class="badge" style=${o({
			"--badge": shelf.bestColor,
			"--badge-ink": shelf.bestInk
		})}>
                ${shelf.best}
              </div>` : A}
      </div>
    </div>`;
	}
};
// src/components/player-stats/mc-stats-matchup-shelf/mc-stats-matchup-shelf.ts
if (!customElements.get("mc-stats-matchup-shelf")) customElements.define("mc-stats-matchup-shelf", McStatsMatchupShelf);
// src/components/player-stats/shared/StatsTileBase.ts
/**
* The base of the Overview's tile elements: a boxed fact that is a focus stop with nothing to press (a pad or keyboard
* walks every tile). `stop` is the tile's key (`tile:record`), set on the host as `data-stop` so the focus route finds it.
*/
var StatsTileBase = class extends i$1 {
	static properties = { stop: {
		type: String,
		reflect: true,
		attribute: "data-stop"
	} };
	constructor() {
		super();
		this.stop = "";
	}
	connectedCallback() {
		super.connectedCallback();
		if (!this.hasAttribute("tabindex")) this.setAttribute("tabindex", "-1");
	}
};
// src/components/player-stats/mc-stats-matchup-tile/mc-stats-matchup-tile.styles.ts
var McStatsMatchupTileStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	TextClipStyles,
	StatsTypeStyles,
	i`
    :host {
      display: block;
      width: var(--tile-width, 112px);
      background: var(--mc-fill-parchment);
      outline: none;
      padding: 2px;
    }
    :host([look="won"]),
    :host([look="played"]) {
      border: 2px solid var(--mc-line-ink);
      padding: 0;
    }
    .art {
      position: relative;
      height: calc(var(--tile-width, 112px) * 0.78);
    }
    mc-picture-tile {
      display: block;
      height: 100%;
    }
    /* Pairings not beaten stay in view but stand back, so the wins read first. */
    :host([look="played"]) .art::after,
    :host([look="unplayed"]) .art::after {
      content: "";
      position: absolute;
      inset: 0;
      background: var(--mc-fill-parchment);
      opacity: 0.65;
      pointer-events: none;
    }
    :host([look="played"]) .art::after {
      opacity: 0.25;
    }
    .ribbon {
      height: 20px;
      display: grid;
      place-items: center;
      padding: 0 3px;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      white-space: nowrap;
      overflow: hidden;
    }
    :host([look="won"]) .ribbon {
      background: var(--tile-color);
      color: var(--tile-ink);
    }
    :host([look="played"]) .ribbon {
      border-top: 2px solid var(--mc-line-ink);
    }
    :host([look="unplayed"]) .ribbon {
      opacity: 0.7;
    }
    mc-stats-credited {
      padding: 3px 3px 2px;
      font-size: 11px;
      line-height: 1.2;
      text-align: center;
      min-height: 30px;
    }
  `
];
// src/components/player-stats/mc-stats-matchup-tile/McStatsMatchupTile.ts
/**
* # Matchups tile
* One hero's or modular set's tile in the Focus view: its picture, a ribbon saying what you did against the villain
* (the tier beaten, "Tried", "Not played": always in words) and its name. A pairing not beaten stands back, so the wins
* read first. A focus stop with nothing to press (`tile:<column>`); the picture opens the card popover.
*
* @element mc-stats-matchup-tile
* @prop tile - The tile (`StatsMatchupTileModel`).
*/
var McStatsMatchupTile = class extends StatsTileBase {
	static styles = McStatsMatchupTileStyles;
	static properties = {
		...StatsTileBase.properties,
		tile: { attribute: false },
		look: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.tile = null;
		this.look = "unplayed";
	}
	willUpdate(changed) {
		if (!changed.has("tile")) return;
		this.stop = this.tile ? `tile:${this.tile.column}` : "";
		this.look = this.tile?.look ?? "unplayed";
	}
	render() {
		const tile = this.tile;
		if (!tile) return A;
		return b`<div class="art">
        <mc-picture-tile
          card-id=${tile.cardId ?? ""}
          .picture=${tile.picture ?? { src: null }}
          .frame=${0}
          ground="parchment"
        ></mc-picture-tile>
      </div>
      <div class="ribbon" style=${o({
			"--tile-color": tile.color,
			"--tile-ink": tile.ink
		})}>${tile.ribbon}</div>
      <mc-stats-credited label=${tile.name} .lines=${2}></mc-stats-credited>`;
	}
};
// src/components/player-stats/mc-stats-matchup-tile/mc-stats-matchup-tile.ts
if (!customElements.get("mc-stats-matchup-tile")) customElements.define("mc-stats-matchup-tile", McStatsMatchupTile);
// src/components/player-stats/mc-stats-list/mc-stats-list.styles.ts
var McStatsListStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	TextClipStyles,
	StatsTypeStyles,
	i`
    :host {
      display: block;
      min-height: 0;
      min-width: 0;
      container-type: inline-size;
    }
    /* The list scrolls natively; each tab keeps its own place. */
    .scroller {
      height: 100%;
      overflow-y: auto;
      overflow-x: clip;
      overscroll-behavior: contain;
      -webkit-overflow-scrolling: touch;
      padding: 0 8px 12px 0;
      outline: none;
      scrollbar-width: thin;
      scrollbar-color: color-mix(in srgb, var(--mc-fill-ink) 60%, transparent)
        color-mix(in srgb, var(--mc-fill-ink) 12%, transparent);
    }
    .blocks {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    mc-section-heading {
      margin-top: 8px;
    }
    .strip {
      display: flex;
      flex-wrap: wrap;
      gap: 14px 12px;
      padding-bottom: 6px;
    }
    .strip.tiles {
      gap: 8px;
    }
    mc-stats-card {
      --card-width: 118px;
    }
    mc-stats-matchup-tile {
      --tile-width: 112px;
    }
    @container (max-width: 520px) {
      mc-stats-card {
        --card-width: 100px;
      }
      mc-stats-matchup-tile {
        --tile-width: 82px;
      }
    }
  `
];
// src/components/player-stats/mc-stats-list/McStatsList.ts
/**
* # Stats list
* One tab's content as a natively scrolling column of blocks: the Overview's tiles, headings, notes, stat rows, the
* Aspects donut, strips of card pictures, and the Matchups key, shelves and tiles. Each block kind is its own element; this
* only stacks them. Each tab (each hero on Cards by hero, each Matchups view) keeps its own place: the scroll is kept under
* the `scrollKey` (the shared `ScrollRegionController`) and put back when the key comes round again.
*
* @element mc-stats-list
* @prop blocks - The blocks in order (`StatsBlock`).
* @attr scroll-key - The tab's scroll name.
* @fires mc-player-stats - A row's, card's or shelf's press, passed up from the element that raised it.
*/
var McStatsList = class extends StatsElement {
	static styles = McStatsListStyles;
	static properties = {
		blocks: { attribute: false },
		scrollKey: {
			type: String,
			attribute: "scroll-key"
		}
	};
	/** Each tab's (each hero's) place, under its scroll key: this list's own memory, kept as long as the list is. */
	#memory = new ScrollMemory();
	constructor() {
		super();
		this.blocks = [];
		this.scrollKey = "";
		new ScrollRegionController(this, {
			scroller: () => this.scroller,
			key: () => this.scrollKey,
			memory: () => this.#memory,
			rendered: () => this.emitRendered()
		});
	}
	/** The scrolling column: the pad's stick and paging move it. */
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	#block(block) {
		switch (block.kind) {
			case "tiles": return b`<mc-stats-overview .tiles=${block.tiles}></mc-stats-overview>`;
			case "heading": return b`<mc-section-heading label=${block.title}></mc-section-heading>`;
			case "note": return b`<mc-stats-note .text=${block.text}></mc-stats-note>`;
			case "stat": return b`<mc-stats-row .stop=${`row:${block.id}`} .row=${block.row}></mc-stats-row>`;
			case "donut": return b`<mc-stats-aspects-donut
          chart-key=${block.chartKey}
          caption=${block.caption}
          .shares=${block.shares}
        ></mc-stats-aspects-donut>`;
			case "aspects": return b`<mc-stats-aspect-stamps
          caption=${block.caption}
          .aspects=${block.aspects}
        ></mc-stats-aspect-stamps>`;
			case "cards": return b`<div class="strip">
          ${c(block.cards, (card) => card.key, (card) => b`<mc-stats-card .card=${card}></mc-stats-card>`)}
        </div>`;
			case "legend": return b`<mc-stats-matchup-legend .entries=${block.entries}></mc-stats-matchup-legend>`;
			case "shelf": return b`<mc-stats-matchup-shelf .shelf=${block.shelf}></mc-stats-matchup-shelf>`;
			case "matchup-tiles": return b`<div class="strip tiles">
          ${c(block.tiles, (tile) => tile.column, (tile) => b`<mc-stats-matchup-tile .tile=${tile}></mc-stats-matchup-tile>`)}
        </div>`;
		}
	}
	render() {
		return b`<div class="scroller" data-key="list">
      <div class="blocks">
        ${c(this.blocks, (block) => block.id, (block) => this.#block(block))}
      </div>
    </div>`;
	}
};
// src/components/player-stats/mc-stats-list/mc-stats-list.ts
if (!customElements.get("mc-stats-list")) customElements.define("mc-stats-list", McStatsList);
// src/components/player-stats/mc-stats-side-row/mc-stats-side-row.styles.ts
var McStatsSideRowStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	TextClipStyles,
	StatsTypeStyles,
	i`
    :host {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      min-height: 46px;
      padding: 0 12px;
      background: var(--mc-fill-parchment);
      border: 2px solid var(--mc-line-ink);
      cursor: pointer;
      outline: none;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
      -webkit-tap-highlight-color: transparent;
    }
    :host([selected]) {
      background: var(--mc-fill-red);
      color: var(--mc-text-paper);
    }
    .name {
      min-width: 0;
      font-weight: 800;
      font-size: 14px;
    }
    .score {
      flex: none;
      font-size: 12px;
      font-weight: 700;
      opacity: 0.85;
    }
  `
];
// src/components/player-stats/mc-stats-side-row/McStatsSideRow.ts
/**
* # Side-list row
* One villain in the Focus view's list, with its score; the one shown is filled (and says so to a screen reader). A press
* shows that villain's tiles (focus stop `side:<row>`).
*
* @element mc-stats-side-row
* @prop model - The row (`StatsSideRowModel`).
* @fires mc-pressed - `{ type: "focus-row", row }`.
*/
var McStatsSideRow = class extends McPress {
	static styles = McStatsSideRowStyles;
	static properties = {
		...McPress.properties,
		model: { attribute: false },
		selected: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.selected = false;
	}
	willUpdate(changed) {
		if (!changed.has("model")) return;
		this.stop = this.model ? `side:${this.model.row}` : "";
		this.selected = this.model?.selected ?? false;
		this.action = this.model ? {
			type: "focus-row",
			row: this.model.row
		} : null;
	}
	/** The shown villain is a pressed toggle: the one accessible state comes from here, never a hand-set attribute. */
	semantics() {
		return {
			role: "button",
			pressed: this.selected
		};
	}
	render() {
		const model = this.model;
		if (!model) return A;
		return b`<span class="name">${model.name}</span><span class="score">${model.score}</span>`;
	}
};
// src/components/player-stats/mc-stats-side-row/mc-stats-side-row.ts
if (!customElements.get("mc-stats-side-row")) customElements.define("mc-stats-side-row", McStatsSideRow);
// src/components/player-stats/mc-stats-matchup-side/mc-stats-matchup-side.styles.ts
var McStatsMatchupSideStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	TextClipStyles,
	StatsTypeStyles,
	i`
    :host {
      display: block;
      width: 240px;
      min-height: 0;
      overflow-y: auto;
      overflow-x: clip;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      scrollbar-color: color-mix(in srgb, var(--mc-fill-ink) 60%, transparent)
        color-mix(in srgb, var(--mc-fill-ink) 12%, transparent);
    }
    .rows {
      display: grid;
      gap: 0;
      padding-right: 6px;
    }
    mc-stats-side-row + mc-stats-side-row {
      margin-top: -2px;
    }
  `
];
// src/components/player-stats/mc-stats-matchup-side/McStatsMatchupSide.ts
/**
* # Focus view's side list
* Every villain of the grid in a list of its own, the one shown filled. It scrolls natively and keeps the selected row in
* view when the selection moves. Each row is a focus stop (`side:<row>`).
*
* @element mc-stats-matchup-side
* @prop rows - The villains, in grid order (`StatsSideRowModel`).
* @fires mc-player-stats - `{ type: "focus-row", row }`.
*/
var McStatsMatchupSide = class extends StatsElement {
	static styles = McStatsMatchupSideStyles;
	static properties = { rows: { attribute: false } };
	constructor() {
		super();
		this.rows = [];
	}
	updated() {
		const chosen = this.renderRoot.querySelector("mc-stats-side-row[selected]");
		if (!chosen) return;
		const top = chosen.offsetTop - this.offsetTop;
		if (top < this.scrollTop) this.scrollTop = top;
		else if (top + chosen.offsetHeight > this.scrollTop + this.clientHeight) this.scrollTop = top + chosen.offsetHeight - this.clientHeight;
	}
	render() {
		return b`<div class="rows">
      ${c(this.rows, (row) => row.row, (row) => b`<mc-stats-side-row .model=${row}></mc-stats-side-row>`)}
    </div>`;
	}
};
// src/components/player-stats/mc-stats-matchup-side/mc-stats-matchup-side.ts
if (!customElements.get("mc-stats-matchup-side")) customElements.define("mc-stats-matchup-side", McStatsMatchupSide);
// src/dom/tap-target.controller.ts
/**
* A tap (never the lift that ends a swipe) on an element the host draws only sometimes or replaces, as a reactive controller:
* exactly one `onTap` listener sits on the element `target()` names now, whichever render drew it. It is bound after any
* update that changed the element (a grid that first rendered empty and got data later, one drawn again), taken off when the
* host leaves the page and put back, on the element then drawn, when it returns.
*/
var TapTarget = class {
	#host;
	#target;
	#handler;
	#bound = null;
	#off = null;
	constructor(host, target, handler) {
		this.#host = host;
		this.#target = target;
		this.#handler = handler;
		host.addController(this);
	}
	hostConnected() {
		if (this.#host.hasUpdated) this.#sync();
	}
	hostUpdated() {
		this.#sync();
	}
	hostDisconnected() {
		this.#off?.();
		this.#off = null;
		this.#bound = null;
	}
	#sync() {
		const element = this.#host.isConnected ? this.#target() : null;
		if (element === this.#bound) return;
		this.#off?.();
		this.#off = null;
		this.#bound = element;
		if (element) this.#off = onTap(element, this.#handler);
	}
};
// src/components/player-stats/mc-stats-matchup-head/mc-stats-matchup-head.styles.ts
var McStatsMatchupHeadStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	TextClipStyles,
	StatsTypeStyles,
	i`
    :host {
      display: flex;
      min-width: 0;
      min-height: 0;
      background: var(--mc-fill-paper);
      font-size: 13px;
      line-height: 1.2;
      overflow: hidden;
    }
    :host([cursor]) {
      background: var(--mc-fill-parchment);
    }
    .name {
      min-width: 0;
    }
    /* Heat grid. A row's name reads across, ending against the cells; a column's stands on end, reading up. */
    :host([axis="row"][kind="heat"]) {
      align-items: center;
      justify-content: flex-end;
      padding: 0 8px 0 4px;
      text-align: right;
    }
    :host([axis="column"][kind="heat"]) {
      align-items: flex-start;
      justify-content: center;
      padding: 4px 0;
    }
    :host([axis="column"][kind="heat"]) .name {
      writing-mode: vertical-rl;
      transform: rotate(180deg);
      max-height: 100%;
    }
    /* Stamp grid. A row leads with its picture; a column's picture stands over its name. */
    :host([axis="row"][kind="stamps"]) {
      align-items: center;
      gap: 6px;
      padding: 4px 6px 4px 2px;
      font-size: 11px;
    }
    :host([axis="column"][kind="stamps"]) {
      flex-direction: column;
      align-items: stretch;
      gap: 3px;
      padding: 2px 3px;
      font-size: 11px;
      text-align: center;
    }
    mc-picture-tile {
      flex: none;
    }
    :host([axis="row"][kind="stamps"]) mc-picture-tile {
      align-self: stretch;
      width: 52px;
    }
    :host([axis="column"][kind="stamps"]) mc-picture-tile {
      flex: 1 1 0;
      min-height: 30px;
    }
    :host([axis="column"][kind="stamps"]) .name {
      flex: none;
      min-height: 26px;
    }
    @container (max-width: 520px) {
      :host([axis="row"][kind="stamps"]) {
        flex-direction: column;
        align-items: stretch;
        gap: 2px;
        padding: 2px 4px;
      }
      :host([axis="row"][kind="stamps"]) mc-picture-tile {
        width: auto;
        flex: none;
        height: 24px;
      }
    }
  `
];
// src/components/player-stats/mc-stats-matchup-head/McStatsMatchupHead.ts
/**
* # Matchups grid header
* A row's or a column's name on the heat or stamp grid. The stamp grid leads with the picture (a mouse over it opens the
* card popover); the heat grid has the name alone, a column's standing on end. The name keeps a custom pack's credit in
* sight. The header of the cursor's row and column is tinted.
*
* @element mc-stats-matchup-head
* @prop entry - The name, picture and card (`StatsGridAxisModel`).
* @attr axis - row | column.
* @attr kind - heat | stamps.
* @attr cursor - The cursor is here.
*/
var McStatsMatchupHead = class extends i$1 {
	static styles = McStatsMatchupHeadStyles;
	static properties = {
		axis: {
			type: String,
			reflect: true
		},
		kind: {
			type: String,
			reflect: true
		},
		entry: { attribute: false },
		cursor: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.axis = "row";
		this.kind = "heat";
		this.entry = null;
		this.cursor = false;
	}
	render() {
		const entry = this.entry;
		if (!entry) return A;
		const stamps = this.kind === "stamps";
		return b`${stamps ? b`<mc-picture-tile
              card-id=${entry.cardId ?? ""}
              .picture=${entry.picture ?? { src: null }}
              ground="parchment"
              .frame=${0}
            ></mc-picture-tile>` : A}
      <mc-stats-credited
        class="name"
        label=${entry.name}
        .lines=${stamps ? 2 : 1}
        title=${entry.name}
      ></mc-stats-credited>`;
	}
};
// src/components/player-stats/mc-stats-matchup-head/mc-stats-matchup-head.ts
if (!customElements.get("mc-stats-matchup-head")) customElements.define("mc-stats-matchup-head", McStatsMatchupHead);
// src/components/player-stats/mc-stats-matchup-grid/mc-stats-matchup-grid.styles.ts
/**
* The heat and stamp grids: a CSS grid in a native scroll container, the headers sticky at the top and the left so a cell
* is always read back to its two names. A swipe or the wheel pans it; the row and column names stay put.
*/
var McStatsMatchupGridStyles = [
	BaseStyles,
	BlockStyles,
	InkTextStyles,
	TextClipStyles,
	StatsTypeStyles,
	i`
    :host {
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-height: 0;
      --cell: 40px;
      --rowh: 190px;
      --colh: 150px;
      container-type: inline-size;
    }
    :host([kind="stamps"]) {
      --cell: 68px;
      --colh: 112px;
    }
    :host([mode="phone"]) {
      --cell: 36px;
      --rowh: 108px;
      --colh: 100px;
    }
    :host([mode="phone"][kind="stamps"]) {
      --cell: 56px;
      --rowh: 78px;
      --colh: 84px;
    }
    @media (max-height: 820px) {
      :host(:not([mode="phone"])) {
        --colh: 110px;
      }
      :host(:not([mode="phone"])[kind="stamps"]) {
        --colh: 96px;
      }
    }
    .scroller {
      flex: 1;
      min-height: 0;
      overflow: auto;
      overscroll-behavior: contain;
      scroll-padding-left: var(--rowh);
      scroll-padding-top: var(--colh);
      background: var(--mc-fill-paper);
      scrollbar-width: thin;
      scrollbar-color: color-mix(in srgb, var(--mc-fill-ink) 60%, transparent)
        color-mix(in srgb, var(--mc-fill-ink) 12%, transparent);
      outline: none;
    }
    .grid {
      display: grid;
      width: max-content;
      grid-template-columns: var(--rowh) repeat(var(--columns), var(--cell));
      grid-template-rows: var(--colh) repeat(var(--rows), var(--cell));
    }
    .corner,
    mc-stats-matchup-head[axis="column"],
    mc-stats-matchup-head[axis="row"] {
      position: sticky;
      z-index: 2;
    }
    .corner {
      top: 0;
      left: 0;
      z-index: 3;
      background: var(--mc-fill-paper);
    }
    mc-stats-matchup-head[axis="column"] {
      top: 0;
    }
    mc-stats-matchup-head[axis="row"] {
      left: 0;
    }
    .cell {
      position: relative;
      display: grid;
      place-items: center;
      font-size: 14px;
      font-weight: 800;
      cursor: pointer;
      user-select: none;
      -webkit-user-select: none;
      -webkit-tap-highlight-color: transparent;
    }
    /* Heat: a square of the tier's colour with a gap round it; played, an outline; neither, parchment. */
    :host([kind="heat"]) .cell::before {
      content: "";
      position: absolute;
      inset: 1px;
      background: var(--mc-fill-parchment);
    }
    :host([kind="heat"]) .cell[data-look="played"]::before {
      background: none;
      border: 2px solid var(--mc-line-ink);
    }
    :host([kind="heat"]) .cell[data-tier]::before {
      background: var(--tier);
    }
    /* Stamps: a disc with an ink ring and a hard shadow for a win, a bare ring for played, a small dot for neither. */
    :host([kind="stamps"]) .cell::before {
      content: "";
      position: absolute;
      width: 18%;
      height: 18%;
      border-radius: 50%;
      background: var(--mc-fill-parchment);
    }
    :host([kind="stamps"]) .cell[data-look="played"]::before {
      width: 72%;
      height: 72%;
      background: none;
      border: 3px solid var(--mc-line-ink);
    }
    :host([kind="stamps"]) .cell[data-tier]::before {
      width: 72%;
      height: 72%;
      background: var(--tier);
      border: 2.5px solid var(--mc-line-ink);
      box-shadow: 2px 2px 0 var(--mc-line-ink);
    }
    .word {
      position: relative;
      color: var(--ink, var(--mc-text-ink));
    }
    /* The cursor: a heavy ink frame with a thin paper one inside it. */
    .cell[data-cursor] {
      box-shadow:
        inset 0 0 0 3px var(--mc-line-ink),
        inset 0 0 0 4px var(--mc-fill-paper);
      z-index: 1;
    }
    .readout {
      flex: none;
      min-height: 42px;
      padding: 2px 2px 0;
    }
    .title {
      font-weight: 800;
      font-size: 14px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .detail {
      font-size: 12px;
      opacity: 0.85;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  `
];
// src/components/player-stats/mc-stats-matchup-grid/McStatsMatchupGrid.ts
/**
* # Matchups grid
* Which villains you have played each hero (or modular set) against, and the hardest way you beat each pairing: a grid of
* cells (the heat grid's squares or the stamp grid's discs) in a native scroll container with its row and column names
* pinned. One focus stop, `grid:cell`, for the whole grid: the arrows move its cursor from cell to cell (`step`, which
* says false at the grid's edge so the arrow leaves it), Page and Home / End jump it, and a tap on a cell moves the cursor
* there. The line under the grid reads the pairing at the cursor in words, every tier in full, and the key follows.
*
* @element mc-stats-matchup-grid
* @prop grid - The grid (`StatsGridModel`).
* @prop cursor - The pairing the cursor is on.
* @attr mode - wide | phone.
* @fires mc-player-stats - `{ type: "grid-cursor", row, column }` when the cursor moves.
*/
var McStatsMatchupGrid = class extends StatsElement {
	static styles = McStatsMatchupGridStyles;
	static properties = {
		grid: { attribute: false },
		cursor: { attribute: false },
		mode: {
			type: String,
			reflect: true
		},
		kind: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.grid = null;
		this.cursor = {
			row: 0,
			column: 0
		};
		this.mode = "wide";
		this.kind = "heat";
		new TapTarget(this, () => this.scroller, (event) => {
			const cell = event.composedPath().find((node) => node instanceof HTMLElement && node.dataset.row !== void 0);
			if (cell) this.#move({
				row: Number(cell.dataset.row),
				column: Number(cell.dataset.column)
			});
		});
	}
	/** The scrolling body: a swipe or the wheel pans it. */
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	/** The cell under the cursor, for the focus ring. */
	get cursorCell() {
		return this.renderRoot.querySelector(".cell[data-cursor]");
	}
	/** The line under the grid, as the cursor reads it now. */
	get readout() {
		return this.grid ? this.grid.readout(this.cursor.row, this.cursor.column) : {
			title: "",
			detail: ""
		};
	}
	#shape() {
		return {
			rows: this.grid?.rows.length ?? 0,
			columns: this.grid?.columns.length ?? 0
		};
	}
	#clamp(row, column) {
		const { rows, columns } = this.#shape();
		return {
			row: Math.min(Math.max(0, rows - 1), Math.max(0, row)),
			column: Math.min(Math.max(0, columns - 1), Math.max(0, column))
		};
	}
	#move(to) {
		if (to.row === this.cursor.row && to.column === this.cursor.column) return;
		this.cursor = to;
		this.emit({
			type: "grid-cursor",
			row: to.row,
			column: to.column
		});
	}
	/** The cursor one cell along; false at the grid's edge, so the arrow then leaves the grid. */
	step(direction) {
		const { rows, columns } = this.#shape();
		const row = this.cursor.row + (direction === "down" ? 1 : direction === "up" ? -1 : 0);
		const column = this.cursor.column + (direction === "right" ? 1 : direction === "left" ? -1 : 0);
		if (row < 0 || row >= rows || column < 0 || column >= columns) return false;
		this.#move({
			row,
			column
		});
		this.#reveal();
		return true;
	}
	/** A page of rows up or down. */
	page(direction) {
		const scroller = this.scroller;
		const rows = scroller ? pageRows(scroller, this.cursorCell?.offsetHeight || 40, this.renderRoot.querySelector(".corner")?.offsetHeight ?? 0) : 1;
		this.#move(this.#clamp(this.cursor.row + direction * rows, this.cursor.column));
		this.#reveal();
	}
	/** The first or last row, in the cursor's column. */
	edge(which) {
		this.#move(this.#clamp(which === "home" ? 0 : Number.MAX_SAFE_INTEGER, this.cursor.column));
		this.#reveal();
	}
	/** Scrolls the body the least that shows the whole cursor cell, clear of the pinned names. */
	reveal() {
		this.#reveal();
	}
	#reveal() {
		this.updateComplete.then(() => {
			const scroller = this.scroller;
			const cell = this.cursorCell;
			const corner = this.renderRoot.querySelector(".corner");
			if (!scroller || !cell || !corner) return;
			const { left, top } = revealDeltas(scroller, cell, corner.getBoundingClientRect());
			scrollRegionBy(scroller, {
				left,
				top
			});
		});
	}
	willUpdate(changed) {
		if (changed.has("grid") && this.grid) this.kind = this.grid.kind;
	}
	updated() {
		this.emitRendered();
	}
	render() {
		const grid = this.grid;
		if (!grid) return A;
		const { rows, columns } = this.#shape();
		const readout = this.readout;
		const at = this.cursor;
		return b`<div class="scroller" data-key="grid" data-stop="grid:cell" tabindex="-1">
        <div class="grid" style=${o({
			"--rows": String(rows),
			"--columns": String(columns)
		})}>
          <div class="corner"></div>
          ${grid.columns.map((column, index) => b`<mc-stats-matchup-head
                axis="column"
                .kind=${grid.kind}
                .entry=${column}
                ?cursor=${index === at.column}
              ></mc-stats-matchup-head>`)}
          ${grid.rows.map((row, r) => b`<mc-stats-matchup-head
                  axis="row"
                  .kind=${grid.kind}
                  .entry=${row}
                  ?cursor=${r === at.row}
                ></mc-stats-matchup-head>
                ${grid.columns.map((_, c) => this.#cell(grid, r, c))}`)}
        </div>
      </div>
      <div class="readout">
        <div class="title">${readout.title}</div>
        <div class="detail">${readout.detail}</div>
      </div>
      <mc-stats-matchup-legend .entries=${grid.legend}></mc-stats-matchup-legend>`;
	}
	#cell(grid, row, column) {
		const index = row * grid.columns.length + column;
		const look = grid.looks[index];
		const tier = look === "unplayed" || look === "played" ? void 0 : grid.tiers[look];
		const word = grid.words[index];
		const cursor = row === this.cursor.row && column === this.cursor.column;
		return b`<div
      class="cell"
      data-row=${row}
      data-column=${column}
      data-look=${look}
      ?data-cursor=${cursor}
      data-tier=${tier ? look : A}
      style=${tier ? o({
			"--tier": tier.color,
			"--ink": tier.ink
		}) : A}
    >
      ${word ? b`<span class="word">${word}</span>` : A}
    </div>`;
	}
};
// src/components/player-stats/mc-stats-matchup-grid/mc-stats-matchup-grid.ts
if (!customElements.get("mc-stats-matchup-grid")) customElements.define("mc-stats-matchup-grid", McStatsMatchupGrid);
// src/views/player-stats/mc-player-stats-page/mc-player-stats-page.styles.ts
var McPlayerStatsPageStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    container-type: inline-size;
    /* The backdrop is drawn on the canvas under the panel: the body is left clear, the tiles and rows are opaque. */
    background: transparent;
  }
  mc-top-bar {
    flex: none;
  }
  /* The count of games gives way to the You / Everyone switch where it would crowd it. */
  .played {
    flex: none;
    font-weight: 800;
    font-size: var(--mc-small-10, 10px);
    letter-spacing: 0.12em;
    text-transform: uppercase;
    opacity: 0.6;
    white-space: nowrap;
  }
  @container (max-width: 1000px) {
    .played {
      display: none;
    }
  }
  .body {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px var(--gutter) var(--gutter);
  }
  /* Sync now, at the top right of the body: where a player who misses a game from another device looks. */
  .sync {
    align-self: flex-end;
    margin-bottom: -4px;
    /* Opaque like the tiles: the words sit over the backdrop picture. */
    padding-left: 10px;
    background: var(--mc-fill-paper);
    --sync-chip-text: var(--mc-text-ink);
  }
  .content {
    flex: 1;
    min-height: 0;
    display: flex;
    gap: 12px;
  }
  mc-stats-list,
  mc-stats-matchup-grid {
    flex: 1;
    min-width: 0;
    min-height: 0;
  }
  mc-empty-state {
    padding-top: 40px;
  }
`;
// src/views/player-stats/mc-player-stats-page/responsive.styles.ts
/**
* Your stats' responsive rules, in one place: the outer gutter (24px, 16px on a phone). Everything finer is each element's
* own container query on the width it is given: the Overview's columns, the shelves' pips, a strip's card width.
*/
var StatsResponsiveStyles = i`
  :host {
    --gutter: 24px;
  }
  :host([mode="phone"]) {
    --gutter: 16px;
  }
`;
// src/views/player-stats/mc-player-stats-page/mc-player-stats-page.ts
/**
* Your stats, the page: only composes. The header (Back, the title, the You / Everyone switch), the tab row, the controls
* under it (filters, Matchups chips, steppers, Share), then the body: a tab's list (with the Focus view's side list beside
* it), the Matchups heat or stamp grid, or a word while the saves are read. Each part is its own element in
* `components/player-stats/`; this file registers them once (shared `@mc/ui` elements are defined by the ui entry) and
* holds nothing of its own.
*
* In: `model` (`StatsPageModel`) and `mode`. Out: `mc-player-stats` (`StatsEventDetail`) from the parts, `mc-image-error`
* and the card hover and Inspect events from the card pictures, and `mc-player-stats-rendered` when a part drew.
*/
var McPlayerStatsPage = class extends i$1 {
	static styles = [
		ThemeStyles,
		McPlayerStatsPageStyles,
		StatsResponsiveStyles
	];
	static properties = {
		model: { attribute: false },
		mode: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.mode = "wide";
	}
	/** The tab's list, when the body is one: the pad's stick and paging move its scroller. */
	get list() {
		return this.renderRoot.querySelector("mc-stats-list");
	}
	/** The Matchups grid, when the body is one. */
	get grid() {
		return this.renderRoot.querySelector("mc-stats-matchup-grid");
	}
	#body(body) {
		switch (body.kind) {
			case "message": return b`<mc-empty-state message=${body.text} dim></mc-empty-state>`;
			case "grid": return b`<mc-stats-matchup-grid
          .grid=${body.grid}
          .cursor=${body.cursor}
          .mode=${this.mode}
        ></mc-stats-matchup-grid>`;
			case "list": return b`<div class="content">
          ${body.side ? b`<mc-stats-matchup-side .rows=${body.side}></mc-stats-matchup-side>` : A}
          <mc-stats-list .blocks=${body.blocks} scroll-key=${body.scrollKey}></mc-stats-list>
        </div>`;
		}
	}
	render() {
		const model = this.model;
		if (!model) return A;
		const head = model.header;
		return b`<mc-top-bar
        ?compact=${this.mode === "phone"}
        .heading=${head.title}
        .backLabel=${head.backLabel}
        .backGlyph=${hintGlyphOf(head.backGlyph)}
        @mc-press=${(event) => {
			if (!isBarOwnPress(event)) return;
			event.stopPropagation();
			this.dispatchEvent(statsEvent({ type: "back" }));
		}}
      >
        ${head.played ? b`<span slot="end" class="played">${head.played}</span>` : A}
        ${head.showSource ? b`<mc-stats-source-switch
                slot="end"
                .source=${head.source}
                .youLabel=${head.youLabel}
                .everyoneLabel=${head.everyoneLabel}
                .glyph=${head.sourceGlyph}
                ?compact=${this.mode === "phone"}
              ></mc-stats-source-switch>` : A}
      </mc-top-bar>
      <div class="body">
        ${head.sync ? b`<mc-sync-chip
                class="sync"
                .input=${head.sync}
                @mc-pressed=${(event) => {
			event.stopPropagation();
			this.dispatchEvent(statsEvent({ type: "sync" }));
		}}
              ></mc-sync-chip>` : A}
        ${model.tabs ? b`<mc-stats-tabs
                .tabs=${model.tabs.tabs}
                .selected=${model.tabs.selected}
                .glyph=${model.tabs.glyph}
                .toggle=${model.tabs.toggle}
                .mode=${this.mode}
              ></mc-stats-tabs>` : A}
        ${model.controls.length > 0 ? b`<mc-stats-controls .rows=${model.controls} .mode=${this.mode}></mc-stats-controls>` : A}
        ${this.#body(model.body)}
      </div>`;
	}
};
if (!customElements.get("mc-player-stats-page")) customElements.define("mc-player-stats-page", McPlayerStatsPage);
// src/view/matchup-tiers.ts
/**
* The Matchups tiers' colours, as CSS: green for Standard and purple for Expert, as the issue asked; a paler green for a
* Skirmish, shades of red for Heroic. Hues no color scheme changes. The ink that reads on each is a token too: the bright
* tiers take ink, the rest take paper.
*/
var css$1 = (hex) => `#${hex.toString(16).padStart(6, "0")}`;
var TIER_COLORS = {
	skirmish: css$1(10275996),
	standard: css$1(3050327),
	expert: css$1(7028640),
	extreme: css$1(2060213),
	heroic1: css$1(15764092),
	heroic2: css$1(14701121),
	heroic3: css$1(12525102),
	heroic4: css$1(7999260)
};
var LIGHT_TIERS = /* @__PURE__ */ new Set([
	"skirmish",
	"heroic1",
	"heroic2"
]);
/** The ink on a tier's colour. */
var tierInk = (tier) => css$1(LIGHT_TIERS.has(tier) ? surface.inkOnHue.hex : surface.paperOnInk.hex);
/** Every tier's colour and ink, for the grid's cells and the key. */
var TIER_LOOKS = Object.fromEntries(Object.keys(TIER_COLORS).map((tier) => [tier, {
	color: TIER_COLORS[tier],
	ink: tierInk(tier)
}]));
// src/view/player-stats-matchup-model.ts
var flipped = /* @__PURE__ */ new WeakMap();
/** The grid on show, flipped if the Flip chip is on (one flip kept per grid, so the rows ask for it cheaply). */
function shownGridOf(source, isFlipped) {
	if (!isFlipped) return source;
	let grid = flipped.get(source);
	if (!grid) {
		grid = flipGrid(source);
		flipped.set(source, grid);
	}
	return grid;
}
var axisOf = (axis, entries, pictures, withPictures) => entries.map((entry) => ({
	name: entry.name,
	picture: withPictures ? pictures.picture(axis, entry.id) : null,
	cardId: withPictures ? pictures.cardId(axis, entry.id) : null
}));
var legendEntriesOf = (grid, showPlayed) => legendOf(grid, showPlayed).map((entry) => ({
	kind: entry.kind,
	label: entry.label,
	color: entry.kind === "tier" ? TIER_COLORS[entry.tier] : ""
}));
var lookName = (look) => look.kind === "won" ? look.tier : look.kind;
/** The heat or stamp grid: every pairing's look and words, row-major. */
function gridModelOf(grid, kind, choices, pictures) {
	const cells = new Map(grid.cells.map((cell) => [`${cell.row}:${cell.column}`, cell]));
	const looks = [];
	const words = [];
	for (let row = 0; row < grid.rows.length; row++) for (let column = 0; column < grid.columns.length; column++) {
		const look = cellLookOf(cells.get(`${row}:${column}`), choices.played);
		looks.push(lookName(look));
		words.push(look.kind === "unplayed" ? "" : choices.counts ? formatCount(look.count) : kind === "stamps" && look.kind === "won" ? TIER_MARKS[look.tier] : "");
	}
	return {
		kind,
		rows: axisOf("row", grid.rows, pictures, kind === "stamps"),
		columns: axisOf("column", grid.columns, pictures, kind === "stamps"),
		looks,
		words,
		tiers: TIER_LOOKS,
		legend: legendEntriesOf(grid, choices.played),
		readout: (row, column) => readoutOf(grid, row, column)
	};
}
/** The Shelves view's shelves, one per villain. */
function shelfModelsOf(grid, choices, pictures) {
	return shelvesOf(grid, choices.played).map((shelf) => {
		const id = grid.rows[shelf.row].id;
		const bar = shelf.bar.map((part) => ({
			count: part.count,
			color: TIER_COLORS[part.tier]
		}));
		return {
			row: shelf.row,
			name: shelf.name,
			summary: shelf.summary,
			short: shelf.short,
			bar,
			barSummary: t("stats.shelfBarSummary", { summary: shelf.summary }),
			total: shelf.total,
			pips: shelf.pips.map((pip) => pip === "unplayed" || pip === "played" ? {
				kind: pip,
				color: ""
			} : {
				kind: "tier",
				color: TIER_COLORS[pip]
			}),
			best: shelf.bestLabel,
			bestColor: shelf.best ? TIER_COLORS[shelf.best] : "",
			bestInk: shelf.best ? tierInk(shelf.best) : "",
			picture: pictures.picture("row", id),
			cardId: pictures.cardId("row", id)
		};
	});
}
/** The Focus view's side list: every villain, the one shown marked. */
function sideRowsOf(grid, choices, focusRow) {
	return shelvesOf(grid, choices.played).map((shelf) => ({
		row: shelf.row,
		name: shelf.name,
		score: shelf.score,
		selected: shelf.row === focusRow
	}));
}
/** The Focus view's tiles: every column of one row. */
function focusTilesOf(grid, row, choices, pictures) {
	return tilesOf(grid, row, choices.played, choices.counts).map((tile) => {
		const id = grid.columns[tile.column].id;
		const won = tile.look.kind === "won" ? tile.look.tier : null;
		return {
			column: tile.column,
			name: tile.name,
			look: tile.look.kind,
			ribbon: tile.ribbon,
			color: won ? TIER_COLORS[won] : "",
			ink: won ? tierInk(won) : "",
			picture: pictures.picture("column", id),
			cardId: pictures.cardId("column", id)
		};
	});
}
/** The key above the Shelves and Focus views. */
var legendOfGrid = legendEntriesOf;
// src/view/player-stats-block-model.ts
var css = (hex) => `#${hex.toString(16).padStart(6, "0")}`;
/** A warm grey (the Basic aspect's) for "Other", apart from Wiped's ink. */
var MUTED = "#9a948a";
/** A loss bar's parts: the same hue for a cause on every row. The legend beside the bar names them in words too. */
var LOSS_COLORS = {
	scheme: "var(--mc-fill-caution)",
	villain: "var(--mc-fill-red)",
	minions: "var(--mc-fill-cost)",
	encounter: "#6b3fa0",
	other: MUTED,
	unknown: "var(--mc-fill-paper)"
};
var SPLIT_TONES = {
	caution: {
		color: "var(--mc-fill-caution)",
		ink: "var(--mc-text-ink-on-hue)"
	},
	muted: {
		color: MUTED,
		ink: "var(--mc-text-ink-on-hue)"
	},
	ink: {
		color: "var(--mc-fill-ink)",
		ink: "var(--mc-text-paper)"
	}
};
function tileOf(tile, deps) {
	switch (tile.kind) {
		case "record": return {
			kind: "record",
			id: tile.id,
			caption: t("stats.winsLosses"),
			record: tile.record,
			rate: tile.rate,
			fraction: tile.fraction,
			detail: tile.detail
		};
		case "split": return {
			kind: "split",
			id: tile.id,
			label: tile.label,
			parts: tile.parts.map((part) => ({
				count: part.count,
				color: SPLIT_TONES[part.tone].color,
				ink: SPLIT_TONES[part.tone].ink,
				label: `${part.label} ${part.count}`
			})),
			summary: t("stats.splitSummary", {
				label: tile.label,
				parts: tile.parts.map((part) => `${part.label} ${part.count}`).join(", ")
			}),
			detail: tile.detail
		};
		case "figures": return {
			kind: "figures",
			id: tile.id,
			label: tile.label,
			lines: tile.lines
		};
		case "portrait": return {
			kind: "portrait",
			id: tile.id,
			hero: tile.wide,
			label: tile.label,
			name: tile.name,
			detail: tile.detail,
			extra: tile.extra,
			picture: "hero" in tile.art ? deps.heroPicture(tile.art.hero) : deps.villainPicture(tile.art.scenario)
		};
		case "small": return {
			kind: "small",
			id: tile.id,
			label: tile.label,
			value: tile.value,
			detail: tile.detail
		};
	}
}
/** A row's loss parts as a bar, each with its words and count. */
var lossParts = (parts) => parts.map((part) => ({
	count: part.count,
	color: LOSS_COLORS[part.cause],
	label: `${part.label} ${part.count}`
}));
/** One dashboard block, worded for its element. */
function blockOf(block, deps) {
	switch (block.kind) {
		case "tiles": return {
			kind: "tiles",
			id: block.id,
			tiles: block.tiles.map((tile) => tileOf(tile, deps))
		};
		case "heading": return {
			kind: "heading",
			id: block.id,
			title: block.title
		};
		case "note": return {
			kind: "note",
			id: block.id,
			text: block.text
		};
		case "stat": {
			const row = block.row;
			const hasCard = row.cardId !== void 0 && deps.hasCard(row.cardId);
			const losses = row.losses ? lossParts(row.losses) : [];
			return {
				kind: "stat",
				id: block.id,
				row: {
					id: row.id,
					label: row.label,
					value: row.value,
					detail: row.detail,
					highlight: row.highlight === true,
					cardId: hasCard ? row.cardId : null,
					picture: hasCard ? deps.cardPicture(row.cardId) : null,
					gameId: deps.linkGames && row.gameId !== void 0 ? row.gameId : null,
					linkLabel: t("stats.viewGame"),
					losses,
					lossLegend: losses.map((part) => part.label).join(" · "),
					lossSummary: losses.length > 0 ? t("stats.lossBarSummary", { parts: losses.map((part) => part.label).join(", ") }) : ""
				}
			};
		}
		case "donut": {
			const total = block.shares.reduce((sum, share) => sum + share.games, 0);
			return {
				kind: "donut",
				id: block.id,
				chartKey: `donut:${block.id}`,
				caption: t("stats.aspectsLabel"),
				shares: block.shares.map((share) => ({
					aspect: share.aspect,
					label: share.label,
					games: share.games,
					fill: css(aspectStampOf(share.aspect).fill),
					text: t("stats.aspectShare", {
						share: Math.round(share.games / Math.max(1, total) * 100),
						games: share.games,
						won: Math.round(share.wins / Math.max(1, share.games) * 100)
					})
				}))
			};
		}
		case "aspects": return {
			kind: "aspects",
			id: block.id,
			caption: t("stats.aspectsLabel"),
			aspects: block.aspects.map((entry) => {
				const stamp = aspectStampOf(entry.aspect);
				return {
					aspect: entry.aspect,
					label: entry.label.toUpperCase(),
					fill: css(stamp.fill),
					ink: css(stamp.ink),
					detail: entry.detail
				};
			})
		};
		case "cards": return {
			kind: "cards",
			id: block.id,
			cards: block.cards.map((card) => ({
				key: `card:${block.id}:${card.cardId}`,
				cardId: card.cardId,
				value: card.value,
				detail: card.detail,
				picture: deps.cardPicture(card.cardId)
			}))
		};
	}
}
// src/view/player-stats-tabs.ts
/**
* Your stats' tabs (`scenes/player-stats.ts`): which tabs there are for these stats, and the hero Cards by hero shows.
* Pure: no layout (each tab's content is `player-stats-blocks.ts`, laid out by CSS in the page's elements).
*/
/** The tabs this player's stats have: Devices only once a game says where it was played, Cards once a hero has games. */
function statsTabsOf(stats) {
	const has = (id) => stats.sections.some((section) => section.id === id);
	return [
		{
			id: "overview",
			label: t("stats.tab.overview")
		},
		...has("heroes") ? [{
			id: "heroes",
			label: t("stats.tab.heroes")
		}] : [],
		...has("villains") ? [{
			id: "villains",
			label: t("stats.tab.villains")
		}] : [],
		...stats.matchups ? [{
			id: "matchups",
			label: t("stats.tab.matchups")
		}] : [],
		...has("aspects") ? [{
			id: "aspects",
			label: t("stats.tab.aspects")
		}] : [],
		...has("side-schemes") || has("encounter") ? [{
			id: "encounter",
			label: t("stats.tab.encounter")
		}] : [],
		...has("records") || has("devices") ? [{
			id: "records",
			label: t("stats.tab.records")
		}] : [],
		...stats.allCards ? [{
			id: "all-cards",
			label: t("stats.tab.cards")
		}] : [],
		...stats.decks.length > 0 ? [{
			id: "decks",
			label: t("stats.tab.decks")
		}] : [],
		...stats.heroCards.length > 0 ? [{
			id: "cards",
			label: t("stats.tab.cardsByHero")
		}] : []
	];
}
/** The hero at `index`, wrapped into range; undefined with no heroes. */
function heroAt(stats, index) {
	const count = stats.heroCards.length;
	return count === 0 ? void 0 : stats.heroCards[(index % count + count) % count];
}
// src/view/player-stats-blocks.ts
/** The sections a list tab shows, in order; a tab with more than one heads each. */
var TAB_SECTIONS = {
	heroes: ["heroes"],
	villains: ["villains"],
	aspects: ["aspects"],
	encounter: ["encounter", "side-schemes"],
	records: ["records", "devices"]
};
/** One tab's blocks. `heroIndex` picks the hero on Cards by hero (wrapped into range). */
function dashboardBlocksOf(stats, tab, heroIndex, hideSignature = false, notes = {
	untracked: "Card stats start with the next game you finish with this deck.",
	none: "No cards played from this deck yet."
}) {
	const shown = (cards) => hideSignature ? cards.filter((card) => !card.signature) : cards;
	if (tab === "overview") {
		const blocks = [{
			kind: "tiles",
			id: "tiles",
			tiles: stats.overview.tiles
		}];
		if (stats.overview.note) blocks.push({
			kind: "note",
			id: "ov:note",
			text: stats.overview.note
		});
		return blocks;
	}
	if (tab === "all-cards") return groupBlocksOf(stats.allCards?.groups ?? [], shown);
	if (tab === "decks") {
		const blocks = [];
		for (const deck of stats.decks) {
			blocks.push({
				kind: "stat",
				id: `deck:${deck.id}`,
				row: {
					kind: "stat",
					id: `deck:${deck.id}`,
					label: deck.name,
					value: `${deck.wins}–${deck.losses}`,
					detail: deck.detail,
					cardId: deck.identityCardId
				}
			});
			const cards = shown(deck.cards);
			if (cards.length > 0) blocks.push({
				kind: "cards",
				id: `deck:${deck.id}:strip:0`,
				cards
			});
			else blocks.push({
				kind: "note",
				id: `deck:${deck.id}:none`,
				text: deck.tracked === 0 ? notes.untracked : notes.none
			});
		}
		return blocks;
	}
	if (tab === "cards") {
		const hero = heroAt(stats, heroIndex);
		if (!hero) return [];
		const blocks = [];
		if (hero.aspects.length > 0) blocks.push({
			kind: "aspects",
			id: "aspects",
			aspects: hero.aspects
		});
		if (hero.note) blocks.push({
			kind: "note",
			id: "cards:note",
			text: hero.note
		});
		blocks.push(...groupBlocksOf(hero.groups, shown));
		return blocks;
	}
	const sections = (TAB_SECTIONS[tab] ?? []).flatMap((id) => stats.sections.filter((s) => s.id === id));
	const blocks = tab === "aspects" && stats.aspects.length > 0 ? [{
		kind: "donut",
		id: "aspects:donut",
		shares: stats.aspects
	}] : [];
	for (const section of sections) {
		if (sections.length > 1) blocks.push({
			kind: "heading",
			id: `${section.id}:head`,
			title: section.title
		});
		blocks.push(...statBlocksOf(section));
	}
	return blocks;
}
/** A heading and a strip of pictures per group; a group left empty has neither. */
function groupBlocksOf(groups, shown) {
	const blocks = [];
	for (const group of groups) {
		const cards = shown(group.cards);
		if (cards.length === 0) continue;
		blocks.push({
			kind: "heading",
			id: `${group.id}:head`,
			title: group.title
		});
		blocks.push({
			kind: "cards",
			id: `${group.id}:strip:0`,
			cards
		});
	}
	return blocks;
}
/** A section's own blocks (no heading): stat rows, and the notes it carries. */
function statBlocksOf(section) {
	return section.rows.map((row) => row.kind === "note" ? {
		kind: "note",
		id: row.id,
		text: row.text
	} : {
		kind: "stat",
		id: row.id,
		row
	});
}
/** Everyone's tab (`view/global-stats-ui.ts`): the notes for the load's state, then the section's rows. */
function globalBlocksOf(notes, section) {
	return [...notes.map((text, i) => ({
		kind: "note",
		id: `global:note:${i}`,
		text
	})), ...section ? statBlocksOf(section) : []];
}
// src/view/player-stats-controls-model.ts
var DIFFICULTY_CHIP = {
	standard: "stats.difficulty.standard",
	expert: "stats.difficulty.expert",
	extreme: "stats.difficulty.extreme"
};
var chip = (key, label, selected, action, glyph) => ({
	key,
	label,
	selected,
	action,
	glyph
});
/**
* The filter chips (all / per hero / per villain / per difficulty): each steps through what your games hold, from All,
* and Clear puts every one back. On a phone they fold behind one Filters chip.
*/
function filterChipsOf(stats, filter, phone, open, glyphs) {
	const { heroes, villains, difficulties } = stats.filterOptions;
	const set = filter.hero !== void 0 || filter.villain !== void 0 || filter.difficulty !== void 0;
	if (heroes.length <= 1 && villains.length <= 1 && !set) return {
		toggle: null,
		chips: []
	};
	const heroName = heroes.find((h) => h.id === filter.hero)?.name.replace(/ \(.*\)$/, "");
	const chips = [
		chip("filter:hero", heroName ?? t(phone ? "stats.chip.heroes" : "stats.chip.allHeroes"), filter.hero !== void 0, {
			type: "filter",
			filter: "hero"
		}, phone ? void 0 : glyphs.shortcut("filter:hero", ["guide"])),
		chip("filter:villain", filter.villain ?? t(phone ? "stats.chip.villains" : "stats.chip.allVillains"), filter.villain !== void 0, {
			type: "filter",
			filter: "villain"
		}),
		...difficulties.length > 1 || filter.difficulty !== void 0 ? [chip("filter:difficulty", filter.difficulty ? t(DIFFICULTY_CHIP[filter.difficulty]) : t(phone ? "stats.chip.difficulty" : "stats.chip.allDifficulties"), filter.difficulty !== void 0, {
			type: "filter",
			filter: "difficulty"
		})] : [],
		...set ? [chip("filter:clear", t("stats.chip.clear"), false, {
			type: "filter",
			filter: "clear"
		})] : []
	];
	if (!phone) return {
		toggle: null,
		chips
	};
	const count = [
		filter.hero,
		filter.villain,
		filter.difficulty
	].filter((v) => v !== void 0).length;
	return {
		toggle: chip("filter:toggle", `${open ? "▾" : "▸"} ${t("stats.chip.filters")}${count > 0 ? ` · ${count}` : ""}`, count > 0, {
			type: "filter",
			filter: "toggle"
		}, glyphs.shortcut("filter:toggle", ["guide"])),
		chips: open ? chips : []
	};
}
/** The Matchups tab's chips: which view, which grid, and how it shows. LT and RT pick the grid too. */
function gridChipsOf(phone, wide, view, kind, toggles, glyphs) {
	return [
		...phone || wide ? MATCHUP_VIEWS.map((v) => chip(`view:${v}`, t(`stats.view.${v}`), view === v, {
			type: "view",
			view: v
		})) : [chip("view:step", t("stats.chip.viewStep", { view: t(`stats.view.${view}`) }), true, {
			type: "view",
			view: MATCHUP_VIEWS[(MATCHUP_VIEWS.indexOf(view) + 1) % MATCHUP_VIEWS.length]
		})],
		chip("grid:heroes", t("stats.chip.byHero"), kind === "heroes", {
			type: "grid",
			kind: "heroes"
		}, phone ? void 0 : glyphs.trigger("grid:heroes", "lt")),
		chip("grid:modulars", t("stats.chip.byModular"), kind === "modulars", {
			type: "grid",
			kind: "modulars"
		}, phone ? void 0 : glyphs.trigger("grid:modulars", "rt")),
		...view === "shelves" ? [] : [chip("grid:counts", t("stats.chip.counts"), toggles.counts, {
			type: "grid-toggle",
			toggle: "counts"
		})],
		chip("grid:played", t(phone ? "stats.chip.notBeatenShort" : "stats.chip.notBeaten"), toggles.played, {
			type: "grid-toggle",
			toggle: "played"
		}),
		chip("grid:flip", t("stats.chip.flip"), toggles.flipped, {
			type: "grid-toggle",
			toggle: "flip"
		})
	];
}
/** Cards by hero's stepper: the previous hero, this one, the next (LT / RT step them too). */
function heroStepperOf(stats, current, phone, glyphs) {
	const several = stats.heroCards.length > 1;
	const heroName = current.name.replace(/ \(.*\)$/, "");
	const games = current.games.split(" ")[0];
	return {
		kind: "stepper",
		id: "hero-stepper",
		label: phone || !several ? `${heroName} · ${games}` : t("stats.chip.heroOf", {
			name: heroName,
			games: current.games,
			n: stats.heroCards.indexOf(current) + 1,
			total: stats.heroCards.length
		}),
		prevStop: "hero:previous",
		nextStop: "hero:next",
		nameStop: `hero:${current.identityCardId}`,
		prevAction: {
			type: "hero-step",
			direction: -1
		},
		nextAction: {
			type: "hero-step",
			direction: 1
		},
		prevGlyph: glyphs.trigger("hero:previous", "lt"),
		nextGlyph: glyphs.trigger("hero:next", "rt"),
		several
	};
}
/** The Focus view's stepper, where there is no room for its side list. */
function focusStepperOf(name) {
	return {
		kind: "stepper",
		id: "focus-stepper",
		label: name,
		prevStop: "focus:previous",
		nextStop: "focus:next",
		nameStop: "focus:name",
		prevAction: {
			type: "focus-step",
			direction: -1
		},
		nextAction: {
			type: "focus-step",
			direction: 1
		},
		prevGlyph: void 0,
		nextGlyph: void 0,
		several: true
	};
}
/** "Hide hero cards", on the tabs that show a hero's own cards among the rest. */
function hideSignatureRowOf(hidden) {
	return {
		kind: "chips",
		id: "hide-signature",
		scroll: false,
		chips: [chip("hide-signature", t(hidden ? "stats.chip.cardsHidden" : "stats.chip.hideCards"), hidden, { type: "hide-signature" })]
	};
}
/** Everyone's Share my games, or Sharing on. */
function shareRowOf(sharing, failed) {
	return {
		kind: "share",
		id: "share",
		input: sharing ? {
			kind: "on",
			label: sharingOnLabel()
		} : {
			kind: "offer",
			chip: chip("share:global", shareLabel(), false, { type: "share" }),
			line: failed ? `${globalRowFailed()} ${shareLine()}` : shareLine()
		}
	};
}
/** From this width the Matchups chips lay all four views out (narrower, one chip steps through them). */
var VIEW_CHIPS_MIN_SCREEN = 1280;
/** Below this screen width Everyone is "All": the switch's two segments would crowd the bar. */
var NARROW_SWITCH = 430;
/** The scroll key a tab keeps its place under. */
function scrollKeyOf(input) {
	if (input.source === "everyone") return `global:${input.tab}`;
	if (input.tab === "cards") return `cards:${input.hero}`;
	if (input.tab === "matchups") return `matchups:${input.matchups.view}:${input.matchups.kind}:${input.matchups.flipped}`;
	return input.tab;
}
var chips = (id, list, scroll) => ({
	kind: "chips",
	id,
	chips: list,
	scroll
});
function statsPageModelOf(input) {
	const { stats, phone, width } = input;
	const header = {
		backLabel: phone ? "◂" : `◂ ${input.backLabel}`,
		title: t("stats.title"),
		played: phone || !stats ? "" : stats.header.played,
		showSource: stats !== null,
		source: input.source,
		youLabel: t("stats.source.you"),
		everyoneLabel: width < NARROW_SWITCH ? t("stats.source.all") : t("stats.source.everyone"),
		backGlyph: input.backGlyph,
		sourceGlyph: input.sourceGlyph,
		sync: input.sync ?? null
	};
	if (!stats) return {
		header,
		tabs: null,
		controls: [],
		body: {
			kind: "message",
			text: t(input.failed ? "stats.failed" : "stats.reading")
		}
	};
	const everyone = input.source === "everyone";
	const tabs = statsTabsFor(input.source, statsTabsOf(stats));
	const onMatchups = !everyone && input.tab === "matchups" && stats.matchups !== null;
	const view = input.matchups.view;
	const stepper = onMatchups && view === "focus" && width < 720;
	const filters = everyone ? null : filterChipsOf(stats, input.filter, phone, input.filtersOpen, input.glyphs);
	const controls = [];
	if (filters && filters.chips.length > 0) controls.push(chips("filters", filters.chips, false));
	if (onMatchups) controls.push(chips("matchups", gridChipsOf(phone, width >= VIEW_CHIPS_MIN_SCREEN, view, input.matchups.kind, input.matchups, input.glyphs), phone));
	if (everyone) controls.push(shareRowOf(input.sharing, input.shareFailed));
	if (input.tab === "cards") {
		const current = heroAt(stats, input.hero);
		if (current) controls.push(heroStepperOf(stats, current, phone, input.glyphs));
	}
	const matchup = onMatchups ? shownGridOf(stats.matchups[input.matchups.kind], input.matchups.flipped) : null;
	const focusRow = matchup ? Math.min(input.matchups.cursor.row, matchup.rows.length - 1) : 0;
	if (stepper && matchup) controls.push(focusStepperOf(matchup.rows[focusRow].name));
	if (input.tab === "cards" || input.tab === "all-cards" || input.tab === "decks") controls.push(hideSignatureRowOf(input.hideSignature));
	const tabsModel = {
		tabs: tabs.map((tab) => ({
			id: tab.id,
			label: tab.label,
			selected: tab.id === input.tab
		})),
		selected: input.tab,
		glyph: tabs.length > 1 ? input.tabsGlyph : void 0,
		toggle: filters?.toggle ?? null
	};
	if (matchup && (view === "heat" || view === "stamps")) return {
		header,
		tabs: tabsModel,
		controls,
		body: {
			kind: "grid",
			grid: gridModelOf(matchup, view === "stamps" ? "stamps" : "heat", input.matchups, input.matchupPictures),
			cursor: input.matchups.cursor
		}
	};
	const blocks = [];
	if (matchup) {
		blocks.push({
			kind: "legend",
			id: "matchup:legend",
			entries: legendOfGrid(matchup, input.matchups.played)
		});
		if (view === "shelves") for (const shelf of shelfModelsOf(matchup, input.matchups, input.matchupPictures)) blocks.push({
			kind: "shelf",
			id: `shelf:${shelf.row}`,
			shelf
		});
		else blocks.push({
			kind: "matchup-tiles",
			id: "matchup:tiles",
			tiles: focusTilesOf(matchup, focusRow, input.matchups, input.matchupPictures)
		});
	} else {
		const dash = everyone ? (() => {
			const filtered = input.filter.hero !== void 0 || input.filter.villain !== void 0 || input.filter.difficulty !== void 0;
			const global = globalTabViewOf(input.global, input.tab, input.names, filtered);
			return globalBlocksOf(global.notes, global.section);
		})() : [...input.tab === "overview" && input.backfill.running ? [{
			kind: "note",
			id: "ov:backfill",
			text: t("stats.backfill", {
				done: input.backfill.done,
				total: input.backfill.total
			})
		}] : [], ...dashboardBlocksOf(stats, input.tab, input.hero, input.hideSignature)];
		for (const block of dash) blocks.push(blockOf(block, input.deps));
	}
	return {
		header,
		tabs: tabsModel,
		controls,
		body: {
			kind: "list",
			scrollKey: scrollKeyOf(input),
			blocks,
			side: matchup && view === "focus" && !stepper ? sideRowsOf(matchup, input.matchups, focusRow) : null
		}
	};
}
// src/scenes/player-stats-looks.ts
/**
* The picture a stats row draws for a card. A hero identity shows its hero side: a separated identity (SP//dr Suit) has
* no front scan of its own, only its sides' (#966).
*/
var statCardArt = (card) => card?.type === "hero_identity" ? artFor(card, { kind: "hero" }) ?? artFor(card, { kind: "front" }) : artFor(card, { kind: "front" });
/** A scenario by id: the pool's or an installed pack's. */
var scenarioById = (id) => currentScenarios().find((scenario) => scenario.id === id);
function playerStatsLooks(leases) {
	const of = (source, missing, focus) => {
		const held = leases.image(source);
		return {
			src: held.src,
			cover: focus ?? {
				x: .5,
				y: .2
			},
			missing,
			...held.retry !== void 0 ? { retry: held.retry } : {}
		};
	};
	const hero = (identityId) => {
		const focus = heroFocusOf(identityId);
		return of(heroSourceOf(identityId, loadedPacks()), "", focus ? {
			x: focus.x ?? .5,
			y: focus.y ?? .2,
			centered: true
		} : null);
	};
	const villain = (scenarioId) => {
		const scenario = scenarioById(scenarioId);
		return of(villainSourceOf(scenarioId, scenario ? scenarioCardIdOf(scenario) : null, loadedPacks()), "", null);
	};
	return {
		deps: {
			hasCard: (cardId) => currentCardsById().has(cardId),
			cardPicture: (cardId) => {
				const card = currentCardsById().get(cardId);
				return of(statCardArt(card), card?.name ?? cardId, null);
			},
			heroPicture: hero,
			villainPicture: villain
		},
		hero,
		villain
	};
}
/**
* Draws the page again when pictures arrive (a card scan, a baked face, a Mod Store hero's or villain's picture read from
* its pack a moment after the first ask, #966) once per batch, and when older games finish being filled in (#529:
* the Overview says how far it has got, and the stats reload when it ends). Returns the function that stops listening.
*/
function watchStatsArt(scene, on) {
	let queued = false;
	const redraw = () => {
		if (queued) return;
		queued = true;
		scene.time.delayedCall(0, () => {
			queued = false;
			on.redraw();
		});
	};
	return [
		cardArt(scene).onArrived(redraw),
		cardFaces(scene).onBaked(redraw),
		onArtChange(redraw),
		onBackfillProgress((progress) => progress.running ? redraw() : on.reload())
	];
}
// src/scenes/player-stats-backdrop.ts
/** How much of the art the wash hides at the top of the screen and at the foot. */
var WASH_TOP = .76;
/** The last visit's backdrop, so the next one shows another while there is a choice. */
var lastKey = null;
var StatsBackdrop = class {
	#scene;
	/** This visit's backdrop, picked once per open so a redraw keeps it. */
	#art;
	#objects = [];
	#drawn = null;
	constructor(scene) {
		this.#scene = scene;
		this.#art = pickTitleArtFor(TITLE_ART, titleArtSizeOf, {
			width: scene.scale.width,
			height: scene.scale.height
		}, drawnDensity(), lastKey);
		lastKey = this.#art?.key ?? null;
	}
	/** The picture's texture key as drawn, or null while it loads (e2e reads it). */
	get drawn() {
		return this.#drawn;
	}
	/** Draws it again at the screen's size; `onLoaded` is called once the picture has loaded (draw again then). */
	draw(onLoaded) {
		for (const object of this.#objects) object.destroy();
		this.#objects = [];
		const scene = this.#scene;
		const { width, height } = scene.scale.gameSize;
		this.#objects.push(scene.add.rectangle(0, 0, width, height, surface.paper.hex).setOrigin(0, 0).setDepth(-3));
		const picture = drawPicture(scene, this.#art, {
			x: 0,
			y: 0,
			width,
			height
		}, onLoaded, {
			focusY: .3,
			scaleToSlot: true
		});
		this.#drawn = picture?.texture.key ?? null;
		if (!picture) return;
		this.#objects.push(picture.setDepth(-2));
		const wash = scene.add.graphics().setDepth(-1);
		this.#objects.push(wash);
		const steps = 16;
		for (let i = 0; i < steps; i++) {
			const top = Math.round(height * i / steps);
			wash.fillStyle(surface.paper.hex, WASH_TOP + .17999999999999994 * i / 15).fillRect(0, top, width, Math.round(height * (i + 1) / steps) - top);
		}
	}
};
// src/scenes/player-stats-everyone.ts
/**
* Everyone's side of Your stats: the numbers (read on first use, never at launch; once per visit unless the read failed)
* and "Share my games" (one press turns sharing on, as the Settings row does).
*/
var StatsEveryone = class {
	/** Everyone's numbers, as far as they have been read. */
	global = { kind: "idle" };
	/** The last press on "Share my games" failed. */
	shareFailed = false;
	#busy = false;
	/** When "Share my games" first appeared (ms), so a press in its first moments is ignored; null while it is not shown. */
	#shownAt = null;
	/** A new visit. */
	reset() {
		this.global = { kind: "idle" };
		this.shareFailed = false;
		this.#busy = false;
		this.#shownAt = null;
	}
	/** A failed read is tried again each time Everyone is chosen. */
	retryIfUnavailable() {
		if (this.global.kind === "unavailable") this.global = { kind: "idle" };
	}
	/** Whether the numbers still have to be read (Everyone is on show and nothing has asked yet). */
	get wantsRead() {
		return this.global.kind === "idle";
	}
	/** Reads everyone's numbers; `done` is called when they arrive. */
	async read(done) {
		this.global = { kind: "reading" };
		this.global = await loadGlobalStats();
		done();
	}
	/** Whether the share control is on show now (Everyone, sharing off): its first moments ignore a press. */
	noteShare(shown) {
		if (!shown) this.#shownAt = null;
		else this.#shownAt ??= performance.now();
	}
	/** One press on "Share my games": true when sharing was turned on, false when saving failed, null when ignored. */
	async share() {
		if (this.#busy || readConsent() === "on") return null;
		if (this.#shownAt === null || !askAnswerAllowed(this.#shownAt, performance.now())) return null;
		this.#busy = true;
		const saved = await shareFinishedGamesNow();
		this.#busy = false;
		this.shareFailed = !saved;
		return saved;
	}
};
// src/scenes/player-stats-state.ts
/**
* What Your stats remembers while the app runs, and the small pure helpers its scene shares: the tab and hero the player
* last looked at, the filter chips' choice, whose numbers are on show, the Matchups choices and each grid's cursor. Kept
* across visits like the tab, so a return finds the screen as it was left.
*/
var mem = {
	tab: "overview",
	hero: 0,
	filter: {},
	source: "you",
	cameFrom: null,
	hideSignature: false,
	filtersOpen: false,
	grid: "heroes",
	counts: false,
	played: true,
	flipped: false,
	view: "heat"
};
/** Each grid keeps its own cursor, a flipped one apart from the other. */
var cursors = /* @__PURE__ */ new Map();
var gridKey = () => `${mem.grid}:${mem.flipped}`;
var cursorOf = () => cursors.get(gridKey()) ?? {
	row: 0,
	column: 0
};
var setCursor = (cursor) => void cursors.set(gridKey(), cursor);
/** The next of `options` after `current`, or the first (undefined: All) after the last. */
function stepOf(options, current) {
	const at = current === void 0 ? -1 : options.indexOf(current);
	return at + 1 < options.length ? options[at + 1] : void 0;
}
/** The filter a chip press asks for: the one steps to the next hero, villain or difficulty; Clear puts every one back. */
function nextFilterOf(options, filter, which) {
	if (which === "clear") return {};
	if (which === "hero") return {
		...filter,
		hero: stepOf(options.heroes.map((h) => h.id), filter.hero)
	};
	if (which === "villain") return {
		...filter,
		villain: stepOf(options.villains, filter.villain)
	};
	return {
		...filter,
		difficulty: stepOf(options.difficulties, filter.difficulty)
	};
}
/** A pad's LT or RT glyph; nothing on a keyboard, which has no triggers. */
var triggerSpecs = (trigger) => (set, snapshot) => {
	if (set !== "pad") return null;
	const glyph = layerTriggerGlyph(trigger, snapshot.state, snapshot.settings);
	return glyph ? [glyph] : null;
};
/** The glyph for the You / Everyone switch: a plain press of View on a pad, Shift+B (Shift+N) on a keyboard. */
var sourceSwitchSpecs = (set, snapshot) => specsForShortcuts([set === "pad" ? "peek" : "log"], snapshot);
/** Covering scenes that can be running under the stats overlay, never over it (`screenHoverArea`'s `beneath`). */
var UNDER_STATS = [
	SCENES.pause,
	SCENES.settings,
	SCENES.choice,
	SCENES.inspect,
	SCENES.villainPhase,
	SCENES.roundDebrief,
	SCENES.rules,
	SCENES.endTurnConfirm,
	SCENES.pileView,
	SCENES.deckLeft,
	SCENES.schemeFan,
	SCENES.evidence,
	SCENES.campaignBeat,
	SCENES.teamUpInfo,
	SCENES.holdOn
];
/** Every element under `root`, through open shadow roots, that is a card's picture (`card-id`, or `data-card-id`), in document order. */
function collectCardPictures(root) {
	const found = [];
	const visit = (node) => {
		for (const element of node.querySelectorAll("*")) {
			const cardId = element.getAttribute("card-id") || element.dataset?.cardId;
			if (cardId) found.push({
				cardId,
				element
			});
			if (element.shadowRoot) visit(element.shadowRoot);
		}
	};
	if (root instanceof HTMLElement && root.shadowRoot) visit(root.shadowRoot);
	return found;
}
// src/scenes/player-stats-input.ts
/** What Back says, by the screen it goes to. */
var BACK_LABELS = {
	[SCENES.title]: "stats.back.title",
	[SCENES.decks]: "stats.back.decks",
	[SCENES.trophyRoom]: "stats.back.trophies"
};
/** The control height the glyphs on the chips and the switch are drawn for. */
var CONTROL_HEIGHT = 44;
var TAB_HINT_HEIGHT = 14;
/** The pictures a Matchups axis shows: rows are scenarios unless flipped, and a modular set has none. */
function matchupPicturesOf(looks) {
	const scenarios = (axis) => axis === "row" !== mem.flipped;
	return {
		picture: (axis, id) => scenarios(axis) ? looks.villain(id) : mem.grid === "heroes" ? looks.hero(id) : null,
		cardId: (axis, id) => {
			const scenario = scenarios(axis) ? currentScenarios().find((s) => s.id === id) : void 0;
			const cardId = scenario ? scenarioCardIdOf(scenario) : !scenarios(axis) && mem.grid === "heroes" ? id : null;
			return cardId && currentCardsById().has(cardId) ? cardId : null;
		}
	};
}
function statsInputOf(env) {
	const { glyphs } = env;
	return {
		stats: env.stats,
		sync: env.sync ?? null,
		failed: env.failed,
		source: mem.source,
		tab: mem.tab,
		hero: mem.hero,
		hideSignature: mem.hideSignature,
		filter: mem.filter,
		filtersOpen: mem.filtersOpen,
		global: env.global,
		sharing: readConsent() === "on",
		shareFailed: env.shareFailed,
		backfill: backfillProgress(),
		matchups: {
			kind: mem.grid,
			counts: mem.counts,
			played: mem.played,
			flipped: mem.flipped,
			view: mem.view,
			cursor: cursorOf()
		},
		names: POOL_STATS_NAMES,
		backLabel: t(env.overlay ? "stats.back.back" : BACK_LABELS[env.from ?? SCENES.trophyRoom] ?? "stats.back.back"),
		phone: env.phone,
		width: env.width,
		deps: {
			...env.looks.deps,
			linkGames: !env.overlay
		},
		matchupPictures: matchupPicturesOf(env.looks),
		glyphs: {
			shortcut: (key, ids) => glyphs.glyph(`stats:${key}`, ids, "paper", CONTROL_HEIGHT),
			trigger: (key, which) => glyphs.glyph(`stats:${key}`, [], "paper", CONTROL_HEIGHT, "inside", triggerSpecs(which))
		},
		backGlyph: glyphs.glyph("stats:back", ["cancel"], "ink", CONTROL_HEIGHT),
		tabsGlyph: glyphs.glyph("stats:tabs", ["zonePrevious", "zoneNext"], "paper", TAB_HINT_HEIGHT),
		sourceGlyph: env.phone ? void 0 : glyphs.glyph("stats:source", [], "ink", CONTROL_HEIGHT, "inside", sourceSwitchSpecs)
	};
}
// src/scenes/player-stats-mount.ts
function mountStatsPage(scene, options) {
	const { width, height } = scene.scale.gameSize;
	const page = mountElement(scene, "mc-player-stats-page", {
		x: 0,
		y: 0,
		width,
		height
	});
	const { element, region } = page;
	element.addEventListener("mc-player-stats", (event) => options.heard(event.detail));
	element.addEventListener(STATS_RENDERED, options.rendered);
	options.pictures.watch(element);
	const unbind = bindStopFocus(element, options.focused);
	const cards = new CardEvents(region);
	cards.onInspect = (cardId, face) => scene.scene.launch(SCENES.inspect, { card: {
		cardId,
		face: face ?? { kind: "front" }
	} });
	const hover = new HoverPreview(scene, {
		cardIds: () => cards.hovered(),
		area: (pointer) => screenHoverArea(scene, pointer, { beneath: options.overlay ? UNDER_STATS : [] })
	});
	region.forwardMouseMoves(() => hover.suppress());
	region.setHoles(() => {
		const popover = hover.shownRect;
		return popover ? [popover] : [];
	});
	return {
		page,
		hover,
		cards,
		unbind
	};
}
// src/scenes/player-stats-debug.ts
function installStatsDebug(deps) {
	window.__mcStatsDebug = {
		hoverShown: () => deps.hover()?.shownKey ?? null,
		hoverRect: () => deps.hover()?.shownRect ?? null,
		hoverCards: () => {
			const mounted = deps.page();
			return mounted ? collectCardPictures(mounted.element).map(({ cardId, element }) => ({
				cardId,
				...mounted.region.rectOf(element)
			})) : [];
		},
		grid: () => {
			const grid = deps.page()?.element.grid;
			const scroller = grid?.scroller;
			return grid && scroller ? {
				pan: {
					x: scroller.scrollLeft,
					y: scroller.scrollTop
				},
				cursor: grid.cursor,
				readout: grid.readout,
				counts: mem.counts
			} : null;
		},
		backdrop: () => deps.backdrop().drawn
	};
}
// src/scenes/player-stats-stops.ts
/**
* Your stats' focus stops, read from its page of elements (`dom/element-stops.ts`): every `data-stop` part with a live
* rect, the Matchups grid as the one stop whose arrows walk its cells, and the list's own keys for paging.
*/
/** The page's stops, once it and its children have rendered. */
async function readStops(mounted) {
	await settleElements(mounted.element);
	const { element, region } = mounted;
	const stops = new Map(focusStopsOf(element, (target) => region.rectOf(target)));
	const grid = element.grid;
	if (grid && stops.has("grid:cell")) stops.set("grid:cell", {
		rect: () => region.rectOf(grid.cursorCell ?? grid.scroller ?? grid),
		view: () => region.rectOf(grid.scroller ?? grid),
		activate: () => void 0,
		ensureVisible: () => grid.reveal(),
		steer: (direction) => grid.step(direction)
	});
	return stops;
}
/** The keys of the list's stops, in reading order. */
var listKeysOf = (page) => {
	const list = page.element.list;
	return list ? collectStops(list).map((stop) => stop.key) : [];
};
/** The stop Page Up / Page Down lands on in the list, from the one focused (or the matching end). */
function pagedKeyOf(page, focused, direction) {
	const keys = listKeysOf(page);
	const at = keys.indexOf(focused ?? "");
	const view = page.element.list?.scroller?.clientHeight ?? 300;
	const target = pageTarget(keys.map((_, i) => i), at === -1 ? null : at, direction, Math.max(1, Math.floor(view / 80)));
	return target === void 0 ? void 0 : keys[target];
}
// src/scenes/player-stats.ts
/**
* Your stats: a tabbed dashboard of what the player's finished games say about how they play. The whole screen is one page
* element, `mc-player-stats-page` (`views/player-stats/`), made of section elements (`components/player-stats/`), worded by
* `view/player-stats-page-model.ts`. This scene mounts it, sets its properties, handles its `mc-player-stats` events and
* keeps the focus route, the card hover popover and what outlives a visit (`player-stats-state.ts`).
*
* Opened two ways (`PlayerStatsData`): as a screen from the Title, Decks & Collection or the Trophy Room (Back goes to
* that screen), or as an overlay over Settings or Pause (Back closes it, and the scene under it takes input again).
*/
var PlayerStatsScene = class extends __webpack_exports__default.Scene {
	/** Counts reads of the saves, so a fold that answers after a newer one began is dropped (`#load`). */
	#loads = 0;
	#data = {};
	#page = null;
	#route = null;
	#hover = null;
	#cards = null;
	#unbind = null;
	#alive = false;
	#glyphs;
	#stats = null;
	#failed = false;
	/** The leases this screen holds on its mounted card and hero pictures (`dom/picture-leases.ts`). */
	#pictures = new PictureLeases();
	#offArt = [];
	#syncQueued = false;
	/** The wallpaper behind the panel. */
	#backdrop;
	/** Everyone's numbers and sharing. */
	#everyone = new StatsEveryone();
	/** Device sync's chip at the top of the body (`sync/sync-chip-watch.ts`), while the screen is open. */
	#sync = null;
	constructor() {
		super(SCENES.playerStats);
	}
	init(data) {
		this.#data = data ?? {};
	}
	create() {
		this.#alive = true;
		this.#stats = null;
		this.#failed = false;
		this.#everyone.reset();
		this.#page = null;
		const under = this.#data.overlay && this.#data.from ? this.scene.get(this.#data.from) : null;
		if (under) {
			under.input.enabled = false;
			if (under.input.keyboard) under.input.keyboard.enabled = false;
		}
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		this.#backdrop = new StatsBackdrop(this);
		this.#glyphs = new ControlGlyphs(this, () => this.#compose());
		this.scale.on("resize", this.#onResize, this);
		resetHoverCards(this);
		this.#offArt = watchStatsArt(this, {
			redraw: () => this.#compose(),
			reload: () => void this.#load()
		});
		this.#offArt.push(onSyncApplied(() => void this.#load()));
		this.#sync = watchSyncChip(() => this.#compose());
		const mounted = mountStatsPage(this, {
			overlay: under !== null,
			pictures: this.#pictures,
			heard: (detail) => this.#heard(detail),
			rendered: () => this.#queueStops(),
			focused: (key) => this.#route?.focusKey(key)
		});
		this.#page = mounted.page;
		this.#hover = mounted.hover;
		this.#cards = mounted.cards;
		this.#unbind = mounted.unbind;
		this.#route = new FocusRoute(this, {
			ring: domFocusRing,
			onCancel: () => this.#back(),
			onTab: (direction) => this.#stepTab(direction),
			onTrigger: (trigger) => {
				if (mem.tab === "matchups") this.#setGrid(trigger === "lt" ? "heroes" : "modulars", true);
				else this.#stepHero(trigger === "lt" ? -1 : 1, true);
			},
			onPage: (direction) => this.#pageFocus(direction),
			onHomeEnd: (edge) => this.#focusEdge(edge),
			onScroll: (dx, dy) => {
				const page = this.#page?.element;
				page?.grid?.scroller?.scrollBy({
					left: dx,
					top: dy
				});
				const column = page?.list?.scroller;
				if (column) scrollRegionBy(column, { top: dy });
			},
			onToggle: () => this.#focusFilters(),
			onLog: () => this.#chooseSource(mem.source === "you" ? "everyone" : "you", true),
			blocked: () => this.scene.isActive(SCENES.inspect),
			reachAcross: () => (this.#page?.element.grid ?? null) !== null
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#alive = false;
			this.#pictures.dispose();
			for (const off of this.#offArt) off();
			this.#offArt = [];
			this.#sync?.stop();
			this.#sync = null;
			this.#glyphs.dispose();
			this.#hover?.destroy();
			this.#hover = null;
			this.#cards?.destroy();
			this.#cards = null;
			this.#unbind?.();
			this.#unbind = null;
			this.scale.off("resize", this.#onResize, this);
			this.#page = null;
			if (under) {
				under.input.enabled = true;
				if (under.input.keyboard) under.input.keyboard.enabled = true;
			}
		});
		installStatsDebug({
			page: () => this.#page,
			hover: () => this.#hover,
			backdrop: () => this.#backdrop
		});
		this.#backdrop.draw(() => this.#alive && this.#onResize());
		this.#compose();
		if (!under) fadeScreenIn(this);
		this.#load(true);
	}
	#onResize() {
		this.#backdrop.draw(() => this.#alive && this.#onResize());
		this.#compose();
	}
	/** Reads the saves and folds them; `first`: the visit's first read, which applies the tab and hero it opened on. */
	async #load(first = false) {
		const token = ++this.#loads;
		try {
			const stats = await loadPlayerStats(await appSession().store.listSaves(), void 0, mem.filter);
			if (!this.#alive || token !== this.#loads) return;
			this.#stats = stats;
			if (first && this.#data.tab) {
				mem.tab = this.#data.tab;
				mem.source = "you";
				mem.cameFrom = null;
			}
			const hero = first && this.#data.heroId ? stats.heroCards.findIndex((h) => h.identityCardId === this.#data.heroId) : -1;
			if (hero >= 0) mem.hero = hero;
		} catch {
			if (token !== this.#loads) return;
			this.#failed = true;
		}
		if (token === this.#loads) this.#compose();
	}
	#back() {
		if (this.#data.overlay) {
			this.scene.stop();
			return;
		}
		this.scale.off("resize", this.#onResize, this);
		goToScreen(this, this.#data.from ?? SCENES.trophyRoom, this.#data.backData ?? {});
	}
	#sourceState() {
		return {
			source: mem.source,
			tab: mem.tab,
			cameFrom: mem.cameFrom
		};
	}
	#applySource(state) {
		mem.source = state.source;
		mem.tab = state.tab;
		mem.cameFrom = state.cameFrom;
	}
	#tabs() {
		return this.#stats ? statsTabsFor(mem.source, statsTabsOf(this.#stats)).map((tab) => tab.id) : [];
	}
	/** Whether the keyboard or a pad (not a finger or a mouse) is the input in use: only then does focus follow a change. */
	#byKeys() {
		const mode = this.#glyphs.snapshot?.state.mode;
		return mode === "keyboard" || mode === "pad";
	}
	#setTab(tab, focus) {
		mem.tab = tab;
		this.#compose();
		if (focus) this.#route?.focusKey(`tab:${tab}`);
	}
	#stepTab(direction) {
		const tabs = this.#tabs();
		if (tabs.length === 0) return;
		const at = Math.max(0, tabs.indexOf(mem.tab));
		this.#setTab(tabs[(at + direction + tabs.length) % tabs.length], true);
	}
	/** `byKeys`: LT / RT moved focus to the hero's chip; a tapped arrow keeps its own focus. */
	#stepHero(direction, byKeys) {
		const count = this.#stats?.heroCards.length ?? 0;
		if (mem.tab !== "cards" || count < 2) return;
		mem.hero = ((mem.hero + direction) % count + count) % count;
		this.#compose();
		if (byKeys) this.#route?.focusKey(`hero:${heroAt(this.#stats, mem.hero).identityCardId}`);
	}
	#chooseSource(source, focus) {
		if (mem.source === source || !this.#stats) return;
		const own = statsTabsOf(this.#stats).map((tab) => tab.id);
		this.#applySource(switchSource(this.#sourceState(), source, own));
		if (source === "everyone") this.#everyone.retryIfUnavailable();
		this.#compose();
		if (focus) this.#route?.focusKey(`source:${source}`);
	}
	#setGrid(kind, focus) {
		mem.grid = kind;
		this.#compose();
		if (focus) this.#route?.focusKey(`grid:${kind}`);
	}
	#setView(view) {
		mem.view = view;
		this.#compose();
	}
	/** The grid on show, flipped if the Flip chip is on. */
	#matchup() {
		return shownGridOf(this.#stats.matchups[mem.grid], mem.flipped);
	}
	/** Opens the Focus view on `row`; a keyboard or pad lands on its side list (or its stepper where there is none). */
	#openFocus(row) {
		setCursor({
			...cursorOf(),
			row
		});
		mem.view = "focus";
		this.#compose();
		if (this.#byKeys()) this.#route?.focusKey(this.scale.width < 720 ? "focus:next" : `side:${row}`);
	}
	/** Picks the row the Focus view shows, by the side list or the stepper. */
	#stepFocus(row) {
		const count = this.#matchup().rows.length;
		setCursor({
			...cursorOf(),
			row: (row % count + count) % count
		});
		this.#compose();
	}
	/** The filter chips step through what your games hold, from All; a change folds the games again. */
	#filter(which) {
		if (which === "toggle") {
			mem.filtersOpen = !mem.filtersOpen;
			this.#compose();
			return;
		}
		const options = this.#stats?.filterOptions;
		if (!options) return;
		mem.filter = nextFilterOf(options, mem.filter, which);
		mem.hero = 0;
		this.#compose();
		this.#load();
	}
	/** X (G / H): to the filter chips, opening them on a phone (on Everyone, which has none, to the You / Everyone chips). */
	#focusFilters() {
		const has = (key) => this.#stops.has(key);
		if (has("filter:toggle") && !mem.filtersOpen) {
			mem.filtersOpen = true;
			this.#compose();
			this.#route?.focusKey("filter:hero");
			this.#queueStops();
			return;
		}
		if (has("filter:hero")) this.#route?.focusKey("filter:hero");
		else if (has(`source:${mem.source}`)) this.#route?.focusKey(`source:${mem.source}`);
	}
	/** Reads everyone's numbers (the first time Everyone is shown) and draws again when they arrive. */
	async #fetchGlobal() {
		await this.#everyone.read(() => {
			if (this.#alive) this.#compose();
		});
	}
	/** One press turns sharing on, as the Settings row does; only games finished from now on are ever shared. */
	async #share() {
		const saved = await this.#everyone.share();
		if (saved === null || !this.#alive) return;
		this.#compose();
		if (saved && this.#byKeys()) this.#route?.focusKey(`source:${mem.source}`);
	}
	/** Opens a record's game in Game review (Past games); its Back comes back here, to the same tab. */
	#openGame(gameId) {
		this.scale.off("resize", this.#onResize, this);
		goToScreen(this, SCENES.pastGames, {
			gameId,
			from: SCENES.playerStats,
			backData: {
				...this.#data,
				tab: mem.tab
			}
		});
	}
	/** A card the stats name, opened in Inspect (A or Y on its picture or its row): the pad's way to read it large. */
	#inspectCard(cardId) {
		if (!currentCardsById().has(cardId)) return;
		this.scene.launch(SCENES.inspect, { card: {
			cardId,
			face: { kind: "front" }
		} });
	}
	/** The page said something (a tap, or the focus route's click on a stop). */
	#heard(detail) {
		switch (detail.type) {
			case "back": return this.#back();
			case "source": return this.#chooseSource(detail.source, false);
			case "tab": return this.#setTab(detail.tab, false);
			case "filter": return this.#filter(detail.filter);
			case "share":
				this.#share();
				return;
			case "sync": return this.#sync?.syncNow();
			case "hero-step": return this.#stepHero(detail.direction, false);
			case "focus-step": return this.#stepFocus(cursorOf().row + detail.direction);
			case "focus-row": return this.#stepFocus(detail.row);
			case "open-focus": return this.#openFocus(detail.row);
			case "view": return this.#setView(detail.view);
			case "grid": return this.#setGrid(detail.kind, false);
			case "grid-toggle":
				if (detail.toggle === "counts") mem.counts = !mem.counts;
				else if (detail.toggle === "played") mem.played = !mem.played;
				else mem.flipped = !mem.flipped;
				return this.#compose();
			case "grid-cursor":
				setCursor({
					row: detail.row,
					column: detail.column
				});
				return;
			case "hide-signature":
				mem.hideSignature = !mem.hideSignature;
				return this.#compose();
			case "open-game": return this.#openGame(detail.gameId);
			case "card": return this.#inspectCard(detail.cardId);
		}
	}
	/** Sets the page from the saves and the choices. */
	#compose() {
		const mounted = this.#page;
		if (!this.#alive || !mounted) return;
		const { width, height } = this.scale.gameSize;
		const factor = formFactorFor(width, height);
		const phone = factor === "phone" || factor === "phoneLandscape";
		const stats = this.#stats;
		if (stats) {
			this.#applySource(settleSource(this.#sourceState()));
			const tabs = statsTabsFor(mem.source, statsTabsOf(stats));
			if (!tabs.some((tab) => tab.id === mem.tab)) mem.tab = tabs[0]?.id ?? "overview";
			if (mem.source === "everyone" && this.#everyone.wantsRead) this.#fetchGlobal();
		}
		const showShare = mem.source === "everyone" && readConsent() !== "on";
		this.#everyone.noteShare(showShare);
		if (stats && mem.tab === "matchups" && stats.matchups) {
			const matchup = this.#matchup();
			const cursor = cursorOf();
			setCursor({
				row: Math.min(Math.max(0, matchup.rows.length - 1), cursor.row),
				column: Math.min(Math.max(0, matchup.columns.length - 1), cursor.column)
			});
		}
		this.#pictures.begin();
		this.#glyphs.reset();
		resetHoverCards(this);
		const pictures = playerStatsLooks(this.#pictures);
		const model = statsPageModelOf(statsInputOf({
			stats,
			failed: this.#failed,
			global: this.#everyone.global,
			shareFailed: this.#everyone.shareFailed,
			overlay: this.#data.overlay === true,
			from: this.#data.from,
			phone,
			width,
			glyphs: this.#glyphs,
			looks: pictures,
			sync: this.#sync?.chip() ?? null
		}));
		this.#glyphs.settled();
		const { region, element } = mounted;
		region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		element.mode = phone ? "phone" : "wide";
		element.model = model;
		renderNow(element);
		this.#pictures.end();
		this.#hover?.onDraw();
		this.#queueStops();
	}
	#stops = /* @__PURE__ */ new Map();
	/** Reads the page's stops a frame after it drew, once its parts (every child, the lists' rows) have too. */
	#queueStops() {
		if (this.#syncQueued) return;
		this.#syncQueued = true;
		requestAnimationFrame(() => {
			this.#syncQueued = false;
			if (this.#alive) this.#syncStops();
		});
	}
	async #syncStops() {
		const mounted = this.#page;
		if (!mounted || !this.#route) return;
		const stops = await readStops(mounted);
		if (!this.#alive || mounted !== this.#page) return;
		this.#stops = stops;
		this.#route.set([...stops.keys()], stops);
		this.#hover?.onDraw();
	}
	#pageFocus(direction) {
		const mounted = this.#page;
		if (!mounted) return;
		if (mounted.element.grid) {
			mounted.element.grid.page(direction);
			this.#route?.focusKey("grid:cell");
			return;
		}
		const key = pagedKeyOf(mounted, this.#route?.focused ?? null, direction);
		if (key) this.#route?.focusKey(key);
	}
	#focusEdge(edge) {
		const grid = this.#page?.element.grid;
		if (grid) {
			grid.edge(edge);
			this.#route?.focusKey("grid:cell");
			return;
		}
		const keys = this.#page ? listKeysOf(this.#page) : [];
		const key = edge === "home" ? keys[0] : keys.at(-1);
		if (key) this.#route?.focusKey(key);
	}
};
export { PlayerStatsScene };
