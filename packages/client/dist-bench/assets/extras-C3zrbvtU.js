import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i, a as focusStopsOf, f as mountElement, r as bindStopFocus, t as domFocusRing } from "./dom-ring-DIjOu6gq.js";
import { t as FeatureElement } from "./feature-element-Cv7aVlLH.js";
import { i as oneOfAt, n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import { t as ownedTabId } from "./tab-activation-DMe6IaD7.js";
import { t as musicVolume } from "./music-volume-C5ugNFbJ.js";
import { f as nowPlayingTitleOf, i as earnedSongsOf, r as clockOf } from "./music-player-B0w8UwS4.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { a as campaignFrame } from "./campaign-chrome-CWcGWpa0.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { o as hasDesktopWindow } from "./desktop-window-DvvZzwYs.js";
import { i as holdScreenFor, n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { C as unlockHint, _ as EXTRAS_ENTRIES, c as extras, d as refreshUnlocks, v as EXTRAS_TABS } from "./progression-CQTdvYyC.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { t as bindRegionCards } from "./region-card-interaction-BaZgYlRV.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { t as hintGlyphOf } from "./hint-glyph-H7a-DDLG.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { l as resetHoverCards, u as screenHoverArea } from "./card-hover-preview-CFsrLbyE.js";
import { i as PROMO_SETS, o as promoFaceArt } from "./earned-items-BY3HUmF8.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { i as onLanguageChange } from "./language-change-FOdj55m0.js";
// src/components/extras/shared/extras-events.types.ts
/**
* What the Extras elements say to the scene: one `mc-extras` event, bubbling and composed, whose `detail` is one of these
* (one name, in `GUARDED_EVENTS`, so the panel region holds it back while its scene is not taking input).
*/
var EXTRAS_EVENT = "mc-extras";
var extrasEvent = (detail) => new CustomEvent(EXTRAS_EVENT, {
	detail,
	bubbles: true,
	composed: true
});
// src/components/extras/shared/extras-events.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against ExtrasEventDetail). */
var EXTRAS_FEATURE = defineFeature(EXTRAS_EVENT, {
	back: {},
	door: { id: oneOfAt()(["trophies", "credits"]) },
	tab: { id: ["string"] },
	tile: { id: ["string"] },
	player: { action: oneOfAt()([
		"next",
		"shuffle",
		"pause"
	]) },
	volume: {
		share: ["number"],
		commit: ["boolean"]
	},
	"volume-step": { direction: oneOfAt()([1, -1]) }
});
// src/components/extras/shared/ExtrasElement.ts
/** The base of the Extras elements: one typed way to speak to the scene (`mc-extras`). */
var ExtrasElement = class extends FeatureElement {
	feature = EXTRAS_FEATURE;
};
// src/components/extras/mc-extras-doors/mc-extras-doors.styles.ts
var McExtrasDoorsStyles = i`
  :host {
    display: flex;
    gap: 8px;
  }
  mc-button {
    flex: 1 1 0;
    min-width: 0;
    height: 44px;
    --mc-button-size: 12px;
  }
  :host(:not([stacked])) mc-button {
    flex: none;
    width: 150px;
  }
`;
// src/components/extras/mc-extras-doors/McExtrasDoors.ts
/**
* # Extras doors
* The two doors out of Extras, side by side: the Trophy Room and Art and Credits. Each is a focus stop (`trophies`,
* `credits`).
*
* @element mc-extras-doors
* @fires mc-extras - `{ type: "door", id }`.
*/
var McExtrasDoors = class extends ExtrasElement {
	static styles = [ThemeStyles, McExtrasDoorsStyles];
	static properties = {
		trophiesLabel: {
			type: String,
			attribute: "trophies-label"
		},
		creditsLabel: {
			type: String,
			attribute: "credits-label"
		},
		stacked: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.trophiesLabel = "";
		this.creditsLabel = "";
		this.stacked = false;
	}
	render() {
		return b`<mc-button
        kind="secondary"
        data-stop="trophies"
        .label=${this.trophiesLabel}
        @mc-press=${() => this.emit({
			type: "door",
			id: "trophies"
		})}
      ></mc-button>
      <mc-button
        kind="secondary"
        data-stop="credits"
        .label=${this.creditsLabel}
        @mc-press=${() => this.emit({
			type: "door",
			id: "credits"
		})}
      ></mc-button>`;
	}
};
// src/components/extras/mc-extras-doors/mc-extras-doors.ts
if (!customElements.get("mc-extras-doors")) customElements.define("mc-extras-doors", McExtrasDoors);
// src/components/extras/mc-extras-tabs/mc-extras-tabs.styles.ts
var McExtrasTabsStyles = i`
  :host {
    display: block;
    min-width: 0;
  }
  mc-tab-rail {
    display: flex;
    height: 44px;
    background: var(--mc-fill-parchment);
    outline: 2px solid var(--mc-line-ink);
    outline-offset: -2px;
  }
  .hint {
    display: flex;
    justify-content: flex-end;
    padding-top: 4px;
    min-height: 22px;
  }
`;
// src/components/extras/mc-extras-tabs/McExtrasTabs.ts
/**
* # Extras tabs
* The tab rail of the eight shelves (the generic `mc-tab-rail`: a recessed strip of equal cells, the chosen one an ink
* fill), with the LB / RB hint under its right end while a pad is in use. Each tab is a focus stop, `tab:<id>`.
*
* @element mc-extras-tabs
* @fires mc-extras - `{ type: "tab", id }`.
*/
var McExtrasTabs = class extends ExtrasElement {
	static styles = [ThemeStyles, McExtrasTabsStyles];
	static properties = {
		tabs: { attribute: false },
		selected: { type: String },
		size: { type: Number },
		hint: { attribute: false }
	};
	constructor() {
		super();
		this.tabs = [];
		this.selected = "";
		this.size = 0;
		this.hint = void 0;
	}
	#activate = (event) => {
		const id = ownedTabId(event, { tabs: this.tabs });
		if (id !== null) this.emit({
			type: "tab",
			id
		});
	};
	render() {
		const hint = this.hint;
		return b`<mc-tab-rail
        .tabs=${this.tabs}
        .selected=${this.selected}
        .size=${this.size}
        @mc-activate=${this.#activate}
      ></mc-tab-rail>
      ${hint ? b`<div class="hint">
              <mc-glyph
                .specs=${hint.specs}
                .height=${hint.height}
                .ground=${hint.ground}
                .openness=${hint.openness}
                ?still=${hint.still ?? false}
              ></mc-glyph>
            </div>` : A}`;
	}
};
// src/components/extras/mc-extras-tabs/mc-extras-tabs.ts
if (!customElements.get("mc-extras-tabs")) customElements.define("mc-extras-tabs", McExtrasTabs);
// src/components/extras/mc-extras-player/mc-extras-player.styles.ts
var McExtrasPlayerStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .block {
    display: flex;
    align-items: center;
    gap: 14px;
    min-height: 116px;
    padding: 14px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .note {
    flex: none;
    font-size: 44px;
    line-height: 1;
    padding: 0 4px;
  }
  .block[data-idle] .note {
    opacity: 0.4;
  }
  .words {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .status {
    font-weight: 800;
    font-size: var(--mc-small-10, 10px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    color: var(--mc-text-caution);
  }
  .title {
    font-family: var(--mc-font-display);
    font-size: 30px;
    line-height: 1;
    text-transform: uppercase;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .detail {
    font-size: 12px;
    opacity: 0.7;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .progress {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-top: 8px;
  }
  .bar {
    flex: 1 1 0;
    height: 6px;
    background: color-mix(in srgb, var(--mc-fill-paper) 22%, transparent);
  }
  .fill {
    height: 100%;
    background: var(--mc-fill-red);
  }
  .clock {
    flex: none;
    font-weight: 800;
    font-size: var(--mc-small-10, 10px);
    letter-spacing: 1.1px;
    opacity: 0.7;
  }
  mc-player-controls {
    max-width: 520px;
  }
  @media (max-width: 600px) {
    .block {
      min-height: 96px;
      padding: 12px;
    }
    .title {
      font-size: 24px;
    }
  }
`;
// src/components/extras/mc-extras-player/McExtrasPlayer.ts
/** How often the progress bar looks at the song, in ms. */
var TICK_MS = 250;
/**
* # Extras player
* The Music tab's player: an ink block (the note, the status in caution yellow, the song in Bangers, what is playing it
* and a progress bar with its clock) over Shuffle, Next, Pause and, on a desktop form factor, the volume slider. The
* buttons and slider are the generic `mc-player-controls` (the music popover's) and `mc-volume-slider`. The bar follows
* the song on a timer of its own (`progress` is read every quarter second), so the page is not redrawn for it.
*
* @element mc-extras-player
* @fires mc-extras - `player` (Shuffle, Next, Pause), `volume` and `volume-step`.
*/
var McExtrasPlayer = class extends ExtrasElement {
	static styles = [ThemeStyles, McExtrasPlayerStyles];
	static properties = {
		model: { attribute: false },
		progress: { attribute: false },
		share: { state: true },
		clock: { state: true }
	};
	#timer = null;
	constructor() {
		super();
		this.model = null;
		this.progress = null;
		this.share = 0;
		this.clock = "";
	}
	connectedCallback() {
		super.connectedCallback();
		this.#tick();
		this.#timer = setInterval(() => this.#tick(), TICK_MS);
	}
	disconnectedCallback() {
		super.disconnectedCallback();
		if (this.#timer) clearInterval(this.#timer);
		this.#timer = null;
	}
	#tick() {
		const now = this.progress?.() ?? null;
		const share = now && now.duration > 0 ? Math.min(1, now.seek / now.duration) : 0;
		const clock = now ? `${clockOf(now.seek)} / ${clockOf(now.duration)}` : "";
		if (share !== this.share) this.share = share;
		if (clock !== this.clock) this.clock = clock;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="block" ?data-idle=${m.title === null}>
        <span class="note" aria-hidden="true">♪</span>
        <div class="words">
          <div class="status">${m.status}</div>
          ${m.title === null ? A : b`<div class="title">${m.title}</div>`}
          ${m.detail === null ? A : b`<div class="detail">${m.detail}</div>`}
          ${m.title === null ? A : b`<div class="progress">
                  <div class="bar">
                    <div class="fill" style=${`width:${Math.round(this.share * 1e3) / 10}%`}></div>
                  </div>
                  <span class="clock">${this.clock}</span>
                </div>`}
        </div>
      </div>
      <mc-player-controls
        .shuffleLabel=${m.shuffleLabel}
        .nextLabel=${m.nextLabel}
        .pauseLabel=${m.pauseLabel}
        .shuffleOn=${m.shuffleOn}
        .paused=${m.paused}
        .reason=${m.reason}
        .withSlider=${m.volume !== null}
        @mc-music=${(event) => {
			if (event.detail.type !== "press") return;
			event.stopPropagation();
			this.emit({
				type: "player",
				action: event.detail.key
			});
		}}
      >
        ${m.volume ? b`<mc-volume-slider
                slot="volume"
                .value=${m.volume.value}
                .label=${m.volume.label}
                .stepLabels=${m.volume.stepLabels}
                @mc-slide=${(event) => {
			event.stopPropagation();
			this.emit({
				type: "volume",
				share: event.detail.share,
				commit: event.detail.commit
			});
		}}
                @mc-step=${(event) => {
			event.stopPropagation();
			this.emit({
				type: "volume-step",
				direction: event.detail.direction
			});
		}}
              ></mc-volume-slider>` : A}
      </mc-player-controls>`;
	}
};
// src/components/extras/mc-extras-player/mc-extras-player.ts
if (!customElements.get("mc-extras-player")) customElements.define("mc-extras-player", McExtrasPlayer);
// src/components/extras/mc-extras-shelf/mc-extras-shelf.styles.ts
/**
* The grid: as many columns as fit at 168px each, two at least (so a phone still reads as a shelf). A tile is its width
* times its picture's ratio plus the 52px caption strip, worked out from the tile's own width (`cqw`).
*/
var McExtrasShelfStyles = i`
  :host {
    display: block;
    min-height: 0;
    --ratio: 0.62;
    --gap: 16px;
  }
  :host([shape="portrait"]) {
    --ratio: 1.1;
  }
  :host([shape="card"]) {
    --ratio: 1.4;
  }
  .scroller {
    height: 100%;
    padding-right: 12px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(168px, calc((100% - var(--gap)) / 2)), 1fr));
    gap: var(--gap);
    padding-bottom: 8px;
  }
  .tile {
    container-type: inline-size;
  }
  mc-picture-card {
    display: block;
    height: calc(100cqw * var(--ratio) + 52px);
  }
  mc-empty-state {
    padding: 4px 0;
  }
  @media (max-width: 600px) {
    :host {
      --gap: 10px;
    }
  }
`;
// src/components/extras/mc-extras-shelf/McExtrasShelf.ts
/**
* # Extras shelf
* One tab's tiles in a natively scrolling grid: a picture card each (the picture, a status chip, the title and a detail
* line). A locked tile shows its picture as a gray, faded ghost with LOCKED and what opens it, so the shelf says what there
* is to earn; an open one says what a tap does (READ, VIEW, PLAY). Every tile is a focus stop, `tile:<id>`. A promo card's tile
* is also a card picture: the mouse over it opens the hover popover (`watchCard`, through the card).
*
* @element mc-extras-shelf
* @fires mc-extras - `{ type: "tile", id }`.
*/
var McExtrasShelf = class extends ExtrasElement {
	static styles = [ThemeStyles, McExtrasShelfStyles];
	static properties = {
		tiles: { attribute: false },
		shape: {
			type: String,
			reflect: true
		},
		empty: { type: String }
	};
	constructor() {
		super();
		this.tiles = [];
		this.shape = "landscape";
		this.empty = "";
	}
	/** The scrolling element: the stick and paging move it, and a focused tile scrolls into view in it. */
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	render() {
		if (this.tiles.length === 0) return this.empty ? b`<mc-empty-state message=${this.empty}></mc-empty-state>` : A;
		return b`<div class="scroller">
      <div class="grid">
        ${c(this.tiles, (tile) => tile.id, (tile) => b`<div class="tile">
              <mc-picture-card
                .model=${tile.card}
                .activateKey=${`tile:${tile.id}`}
                .stopKey=${`tile:${tile.id}`}
                .cardId=${tile.cardId ?? ""}
                data-promo-set=${tile.promoSetId ?? ""}
                @mc-activate=${(event) => {
			event.stopPropagation();
			this.emit({
				type: "tile",
				id: tile.id
			});
		}}
              ></mc-picture-card>
            </div>`)}
      </div>
    </div>`;
	}
};
// src/components/extras/mc-extras-shelf/mc-extras-shelf.ts
if (!customElements.get("mc-extras-shelf")) customElements.define("mc-extras-shelf", McExtrasShelf);
// src/components/extras/mc-extras-tracks/mc-extras-tracks.styles.ts
var McExtrasTracksStyles = i`
  :host {
    display: block;
    min-height: 0;
  }
  .scroller {
    height: 100%;
    padding-right: 6px;
  }
  mc-track-row {
    --mc-track-row-height: 54px;
    margin-bottom: 6px;
  }
  mc-empty-state {
    padding: 4px 0;
  }
`;
// src/components/extras/mc-extras-tracks/McExtrasTracks.ts
/**
* # Extras tracks
* The Music tab's songs, one row each, scrolling natively. Every song is a focus stop (`tile:<id>`), earned or not (a
* locked row opens nothing but says what opens it).
*
* @element mc-extras-tracks
* @fires mc-extras - `{ type: "tile", id }`.
*/
var McExtrasTracks = class extends ExtrasElement {
	static styles = [ThemeStyles, McExtrasTracksStyles];
	static properties = {
		tracks: { attribute: false },
		empty: { type: String }
	};
	constructor() {
		super();
		this.tracks = [];
		this.empty = "";
		new FeatureRelay(this, EXTRAS_FEATURE);
	}
	/** The scrolling element: the stick moves it, and a focused row scrolls into view in it. */
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	render() {
		if (this.tracks.length === 0) return this.empty ? b`<mc-empty-state message=${this.empty}></mc-empty-state>` : A;
		return b`<div class="scroller">
      ${c(this.tracks, (track) => track.id, (track) => b`<mc-track-row
            .stop=${`tile:${track.id}`}
            .action=${{
			type: "tile",
			id: track.id
		}}
            .heading=${track.row.title}
            .where=${track.row.detail}
            .mark=${track.row.leading}
            ?playing=${track.row.active}
            ?locked=${!track.row.open}
          ></mc-track-row>`)}
    </div>`;
	}
};
// src/components/extras/mc-extras-tracks/mc-extras-tracks.ts
if (!customElements.get("mc-extras-tracks")) customElements.define("mc-extras-tracks", McExtrasTracks);
// src/views/extras/mc-extras-page/mc-extras-page.styles.ts
/**
* The page: the ink bar over a paper body. Wide, the rail sits beside the doors; stacked (a phone, or a rail too narrow
* to print every tab), the doors take a row over it. The body is the player (Music only) over one scrolling list.
*/
var McExtrasPageStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    background: var(--mc-fill-paper);
    --gutter: 24px;
  }
  :host([phone]) {
    --gutter: 16px;
  }
  mc-top-bar {
    flex: none;
  }
  .nav {
    flex: none;
    display: flex;
    align-items: flex-start;
    flex-direction: row-reverse;
    gap: 12px;
    padding: 12px var(--gutter) 0;
  }
  .nav mc-extras-tabs {
    flex: 1 1 0;
    min-width: 0;
  }
  .nav[data-stacked] {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
    padding-top: 10px;
  }
  .body {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 14px var(--gutter) var(--gutter);
  }
  mc-extras-shelf,
  mc-extras-tracks {
    flex: 1 1 0;
    min-height: 60px;
  }
`;
// src/views/extras/mc-extras-page/mc-extras-page.ts
/**
* # Extras (page)
* The whole Extras screen as one element that only composes: the ink top bar, the two doors and the tab rail (the doors
* over the rail on a phone, beside it on a wide screen), then the tab's body: a shelf of picture tiles, or for Music the
* player over the song rows. The scene mounts it in a `DomRegion`, sets `model` and listens for `mc-extras`.
*
* @element mc-extras-page
* @prop model - `ExtrasPageModel`.
* @prop progress - Reads how far into the song it is (the Music tab's bar).
* @fires mc-extras - `ExtrasEventDetail`, from any section.
*/
var McExtrasPage = class extends i$1 {
	static styles = [ThemeStyles, McExtrasPageStyles];
	static properties = {
		model: { attribute: false },
		progress: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.progress = null;
		this.phone = false;
	}
	willUpdate() {
		this.phone = this.model?.phone ?? false;
	}
	/** The body's scrolling element, the shelf grid or the song list: the stick and paging move it, a tab keeps its place. */
	get scroller() {
		return this.renderRoot.querySelector("mc-extras-shelf")?.scroller ?? this.renderRoot.querySelector("mc-extras-tracks")?.scroller ?? null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-top-bar
        .heading=${m.bar.title}
        .right=${m.bar.right}
        .backLabel=${m.bar.backLabel}
        .backGlyph=${m.bar.backGlyph}
        ?compact=${m.phone}
        @mc-press=${(event) => {
			event.stopPropagation();
			this.dispatchEvent(extrasEvent({ type: "back" }));
		}}
      ></mc-top-bar>
      <div class="nav" ?data-stacked=${m.stackDoors}>
        <mc-extras-doors
          ?stacked=${m.stackDoors}
          .trophiesLabel=${m.doors.trophies}
          .creditsLabel=${m.doors.credits}
        ></mc-extras-doors>
        <mc-extras-tabs
          .tabs=${m.tabs.tabs}
          .selected=${m.tabs.selected}
          .size=${m.tabs.size}
          .hint=${m.tabs.hint}
        ></mc-extras-tabs>
      </div>
      <div class="body">
        ${m.player ? b`<mc-extras-player .model=${m.player} .progress=${this.progress}></mc-extras-player>` : A}
        ${m.shelf ? b`<mc-extras-shelf
                .shape=${m.shelf.shape}
                .tiles=${m.shelf.tiles}
                .empty=${m.shelf.empty}
              ></mc-extras-shelf>` : A}
        ${m.tracks ? b`<mc-extras-tracks .tracks=${m.tracks.tracks} .empty=${m.tracks.empty}></mc-extras-tracks>` : A}
      </div>`;
	}
};
if (!customElements.get("mc-extras-page")) customElements.define("mc-extras-page", McExtrasPage);
// src/view/extras-model.ts
function extrasTabsOf(extras) {
	return EXTRAS_TABS.map((tab) => {
		const { open, total } = extras.countOf(EXTRAS_ENTRIES[tab.id]);
		return {
			id: tab.id,
			label: `${t(`extras.tab.${tab.id}`)} ${open}/${total}`,
			name: t(`extras.tabShort.${tab.id}`)
		};
	});
}
var actionOf = (entry) => entry.content.kind === "issue" || entry.content.kind === "book" || entry.content.kind === "comic" ? t("extras.action.read") : entry.content.kind === "track" ? t("extras.action.play") : t("extras.action.view");
function extrasTilesOf(extras, tab, promosInUse = []) {
	return EXTRAS_ENTRIES[tab].map((entry) => {
		const open = extras.isOpen(entry.unlock);
		const promoSetId = entry.content.kind === "gallery" ? entry.content.promoSetId : void 0;
		return {
			id: entry.id,
			title: entry.title,
			subtitle: entry.subtitle,
			open,
			hint: open ? null : unlockHint(entry.unlock, extras.winsToward(entry.unlock)),
			thumb: entry.thumb,
			action: promoSetId && promosInUse.includes(promoSetId) ? t("extras.action.inUse") : actionOf(entry),
			entry
		};
	});
}
/** "12 of 64 open", across every tab, for the top bar. */
function extrasSummaryOf(extras) {
	let open = 0;
	let total = 0;
	for (const tab of EXTRAS_TABS) {
		const count = extras.countOf(EXTRAS_ENTRIES[tab.id]);
		open += count.open;
		total += count.total;
	}
	return t("extras.summary", {
		open,
		total
	});
}
var PORTRAIT_TABS = /* @__PURE__ */ new Set([
	"heroes",
	"villains",
	"promos"
]);
function tileOf(view, tab) {
	const set = tab === "promos" ? PROMO_SETS.find((one) => `promo:${one.id}` === view.id) : void 0;
	return {
		id: view.id,
		card: {
			src: view.thumb?.url ?? null,
			focusY: PORTRAIT_TABS.has(tab) ? .2 : .4,
			dim: !view.open,
			chip: view.open ? `${view.action} ▸` : t("extras.locked"),
			chipTone: view.open ? "action" : "locked",
			title: view.title,
			detail: view.open ? view.subtitle : view.hint ?? "",
			detailTone: view.open ? "meta" : "alert",
			initial: view.title.charAt(0).toUpperCase()
		},
		...set ? {
			cardId: set.cardId,
			promoSetId: set.id
		} : {}
	};
}
function trackOf(view, playing) {
	const content = view.entry.content;
	const isPlaying = content.kind === "track" && playing === content.track.key;
	return {
		id: view.id,
		row: {
			leading: isPlaying ? "■" : "▶",
			title: view.title,
			detail: view.open ? isPlaying ? t("extras.nowPlaying", { detail: view.subtitle }) : view.subtitle : view.hint ?? "",
			open: view.open,
			active: isPlaying
		}
	};
}
function playerOf(input) {
	const session = appSession();
	const music = session.music;
	const playing = music?.nowPlaying() ?? null;
	const songs = earnedSongsOf(input.extras);
	const shuffle = session.settings.musicShuffle;
	const paused = music?.paused() ?? false;
	const song = playing ? songs.find((one) => one.track.key === playing.key) : void 0;
	const mode = shuffle ? t("music.shuffling") : song ? t("music.repeating") : t("music.screenOwn");
	const earnFirst = songs.length === 0 ? t("music.earnFirst") : void 0;
	return {
		status: playing ? paused ? t("music.paused") : t("music.nowPlaying") : t("music.nothingPlaying"),
		title: playing ? nowPlayingTitleOf(playing).toUpperCase() : null,
		detail: playing ? song ? `${mode} · ${song.where}` : mode : null,
		shuffleLabel: shuffle ? t("music.shuffleOn") : t("music.shuffleOff"),
		nextLabel: t("music.next"),
		pauseLabel: paused ? t("music.play") : t("music.pause"),
		shuffleOn: shuffle,
		paused,
		reason: earnFirst ?? "",
		volume: input.withSlider ? {
			value: input.volume,
			label: `${input.volume}%`,
			stepLabels: ["−", "+"]
		} : null
	};
}
function extrasPageModelOf(input) {
	const { extras, tab, phone } = input;
	const views = extrasTilesOf(extras, tab, appSession().settings.promoArt);
	input.onViews(views);
	const back = phone ? "◂" : t("extras.back");
	const music = tab === "music";
	const playing = appSession().music?.nowPlaying()?.key ?? null;
	return {
		phone,
		stackDoors: phone || input.width < 1400,
		bar: {
			backLabel: back,
			title: t("title.extras"),
			right: extrasSummaryOf(extras),
			backGlyph: input.backGlyph
		},
		doors: {
			trophies: phone ? t("extras.trophies") : `${t("title.trophyRoom")} ▸`,
			credits: t("extras.credits")
		},
		tabs: {
			tabs: extrasTabsOf(extras).map((one) => ({
				id: one.id,
				label: phone ? one.name : one.label
			})),
			selected: tab,
			size: 0,
			hint: input.tabsHint
		},
		player: music ? playerOf(input) : null,
		shelf: music ? null : {
			shape: tab === "promos" ? "card" : PORTRAIT_TABS.has(tab) ? "portrait" : "landscape",
			tiles: views.map((view) => tileOf(view, tab)),
			empty: t("extras.empty")
		},
		tracks: music ? {
			tracks: views.map((view) => trackOf(view, playing)),
			empty: t("extras.empty")
		} : null
	};
}
// src/scenes/extras.ts
/**
* Extras: the comics, rulebooks, artwork, promo cards, hero and villain files and the soundtrack, reached from Title.
* Eight tabs (Stories, Side Stories, Rulebooks, Heroes, Villains, Artwork, Promo Cards, Music), each a shelf of tiles; a
* locked tile shows its picture as a gray ghost and says what opens it, an open one reads, views or plays.
*
* What is open is `progression/extras.ts`'s (read through `extras()`, refreshed from storage when the screen opens);
* the tabs and tiles are `view/extras-model.ts`'s. This scene mounts the screen and routes a tap:
*
* - **Stories** start the campaign opener with no run behind it (`CampaignOpenerData`'s Extras read), which comes
*   back here to the same tab.
* - **Rulebooks** open the reader (`scenes/extras-reader.ts`): the book as plain text, with links to its PDFs.
* - **Side Stories** open the side-story reader (`scenes/side-story-reader.ts`): the comic beat by beat.
* - **Heroes, Villains, Artwork, Promo Cards** open the viewer overlay (`scenes/extras-viewer.ts`) over this screen.
*   A promo card's viewer is where it is picked for use, and it tells this scene to redraw (`PROMO_CHANGED`).
* - **Music** plays the song through the music controller's jukebox, until Title (or any other screen) asks for its
*   own music again. With shuffle on (#191) the shuffle carries on from it instead.
*
* **The whole screen is one page element**, `mc-extras-page` (`views/extras/`): the top bar, the two doors, the tab rail
* and the tab's body (a shelf of picture tiles, or the player over the song rows), composed from `components/extras/`.
* This scene only sets its model (`scenes/extras/page-model.ts`) and handles its `mc-extras` events. It keeps the focus
* route (the page's `data-stop` parts, read by `dom/element-stops.ts`), the card hover popover over the promo tiles
* (`dom/card-events.ts`), the shelf's scroll per tab, navigation and the music controller's wiring.
*/
/** Emitted on this scene by the viewer when a promo card is picked or dropped. */
var PROMO_CHANGED = "promo-changed";
/** How far a page (Page Up / Down, a shoulder button) scrolls, as a share of the list's height. */
var PAGE = .9;
/** The heights the glyphs hung on Back and under the rail are drawn for. */
var BACK_HEIGHT = 44;
var TAB_HINT_HEIGHT = 16;
var ExtrasScene = class extends __webpack_exports__default.Scene {
	#render = new SceneRender(() => this.#alive);
	#tab = "stories";
	/** One scroll position per tab, kept across visits (Phaser reuses this scene instance). */
	#scrolls = /* @__PURE__ */ new Map();
	/** The tab the page is showing now, to tell a new tab (read from its own scroll) from a redraw (kept). */
	#shownTab = null;
	#route = null;
	#redrawQueued = false;
	/** Between `create` and shutdown. Not `sys.isActive()`, which is still false while `create` itself draws. */
	#alive = false;
	#leaving = false;
	#unsubscribe = null;
	#hover = null;
	#cardUi = null;
	/** The promo set whose tile the mouse is over: the hover popover shows that set's own picture. */
	#promoUnder = null;
	#page = null;
	#glyphs;
	/** Ends the subscription to the shared music volume. */
	#volume = null;
	/** The tiles drawn now, for a tap by id. */
	#views = /* @__PURE__ */ new Map();
	#unbind = null;
	#drawn = 0;
	constructor() {
		super(SCENES.extras);
	}
	create(data = {}) {
		this.#render.reopen();
		this.#tab = data.tab ?? this.#tab;
		this.#redrawQueued = false;
		this.#alive = true;
		this.#leaving = false;
		this.#page = null;
		this.#shownTab = null;
		this.#promoUnder = null;
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		this.scale.on("resize", this.#compose, this);
		const offLanguage = onLanguageChange(() => {
			if (this.#alive) this.#compose();
		});
		this.#glyphs = new ControlGlyphs(this, () => this.#compose());
		this.#volume = musicVolume.subscribe(() => this.#requestRedraw());
		this.#route = new FocusRoute(this, {
			ring: domFocusRing,
			blocked: () => this.scene.isActive(SCENES.extrasViewer),
			onCancel: () => this.#back(),
			onTab: (direction) => this.#stepTab(direction),
			onPage: (direction) => {
				const scroller = this.#page?.element.scroller;
				scroller?.scrollBy({ top: direction * scroller.clientHeight * PAGE });
			},
			onScroll: (_dx, dy) => this.#page?.element.scroller?.scrollBy({ top: dy })
		});
		this.#unsubscribe = appSession().music?.onTrackStart(() => this.#requestRedraw()) ?? null;
		resetHoverCards(this);
		this.events.on(PROMO_CHANGED, this.#requestRedraw, this);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#render.close();
			this.#alive = false;
			this.#scrolls.set(this.#tab, this.#page?.element.scroller?.scrollTop ?? this.#scrolls.get(this.#tab) ?? 0);
			this.#cardUi?.destroy();
			this.#cardUi = null;
			this.#hover = null;
			this.#unbind?.();
			this.#unbind = null;
			this.events.off(PROMO_CHANGED, this.#requestRedraw, this);
			this.scale.off("resize", this.#compose, this);
			offLanguage();
			this.#unsubscribe?.();
			this.#unsubscribe = null;
			this.#volume?.close();
			this.#volume = null;
			this.#glyphs.dispose();
			this.#page = null;
		});
		this.#mount();
		this.#compose();
		fadeScreenIn(this);
		const shown = extras();
		holdScreenFor(this, refreshUnlocks().catch(() => false).then((changed) => {
			if (!changed && extras() === shown) return;
			this.#compose();
		}));
	}
	/** Mounts the page once, so the shelf's scroll survives a redraw, and wires what it says and what hovers over it. */
	#mount() {
		const { width, height } = this.scale.gameSize;
		const mounted = mountElement(this, "mc-extras-page", {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#page = mounted;
		const { element, region } = mounted;
		element.addEventListener("mc-extras", (event) => this.#heard(event.detail));
		this.#unbind = bindStopFocus(element, (key) => this.#route?.focusKey(key));
		element.progress = () => appSession().music?.progress() ?? null;
		element.addEventListener("mc-card-hover", (event) => {
			const target = event.composedPath()[0];
			this.#promoUnder = target instanceof HTMLElement ? target.dataset.promoSet || null : null;
		});
		element.addEventListener("mc-card-hover-end", () => this.#promoUnder = null);
		this.#cardUi = bindRegionCards(this, region, {
			area: (pointer) => this.scene.isActive(SCENES.extrasViewer) ? null : screenHoverArea(this, pointer),
			cardIds: (hovered) => this.#hoverCards(hovered)
		});
		this.#hover = this.#cardUi.hover;
	}
	/** The hovered promo tile, with that promo set's own picture. */
	#hoverCards(hovered) {
		const found = /* @__PURE__ */ new Map();
		const set = this.#promoUnder ? PROMO_SETS.find((one) => one.id === this.#promoUnder) : void 0;
		for (const [slot, rect] of hovered) found.set(slot, set ? {
			...rect,
			art: promoFaceArt(set, set.faces[0])
		} : rect);
		return found;
	}
	/** The page said something (a tap, or the focus route's click on a stop). */
	#heard(detail) {
		if (this.#leaving) return;
		switch (detail.type) {
			case "back": return this.#back();
			case "door": return this.#go(detail.id === "trophies" ? SCENES.trophyRoom : SCENES.credits);
			case "tab": return this.#select(detail.id);
			case "tile": {
				const view = this.#views.get(detail.id);
				if (view) this.#activate(view);
				return;
			}
			case "player": return this.#player(detail.action);
			case "volume":
				this.#volume?.slide(detail.share, detail.commit);
				return;
			case "volume-step":
				this.#volume?.step(detail.direction);
				return;
		}
	}
	/** Leaves for another screen, once. */
	#go(key, data) {
		this.#leaving = true;
		this.scale.off("resize", this.#compose, this);
		goToScreen(this, key, data);
	}
	#back() {
		this.#go(SCENES.title);
	}
	/** Shuffle, Next and Pause on the Music tab's player. */
	#player(action) {
		const session = appSession();
		const music = session.music;
		if (action === "pause") {
			if (!music) return;
			if (music.paused()) music.resume();
			else music.pause();
		} else if (action === "next") music?.next();
		else {
			const next = {
				...session.settings,
				musicShuffle: !session.settings.musicShuffle
			};
			music?.syncSettings(next);
			session.settings = next;
		}
		this.#compose();
	}
	#select(tab) {
		if (tab === this.#tab) return;
		this.#scrolls.set(this.#tab, this.#page?.element.scroller?.scrollTop ?? 0);
		this.#tab = tab;
		this.#compose();
	}
	/** LB / RB: the previous or next tab, stopping at the ends like the tab strip itself. */
	#stepTab(direction) {
		const at = EXTRAS_TABS.findIndex((tab) => tab.id === this.#tab);
		const next = EXTRAS_TABS[at + direction];
		if (next) {
			this.#select(next.id);
			this.#route?.focusKey(`tab:${next.id}`);
		}
	}
	/** A picture or a song arriving redraws once, however many arrive in the same frame. */
	#requestRedraw() {
		if (this.#redrawQueued || !this.#alive) return;
		this.#redrawQueued = true;
		this.time.delayedCall(0, () => {
			this.#redrawQueued = false;
			this.#compose();
		});
	}
	#activate(tile) {
		if (!tile.open || this.scene.isActive(SCENES.extrasViewer)) return;
		const content = tile.entry.content;
		if (content.kind === "issue") {
			this.#go(SCENES.campaignOpener, {
				campaignId: content.campaignId,
				nodeId: content.nodeId,
				returnTo: {
					key: SCENES.extras,
					data: { tab: "stories" }
				}
			});
			return;
		}
		if (content.kind === "comic") {
			this.#go(SCENES.sideStoryReader, { storyId: content.storyId });
			return;
		}
		if (content.kind === "book") {
			this.#go(SCENES.extrasReader, { bookId: content.bookId });
			return;
		}
		if (content.kind === "track") {
			const music = appSession().music;
			if (music?.jukeboxKey() === content.track.key) {
				if (appSession().settings.musicShuffle) music.next();
				else music.playTitle();
			} else music?.playTrack(content.track);
			this.#compose();
			return;
		}
		this.scene.launch(SCENES.extrasViewer, { entryId: tile.id });
	}
	/** Sets the page from what is open, then, once it has rendered, hands the route its stops. */
	#compose() {
		const mounted = this.#page;
		if (!this.#alive || this.#leaving || !mounted) return;
		const { width, height, phone } = campaignFrame(this);
		this.#glyphs.reset();
		const backGlyph = hintGlyphOf(this.#glyphs.glyph("back", ["cancel"], "ink", BACK_HEIGHT));
		const tabsHint = this.#glyphs.glyph("tab-step", ["zonePrevious", "zoneNext"], "paper", TAB_HINT_HEIGHT);
		this.#glyphs.settled();
		resetHoverCards(this);
		mounted.region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		mounted.element.model = extrasPageModelOf({
			extras: extras(),
			tab: this.#tab,
			width,
			phone,
			withSlider: hasDesktopWindow() || formFactorFor(width, height) === "desktop",
			volume: musicVolume.value,
			backGlyph,
			tabsHint,
			onViews: (views) => this.#views = new Map(views.map((view) => [view.id, view]))
		});
		const draw = ++this.#drawn;
		this.#render.render(mounted.element, () => draw === this.#drawn && this.#alive && this.#wire(mounted));
	}
	/** After a render: the tab's scroll, the route's stops and the hover's cards. */
	#wire({ element, region }) {
		if (this.#shownTab !== this.#tab) {
			const scroller = element.scroller;
			if (scroller) scroller.scrollTop = this.#scrolls.get(this.#tab) ?? 0;
			this.#shownTab = this.#tab;
		}
		const collected = focusStopsOf(element, (target) => region.rectOf(target));
		const stops = /* @__PURE__ */ new Map();
		for (const [key, stop] of collected) stops.set(/^(volume-|shuffle$|next$|pause$)/.test(key) ? `player:${key}` : key, stop);
		const keys = [...stops.keys()];
		this.#route?.set([
			"back",
			"trophies",
			"credits",
			...EXTRAS_TABS.map((tab) => `tab:${tab.id}`),
			...keys.filter((key) => key.startsWith("player:")),
			...keys.filter((key) => key.startsWith("tile:"))
		].filter((key) => stops.has(key)), stops);
		this.#hover?.onDraw();
	}
};
export { PROMO_CHANGED as n, ExtrasScene as t };
