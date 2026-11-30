import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { C as c, G as i$2, J as b, K as A, S as glyphLabelShift, V as ThemeStyles, X as i$1, _ as McPress, a as focusStopsOf, b as o, c as scrollRegionBy, f as mountElement, r as bindStopFocus, s as ScrollRegionController, t as domFocusRing, w as CardWatchController } from "./dom-ring-DIjOu6gq.js";
import { t as ScrollMemory } from "./scroll-memory-BJh9r3du.js";
import { t as hintGlyphOf } from "./hint-glyph-H7a-DDLG.js";
import { t as isBarOwnPress } from "./top-bar-press-B60EvcEj.js";
import { t as FeatureElement } from "./feature-element-Cv7aVlLH.js";
import { i as oneOfAt, n as defineFeature } from "./feature-relay-DTyu1jQK.js";
import { t as ownedTabId } from "./tab-activation-DMe6IaD7.js";
import { b as parsePackAchievements, c as customCardPrefix, d as isPackCoverPath, f as isPackId, p as isSafePackPath, r as PACK_KINDS, x as parsePackCardImagePath } from "./packs-Cx7JSjdH.js";
import { G as officialCardsByPictureCode, f as currentCardsById, g as currentPool } from "./pool-H7vPnMc2.js";
import { t as bindRegionCards } from "./region-card-interaction-BaZgYlRV.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { h as renderNow } from "./input-DMPENlYx.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { d as defaultFaceFor, m as packPictureCodes, o as artFor, s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { l as heroPicture, u as isPhoneWidth } from "./campaign-chrome-CWcGWpa0.js";
import { l as refreshPackArt, o as packFileArt, r as houseRuleFaceFor, t as PackLeases } from "./pack-art-B4J1_eE9.js";
import { i as loadCatalog, s as packFetchFor } from "./catalog-DN4T1J2s.js";
import { r as onArtChange } from "./language-change-FOdj55m0.js";
import { a as sharedPackStore, c as packStateOf, i as refreshActivePacks, o as SUPPORTED_DSL_FEATURES, r as onActivePackStatuses, s as formatBytes, t as activePackStatuses } from "./active-packs-BuO9aId4.js";
import { nc as validateCard } from "./src-CjKF1qqL.js";
import { f as faceModelOf, l as resetHoverCards, p as statLineOf } from "./card-hover-preview-CFsrLbyE.js";
import { b as surface, m as motion } from "./tokens-73oS1jOt.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { i as holdScreenFor, n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { t as cardInspectModel } from "./inspect-model-x0RNV9Ub.js";
import { a as tPlural, i as t } from "./translate-7QrPtBxA.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { n as bindTextFieldEscape } from "./text-field-escape-DFcB3uix.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { c as openReportIssue, i as notePackUpdates } from "./pack-updates-D-pxuOYS.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as loadedPacks } from "./pack-registry-v1TXLJl5.js";
import { d as refreshUnlocks } from "./progression-CQTdvYyC.js";
import { t as CLIENT_VERSION } from "./version-CV8y2rRT.js";
// src/components/mod-store/shared/mod-store-events.types.ts
var MOD_STORE_EVENT = "mc-mod-store";
/** Not a press, so not guarded: the page or one of its parts finished drawing, and the focus stops may have changed. */
var MOD_STORE_RENDERED = "mc-mod-store-rendered";
// src/components/mod-store/shared/mod-store-events.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against ModStoreEventDetail). */
var MOD_STORE_FEATURE = defineFeature(MOD_STORE_EVENT, {
	back: {},
	about: {},
	tab: { tab: ["string"] },
	"toggle-finders": {},
	sort: {},
	chip: { id: ["string"] },
	clear: {},
	"update-all": { action: oneOfAt()([
		"update-all",
		"stop",
		"show-failed"
	]) },
	retry: {},
	"open-pack": { id: ["string"] },
	creator: { name: ["string"] },
	"pack-action": { action: oneOfAt()([
		"remove",
		"install",
		"update",
		"confirm-remove",
		"cancel-remove"
	]) },
	card: { key: ["string"] },
	notice: { answer: oneOfAt()(["close", "report"]) }
});
// src/components/mod-store/shared/ModStoreElement.ts
/** The base of the Mod Store's elements: one typed way to speak to the scene (`mc-mod-store`). */
var ModStoreElement = class extends FeatureElement {
	feature = MOD_STORE_FEATURE;
};
// src/components/mod-store/mc-mod-beta-caption/mc-mod-beta-caption.styles.ts
/** The phone's caption is smaller and shorter; the wide one has room for a bigger lead-in and words. */
var McModBetaCaptionStyles = i$1`
  :host {
    display: block;
    padding: 0 4px 4px 0;
  }
  .box {
    display: flex;
    align-items: stretch;
    gap: 20px;
    padding: 12px;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
    /* The hard offset shadow of a comic caption. */
    box-shadow: 4px 4px 0 var(--mc-fill-ink);
  }
  .heading {
    flex: none;
    align-self: center;
    font-family: var(--mc-font-display);
    font-size: 20px;
    letter-spacing: 1px;
    line-height: 0.9;
    text-transform: uppercase;
  }
  .rule {
    flex: none;
    width: 2px;
    background: var(--mc-fill-ink);
  }
  .body {
    flex: 1;
    min-width: 0;
    font-size: var(--mc-small-12, 14px);
    line-height: 1.25;
  }
  :host([size="phone"]) .box {
    padding: 8px;
    gap: 12px;
  }
  :host([size="phone"]) .heading {
    font-size: 16px;
  }
  :host([size="phone"]) .body {
    font-size: 12px;
  }
`;
// src/components/mod-store/mc-mod-beta-caption/McModBetaCaption.ts
/**
* # Beta caption
* The comic narration box above the store's tabs: caution yellow, an ink border, a hard offset shadow, square corners and
* no tail (so it never reads as a speech bubble). Its heading, a thin ink rule, then the words.
*
* @element mc-mod-beta-caption
*/
var McModBetaCaption = class extends i$2 {
	static styles = [ThemeStyles, McModBetaCaptionStyles];
	static properties = {
		size: {
			type: String,
			reflect: true
		},
		heading: { type: String },
		body: { type: String }
	};
	constructor() {
		super();
		this.size = "wide";
		this.heading = "";
		this.body = "";
	}
	render() {
		return b`<div class="box">
      <span class="heading">${this.heading}</span>
      <span class="rule"></span>
      <span class="body">${this.body}</span>
    </div>`;
	}
};
// src/components/mod-store/mc-mod-beta-caption/mc-mod-beta-caption.ts
if (!customElements.get("mc-mod-beta-caption")) customElements.define("mc-mod-beta-caption", McModBetaCaption);
// src/components/mod-store/mc-mod-tabs/mc-mod-tabs.styles.ts
var McModTabsStyles = i$1`
  :host {
    display: flex;
    gap: 8px;
    container-type: inline-size;
  }
  mc-tab-rail {
    flex: 1;
    min-width: 0;
    --mc-tab-height: 44px;
  }
  mc-search-toggle {
    flex: none;
  }
  /* Six tabs on a narrow row would cut their words short: there they take two rows of three. */
  @container (max-width: 540px) {
    mc-tab-rail {
      --mc-tab-basis: 33.33%;
    }
  }
`;
// src/components/mod-store/mc-mod-tabs/McModTabs.ts
/**
* # Mod Store tabs
* The six tabs (All, Heroes, Scenarios, Extras, Installed, Credits) as one rail, which wraps into two rows of three where
* six tabs would cut their words short; on a phone the magnifier beside it folds the search box, sort and chips away or
* brings them back. `LB / RB` step the tabs through the scene.
*
* @element mc-mod-tabs
* @fires mc-mod-store - `{ type: "tab", tab }` and `{ type: "toggle-finders" }`.
*/
var McModTabs = class extends ModStoreElement {
	static styles = [ThemeStyles, McModTabsStyles];
	static properties = {
		tabs: { attribute: false },
		selected: { type: String },
		toggleLabel: {
			type: String,
			attribute: "toggle-label"
		},
		toggleShown: {
			type: Boolean,
			attribute: "toggle-shown"
		},
		toggleOpen: {
			type: Boolean,
			attribute: "toggle-open"
		}
	};
	constructor() {
		super();
		this.tabs = [];
		this.selected = "";
		this.toggleLabel = "";
		this.toggleShown = false;
		this.toggleOpen = false;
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
        prefix="tab:"
        @mc-activate=${this.#activate}
      ></mc-tab-rail>
      ${this.toggleShown ? b`<mc-search-toggle
              data-stop="finders-toggle"
              data-key="finders-toggle"
              .label=${this.toggleLabel}
              ?selected=${this.toggleOpen}
              @mc-press=${() => this.emit({ type: "toggle-finders" })}
            ></mc-search-toggle>` : A}`;
	}
};
// src/components/mod-store/mc-mod-tabs/mc-mod-tabs.ts
if (!customElements.get("mc-mod-tabs")) customElements.define("mc-mod-tabs", McModTabs);
// src/components/mod-store/mc-mod-message/mc-mod-message.styles.ts
var McModMessageStyles = i$1`
  :host {
    display: block;
  }
  .text {
    display: block;
    font-size: 14px;
    line-height: 1.25;
    opacity: 0.6;
  }
  .retry {
    display: block;
    width: 160px;
    height: 44px;
    margin-top: 12px;
  }
  :host([kind="offline"]) {
    display: flex;
    align-items: center;
    min-height: 34px;
    padding: 6px 12px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  :host([kind="offline"]) .text {
    font-weight: 800;
    font-size: 12px;
    opacity: 1;
  }
`;
// src/components/mod-store/mc-mod-message/McModMessage.ts
/**
* # Mod Store message
* A line the store says in place of a list: loading, the catalog could not be reached (with Try again), no packs here, no
* match; or, as the `offline` banner, an ink strip over the grid saying the list is the saved copy.
*
* @element mc-mod-message
* @fires mc-mod-store - `{ type: "retry" }` on Try again.
*/
var McModMessage = class extends ModStoreElement {
	static styles = [ThemeStyles, McModMessageStyles];
	static properties = {
		kind: {
			type: String,
			reflect: true
		},
		text: { type: String },
		retryLabel: {
			type: String,
			attribute: "retry-label"
		}
	};
	constructor() {
		super();
		this.kind = "plain";
		this.text = "";
		this.retryLabel = "";
	}
	render() {
		return b`<span class="text">${this.text}</span> ${this.retryLabel ? b`<mc-button
              class="retry"
              kind="primary"
              data-stop="retry"
              data-key="retry"
              .label=${this.retryLabel}
              @mc-press=${() => this.emit({ type: "retry" })}
            ></mc-button>` : A}`;
	}
	updated() {
		this.emitRendered();
	}
};
// src/components/mod-store/mc-mod-message/mc-mod-message.ts
if (!customElements.get("mc-mod-message")) customElements.define("mc-mod-message", McModMessage);
// src/components/mod-store/mc-mod-update-bar/mc-mod-update-bar.styles.ts
var McModUpdateBarStyles = i$1`
  :host {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    padding: 10px;
    background: var(--mc-fill-card);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
  }
  .words {
    flex: 1 1 200px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 4px;
    min-height: 44px;
  }
  .text {
    font-weight: 800;
    font-size: 13px;
    line-height: 1.2;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    overflow: hidden;
  }
  .text.running {
    font-size: 11px;
    -webkit-line-clamp: 1;
  }
  mc-progress-bar {
    --mc-progress-border: 2px;
    --mc-progress-line: var(--mc-line-ink);
    --mc-progress-fill: var(--mc-fill-heal);
  }
  .buttons {
    flex: none;
    display: flex;
    gap: 10px;
  }
  mc-button {
    width: 200px;
    height: 44px;
  }
  mc-button.show {
    width: 150px;
  }
  /* A phone: the buttons take their own row under the words, sharing it. */
  :host([size="phone"]) .buttons {
    flex: 1 1 100%;
  }
  :host([size="phone"]) mc-button,
  :host([size="phone"]) mc-button.show {
    flex: 1;
    width: auto;
    min-width: 0;
  }
  :host([size="phone"]) .buttons:has(mc-button:only-child) {
    flex: none;
    width: 128px;
  }
`;
// src/components/mod-store/mc-mod-update-bar/McModUpdateBar.ts
/**
* # Update all bar
* The bar over the grid (issue #957) when an installed pack has an update or a run has news: its words (and the run's
* progress bar) on the left; "Update all" or "Stop" on the right, and "Show them" for failed packs the tab or search hid.
* A phone with two buttons puts them in a row under the words.
*
* @element mc-mod-update-bar
* @fires mc-mod-store - `{ type: "update-all", action }` with `update-all`, `stop` or `show-failed`.
*/
var McModUpdateBar = class extends ModStoreElement {
	static styles = [ThemeStyles, McModUpdateBarStyles];
	static properties = {
		size: {
			type: String,
			reflect: true
		},
		bar: { attribute: false }
	};
	constructor() {
		super();
		this.size = "wide";
		this.bar = null;
	}
	#button(action) {
		const show = action.id === "show-failed";
		const key = show ? "update-all-show" : "update-all";
		return b`<mc-button
      class=${show ? "show" : "main"}
      kind=${action.id === "update-all" ? "primary" : "secondary"}
      data-stop=${key}
      data-key=${key}
      .label=${action.id === "update-all" ? `↑ ${action.label}` : action.label}
      ?disabled=${!action.enabled}
      @mc-press=${() => {
			if (action.enabled) this.emit({
				type: "update-all",
				action: action.id
			});
		}}
    ></mc-button>`;
	}
	render() {
		const bar = this.bar;
		if (!bar) return A;
		const actions = [bar.show, bar.action].filter((one) => one !== null);
		return b`<div class="words">
        <div class=${bar.fraction !== null ? "text running" : "text"}>${bar.text}</div>
        ${bar.fraction !== null ? b`<mc-progress-bar .fraction=${bar.fraction} .label=${bar.text}></mc-progress-bar>` : A}
      </div>
      <div class="buttons">
        ${c(actions, (action) => action.id, (action) => this.#button(action))}
      </div>`;
	}
};
// src/components/mod-store/mc-mod-update-bar/mc-mod-update-bar.ts
if (!customElements.get("mc-mod-update-bar")) customElements.define("mc-mod-update-bar", McModUpdateBar);
// src/components/mod-store/mc-mod-finders/mc-mod-finders.styles.ts
var McModFindersStyles = i$1`
  :host {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .controls {
    display: flex;
    gap: 8px;
  }
  mc-search-field {
    flex: 1;
    min-width: 0;
    height: 40px;
  }
  .sort {
    flex: none;
    width: 150px;
    height: 40px;
  }
  :host([size="phone"]) .sort {
    width: 112px;
  }
  .chips {
    display: flex;
    align-items: flex-start;
    gap: 8px;
  }
  mc-filter-bar {
    flex: 1;
    min-width: 0;
    --mc-chip-size: 11px;
  }
  .clear {
    flex: none;
    height: 40px;
    --mc-button-size: 11px;
  }
  .count {
    font-weight: 800;
    font-size: 11px;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
`;
// src/components/mod-store/mc-mod-finders/McModFinders.ts
/**
* # Mod Store finders
* The controls over a tab's grid (issue #734): the search box (a real input) and the sort, a row of chips (the creator
* picked on Credits, then the tab's tags, the most used first) with Clear at its end, and the count of what shows. A
* phone keeps one row of chips and its search behind the magnifier (`mc-mod-tabs`).
*
* The search box's own `mc-search` and `mc-search-focus` pass through untouched, so the region's guard can restore a field
* the scene refused.
*
* @element mc-mod-finders
* @fires mc-mod-store - `{ type: "sort" }`, `{ type: "chip", id }` and `{ type: "clear" }`.
*/
var McModFinders = class extends ModStoreElement {
	static styles = [ThemeStyles, McModFindersStyles];
	static properties = {
		size: {
			type: String,
			reflect: true
		},
		search: { attribute: false },
		sortLabel: {
			type: String,
			attribute: "sort-label"
		},
		chips: { attribute: false },
		clearLabel: {
			type: String,
			attribute: "clear-label"
		},
		countText: {
			type: String,
			attribute: "count-text"
		}
	};
	constructor() {
		super();
		this.size = "wide";
		this.search = {
			value: "",
			placeholder: "",
			clearLabel: ""
		};
		this.sortLabel = "";
		this.chips = [];
		this.clearLabel = "";
		this.countText = "";
	}
	/** The search box, for its caret (the scene's pad rules: A puts the caret in, B takes it out). */
	get searchField() {
		return this.renderRoot.querySelector("mc-search-field");
	}
	render() {
		const phone = this.size === "phone";
		return b`<div class="controls">
        <mc-search-field
          data-stop="search"
          data-key="search"
          .value=${this.search.value}
          .placeholder=${this.search.placeholder}
          .clearLabel=${this.search.clearLabel}
        ></mc-search-field>
        <mc-button
          class="sort"
          kind="secondary"
          data-stop="sort"
          data-key="sort"
          .label=${this.sortLabel}
          @mc-press=${() => this.emit({ type: "sort" })}
        ></mc-button>
      </div>
      ${this.chips.length > 0 || this.clearLabel ? b`<div class="chips">
              <mc-filter-bar
                .chips=${this.chips}
                prefix="chip:"
                stops
                .rows=${phone ? 1 : 2}
                .rowHeight=${40}
                @mc-activate=${(event) => {
			event.stopPropagation();
			this.emit({
				type: "chip",
				id: event.detail.id
			});
		}}
              ></mc-filter-bar>
              ${this.clearLabel ? b`<mc-button
                      class="clear"
                      kind="secondary"
                      hug
                      data-stop="chip:clear"
                      data-key="chip:clear"
                      .label=${this.clearLabel}
                      @mc-press=${() => this.emit({ type: "clear" })}
                    ></mc-button>` : A}
            </div>` : A}
      <div class="count">${this.countText}</div>`;
	}
	updated() {
		this.emitRendered();
	}
};
// src/components/mod-store/mc-mod-finders/mc-mod-finders.ts
if (!customElements.get("mc-mod-finders")) customElements.define("mc-mod-finders", McModFinders);
// src/components/mod-store/shared/ModStorePress.ts
/**
* The base of the Mod Store's own press controls (a pack tile, a creator row, a card of a pack): a `McPress` whose tap,
* and the focus route's `click()` and Inspect, raise one typed `mc-mod-store` event instead of `mc-pressed`. A subclass
* says which one in `pressed()`.
*/
var ModStorePress = class extends McPress {
	press() {
		if (this.disabled) return;
		const detail = this.pressed();
		if (detail) this.dispatchEvent(new CustomEvent(MOD_STORE_EVENT, {
			detail,
			bubbles: true,
			composed: true
		}));
	}
	/** The route's Inspect does what a tap does where a control has nothing else to offer. */
	inspect() {
		this.press();
	}
};
// src/components/mod-store/mc-pack-tile/mc-pack-tile.styles.ts
var McPackTileStyles = i$1`
  :host {
    display: block;
    height: 100%;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  mc-media-row {
    height: 100%;
  }
`;
// src/components/mod-store/mc-pack-tile/McPackTile.ts
/**
* # Pack tile
* One pack of the store's grid, the pack look of `mc-media-row`: its picture (the cover, the catalog's thumbnail, the
* featured card, or the pack's initial on ink while nothing has loaded), name, byline, summary, size and the state chip
* (a mark and the words, never colour alone; the call to action, Install or Update, is the red one). A tap, or the
* focus route's Enter, opens the pack's page.
*
* @element mc-pack-tile
* @fires mc-mod-store - `{ type: "open-pack", id }`.
*/
var McPackTile = class extends ModStorePress {
	static styles = [ThemeStyles, McPackTileStyles];
	static properties = {
		...ModStorePress.properties,
		tile: { attribute: false }
	};
	constructor() {
		super();
		this.tile = null;
	}
	pressed() {
		return this.tile ? {
			type: "open-pack",
			id: this.tile.id
		} : null;
	}
	willUpdate(changed) {
		if (changed.has("tile") && this.tile) {
			this.stop = `tile:${this.tile.id}`;
			this.setAttribute("data-key", this.stop);
		}
	}
	render() {
		const tile = this.tile;
		if (!tile) return A;
		return b`<mc-media-row
      .heading=${tile.name}
      .meta=${tile.meta}
      .summary=${tile.summary}
      .foot=${tile.foot}
      .badge=${tile.badge}
      ?solid=${tile.solid}
      .src=${tile.thumb.src ?? ""}
      .retry=${tile.thumb.retry ?? ""}
      .letter=${tile.letter}
      .fit=${tile.thumb.fit}
      .focusY=${.3}
    ></mc-media-row>`;
	}
};
// src/components/mod-store/mc-pack-tile/mc-pack-tile.ts
if (!customElements.get("mc-pack-tile")) customElements.define("mc-pack-tile", McPackTile);
// src/components/mod-store/mc-pack-grid/mc-pack-grid.styles.ts
/** Columns of 300px or more, rows 136px (120 on a phone); the 12px at the right is the scrollbar's room. */
var McPackGridStyles = i$1`
  :host {
    display: block;
    min-height: 60px;
  }
  .grid {
    height: 100%;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    grid-auto-rows: 136px;
    gap: 16px;
    align-content: start;
    padding-right: 12px;
  }
  :host([size="phone"]) .grid {
    grid-auto-rows: 120px;
    gap: 10px;
  }
`;
// src/components/mod-store/mc-pack-grid/McPackGrid.ts
/**
* # Pack grid
* The store's packs as a native scrolling grid of `mc-pack-tile`s: as many columns as fit three hundred pixels each, a
* row 136px tall (120 on a phone). Where it was scrolled to is kept by `listId` (a tab, under the filter it was left in)
* and put back when that list comes round again; `scrollFrom` going up sends it to the top (a new filter).
*
* @element mc-pack-grid
*/
var McPackGrid = class extends ModStoreElement {
	static styles = [ThemeStyles, McPackGridStyles];
	static properties = {
		size: {
			type: String,
			reflect: true
		},
		tiles: { attribute: false },
		listId: {
			type: String,
			attribute: "list-id"
		},
		scrollFrom: {
			type: Number,
			attribute: "scroll-from"
		},
		scrollMemory: { attribute: false }
	};
	constructor() {
		super();
		this.size = "wide";
		this.tiles = [];
		this.listId = "";
		this.scrollFrom = 0;
		this.scrollMemory = new ScrollMemory();
		this.#region = new ScrollRegionController(this, {
			scroller: () => this.scroller,
			key: () => this.listId,
			memory: () => this.scrollMemory,
			version: () => this.tiles,
			rendered: () => this.emitRendered()
		});
	}
	#region;
	/** The native scroller: what the pad's stick and paging move. */
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	willUpdate(changed) {
		if (changed.has("scrollFrom") && changed.get("scrollFrom") !== void 0) this.#region.reset();
	}
	render() {
		return b`<div class="scroller grid" data-key="list:grid">
      ${c(this.tiles, (tile) => tile.id, (tile) => b`<mc-pack-tile .tile=${tile}></mc-pack-tile>`)}
    </div>`;
	}
};
// src/components/mod-store/mc-pack-grid/mc-pack-grid.ts
if (!customElements.get("mc-pack-grid")) customElements.define("mc-pack-grid", McPackGrid);
// src/components/mod-store/mc-creator-row/mc-creator-row.styles.ts
var McCreatorRowStyles = i$1`
  :host {
    display: block;
    position: relative;
    height: 56px;
    padding: 6px 12px 0 20px;
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
    cursor: pointer;
    overflow: hidden;
    -webkit-tap-highlight-color: transparent;
  }
  .bar {
    position: absolute;
    left: 2px;
    top: 2px;
    bottom: 2px;
    width: 6px;
    background: var(--mc-fill-red);
  }
  .head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
  }
  .name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--mc-font-display);
    font-size: 24px;
    line-height: 1;
    letter-spacing: 0.5px;
    text-transform: uppercase;
  }
  .count {
    flex: none;
    font-weight: 800;
    font-size: 11px;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
    white-space: nowrap;
  }
  .line {
    margin-top: 2px;
    font-size: 12px;
    line-height: 1.2;
    opacity: 0.9;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 1;
    overflow: hidden;
  }
  :host([size="phone"]) {
    height: 72px;
  }
  :host([size="phone"]) .name {
    font-size: 20px;
  }
  :host([size="phone"]) .line {
    font-size: 11px;
    -webkit-line-clamp: 2;
  }
`;
// src/components/mod-store/mc-creator-row/McCreatorRow.ts
/**
* # Creator row
* One creator on the Credits tab: a red bar down the left edge, as a comic's credits box, their name, how many packs and
* which. A tap shows their packs on All.
*
* @element mc-creator-row
* @fires mc-mod-store - `{ type: "creator", name }`.
*/
var McCreatorRow = class extends ModStorePress {
	static styles = [ThemeStyles, McCreatorRowStyles];
	static properties = {
		...ModStorePress.properties,
		size: {
			type: String,
			reflect: true
		},
		credit: { attribute: false }
	};
	constructor() {
		super();
		this.size = "wide";
		this.credit = null;
	}
	pressed() {
		return this.credit ? {
			type: "creator",
			name: this.credit.name
		} : null;
	}
	willUpdate(changed) {
		if (changed.has("credit") && this.credit) {
			this.stop = `creator:${this.credit.name}`;
			this.setAttribute("data-key", this.stop);
		}
	}
	render() {
		const credit = this.credit;
		if (!credit) return A;
		return b`<div class="bar"></div>
      <div class="head">
        <span class="name">${credit.name}</span>
        <span class="count">${credit.countText}</span>
      </div>
      <div class="line">${credit.line}</div>`;
	}
};
// src/components/mod-store/mc-creator-row/mc-creator-row.ts
if (!customElements.get("mc-creator-row")) customElements.define("mc-creator-row", McCreatorRow);
// src/components/mod-store/mc-creator-list/mc-creator-list.styles.ts
var McCreatorListStyles = i$1`
  :host {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-height: 60px;
  }
  .intro,
  .empty {
    margin: 0;
    font-size: 14px;
    line-height: 1.2;
    opacity: 0.6;
  }
  .intro {
    /* Two lines at most: the list under it is what the screen is for. */
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    flex: none;
  }
  :host([size="phone"]) .intro {
    font-size: 12px;
  }
  .list {
    flex: 1;
    min-height: 60px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding-right: 12px;
  }
  mc-creator-row {
    flex: none;
  }
`;
// src/components/mod-store/mc-creator-list/McCreatorList.ts
/**
* # Credits
* The Credits tab: a line saying who the list is, then one `mc-creator-row` per creator in a native scrolling list. With
* no creators yet it says so in place of the list.
*
* @element mc-creator-list
*/
var McCreatorList = class extends ModStoreElement {
	static styles = [ThemeStyles, McCreatorListStyles];
	static properties = {
		size: {
			type: String,
			reflect: true
		},
		intro: { type: String },
		empty: { type: String },
		credits: { attribute: false },
		scrollMemory: { attribute: false }
	};
	constructor() {
		super();
		this.size = "wide";
		this.intro = "";
		this.empty = "";
		this.credits = [];
		this.scrollMemory = new ScrollMemory();
		new ScrollRegionController(this, {
			scroller: () => this.scroller,
			key: () => "credits",
			memory: () => this.scrollMemory,
			version: () => this.credits,
			rendered: () => this.emitRendered()
		});
	}
	/** The native scroller: what the pad's stick and paging move. */
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	render() {
		return b`<p class="intro">${this.intro}</p>
      ${this.credits.length === 0 ? b`<p class="empty">${this.empty}</p>` : b`<div class="scroller list" data-key="list:credits">
              ${c(this.credits, (credit) => credit.name, (credit) => b`<mc-creator-row .size=${this.size} .credit=${credit}></mc-creator-row>`)}
            </div>`}`;
	}
};
// src/components/mod-store/mc-creator-list/mc-creator-list.ts
if (!customElements.get("mc-creator-list")) customElements.define("mc-creator-list", McCreatorList);
// src/components/mod-store/mc-pack-faces/mc-pack-faces.styles.ts
/**
* The height is the page's (`--mc-face-h`); each picture keeps its own ratio, a card 5:7 and a cover 600:984. Where the
* title block beside them has no room the host is narrower than its pictures: they wrap, and the row that does not
* fit is clipped, so a face goes whole, never half.
*/
var McPackFacesStyles = i$1`
  :host {
    display: flex;
    flex-wrap: wrap;
    align-content: flex-start;
    gap: 0 8px;
    height: var(--mc-face-h, 124px);
    min-width: 0;
    overflow: hidden;
  }
  .cover,
  .face,
  .square {
    position: relative;
    flex: none;
    height: var(--mc-face-h, 124px);
  }
  .cover {
    aspect-ratio: 600 / 984;
  }
  .face {
    aspect-ratio: 5 / 7;
  }
  .square {
    aspect-ratio: 1;
  }
  mc-picture-tile {
    position: absolute;
    inset: 0;
  }
`;
// src/components/mod-store/mc-pack-faces/McPackFaces.ts
/**
* # Pack pictures
* The pictures that lead a pack's page: the pack's cover (the box art, whole), then its featured card's faces (a hero's two
* sides, any other card its one), or one square slot (the pack's initial on ink while nothing has loaded) for a pack with
* neither. Where the title block has no room beside them the extra faces fold away (container queries, not arithmetic).
* A face raises the card hover popover, and a hold or right-click raises Inspect (`watchCard`).
*
* @element mc-pack-faces
*/
var McPackFaces = class extends ModStoreElement {
	static styles = [ThemeStyles, McPackFacesStyles];
	static properties = { pictures: { attribute: false } };
	constructor() {
		super();
		new CardWatchController(this, ".face", (face) => this.pictures?.faces[Number(face.dataset.index)]?.hover ?? null);
		this.pictures = null;
	}
	#source(picture, cover) {
		return {
			src: picture.src,
			missing: picture.missing,
			...picture.retry ? { retry: picture.retry } : {},
			...cover ? { cover: {
				x: .5,
				y: .3
			} } : {}
		};
	}
	render() {
		const p = this.pictures;
		if (!p) return A;
		if (p.square) return b`<div class="square">
        <mc-picture-tile
          letter
          .frame=${0}
          .picture=${this.#source(p.square, p.square.fit === "cover")}
        ></mc-picture-tile>
      </div>`;
		return b`${p.cover ? b`<div class="cover" data-key="page-cover">
            <mc-picture-tile .frame=${0} .picture=${this.#source(p.cover, false)}></mc-picture-tile>
          </div>` : A}
    ${p.faces.map((face, index) => b`<div class="face" data-index=${index} data-key=${`page-face:${index}`}>
          <mc-picture-tile .frame=${2} .picture=${this.#source(face, false)}></mc-picture-tile>
        </div>`)}`;
	}
};
// src/components/mod-store/mc-pack-faces/mc-pack-faces.ts
if (!customElements.get("mc-pack-faces")) customElements.define("mc-pack-faces", McPackFaces);
// src/components/mod-store/mc-pack-state-chip/mc-pack-state-chip.styles.ts
var McPackStateChipStyles = i$1`
  :host {
    display: inline-block;
    max-width: 100%;
  }
  .chip {
    display: block;
    padding: 4px 7px;
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
  }
  :host([solid]) .chip {
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
    outline: none;
  }
`;
// src/components/mod-store/mc-pack-state-chip/McPackStateChip.ts
/**
* # Pack state chip
* A pack's state, a mark and the words ("+ Install", "✓ Installed", "↑ Update", "! Needs a newer app", "✕ Withdrawn"):
* never colour alone. The call to action (Install, Update) is the red one; the rest are an ink outline.
*
* @element mc-pack-state-chip
*/
var McPackStateChip = class extends i$2 {
	static styles = [ThemeStyles, McPackStateChipStyles];
	static properties = {
		text: { type: String },
		solid: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.text = "";
		this.solid = false;
	}
	render() {
		return b`<span class="chip">${this.text}</span>`;
	}
};
// src/components/mod-store/mc-pack-state-chip/mc-pack-state-chip.ts
if (!customElements.get("mc-pack-state-chip")) customElements.define("mc-pack-state-chip", McPackStateChip);
// src/components/mod-store/mc-pack-title/mc-pack-title.styles.ts
var McPackTitleStyles = i$1`
  :host {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
    min-width: 0;
    min-height: 108px;
  }
  .name {
    max-width: 100%;
    font-family: var(--mc-font-display);
    font-size: 32px;
    line-height: 0.9;
    letter-spacing: 0.5px;
    text-transform: uppercase;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  :host([size="phone"]) .name {
    font-size: 24px;
  }
  .byline {
    max-width: 100%;
    font-weight: 800;
    font-size: 13px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .meta {
    font-size: var(--mc-small-11, 11px);
    line-height: 1.2;
    opacity: 0.6;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }
  mc-pack-state-chip {
    margin-top: 4px;
  }
`;
// src/components/mod-store/mc-pack-title/McPackTitle.ts
/**
* # Pack title
* A pack page's title block, beside its pictures: the name in display type, the byline, the meta line ("Hero pack ·
* v1.0.0 · 1.2 MB", two lines at most) and the state chip.
*
* @element mc-pack-title
*/
var McPackTitle = class extends i$2 {
	static styles = [ThemeStyles, McPackTitleStyles];
	static properties = {
		size: {
			type: String,
			reflect: true
		},
		pack: { attribute: false }
	};
	constructor() {
		super();
		this.size = "wide";
		this.pack = null;
	}
	render() {
		const t = this.pack;
		if (!t) return b``;
		return b`<div class="name">${t.name}</div>
      <div class="byline">${t.byline}</div>
      <div class="meta">${t.meta}</div>
      <mc-pack-state-chip .text=${t.chip} ?solid=${t.solid}></mc-pack-state-chip>`;
	}
};
// src/components/mod-store/mc-pack-title/mc-pack-title.ts
if (!customElements.get("mc-pack-title")) customElements.define("mc-pack-title", McPackTitle);
// src/components/mod-store/mc-pack-text/mc-pack-text.styles.ts
var McPackTextStyles = i$1`
  :host {
    display: block;
    min-height: 0;
    padding: 6px 8px;
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
  }
  .text {
    height: 100%;
    padding-right: 6px;
    font-size: 14px;
    line-height: 1.3;
  }
  /* The span carries the whitespace rule: the template's own indentation around it must not show. */
  .body {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
`;
// src/components/mod-store/mc-pack-text/McPackText.ts
/**
* # Pack text
* The scrolling text of a pack's page in a parchment box: the load status when the pack is installed (whether it is
* working, or why it is not), the description, credits, permission and requirement, as paragraphs. Native scrolling; where
* it was scrolled to is kept by `listId`.
*
* @element mc-pack-text
*/
var McPackText = class extends ModStoreElement {
	static styles = [ThemeStyles, McPackTextStyles];
	static properties = {
		body: { type: String },
		listId: {
			type: String,
			attribute: "list-id"
		},
		scrollMemory: { attribute: false }
	};
	constructor() {
		super();
		this.body = "";
		this.listId = "";
		this.scrollMemory = new ScrollMemory();
		new ScrollRegionController(this, {
			scroller: () => this.scroller,
			key: () => this.listId,
			memory: () => this.scrollMemory,
			version: () => this.body,
			rendered: () => this.emitRendered()
		});
	}
	/** The native scroller: what the pad's stick and paging move. */
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	render() {
		return b`<div class="scroller text" data-key="list:text">
      <span class="body">${this.body}</span>
    </div>`;
	}
};
// src/components/mod-store/mc-pack-text/mc-pack-text.ts
if (!customElements.get("mc-pack-text")) customElements.define("mc-pack-text", McPackText);
// src/components/mod-store/mc-pack-card/mc-pack-card.styles.ts
var McPackCardStyles = i$1`
  :host {
    display: block;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .picture {
    position: relative;
    aspect-ratio: 5 / 7;
  }
  mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .quantity {
    position: absolute;
    top: 0;
    right: 0;
    padding: 2px 5px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    letter-spacing: 1.2px;
    line-height: 1.2;
  }
  .name,
  .type {
    margin-top: 3px;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .name {
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    line-height: 1.2;
  }
  .type {
    margin-top: 0;
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
`;
// src/components/mod-store/mc-pack-card/McPackCard.ts
/**
* # Pack card
* One card of a pack's gallery: its picture (loaded lazily as the tile scrolls into view; a card with no picture says
* its name where the picture would be) over a name and type line, with "×2" in the corner past one copy. A tap, or the
* focus route's Enter and Inspect, reads it in Inspect; the mouse over the picture raises the card hover popover and a
* hold or a right-click raises Inspect (`watchCard`).
*
* @element mc-pack-card
* @fires mc-mod-store - `{ type: "card", key }`.
* @fires mc-card-hover - From the picture, for the hover popover.
*/
var McPackCard = class extends ModStorePress {
	static styles = [ThemeStyles, McPackCardStyles];
	static properties = {
		...ModStorePress.properties,
		card: { attribute: false }
	};
	constructor() {
		super();
		new CardWatchController(this, ".picture", () => this.card?.hover ?? null);
		this.card = null;
	}
	pressed() {
		return this.card ? {
			type: "card",
			key: this.card.key
		} : null;
	}
	willUpdate(changed) {
		if (changed.has("card") && this.card) {
			this.stop = this.card.key;
			this.setAttribute("data-key", this.stop);
		}
	}
	render() {
		const card = this.card;
		if (!card) return A;
		return b`<div class="picture">
        <mc-picture-tile
          .picture=${{
			src: card.src,
			missing: card.missing,
			...card.retry ? { retry: card.retry } : {}
		}}
          .frame=${0}
        ></mc-picture-tile>
        ${card.quantity > 1 ? b`<span class="quantity">×${card.quantity}</span>` : A}
      </div>
      <div class="name">${card.name}</div>
      <div class="type">${card.typeLine}</div>`;
	}
};
// src/components/mod-store/mc-pack-card/mc-pack-card.ts
if (!customElements.get("mc-pack-card")) customElements.define("mc-pack-card", McPackCard);
// src/components/mod-store/mc-pack-gallery/mc-pack-gallery.styles.ts
/** Tiles of 104 to 176px, 12px apart (8 on a phone); each group starts on a row of its own. */
var McPackGalleryStyles = i$1`
  :host {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .count {
    flex: none;
    padding: 3px 2px 0;
    height: 22px;
    font-weight: 800;
    font-size: 11px;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
    white-space: pre;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .list {
    flex: 1;
    min-height: 0;
    padding-right: 12px;
  }
  .head {
    height: 22px;
    display: flex;
    align-items: center;
    font-weight: 800;
    font-size: 11px;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    border-bottom: 2px solid var(--mc-line-ink);
    margin-bottom: 4px;
    white-space: pre;
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(104px, 176px));
    gap: 12px;
    padding-bottom: 12px;
  }
  :host([size="phone"]) .tiles {
    gap: 8px;
    padding-bottom: 8px;
  }
`;
// src/components/mod-store/mc-pack-gallery/McPackGallery.ts
/**
* # Pack gallery
* A scrolling gallery of the pack's cards in groups (hero, villain, nemesis and obligation, deck), each group a heading
* and a grid of `mc-pack-card`s, with a count line over the lot. Pictures load lazily as the tiles scroll into view;
* where it was scrolled to is kept by `listId`. The cards raise the hover popover and Inspect themselves.
*
* @element mc-pack-gallery
*/
var McPackGallery = class extends ModStoreElement {
	static styles = [ThemeStyles, McPackGalleryStyles];
	static properties = {
		size: {
			type: String,
			reflect: true
		},
		heading: { type: String },
		listId: {
			type: String,
			attribute: "list-id"
		},
		sections: { attribute: false },
		scrollMemory: { attribute: false }
	};
	constructor() {
		super();
		this.size = "wide";
		this.heading = "";
		this.listId = "";
		this.sections = [];
		this.scrollMemory = new ScrollMemory();
		new ScrollRegionController(this, {
			scroller: () => this.scroller,
			key: () => this.listId,
			memory: () => this.scrollMemory,
			version: () => this.sections,
			rendered: () => this.emitRendered()
		});
	}
	/** The native scroller: what the pad's stick and paging move. */
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	render() {
		return b`<div class="count">${this.heading}</div>
      <div class="scroller list" data-key="list:gallery">
        ${c(this.sections, (section) => section.title, (section) => b`<div class="head">${section.title} · ${section.cards.length}</div>
              <div class="tiles">
                ${c(section.cards, (card) => card.key, (card) => b`<mc-pack-card .card=${card}></mc-pack-card>`)}
              </div>`)}
      </div>`;
	}
};
// src/components/mod-store/mc-pack-gallery/mc-pack-gallery.ts
if (!customElements.get("mc-pack-gallery")) customElements.define("mc-pack-gallery", McPackGallery);
// src/components/mod-store/mc-pack-status/mc-pack-status.styles.ts
var McPackStatusStyles = i$1`
  :host {
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-height: 30px;
    gap: 2px;
  }
  .line,
  .words {
    font-weight: 800;
    font-size: 12px;
    line-height: 1.2;
  }
  .line {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }
  /* A failure is a "!" and the words in Hero Red; the mark carries it where colour cannot. */
  .failure {
    color: var(--mc-text-red);
  }
  .words {
    white-space: pre;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  mc-progress-bar {
    --mc-progress-border: 2px;
    --mc-progress-line: var(--mc-line-ink);
    --mc-progress-fill: var(--mc-fill-ink);
  }
`;
// src/components/mod-store/mc-pack-status/McPackStatus.ts
/**
* # Pack status
* The line over a pack page's buttons: the progress bar (with its words and percentage) while installing, the last failure
* in words (a "!" and Hero Red), or the requirement the pack is waiting on ("!" and ink). It keeps its height with nothing
* to say, so the buttons never jump.
*
* @element mc-pack-status
*/
var McPackStatus = class extends i$2 {
	static styles = [ThemeStyles, McPackStatusStyles];
	static properties = { status: { attribute: false } };
	constructor() {
		super();
		this.status = { kind: "none" };
	}
	render() {
		const s = this.status;
		switch (s.kind) {
			case "failure": return b`<span class="line failure">! ${s.text}</span>`;
			case "requirement": return b`<span class="line">! ${s.text}</span>`;
			case "progress": return b`<span class="words">${s.text} ${Math.round(s.fraction * 100)}%</span>
          <mc-progress-bar .fraction=${s.fraction} .label=${s.text}></mc-progress-bar>`;
			default: return A;
		}
	}
};
// src/components/mod-store/mc-pack-status/mc-pack-status.ts
if (!customElements.get("mc-pack-status")) customElements.define("mc-pack-status", McPackStatus);
// src/components/mod-store/mc-pack-actions/mc-pack-actions.styles.ts
/** Buttons 44px tall, 220px wide at most; a phone's share the row equally. */
var McPackActionsStyles = i$1`
  :host {
    display: flex;
    gap: 10px;
    min-height: 44px;
  }
  mc-button {
    flex: 0 1 220px;
    height: 44px;
    min-width: 0;
  }
  :host([size="phone"]) mc-button {
    flex: 1 1 0;
  }
`;
// src/components/mod-store/mc-pack-actions/McPackActions.ts
/**
* # Pack actions
* The buttons a pack's state offers (Install, Update, Remove, and Remove's confirm and cancel). A button that cannot be
* used now stays in place, dimmed, and says why on hover; a press on it does nothing. Each button is keyed by its action's
* id (Remove and its confirmation are different actions, so one never lends its element to the other), and a press is
* resolved against the current list.
*
* @element mc-pack-actions
* @fires mc-mod-store - `{ type: "pack-action", action }`.
*/
var McPackActions = class extends ModStoreElement {
	static styles = [ThemeStyles, McPackActionsStyles];
	static properties = {
		size: {
			type: String,
			reflect: true
		},
		actions: { attribute: false }
	};
	constructor() {
		super();
		this.size = "wide";
		this.actions = [];
	}
	updated() {
		this.emitRendered();
	}
	/** A press means the action of that id as the list stands now (its enabled state included), not as it was last drawn. */
	#pressed(id) {
		if (this.actions.find((action) => action.id === id)?.enabled) this.emit({
			type: "pack-action",
			action: id
		});
	}
	render() {
		return b`${c(this.actions, (action) => action.id, (action) => b`<mc-button
          kind=${action.kind}
          data-stop=${`action:${action.id}`}
          data-key=${`action:${action.id}`}
          .label=${action.label}
          ?disabled=${!action.enabled}
          .reason=${action.reason ?? ""}
          @mc-press=${() => this.#pressed(action.id)}
        ></mc-button>`)}`;
	}
};
// src/components/mod-store/mc-pack-actions/mc-pack-actions.ts
if (!customElements.get("mc-pack-actions")) customElements.define("mc-pack-actions", McPackActions);
// src/components/mod-store/mc-pack-detail/mc-pack-detail.styles.ts
/**
* A flex column: the head (pictures, then the title block, with the text under the title on a wide screen), then the text
* (a phone, or a pack with no pictures) and the gallery sharing what is left 34:66, then the status line and the buttons.
* The gutters are the screen's: 24px, 16 on a phone. The pictures are as tall as 45% of what is left of the page, 200px at
* most; the host is a size container so that share is a unit (cqh), not arithmetic.
*/
var McPackDetailStyles = i$1`
  :host {
    display: block;
    container-type: size;
    min-height: 0;
  }
  .page {
    --mc-face-h: clamp(110px, calc((100cqh - 150px) * 0.45), 200px);
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: 100%;
    padding: 14px 24px 24px;
  }
  :host([size="phone"]) .page {
    --mc-face-h: 124px;
    padding: 14px 16px 16px;
  }
  :host([square]) .page {
    --mc-face-h: 112px;
  }
  :host([square][size="phone"]) .page {
    --mc-face-h: 72px;
  }
  .head {
    flex: none;
    display: grid;
    grid-template-columns: minmax(0, max-content) minmax(150px, 1fr);
    gap: 14px;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    min-height: 0;
  }
  mc-pack-title {
    flex: none;
  }
  /* Beside the pictures: what is left of their height under the title block, at least 40px. */
  .side mc-pack-text {
    flex: 1;
    min-height: 40px;
    contain: size;
  }
  /* Under the head (a phone, or a pack with no pictures): the text and the gallery share the rest 34:66. */
  .page > mc-pack-text {
    flex: 1 1 0;
    min-height: 84px;
    contain: size;
  }
  :host([gallery]) .page > mc-pack-text {
    flex: 34 1 0;
  }
  mc-pack-gallery {
    flex: 66 1 0;
    min-height: 142px;
  }
  :host([size="wide"]:not([square])) mc-pack-gallery {
    flex: 1 1 0;
  }
  mc-pack-status,
  mc-pack-actions {
    flex: none;
  }
`;
// src/components/mod-store/mc-pack-detail/McPackDetail.ts
/**
* # Pack detail
* One pack's page, composed of its parts: the pictures that lead it, the title block, the scrolling text, a gallery of the
* pack's cards, the status line and the buttons its state offers. The parts sit in a flex column; on a wide screen the text
* sits beside the pictures under the title, on a phone (or for a pack with no pictures) under the header, sharing the
* height with the gallery by 34:66. The gallery takes the rest, never over the buttons.
*
* @element mc-pack-detail
*/
var McPackDetail = class extends ModStoreElement {
	static styles = [ThemeStyles, McPackDetailStyles];
	static properties = {
		size: {
			type: String,
			reflect: true
		},
		pack: { attribute: false },
		square: {
			type: Boolean,
			reflect: true
		},
		gallery: {
			type: Boolean,
			reflect: true
		},
		scrollMemory: { attribute: false }
	};
	constructor() {
		super();
		this.size = "wide";
		this.pack = null;
		this.square = false;
		this.gallery = false;
		this.scrollMemory = new ScrollMemory();
	}
	/** The native scrollers the pad's stick moves: the gallery first, then the text. */
	get scrollers() {
		return [this.renderRoot.querySelector("mc-pack-gallery")?.scroller ?? null, this.renderRoot.querySelector("mc-pack-text")?.scroller ?? null].filter((one) => one !== null);
	}
	willUpdate() {
		this.square = this.pack?.pictures.square != null;
		this.gallery = this.pack?.gallery != null;
	}
	updated() {
		this.emitRendered();
	}
	render() {
		const pack = this.pack;
		if (!pack) return A;
		const text = b`<mc-pack-text
      .body=${pack.body}
      .listId=${pack.textId}
      .scrollMemory=${this.scrollMemory}
    ></mc-pack-text>`;
		const beside = this.size === "wide" && !this.square;
		return b`<div class="page">
      <div class="head">
        <mc-pack-faces .pictures=${pack.pictures}></mc-pack-faces>
        <div class="side">
          <mc-pack-title .size=${this.size} .pack=${pack.title}></mc-pack-title>
          ${beside ? text : A}
        </div>
      </div>
      ${beside ? A : text}
      ${pack.gallery ? b`<mc-pack-gallery
              .size=${this.size}
              .heading=${pack.gallery.heading}
              .listId=${pack.gallery.listId}
              .scrollMemory=${this.scrollMemory}
              .sections=${pack.gallery.sections}
            ></mc-pack-gallery>` : A}
      <mc-pack-status .status=${pack.status}></mc-pack-status>
      <mc-pack-actions .size=${this.size} .actions=${pack.actions}></mc-pack-actions>
    </div>`;
	}
};
// src/components/mod-store/mc-pack-detail/mc-pack-detail.ts
if (!customElements.get("mc-pack-detail")) customElements.define("mc-pack-detail", McPackDetail);
// src/components/mod-store/mc-mod-notice/mc-mod-notice.styles.ts
var McModNoticeStyles = i$1`
  :host {
    position: absolute;
    inset: 0;
    z-index: 5;
    display: block;
  }
  /* The dimmed store behind: it takes every press, so nothing under the notice is touched. */
  .backdrop {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 8px 32px;
    background: color-mix(in srgb, var(--mc-fill-void) 78%, transparent);
    overflow: auto;
  }
  .stack {
    display: flex;
    flex-direction: column;
    gap: 28px;
    width: 100%;
    max-width: 900px;
    margin: auto;
  }
  .speaker {
    display: flex;
    align-items: flex-start;
    gap: 20px;
  }
  .speaker.right {
    flex-direction: row-reverse;
  }
  .portrait {
    position: relative;
    flex: none;
    width: clamp(96px, 20cqh, 150px);
    aspect-ratio: 1;
    border-radius: 50%;
    background: var(--mc-fill-ink);
    outline: 3px solid var(--mc-line-paper);
    overflow: hidden;
  }
  .portrait mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  /* A white speech bubble with a 3px ink border and a hard offset shadow; its tail points at its speaker. */
  .bubble {
    position: relative;
    flex: 0 1 520px;
    min-width: 0;
    padding: 12px 16px;
    background: var(--mc-fill-card);
    border: 3px solid var(--mc-line-ink);
    box-shadow: 4px 4px 0 var(--mc-fill-ink);
    color: var(--mc-text-ink);
  }
  .bubble::before,
  .bubble::after {
    content: "";
    position: absolute;
    top: 28px;
    width: 0;
    height: 0;
    border: 10px solid transparent;
  }
  .left .bubble::before {
    right: 100%;
    border-right-color: var(--mc-line-ink);
  }
  .left .bubble::after {
    right: calc(100% - 3px);
    border-right-color: var(--mc-fill-card);
  }
  .right .bubble::before {
    left: 100%;
    border-left-color: var(--mc-line-ink);
  }
  .right .bubble::after {
    left: calc(100% - 3px);
    border-left-color: var(--mc-fill-card);
  }
  .who {
    font-weight: 800;
    font-size: var(--mc-small-10, 10px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    color: var(--mc-text-red);
  }
  .said {
    margin-top: 4px;
    font-size: 16px;
    line-height: 1.3;
  }
  .buttons {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
  }
  .ctl {
    position: relative;
    flex: 0 0 260px;
    height: 56px;
  }
  .ctl mc-button {
    width: 100%;
    height: 100%;
  }
  /* A phone: the speakers stack, portrait left of its bubble on both, and the buttons share the full width, one a row. */
  :host([size="phone"]) .backdrop {
    padding: 8px 16px;
    align-items: flex-start;
  }
  :host([size="phone"]) .stack {
    gap: 14px;
  }
  :host([size="phone"]) .speaker {
    gap: 10px;
  }
  :host([size="phone"]) .portrait {
    width: 64px;
  }
  :host([size="phone"]) .bubble {
    flex: 1;
    padding: 10px 12px;
  }
  :host([size="phone"]) .bubble::before,
  :host([size="phone"]) .bubble::after {
    top: 20px;
  }
  :host([size="phone"]) .said {
    font-size: 13px;
  }
  :host([size="phone"]) .buttons {
    flex-direction: column;
  }
  :host([size="phone"]) .ctl {
    flex: none;
    width: 100%;
  }
`;
// src/components/mod-store/mc-mod-notice/McModNotice.ts
/**
* # Mod notice (the first-run dialog)
* The heads-up about mods, over a dimmed store: Deadpool and Spider-Man, a round portrait each with a speech bubble, take
* turns warning that mods carry risk. Two buttons answer it: "Report a problem" and "Got it". The backdrop takes every
* press so nothing under it is touched; the scene remembers the answer, and "Report a problem" then opens the report
* tool. A portrait that has not loaded says the speaker's initial.
*
* @element mc-mod-notice
* @fires mc-mod-store - `{ type: "notice", answer }` with `close` or `report`.
*/
var McModNotice = class extends ModStoreElement {
	static styles = [ThemeStyles, McModNoticeStyles];
	static properties = {
		size: {
			type: String,
			reflect: true
		},
		lines: { attribute: false },
		buttons: { attribute: false },
		closeGlyph: { attribute: false }
	};
	constructor() {
		super();
		this.size = "wide";
		this.lines = [];
		this.buttons = [];
		this.closeGlyph = void 0;
	}
	updated() {
		this.emitRendered();
	}
	#speaker(line, index) {
		const side = this.size === "wide" && index === 1 ? "right" : "left";
		return b`<div class="speaker ${side}">
      <div class="portrait" aria-hidden="true">
        <mc-picture-tile
          letter
          .frame=${0}
          ground="ink"
          .picture=${{
			src: line.portrait.src,
			missing: line.speaker.charAt(0),
			...line.portrait.focus ? { cover: line.portrait.focus } : {}
		}}
        ></mc-picture-tile>
      </div>
      <div class="bubble">
        <div class="who">${line.speaker}</div>
        <div class="said">${line.text}</div>
      </div>
    </div>`;
	}
	render() {
		if (this.lines.length === 0) return A;
		return b`<div class="backdrop">
      <div class="stack" role="dialog" aria-modal="true">
        ${this.lines.map((line, index) => this.#speaker(line, index))}
        <div class="buttons">
          ${c(this.buttons, (button) => button.id, (button) => {
			const close = button.id === "close";
			return b`<div
                class="ctl"
                style=${o({ "--mc-label-shift": `${glyphLabelShift(close ? this.closeGlyph : void 0)}px` })}
              >
                <mc-button
                  kind=${close ? "primary" : "secondary"}
                  data-stop=${button.id}
                  data-key=${button.id}
                  .label=${button.label}
                  @mc-press=${() => this.emit({
				type: "notice",
				answer: button.id
			})}
                ></mc-button>
                ${close ? b`<mc-glyph-hint .glyph=${this.closeGlyph}></mc-glyph-hint>` : A}
              </div>`;
		})}
        </div>
      </div>
    </div>`;
	}
};
// src/components/mod-store/mc-mod-notice/mc-mod-notice.ts
if (!customElements.get("mc-mod-notice")) customElements.define("mc-mod-notice", McModNotice);
// src/views/mod-store/mc-mod-store-page/mc-mod-store-page.styles.ts
var McModStorePageStyles = i$1`
  :host {
    display: flex;
    flex-direction: column;
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-paper);
    /* A size container, so the heads-up's portraits can size to the screen's height (cqh). */
    container-type: size;
  }
  mc-top-bar {
    flex: none;
  }
  /* The caution tag: ink words on yellow, so it never rests on colour alone. */
  .badge {
    flex: none;
    padding: 3px 8px;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    letter-spacing: 1.1px;
    text-transform: uppercase;
  }
  .installed {
    flex: none;
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    letter-spacing: 1.1px;
    text-transform: uppercase;
    opacity: 0.6;
    white-space: nowrap;
  }
  .about {
    flex: none;
    min-width: 132px;
    height: 44px;
    --mc-button-size: 18px;
  }
  :host([size="phone"]) .about {
    min-width: 44px;
  }
  mc-pack-detail {
    flex: 1;
    min-height: 0;
  }
  /* The browse view: the caption, the tabs, then what the tab shows, under the bar's gutter. */
  .browse {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px 24px 24px;
  }
  .browse > mc-mod-beta-caption,
  .browse > mc-mod-tabs,
  .browse > mc-mod-message[kind="offline"],
  .browse > mc-mod-update-bar,
  .browse > mc-mod-finders {
    flex: none;
  }
  .browse > mc-mod-tabs {
    margin-top: 2px;
  }
  .browse > mc-pack-grid,
  .browse > mc-creator-list {
    flex: 1;
    min-height: 60px;
  }
  .browse > mc-mod-message:not([kind="offline"]) {
    flex: none;
  }
`;
// src/views/mod-store/mc-mod-store-page/responsive.styles.ts
/** A phone's gutters are 16px, not 24, and its stacks sit a little closer. */
var ModStoreResponsiveStyles = i$1`
  :host([size="phone"]) .browse {
    gap: 8px;
    padding: 10px 16px 16px;
  }
`;
// src/views/mod-store/mc-mod-store-page/mc-mod-store-page.ts
/**
* The Mod Store, the page: only composes. The header (Back, the title with its BETA tag, About mods) over either the
* browse view (the beta caption, the six tabs, the offline strip, the Update all bar, the search and filters, then a grid of
* pack tiles or the Credits list) or one pack's page (pictures, title, text, gallery, status, buttons), with the first-run
* heads-up about mods over the lot while it is open. Each part is its own element in `components/mod-store/`; this file
* registers them once (shared `@mc/ui` elements are defined by the ui entry) and holds only what crosses them: the layout
* size and the model the scene builds.
*
* In: `size` and the `model`. Out: `mc-mod-store` (`ModStoreEventDetail`) from the parts, the search box's `mc-search` and
* `mc-search-focus`, `mc-image-error` and the card hover and Inspect events from the card pictures.
*/
var McModStorePage = class extends ModStoreElement {
	static styles = [
		ThemeStyles,
		McModStorePageStyles,
		ModStoreResponsiveStyles
	];
	static properties = {
		size: {
			type: String,
			reflect: true
		},
		model: { attribute: false },
		scrollMemory: { attribute: false }
	};
	constructor() {
		super();
		this.size = "wide";
		this.model = null;
		this.scrollMemory = new ScrollMemory();
	}
	/** The search box, while the finders are drawn (the scene's Escape and focus rules). */
	get searchField() {
		return this.renderRoot.querySelector("mc-mod-finders")?.searchField ?? null;
	}
	/** The native scrollers on screen, the one the pad's stick moves first: the gallery, the grid, the credits, the text. */
	get scrollers() {
		const root = this.renderRoot;
		const detail = root.querySelector("mc-pack-detail")?.scrollers ?? [];
		const grid = root.querySelector("mc-pack-grid")?.scroller ?? null;
		const credits = root.querySelector("mc-creator-list")?.scroller ?? null;
		return [...detail, ...[grid, credits].filter((one) => one !== null)];
	}
	updated() {
		this.emitRendered();
	}
	#browse(browse) {
		const { body, finders } = browse;
		return b`<div class="browse">
      <mc-mod-beta-caption
        .size=${this.size}
        .heading=${browse.caption.heading}
        .body=${browse.caption.body}
      ></mc-mod-beta-caption>
      <mc-mod-tabs
        .tabs=${browse.tabs}
        .selected=${browse.selected}
        .toggleLabel=${browse.toggle.label}
        .toggleShown=${browse.toggle.shown}
        .toggleOpen=${browse.toggle.open}
      ></mc-mod-tabs>
      ${browse.offline ? b`<mc-mod-message kind="offline" .text=${browse.offline}></mc-mod-message>` : A}
      ${browse.updateBar ? b`<mc-mod-update-bar .size=${this.size} .bar=${browse.updateBar}></mc-mod-update-bar>` : A}
      ${finders ? b`<mc-mod-finders
              .size=${this.size}
              .search=${finders.search}
              .sortLabel=${finders.sortLabel}
              .chips=${finders.chips}
              .clearLabel=${finders.clearLabel}
              .countText=${finders.countText}
            ></mc-mod-finders>` : A}
      ${body.kind === "grid" ? b`<mc-pack-grid
              .size=${this.size}
              .tiles=${body.tiles}
              .listId=${body.listId}
              .scrollFrom=${body.scrollFrom}
              .scrollMemory=${this.scrollMemory}
            ></mc-pack-grid>` : body.kind === "credits" ? b`<mc-creator-list
                .size=${this.size}
                .intro=${body.intro}
                .empty=${body.empty}
                .credits=${body.credits}
                .scrollMemory=${this.scrollMemory}
              ></mc-creator-list>` : b`<mc-mod-message .text=${body.text} .retryLabel=${body.retryLabel}></mc-mod-message>`}
    </div>`;
	}
	render() {
		const model = this.model;
		if (!model) return A;
		const head = model.header;
		const phone = this.size === "phone";
		return b`<mc-top-bar
        class="header"
        ?compact=${phone}
        .heading=${head.heading}
        .backLabel=${head.backLabel}
        .backGlyph=${hintGlyphOf(head.backGlyph)}
        @mc-press=${(event) => {
			if (!isBarOwnPress(event)) return;
			event.stopPropagation();
			this.emit({ type: "back" });
		}}
      >
        ${!phone && head.badge ? b`<span slot="title-after" class="badge">${head.badge}</span>` : A}
        ${head.installedText ? b`<span slot="end" class="installed">${head.installedText}</span>` : A}
        <mc-hint-button
          slot="end"
          class="about"
          data-stop="about"
          data-key="about"
          kind="onInk"
          display
          .label=${head.aboutLabel}
          .glyph=${hintGlyphOf(head.aboutGlyph)}
          @mc-press=${(event) => {
			event.stopPropagation();
			this.emit({ type: "about" });
		}}
        ></mc-hint-button>
      </mc-top-bar>
      ${model.detail ? b`<mc-pack-detail
              .size=${this.size}
              .pack=${model.detail}
              .scrollMemory=${this.scrollMemory}
            ></mc-pack-detail>` : model.browse ? this.#browse(model.browse) : A}
      ${model.notice ? b`<mc-mod-notice
              .size=${this.size}
              .lines=${model.notice.lines}
              .buttons=${model.notice.buttons}
              .closeGlyph=${model.notice.closeGlyph}
            ></mc-mod-notice>` : A}`;
	}
};
if (!customElements.get("mc-mod-store-page")) customElements.define("mc-mod-store-page", McModStorePage);
// src/art/preview-art.ts
var MAX_PARALLEL$1 = 4;
var MAX_HELD = 120;
/** A card picture is a few hundred KB; a file bigger than this is not one. */
var MAX_BYTES = 8e6;
var entries = /* @__PURE__ */ new Map();
var order = [];
var waiting$1 = [];
var listeners$1 = /* @__PURE__ */ new Set();
var running$1 = 0;
var announceTimer;
var previewArtKey = (url) => `art:preview:${url}`;
/** Calls `listener` (once for a run of arrivals) when a picture lands. */
function onPreviewArtArrived(listener) {
	listeners$1.add(listener);
	return () => listeners$1.delete(listener);
}
function announceSoon() {
	if (announceTimer !== void 0) return;
	announceTimer = setTimeout(() => {
		announceTimer = void 0;
		for (const listener of [...listeners$1]) listener();
	}, 80);
}
function pump() {
	while (running$1 < MAX_PARALLEL$1 && waiting$1.length > 0) {
		const url = waiting$1.shift();
		running$1 += 1;
		load(url).finally(() => {
			running$1 -= 1;
			pump();
		});
	}
}
async function load(url) {
	try {
		const response = await packFetchFor()(url);
		if (!response.ok) throw new Error(`picture ${response.status}`);
		const blob = await response.blob();
		if (blob.size === 0 || blob.size > MAX_BYTES) throw new Error("not a card picture");
		entries.set(url, {
			state: "ready",
			url: URL.createObjectURL(blob)
		});
		order.push(url);
		while (order.length > MAX_HELD) {
			const oldest = order.shift();
			const held = entries.get(oldest);
			if (held?.state === "ready") URL.revokeObjectURL(held.url);
			entries.delete(oldest);
		}
	} catch {
		entries.set(url, { state: "missing" });
	}
	announceSoon();
}
/**
* The picture at `url` as an art source, or null while it loads or when the pack host has none (the generated face is
* the answer for both). The first ask starts the fetch.
*/
function previewPictureFor(url) {
	const entry = entries.get(url);
	if (entry?.state === "ready") return {
		key: previewArtKey(url),
		url: entry.url
	};
	if (!entry) {
		entries.set(url, { state: "loading" });
		waiting$1.push(url);
		pump();
	}
	return null;
}
// src/packs/pack-preview.ts
/**
* A pack's `preview.json` as the Mod Store reads it (docs/custom-content-packs.md §11.5, `PackPreview` in
* `@mc/content`). The file is fetched before anything of the pack is trusted, so it is untrusted data: this validates
* its shape, keeps only the pack's own well-formed cards and drops the rest. Pure (no DOM, no network), so it also runs
* in the preview worker (`pack-preview.worker.ts`).
*/
var MAX_CARDS = 600;
var MAX_IMAGES = 3e3;
var MAX_DECKS = 24;
var MAX_DECK_ENTRIES = 300;
var isRecord = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var isString = (v) => typeof v === "string";
function languagesOf(v) {
	if (!isRecord(v) || !isString(v.base) || !Array.isArray(v.available) || !v.available.every(isString)) return void 0;
	if (v.available.length > 32) return void 0;
	return {
		base: v.base,
		available: v.available,
		...isString(v.text) ? { text: v.text } : {}
	};
}
function cardOk(card, prefix) {
	if (!isRecord(card) || !isString(card.id) || !card.id.startsWith(prefix) || !isString(card.name)) return false;
	if (!isString(card.type)) return false;
	try {
		return validateCard(card).valid;
	} catch {
		return false;
	}
}
/** The preview when `data` has the format's shape for pack `packId`, else undefined. Malformed cards and decks are dropped. */
function parsePackPreview(data, packId) {
	if (!isRecord(data) || data.schema !== 1) return void 0;
	if (data.packId !== packId || !isString(data.version)) return void 0;
	if (!Array.isArray(data.images) || data.images.length > MAX_IMAGES) return void 0;
	const images = new Set(data.images.filter((path) => isString(path) && !!parsePackCardImagePath(path)));
	if (!Array.isArray(data.cards) || data.cards.length > MAX_CARDS) return void 0;
	const prefix = customCardPrefix(packId);
	const seen = /* @__PURE__ */ new Set();
	const cards = [];
	for (const card of data.cards) {
		if (!cardOk(card, prefix) || seen.has(card.id)) continue;
		seen.add(card.id);
		cards.push(card);
	}
	const decks = [];
	if (data.decks !== void 0) {
		if (!Array.isArray(data.decks) || data.decks.length > MAX_DECKS) return void 0;
		for (const deck of data.decks) {
			if (!isRecord(deck) || !isString(deck.id) || !isString(deck.name) || !isString(deck.identityCardId)) continue;
			if (!Array.isArray(deck.cards) || deck.cards.length > MAX_DECK_ENTRIES) continue;
			const entries = deck.cards.filter((entry) => isRecord(entry) && isString(entry.cardId) && typeof entry.quantity === "number" && Number.isInteger(entry.quantity) && entry.quantity >= 1 && entry.quantity <= 99);
			decks.push({
				id: deck.id,
				name: deck.name,
				identityCardId: deck.identityCardId,
				cards: entries
			});
		}
	}
	const featured = isRecord(data.featured) && isString(data.featured.cardId) && Array.isArray(data.featured.images) ? {
		cardId: data.featured.cardId,
		images: data.featured.images.filter((path) => isString(path) && images.has(path))
	} : void 0;
	const cover = isString(data.cover) && isPackCoverPath(data.cover) ? data.cover : void 0;
	return {
		packId,
		version: data.version,
		description: isString(data.description) && data.description.trim() ? data.description.slice(0, 4e3) : void 0,
		featured,
		cover,
		images,
		languages: languagesOf(data.languages),
		cards,
		achievements: parsePackAchievements(data.achievements),
		decks
	};
}
/** Parses the file's text: undefined when it is too big (`PACK_PREVIEW_MAX_BYTES`), not JSON or the wrong shape. */
function parsePackPreviewText(text, packId) {
	if (text.length > 1048576) return void 0;
	try {
		return parsePackPreview(JSON.parse(text), packId);
	} catch {
		return;
	}
}
/**
* The URL of card `code`'s picture, in `lang` when the pack has it and else the base language, or undefined when the pack
* ships none: `base + cards/<lang>/<code>.webp` (the same fallback as `resolvePackCardImage`).
*/
function previewPictureUrl(preview, base, code, lang) {
	const languages = preview.languages;
	if (!languages) return void 0;
	for (const candidate of lang === languages.base ? [lang] : [lang, languages.base]) {
		const path = `cards/${candidate}/${code}.webp`;
		if (languages.available.includes(candidate) && preview.images.has(path)) return `${base}${path}`;
	}
}
// src/packs/preview-client.ts
/**
* Loads a pack's `preview.json` for the Mod Store (docs/custom-content-packs.md §11.5, §11.6): fetched through the same
* path as the catalog and the zip (`pack-fetch.ts`, so a packaged app uses its native HTTP stack), size-capped,
* validated in a worker (`pack-preview.worker.ts`; inline where there is no worker), and kept in memory for the
* session and in `localStorage` next to the catalog's own saved copy, so a pack's page and tile open offline.
* A preview that cannot be read is simply absent: the store falls back to its letter tile and a text-only page.
*/
var PREVIEW_CACHE_KEY = "mc-pack-previews";
/** The saved copies' budget: the newest few, and never more than this much text. */
var CACHE_ENTRIES = 24;
var CACHE_BYTES = 15e5;
/** Previews fetched at once. */
var MAX_PARALLEL = 3;
var memory = /* @__PURE__ */ new Map();
var waiting = /* @__PURE__ */ new Map();
var listeners = /* @__PURE__ */ new Set();
var running = 0;
var queue = [];
var fromWire = (wire) => ({
	...wire,
	images: new Set(wire.images)
});
function defaultStorage() {
	try {
		return typeof localStorage === "undefined" ? null : localStorage;
	} catch {
		return null;
	}
}
function readSaved(storage) {
	try {
		const raw = storage?.getItem(PREVIEW_CACHE_KEY);
		const list = raw ? JSON.parse(raw) : [];
		return Array.isArray(list) ? list.filter((one) => typeof one?.url === "string" && typeof one?.text === "string") : [];
	} catch {
		return [];
	}
}
function save(storage, copy) {
	if (!storage) return;
	let list = [copy, ...readSaved(storage).filter((one) => one.url !== copy.url)].slice(0, CACHE_ENTRIES);
	let total = 0;
	list = list.filter((one) => (total += one.text.length) <= CACHE_BYTES);
	try {
		storage.setItem(PREVIEW_CACHE_KEY, JSON.stringify(list));
	} catch {}
}
/** The preview if it is already in memory (null: asked for and unreadable, undefined: not asked for yet). */
function previewInMemory(url) {
	return memory.get(url);
}
/** Calls `listener` whenever a preview arrives, so a screen can redraw. */
function onPreviewArrived(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
var worker;
var nextId = 1;
var pending = /* @__PURE__ */ new Map();
function spawn() {
	if (worker !== void 0) return worker;
	worker = null;
	if (typeof Worker === "undefined") return null;
	try {
		const made = new Worker(new URL(
			/* @vite-ignore */
			"/assets/pack-preview.worker-CC5umQKT.js",
			"" + import.meta.url
		), {
			type: "module",
			name: "mc-pack-preview"
		});
		made.onmessage = (event) => {
			pending.get(event.data.id)?.(event.data.preview);
			pending.delete(event.data.id);
		};
		made.onerror = () => {
			worker = null;
			made.terminate();
			for (const answer of pending.values()) answer(null);
			pending.clear();
		};
		worker = made;
	} catch {
		worker = null;
	}
	return worker;
}
function parse(text, packId) {
	const made = spawn();
	if (!made) return Promise.resolve(parsePackPreviewText(text, packId));
	return new Promise((resolve) => {
		const id = nextId++;
		pending.set(id, (wire) => resolve(wire ? fromWire(wire) : void 0));
		made.postMessage({
			id,
			text,
			packId
		});
	});
}
async function readText(response) {
	const length = Number(response.headers.get("content-length"));
	if (Number.isFinite(length) && length > 1048576) return void 0;
	const text = await response.text();
	return text.length > 1048576 ? void 0 : text;
}
async function fetchPreview(url, packId, deps) {
	const storage = deps.storage === void 0 ? defaultStorage() : deps.storage;
	try {
		const response = await (deps.fetch ?? packFetchFor())(url);
		if (!response.ok) throw new Error(`Preview request failed (${response.status})`);
		const text = await readText(response);
		const parsed = text === void 0 ? void 0 : await parse(text, packId);
		if (text === void 0 || !parsed) throw new Error("Preview response is not a valid preview");
		save(storage, {
			url,
			packId,
			text
		});
		return parsed;
	} catch {
		const saved = readSaved(storage).find((one) => one.url === url);
		return saved ? await parse(saved.text, packId) : void 0;
	}
}
/**
* Starts loading the preview at `url` unless it is loaded or loading, at most `MAX_PARALLEL` at once. Resolves to the
* preview or undefined; `previewInMemory` and `onPreviewArrived` are how a scene picks it up.
*/
function requestPreview(url, packId, deps = {}) {
	const known = memory.get(url);
	if (known !== void 0) return Promise.resolve(known ?? void 0);
	const inFlight = waiting.get(url);
	if (inFlight) return inFlight;
	const promise = new Promise((resolve) => {
		const start = () => {
			running += 1;
			fetchPreview(url, packId, deps).then((preview) => {
				running -= 1;
				memory.set(url, preview ?? null);
				waiting.delete(url);
				queue.shift()?.();
				resolve(preview);
				for (const listener of [...listeners]) listener();
			});
		};
		if (running < MAX_PARALLEL) start();
		else queue.push(start);
	});
	waiting.set(url, promise);
	return promise;
}
// src/ui/picture-wait.ts
/**
* `promise`, but settled (never rejected) after `ms` at the latest: a picture that fails to load is never announced,
* so whatever waits on it moves on anyway.
*/
function settleWithin(promise, ms, timer = setTimeout) {
	return new Promise((resolve) => {
		const done = () => resolve();
		timer(done, ms);
		promise.then(done, done);
	});
}
// src/platform/mod-notice-seen.ts
/**
* Whether the player has seen the Mod Store's heads-up (`view/mod-notice.ts`): kept in `localStorage` under an `mc-*`
* key, with the storage passed in so the rule is tested without a browser. A blocked or full store only means the
* notice may show again.
*/
var MOD_NOTICE_SEEN_KEY = "mc-mod-notice-seen";
var browserStorage = () => {
	try {
		return typeof localStorage === "undefined" ? null : localStorage;
	} catch {
		return null;
	}
};
function modNoticeSeen(storage = browserStorage()) {
	try {
		return storage?.getItem(MOD_NOTICE_SEEN_KEY) === "1";
	} catch {
		return false;
	}
}
function rememberModNoticeSeen(storage = browserStorage()) {
	try {
		storage?.setItem(MOD_NOTICE_SEEN_KEY, "1");
	} catch {}
}
// src/view/pack-gallery-model.ts
var PLAYER_TYPES = /* @__PURE__ */ new Set([
	"ally",
	"event",
	"support",
	"upgrade",
	"resource",
	"player_side_scheme"
]);
/** The hero's own cards: the identity and the signature cards (`aspect: "hero:<identity>"`). */
function isHeroCard(card) {
	return card.type === "hero_identity" || String(card.aspect ?? "").startsWith("hero:");
}
function sectionOf(card) {
	if (isHeroCard(card)) return "hero";
	if (card.type === "villain" || card.type === "main_scheme") return "villain";
	if (card.type === "obligation") return "obligation";
	if (PLAYER_TYPES.has(card.type)) return "deck";
	return "encounter";
}
var SECTION_TITLES = {
	hero: "Hero",
	villain: "Villain and scheme",
	obligation: "Obligation",
	nemesis: "Nemesis set",
	scenario: "Scenario set",
	modular: "Modular set",
	encounter: "Encounter cards",
	deck: "Aspect and basic cards",
	rule: "Official cards it rebuilds"
};
/** Table order. The encounter sets (nemesis, the scenario's own, modular) follow the obligation; the long deck list is last. */
var SECTION_ORDER = [
	"rule",
	"hero",
	"villain",
	"obligation",
	"nemesis",
	"scenario",
	"modular",
	"encounter",
	"deck"
];
/** "carnage-nep-twisted-killers" in pack "carnage-nep" -> "Twisted Killers": a set's name when the data names none. */
function setNameFromId(id, packPrefix) {
	return (id.startsWith(`${packPrefix}-`) ? id.slice(packPrefix.length + 1) : id).split(/[-_.]+/).filter((word) => word.length > 0).map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}
/** The face a rebuilt picture code shows: a hero identity's `b` code is its alter-ego, any other its default face. */
function ruleFaceOf(code, card) {
	return card.type === "hero_identity" && code !== card.id && code.endsWith("b") ? { kind: "alterEgo" } : defaultFaceFor(card);
}
/**
* The gallery's groups, in table order: the hero (identity first), a scenario's villain and schemes, the obligation, each
* encounter set the cards name as its own group under the set's name (the nemesis set, the scenario's own set, each
* modular set), then the aspect and basic cards of the first precon deck (base-game ones included). A card names
* its set in `encounterSetIds` (the first one places it); an encounter card with none is a loose "Encounter cards"
* group. A card listed twice shows once. `records` has every card shown, by id, for the tiles' art and Inspect.
*/
function gallerySectionsOf(input) {
	const deck = new Map((input.decks[0]?.cards ?? []).map((entry) => [entry.cardId, entry.quantity]));
	const records = /* @__PURE__ */ new Map();
	const groups = /* @__PURE__ */ new Map();
	const setGroups = /* @__PURE__ */ new Map();
	const setInfo = new Map((input.encounterSets ?? []).map((set) => [set.id, set]));
	const packPrefix = String(input.cards[0]?.id ?? "").replace(/^x\./, "").split(".")[0];
	const scenarioSets = new Set(input.scenarioSetIds ?? []);
	for (const card of input.cards) if (sectionOf(card) === "villain") for (const id of card.encounterSetIds ?? []) scenarioSets.add(id);
	const add = (card, section, quantity) => {
		const id = card.id;
		if (records.has(id)) return;
		records.set(id, card);
		const model = cardInspectModel(card, defaultFaceFor(card));
		const entry = {
			cardId: id,
			name: model.name,
			typeLine: model.typeLine,
			quantity
		};
		const setId = section === "encounter" ? (card.encounterSetIds ?? [])[0] : void 0;
		if (setId !== void 0) {
			const list = setGroups.get(setId) ?? [];
			list.push(entry);
			setGroups.set(setId, list);
			return;
		}
		const list = groups.get(section) ?? [];
		list.push(entry);
		groups.set(section, list);
	};
	const own = [...input.cards].sort((a, b) => (a.type === "hero_identity" ? 0 : 1) - (b.type === "hero_identity" ? 0 : 1));
	for (const card of own) {
		const quantity = deck.get(card.id) ?? card.quantityInSet ?? 1;
		add(card, sectionOf(card), Math.max(1, quantity));
	}
	const base = [...deck.keys()].filter((id) => !records.has(id) && input.baseCards.has(id)).map((id) => input.baseCards.get(id)).sort((a, b) => a.name.localeCompare(b.name));
	for (const card of base) add(card, "deck", deck.get(card.id) ?? 1);
	const ruleCodes = /* @__PURE__ */ new Set();
	for (const { code, card } of [...input.ruleFaces ?? []].sort((a, b) => a.code.localeCompare(b.code))) {
		if (ruleCodes.has(code)) continue;
		ruleCodes.add(code);
		if (!records.has(code)) records.set(code, card);
		const face = ruleFaceOf(code, card);
		const model = cardInspectModel(card, face);
		const list = groups.get("rule") ?? [];
		list.push({
			cardId: code,
			name: model.name,
			typeLine: model.typeLine,
			quantity: 1,
			face,
			rebuilt: true
		});
		groups.set("rule", list);
	}
	const identityNemesisSets = new Set(input.cards.flatMap((card) => card.type === "hero_identity" ? [card.nemesisEncounterSetId ?? ""] : []));
	const kindOf = (setId) => {
		const info = setInfo.get(setId);
		if (identityNemesisSets.has(setId)) return "nemesis";
		if (info?.nemesisOfIdentityId !== void 0 || !info && /(^|[-_.])nemesis$/.test(setId)) return "nemesis";
		return scenarioSets.has(setId) ? "scenario" : "modular";
	};
	const setSections = [...setGroups].map(([setId, cards]) => {
		const id = kindOf(setId);
		const name = setInfo.get(setId)?.name ?? setNameFromId(setId, packPrefix);
		return {
			id,
			setId,
			title: id !== "nemesis" ? name : /^nemesis$/i.test(name) ? SECTION_TITLES.nemesis : /nemesis/i.test(name) ? name : `${SECTION_TITLES.nemesis}: ${name}`,
			cards
		};
	});
	return {
		sections: SECTION_ORDER.flatMap((id) => {
			if (id === "nemesis" || id === "scenario" || id === "modular") return setSections.filter((s) => s.id === id);
			const cards = groups.get(id);
			return cards && cards.length > 0 ? [{
				id,
				title: SECTION_TITLES[id],
				cards
			}] : [];
		}),
		records
	};
}
/**
* A gallery tile's focus stop key. A rebuilt face keeps a key of its own, since the precon may hold the same official
* card under the same code.
*/
var galleryFocusKey = (card) => card.rebuilt ? `card:rebuilt:${card.cardId}` : `card:${card.cardId}`;
/** The sections without their groupings: how many distinct cards the gallery shows. */
var galleryCardCount = (sections) => sections.reduce((sum, section) => sum + section.cards.length, 0);
/** The count line above the gallery: "9 cards". */
function galleryCountText(count) {
	return `${count} ${count === 1 ? "card" : "cards"}`;
}
/**
* What the page says about whether an installed pack is working. `status` is `undefined` while the loader has not yet
* answered for it (just after an install, or at boot). Not installed: no line at all.
*/
function loadStatusOf(installed, status, kind) {
	if (!installed) return null;
	if (!status) return {
		state: "loading",
		label: "… Loading",
		detail: "Checking the pack."
	};
	if (status.loaded) {
		const notes = status.notes?.length ? ` ${status.notes.join(". ")}.` : "";
		return {
			state: "loaded",
			label: "✓ Loaded",
			detail: kind === "house-rule" ? `Ready: the game offers it where it applies (Table setup, or a campaign's start).${notes}` : `Ready to play: its heroes and cards are in the game.${notes}`
		};
	}
	return {
		state: "skipped",
		label: "! Not loaded",
		detail: status.reason ?? "Not loaded"
	};
}
/** The status as one paragraph of the page's text. */
var loadStatusText = (line) => `${line.label}. ${line.detail}`;
// src/view/mod-store-browse.ts
/**
* Finding a pack in the Mod Store (issue #734, bluefireF5ran's playtest notes, after Steam Workshop and Nexus Mods
* browsing): a search box, tag chips, a creator filter and a sort, over the tiles a tab shows, and the Credits tab's
* list of creators with what each one made. Pure: `scenes/mod-store.ts` draws it.
*/
var EMPTY_FILTER = {
	text: "",
	tags: [],
	creator: null,
	sort: "name"
};
/** Lower case without accents, so "heroe" finds "Héroe" and "SPIDER" finds "Spider". */
function foldText(text) {
	return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}
/**
* The creators a catalog's `creator` line names: "A, B & C" and "A and B" are three and two people. A note in brackets
* after a name ("BlueHG (nemesis set)", "Neptune (Typhon00)") says what they did or another name they go by: the
* credit is the name before it, so one person's packs gather under one name.
*/
function creatorsIn(creator) {
	return creator.replace(/\s*\([^)]*\)/g, "").split(/\s*(?:,|&|\band\b|\by\b)\s*/i).map((name) => name.trim()).filter((name) => name.length > 0);
}
/** Whether `tile` matches every word of `text`. */
function matchesText(tile, text) {
	const words = foldText(text).split(/\s+/).filter(Boolean);
	if (words.length === 0) return true;
	const haystack = foldText([
		tile.name,
		tile.creator,
		tile.summary,
		tile.kindLabel,
		...tile.tags
	].join(" "));
	return words.every((word) => haystack.includes(word.replace(/^#/, "")));
}
var hasTag = (tile, tag) => tile.tags.some((one) => foldText(one) === foldText(tag));
/** The tiles that pass the filter, in its order. Name order is the tab's own; Newest puts the latest approval first. */
function filterTiles(tiles, filter) {
	const kept = tiles.filter((tile) => matchesText(tile, filter.text) && filter.tags.every((tag) => hasTag(tile, tag)) && (filter.creator === null || tile.creators.some((one) => foldText(one) === foldText(filter.creator))));
	if (filter.sort === "name") return kept;
	return [...kept].sort((a, b) => (b.approved ?? "").localeCompare(a.approved ?? "") || a.name.localeCompare(b.name));
}
/** Whether anything narrows the list (the sort does not). */
var isFiltering = (filter) => filter.text.trim().length > 0 || filter.tags.length > 0 || filter.creator !== null;
/**
* The tag chips a tab offers: the tags its packs carry, the most used first (then A to Z), each with how many packs carry
* it. A tag already switched on stays in the list even when no pack in view carries it, so it can be switched off.
*/
function tagChipsOf(tiles, active) {
	const counts = /* @__PURE__ */ new Map();
	for (const tile of tiles) {
		const kind = /* @__PURE__ */ new Set([foldText(tile.kind), foldText(tile.kindLabel)]);
		for (const tag of new Set(tile.tags.map((one) => one.trim()).filter((one) => one && !kind.has(foldText(one))))) {
			const key = foldText(tag);
			const known = counts.get(key);
			if (known) known.count += 1;
			else counts.set(key, {
				tag,
				count: 1
			});
		}
	}
	for (const tag of active) if (!counts.has(foldText(tag))) counts.set(foldText(tag), {
		tag,
		count: 0
	});
	const on = new Set(active.map(foldText));
	return [...counts.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag)).map(({ tag, count }) => ({
		tag,
		count,
		on: on.has(foldText(tag))
	}));
}
/** `tags` with `tag` switched (added when off, removed when on). */
function toggleTag(tags, tag) {
	const key = foldText(tag);
	return tags.some((one) => foldText(one) === key) ? tags.filter((one) => foldText(one) !== key) : [...tags, tag];
}
/**
* The Credits tab: every creator the store's packs credit (a shared credit, or a co-author the `creator` line leaves out,
* counts for each person), the most packs first, then A to Z, each with their packs by name.
*/
function creditsOf(tiles) {
	const byCreator = /* @__PURE__ */ new Map();
	for (const tile of tiles) for (const name of tile.creators) {
		const key = foldText(name);
		let credit = byCreator.get(key);
		if (!credit) {
			credit = {
				name,
				packs: /* @__PURE__ */ new Map()
			};
			byCreator.set(key, credit);
		}
		credit.packs.set(tile.id, {
			id: tile.id,
			name: tile.name,
			kindLabel: tile.kindLabel
		});
	}
	return [...byCreator.values()].map(({ name, packs }) => ({
		name,
		packs: [...packs.values()].sort((a, b) => a.name.localeCompare(b.name))
	})).sort((a, b) => b.packs.length - a.packs.length || a.name.localeCompare(b.name));
}
/** "1 pack" / "3 packs", in the player's language. */
function packCountText(count, lang) {
	return t(count === 1 ? "modStore.credits.packs_one" : "modStore.credits.packs_other", { count }, lang);
}
/** The line under a creator's name: their packs, kind first. */
function creditLineOf(credit) {
	return credit.packs.map((pack) => `${pack.name} (${pack.kindLabel})`).join(" · ");
}
/** What the result count line says: "4 packs", or "2 of 9 packs" while a filter narrows the list. */
function resultCountText(shown, total, filtering, lang) {
	if (!filtering) return packCountText(total, lang);
	return t("modStore.results", {
		shown,
		total
	}, lang);
}
// src/view/mod-store-model.ts
/**
* The tabs. Extras holds every pack that is not a hero or a scenario: house rules, modular sets, art, and whatever new
* kinds of custom content come next (aspects, retcons, extra signatures). Credits lists the creators (bluefireF5ran's
* playtest notes, issue #734).
*/
var MOD_STORE_TABS = [
	{
		id: "all",
		key: "modStore.tab.all"
	},
	{
		id: "heroes",
		key: "modStore.tab.heroes"
	},
	{
		id: "scenarios",
		key: "modStore.tab.scenarios"
	},
	{
		id: "extras",
		key: "modStore.tab.extras"
	},
	{
		id: "installed",
		key: "modStore.tab.installed"
	},
	{
		id: "credits",
		key: "modStore.tab.credits"
	}
];
/** A tab's label in the player's language. */
var modStoreTabLabel = (tab, lang) => t(tab.key, void 0, lang);
var KIND_LABELS = {
	hero: "Hero",
	scenario: "Scenario",
	modular: "Modular set",
	campaign: "Campaign",
	art: "Art",
	"house-rule": "House rule"
};
/** The chip's words. Never color alone: every state has its own label. */
var STATE_LABELS = {
	install: "Install",
	installed: "Installed",
	update: "Update",
	"needs-app-update": "Needs app update",
	withdrawn: "Withdrawn"
};
function emptyTextOf(tab, lang) {
	if (tab === "installed") return t("modStore.empty.installed", void 0, lang);
	if (tab === "heroes") return t("modStore.empty.heroes", void 0, lang);
	if (tab === "scenarios") return t("modStore.empty.scenarios", void 0, lang);
	if (tab === "extras") return t("modStore.empty.extras", void 0, lang);
	if (tab === "credits") return t("modStore.empty.credits", void 0, lang);
	return t("modStore.empty.all", void 0, lang);
}
/** The people a `creator` line and an `authors` list name, once each ignoring case and accents. */
function creatorsOf(creator, authors) {
	const names = [];
	const seen = /* @__PURE__ */ new Set();
	const strings = authors.filter((one) => typeof one === "string");
	for (const name of [creator, ...strings].flatMap(creatorsIn)) {
		const key = foldText(name);
		if (seen.has(key)) continue;
		seen.add(key);
		names.push(name);
	}
	return names;
}
/** An installed pack's cover path, read defensively (an install from before covers has none). */
function installedCoverOf(pack) {
	const cover = pack?.manifest.cover;
	const files = pack?.manifest.files;
	if (typeof cover !== "string" || !Array.isArray(files)) return void 0;
	return files.some((file) => file?.path === cover) ? cover : void 0;
}
function tileOf(entry, context) {
	const installed = context.installed.get(entry.id);
	const view = packStateOf({
		entry,
		installed,
		appVersion: context.appVersion,
		supportedDslFeatures: context.supportedDslFeatures
	});
	return {
		id: entry.id,
		name: entry.name,
		creator: entry.creator,
		creators: creatorsOf(entry.creator, entry.authors ?? installed?.manifest.authors ?? []),
		kind: entry.kind,
		kindLabel: KIND_LABELS[entry.kind],
		summary: entry.summary,
		state: view.state,
		stateLabel: STATE_LABELS[view.state],
		version: view.version,
		size: view.size,
		installed: installed !== void 0,
		thumbnail: entry.thumbnail,
		latest: entry.latest,
		cover: installedCoverOf(installed),
		previewUrl: entry.versions[view.version]?.preview,
		baseUrl: entry.versions[view.version]?.base,
		reason: view.reason,
		inCatalog: true,
		tags: entry.tags,
		approved: entry.approved
	};
}
/** An installed pack the catalog no longer lists (the store dropped it): still playable, labelled withdrawn. */
function orphanTileOf(pack) {
	return {
		id: pack.id,
		name: pack.manifest.name,
		creator: pack.manifest.authors.join(", "),
		creators: creatorsOf("", pack.manifest.authors),
		kind: pack.manifest.kind,
		kindLabel: KIND_LABELS[pack.manifest.kind],
		summary: pack.manifest.description,
		state: "withdrawn",
		stateLabel: STATE_LABELS.withdrawn,
		version: pack.version,
		size: formatBytes(pack.manifest.totalBytes),
		installed: true,
		thumbnail: void 0,
		latest: void 0,
		cover: installedCoverOf(pack),
		previewUrl: void 0,
		baseUrl: void 0,
		reason: void 0,
		inCatalog: false,
		tags: [],
		approved: void 0
	};
}
/** Which browse tab a kind of pack belongs to: a campaign is played like a scenario; anything else is an extra. */
function tabOfKind(kind) {
	if (kind === "hero") return "heroes";
	if (kind === "scenario" || kind === "campaign") return "scenarios";
	return "extras";
}
function inTab(tile, tab) {
	switch (tab) {
		case "all":
		case "credits": return true;
		case "heroes":
		case "scenarios":
		case "extras": return tabOfKind(tile.kind) === tab;
		case "installed": return tile.installed;
	}
}
/** The tiles a tab shows, by name. A withdrawn pack nobody installed is not offered; an installed one always shows. */
function tilesOf(index, context, tab) {
	const tiles = [];
	const listed = /* @__PURE__ */ new Set();
	for (const entry of index?.packs ?? []) {
		listed.add(entry.id);
		tiles.push(tileOf(entry, context));
	}
	for (const pack of context.installed.values()) if (!listed.has(pack.id)) tiles.push(orphanTileOf(pack));
	return tiles.filter((tile) => (tile.state !== "withdrawn" || tile.installed) && inTab(tile, tab)).sort((a, b) => a.name.localeCompare(b.name));
}
/** The buttons a pack's page shows, by state. Remove asks twice, so an accidental press deletes nothing. */
function actionsOf({ tile, busy, confirmingRemove }) {
	const actions = [];
	const remove = () => {
		if (!tile.installed) return [];
		if (confirmingRemove) return [{
			id: "confirm-remove",
			label: "Remove for good",
			kind: "primary",
			enabled: !busy
		}, {
			id: "cancel-remove",
			label: "Keep it",
			kind: "secondary",
			enabled: !busy
		}];
		return [{
			id: "remove",
			label: "Remove",
			kind: "secondary",
			enabled: !busy
		}];
	};
	if (confirmingRemove && tile.installed) return remove();
	if (tile.state === "install") actions.push({
		id: "install",
		label: `Install (${tile.size})`,
		kind: "primary",
		enabled: !busy
	});
	else if (tile.state === "update") actions.push({
		id: "update",
		label: `Update to ${tile.version} (${tile.size})`,
		kind: "primary",
		enabled: !busy
	});
	else if (tile.state === "needs-app-update" && !tile.installed) actions.push({
		id: "install",
		label: "Install",
		kind: "primary",
		enabled: false,
		reason: tile.reason ?? "This pack needs a newer version of the game."
	});
	actions.push(...remove());
	return actions;
}
/** The progress bar's fill (0 to 1) and its words, for one report from `installPack`. */
function progressOf$1(progress) {
	switch (progress.phase) {
		case "download": {
			const share = progress.total > 0 ? Math.min(1, progress.received / progress.total) : 0;
			const text = progress.total > 0 ? `Downloading ${formatBytes(progress.received)} of ${formatBytes(progress.total)}` : "Downloading";
			return {
				fraction: share * .6,
				text
			};
		}
		case "verify-zip": return {
			fraction: .65,
			text: "Checking the download"
		};
		case "unzip": return {
			fraction: .72,
			text: "Unzipping"
		};
		case "verify-files": return {
			fraction: .75 + (progress.total > 0 ? progress.done / progress.total : 1) * .2,
			text: `Checking files (${progress.done} of ${progress.total})`
		};
		case "store": return {
			fraction: .97,
			text: "Saving to this device"
		};
		case "done": return {
			fraction: 1,
			text: "Installed"
		};
	}
}
/** Why an install failed, one sentence each; `errorTextOf` adds what that left behind. */
var ERROR_REASON = {
	download: "The download failed. Check your connection and try again.",
	"zip-size": "The download was not the size the store listed.",
	"zip-hash": "The download did not match its checksum.",
	unzip: "The download could not be opened as a pack.",
	"unsafe-path": "The pack holds a file in a place it is not allowed to.",
	"unlisted-file": "The pack holds a file it does not list.",
	"missing-file": "The pack is missing a file it lists.",
	"file-size": "A file in the pack is the wrong size.",
	"file-hash": "A file in the pack did not match its checksum.",
	manifest: "The pack's description file is damaged.",
	"too-large": "The pack is bigger than the game allows.",
	withdrawn: "The store has withdrawn this pack, so it can no longer be installed.",
	mismatch: "The pack is not the one the store listed.",
	store: "The pack could not be saved on this device. There may not be enough free space."
};
/**
* A plain-English line for whatever an install or removal threw. Nothing is left half-installed after any of them;
* `installedVersion` is set for an update, whose failure leaves that version as it was.
*/
function errorTextOf(error, installedVersion) {
	const code = typeof error === "object" && error !== null ? error.code : void 0;
	const reason = typeof code === "string" ? ERROR_REASON[code] : void 0;
	const left = installedVersion ? `Your installed v${installedVersion} is unchanged.` : "Nothing was installed.";
	if (reason) return `${reason} ${left}`;
	return `Something went wrong. ${installedVersion ? left : "Nothing was changed."} Try again.`;
}
/** The sentence for a pack this game is too old to take: about the update when one is installed, else the pack. */
function requirementOf(tile, installed) {
	if (tile.state !== "needs-app-update") return void 0;
	const need = (tile.reason ?? "Needs a newer version of the game").replace(/^Needs /, "");
	return installed ? `The update to v${tile.version} needs a newer game (${need}). Your installed v${installed.version} keeps working.` : `This pack needs a newer game (${need}), so it cannot be installed yet.`;
}
/** The page's achievements list: one line each, and the note that a mod's achievements never give points. */
function achievementsParagraphOf(achievements) {
	const noun = achievements.length === 1 ? "achievement" : "achievements";
	return [`This pack adds ${achievements.length} ${noun} to the Trophy Room (they give no points):`, ...achievements.map((one) => `- ${one.name}: ${one.description}`)].join("\n");
}
/**
* The pack page's words. The catalog does not carry a pack's license or authors list, so credits come from the
* installed manifest when there is one and from the catalog's creator otherwise.
*/
function packPageOf(tile, entry, installed, achievements = [], previewDescription) {
	const paragraphs = [];
	paragraphs.push(installed?.manifest.description || previewDescription || tile.summary || "No description.");
	if (achievements.length > 0) paragraphs.push(achievementsParagraphOf(achievements));
	const authors = installed?.manifest.authors.length ? installed.manifest.authors.join(", ") : tile.creator;
	const license = installed?.manifest.license;
	paragraphs.push(`Credits: made by ${authors}.${license ? ` License: ${license}.` : ""}`);
	paragraphs.push(entry ? `Permission: listed in the store with the creator's permission, approved ${entry.approved}.` : "Permission: this pack is no longer listed in the store. Your installed copy keeps working.");
	if (entry && entry.tags.length > 0) paragraphs.push(`Tags: ${entry.tags.join(", ")}.`);
	const requirement = requirementOf(tile, installed);
	if (requirement) paragraphs.push(requirement);
	const installedNote = installed ? ` (installed: v${installed.version})` : "";
	return {
		title: tile.name,
		byline: `By ${tile.creator}`,
		meta: `${tile.kindLabel} pack · v${tile.version} · ${tile.size}${installedNote}`,
		body: paragraphs.join("\n\n"),
		requirement
	};
}
/**
* The featured card's faces: a hero's identity shows both (hero and alter-ego), any other card its one face. Empty when
* the preview names no featured card or its record did not survive validation. A house rule's featured card is an
* official face it rebuilds (docs/custom-content-packs.md §11.11): `ruleCards` (`officialCardsByPictureCode`) finds
* its card, and it shows that one face, in the rule's picture.
*/
function featuredFacesOf(preview, base, lang, ruleCards) {
	const featured = preview?.featured;
	const own = featured ? preview?.cards.find((one) => one.id === featured.cardId) : void 0;
	const official = !own && featured ? ruleCards?.get(featured.cardId) : void 0;
	if (preview && featured && official) {
		const path = localizedPicturePath(preview, featured.images[0], lang);
		const pictureUrl = path !== void 0 && base !== void 0 ? `${base}${path}` : void 0;
		return [{
			card: official,
			face: ruleFaceOf(featured.cardId, official),
			pictureUrl,
			path
		}];
	}
	const card = own;
	if (!preview || !featured || !card) return [];
	const faceAt = (face, index) => {
		const path = localizedPicturePath(preview, featured.images[index], lang);
		const pictureUrl = path !== void 0 && base !== void 0 ? `${base}${path}` : void 0;
		return {
			card,
			face,
			pictureUrl,
			path
		};
	};
	if (card.type === "hero_identity") return [faceAt({ kind: "hero" }, 0), faceAt({ kind: "alterEgo" }, 1)];
	return [faceAt(defaultFaceFor(card), 0)];
}
/**
* A featured picture's path in the player's language. The preview names the base language's picture
* (`cards/<base>/<file>`), so this swaps in `cards/<lang>/<file>` when the pack ships it, else keeps the base one (the
* same fallback as `previewPictureUrl`).
*/
function localizedPicturePath(preview, path, lang) {
	if (path === void 0 || lang === void 0) return path;
	const match = /^cards\/([^/]+)\/(.+)$/.exec(path);
	if (!match || match[1] === lang || !preview.languages?.available.includes(lang)) return path;
	const localized = `cards/${lang}/${match[2]}`;
	return preview.images.has(localized) ? localized : path;
}
/** The pack's cover, or undefined when neither the installed copy nor the store's preview has one. */
function coverOf(tile, preview) {
	const url = preview?.cover !== void 0 && tile.version === tile.latest ? tile.thumbnail : void 0;
	if (tile.cover === void 0 && url === void 0) return void 0;
	return {
		path: tile.cover,
		url
	};
}
function tileArtOf(tile, preview, lang, ruleCards) {
	const cover = coverOf(tile, preview);
	if (cover) return {
		kind: "cover",
		...cover
	};
	const first = featuredFacesOf(preview, tile.baseUrl, lang, ruleCards)[0];
	const localized = first?.pictureUrl !== void 0 && first.path !== preview?.featured?.images[0];
	if (tile.thumbnail && !localized) return {
		kind: "thumbnail",
		url: tile.thumbnail
	};
	if (first?.pictureUrl) return {
		kind: "picture",
		url: first.pictureUrl
	};
	if (first) return {
		kind: "face",
		card: first.card,
		face: first.face
	};
	return { kind: "letter" };
}
// src/view/mod-notice.ts
/**
* The Mod Store's heads-up (`scenes/mod-notice.ts`): Deadpool and Spider-Man warn that mods carry risk. Pure
* wording, when it shows, what its buttons do and where its two speakers sit, so all of it is tested once.
*/
var MOD_NOTICE_LINES = [{
	speaker: "Deadpool",
	identityId: "44001a",
	text: "Psst, fourth wall chat: the Mod Store comes with some risk. Mods are made by the community, not by the pros, and the repo owner vets every single one before it shows up here."
}, {
	speaker: "Spider-Man",
	identityId: "01001a",
	text: "Which means there could be bugs. Please be patient with us, okay? If something gets tangled in the web, hit Report a problem and tell us."
}];
var MOD_NOTICE_BUTTONS = [{
	id: "report",
	label: "Report a problem"
}, {
	id: "close",
	label: "Got it"
}];
/**
* The caption box above the store's content (Quin, 2026-11-13): a comic narration box, not a speech bubble, saying
* why the store is in beta. The top bar's BETA tag says the same in one word.
*/
var modStoreBetaCaption = () => ({
	heading: t("modStore.beta.heading"),
	body: t("modStore.beta.body"),
	phoneBody: t("modStore.beta.phoneBody")
});
var modNoticeControlLabelOf = (phone) => phone ? "!" : t("modStore.about");
/** Opening the store shows the notice until it has been seen once. */
var showNoticeOnOpen = (seen) => !seen;
/** The first install (or update) shows it when it was never seen; later ones go straight ahead. */
var showNoticeBeforeInstall = (seen) => !seen;
/** What answering the notice does: it is remembered either way; "report" also opens the report tool. */
function modNoticeOutcomeOf(answer) {
	return {
		remember: true,
		openReport: answer === "report"
	};
}
// src/view/mod-store-page-model.ts
/** A symbol and the words: a state never rests on colour alone. */
var MARKS = {
	install: "+",
	installed: "✓",
	update: "↑",
	"needs-app-update": "!",
	withdrawn: "✕"
};
/** The chip words of a pack's state: a pack Update all could not update says so itself (issue #957). */
function stateChipOf(tile, failed) {
	return {
		text: `${failed ? "!" : MARKS[tile.state]} ${failed ? t("modStore.updateAll.retry") : tile.stateLabel}`,
		solid: tile.state === "install" || tile.state === "update"
	};
}
function tileModelOf(tile, failed, thumb) {
	const chip = stateChipOf(tile, failed);
	return {
		id: tile.id,
		name: tile.name,
		meta: `${tile.kindLabel} · by ${tile.creator}`,
		summary: tile.summary,
		foot: tile.size,
		badge: chip.text,
		solid: chip.solid,
		letter: tile.name.charAt(0).toUpperCase(),
		thumb
	};
}
/** The finders' chips: the creator picked on Credits first (its ✕ undoes that), then the tab's tags, the most used first. */
function finderChipsOf(tabTiles, filter) {
	const chips = [];
	if (filter.creator !== null) chips.push({
		id: "creator",
		label: `${t("modStore.byCreator", { name: filter.creator })}  ✕`,
		selected: true,
		mark: false
	});
	for (const chip of tagChipsOf(tabTiles, filter.tags)) chips.push({
		id: `tag:${chip.tag}`,
		label: chip.tag,
		count: chip.count,
		selected: chip.on,
		mark: true
	});
	return chips;
}
function findersOf(tabTiles, filter) {
	const filtering = isFiltering(filter);
	return {
		search: {
			value: filter.text,
			placeholder: t("modStore.search"),
			clearLabel: t("modStore.clearSearch")
		},
		sortLabel: `⇅ ${t(filter.sort === "name" ? "modStore.sort.name" : "modStore.sort.newest")}`,
		chips: finderChipsOf(tabTiles, filter),
		clearLabel: filtering ? t("modStore.clear") : "",
		countText: resultCountText(filterTiles(tabTiles, filter).length, tabTiles.length, filtering)
	};
}
/** The browse view's model. A phone keeps its finders behind the magnifier unless a search, tag or creator narrows the list. */
function browseModelOf(input) {
	const { tab, status, phone, filter, tabTiles } = input;
	const finding = phone && tab !== "credits" && status !== "loading";
	const open = finding && (input.findersOpen || isFiltering(filter));
	const caption = modStoreBetaCaption();
	const base = {
		caption: {
			heading: caption.heading,
			body: phone ? caption.phoneBody : caption.body
		},
		tabs: MOD_STORE_TABS.map((one) => ({
			id: one.id,
			label: modStoreTabLabel(one)
		})),
		selected: tab,
		toggle: {
			shown: finding,
			open,
			label: t("modStore.finders")
		},
		offline: input.offline && status === "ready" ? t("modStore.offline") : null,
		updateBar: status === "ready" && tab !== "credits" ? input.updateBar : null
	};
	const message = (text, retryLabel = "") => ({
		...base,
		finders: null,
		body: {
			kind: "message",
			text,
			retryLabel
		}
	});
	if (status === "loading") return message(t("modStore.loading"));
	if (status === "failed" && tabTiles.length === 0) return message(t("modStore.loadFailed"), t("modStore.tryAgain"));
	if (tab === "credits") return {
		...base,
		finders: null,
		body: {
			kind: "credits",
			intro: t("modStore.credits.intro"),
			empty: emptyTextOf("credits"),
			credits: creditsOf(tabTiles).map((credit) => ({
				name: credit.name,
				countText: `${packCountText(credit.packs.length)} ▸`,
				line: creditLineOf(credit)
			}))
		}
	};
	if (tabTiles.length === 0) return message(emptyTextOf(tab));
	const finders = !phone || open ? findersOf(tabTiles, filter) : null;
	const tiles = filterTiles(tabTiles, filter);
	if (tiles.length === 0) return {
		...message(t("modStore.noMatch")),
		finders
	};
	return {
		...base,
		finders,
		body: {
			kind: "grid",
			listId: `grid:${tab}`,
			scrollFrom: input.scrollFrom,
			tiles: tiles.map((tile) => tileModelOf(tile, tile.state === "update" && input.failedIds.has(tile.id), input.thumbOf(tile)))
		}
	};
}
function headerModelOf(input) {
	return {
		backLabel: input.phone ? "◂" : input.inPack ? t("modStore.back.store") : t("modStore.back.title"),
		heading: t("title.modStore"),
		badge: "Beta",
		installedText: input.installedCount > 0 ? t("modStore.installedCount", { count: input.installedCount }) : "",
		aboutLabel: modNoticeControlLabelOf(input.phone),
		backGlyph: input.backGlyph,
		aboutGlyph: input.aboutGlyph
	};
}
/** The heads-up: the two speakers with their portraits (`portraitOf`, null while one has none) and the two answers. */
function noticeModelOf(portraitOf, closeGlyph) {
	return {
		lines: MOD_NOTICE_LINES.map((line) => {
			const picture = portraitOf(line.identityId);
			return {
				speaker: line.speaker,
				text: line.text,
				portrait: picture ? {
					src: picture.src,
					...picture.focus ? { focus: picture.focus } : {}
				} : { src: null }
			};
		}),
		buttons: MOD_NOTICE_BUTTONS,
		closeGlyph
	};
}
/**
* The focus route's order for the stops the page offers (`keys`, in document order, which is the screen's order): a pack's
* page puts its buttons before its cards (the buttons are what the page is for), the heads-up offers Got it, then Report.
*/
function modStoreFocusOrder(keys, view) {
	if (view === "notice") return ["close", "report"].filter((key) => keys.includes(key));
	if (view === "browse") return keys;
	const rank = (key) => key === "back" || key === "about" ? 0 : key.startsWith("action:") ? 1 : 2;
	return keys.map((key, index) => ({
		key,
		index
	})).sort((a, b) => rank(a.key) - rank(b.key) || a.index - b.index).map(({ key }) => key);
}
// src/view/mod-store-detail-model.ts
/**
* The pieces of a pack's page that are words, as plain data (`components/mod-store/mc-pack-detail`): the status line, the
* title block, the text and the gallery's count line. The pictures, the cards and what the buttons do are the scene's and
* the store's; this only says what the page reads, so all of it is tested without a screen.
*/
/**
* The line over the buttons: the last failure (an install's, else a removal's) in words, else the requirement the pack waits
* on, else the progress of the install going, else nothing. A running install with no report yet says it is starting.
*/
function packStatusOf(input) {
	const failure = input.running?.error ?? input.removeError;
	if (failure) return {
		kind: "failure",
		text: failure
	};
	if (!input.running) return input.requirement ? {
		kind: "requirement",
		text: input.requirement
	} : { kind: "none" };
	const { fraction, text } = input.running.progress ? progressOf$1(input.running.progress) : {
		fraction: 0,
		text: t("modStore.starting")
	};
	return {
		kind: "progress",
		text,
		fraction
	};
}
function packTitleOf(tile, page, failed) {
	const chip = stateChipOf(tile, failed);
	return {
		name: page.title,
		byline: page.byline,
		meta: page.meta,
		chip: chip.text,
		solid: chip.solid
	};
}
/** The scrolling text: the load status leads (an installed pack says whether it is working, or why it is not). */
function packBodyOf(loadStatus, body) {
	return loadStatus ? `${loadStatusText(loadStatus)}\n\n${body}` : body;
}
/** The count line over the gallery: "CARDS  ·  9 cards", or the preview's own heading before an install. */
function galleryHeadingOf(installedOrLoaded, cardCount) {
	return `${t(installedOrLoaded ? "modStore.cards" : "modStore.cardsPreview")}  ·  ${galleryCountText(cardCount)}`;
}
// src/scenes/mod-store/pictures.ts
/**
* The Mod Store's pictures, resolved to what the page takes: a URL and the key to read it again by. Pack art is held by a
* lease while it shows (`PackLeases`, begun and ended around each draw by the scene); a scan that is missing is a
* supported outcome, so every lookup may come back empty and the card draws its generated frame or says its name.
*/
/** The official cards by printed picture code, for a house-rule tile's featured face (undefined for any other tile). */
function ruleCardsOf(tile) {
	return tile.kind === "house-rule" ? officialCardsByPictureCode(currentPool()) : void 0;
}
/**
* A house rule's rebuilt faces, by the official picture code each is filed under (`cards/<lang>/<code>.webp`, base
* language): from the installed pack's files, else the store's preview. Codes no official card owns are left out.
*/
function ruleFacesOf(installed, preview) {
	const base = installed?.manifest.languages?.base ?? preview?.languages?.base;
	const paths = installed ? installed.manifest.files.map((file) => file.path) : [...preview?.images ?? []];
	const cards = officialCardsByPictureCode(currentPool());
	return paths.flatMap((path) => {
		const picture = parsePackCardImagePath(path);
		const card = picture && picture.lang === base ? cards.get(picture.code) : void 0;
		return picture && card ? [{
			code: picture.code,
			card
		}] : [];
	});
}
var StorePictures = class {
	leases = new PackLeases();
	/** A pack's art for `source`, as the page takes it (its URL, and the key to read it again by). */
	src(source) {
		return this.leases.image(source);
	}
	/** The featured card's preview for a tile, requesting it the first time a visible tile asks. */
	previewOf(tile) {
		if (!tile.previewUrl) return null;
		const known = previewInMemory(tile.previewUrl);
		if (known === void 0) requestPreview(tile.previewUrl, tile.id);
		return known ?? null;
	}
	/** A pack's cover, whole: the installed copy's own file first, so it shows offline, else the catalog's thumbnail. */
	coverSource(packId, cover) {
		return (cover.path !== void 0 ? packFileArt(packId, cover.path) : null) ?? (cover.url !== void 0 ? previewPictureFor(cover.url) : null);
	}
	/**
	* A tile's left side, a portrait card: the pack's cover, else the catalog's thumbnail, else the featured card's
	* picture, else (no picture) the pack's initial, big and faint, on ink while nothing has loaded.
	*/
	thumbOf(tile) {
		const preview = this.previewOf(tile);
		const art = tileArtOf(tile, preview, artLanguageNow(), ruleCardsOf(tile));
		if (art.kind === "cover") {
			const source = this.coverSource(tile.id, art);
			if (source) return {
				...this.src(source),
				fit: "contain"
			};
		}
		if (art.kind === "thumbnail") return {
			src: art.url,
			fit: "cover"
		};
		const first = art.kind === "cover" ? void 0 : featuredFacesOf(preview, tile.baseUrl, artLanguageNow(), ruleCardsOf(tile))[0];
		if (first?.pictureUrl) {
			const source = previewPictureFor(first.pictureUrl);
			if (source) return {
				...this.src(source),
				fit: "contain"
			};
		}
		return {
			src: null,
			fit: "contain"
		};
	}
	/** The art for pack `packId`'s card `record`, or null while it loads or when there is none. */
	artOf(record, face, packId, preview, base) {
		if (record.id.startsWith(customCardPrefix(packId)) && !loadedPacks().some((pack) => pack.id === packId)) {
			const url = preview && base !== void 0 ? packPictureCodes(record, face).map((code) => previewPictureUrl(preview, base, code, artLanguageNow())).find((found) => found !== void 0) : void 0;
			return url ? previewPictureFor(url) : null;
		}
		return artFor(record, face);
	}
};
// src/scenes/mod-store/detail.ts
/**
* A pack's page, built from the store's state (`views/mod-store/mc-mod-store-page` draws it): the pictures that lead it,
* the title, the text, the status line, the buttons and a gallery of the pack's cards, which come from the loaded pack once
* it is installed and from the preview fetched from the store before that. Also what the scene needs to answer a card
* picture's hover and Inspect (`DetailBuild`): the records by id and the pictures the popover shows.
*/
/** The key of one card picture in `DetailBuild.hovers` and `.cards`: its card and which face. */
var hoverKeyOf = (cardId, face) => `${cardId}:${face?.kind ?? ""}`;
function buildDetail(ctl, tile, pictures) {
	const entry = ctl.index?.packs.find((one) => one.id === tile.id);
	const installed = ctl.installed.get(tile.id);
	const preview = pictures.previewOf(tile);
	const packCards = loadedPacks().find((pack) => pack.id === tile.id);
	const installedAchievements = parsePackAchievements(installed?.manifest.achievements);
	const page = packPageOf(tile, entry, installed, installedAchievements.length > 0 ? installedAchievements : packCards?.achievements ?? preview?.achievements ?? [], preview?.description);
	const running = ctl.installStateFor(tile.id);
	const busy = ctl.pageBusy(tile.id);
	const rule = tile.kind === "house-rule";
	const source = packCards ?? preview;
	const ruleFaces = rule ? ruleFacesOf(installed, preview) : [];
	const { sections, records } = source ? gallerySectionsOf({
		cards: source.cards,
		decks: source.decks,
		baseCards: currentCardsById(),
		ruleFaces,
		...packCards ? {
			encounterSets: packCards.encounterSets ?? [],
			scenarioSetIds: (packCards.scenarios ?? []).flatMap((s) => [...s.encounterSetIds])
		} : {}
	}) : rule ? gallerySectionsOf({
		cards: [],
		decks: [],
		baseCards: currentCardsById(),
		ruleFaces
	}) : {
		sections: [],
		records: /* @__PURE__ */ new Map()
	};
	const cardCount = galleryCardCount(sections);
	const faces = featuredFacesOf(preview, tile.baseUrl, artLanguageNow(), ruleCardsOf(tile));
	const cover = coverOf(tile, preview);
	const hovers = /* @__PURE__ */ new Map();
	const cards = /* @__PURE__ */ new Map();
	const byKey = /* @__PURE__ */ new Map();
	const context = {
		packId: tile.id,
		preview,
		base: tile.baseUrl,
		records,
		rule
	};
	/** The art for one gallery card of the page's pack. A house rule's rebuilt face is drawn in the rule's own picture. */
	const artOfTile = (record, card) => {
		if (context.rule && card?.rebuilt) {
			if (loadedPacks().some((pack) => pack.id === context.packId)) return houseRuleFaceFor(context.packId, card.cardId, artLanguageNow());
			const url = context.preview && context.base !== void 0 ? previewPictureUrl(context.preview, context.base, card.cardId, artLanguageNow()) : void 0;
			return url ? previewPictureFor(url) : null;
		}
		return pictures.artOf(record, defaultFaceFor(record), context.packId, context.preview, context.base);
	};
	const picturesModel = (() => {
		const thumb = pictures.thumbOf(tile);
		if (faces.length === 0 && !cover) return {
			cover: null,
			faces: [],
			square: {
				...thumb,
				missing: tile.name.charAt(0).toUpperCase()
			}
		};
		return {
			cover: cover ? {
				...pictures.src(pictures.coverSource(tile.id, cover)),
				missing: ""
			} : null,
			faces: faces.map((face) => {
				const art = packCards ? (face.path ? packFileArt(tile.id, face.path) : null) ?? (rule ? null : artFor(face.card, face.face)) : face.pictureUrl ? previewPictureFor(face.pictureUrl) : null;
				const ref = {
					cardId: face.card.id,
					face: face.face
				};
				hovers.set(hoverKeyOf(ref.cardId, face.face), {
					card: face.card,
					...art ? { art } : {}
				});
				return {
					...pictures.src(art),
					missing: face.card.name,
					hover: ref
				};
			}),
			square: null
		};
	})();
	const tiles = (card) => {
		const record = records.get(card.cardId);
		const key = galleryFocusKey(card);
		const art = record ? artOfTile(record, card) : null;
		byKey.set(key, card);
		let hover = null;
		if (record) {
			const own = !(currentCardsById().has(card.cardId) && !card.rebuilt);
			hover = {
				cardId: own ? record.id : card.cardId,
				...card.face ? { face: card.face } : {}
			};
			hovers.set(hoverKeyOf(hover.cardId, card.face), {
				...own ? { card: record } : {},
				...own && art ? { art } : {}
			});
			cards.set(hoverKeyOf(hover.cardId, card.face), card);
		}
		return {
			key,
			name: card.name,
			typeLine: card.typeLine,
			quantity: card.quantity,
			...pictures.src(art),
			missing: record ? record.name : card.name,
			hover
		};
	};
	const loadStatus = loadStatusOf(installed !== void 0, activePackStatuses().find((one) => one.id === tile.id), tile.kind);
	const failed = tile.state === "update" && ctl.failedIds().has(tile.id);
	return {
		model: {
			id: tile.id,
			pictures: picturesModel,
			title: packTitleOf(tile, page, failed),
			textId: `text:${tile.id}`,
			body: packBodyOf(loadStatus, page.body),
			status: packStatusOf({
				running,
				removeError: ctl.error,
				requirement: page.requirement
			}),
			actions: actionsOf({
				tile,
				busy,
				confirmingRemove: ctl.confirmingRemove
			}),
			gallery: cardCount > 0 ? {
				heading: galleryHeadingOf(packCards !== void 0, cardCount),
				listId: `gallery:${tile.id}`,
				sections: sections.map((section) => ({
					title: section.title,
					cards: section.cards.map(tiles)
				}))
			} : null
		},
		hovers,
		cards,
		byKey,
		records,
		artOf: artOfTile
	};
}
// ../../node_modules/.pnpm/fflate@0.8.3/node_modules/fflate/esm/browser.js
var u8 = Uint8Array;
var u16 = Uint16Array;
var i32 = Int32Array;
var fleb = new u8([
	0,
	0,
	0,
	0,
	0,
	0,
	0,
	0,
	1,
	1,
	1,
	1,
	2,
	2,
	2,
	2,
	3,
	3,
	3,
	3,
	4,
	4,
	4,
	4,
	5,
	5,
	5,
	5,
	0,
	0,
	0,
	0
]);
var fdeb = new u8([
	0,
	0,
	0,
	0,
	1,
	1,
	2,
	2,
	3,
	3,
	4,
	4,
	5,
	5,
	6,
	6,
	7,
	7,
	8,
	8,
	9,
	9,
	10,
	10,
	11,
	11,
	12,
	12,
	13,
	13,
	0,
	0
]);
var clim = new u8([
	16,
	17,
	18,
	0,
	8,
	7,
	9,
	6,
	10,
	5,
	11,
	4,
	12,
	3,
	13,
	2,
	14,
	1,
	15
]);
var freb = function(eb, start) {
	var b = new u16(31);
	for (var i = 0; i < 31; ++i) b[i] = start += 1 << eb[i - 1];
	var r = new i32(b[30]);
	for (var i = 1; i < 30; ++i) for (var j = b[i]; j < b[i + 1]; ++j) r[j] = j - b[i] << 5 | i;
	return {
		b,
		r
	};
};
var _a = freb(fleb, 2);
var fl = _a.b;
var revfl = _a.r;
fl[28] = 258, revfl[258] = 28;
var _b = freb(fdeb, 0);
var fd = _b.b;
_b.r;
var rev = new u16(32768);
for (var i = 0; i < 32768; ++i) {
	var x = (i & 43690) >> 1 | (i & 21845) << 1;
	x = (x & 52428) >> 2 | (x & 13107) << 2;
	x = (x & 61680) >> 4 | (x & 3855) << 4;
	rev[i] = ((x & 65280) >> 8 | (x & 255) << 8) >> 1;
}
var hMap = (function(cd, mb, r) {
	var s = cd.length;
	var i = 0;
	var l = new u16(mb);
	for (; i < s; ++i) if (cd[i]) ++l[cd[i] - 1];
	var le = new u16(mb);
	for (i = 1; i < mb; ++i) le[i] = le[i - 1] + l[i - 1] << 1;
	var co;
	if (r) {
		co = new u16(1 << mb);
		var rvb = 15 - mb;
		for (i = 0; i < s; ++i) if (cd[i]) {
			var sv = i << 4 | cd[i];
			var r_1 = mb - cd[i];
			var v = le[cd[i] - 1]++ << r_1;
			for (var m = v | (1 << r_1) - 1; v <= m; ++v) co[rev[v] >> rvb] = sv;
		}
	} else {
		co = new u16(s);
		for (i = 0; i < s; ++i) if (cd[i]) co[i] = rev[le[cd[i] - 1]++] >> 15 - cd[i];
	}
	return co;
});
var flt = new u8(288);
for (var i = 0; i < 144; ++i) flt[i] = 8;
for (var i = 144; i < 256; ++i) flt[i] = 9;
for (var i = 256; i < 280; ++i) flt[i] = 7;
for (var i = 280; i < 288; ++i) flt[i] = 8;
var fdt = new u8(32);
for (var i = 0; i < 32; ++i) fdt[i] = 5;
var flrm = /*#__PURE__*/ hMap(flt, 9, 1);
var fdrm = /*#__PURE__*/ hMap(fdt, 5, 1);
var max = function(a) {
	var m = a[0];
	for (var i = 1; i < a.length; ++i) if (a[i] > m) m = a[i];
	return m;
};
var bits = function(d, p, m) {
	var o = p / 8 | 0;
	return (d[o] | d[o + 1] << 8) >> (p & 7) & m;
};
var bits16 = function(d, p) {
	var o = p / 8 | 0;
	return (d[o] | d[o + 1] << 8 | d[o + 2] << 16) >> (p & 7);
};
var shft = function(p) {
	return (p + 7) / 8 | 0;
};
var slc = function(v, s, e) {
	if (s == null || s < 0) s = 0;
	if (e == null || e > v.length) e = v.length;
	return new u8(v.subarray(s, e));
};
var ec = [
	"unexpected EOF",
	"invalid block type",
	"invalid length/literal",
	"invalid distance",
	"stream finished",
	"no stream handler",
	,
	"no callback",
	"invalid UTF-8 data",
	"extra field too long",
	"date not in range 1980-2099",
	"filename too long",
	"stream finishing",
	"invalid zip data"
];
var err = function(ind, msg, nt) {
	var e = new Error(msg || ec[ind]);
	e.code = ind;
	if (Error.captureStackTrace) Error.captureStackTrace(e, err);
	if (!nt) throw e;
	return e;
};
var inflt = function(dat, st, buf, dict) {
	var sl = dat.length, dl = dict ? dict.length : 0;
	if (!sl || st.f && !st.l) return buf || new u8(0);
	var noBuf = !buf;
	var resize = noBuf || st.i != 2;
	var noSt = st.i;
	if (noBuf) buf = new u8(sl * 3);
	var cbuf = function(l) {
		var bl = buf.length;
		if (l > bl) {
			var nbuf = new u8(Math.max(bl * 2, l));
			nbuf.set(buf);
			buf = nbuf;
		}
	};
	var final = st.f || 0, pos = st.p || 0, bt = st.b || 0, lm = st.l, dm = st.d, lbt = st.m, dbt = st.n;
	var tbts = sl * 8;
	do {
		if (!lm) {
			final = bits(dat, pos, 1);
			var type = bits(dat, pos + 1, 3);
			pos += 3;
			if (!type) {
				var s = shft(pos) + 4, l = dat[s - 4] | dat[s - 3] << 8, t = s + l;
				if (t > sl) {
					if (noSt) err(0);
					break;
				}
				if (resize) cbuf(bt + l);
				buf.set(dat.subarray(s, t), bt);
				st.b = bt += l, st.p = pos = t * 8, st.f = final;
				continue;
			} else if (type == 1) lm = flrm, dm = fdrm, lbt = 9, dbt = 5;
			else if (type == 2) {
				var hLit = bits(dat, pos, 31) + 257, hcLen = bits(dat, pos + 10, 15) + 4;
				var tl = hLit + bits(dat, pos + 5, 31) + 1;
				pos += 14;
				var ldt = new u8(tl);
				var clt = new u8(19);
				for (var i = 0; i < hcLen; ++i) clt[clim[i]] = bits(dat, pos + i * 3, 7);
				pos += hcLen * 3;
				var clb = max(clt), clbmsk = (1 << clb) - 1;
				var clm = hMap(clt, clb, 1);
				for (var i = 0; i < tl;) {
					var r = clm[bits(dat, pos, clbmsk)];
					pos += r & 15;
					var s = r >> 4;
					if (s < 16) ldt[i++] = s;
					else {
						var c = 0, n = 0;
						if (s == 16) n = 3 + bits(dat, pos, 3), pos += 2, c = ldt[i - 1];
						else if (s == 17) n = 3 + bits(dat, pos, 7), pos += 3;
						else if (s == 18) n = 11 + bits(dat, pos, 127), pos += 7;
						while (n--) ldt[i++] = c;
					}
				}
				var lt = ldt.subarray(0, hLit), dt = ldt.subarray(hLit);
				lbt = max(lt);
				dbt = max(dt);
				lm = hMap(lt, lbt, 1);
				dm = hMap(dt, dbt, 1);
			} else err(1);
			if (pos > tbts) {
				if (noSt) err(0);
				break;
			}
		}
		if (resize) cbuf(bt + 131072);
		var lms = (1 << lbt) - 1, dms = (1 << dbt) - 1;
		var lpos = pos;
		for (;; lpos = pos) {
			var c = lm[bits16(dat, pos) & lms], sym = c >> 4;
			pos += c & 15;
			if (pos > tbts) {
				if (noSt) err(0);
				break;
			}
			if (!c) err(2);
			if (sym < 256) buf[bt++] = sym;
			else if (sym == 256) {
				lpos = pos, lm = null;
				break;
			} else {
				var add = sym - 254;
				if (sym > 264) {
					var i = sym - 257, b = fleb[i];
					add = bits(dat, pos, (1 << b) - 1) + fl[i];
					pos += b;
				}
				var d = dm[bits16(dat, pos) & dms], dsym = d >> 4;
				if (!d) err(3);
				pos += d & 15;
				var dt = fd[dsym];
				if (dsym > 3) {
					var b = fdeb[dsym];
					dt += bits16(dat, pos) & (1 << b) - 1, pos += b;
				}
				if (pos > tbts) {
					if (noSt) err(0);
					break;
				}
				if (resize) cbuf(bt + 131072);
				var end = bt + add;
				if (bt < dt) {
					var shift = dl - dt, dend = Math.min(dt, end);
					if (shift + bt < 0) err(3);
					for (; bt < dend; ++bt) buf[bt] = dict[shift + bt];
				}
				for (; bt < end; ++bt) buf[bt] = buf[bt - dt];
			}
		}
		st.l = lm, st.p = lpos, st.b = bt, st.f = final;
		if (lm) final = 1, st.m = lbt, st.d = dm, st.n = dbt;
	} while (!final);
	return bt != buf.length && noBuf ? slc(buf, 0, bt) : buf.subarray(0, bt);
};
var et = /*#__PURE__*/ new u8(0);
var b2 = function(d, b) {
	return d[b] | d[b + 1] << 8;
};
var b4 = function(d, b) {
	return (d[b] | d[b + 1] << 8 | d[b + 2] << 16 | d[b + 3] << 24) >>> 0;
};
var b8 = function(d, b) {
	return b4(d, b) + b4(d, b + 4) * 4294967296;
};
function inflateSync(data, opts) {
	return inflt(data, { i: 2 }, opts && opts.out, opts && opts.dictionary);
}
var td = typeof TextDecoder != "undefined" && /*#__PURE__*/ new TextDecoder();
try {
	td.decode(et, { stream: true });
} catch (e) {}
var dutf8 = function(d) {
	for (var r = "", i = 0;;) {
		var c = d[i++];
		var eb = (c > 127) + (c > 223) + (c > 239);
		if (i + eb > d.length) return {
			s: r,
			r: slc(d, i - 1)
		};
		if (!eb) r += String.fromCharCode(c);
		else if (eb == 3) c = ((c & 15) << 18 | (d[i++] & 63) << 12 | (d[i++] & 63) << 6 | d[i++] & 63) - 65536, r += String.fromCharCode(55296 | c >> 10, 56320 | c & 1023);
		else if (eb & 1) r += String.fromCharCode((c & 31) << 6 | d[i++] & 63);
		else r += String.fromCharCode((c & 15) << 12 | (d[i++] & 63) << 6 | d[i++] & 63);
	}
};
/**
* Converts a Uint8Array to a string
* @param dat The data to decode to string
* @param latin1 Whether or not to interpret the data as Latin-1. This should
*               not need to be true unless encoding to binary string.
* @returns The original UTF-8/Latin-1 string
*/
function strFromU8(dat, latin1) {
	if (latin1) {
		var r = "";
		for (var i = 0; i < dat.length; i += 16384) r += String.fromCharCode.apply(null, dat.subarray(i, i + 16384));
		return r;
	} else if (td) return td.decode(dat);
	else {
		var _a = dutf8(dat), s = _a.s, r = _a.r;
		if (r.length) err(8);
		return s;
	}
}
var slzh = function(d, b) {
	return b + 30 + b2(d, b + 26) + b2(d, b + 28);
};
var zh = function(d, b, z) {
	var fnl = b2(d, b + 28), efl = b2(d, b + 30), fn = strFromU8(d.subarray(b + 46, b + 46 + fnl), !(b2(d, b + 8) & 2048)), es = b + 46 + fnl;
	var _a = z64hs(d, es, efl, z, b4(d, b + 20), b4(d, b + 24), b4(d, b + 42)), sc = _a[0], su = _a[1], off = _a[2];
	return [
		b2(d, b + 10),
		sc,
		su,
		fn,
		es + efl + b2(d, b + 32),
		off
	];
};
var z64hs = function(d, b, l, z, sc, su, off) {
	var nsc = sc == 4294967295, nsu = su == 4294967295, noff = off == 4294967295, e = b + l;
	var nf = nsc + nsu + noff;
	if (z && nf) {
		for (; b + 4 < e; b += 4 + b2(d, b + 2)) if (b2(d, b) == 1) return [
			nsc ? b8(d, b + 4 + 8 * nsu) : sc,
			nsu ? b8(d, b + 4) : su,
			noff ? b8(d, b + 4 + 8 * (nsu + nsc)) : off,
			1
		];
		if (z < 2) err(13);
	}
	return [
		sc,
		su,
		off,
		0
	];
};
/**
* Synchronously decompresses a ZIP archive. Prefer using `unzip` for better
* performance with more than one file.
* @param data The raw compressed ZIP file
* @param opts The ZIP extraction options
* @returns The decompressed files
*/
function unzipSync(data, opts) {
	var files = {};
	var e = data.length - 22;
	for (; b4(data, e) != 101010256; --e) if (!e || data.length - e > 65558) err(13);
	var c = b2(data, e + 8);
	if (!c) return {};
	var o = b4(data, e + 16);
	var z = b4(data, e - 20) == 117853008;
	if (z) {
		var ze = b4(data, e - 12);
		z = b4(data, ze) == 101075792;
		if (z) {
			c = b4(data, ze + 32);
			o = b4(data, ze + 48);
		}
	}
	var fltr = opts && opts.filter;
	for (var i = 0; i < c; ++i) {
		var _a = zh(data, o, z), c_2 = _a[0], sc = _a[1], su = _a[2], fn = _a[3], no = _a[4], off = _a[5], b = slzh(data, off);
		o = no;
		if (!fltr || fltr({
			name: fn,
			size: sc,
			originalSize: su,
			compression: c_2
		})) {
			if (!c_2) files[fn] = slc(data, b, b + sc);
			else if (c_2 == 8) files[fn] = inflateSync(data.subarray(b, b + sc), { out: new u8(su) });
			else err(14, "unknown compression type " + c_2);
		}
	}
	return files;
}
// src/packs/unpack-pack.ts
/**
* Checking and unpacking a pack's zip (docs/custom-content-packs.md §7.2): the zip's size and sha256 against the
* catalog, safe paths only, only files the manifest lists, each file's bytes and sha256, and `pack.json` against the
* catalog's id and version. Plain functions with no worker or DOM dependency; `pack-install.worker.ts` wraps
* them so the hashing and inflating run off the main thread, and the tests call them directly.
*/
var PACK_JSON = "pack.json";
var PackInstallError = class extends Error {
	code;
	constructor(code, message) {
		super(message);
		this.code = code;
		this.name = "PackInstallError";
	}
};
async function sha256Hex(bytes) {
	const digest = await crypto.subtle.digest("SHA-256", bytes);
	return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
var isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var isStrings = (v) => Array.isArray(v) && v.every((x) => typeof x === "string");
function bad(message) {
	throw new PackInstallError("manifest", message);
}
/** Parses pack.json and checks it has the shape of a `PackManifest` (types.ts is only a compile-time promise). */
function parseManifest(bytes) {
	let data;
	try {
		data = JSON.parse(new TextDecoder().decode(bytes));
	} catch {
		return bad("pack.json is not valid JSON");
	}
	if (!isObject(data)) return bad("pack.json is not an object");
	if (data.schema !== 1) return bad("pack.json has an unsupported schema");
	if (typeof data.id !== "string" || !isPackId(data.id)) return bad("pack.json has an invalid id");
	if (typeof data.version !== "string") return bad("pack.json has no version");
	if (typeof data.kind !== "string" || !PACK_KINDS.includes(data.kind)) return bad("pack.json has an unknown kind");
	for (const key of [
		"name",
		"description",
		"license"
	]) if (typeof data[key] !== "string") return bad(`pack.json has no ${key}`);
	if (!isStrings(data.authors)) return bad("pack.json has invalid authors");
	const requires = data.requires;
	if (!isObject(requires) || typeof requires.app !== "string" || !isStrings(requires.dslFeatures) || !isStrings(requires.packs)) return bad("pack.json has an invalid requires block");
	const contents = data.contents;
	if (!isObject(contents) || typeof contents.cards !== "string") return bad("pack.json has no contents.cards");
	for (const key of [
		"abilities",
		"scenarios",
		"decks"
	]) if (contents[key] !== void 0 && typeof contents[key] !== "string") return bad(`pack.json has invalid contents.${key}`);
	if (!Array.isArray(data.files)) return bad("pack.json has no file list");
	let sum = 0;
	const paths = /* @__PURE__ */ new Set();
	for (const f of data.files) {
		if (!isObject(f) || typeof f.path !== "string" || typeof f.bytes !== "number" || !Number.isInteger(f.bytes) || f.bytes < 0 || typeof f.sha256 !== "string" || !/^[0-9a-f]{64}$/i.test(f.sha256)) return bad("pack.json has an invalid file entry");
		if (f.path === "pack.json" || paths.has(f.path)) return bad(`pack.json lists ${f.path} twice or lists itself`);
		paths.add(f.path);
		sum += f.bytes;
	}
	if (data.totalBytes !== sum) return bad("pack.json's totalBytes does not match its file list");
	if (!paths.has(contents.cards)) return bad("pack.json's contents.cards is not a listed file");
	return data;
}
async function unpackPack(zip, expect, onProgress = () => {}) {
	onProgress({ step: "verify-zip" });
	if (zip.byteLength !== expect.zipBytes) throw new PackInstallError("zip-size", `The download is ${zip.byteLength} bytes, expected ${expect.zipBytes}`);
	if (await sha256Hex(zip) !== expect.zipSha256.toLowerCase()) throw new PackInstallError("zip-hash", "The download does not match its checksum");
	onProgress({ step: "unzip" });
	const names = [];
	let manifestBytes;
	try {
		manifestBytes = unzipSync(zip, { filter: (file) => {
			names.push(file.name);
			if (file.name !== "pack.json") return false;
			if (file.originalSize > 1048576) throw new PackInstallError("too-large", "pack.json is larger than a manifest can be");
			return true;
		} })[PACK_JSON];
	} catch (error) {
		if (error instanceof PackInstallError) throw error;
		throw new PackInstallError("unzip", "The download is not a readable zip");
	}
	const entries = names.filter((name) => !name.endsWith("/"));
	const entrySet = new Set(entries);
	for (const name of entries) if (!isSafePackPath(name)) throw new PackInstallError("unsafe-path", `Unsafe path in the pack: ${name}`);
	if (!manifestBytes) throw new PackInstallError("manifest", "The pack has no pack.json");
	const manifest = parseManifest(manifestBytes);
	if (manifest.id !== expect.id || manifest.version !== expect.version) throw new PackInstallError("mismatch", `pack.json is ${manifest.id}@${manifest.version}, the catalog listed ${expect.id}@${expect.version}`);
	if (expect.kind !== void 0 && manifest.kind !== expect.kind || expect.requiresApp !== void 0 && manifest.requires.app !== expect.requiresApp) throw new PackInstallError("mismatch", "pack.json's kind or app requirement differs from the catalog's");
	if (manifest.totalBytes > 536870912) throw new PackInstallError("too-large", "The pack inflates to more than the allowed size");
	const listed = new Map(manifest.files.map((f) => [f.path, f]));
	for (const file of manifest.files) if (!isSafePackPath(file.path)) throw new PackInstallError("unsafe-path", `Unsafe path in the manifest: ${file.path}`);
	for (const name of entries) if (name !== "pack.json" && !listed.has(name)) throw new PackInstallError("unlisted-file", `The zip holds ${name}, which pack.json does not list`);
	for (const path of listed.keys()) if (!entrySet.has(path)) throw new PackInstallError("missing-file", `pack.json lists ${path}, the zip lacks it`);
	let inflated;
	try {
		inflated = unzipSync(zip, { filter: (file) => {
			const entry = listed.get(file.name);
			if (!entry) return false;
			if (file.originalSize !== entry.bytes) throw new PackInstallError("file-size", `${file.name} is ${file.originalSize} bytes, expected ${entry.bytes}`);
			return true;
		} });
	} catch (error) {
		if (error instanceof PackInstallError) throw error;
		throw new PackInstallError("unzip", "The download is not a readable zip");
	}
	const files = /* @__PURE__ */ new Map();
	let done = 0;
	for (const entry of manifest.files) {
		const bytes = inflated[entry.path];
		if (!bytes) throw new PackInstallError("missing-file", `pack.json lists ${entry.path}, the zip lacks it`);
		if (bytes.byteLength !== entry.bytes) throw new PackInstallError("file-size", `${entry.path} is ${bytes.byteLength} bytes, expected ${entry.bytes}`);
		if (await sha256Hex(bytes) !== entry.sha256.toLowerCase()) throw new PackInstallError("file-hash", `${entry.path} does not match its checksum`);
		files.set(entry.path, bytes);
		onProgress({
			step: "verify-files",
			done: ++done,
			total: manifest.files.length
		});
	}
	return {
		manifest,
		files
	};
}
// src/packs/unpack-client.ts
var spawnUnpackWorker = () => {
	if (typeof Worker === "undefined") return null;
	try {
		return new Worker(new URL(
			/* @vite-ignore */
			"/assets/pack-install.worker-HOWJgya1.js",
			"" + import.meta.url
		), {
			type: "module",
			name: "mc-pack-install"
		});
	} catch {
		return null;
	}
};
/** How long the worker may go without a message before the install gives up on it and unpacks here. */
var UNPACK_IDLE_MS = 6e4;
/**
* Verifies and unpacks `zip` in a worker; here when there is no worker, it fails to start, errors, sends a message that
* cannot be read, or goes silent for `idleMs`.
*/
function unpackInWorker(zip, expect, onProgress = () => {}, factory = spawnUnpackWorker, idleMs = UNPACK_IDLE_MS) {
	const worker = factory();
	if (!worker) return unpackPack(zip, expect, onProgress);
	return new Promise((resolve, reject) => {
		let timer;
		let settled = false;
		const end = () => {
			settled = true;
			clearTimeout(timer);
			worker.onmessage = null;
			worker.onerror = null;
			worker.onmessageerror = null;
			worker.terminate();
		};
		const here = () => {
			if (settled) return;
			end();
			unpackPack(zip, expect, onProgress).then(resolve, reject);
		};
		const arm = () => {
			clearTimeout(timer);
			timer = setTimeout(here, idleMs);
		};
		worker.onmessage = (event) => {
			if (settled) return;
			const reply = event.data;
			if (reply.kind === "progress") {
				arm();
				return onProgress(reply.progress);
			}
			end();
			if (reply.kind === "done") resolve({
				manifest: reply.manifest,
				files: reply.files
			});
			else reject(new PackInstallError(reply.code, reply.message));
		};
		worker.onerror = here;
		worker.onmessageerror = here;
		arm();
		try {
			worker.postMessage({
				zip,
				expect
			});
		} catch {
			here();
		}
	});
}
// src/packs/install-pack.ts
/** Reads a response body, reporting bytes as they arrive. */
async function readBody(response, total, onBytes) {
	const reader = response.body?.getReader();
	if (!reader) {
		const bytes = new Uint8Array(await response.arrayBuffer());
		onBytes(bytes.byteLength);
		return bytes;
	}
	const chunks = [];
	let received = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		chunks.push(value);
		received += value.byteLength;
		onBytes(received);
		if (received > total) {
			reader.cancel();
			throw new PackInstallError("zip-size", "The download is larger than the catalog said");
		}
	}
	const out = new Uint8Array(received);
	let at = 0;
	for (const chunk of chunks) {
		out.set(chunk, at);
		at += chunk.byteLength;
	}
	return out;
}
/** Tries each address in turn; one whose bytes are the wrong size or hash counts as failed, like a network error. */
async function download(urls, info, doFetch, onBytes) {
	let lastError;
	for (const url of urls) try {
		const response = await doFetch(url, { maxBytes: info.zipBytes });
		if (!response.ok) throw new Error(`Download failed (${response.status})`);
		const bytes = await readBody(response, info.zipBytes, onBytes);
		if (bytes.byteLength !== info.zipBytes) throw new PackInstallError("zip-size", `The download is ${bytes.byteLength} bytes, expected ${info.zipBytes}`);
		if (await sha256Hex(bytes) !== info.zipSha256.toLowerCase()) throw new PackInstallError("zip-hash", "The download does not match its checksum");
		return bytes;
	} catch (error) {
		lastError = error;
	}
	if (lastError instanceof PackInstallError && lastError.code !== "download") throw lastError;
	throw new PackInstallError("download", `Could not download the pack (${lastError instanceof Error ? lastError.message : "network error"})`);
}
function progressOf(progress) {
	switch (progress.step) {
		case "verify-zip": return { phase: "verify-zip" };
		case "unzip": return { phase: "unzip" };
		case "verify-files": return {
			phase: "verify-files",
			done: progress.done,
			total: progress.total
		};
	}
}
/** Installs `version` (default: the entry's latest) of a catalog pack. */
async function installPack(entry, deps, version = entry.latest) {
	if (entry.withdrawn) throw new PackInstallError("withdrawn", `${entry.id} has been withdrawn from the store`);
	const info = entry.versions[version];
	if (!info) throw new PackInstallError("mismatch", `${entry.id} has no version ${version} in the catalog`);
	const report = deps.onProgress ?? (() => {});
	const doFetch = deps.fetch ?? packFetchFor();
	const expect = {
		id: entry.id,
		version,
		zipBytes: info.zipBytes,
		zipSha256: info.zipSha256,
		kind: entry.kind,
		requiresApp: info.requires.app
	};
	const unpacked = await unpackInWorker(await download(info.zipFallback ? [info.zip, info.zipFallback] : [info.zip], info, doFetch, (received) => report({
		phase: "download",
		received,
		total: info.zipBytes
	})), expect, (progress) => report(progressOf(progress)), deps.workerFactory);
	report({ phase: "store" });
	let installed;
	try {
		installed = await deps.store.install(unpacked.manifest, unpacked.files, { zipSha256: info.zipSha256.toLowerCase() });
	} catch (error) {
		throw new PackInstallError("store", `Could not save the pack (${error instanceof Error ? error.message : error})`);
	}
	report({ phase: "done" });
	return installed;
}
// src/view/latest-read.ts
/**
* Which of several overlapping reads of one store to keep (issue #957): each read takes a ticket when it is issued, and
* a read's answer is kept only if no read issued after it has been kept already. A store that serves reads in the
* order they were issued (IndexedDB does) never answers a later read with older data, so the newest data always wins
* however the answers' arrival interleaves with other work (the Mod Store's load waiting on the catalog while an
* Update all refreshes the installed list).
*/
var LatestRead = class {
	#issued = 0;
	#kept = 0;
	/** Call as the read is issued. */
	issue() {
		return ++this.#issued;
	}
	/**
	* The store changed: every read issued before `ticket` saw the old data and is never kept, even if read `ticket`
	* itself fails (the last kept answer then stands, stale, until a later read is kept).
	*/
	fence(ticket) {
		if (ticket > this.#kept) this.#kept = ticket;
	}
	/** Whether the answer to read `ticket` may be used; marks it kept when so. */
	keep(ticket) {
		if (ticket < this.#kept) return false;
		this.#kept = ticket;
		return true;
	}
};
// src/view/mod-store-update-all.ts
/** The packs Update all would update, by name (the order the grid lists them). */
function updateAllQueueOf(tiles) {
	return tiles.filter((tile) => tile.state === "update").map((tile) => ({
		id: tile.id,
		name: tile.name
	})).sort((a, b) => a.name.localeCompare(b.name));
}
function startRun(queue) {
	return {
		queue,
		done: 0,
		updated: 0,
		failed: [],
		stopping: false
	};
}
/** The run once its current pack has finished; `error` is why it failed, kept for its page. */
function stepRun(run, ok, error = null) {
	const current = run.queue[run.done];
	return {
		...run,
		done: run.done + 1,
		updated: run.updated + (ok ? 1 : 0),
		failed: ok || !current ? run.failed : [...run.failed, {
			...current,
			error
		}]
	};
}
/** The pack to update next, or null when the run is over (all done, or Stop was pressed). */
function nextOf(run) {
	if (run.stopping) return null;
	return run.queue[run.done] ?? null;
}
function resultOf(run) {
	return {
		updated: run.updated,
		failed: run.failed,
		stopped: run.done < run.queue.length
	};
}
/**
* The packs the last run failed to update that still have an update now: the ones whose tiles are marked. One updated
* since (a retry from its page) or removed is no longer a failure.
*/
function failedIdsOf(result, pending) {
	if (!result) return /* @__PURE__ */ new Set();
	const still = new Set(pending.map((item) => item.id));
	return new Set(result.failed.map((item) => item.id).filter((id) => still.has(id)));
}
/** Why the last run could not update `id`, while it is still a failure (`failedIdsOf`); else null. */
function failureOf(result, pending, id) {
	if (!failedIdsOf(result, pending).has(id)) return null;
	return result?.failed.find((item) => item.id === id)?.error ?? null;
}
/** What the bar says and offers, or null when there is nothing to update and no run to report. */
function updateAllBarOf({ pending, run, progress, result, busy, shown, lang }) {
	if (run) {
		const at = Math.min(run.done, run.queue.length - 1);
		const name = run.queue[at]?.name ?? "";
		const step = progress ? progressOf$1(progress) : {
			fraction: 0,
			text: ""
		};
		const total = Math.max(1, run.queue.length);
		return {
			text: t("modStore.updateAll.running", {
				at: at + 1,
				total: run.queue.length,
				name
			}, lang),
			fraction: Math.min(1, (run.done + step.fraction) / total),
			action: run.stopping ? {
				id: "stop",
				label: t("modStore.updateAll.stopping", void 0, lang),
				enabled: false
			} : {
				id: "stop",
				label: t("modStore.updateAll.stop", void 0, lang),
				enabled: true
			},
			show: null
		};
	}
	const lines = [];
	const failedIds = failedIdsOf(result, pending);
	const failed = failedIds.size;
	const hidden = shown !== void 0 && [...failedIds].some((id) => !shown.has(id));
	if (result) {
		if (result.updated > 0) lines.push(tPlural("modStore.updateAll.updated", result.updated, void 0, lang));
		if (failed > 0) lines.push(tPlural("modStore.updateAll.failed", failed, void 0, lang));
		else if (result.stopped && pending.length > 0) lines.push(t("modStore.updateAll.stopped", void 0, lang));
	}
	if (pending.length > 0 && !(result && (failed > 0 || result.stopped))) lines.push(tPlural("modStore.updateAll.ready", pending.length, void 0, lang));
	if (lines.length === 0) return null;
	return {
		text: lines.join(" "),
		fraction: null,
		action: pending.length > 0 ? {
			id: "update-all",
			label: t("modStore.updateAll.button", void 0, lang),
			enabled: !busy
		} : null,
		show: hidden ? {
			id: "show-failed",
			label: t("modStore.updateAll.show", void 0, lang),
			enabled: true
		} : null
	};
}
// src/scenes/mod-store/store-controller.ts
var ModStoreController = class {
	tab = "all";
	/** A phone's search box, sort and chips are showing (`toggleFinders`). */
	findersOpen = false;
	/** The search box, tag chips, creator and sort (`view/mod-store-browse.ts`), kept across tabs and visits. */
	filter = EMPTY_FILTER;
	packId = null;
	index = null;
	offline = false;
	status = "loading";
	installed = /* @__PURE__ */ new Map();
	install = null;
	confirmingRemove = false;
	error = null;
	/** A removal is running: the buttons stay disabled until it ends. */
	removing = false;
	/** Update all (issue #957): the run going now, and how the last one ended. A run carries on across visits. */
	updateRun = null;
	updateResult = null;
	/** Goes up whenever a new filter sends the grid back to its top. */
	scrollFrom = 0;
	store = sharedPackStore();
	#catalogUrl;
	/** Bumped for every install; only the newest run writes state, so a stale one finishing late changes nothing. */
	#installToken = 0;
	/**
	* The installed-pack reads (`view/latest-read.ts`): a load started before or during an Update all's refresh never
	* puts an older list back over a newer one.
	*/
	#installedReads = new LatestRead();
	#hooks;
	constructor(hooks) {
		this.#hooks = hooks;
	}
	/** Each opening of the store. The controller is made once, so an install still running from an earlier visit carries on. */
	begin(start) {
		this.#catalogUrl = start.catalogUrl;
		this.packId = start.packId ?? null;
		if (this.install?.error) this.install = null;
		if (!this.updateRun) this.updateResult = null;
		this.confirmingRemove = false;
		this.removing = false;
		this.error = null;
		this.status = "loading";
	}
	context() {
		return {
			appVersion: CLIENT_VERSION,
			supportedDslFeatures: SUPPORTED_DSL_FEATURES,
			installed: this.installed
		};
	}
	tilesOf(tab) {
		return tilesOf(this.index, this.context(), tab);
	}
	/** The tile of the pack whose page is open, or null. */
	openTile() {
		if (this.packId === null) return null;
		const tile = this.tilesOf("all").find((one) => one.id === this.packId) ?? null;
		if (!tile && this.status !== "loading") this.packId = null;
		return tile;
	}
	async load() {
		this.status = "loading";
		try {
			const [catalog, read] = await Promise.all([loadCatalog(this.#catalogUrl ? {
				url: this.#catalogUrl,
				storage: null
			} : {}), this.#readInstalled()]);
			const installed = read.installed;
			this.index = catalog.index;
			this.offline = catalog.offline;
			const current = this.#keep(read.ticket, installed);
			if (!this.#catalogUrl && installed) notePackUpdates(catalog.index, current ? installed : [...this.installed.values()], catalog.offline);
			this.status = "ready";
		} catch {
			const read = await this.#readInstalled();
			this.#keep(read.ticket, read.installed);
			this.status = "failed";
		}
		this.#hooks.drawSoon();
	}
	/** Try again after a failed load, from a tap or the pad: one load at a time. */
	retry() {
		if (this.status === "loading") return;
		this.status = "loading";
		this.#hooks.draw();
		this.load();
	}
	/**
	* Reads the installed packs with a ticket taken as the read is issued; `null` when it failed. `afterChange` (after an
	* install, update or removal) fences out every earlier read.
	*/
	async #readInstalled(afterChange = false) {
		const ticket = this.#installedReads.issue();
		if (afterChange) this.#installedReads.fence(ticket);
		return {
			ticket,
			installed: await this.store.list().catch(() => null)
		};
	}
	/**
	* Keeps a read's list unless a read issued after it was kept already; true when kept. A failed read (`null`) keeps
	* nothing and moves nothing on: the last list read stands, and an older read that succeeds later may still be kept.
	*/
	#keep(ticket, installed) {
		if (installed === null || !this.#installedReads.keep(ticket)) return false;
		this.installed = new Map(installed.map((pack) => [pack.id, pack]));
		return true;
	}
	async #refreshInstalled(retry = true) {
		refreshActivePacks();
		const { ticket, installed } = await this.#readInstalled(true);
		if (installed === null && retry) {
			this.#hooks.later(1e3, () => void this.#refreshInstalled(false));
			return;
		}
		if (!this.#keep(ticket, installed)) return;
		if (!this.#catalogUrl && installed) notePackUpdates(this.index ?? void 0, installed, this.offline);
		if (!retry) this.#hooks.drawSoon();
	}
	/** Back from a pack's page returns to the list; from the list, the store is left. */
	back() {
		if (this.packId !== null) {
			const opened = this.packId;
			const hadFocus = this.#hooks.hasFocus();
			this.packId = null;
			this.confirmingRemove = false;
			this.error = null;
			this.#hooks.draw();
			if (hadFocus) this.#hooks.focusKey(`tile:${opened}`);
			return;
		}
		this.#hooks.leave();
	}
	select(tab) {
		if (tab === this.tab) return;
		this.tab = tab;
		this.#hooks.draw();
	}
	/** A new filter redraws the list from its top (a list scrolled down a long tab would show nothing). */
	setFilter(filter) {
		this.filter = filter;
		this.scrollFrom += 1;
		this.#hooks.drawSoon();
	}
	/** A chip: the creator's (`creator`, undoes that pick) or a tag's (`tag:<name>`). */
	pressChip(id) {
		if (id === "creator") this.setFilter({
			...this.filter,
			creator: null
		});
		else if (id.startsWith("tag:")) this.setFilter({
			...this.filter,
			tags: toggleTag(this.filter.tags, id.slice(4))
		});
	}
	clearFilter() {
		this.setFilter({
			...EMPTY_FILTER,
			sort: this.filter.sort
		});
	}
	toggleSort() {
		this.setFilter({
			...this.filter,
			sort: this.filter.sort === "name" ? "newest" : "name"
		});
	}
	/** A creator picked on Credits: every tab of theirs, from All. */
	showCreator(credit) {
		this.filter = {
			...this.filter,
			creator: credit.name
		};
		this.tab = "all";
		this.scrollFrom += 1;
		this.#hooks.draw();
		this.#hooks.focusKey("tab:all");
	}
	stepTab(direction) {
		if (this.packId !== null) return;
		const next = MOD_STORE_TABS[MOD_STORE_TABS.findIndex((tab) => tab.id === this.tab) + direction];
		if (next) this.select(next.id);
	}
	/** A phone's magnifier: the finders show, or fold away with whatever they narrowed. Returns whether they are now open. */
	toggleFinders() {
		const open = this.findersOpen || isFiltering(this.filter);
		this.findersOpen = !open;
		if (open) this.filter = {
			...EMPTY_FILTER,
			sort: this.filter.sort
		};
		this.#hooks.draw();
		return !open;
	}
	openPack(id) {
		this.packId = id;
		this.confirmingRemove = false;
		this.error = null;
		this.#hooks.draw();
	}
	act(tile, action) {
		if (!action.enabled) return;
		if (action.id === "remove") {
			this.confirmingRemove = true;
			this.#hooks.draw();
		} else if (action.id === "cancel-remove") {
			this.confirmingRemove = false;
			this.#hooks.draw();
		} else if (action.id === "confirm-remove") this.#remove(tile);
		else if (showNoticeBeforeInstall(modNoticeSeen())) this.#hooks.showNotice(() => void this.#installTile(tile));
		else this.#installTile(tile);
	}
	/** Installs or updates one pack; true once it is in. */
	async #installTile(tile) {
		const entry = this.index?.packs.find((one) => one.id === tile.id);
		if (!entry || this.install && this.install.error === null) return false;
		const token = ++this.#installToken;
		const installedVersion = this.installed.get(tile.id)?.version;
		this.install = {
			id: tile.id,
			progress: null,
			error: null
		};
		this.#hooks.draw();
		try {
			await installPack(entry, {
				store: this.store,
				onProgress: (progress) => {
					if (token !== this.#installToken) return;
					this.install = {
						id: tile.id,
						progress,
						error: null
					};
					this.#hooks.drawSoon();
				}
			});
			if (token !== this.#installToken) return false;
			await this.#refreshInstalled();
			refreshUnlocks().catch(() => false);
			if (token !== this.#installToken) return false;
			this.install = null;
			this.#hooks.drawSoon();
			return true;
		} catch (error) {
			if (token !== this.#installToken) return false;
			this.install = {
				id: tile.id,
				progress: null,
				error: errorTextOf(error, installedVersion)
			};
			this.#hooks.drawSoon();
			return false;
		}
	}
	/** An install or a removal is running (Update all's own included). */
	busy() {
		return this.install !== null && this.install.error === null || this.removing || this.updateRun !== null;
	}
	async #remove(tile) {
		this.confirmingRemove = false;
		this.removing = true;
		this.#hooks.draw();
		try {
			await this.store.remove(tile.id);
			this.error = null;
			await this.#refreshInstalled();
			if (!this.index?.packs.some((entry) => entry.id === tile.id)) this.packId = null;
		} catch (error) {
			this.error = errorTextOf(error);
		}
		this.removing = false;
		this.#hooks.drawSoon();
	}
	/** Every installed pack with an update, one after another. A failed pack keeps its old version; Stop ends the run after the one going. */
	async updateAll() {
		if (this.busy()) return;
		const queue = updateAllQueueOf(this.tilesOf("all"));
		if (queue.length === 0) return;
		if (showNoticeBeforeInstall(modNoticeSeen())) {
			this.#hooks.showNotice(() => void this.updateAll());
			return;
		}
		this.updateResult = null;
		this.updateRun = startRun(queue);
		this.#hooks.drawSoon();
		for (let item = nextOf(this.updateRun); item; item = nextOf(this.updateRun)) {
			const ok = await this.#installTile(item);
			const error = !ok && this.install?.id === item.id ? this.install.error : null;
			this.updateRun = stepRun(this.updateRun, ok, error);
			this.#hooks.drawSoon();
		}
		this.updateResult = resultOf(this.updateRun);
		this.updateRun = null;
		this.#hooks.drawSoon();
	}
	stopUpdateAll() {
		if (!this.updateRun || this.updateRun.stopping) return;
		this.updateRun = {
			...this.updateRun,
			stopping: true
		};
		this.#hooks.drawSoon();
	}
	/**
	* The install state a pack's page shows: its own install or update, else (no install of it since) why the last
	* Update all could not update it, until a retry lands.
	*/
	installStateFor(id) {
		if (this.install?.id === id) return this.install;
		const error = failureOf(this.updateResult, updateAllQueueOf(this.tilesOf("all")), id);
		return error ? {
			id,
			progress: null,
			error
		} : null;
	}
	/**
	* Whether a pack's page holds its buttons: its own install or update is running, or a removal or Update all is (the pack
	* Update all is on shows its own progress).
	*/
	pageBusy(id) {
		const running = this.installStateFor(id);
		return running !== null && running.error === null || this.removing || this.updateRun !== null;
	}
	/** The packs the last Update all could not update that still can be: their tiles say so. */
	failedIds() {
		if (!this.updateResult) return /* @__PURE__ */ new Set();
		return failedIdsOf(this.updateResult, updateAllQueueOf(this.tilesOf("all")));
	}
	updateAllBar() {
		const run = this.updateRun;
		const current = run ? run.queue[run.done]?.id : void 0;
		return updateAllBarOf({
			pending: updateAllQueueOf(this.tilesOf("all")),
			run,
			progress: current !== void 0 && this.install?.id === current ? this.install.progress : null,
			result: this.updateResult,
			busy: this.busy(),
			shown: new Set(filterTiles(this.tilesOf(this.tab), this.filter).map((tile) => tile.id))
		});
	}
	/**
	* "Show them" on the Update all bar: failed packs the tab or the search hid. Installed lists every one of them, so it
	* opens with the search, tags and creator cleared (the sort stays), from its top.
	*/
	showFailed() {
		this.filter = {
			...EMPTY_FILTER,
			sort: this.filter.sort
		};
		this.findersOpen = false;
		this.tab = "installed";
		this.scrollFrom += 1;
		this.#hooks.draw();
	}
};
// src/scenes/mod-store/notice-portraits.ts
/** A face is near the top of a hero picture; the crop is centered on it and kept inside the picture. */
var FACE_HIGH = .15;
function noticePortraitsOf(identityId) {
	const picture = heroPicture(identityId);
	if (!picture) return null;
	return {
		src: picture.tileUrl ?? picture.url,
		focus: {
			x: picture.focus?.x ?? .5,
			y: picture.focus?.y ?? FACE_HIGH,
			centered: true
		}
	};
}
/** Loads and decodes each speaker's picture, so the browser has it by the time the notice draws it. Never rejects. */
function preloadPortraits(identityIds) {
	return Promise.all(identityIds.map(async (id) => {
		const portrait = noticePortraitsOf(id);
		if (!portrait) return;
		const image = new Image();
		image.src = portrait.src;
		await image.decode().catch(() => void 0);
	})).then(() => void 0);
}
// src/scenes/mod-store.ts
/**
* Title > Mod Store (docs/custom-content-packs.md §11.6): browse the catalog of community packs, open one, install,
* update or remove it.
*
* Two views in one page. **Browse** is six tabs (All, Heroes, Scenarios, Extras, Installed, Credits) over a grid of pack
* tiles, with a search box, a sort and tag chips over it (issue #734) and an offline strip when the catalog is the saved
* copy; each tile leads with the pack's featured card (thumbnail, picture, or the pack's initial). Credits lists the
* creators instead, and picking one shows their packs. **Pack** is one pack's page: the cover and featured card(s), the
* title, scrolling text, a gallery of the pack's cards (from the preview before an install, from the installed pack
* after), a status line (progress bar or error) and the buttons its state offers. The first time the store opens, a
* heads-up about mods shows over it (and from About mods).
*
* The whole screen is one page element, `mc-mod-store-page` (`views/mod-store/`), made of section elements
* (`components/mod-store/`). This scene only mounts it, sets its model from the store's state, and handles its events: it
* keeps the focus route (the page's `data-stop` parts, read by `dom/element-stops.ts`) and the card hover popover
* (`dom/card-events.ts`). The state and what it does is `scenes/mod-store/store-controller.ts`; the words are
* `view/mod-store-page-model.ts`'s and `view/mod-store-detail-model.ts`'s; whether a pack can be installed is
* `packs/pack-state.ts`'s. Every press is a tap, so a swipe that ends over a control fires nothing.
*
* Pad and keyboard: Back, About, the tabs (LB / RB step them), the search box, sort and chips, then every tile; on a pack
* page, Back, About, its buttons and then the gallery's cards.
*/
/** The heights the glyphs hung on Back, About and Got it are drawn for. */
var BAR_BUTTON = 44;
var NOTICE_BUTTON = 56;
var ModStoreScene = class extends __webpack_exports__default.Scene {
	#render = new SceneRender(() => this.#alive);
	#ctl = new ModStoreController({
		draw: () => this.#compose(),
		drawSoon: () => this.#composeSoon(),
		showNotice: (onClose) => this.#showNotice(onClose),
		focusKey: (key) => this.#route?.focusKey(key),
		hasFocus: () => this.#route?.focused != null,
		leave: () => this.#leave(),
		later: (ms, run) => void this.time.delayedCall(ms, run)
	});
	#pictures = new StorePictures();
	#page = null;
	/** Where the store's lists were left: this scene's, so a visit finds them again and no other store reuses them. */
	#scrollMemory = new ScrollMemory();
	#route = null;
	#hover = null;
	#cardUi = null;
	#glyphs;
	#unbind = null;
	#detail = null;
	/** The heads-up about mods is open, and what carries on when it closes. */
	#notice = null;
	/** The caret is in the search box (the route and the pad stand aside while it is). */
	#searchFocused = false;
	#alive = false;
	#leaving = false;
	#composeQueued = false;
	#syncQueued = false;
	#returnTo = SCENES.title;
	/** Each opening of the store: the first-visit notice, opened once its portraits are in, belongs to one of them. */
	#visit = 0;
	constructor() {
		super(SCENES.modStore);
	}
	create(data = {}) {
		this.#render.reopen();
		this.#alive = true;
		this.#leaving = false;
		this.#composeQueued = false;
		this.#searchFocused = false;
		this.#notice = null;
		this.#detail = null;
		this.#returnTo = data.returnTo ?? SCENES.title;
		this.#ctl.begin({
			catalogUrl: data.catalogUrl,
			packId: data.packId
		});
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		this.scale.on("resize", this.#compose, this);
		this.#glyphs = new ControlGlyphs(this, () => this.#compose());
		bindTextFieldEscape(this, () => ({
			focused: this.#searchFocused,
			blur: () => this.#page?.element.searchField?.blurInput()
		}), () => this.#overlayUp());
		this.#route = new FocusRoute(this, {
			ring: domFocusRing,
			onCancel: () => this.#notice ? this.#answer("close") : this.#ctl.back(),
			onToggle: () => this.#showNotice(),
			onTab: (direction) => this.#notice ? void 0 : this.#ctl.stepTab(direction),
			onPage: (direction) => this.#scrollList(direction * Math.max(80, this.scale.gameSize.height * .5)),
			onScroll: (_dx, dy) => this.#scrollList(dy),
			blocked: () => this.scene.isActive(SCENES.inspect) || this.#searchFocused
		});
		resetHoverCards(this);
		const offs = [
			onActivePackStatuses(() => this.#composeSoon()),
			onArtChange(() => this.#composeSoon()),
			onPreviewArrived(() => this.#composeSoon()),
			onPreviewArtArrived(() => this.#composeSoon())
		];
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#render.close();
			this.#alive = false;
			for (const off of offs) off();
			this.#pictures.leases.dispose();
			this.#cardUi?.destroy();
			this.#cardUi = null;
			this.#hover = null;
			this.#unbind?.();
			this.#unbind = null;
			this.scale.off("resize", this.#compose, this);
			this.#glyphs.dispose();
			this.#page = null;
		});
		this.#mount();
		this.#compose();
		fadeScreenIn(this);
		holdScreenFor(this, this.#ctl.load());
		if (showNoticeOnOpen(modNoticeSeen())) {
			const visit = ++this.#visit;
			const portraits = settleWithin(preloadPortraits(MOD_NOTICE_LINES.map((line) => line.identityId)), motion.screenHoldMaxMs);
			holdScreenFor(this, portraits);
			portraits.then(() => {
				if (visit === this.#visit && this.sys.isActive() && showNoticeOnOpen(modNoticeSeen())) this.#showNotice();
			});
		}
	}
	/** Mounts the page and wires what it says and what hovers over it. */
	#mount() {
		const { width, height } = this.scale.gameSize;
		const mounted = mountElement(this, "mc-mod-store-page", {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#page = mounted;
		const { element, region } = mounted;
		element.scrollMemory = this.#scrollMemory;
		element.addEventListener("mc-mod-store", (event) => this.#heard(event.detail));
		element.addEventListener(MOD_STORE_RENDERED, () => this.#queueStops());
		element.addEventListener("mc-search", (event) => {
			const { value } = event.detail;
			if (value !== this.#ctl.filter.text) this.#ctl.setFilter({
				...this.#ctl.filter,
				text: value
			});
		});
		element.addEventListener("mc-search-focus", (event) => {
			this.#searchFocused = event.detail.focused;
		});
		element.addEventListener("mc-image-error", (event) => {
			const { key, src } = event.detail;
			if (key) refreshPackArt(key, src ?? void 0);
		});
		this.#unbind = bindStopFocus(element, (key) => this.#route?.focusKey(key));
		this.#cardUi = bindRegionCards(this, region, {
			enrich: (rect) => {
				const info = this.#detail?.hovers.get(hoverKeyOf(rect.cardId, rect.face));
				return info ? {
					...rect,
					...info
				} : rect;
			},
			inspect: (cardId, face) => this.#inspectHeld(cardId, face)
		});
		this.#hover = this.#cardUi.hover;
	}
	/** Inspect or the mods notice is over the store: the list's hand cursor stands down. */
	#overlayUp() {
		return this.scene.isActive(SCENES.inspect) || this.#notice !== null;
	}
	#leave() {
		if (this.#leaving) return;
		this.#leaving = true;
		this.scale.off("resize", this.#compose, this);
		goToScreen(this, this.#returnTo);
	}
	/** Deadpool and Spider-Man's heads-up, over the store; `onClose` carries on with what it held back. */
	#showNotice(onClose) {
		if (this.#notice) return;
		this.#notice = { onClose };
		this.#compose();
		this.#focusNotice();
	}
	async #focusNotice() {
		const focus = () => {
			if (!this.#notice) return;
			this.#syncStops();
			this.#route?.focusKey("close");
		};
		if (this.#page) await this.#render.after(this.#page.element, focus);
		else focus();
	}
	/** Answering it (either button, or Back) remembers it was seen; "Report a problem" then opens the report tool. */
	#answer(answer) {
		const outcome = modNoticeOutcomeOf(answer);
		if (outcome.remember) rememberModNoticeSeen();
		const onClose = this.#notice?.onClose;
		this.#notice = null;
		this.#compose();
		onClose?.();
		if (outcome.openReport) openReportIssue(this);
	}
	#heard(detail) {
		if (this.#leaving) return;
		const ctl = this.#ctl;
		switch (detail.type) {
			case "back": return ctl.back();
			case "about": return this.#showNotice();
			case "tab": {
				const tab = MOD_STORE_TABS.find((one) => one.id === detail.tab);
				if (tab) ctl.select(tab.id);
				return;
			}
			case "toggle-finders":
				if (ctl.toggleFinders() && this.#page) this.#render.after(this.#page.element, () => this.#page?.element.searchField?.focusInput());
				return;
			case "sort": return ctl.toggleSort();
			case "chip": return ctl.pressChip(detail.id);
			case "clear": return ctl.clearFilter();
			case "update-all":
				if (detail.action === "stop") ctl.stopUpdateAll();
				else if (detail.action === "show-failed") ctl.showFailed();
				else ctl.updateAll();
				return;
			case "retry": return ctl.retry();
			case "open-pack": return ctl.openPack(detail.id);
			case "creator": return ctl.showCreator({ name: detail.name });
			case "pack-action": {
				const tile = ctl.openTile();
				const action = tile ? actionsOf({
					tile,
					busy: ctl.pageBusy(tile.id),
					confirmingRemove: ctl.confirmingRemove
				}).find((one) => one.id === detail.action) : void 0;
				if (tile && action) ctl.act(tile, action);
				return;
			}
			case "card": {
				const card = this.#detail?.byKey.get(detail.key);
				if (card) this.#inspectCard(card);
				return;
			}
			case "notice": return this.#answer(detail.answer);
		}
	}
	/**
	* Reads one card in Inspect. A card the game's pool has (installed packs, the base game) opens the full sheet; a card of
	* a pack that is not installed yet has no place in the pool, so it opens as a reference sheet from its preview record:
	* name, type line and rules text over its picture.
	*/
	#inspectCard(card) {
		const detail = this.#detail;
		const record = detail?.records.get(card.cardId);
		if (record && currentCardsById().has(record.id) && !card.rebuilt) this.scene.launch(SCENES.inspect, { card: {
			cardId: record.id,
			face: card.face ?? defaultFaceFor(record)
		} });
		else if (record) {
			const model = faceModelOf(record, card.face ?? defaultFaceFor(record));
			const stats = statLineOf(model.stats);
			this.scene.launch(SCENES.inspect, { reference: {
				title: model.name,
				text: [
					model.typeLine,
					stats,
					model.rulesText
				].filter((part) => part !== "").join("\n\n"),
				art: detail?.artOf(record, card) ?? null
			} });
		} else return;
		this.scene.bringToTop(SCENES.inspect);
	}
	/** A hold or right-click on a card picture: its gallery card, else (a featured face) the card itself. */
	#inspectHeld(cardId, face) {
		if (this.scene.isActive(SCENES.inspect)) return;
		const card = this.#detail?.cards.get(hoverKeyOf(cardId, face));
		if (card) return this.#inspectCard(card);
		if (!currentCardsById().has(cardId)) return;
		this.scene.launch(SCENES.inspect, { card: {
			cardId,
			face: face ?? { kind: "front" }
		} });
		this.scene.bringToTop(SCENES.inspect);
	}
	#scrollList(pixels) {
		const scroller = this.#page?.element.scrollers[0];
		if (scroller) scrollRegionBy(scroller, { top: pixels });
	}
	/** A picture or a progress report arriving redraws once per frame, however many arrive. */
	#composeSoon() {
		if (this.#composeQueued || !this.#alive) return;
		this.#composeQueued = true;
		this.time.delayedCall(0, () => {
			this.#composeQueued = false;
			this.#compose();
		});
	}
	/** Sets the page from the store's state. */
	#compose() {
		if (!this.#alive || !this.#page) return;
		const ctl = this.#ctl;
		const { width, height } = this.scale.gameSize;
		const phone = isPhoneWidth(formFactorFor(width, height));
		const leases = this.#pictures.leases;
		leases.begin();
		this.#glyphs.reset();
		resetHoverCards(this);
		const tile = ctl.openTile();
		this.#detail = tile ? buildDetail(ctl, tile, this.#pictures) : null;
		const model = {
			header: headerModelOf({
				phone,
				inPack: tile !== null,
				installedCount: ctl.installed.size,
				backGlyph: phone ? void 0 : this.#glyphs.glyph("back", ["cancel"], "ink", BAR_BUTTON),
				aboutGlyph: phone ? void 0 : this.#glyphs.glyph("about", ["guide"], "ink", BAR_BUTTON)
			}),
			browse: tile ? null : browseModelOf({
				tab: ctl.tab,
				status: ctl.status,
				offline: ctl.offline,
				phone,
				findersOpen: ctl.findersOpen,
				filter: ctl.filter,
				tabTiles: ctl.tilesOf(ctl.tab),
				updateBar: ctl.updateAllBar(),
				failedIds: ctl.failedIds(),
				scrollFrom: ctl.scrollFrom,
				thumbOf: (one) => this.#pictures.thumbOf(one)
			}),
			detail: this.#detail?.model ?? null,
			notice: this.#notice ? noticeModelOf(noticePortraitsOf, this.#glyphs.glyph("notice-close", ["activate"], "paper", NOTICE_BUTTON)) : null
		};
		this.#glyphs.settled();
		const { region, element } = this.#page;
		region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		element.size = phone ? "phone" : "wide";
		element.model = model;
		renderNow(element);
		leases.end();
		this.#hover?.onDraw();
		this.#queueStops();
	}
	/** Reads the page's stops a frame after it drew, once its parts (a list waits for its width) have too. */
	#queueStops() {
		if (this.#syncQueued) return;
		this.#syncQueued = true;
		requestAnimationFrame(() => {
			this.#syncQueued = false;
			if (this.#alive) this.#syncStops();
		});
	}
	#syncStops() {
		if (!this.#page || !this.#route) return;
		const { element, region } = this.#page;
		const stops = new Map(focusStopsOf(element, (target) => region.rectOf(target)));
		const view = this.#notice ? "notice" : this.#detail ? "pack" : "browse";
		this.#route.set(modStoreFocusOrder([...stops.keys()], view), stops);
	}
};
export { ModStoreScene };
