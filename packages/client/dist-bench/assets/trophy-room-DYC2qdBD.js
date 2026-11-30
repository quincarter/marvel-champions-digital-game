import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i, _ as McPress, a as focusStopsOf, c as scrollRegionBy, f as mountElement, r as bindStopFocus, s as ScrollRegionController, t as domFocusRing } from "./dom-ring-DIjOu6gq.js";
import { t as hintGlyphOf } from "./hint-glyph-H7a-DDLG.js";
import { t as ScrollMemory } from "./scroll-memory-BJh9r3du.js";
import "./mc-filter-chips-Dtn-TkZX.js";
import { i as oneOfAt, n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import { t as FeatureElement } from "./feature-element-Cv7aVlLH.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { i as onLanguageChange } from "./language-change-FOdj55m0.js";
import { d as refreshUnlocks, h as ACHIEVEMENT_FAMILIES, l as lifetimeChampionPoints, m as ACHIEVEMENTS, n as achievementStatusesNow, u as onProgressRead } from "./progression-CQTdvYyC.js";
import { a as trophyRowsOf, i as trophyHeaderOf, n as TROPHY_SORT_IDS, o as trophySortLabel, s as trophySorts, t as DEFAULT_TROPHY_VIEW } from "./trophy-room-model-DGVw2Xdm.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { n as familyTarget, r as pageTarget } from "./focus-list-B8ctrRKt.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { a as campaignFrame } from "./campaign-chrome-CWcGWpa0.js";
// src/components/trophy-room/shared/trophy-room-events.types.ts
/**
* Everything the Trophy Room's elements say to the scene: one `mc-trophy-room` event (bubbles and composed) whose `detail`
* is one of these, so the region guard (`GUARDED_EVENTS`) holds the lot back while the scene is not taking input.
*/
var TROPHY_ROOM_EVENT = "mc-trophy-room";
function trophyRoomEvent(detail) {
	return new CustomEvent(TROPHY_ROOM_EVENT, {
		detail,
		bubbles: true,
		composed: true
	});
}
// src/components/trophy-room/shared/trophy-room-events.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against TrophyRoomEventDetail). */
var TROPHY_ROOM_FEATURE = defineFeature(TROPHY_ROOM_EVENT, {
	back: {},
	stats: {},
	"filters-toggle": {},
	"expand-all": {},
	sort: { sort: oneOfAt()([
		"name",
		"category",
		"completion",
		"points"
	]) },
	direction: { descending: ["boolean"] },
	family: { id: oneOfAt()([
		"heroes",
		"villains",
		"decks",
		"expert",
		"wins",
		"doppelgangers",
		"archenemies",
		"campaigns",
		"feats",
		"together",
		"epic",
		"competitive",
		"hosting",
		"funny",
		"teamups",
		"mods"
	]) },
	achievement: { id: ["string"] },
	close: {}
});
// src/components/trophy-room/shared/TrophyRoomElement.ts
/** The base of the Trophy Room's elements (`mc-trophy-room`); a part marked `data-action` runs `act`. */
var TrophyRoomElement = class extends FeatureElement {
	feature = TROPHY_ROOM_FEATURE;
};
// src/components/trophy-room/mc-trophy-filters/mc-trophy-filters.styles.ts
var McTrophyFiltersStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .bar,
  .chips {
    display: flex;
    gap: 6px;
  }
  .bar mc-hint-button {
    height: 44px;
    --mc-button-size: 12px;
  }
  .toggle {
    flex: 1 1 0;
    min-width: 0;
  }
  .expand {
    flex: 0 0 min(160px, 40%);
  }
  mc-filter-chips {
    --chip-height: 44px;
    --chip-size: 14px;
    --chip-min: 0px;
    --chips-wrap: nowrap;
  }
`;
// src/components/trophy-room/mc-trophy-filters/McTrophyFilters.ts
/**
* # Trophy filters
* The bar under the rank header: the Filters button (the sort in force on it; Y on a pad) beside Expand all / Collapse all
* (R3), and, while the filters are open, the four sorts (Category, Complete %, Points, A-Z) and the two directions as
* chips. The chosen chip is filled and its word says so. Stops: `filters-toggle`, `expand-all`, `sort:<id>`,
* `dir:asc`, `dir:desc`.
*
* The chip rows are the shared `mc-filter-chips` group (keyed by id, one `mc-filter-pick` each); what a pick means is decided here.
*
* Needs `@mc/ui` defined (`mc-hint-button`).
*
* @element mc-trophy-filters
* @prop model - The bar (`TrophyFiltersModel`).
* @fires mc-trophy-room - `{ type: "filters-toggle" | "expand-all" | "sort" | "direction" }`.
*/
var McTrophyFilters = class extends TrophyRoomElement {
	static styles = [McTrophyFiltersStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
		new FeatureRelay(this, TROPHY_ROOM_FEATURE);
	}
	#button(stop, className, label, glyph, send) {
		return b`<mc-hint-button
      class=${className}
      kind="secondary"
      plain
      data-stop=${stop}
      data-key=${stop}
      .label=${label}
      .glyph=${hintGlyphOf(glyph)}
      @mc-press=${(event) => {
			event.stopPropagation();
			this.emit(send);
		}}
    ></mc-hint-button>`;
	}
	#sorted = (event) => {
		event.stopPropagation();
		const sort = this.model?.sorts.find((candidate) => candidate.id === event.detail.id);
		if (sort) this.emit({
			type: "sort",
			sort: sort.id
		});
	};
	#directed = (event) => {
		event.stopPropagation();
		const id = event.detail.id;
		if (id === "asc" || id === "desc") this.emit({
			type: "direction",
			descending: id === "desc"
		});
	};
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="bar">
        ${this.#button("filters-toggle", "toggle", m.toggleLabel, m.toggleGlyph, { type: "filters-toggle" })}
        ${this.#button("expand-all", "expand", m.expandLabel, m.expandGlyph, { type: "expand-all" })}
      </div>
      ${m.open ? b`<mc-filter-chips
                class="chips"
                .chips=${m.sorts}
                .selected=${m.sort}
                stop-prefix="sort:"
                @mc-filter-pick=${this.#sorted}
              ></mc-filter-chips>
              <mc-filter-chips
                class="chips"
                .chips=${[{
			id: "asc",
			label: m.ascendingLabel
		}, {
			id: "desc",
			label: m.descendingLabel
		}]}
                .selected=${m.descending ? "desc" : "asc"}
                stop-prefix="dir:"
                @mc-filter-pick=${this.#directed}
              ></mc-filter-chips>` : A}`;
	}
};
// src/components/trophy-room/mc-trophy-filters/mc-trophy-filters.ts
if (!customElements.get("mc-trophy-filters")) customElements.define("mc-trophy-filters", McTrophyFilters);
// src/components/trophy-room/mc-trophy-list/mc-trophy-list.styles.ts
var McTrophyListStyles = i`
  :host {
    display: block;
    min-width: 0;
    min-height: 0;
  }
  .scroller {
    display: flex;
    flex-direction: column;
    height: 100%;
    padding-right: 14px;
  }
  .scroller > * {
    flex: none;
  }
`;
// src/components/trophy-room/mc-trophy-list/mc-trophy-list.types.ts
/** The stop each kind of row has: an achievement's by its id (it keeps it however the list folds or sorts), a family's heading, a pack's label (none). */
var trophyKeyOf = (row) => row.kind === "section" ? `sec:${row.id}` : row.kind === "group" ? `grp:${row.id}` : `row:${row.id}`;
// src/components/trophy-room/mc-trophy-family/mc-trophy-family.styles.ts
var McTrophyFamilyStyles = i`
  :host {
    display: block;
    box-sizing: border-box;
    min-width: 0;
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    padding: 4px 0 2px;
  }
  /* The chevron says whether the family is open; the count says what is under it. */
  .chev {
    flex: none;
    width: 18px;
    font-size: 18px;
    line-height: 1;
    text-align: center;
  }
  mc-section-heading {
    flex: 1 1 0;
    min-width: 0;
  }
  :host([phone]) .row {
    min-height: 40px;
  }
`;
// src/components/trophy-room/mc-trophy-family/McTrophyFamily.ts
/**
* # Trophy family
* A family's heading in the Trophy Room's list: a chevron, the Bangers name in capitals with the rule running on, and
* how many of its achievements are earned ("3 of 7 · 43%"). It is the control that folds or opens the family (`McPress`:
* a tap, never the lift that ends a swipe, or the route's Enter). The chevron and the count say whether it is open and
* what is under it; `aria-expanded` says so too.
*
* Needs `@mc/ui` defined (`mc-section-heading`). Focus stop: `sec:<family id>` (set by the list through `data-stop`).
*
* @element mc-trophy-family
* @prop model - The family (`TrophyFamilyModel`).
* @fires mc-pressed - `PressDetail`, with the list's `action`.
*/
var McTrophyFamily = class extends McPress {
	static styles = [McTrophyFamilyStyles];
	static properties = {
		...McPress.properties,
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
	}
	updated(changed) {
		super.updated(changed);
		const m = this.model;
		if (!m) return;
		this.setAttribute("aria-expanded", m.expanded ? "true" : "false");
		this.setAttribute("aria-label", `${m.title}, ${m.count}`);
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="row">
      <span class="chev" aria-hidden="true">${m.expanded ? "▾" : "▸"}</span>
      <mc-section-heading .label=${m.title.toUpperCase()} .right=${m.count}></mc-section-heading>
    </div>`;
	}
};
// src/components/trophy-room/mc-trophy-family/mc-trophy-family.ts
if (!customElements.get("mc-trophy-family")) customElements.define("mc-trophy-family", McTrophyFamily);
// src/components/trophy-room/mc-trophy-group/mc-trophy-group.styles.ts
var McTrophyGroupStyles = i`
  :host {
    display: block;
    padding: 6px 0 2px 4px;
  }
  mc-section-heading {
    display: block;
  }
`;
// src/components/trophy-room/mc-trophy-group/McTrophyGroup.ts
/**
* # Trophy group
* A pack's heading inside the Mods family ("From Silly pack", how many it has earned) over a thin rule. A label only:
* it does not fold or open, takes no press and is not a focus stop, so the focus ring walks past it.
*
* Needs `@mc/ui` defined (`mc-section-heading`).
*
* @element mc-trophy-group
* @prop model - The group (`TrophyGroupModel`).
* @prop label - Its words (`trophies.fromPack`), in capitals.
*/
var McTrophyGroup = class extends i$1 {
	static styles = [McTrophyGroupStyles];
	static properties = {
		model: { attribute: false },
		label: { type: String }
	};
	constructor() {
		super();
		this.model = null;
		this.label = "";
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-section-heading .label=${this.label.toUpperCase()} .right=${m.count}></mc-section-heading>`;
	}
};
// src/components/trophy-room/mc-trophy-group/mc-trophy-group.ts
if (!customElements.get("mc-trophy-group")) customElements.define("mc-trophy-group", McTrophyGroup);
// src/components/trophy-room/mc-trophy-tile/mc-trophy-tile.styles.ts
var McTrophyTileStyles = i`
  :host {
    display: block;
    box-sizing: border-box;
    min-width: 0;
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
    content-visibility: auto;
    contain-intrinsic-size: auto 84px;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  /* Locked: parchment, outlined. Earned: a solid ink card with paper words. Soon: parchment, dimmed. */
  .card {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-height: 64px;
    margin: 3px 0;
    padding: 8px 10px 8px 12px;
    background: var(--mc-fill-parchment);
    border: 2px solid var(--mc-line-ink);
    color: var(--mc-text-ink);
  }
  :host([state="earned"]) .card {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  :host([state="untracked"]) .card {
    border-color: color-mix(in srgb, var(--mc-line-ink) 45%, transparent);
  }
  :host([state="untracked"]) .top,
  :host([state="untracked"]) .progress {
    opacity: 0.6;
  }
  .top {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    min-width: 0;
  }
  .text {
    flex: 1 1 0;
    min-width: 0;
  }
  .name {
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: 15px;
    line-height: 1.25;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .detail {
    margin-top: 2px;
    font-size: 12px;
    line-height: 1.35;
    opacity: 0.8;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
  }
  :host([earned]) .detail {
    opacity: 0.85;
  }
  .side {
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 6px;
    max-width: 45%;
  }
  .reward {
    font-weight: 800;
    font-size: 11px;
    opacity: 0.85;
    text-align: right;
  }
  .progress {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: auto;
    padding-right: 48px;
  }
  .progress mc-progress-bar {
    flex: 1 1 0;
    min-width: 0;
  }
  .count {
    flex: none;
    font-weight: 800;
    font-size: 11px;
  }
  /* A phone's card takes a line more for its wrapped words. */
  @media (max-width: 599px) {
    .detail {
      -webkit-line-clamp: 3;
      line-clamp: 3;
    }
  }
`;
// src/components/trophy-room/mc-trophy-state/mc-trophy-state.styles.ts
var McTrophyStateStyles = i`
  :host {
    display: inline-block;
    max-width: 100%;
  }
  .chip {
    display: inline-block;
    padding: 4px 7px;
    border: 1.5px solid currentColor;
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    line-height: 1.2;
    white-space: nowrap;
  }
  /* Earned: a filled paper chip with a mark, on the ink card. */
  :host([state="earned"]) .chip {
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    border-color: var(--mc-fill-paper);
  }
  :host([state="untracked"]) .chip {
    opacity: 0.6;
    border-style: dashed;
  }
`;
// src/components/trophy-room/mc-trophy-state/McTrophyState.ts
/**
* # Trophy state
* An achievement's state as a word and a mark, never colour alone: EARNED (a filled chip with a check), LOCKED (an outline)
* or SOON (a dashed, dimmed outline: tracked from a future update). The chip takes the colour of the card around it.
*
* @element mc-trophy-state
* @attr state - earned | locked | untracked.
* @attr label - The word, already translated.
*/
var McTrophyState = class extends i$1 {
	static styles = [McTrophyStateStyles];
	static properties = {
		state: {
			type: String,
			reflect: true
		},
		label: { type: String }
	};
	constructor() {
		super();
		this.state = "locked";
		this.label = "";
	}
	render() {
		return b`<span class="chip">${this.state === "earned" ? "✓ " : ""}${this.label}</span>`;
	}
};
// src/components/trophy-room/mc-trophy-state/mc-trophy-state.ts
if (!customElements.get("mc-trophy-state")) customElements.define("mc-trophy-state", McTrophyState);
// src/components/trophy-room/mc-trophy-tile/McTrophyTile.ts
/**
* # Trophy tile
* One achievement as a card that is itself the control (`McPress`: a tap, never the lift that ends a swipe, or the route's
* Enter, raises `mc-pressed` with the `action` the list gave it, which opens its sheet). EARNED is a solid ink card with
* paper words, LOCKED parchment with an outline, SOON dimmed; the state is a word and a mark as well as a look. It shows
* the name, what it takes (two lines, three on a phone; the sheet has all of it), the state, its reward and a progress bar
* with its count while it is tracked.
*
* Needs `@mc/ui` defined (`mc-progress-bar`). Focus stop: `row:<id>` (set by the list through `data-stop`).
*
* @element mc-trophy-tile
* @prop model - The achievement (`TrophyTileModel`).
* @attr state - Reflected from the model: earned | locked | untracked.
* @fires mc-pressed - `PressDetail`, with the list's `action`.
*/
var McTrophyTile = class extends McPress {
	static styles = [McTrophyTileStyles];
	static properties = {
		...McPress.properties,
		model: { attribute: false },
		state: {
			type: String,
			reflect: true
		},
		earned: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.state = "";
		this.earned = false;
	}
	willUpdate() {
		this.state = this.model?.state ?? "";
		this.earned = this.model?.state === "earned";
	}
	updated(changed) {
		super.updated(changed);
		const m = this.model;
		if (m) this.setAttribute("aria-label", `${m.name}, ${m.stateLabel}`);
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="card">
      <div class="top">
        <div class="text">
          <div class="name">${m.name}</div>
          <div class="detail">${m.detail}</div>
        </div>
        <div class="side">
          <mc-trophy-state .state=${m.state} .label=${m.stateLabel}></mc-trophy-state>
          ${m.reward ? b`<div class="reward">${m.reward}</div>` : A}
        </div>
      </div>
      ${m.progress ? b`<div class="progress">
              <mc-progress-bar .fraction=${m.progress.fraction} .label=${m.progressLabel}></mc-progress-bar>
              <span class="count">${m.progressLabel}</span>
            </div>` : A}
    </div>`;
	}
};
// src/components/trophy-room/mc-trophy-tile/mc-trophy-tile.ts
if (!customElements.get("mc-trophy-tile")) customElements.define("mc-trophy-tile", McTrophyTile);
// src/components/trophy-room/mc-trophy-list/McTrophyList.ts
/**
* # Trophy list
* Every family's heading and, under an open family, its achievement cards, in one natively scrolling column: a
* `mc-trophy-family` per family, a `mc-trophy-group` label per pack inside Mods and a `mc-trophy-tile` per achievement
* (a long list only draws the cards near the view). A tap on a heading says `{ type: "family", id }`, on a card
* `{ type: "achievement", id }`. Headings and cards are focus stops (`sec:<id>`, `row:<id>`); the focus route scrolls the
* one it lands on into view. Its place is kept by the shared `ScrollRegionController` in the `memory` it is given.
*
* Needs `@mc/ui` defined (`mc-section-heading`, `mc-progress-bar`).
*
* @element mc-trophy-list
* @prop model - The rows (`TrophyListModel`).
* @attr phone - A slimmer heading and a taller card.
* @fires mc-trophy-room - `{ type: "family" | "achievement", id }`.
*/
var McTrophyList = class extends i$1 {
	static styles = [ThemeStyles, McTrophyListStyles];
	static properties = {
		model: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		},
		memory: { attribute: false }
	};
	constructor() {
		super();
		this.model = {
			rows: [],
			groupLabels: {}
		};
		this.phone = false;
		this.memory = new ScrollMemory();
		new ScrollRegionController(this, {
			scroller: () => this.scroller,
			key: () => "list",
			memory: () => this.memory
		});
		new FeatureRelay(this, TROPHY_ROOM_FEATURE);
	}
	/** The list's own scrolling box (the stick and the Page keys move it; the scene keeps and puts back its place). */
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	render() {
		const { rows, groupLabels } = this.model;
		return b`<div class="scroller" tabindex="-1" data-key="list">
      ${c(rows, (row) => trophyKeyOf(row), (row) => {
			if (row.kind === "section") return b`<mc-trophy-family
              ?phone=${this.phone}
              .stop=${trophyKeyOf(row)}
              .action=${{
				type: "family",
				id: row.id
			}}
              .model=${row}
            ></mc-trophy-family>`;
			if (row.kind === "group") return b`<mc-trophy-group .model=${row} .label=${groupLabels[row.id] ?? row.title}></mc-trophy-group>`;
			return b`<mc-trophy-tile
            .stop=${trophyKeyOf(row)}
            .action=${{
				type: "achievement",
				id: row.id
			}}
            .model=${row}
          ></mc-trophy-tile>`;
		})}
    </div>`;
	}
};
// src/components/trophy-room/mc-trophy-list/mc-trophy-list.ts
if (!customElements.get("mc-trophy-list")) customElements.define("mc-trophy-list", McTrophyList);
// src/components/trophy-room/mc-trophy-rank/mc-trophy-rank.styles.ts
var McTrophyRankStyles = i`
  :host {
    display: block;
    box-sizing: border-box;
    padding: 10px 18px 12px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  :host([phone]) {
    padding: 10px 12px 12px;
  }
  .top {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 12px;
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.1px;
    line-height: 1.2;
  }
  .rank {
    opacity: 0.8;
    white-space: nowrap;
  }
  .points {
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .title {
    margin: 4px 0 6px;
    font-family: var(--mc-font-display);
    font-size: 34px;
    letter-spacing: 1px;
    line-height: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  :host([phone]) .title {
    font-size: 26px;
  }
  .caption {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 6px;
    font-size: 12px;
    opacity: 0.9;
  }
  .next {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .earned {
    flex: none;
    white-space: nowrap;
  }
  mc-progress-bar {
    --mc-progress-height: 12px;
    color: var(--mc-text-paper);
  }
`;
// src/components/trophy-room/mc-trophy-rank/McTrophyRank.ts
/**
* # Trophy rank
* The ink header over the list: the player's rank and lifetime points, the rank's name in Bangers, how many points to the
* next rank and how many achievements are earned, and a bar to the next rank (`mc-progress-bar`, in paper on the ink).
*
* Needs `@mc/ui` defined (`mc-progress-bar`).
*
* @element mc-trophy-rank
* @prop model - The header (`TrophyHeader`).
* @attr phone - A smaller title and tighter padding.
*/
var McTrophyRank = class extends i$1 {
	static styles = [McTrophyRankStyles];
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
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="top">
        <span class="rank">${m.rankLabel.toUpperCase()}</span>
        <span class="points">${m.pointsLabel.toUpperCase()}</span>
      </div>
      <div class="title">${m.title.toUpperCase()}</div>
      <div class="caption">
        <span class="next">${m.nextLabel}</span>
        <span class="earned">${m.earnedLabel}</span>
      </div>
      <mc-progress-bar .fraction=${m.fraction} .label=${m.nextLabel}></mc-progress-bar>`;
	}
};
// src/components/trophy-room/mc-trophy-rank/mc-trophy-rank.ts
if (!customElements.get("mc-trophy-rank")) customElements.define("mc-trophy-rank", McTrophyRank);
// src/components/trophy-room/mc-trophy-sheet/mc-trophy-sheet.styles.ts
var McTrophySheetStyles = i`
  :host {
    position: absolute;
    inset: 0;
    z-index: 20;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 8px 12px;
    overflow: hidden;
  }
  /* The scrim takes every press that lands outside the box: a tap closes the sheet, nothing beneath is pressed. */
  .scrim {
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--mc-fill-ink) 60%, transparent);
  }
  .box {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: min(520px, 100%);
    max-height: 100%;
    overflow-y: auto;
    padding: 20px;
    background: var(--mc-fill-paper);
    border: 3px solid var(--mc-line-ink);
    color: var(--mc-text-ink);
  }
  .name {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 28px;
    line-height: 1.1;
    letter-spacing: 1px;
  }
  .facts {
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    line-height: 1.4;
    white-space: pre-wrap;
  }
  .detail {
    margin: 4px 0 10px;
    font-size: 15px;
    line-height: 1.45;
  }
  .close {
    align-self: center;
    width: 160px;
    height: 48px;
    --mc-button-size: 16px;
  }
  @media (max-width: 599px) {
    .name {
      font-size: 24px;
    }
  }
`;
// src/components/trophy-room/mc-trophy-sheet/McTrophySheet.ts
/**
* # Trophy sheet
* One achievement spelled out in full, over the whole screen: its name, its state and reward and count in one line, what
* it takes, and a Close button (stop `close`; the key hint is B). A scrim takes every press outside the box: a tap closes
* the sheet and presses nothing beneath it (a tap, so the lift that ends a swipe never closes it).
*
* Needs `@mc/ui` defined (`mc-hint-button`).
*
* @element mc-trophy-sheet
* @prop model - The achievement (`TrophySheetModel`); null draws nothing.
* @fires mc-trophy-room - `{ type: "close" }`.
*/
var McTrophySheet = class extends TrophyRoomElement {
	static styles = [ThemeStyles, McTrophySheetStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	act(action) {
		if (action === "close") this.emit({ type: "close" });
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="scrim" data-action="close"></div>
      <section class="box" role="dialog" aria-modal="true" aria-label=${m.name}>
        <h2 class="name">${m.name}</h2>
        <div class="facts">${m.facts}</div>
        <div class="detail">${m.detail}</div>
        <mc-hint-button
          class="close"
          kind="primary"
          data-stop="close"
          data-key="close"
          .label=${m.closeLabel}
          .glyph=${hintGlyphOf(m.closeGlyph)}
          @mc-press=${(event) => {
			event.stopPropagation();
			this.emit({ type: "close" });
		}}
        ></mc-hint-button>
      </section>`;
	}
};
// src/components/trophy-room/mc-trophy-sheet/mc-trophy-sheet.ts
if (!customElements.get("mc-trophy-sheet")) customElements.define("mc-trophy-sheet", McTrophySheet);
// src/views/trophy-room/mc-trophy-room-page/mc-trophy-room-page.styles.ts
/**
* The ink bar across the top over a paper body with a faint halftone. The body is one column: the rank header, the filters
* bar, then the list taking every pixel that is left and scrolling natively. The achievement's sheet covers the whole page.
*/
var McTrophyRoomPageStyles = [i`
  :host {
    box-sizing: border-box;
    -webkit-text-size-adjust: 100%;
    text-size-adjust: 100%;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  @media (prefers-reduced-motion: reduce) {
    * {
      transition: none !important;
      animation: none !important;
    }
  }
`, i`
    :host {
      position: relative;
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background-color: var(--mc-fill-paper);
      background-image: radial-gradient(
        circle,
        color-mix(in srgb, var(--mc-line-ink) 14%, transparent) 1px,
        transparent 1.5px
      );
      background-size: 18px 18px;
      color: var(--mc-text-ink);
      --gutter: 24px;
    }
    :host([phone]) {
      --gutter: 16px;
    }
    .bar {
      flex: none;
    }
    .stats {
      width: 150px;
      height: 44px;
      --mc-button-size: 14px;
    }
    :host([phone]) .stats {
      width: 92px;
    }
    .body {
      flex: 1 1 0;
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-height: 0;
      padding: 12px var(--gutter) var(--gutter);
    }
    .body > * {
      flex: none;
    }
    .body > .list {
      flex: 1 1 0;
      min-height: 60px;
    }
  `];
// src/views/trophy-room/mc-trophy-room-page/McTrophyRoomPage.ts
/**
* # Trophy Room (page)
* The whole screen as one element that only composes sections and holds no state: the ink top bar (Back, the title and
* "Your stats" in its end slot), the rank header, the filters bar and the list of families and achievements, and, over
* everything while one is open, the achievement's sheet. The scene mounts it in a `DomRegion`, sets `model` and listens
* for `mc-trophy-room` (`TrophyRoomEventDetail`).
*
* Needs `@mc/ui` defined (`mc-top-bar`, `mc-hint-button`).
*
* @element mc-trophy-room-page
* @prop model - `TrophyRoomPageModel`.
* @attr phone - Set from the model: the phone's bar, gutters and cards.
* @fires mc-trophy-room - Any section's `TrophyRoomEventDetail`.
*/
var McTrophyRoomPage = class extends i$1 {
	static styles = [ThemeStyles, McTrophyRoomPageStyles];
	static properties = {
		model: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		},
		scrollMemory: { attribute: false }
	};
	constructor() {
		super();
		this.model = null;
		this.phone = false;
		this.scrollMemory = new ScrollMemory();
	}
	willUpdate() {
		this.phone = this.model?.phone ?? false;
	}
	/** The list's scrolling box. */
	get listScroller() {
		return this.renderRoot.querySelector("mc-trophy-list")?.scroller ?? null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`
      <mc-top-bar
        class="bar"
        .heading=${m.bar.title}
        .backLabel=${m.bar.backLabel}
        .backGlyph=${hintGlyphOf(m.bar.backGlyph)}
        ?compact=${m.phone}
        @mc-press=${() => this.dispatchEvent(trophyRoomEvent({ type: "back" }))}
      >
        <mc-hint-button
          slot="end"
          class="stats"
          kind="onInk"
          display
          data-stop="stats"
          data-key="stats"
          .label=${m.stats.label}
          .glyph=${hintGlyphOf(m.stats.glyph)}
          @mc-press=${(event) => {
			event.stopPropagation();
			this.dispatchEvent(trophyRoomEvent({ type: "stats" }));
		}}
        ></mc-hint-button>
      </mc-top-bar>
      <div class="body">
        <mc-trophy-rank ?phone=${m.phone} .model=${m.header}></mc-trophy-rank>
        <mc-trophy-filters .model=${m.filters}></mc-trophy-filters>
        <mc-trophy-list class="list" ?phone=${m.phone} .model=${m.list} .memory=${this.scrollMemory}></mc-trophy-list>
      </div>
      ${m.sheet ? b`<mc-trophy-sheet .model=${m.sheet}></mc-trophy-sheet>` : A}
    `;
	}
};
// src/views/trophy-room/mc-trophy-room-page/mc-trophy-room-page.ts
if (!customElements.get("mc-trophy-room-page")) customElements.define("mc-trophy-room-page", McTrophyRoomPage);
// src/platform/trophy-room-view.ts
/**
* The Trophy Room's view between visits (#479): its sort, and which families the player opened (every one starts
* folded). Kept in `localStorage`, with the storage passed in so the rule is tested without a browser. A view that
* cannot be read is the default one.
*/
var TROPHY_ROOM_VIEW_KEY = "mc-trophy-room-view";
var browserStorage = () => {
	try {
		return typeof localStorage === "undefined" ? null : localStorage;
	} catch {
		return null;
	}
};
var FAMILY_IDS = new Set(ACHIEVEMENT_FAMILIES.map((f) => f.id));
var SORT_IDS = new Set(TROPHY_SORT_IDS);
function trophyRoomView(storage = browserStorage()) {
	try {
		const raw = storage?.getItem(TROPHY_ROOM_VIEW_KEY);
		if (!raw) return DEFAULT_TROPHY_VIEW;
		const parsed = JSON.parse(raw);
		const expanded = Array.isArray(parsed.expanded) ? parsed.expanded.filter((id) => typeof id === "string" && FAMILY_IDS.has(id)) : [];
		return {
			sort: typeof parsed.sort === "string" && SORT_IDS.has(parsed.sort) ? parsed.sort : "category",
			descending: parsed.descending === true,
			expanded: new Set(expanded)
		};
	} catch {
		return DEFAULT_TROPHY_VIEW;
	}
}
function rememberTrophyRoomView(view, storage = browserStorage()) {
	try {
		storage?.setItem(TROPHY_ROOM_VIEW_KEY, JSON.stringify({
			sort: view.sort,
			descending: view.descending,
			expanded: [...view.expanded].sort()
		}));
	} catch {}
}
// src/scenes/trophy-room/trophy-room-page-model.ts
/** Whether every family is open, so the button folds them all instead. */
var allExpanded = (view) => ACHIEVEMENT_FAMILIES.every((f) => view.expanded.has(f.id));
/** The sheet's words: the state line, as it reads. */
function sheetFacts(row) {
	const facts = [`${row.state === "earned" ? "✓ " : ""}${row.stateLabel}`];
	if (row.reward) facts.push(row.reward);
	if (row.packName) facts.push(t("trophies.fromPack", { name: row.packName }));
	if (row.progress) facts.push(t("trophies.progress", { progress: row.progressLabel }));
	return facts.join("   ");
}
function sheetOf(row, glyphs) {
	return {
		name: row.name,
		facts: sheetFacts(row),
		detail: row.detail,
		closeLabel: t("trophies.close"),
		closeGlyph: glyphs.glyph("close", ["cancel"], "paper", 48)
	};
}
function filtersOf(input, sheetOpen) {
	const { view, filtersOpen, glyphs } = input;
	return {
		open: filtersOpen,
		toggleLabel: `${filtersOpen ? "▾" : "▸"} ${t("trophies.sortBy", { sort: trophySortLabel(view) })}`,
		expandLabel: t(allExpanded(view) ? "trophies.collapseAll" : "trophies.expandAll"),
		toggleGlyph: sheetOpen ? void 0 : glyphs.glyph("filters", ["inspect"], "paper", 44),
		expandGlyph: sheetOpen ? void 0 : glyphs.glyph("expand", ["expand"], "paper", 44),
		sorts: trophySorts(),
		sort: view.sort,
		descending: view.descending,
		ascendingLabel: t("trophies.ascending"),
		descendingLabel: t("trophies.descending")
	};
}
function buildTrophyRoomPage(input) {
	const { scene, view, glyphs } = input;
	const { phone } = campaignFrame(scene);
	const statuses = achievementStatusesNow();
	const rows = trophyRowsOf(statuses, view);
	const open = rows.find((row) => row.kind === "achievement" && row.id === input.openId) ?? null;
	const back = phone ? "◂" : `◂ ${t("trophies.backTitle")}`;
	const title = t("trophies.title");
	const groupLabels = {};
	for (const row of rows) if (row.kind === "group") groupLabels[row.id] = t("trophies.fromPack", { name: row.title });
	return {
		model: {
			phone,
			bar: {
				backLabel: back,
				backGlyph: open ? void 0 : glyphs.glyph("back", ["cancel"], "ink", 44),
				title
			},
			stats: {
				label: t(phone ? "trophies.statsShort" : "trophies.stats"),
				glyph: open ? void 0 : glyphs.glyph("stats", ["guide"], "ink", 44)
			},
			header: trophyHeaderOf(lifetimeChampionPoints(), statuses),
			filters: filtersOf(input, open !== null),
			list: {
				rows,
				groupLabels
			},
			sheet: open ? sheetOf(open, glyphs) : null
		},
		rows,
		sheetRow: open
	};
}
// src/scenes/trophy-room/trophy-room-keys.ts
/** An achievement's stop, by its id: the same achievement keeps it however the list folds or sorts. */
var keyOfAchievementRow = (id) => `row:${id}`;
/** A row's stop key: a heading's, an achievement's, or (a pack's label, which is no stop) its own `grp:` name. */
var keyOfTrophyRow = (row) => row.kind === "section" ? `sec:${row.id}` : row.kind === "group" ? `grp:${row.id}` : keyOfAchievementRow(row.id);
/**
* The order the route walks: Back, Your stats, the Filters button and Expand all, the sort chips while the filters are
* open, then each family's heading and, under an open one, its achievements. A pack's label is not a stop. Only keys the
* page really drew (`present`) are listed.
*/
function trophyStopOrder(rows, filtersOpen, present) {
	const here = new Set(present);
	return [
		"back",
		"stats",
		"filters-toggle",
		"expand-all",
		...filtersOpen ? [
			"sort:category",
			"sort:completion",
			"sort:points",
			"sort:name",
			"dir:asc",
			"dir:desc"
		] : [],
		...rows.flatMap((row) => {
			return row.kind === "group" ? [] : [keyOfTrophyRow(row)];
		})
	].filter((key) => here.has(key));
}
// src/scenes/trophy-room.ts
/**
* The Trophy Room: every achievement (`progression/achievements.ts`, docs/achievements.md) in one scrolling list under
* a header that shows the player's rank, lifetime points and the way to the next rank. Reached from Title and from
* Extras; Back returns to Title. "Your stats" at the top bar's right (X on a pad) opens the Stats screen
* (`scenes/player-stats.ts`).
*
* Read-only. Each family is a heading that folds and opens with a tap or A (#479); every one starts folded and the
* room remembers which the player opened. A Filters bar under the header folds away too (Y on a pad): it sorts the
* families and the achievements in them by category, completion, points or name, either way, and Expand all / Collapse
* all (R3) opens or folds every family. A pad or keyboard walks the headings and achievement cards (each a focus stop,
* the list follows the ring); A on an achievement opens it in a sheet that spells out the whole line, B closes it,
* then B leaves. LB / RB jump between the headings. A tap works through the elements' own tap (a drag or a swipe that
* lifts over a card presses nothing). State is a word as well as a look: EARNED, LOCKED or SOON.
*
* **The screen is one custom element**, `mc-trophy-room-page` (`views/trophy-room/`), composing the sections in
* `components/trophy-room/`: the rank header, the filters bar, the list of families and achievement cards, and the
* achievement's sheet. Rows and wording come from `view/trophy-room-model.ts` (`trophy-room/trophy-room-page-model.ts`
* builds the page's model); layout is the page's CSS. This scene mounts it, handles the `mc-trophy-room` events and keeps
* what is a decision: the sort and the open families, the open sheet, the focus route (its ring drawn in the panel layer)
* and navigation.
*/
/** An achievement's stop, by its id: the same achievement keeps it however the list folds or sorts. */
var keyOfAchievement = keyOfAchievementRow;
var TrophyRoomScene = class extends __webpack_exports__default.Scene {
	#turns = new SceneRender(() => this.#alive);
	#mounted = null;
	#route = null;
	#alive = false;
	#glyphs;
	#rows = [];
	/** The achievement whose sheet is open (its id, so a redraw that re-sorts the list keeps it), or null. */
	#open = null;
	/** The row that had focus, to give it back when the sheet closes. */
	#lastRow = null;
	/** The sheet was opened from the route (its row had focus), so closing it gives focus back; a tap leaves none. */
	#focusOnClose = false;
	/** Kept across redraws and visits (Phaser reuses this scene instance): where the list was left, in the shared scroll memory. */
	#scrollMemory = new ScrollMemory();
	/** The sort and the open families, read at each visit and saved on each change. */
	#view = trophyRoomView();
	/** The sort chips are showing; folded at each visit. */
	#filtersOpen = false;
	constructor() {
		super(SCENES.trophyRoom);
	}
	create() {
		this.#turns.reopen();
		this.#alive = true;
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		this.#open = null;
		this.#lastRow = null;
		this.#view = trophyRoomView();
		this.#filtersOpen = false;
		const { width, height } = this.scale.gameSize;
		const mounted = mountElement(this, "mc-trophy-room-page", {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#mounted = mounted;
		mounted.element.addEventListener("mc-trophy-room", (event) => this.#heard(event.detail));
		this.#unbindStops = bindStopFocus(mounted.element, (key) => this.#route?.focusKey(key), { visibleOnly: true });
		this.#glyphs = new ControlGlyphs(this, () => this.#draw());
		this.#route = new FocusRoute(this, {
			ring: domFocusRing,
			onCancel: () => this.#open !== null ? this.#closeSheet() : this.#back(),
			onPage: (direction) => this.#pageFocus(direction),
			onTab: (direction) => this.#jumpFamily(direction),
			onHomeEnd: (edge) => {
				const all = this.#rowIndexes();
				this.#focusRow(edge === "home" ? all[0] : all.at(-1));
			},
			onScroll: (_dx, dy) => {
				const list = this.#open === null ? this.#scroller() : null;
				if (list) scrollRegionBy(list, { top: dy });
			},
			onFocusChange: (key) => {
				if (key?.startsWith("row:")) this.#lastRow = key;
			},
			onInspect: () => {
				if (this.#open === null) this.#toggleFilters();
				return true;
			},
			onExpand: () => {
				if (this.#open === null) this.#expandAll();
			},
			onToggle: () => this.#openStats()
		});
		this.scale.on("resize", this.#draw, this);
		const offLanguage = onLanguageChange(() => this.#draw());
		const offProgress = onProgressRead((changed) => {
			if (changed && this.#alive) this.#draw();
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#turns.close();
			this.#alive = false;
			offLanguage();
			offProgress();
			this.#glyphs.dispose();
			this.scale.off("resize", this.#draw, this);
			this.#unbindStops?.();
			this.#unbindStops = null;
			this.#mounted = null;
		});
		this.#draw();
		(typeof document === "undefined" ? void 0 : document.fonts?.ready)?.then(() => {
			if (this.#alive) this.#draw();
		});
		fadeScreenIn(this);
		refreshUnlocks().catch(() => false).then(() => this.#draw());
	}
	#unbindStops = null;
	#scroller() {
		return this.#mounted?.element.listScroller ?? null;
	}
	#heard(detail) {
		switch (detail.type) {
			case "back": return this.#back();
			case "stats": return this.#openStats();
			case "filters-toggle": return this.#toggleFilters();
			case "expand-all": return this.#expandAll();
			case "sort": return this.#setView({
				...this.#view,
				sort: detail.sort
			});
			case "direction": return this.#setView({
				...this.#view,
				descending: detail.descending
			});
			case "family": return this.#toggleFamily(detail.id);
			case "achievement":
				if (this.#open === null) this.#openSheet(detail.id);
				return;
			case "close": return this.#closeSheet();
		}
	}
	#back() {
		this.scale.off("resize", this.#draw, this);
		goToScreen(this, SCENES.title);
	}
	#openStats() {
		if (this.#open !== null) return;
		this.scale.off("resize", this.#draw, this);
		goToScreen(this, SCENES.playerStats, { from: SCENES.trophyRoom });
	}
	#setView(view) {
		this.#view = view;
		rememberTrophyRoomView(view);
		this.#draw();
	}
	/**
	* Opens or folds families. Stops are keyed by what they show, so focus stays on its row while others come and go;
	* a focused achievement folded away hands focus to its family's heading.
	*/
	#setExpanded(expanded) {
		const focused = this.#route?.focused ?? null;
		const family = focused === null ? void 0 : ACHIEVEMENTS.find((a) => keyOfAchievement(a.id) === focused)?.family ?? (focused.startsWith(keyOfAchievement("pack:")) ? "mods" : void 0);
		this.#setView({
			...this.#view,
			expanded
		});
		if (family !== void 0 && !expanded.has(family)) this.#drawn().then(() => this.#route?.focusKey(`sec:${family}`));
	}
	#toggleFamily(id) {
		const expanded = new Set(this.#view.expanded);
		if (!expanded.delete(id)) expanded.add(id);
		this.#setExpanded(expanded);
	}
	#expandAll() {
		this.#setExpanded(allExpanded(this.#view) ? /* @__PURE__ */ new Set() : new Set(ACHIEVEMENT_FAMILIES.map((f) => f.id)));
	}
	#toggleFilters() {
		this.#filtersOpen = !this.#filtersOpen;
		this.#draw();
	}
	/** Every list row's index: headings and achievements, all of them stops. */
	#rowIndexes() {
		return this.#rows.map((_, index) => index);
	}
	#focusRow(index) {
		const row = index === void 0 ? void 0 : this.#rows[index];
		if (row && this.#open === null) this.#route?.focusKey(keyOfTrophyRow(row));
	}
	/** The list index of the focused stop, or null when focus is on the bar, Back or nowhere. */
	#focusedIndex() {
		const key = this.#route?.focused ?? null;
		const index = this.#rows.findIndex((row) => keyOfTrophyRow(row) === key);
		return index === -1 ? null : index;
	}
	/** PageUp / PageDown: focus moves a screenful of rows. */
	#pageFocus(direction) {
		if (this.#open !== null) return;
		const step = Math.max(1, Math.floor((this.#scroller()?.clientHeight || 300) / 70) - 1);
		this.#focusRow(pageTarget(this.#rowIndexes(), this.#focusedIndex(), direction, step));
	}
	/** LB / RB: the next family's heading; back, this family's heading, then the previous. */
	#jumpFamily(direction) {
		if (this.#open !== null) return;
		const headings = [];
		this.#rows.forEach((row, index) => {
			if (row.kind === "section") headings.push(index);
		});
		this.#focusRow(familyTarget(headings, this.#focusedIndex(), direction));
	}
	#closeSheet() {
		this.#open = null;
		this.#draw();
		this.#drawn().then(() => {
			if (this.#focusOnClose && this.#lastRow) this.#route?.focusKey(this.#lastRow);
		});
	}
	#openSheet(id) {
		const key = keyOfAchievement(id);
		this.#focusOnClose = this.#route?.focused === key;
		this.#lastRow = key;
		this.#open = id;
		this.#draw();
	}
	#drawing = Promise.resolve();
	/** Resolves once the draw in flight has set the page and read its stops. */
	#drawn() {
		return this.#drawing;
	}
	#draw() {
		this.#drawing = this.#render();
	}
	/** Sets the page from the achievements and the state, and reads its stops once it has drawn. */
	async #render() {
		const mounted = this.#mounted;
		if (!this.#alive || !mounted) return;
		const { region, element } = mounted;
		const { width, height } = this.scale.gameSize;
		this.#glyphs.reset();
		const build = buildTrophyRoomPage({
			scene: this,
			view: this.#view,
			filtersOpen: this.#filtersOpen,
			openId: this.#open,
			glyphs: this.#glyphs
		});
		this.#glyphs.settled();
		this.#rows = build.rows;
		if (!build.sheetRow) this.#open = null;
		region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		element.scrollMemory = this.#scrollMemory;
		element.model = build.model;
		await new Promise((resolve) => {
			this.#turns.render(element, () => {
				this.#syncStops(build.sheetRow !== null);
				resolve();
			}, resolve);
		});
	}
	/** The route's stops, read from the rendered page: the bar, the filters, the rows (or, with a sheet up, only its Close). */
	#syncStops(sheetOpen) {
		const mounted = this.#mounted;
		const route = this.#route;
		if (!mounted || !route) return;
		const { region, element } = mounted;
		const stops = new Map(focusStopsOf(element, (target) => region.rectOf(target)));
		if (sheetOpen) {
			route.set(["close"], stops);
			route.focusKey("close");
			return;
		}
		route.set(trophyStopOrder(this.#rows, this.#filtersOpen, [...stops.keys()]), stops);
	}
};
export { TrophyRoomScene };
