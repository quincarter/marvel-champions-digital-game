import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { c as storyFor, r as crewLineForSeat } from "./story-BYbBQe1z.js";
import { n as campaignService, t as appSession } from "./session-DZB5jeGQ.js";
import { _ as signal } from "./tokens-73oS1jOt.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { a as requestScreenAsync, n as fadeScreenIn } from "./transitions-BhnwY3dE.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i } from "./dom-ring-DIjOu6gq.js";
import "./mc-campaign-status-8eNFsZki.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import "./mc-briefing-speech-bubble-Dzie7TKZ.js";
import "./mc-page-crop-CK3aZ4B6.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { n as BriefingHints, t as CampaignHost } from "./campaign-host-mB1wiS-j.js";
import { t as campaignCardsById } from "./campaign-pool-Ddw6KGNO.js";
import { a as campaignFrame, f as villainPicture, o as campaignPagePicture } from "./campaign-chrome-CWcGWpa0.js";
import { t as cardDisplayName } from "./hero-names-Ca-JpI-O.js";
import { i as sourcePicture, r as heroFace } from "./pictures-Bft3GQmN.js";
import { t as campaignStartTarget } from "./start-route-Cnh-V6vY.js";
import { t as LOADING } from "./status-CRCWrZrg.js";
// src/components/finale/finale.types.ts
/**
* What the Finale page says to the scene: one `mc-finale` event whose `detail` is a `FinaleEvent` (the feature's own events share one name,
* `packages/ui/ARCHITECTURE.md`; it is in `GUARDED_EVENTS`, `dom/dom-region.ts`). `primary` is the big button (Expert campaign, or Back to the
* saga), `reread` the outline button under it, `page` the lettered finale page (read it in the comic reader), `back` leaves for the Saga from a
* failed load, `retry` tries it again.
*/
var FINALE_EVENT = "mc-finale";
// src/view/campaign-finale-model.ts
/** MC10's own two stat boxes — the historical default for a box that declares no `finale.stats` of its own. */
var DEFAULT_FINALE_STATS = [{
	kind: "rewinds",
	label: "Rewinds"
}, {
	kind: "cardListTotal",
	label: "Allies freed",
	field: "rescuedAllies"
}];
function statValueOf(spec, record) {
	switch (spec.kind) {
		case "rewinds": return String(record.history.filter((entry) => entry.outcome === "lost").length);
		case "cardListTotal": {
			let total = 0;
			for (const seat of record.seats) {
				const value = seat.fields[spec.field];
				if (value?.kind === "cardList") total += value.cardIds.length;
			}
			return String(total);
		}
		case "numberTotal": {
			let total = 0;
			for (const seat of record.seats) {
				const value = seat.fields[spec.field];
				if (value?.kind === "number") total += value.value;
			}
			return String(total);
		}
		case "sharedNumber": {
			const value = record.shared[spec.field];
			return String(value?.kind === "number" ? value.value : 0);
		}
	}
}
function finaleViewOf(definition, record, statSpecs = DEFAULT_FINALE_STATS) {
	const issuesTotal = definition.graph.nodes.length;
	return {
		issuesCompleted: Object.values(record.position.resolved).filter((mark) => mark === "completed").length,
		issuesTotal,
		stats: statSpecs.map((spec) => ({
			label: spec.label,
			value: statValueOf(spec, record)
		})),
		alreadyExpert: alreadyExpertOf(record)
	};
}
/** Whether the finished run was already the Expert Campaign (`CampaignModeRef.expertCampaign`). */
function alreadyExpertOf(record) {
	return record.modes.campaign?.expertCampaign === true;
}
/** One hero line per seat, in seat order; a roster longer than the written lines reuses the last one (design's own rule). */
function finaleHeroLineFor(heroLines, seatIndex) {
	return heroLines[Math.min(seatIndex, heroLines.length - 1)] ?? "";
}
/**
* The finale's own full comic-page spread (`CampaignStory.finale.page`), cover-fit like `RunPageCrop`: the whole
* page as the crop target (unlike an issue's crop, which unions just its own `comicBeats`) since the finale reads
* as one full-bleed splash, not a panel-by-panel guided read. Null for a box with no `finale.page` (MC10) or a
* page name that doesn't match any of the box's `pages`.
*/
function finaleSpreadCropFor(story) {
	const pageFile = story?.finale.page;
	if (!pageFile || !story?.pages) return null;
	const page = story.pages.find((candidate) => candidate.file === pageFile);
	if (!page) return null;
	return {
		file: page.file,
		width: page.width,
		height: page.height,
		rect: {
			x: 0,
			y: 0,
			w: page.width,
			h: page.height
		},
		beats: page.beats.map((beat) => beat.panel)
	};
}
// src/components/finale/finale.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against FinaleEvent). */
var FINALE_FEATURE = defineFeature(FINALE_EVENT, {
	back: {},
	retry: {},
	reread: {},
	primary: {},
	page: {}
});
// src/components/finale/mc-finale-copy/mc-finale-copy.styles.ts
var McFinaleCopyStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    gap: 20px;
    min-width: 0;
    color: var(--mc-text-ink-on-hue);
  }
  .caption {
    margin: 0 0 -4px;
    padding: 10px 12px;
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    border: 3px solid var(--mc-line-ink);
    font-style: italic;
    font-weight: 700;
    font-size: 12px;
    line-height: 1.3;
  }
  h1 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 64px;
    line-height: 0.88;
    white-space: pre-line;
    overflow-wrap: anywhere;
  }
  :host([phone]) h1 {
    font-size: 44px;
  }
  .stats {
    display: flex;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .stats li {
    flex: 1 1 0;
    min-width: 0;
    box-sizing: border-box;
    min-height: 66px;
    padding: 8px 10px;
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    border: 2px solid var(--mc-line-ink);
  }
  .label {
    display: block;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 1px;
    opacity: 0.6;
  }
  .value {
    display: block;
    font-family: var(--mc-font-display);
    font-size: 26px;
    line-height: 1.1;
    overflow-wrap: anywhere;
  }
  .primary {
    height: 54px;
    margin-bottom: -10px;
    --mc-button-size: 17px;
  }
  .reread {
    all: unset;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 48px;
    cursor: pointer;
    border: 2px solid var(--mc-line-ink-on-hue, currentColor);
    font-family: var(--mc-font-display);
    font-size: 17px;
    letter-spacing: 0.5px;
    color: var(--mc-text-ink-on-hue);
  }
  .reread:hover {
    background: color-mix(in srgb, currentColor 10%, transparent);
  }
  .reread:focus-visible {
    outline: 3px solid var(--mc-line-red);
    outline-offset: 2px;
  }
`;
// src/components/finale/mc-finale-copy/McFinaleCopy.ts
/**
* # Finale copy
* The words and buttons of the finale, bottom-aligned in their column: the caption in a paper box (the plain grid only), the headline in
* Bangers one word to a line, the stat boxes (Issues first, then the box's own), the big button (Expert campaign, or Back to the saga) and
* the outline button under it that reads the run again. Both buttons are focus stops (`primary`, `reread`).
*
* @element mc-finale-copy
* @prop model - `FinaleCopyModel`.
* @attr phone - Smaller headline.
* @fires mc-finale - `FinaleEvent`.
*/
var McFinaleCopy = class extends i$1 {
	static styles = [ThemeStyles, McFinaleCopyStyles];
	static properties = {
		model: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		}
	};
	#relay = new FeatureRelay(this, FINALE_FEATURE);
	constructor() {
		super();
		this.model = null;
		this.phone = false;
	}
	#say(type) {
		return (event) => {
			event.stopPropagation();
			this.#relay.say({ type });
		};
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`${m.caption ? b`<p class="caption">${m.caption.toLocaleUpperCase()}</p>` : A}
      <h1>${m.headline.split(" ").join("\n")}</h1>
      <ul class="stats">
        ${c(m.stats, (stat) => stat.label, (stat) => b`<li>
              <span class="label">${stat.label.toLocaleUpperCase()}</span>
              <span class="value">${stat.value}</span>
            </li>`)}
      </ul>
      <mc-hint-button
        class="primary"
        kind="primary"
        display
        data-stop="primary"
        .label=${m.primary.label.toLocaleUpperCase()}
        .glyph=${m.primary.glyph}
        @mc-press=${this.#say("primary")}
      ></mc-hint-button>
      <button type="button" class="reread" data-stop="reread" @click=${this.#say("reread")}>
        ${m.reread.toLocaleUpperCase()}
      </button>`;
	}
};
// src/components/finale/mc-finale-copy/mc-finale-copy.ts
if (!customElements.get("mc-finale-copy")) customElements.define("mc-finale-copy", McFinaleCopy);
// src/components/finale/mc-finale-grid/mc-finale-grid.styles.ts
var McFinaleGridStyles = i`
  :host {
    display: grid;
    grid-template-columns: 58fr 42fr;
    gap: 8px;
    min-width: 0;
    min-height: 0;
  }
  .panel {
    position: relative;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    border: 3px solid var(--mc-line-ink-on-hue, #1c1a17);
    background: var(--mc-fill-ink);
  }
  mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .heroes {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-height: 0;
  }
  .hero {
    flex: 1 1 0;
  }
  .bubble {
    position: absolute;
    left: 8px;
    max-width: min(320px, calc(100% - 16px));
  }
  .bubble.top {
    top: 8px;
  }
  .bubble.low {
    bottom: 8px;
    max-width: min(260px, calc(100% - 16px));
  }
  .sfx {
    position: absolute;
    left: 12px;
    bottom: 12px;
    transform: rotate(-8deg);
    transform-origin: left bottom;
    font-family: var(--mc-font-display);
    font-size: 60px;
    line-height: 1;
    color: var(--mc-fill-red);
    -webkit-text-stroke: 5px var(--mc-fill-paper);
    paint-order: stroke fill;
  }
`;
// src/components/finale/mc-finale-grid/McFinaleGrid.ts
/**
* # Finale comic grid
* The finale's comic grid, ruled in ink on the yellow page: a tall villain panel on the left (their line in a bubble at the top and the
* lettered sound effect, big, tilted and outlined, across its foot) and one hero panel per seat stacked on the right, each with its own
* line. However many seats the run had, the hero column simply stacks them.
*
* @element mc-finale-grid
* @prop model - `FinaleGridModel`.
*/
var McFinaleGrid = class extends i$1 {
	static styles = [ThemeStyles, McFinaleGridStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	#panel(panel, bubbleAtTop) {
		return b`${panel.picture ? b`<mc-picture-tile
            .picture=${{
			...panel.picture,
			cover: {
				x: .5,
				y: panel.focusY,
				centered: true
			}
		}}
            .frame=${0}
            ground="ink"
          ></mc-picture-tile>` : A}
    ${panel.line ? b`<mc-briefing-speech-bubble
            class=${bubbleAtTop ? "bubble top" : "bubble low"}
            text=${panel.line}
            speaker=${panel.speaker}
          ></mc-briefing-speech-bubble>` : A}`;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="villain panel">
        ${this.#panel(m.villain, true)}
        ${m.villain.sfx ? b`<span class="sfx">${m.villain.sfx.toLocaleUpperCase()}</span>` : A}
      </div>
      <div class="heroes">
        ${c(m.heroes, (hero) => hero.key, (hero) => b`<div class="hero panel">${this.#panel(hero, false)}</div>`)}
      </div>`;
	}
};
// src/components/finale/mc-finale-grid/mc-finale-grid.ts
if (!customElements.get("mc-finale-grid")) customElements.define("mc-finale-grid", McFinaleGrid);
// src/views/finale/mc-finale-page/mc-finale-page.styles.ts
/**
* The page: the yellow ground with an ink dot grid, and the body: the comic grid (58.5% of the width) beside the copy column, or a page spread
* full-bleed over the copy band; a phone stacks the parts and the body scrolls.
*/
var McFinalePageStyles = i`
  :host {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background-color: var(--mc-fill-caution);
    background-image: radial-gradient(color-mix(in srgb, var(--mc-fill-ink) 18%, transparent) 1px, transparent 1.5px);
    background-size: 10px 10px;
    background-position: 6px 6px;
    color: var(--mc-text-ink-on-hue);
  }
  .body {
    box-sizing: border-box;
    height: 100%;
    display: grid;
    grid-template-columns: 58.5fr 41.5fr;
    column-gap: 24px;
    padding: 24px;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  :host([phone]) .body {
    display: flex;
    flex-direction: column;
    gap: 24px;
  }
  .grid {
    min-height: 0;
  }
  :host([phone]) .grid {
    flex: none;
    height: 42vh;
    min-height: 260px;
  }
  .copy {
    min-height: 0;
  }
  :host([spread]) .body {
    display: flex;
    flex-direction: column;
    padding: 0 0 24px;
    gap: 0;
  }
  :host([spread]) .copy {
    flex: none;
    padding: 24px 24px 0;
  }
  .spread {
    all: unset;
    box-sizing: border-box;
    position: relative;
    display: block;
    flex: 1 1 0;
    min-height: 160px;
    overflow: hidden;
    border: 3px solid var(--mc-line-ink-on-hue, #1c1a17);
  }
  .spread mc-page-crop {
    position: absolute;
    inset: 0;
  }
  .bubble {
    position: absolute;
    right: 16px;
    bottom: 16px;
    max-width: min(320px, calc(100% - 32px));
  }
  .spread.lettered {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 12px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    cursor: pointer;
  }
  .spread.lettered:focus-visible {
    outline: 3px solid var(--mc-line-red);
    outline-offset: -6px;
  }
  .page {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
  }
  .page img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
    border: 3px solid var(--mc-line-paper, #f4efe4);
  }
  .hint {
    flex: none;
    font-weight: 800;
    font-size: var(--mc-small-11);
    letter-spacing: 1px;
  }
`;
// src/views/finale/mc-finale-page/mc-finale-page.ts
/**
* # Campaign Finale (page)
* The campaign's last page, on the yellow with its ink dot grid, as one element that only composes. A plain box shows the comic grid
* (`mc-finale-grid`) beside the copy column (`mc-finale-copy`); a page-based box shows its finale page full-bleed across the top (cropped to
* fill under the lead hero's bubble, or a lettered page fitted whole that opens the comic reader when pressed) and the copy band under it.
* A phone stacks the parts and scrolls. While the run loads, or when it cannot be read, one message with Try again and Back to the saga takes
* their place. The scene mounts it in a `DomRegion`, sets `model`, and listens for `mc-finale` (a `FinaleEvent`); every control is a `data-stop`.
*
* @element mc-finale-page
* @prop model - `FinalePageModel`.
* @attr phone - Set from the model: stacked, scrolling.
* @attr spread - Set from the model: a page spread instead of the grid.
* @fires mc-finale - `FinaleEvent`.
*/
var McFinalePage = class extends i$1 {
	static styles = [ThemeStyles, McFinalePageStyles];
	static properties = {
		model: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		},
		spread: {
			type: Boolean,
			reflect: true
		}
	};
	#relay = new FeatureRelay(this, FINALE_FEATURE);
	constructor() {
		super();
		this.model = null;
		this.phone = false;
		this.spread = false;
	}
	/** The scroller the stick and the page keys move. */
	get scroller() {
		return this.renderRoot.querySelector(".body");
	}
	willUpdate() {
		this.phone = this.model?.phone ?? false;
		this.spread = this.model?.spread != null;
	}
	#say(type) {
		return (event) => {
			event.stopPropagation();
			this.#relay.say({ type });
		};
	}
	#spread(spread) {
		if (spread.kind === "lettered") return b`<button type="button" class="spread lettered" data-stop="page" @click=${this.#say("page")}>
        <span class="page">
          <img alt=${spread.label} src=${spread.src} />
        </span>
        <span class="hint">${spread.hint.toLocaleUpperCase()}</span>
      </button>`;
		return b`<div class="spread">
      <mc-page-crop .src=${spread.src} .crop=${spread.crop}></mc-page-crop>
      ${spread.bubble && spread.bubble.line ? b`<mc-briefing-speech-bubble
              class="bubble"
              text=${spread.bubble.line}
              speaker=${spread.bubble.speaker}
            ></mc-briefing-speech-bubble>` : A}
    </div>`;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="body">
      ${m.status ? b`<mc-campaign-status
              kind=${m.status.busy ? "loading" : "error"}
              .message=${m.status.message}
              .retryLabel=${m.status.retryLabel ?? ""}
              .backLabel=${m.status.backLabel}
              @mc-campaign-retry=${this.#say("retry")}
              @mc-campaign-back=${this.#say("back")}
            ></mc-campaign-status>` : b`${m.spread ? this.#spread(m.spread) : b`<mc-finale-grid class="grid" .model=${m.grid}></mc-finale-grid>`}
              <mc-finale-copy class="copy" ?phone=${m.phone} .model=${m.copy}></mc-finale-copy>`}
    </div>`;
	}
};
if (!customElements.get("mc-finale-page")) customElements.define("mc-finale-page", McFinalePage);
// src/scenes/campaign/finale/page-model.ts
var seatHeroName = (id) => {
	const card = campaignCardsById().get(id);
	return card ? cardDisplayName(card) : "";
};
function finalePageModelOf(input) {
	const { scene, record, view, status } = input;
	const frame = campaignFrame(scene);
	if (status || !record || !view) {
		const state = status ?? { kind: "loading" };
		return {
			phone: frame.phone,
			status: {
				message: state.kind === "loading" ? t("campaignStatus.loading") : state.message,
				busy: state.kind === "loading",
				retryLabel: state.kind === "error" && state.retry ? t("campaignStatus.retry") : null,
				backLabel: t("finale.primary.saga").replace(/\s*▸$/, "")
			},
			grid: null,
			spread: null,
			copy: null
		};
	}
	const campaignId = record.campaignId;
	const fullStory = storyFor(campaignId);
	const story = fullStory?.finale ?? null;
	const pageCrop = finaleSpreadCropFor(fullStory);
	const pageSrc = pageCrop ? sourcePicture(input.leases, campaignPagePicture(campaignId, pageCrop.file))?.src ?? "" : "";
	let spread = null;
	let grid = null;
	if (pageCrop) {
		if (story?.comicBeats) spread = {
			kind: "lettered",
			src: pageSrc,
			crop: pageCrop,
			hint: t("finale.tap"),
			label: t("finale.pageName")
		};
		else {
			const seat = record.seats[0];
			const rosterIds = record.seats.map((s) => s.identityCardId);
			const resolved = story?.crewLines ? crewLineForSeat(story.crewLines, 0, rosterIds) : null;
			const line = resolved?.text ?? (!story?.crewLines && story ? finaleHeroLineFor(story.heroLines, 0) : "");
			const speaker = resolved ? resolved.speaker.kind === "hero" || resolved.speaker.kind === "npc" ? resolved.speaker.name : "" : seat ? seatHeroName(seat.identityCardId) : "";
			spread = {
				kind: "crop",
				src: pageSrc,
				crop: pageCrop,
				bubble: seat && line ? {
					key: "lead",
					picture: null,
					line,
					speaker,
					focusY: .2
				} : null
			};
		}
	} else {
		const heroes = record.seats.map((seat, index) => ({
			key: `seat:${seat.seatNumber}`,
			picture: heroFace(input.leases, seat.identityCardId),
			line: story ? finaleHeroLineFor(story.heroLines, index) : "",
			speaker: "",
			focusY: .1
		}));
		grid = {
			villain: {
				key: "villain",
				picture: sourcePicture(input.leases, villainPicture(input.lastNodeId), {
					x: .5,
					y: .2,
					centered: true
				}),
				line: story?.villainLine ?? "",
				speaker: "",
				focusY: .2,
				sfx: story?.sfx ?? ""
			},
			heroes
		};
	}
	return {
		phone: frame.phone,
		status: null,
		grid,
		spread,
		copy: {
			caption: story && !spread ? story.caption : null,
			headline: story?.headline ?? t("finale.won"),
			stats: [{
				label: t("finale.issues"),
				value: `${view.issuesCompleted}/${view.issuesTotal}`
			}, ...view.stats],
			primary: {
				label: view.alreadyExpert ? t("finale.primary.saga") : t("finale.primary.expert"),
				glyph: input.glyphs.primary
			},
			reread: spread ? t("finale.rereadAll") : t("finale.reread")
		}
	};
}
// src/scenes/campaign/finale.ts
/**
* C11 — Finale: the campaign's own last page (docs/campaign-mode-design.md §10.2). Reached only for a won run
* (`Aftermath`'s `#onFolded` routes here the moment `record.status === "won"`); this screen only reads the
* finished record (`view/campaign-finale-model.ts`) and the box's story (`campaign/story.ts`).
*
* Handles 1, 3 or 4 heroes gracefully: the design's own comic grid is drawn for MC10's two heroes, but the hero
* panel column simply stacks however many seats the run actually had, and `finaleHeroLineFor` reuses the story's
* last written line for a roster longer than the box wrote dialogue for.
*
* The whole screen is one page element over the canvas (`views/finale/mc-finale-page`, mounted by the shared campaign host,
* `shared/campaign-host.ts`), taking one typed model (`finale/page-model.ts`) and raising one typed event, `mc-finale`. This scene is the thin
* owner: the load (latest wins; a missing run or a failure shows a message with Back to the saga and Try again), the focus route and navigation.
* It writes nothing to the run.
*/
var CampaignFinaleScene = class extends __webpack_exports__default.Scene {
	#data;
	#record = null;
	#view = null;
	#lastNodeId = "";
	#status = LOADING;
	#hints = null;
	#host = new CampaignHost(this, {
		tag: "mc-finale-page",
		paint: (page, leases) => {
			page.model = finalePageModelOf({
				scene: this,
				leases,
				record: this.#record,
				view: this.#view,
				lastNodeId: this.#lastNodeId,
				status: this.#status,
				glyphs: { primary: this.#hints?.glyph("confirm") ?? null }
			});
		},
		route: () => ({
			onCancel: () => this.#saga(),
			onScroll: (_dx, dy) => this.#scrollBy(dy),
			onPage: (direction) => this.#scrollBy(direction * 400),
			primary: () => this.#host.stops.has("primary") ? "primary" : this.#host.stops.has("retry") ? "retry" : "status-back"
		})
	});
	constructor() {
		super(SCENES.campaignFinale);
	}
	init(data) {
		this.#data = data;
		this.#record = null;
		this.#view = null;
		this.#status = LOADING;
	}
	create() {
		this.cameras.main.setBackgroundColor(cssOf(signal.caution.hex));
		const host = this.#host;
		host.open();
		this.#hints = new BriefingHints(this, () => host.draw());
		host.own(() => {
			this.#hints?.dispose();
			this.#hints = null;
		});
		host.element.addEventListener(FINALE_EVENT, (event) => this.#heard(event.detail));
		host.draw();
		this.#load();
		fadeScreenIn(this);
	}
	#heard(detail) {
		switch (detail.type) {
			case "primary": return this.#onPrimary();
			case "reread": return this.#reread();
			case "page": return this.#readFinalePage();
			case "back": return this.#saga();
			case "retry":
				this.#status = LOADING;
				this.#host.draw();
				this.#load();
				return;
		}
	}
	async #load() {
		const fail = (message, retry) => {
			this.#status = {
				kind: "error",
				message,
				retry
			};
			this.#host.draw();
		};
		const outcome = await this.#host.load("finale", async () => {
			const service = campaignService();
			const record = await service.load(this.#data.runId);
			if (!record) return null;
			const definition = service.definitionFor(record);
			const stats = storyFor(record.campaignId)?.finale.stats;
			return {
				record,
				lastNodeId: definition.graph.nodes.at(-1)?.id ?? "",
				view: stats ? finaleViewOf(definition, record, stats) : finaleViewOf(definition, record)
			};
		});
		if (outcome.status === "stale") return;
		if (outcome.status === "error") return fail(t("finale.failed"), true);
		if (!outcome.value) return fail(t("finale.notFound"), false);
		appSession().music?.playFinale(outcome.value.record.campaignId);
		this.#record = outcome.value.record;
		this.#lastNodeId = outcome.value.lastNodeId;
		this.#view = outcome.value.view;
		this.#status = null;
		this.#host.draw();
	}
	#saga() {
		this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignSaga));
	}
	#onPrimary() {
		const record = this.#record;
		const view = this.#view;
		if (!record || !view) return;
		if (view.alreadyExpert) return this.#saga();
		const target = campaignStartTarget(record.campaignId, true);
		this.#host.navigate(() => requestScreenAsync(this, target.key, target.data));
	}
	/** The plain grid's own "restart the run at The Run screen"; a page-based box rereads through the comic reader from issue #1. */
	#reread() {
		const record = this.#record;
		if (!record) return;
		if (!(finaleSpreadCropFor(storyFor(record.campaignId)) !== null)) {
			this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignRun, { runId: record.id }));
			return;
		}
		const firstNodeId = campaignService().definitionFor(record).graph.nodes[0]?.id;
		if (!firstNodeId) return;
		this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignOpener, {
			runId: record.id,
			nodeId: firstNodeId,
			returnTo: {
				key: SCENES.campaignFinale,
				data: { runId: record.id }
			}
		}));
	}
	/** A lettered finale page: the comic reader, back here once done. */
	#readFinalePage() {
		const record = this.#record;
		if (!record) return;
		this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignOpener, {
			runId: record.id,
			finale: true,
			returnTo: {
				key: SCENES.campaignFinale,
				data: { runId: record.id }
			}
		}));
	}
	#scrollBy(top) {
		if (this.#host.alive) this.#host.element.scroller?.scrollBy({ top });
	}
};
export { CampaignFinaleScene };
