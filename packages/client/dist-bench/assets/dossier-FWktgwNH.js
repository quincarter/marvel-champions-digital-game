import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i, _ as McPress } from "./dom-ring-DIjOu6gq.js";
import { t as scrollerHolding } from "./scroll-target-BJ7C7kYL.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import "./mc-campaign-page-DcZbl1R4.js";
import { t as CampaignTextStyles } from "./mc-campaign-status-8eNFsZki.js";
import { n as heroFaceDisplayName } from "./hero-names-Ca-JpI-O.js";
import { t as campaignCardsById } from "./campaign-pool-Ddw6KGNO.js";
import { c as storyFor } from "./story-BYbBQe1z.js";
import { lt as CAMPAIGN_RECORDS, n as campaignService, t as appSession } from "./session-DZB5jeGQ.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { a as requestScreenAsync, n as fadeScreenIn } from "./transitions-BhnwY3dE.js";
import { n as campaignDossierLog, r as campaignDossierOverview, t as campaignDossierHero } from "./campaign-dossier-model-B8zHFgg3.js";
import { o as lostAtLineOf, r as campaignRunModel } from "./campaign-run-model-Y4qcSKAv.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { n as BriefingHints, t as CampaignHost } from "./campaign-host-mB1wiS-j.js";
import { a as tPlural, i as t } from "./translate-7QrPtBxA.js";
import { a as campaignFrame, f as villainPicture, i as campaignCoverPicture } from "./campaign-chrome-CWcGWpa0.js";
import { i as sourcePicture, r as heroFace, t as cardPicture } from "./pictures-Bft3GQmN.js";
import { t as CARDS_BY_ID } from "./pool-H7vPnMc2.js";
import { t as routeUnfoldedGame } from "./unfolded-game-route-FL3Rm0e7.js";
// src/components/dossier/shared/dossier.styles.ts
/**
* The type every Dossier element shares, from the panel layer's design tokens: the small tracked capitals line, the body face,
* the emphasis line and Bangers. A size that grows on desktop is a `--mc-small-*` custom property.
*/
var DossierTextStyles = [CampaignTextStyles, i`
    :host {
      display: block;
      min-width: 0;
      box-sizing: border-box;
      font-family: var(--mc-font-body);
      color: var(--mc-text-ink);
      --campaign-body-opacity: 0.65;
    }
    *,
    *::before,
    *::after {
      box-sizing: inherit;
    }
    .emph {
      font-weight: 800;
      font-size: var(--mc-small-12);
      line-height: 1.25;
    }
    .note {
      --campaign-body-opacity: 0.55;
    }
  `];
/** A bordered box of rows with a hairline between them, and a badge that says its state in words. */
var DossierBoxStyles = i`
  .box {
    border: 2px solid var(--mc-line-ink);
  }
  .box > * + * {
    border-top: 1px solid color-mix(in srgb, var(--mc-line-ink) 15%, transparent);
  }
  .badge {
    flex: none;
    padding: 3px 8px;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 0.8px;
    line-height: 1.2;
    text-transform: uppercase;
    white-space: nowrap;
    background: var(--mc-fill-spent);
    color: var(--mc-text-ink);
  }
  .badge[data-on] {
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
  }
`;
// src/components/dossier/mc-dossier-hero/mc-dossier-hero.styles.ts
var McDossierHeroStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-height: 0;
  }
  .art {
    position: relative;
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    min-height: 240px;
    max-height: 420px;
    background: var(--mc-fill-void);
    border: 2px solid var(--mc-line-ink);
  }
  mc-card-art {
    flex: 1 1 0;
    min-height: 0;
  }
  .bubble {
    position: absolute;
    top: 10px;
    left: 10px;
    max-width: min(280px, calc(100% - 20px));
    margin: 0;
    padding: 8px 10px;
    font-weight: 800;
    font-style: italic;
    font-size: var(--mc-small-12);
    line-height: 1.3;
    background: var(--mc-fill-card);
    color: var(--mc-text-ink);
    border: 2px solid var(--mc-line-ink);
    box-shadow: 3px 3px 0 var(--mc-fill-red);
  }
  .band {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 6px 10px 8px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .name {
    font-size: 16px;
  }
  .subtitle {
    font-size: var(--mc-small-9);
    opacity: 0.6;
  }
  .boxes {
    display: flex;
    gap: 6px;
  }
  .issue {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    min-height: 44px;
    padding: 4px 2px;
    background: var(--mc-fill-card);
    color: var(--mc-text-ink);
    border: 2px solid var(--mc-line-ink);
  }
  .number {
    font-size: 14px;
  }
  .word {
    font-size: var(--mc-small-9);
    text-align: center;
  }
  .issue[data-state="won"] {
    border-color: var(--mc-line-heal);
  }
  .issue[data-state="won"] .word {
    color: var(--mc-text-heal);
  }
  .issue[data-state="lost"],
  .issue[data-state="next"] {
    border-color: var(--mc-line-red);
  }
  .issue[data-state="lost"] .word,
  .issue[data-state="next"] .word {
    color: var(--mc-text-red);
  }
  .issue[data-state="sealed"] {
    opacity: 0.3;
  }
`;
// src/components/dossier/mc-dossier-hero/McDossierHero.ts
/**
* # Dossier hero
* The Heroes tab's big picture: the hero's art with the hero's own line in a speech bubble, an ink band with the name and "alter ego
* · SEAT #1 · LOCKED FOR THE CAMPAIGN", and under it one box per issue (WON, LOST, NEXT or SEALED, as words as well as a frame).
*
* @element mc-dossier-hero
* @prop model - `DossierHeroModel`.
*/
var McDossierHero = class extends i$1 {
	static styles = [DossierTextStyles, McDossierHeroStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="art">
        <mc-card-art hover-only card-id=${m.cardId} .picture=${m.picture} ground="ink" .frame=${0}></mc-card-art>
        ${m.quote ? b`<p class="bubble">${m.quote}</p>` : A}
        <div class="band">
          <span class="display name">${m.name.toLocaleUpperCase()}</span>
          <span class="label subtitle">${m.subtitle}</span>
        </div>
      </div>
      <div class="boxes">
        ${m.boxes.map((box) => b`<div class="issue" data-state=${box.state}>
              <span class="display number">${box.number}</span>
              <span class="label word">${box.label}</span>
            </div>`)}
      </div>`;
	}
};
// src/components/dossier/mc-dossier-hero/mc-dossier-hero.ts
if (!customElements.get("mc-dossier-hero")) customElements.define("mc-dossier-hero", McDossierHero);
// src/components/dossier/mc-dossier-hero-side/mc-dossier-hero-side.styles.ts
var McDossierHeroSideStyles = i`
  .cards {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 8px;
  }
  .card {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-height: 62px;
    padding: 6px 10px 10px;
    border: 2px solid var(--mc-line-ink);
  }
  .type {
    opacity: 0.55;
  }
  .name {
    font-size: 15px;
    padding-right: 100px;
  }
  .text {
    font-size: var(--mc-small-10);
    opacity: 0.65;
  }
  .tag {
    position: absolute;
    top: 4px;
    right: 6px;
    padding: 2px 6px;
    font-weight: 800;
    font-size: var(--mc-small-8);
    letter-spacing: 0.6px;
    background: var(--mc-fill-cost);
    color: var(--mc-text-ink-on-hue);
  }
  .stats-head {
    display: block;
    margin-top: 16px;
  }
  .stats {
    margin-top: 8px;
    background: var(--mc-fill-parchment);
  }
  .stat {
    display: grid;
    grid-template-columns: 110px 72px minmax(0, 1fr);
    align-items: center;
    column-gap: 10px;
    min-height: 40px;
    padding: 6px 10px;
  }
  .value {
    font-size: 16px;
  }
  .stat-note {
    text-align: right;
    font-size: var(--mc-small-9);
    opacity: 0.5;
  }
`;
// src/components/dossier/mc-dossier-hero-side/McDossierHeroSide.ts
/**
* # Dossier hero side
* The Heroes tab's text column for the chosen seat: the hero's campaign cards (each with its type, its name, its text and, when it
* improves later, an "IMPROVES IN ..." tag) and the stats table as of the current issue, each stat a label, a big value and a note.
*
* @element mc-dossier-hero-side
* @prop model - `DossierHeroModel`.
*/
var McDossierHeroSide = class extends i$1 {
	static styles = [
		DossierTextStyles,
		DossierBoxStyles,
		McDossierHeroSideStyles
	];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-section-heading label=${m.cardsHeading}></mc-section-heading>
      <div class="cards">
        ${m.cards.map((card) => b`<div class="card box-frame">
              <span class="label type">${card.typeLabel}</span>
              <span class="display name">${card.name.toLocaleUpperCase()}</span>
              <span class="body text">${card.text}</span>
              ${card.improves ? b`<span class="tag">${card.improves}</span>` : A}
            </div>`)}
      </div>
      <mc-section-heading class="stats-head" label=${m.statsHeading}></mc-section-heading>
      <div class="box stats">
        ${m.stats.map((stat) => b`<div class="stat">
              <span class="emph">${stat.label}</span>
              <span class="display value">${stat.value}</span>
              <span class="note stat-note">${stat.note}</span>
            </div>`)}
      </div>`;
	}
};
// src/components/dossier/mc-dossier-hero-side/mc-dossier-hero-side.ts
if (!customElements.get("mc-dossier-hero-side")) customElements.define("mc-dossier-hero-side", McDossierHeroSide);
// src/components/dossier/mc-dossier-seat/mc-dossier-seat.styles.ts
var McDossierSeatStyles = i`
  :host {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 56px;
    padding: 6px;
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
    border: 2px solid color-mix(in srgb, var(--mc-line-ink) 40%, transparent);
  }
  :host([selected]) {
    border: 3px solid var(--mc-line-ink);
    padding: 5px;
  }
  mc-card-art {
    flex: none;
    width: 44px;
    height: 44px;
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .name {
    font-size: 14px;
  }
  .seat {
    opacity: 0.55;
    font-size: var(--mc-small-10);
  }
  :host([compact]) {
    justify-content: center;
    min-height: 44px;
    background: var(--mc-fill-paper);
    border: 2px solid var(--mc-line-ink);
  }
  :host([compact][selected]) {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    padding: 6px;
  }
  .label-only {
    font-size: 15px;
  }
  /* The press is the whole control: its words are never the pointer's target (a real pointer on them did not press). */
  .text,
  .label-only {
    pointer-events: none;
  }
`;
// src/components/dossier/mc-dossier-seat/McDossierSeat.ts
/**
* # Dossier seat
* One seat of the Heroes tab: a row with the hero's thumbnail, name and "Seat #2" (a wide screen), or the bare "Seat #2" button
* (`compact`, a phone or an upright tablet). The chosen seat has a heavier frame, an ink fill when compact, and says it is chosen to
* assistive technology (a pressed toggle), so the state is never colour alone.
*
* @element mc-dossier-seat
* @prop model - `DossierSeatSwitchModel`.
* @attr compact - The bare button.
* @fires mc-pressed - `PressDetail` whose `action` is `{ type: "seat", seat }`.
*/
var McDossierSeat = class extends McPress {
	static styles = [DossierTextStyles, McDossierSeatStyles];
	static properties = {
		...McPress.properties,
		model: { attribute: false },
		compact: {
			type: Boolean,
			reflect: true
		},
		selected: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.compact = false;
		this.selected = false;
	}
	semantics() {
		return {
			role: "button",
			pressed: this.selected
		};
	}
	willUpdate(changed) {
		if (!changed.has("model")) return;
		const m = this.model;
		this.stop = m?.stop ?? "";
		this.selected = m?.selected ?? false;
		this.action = m ? {
			type: "seat",
			seat: m.number
		} : null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		if (this.compact) return b`<span class="display label-only">${m.label.toLocaleUpperCase()}</span>`;
		return b`<mc-card-art
        hover-only
        card-id=${m.cardId}
        .picture=${m.picture}
        ground="ink"
        .frame=${1}
      ></mc-card-art>
      <div class="text">
        <span class="display name">${m.name.toLocaleUpperCase()}</span>
        <span class="label seat">${m.label}</span>
      </div>`;
	}
};
// src/components/dossier/mc-dossier-seat/mc-dossier-seat.ts
if (!customElements.get("mc-dossier-seat")) customElements.define("mc-dossier-seat", McDossierSeat);
// src/components/dossier/mc-dossier-heroes/mc-dossier-heroes.styles.ts
var McDossierHeroesStyles = i`
  :host {
    height: 100%;
    display: grid;
    grid-template-columns: 220px 320px minmax(0, 1fr);
    gap: 16px 24px;
    min-height: 0;
  }
  .switch {
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-content: start;
    overflow-y: auto;
  }
  .panel {
    display: contents;
  }
  .art,
  .side {
    min-width: 0;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .art mc-dossier-hero {
    min-height: 100%;
  }
  :host([stacked]) {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  :host([stacked]) .switch {
    flex: none;
    flex-direction: row;
    overflow: visible;
  }
  :host([stacked]) .switch > * {
    flex: 1 1 0;
  }
  :host([stacked]) .panel {
    display: flex;
    flex-direction: column;
    flex: 1 1 0;
    gap: 20px;
    min-height: 0;
    width: 100%;
    max-width: 720px;
    margin: 0 auto;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  :host([stacked]) .art,
  :host([stacked]) .side {
    flex: none;
    overflow: visible;
  }
  :host([stacked]) .art mc-dossier-hero {
    min-height: 0;
  }
`;
// src/components/dossier/mc-dossier-heroes/McDossierHeroes.ts
/**
* # Dossier heroes
* The Heroes tab. Wide: the seat list, the hero's picture with its issue boxes, and the campaign cards and stats side by side,
* each column scrolling on its own. Stacked (a phone or an upright tablet): the seat switcher stays put and the hero's panel scrolls
* beneath it, so nothing runs under the action bar.
*
* @element mc-dossier-heroes
* @prop model - `DossierHeroesModel`.
* @attr stacked - One column.
*/
var McDossierHeroes = class extends i$1 {
	static styles = [DossierTextStyles, McDossierHeroesStyles];
	static properties = {
		model: { attribute: false },
		stacked: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.stacked = false;
	}
	/** The scroller the stick and the page keys move: the stacked panel, else the first column. */
	get scroller() {
		return this.renderRoot.querySelector(this.stacked ? ".panel" : ".side");
	}
	/** The columns that scroll on their own, outermost first: a page key acts on the one the focus is in (`dom/scroll-target.ts`). */
	get scrollers() {
		return [...this.renderRoot.querySelectorAll(".panel, .art, .side")].filter((scroller) => getComputedStyle(scroller).display !== "contents");
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="switch">
        ${c(m.seats, (seat) => seat.number, (seat) => b`<mc-dossier-seat ?compact=${this.stacked} .model=${seat}></mc-dossier-seat>`)}
      </div>
      ${m.hero ? b`<div class="panel">
              <div class="art"><mc-dossier-hero .model=${m.hero}></mc-dossier-hero></div>
              <div class="side"><mc-dossier-hero-side .model=${m.hero}></mc-dossier-hero-side></div>
            </div>` : A}`;
	}
};
// src/components/dossier/mc-dossier-heroes/mc-dossier-heroes.ts
if (!customElements.get("mc-dossier-heroes")) customElements.define("mc-dossier-heroes", McDossierHeroes);
// src/components/dossier/mc-dossier-issue-row/mc-dossier-issue-row.styles.ts
var McDossierIssueRowStyles = i`
  :host {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 64px;
    padding: 6px;
    background: var(--mc-fill-void);
    color: var(--mc-text-paper);
  }
  :host([status="current"]) {
    background: var(--mc-fill-ink);
  }
  :host([status="sealed"]),
  :host([status="open"]) {
    background: var(--mc-fill-spent);
    color: var(--mc-text-ink);
  }
  :host([data-stop]:not([data-stop=""])) {
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
  .thumb {
    flex: none;
    width: 52px;
    height: 52px;
    display: grid;
    place-items: center;
  }
  mc-card-art {
    width: 100%;
    height: 100%;
  }
  mc-card-art.grey {
    filter: grayscale(1);
  }
  .mark {
    font-size: 18px;
    opacity: 0.4;
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }
  .kicker {
    opacity: 0.7;
    font-size: var(--mc-small-10);
  }
  .title {
    font-size: 15px;
  }
  .result {
    opacity: 0.7;
    font-size: var(--mc-small-10);
  }
  /* The press is the whole control: its words are never the pointer's target (a real pointer on them did not press). */
  .text {
    pointer-events: none;
  }
`;
// src/components/dossier/mc-dossier-issue-row/McDossierIssueRow.ts
/**
* # Dossier issue row
* One issue on the Issues tab: the villain's picture (grey once the issue is behind you, a "?" while it is sealed), the kicker line
* ("#1 · HAWKEYE", "#4 · SEALED" or "OPEN"), the title and, for a finished issue, its result. A finished issue is the only one that
* can be pressed: it opens that issue's page. The rest are plain rows and are not focus stops.
*
* @element mc-dossier-issue-row
* @prop model - `DossierIssueRowModel`.
* @fires mc-pressed - `PressDetail` whose `action` is `{ type: "issue", nodeId }` (a finished issue only).
*/
var McDossierIssueRow = class extends McPress {
	static styles = [DossierTextStyles, McDossierIssueRowStyles];
	static properties = {
		...McPress.properties,
		model: { attribute: false },
		status: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.status = "";
	}
	willUpdate(changed) {
		if (!changed.has("model")) return;
		const m = this.model;
		const finished = m?.status === "finished";
		this.status = m?.status ?? "";
		this.stop = finished ? m.stop : "";
		this.action = finished ? {
			type: "issue",
			nodeId: m.nodeId
		} : null;
		this.disabled = !finished;
	}
	semantics() {
		return { role: this.disabled ? "listitem" : "button" };
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="thumb">
        ${m.status === "sealed" ? b`<span class="display mark">?</span>` : b`<mc-card-art
                .picture=${m.picture}
                ground="ink"
                .frame=${0}
                class=${m.grey ? "grey" : ""}
              ></mc-card-art>`}
      </div>
      <div class="text">
        <span class="label kicker">${m.kicker}</span>
        <span class="display title">${m.title.toLocaleUpperCase()}</span>
        ${m.result ? b`<span class="body result">${m.result}</span>` : A}
      </div>`;
	}
};
// src/components/dossier/mc-dossier-issue-row/mc-dossier-issue-row.ts
if (!customElements.get("mc-dossier-issue-row")) customElements.define("mc-dossier-issue-row", McDossierIssueRow);
// src/components/dossier/mc-dossier-issues/mc-dossier-issues.styles.ts
var McDossierIssuesStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
`;
// src/components/dossier/mc-dossier-issues/McDossierIssues.ts
/**
* # Dossier issues
* The Issues tab: one row per issue of the box in print order, finished ones pressable.
*
* @element mc-dossier-issues
* @prop model - `DossierIssueRowModel[]`.
*/
var McDossierIssues = class extends i$1 {
	static styles = [DossierTextStyles, McDossierIssuesStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const rows = this.model;
		if (!rows) return A;
		return b`${c(rows, (row) => row.nodeId, (row) => b`<mc-dossier-issue-row .model=${row}></mc-dossier-issue-row>`)}`;
	}
};
// src/components/dossier/mc-dossier-issues/mc-dossier-issues.ts
if (!customElements.get("mc-dossier-issues")) customElements.define("mc-dossier-issues", McDossierIssues);
// src/components/dossier/mc-dossier-log/mc-dossier-log.styles.ts
var McDossierLogStyles = i`
  :host {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 300px;
    gap: 24px;
    align-items: start;
  }
  :host([phone]) {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
  .left {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
  }
  .right {
    min-width: 0;
  }
  .bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    min-height: 30px;
    padding: 4px 10px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .bar-title {
    font-size: 15px;
  }
  .outcome {
    font-size: var(--mc-small-11);
  }
  .entries {
    border-top: 0;
  }
  .entry {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: 12px;
    row-gap: 2px;
    min-height: 38px;
    padding: 6px 8px 8px 28px;
  }
  .dot {
    position: absolute;
    left: 10px;
    top: 12px;
    width: 8px;
    height: 8px;
    background: var(--mc-fill-cost);
  }
  .headline {
    grid-column: 1;
  }
  .detail {
    grid-column: 1;
    font-size: var(--mc-small-10);
    opacity: 0.6;
  }
  .cite {
    grid-column: 2;
    grid-row: 1;
    opacity: 0.45;
    text-align: right;
  }
  :host([phone]) .cite {
    grid-column: 1;
    grid-row: auto;
    text-align: left;
  }
  .next {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 6px 10px 10px;
    border: 2px dashed color-mix(in srgb, var(--mc-line-ink) 60%, transparent);
  }
  .next-head {
    font-size: 14px;
  }
  .force {
    margin-top: 8px;
  }
  .force-row {
    display: grid;
    grid-template-columns: 120px 30px minmax(0, 1fr);
    align-items: center;
    column-gap: 10px;
    min-height: 36px;
    padding: 6px 10px;
  }
  .value {
    font-size: 18px;
  }
  .force-note {
    text-align: right;
    font-size: var(--mc-small-10);
  }
  .footer {
    margin: 10px 0 0;
  }
`;
// src/components/dossier/mc-dossier-log/McDossierLog.ts
/**
* # Dossier log
* The Log tab: every finished issue's section (an ink bar with the headline and WON or LOST, then one row per thing the game wrote,
* each with a mark, its headline, its detail and the rulebook page it cites), the dashed preview of the next issue, and the "In force
* now" column. A phone drops the citation under its row's detail and the column under the sections.
*
* @element mc-dossier-log
* @prop model - `DossierLogModel`.
* @attr phone - One column, the citation under its row.
*/
var McDossierLog = class extends i$1 {
	static styles = [
		DossierTextStyles,
		DossierBoxStyles,
		McDossierLogStyles
	];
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
		return b`<div class="left">
        ${c(m.sections, (section) => section.nodeId, (section) => b`<section class="section">
              <div class="bar">
                <span class="display bar-title">${section.headline.toLocaleUpperCase()}</span>
                <span class="label outcome ${section.won ? "heal" : "red"}">${section.outcome}</span>
              </div>
              <div class="box entries">
                ${c(section.entries, (entry) => entry.key, (entry) => b`<div class="entry">
                      <span class="dot" aria-hidden="true"></span>
                      <span class="emph headline">${entry.headline}</span>
                      <span class="body detail">${entry.detail}</span>
                      ${entry.citation ? b`<span class="label cite">${entry.citation}</span>` : A}
                    </div>`)}
              </div>
            </section>`)}
        ${m.next ? b`<div class="next">
                <span class="display next-head">${m.next.headline.toLocaleUpperCase()}</span>
                <span class="body">${m.next.promise}</span>
              </div>` : A}
      </div>
      <div class="right">
        <mc-section-heading label=${m.inForce.heading}></mc-section-heading>
        <div class="box force">
          ${m.inForce.rows.map((row) => b`<div class="force-row">
                <span class="emph">${row.label}</span>
                <span class="display value">${row.value}</span>
                <span class="note force-note">${row.note}</span>
              </div>`)}
        </div>
        <p class="note footer">${m.inForce.footer}</p>
      </div>`;
	}
};
// src/components/dossier/mc-dossier-log/mc-dossier-log.ts
if (!customElements.get("mc-dossier-log")) customElements.define("mc-dossier-log", McDossierLog);
// src/components/dossier/mc-dossier-hidden/mc-dossier-hidden.styles.ts
var McDossierHiddenStyles = i`
  :host {
    display: flex;
    gap: 16px;
    align-items: flex-start;
  }
  .stamp {
    flex: none;
    display: grid;
    place-items: center;
    width: 64px;
    height: 64px;
    padding: 4px;
    text-align: center;
    font-size: 13px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .state {
    font-size: 18px;
  }
  .caption {
    opacity: 0.7;
  }
  .citation {
    font-size: var(--mc-small-10);
    opacity: 0.45;
  }
`;
// src/components/dossier/mc-dossier-hidden/McDossierHidden.ts
/**
* # Dossier hidden evidence
* The envelope a box keeps hidden (A.I.M., MC50 p. 5): a dark stamp with the field's label, a state in words ("SEALED · 3 CARDS" or
* "REVEALED"), a caption (the card names once revealed) and the printed citation.
*
* @element mc-dossier-hidden
* @prop model - `DossierHiddenModel`.
*/
var McDossierHidden = class extends i$1 {
	static styles = [DossierTextStyles, McDossierHiddenStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="stamp display">${m.stamp.toLocaleUpperCase()}</div>
      <div class="text">
        <span class="display state">${m.state}</span>
        <span class="body caption">${m.caption}</span>
        <span class="note citation">${m.citation}</span>
      </div>`;
	}
};
// src/components/dossier/mc-dossier-hidden/mc-dossier-hidden.ts
if (!customElements.get("mc-dossier-hidden")) customElements.define("mc-dossier-hidden", McDossierHidden);
// src/components/dossier/mc-dossier-pool/mc-dossier-pool.styles.ts
var McDossierPoolStyles = i`
  .box-head {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 8px 12px 12px;
    background: var(--mc-fill-parchment);
    border: 2px solid var(--mc-line-ink);
  }
  .title {
    font-size: 20px;
  }
  .counts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 6px;
  }
  .count {
    padding: 3px 10px;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 0.8px;
    color: var(--mc-text-paper);
    background: var(--mc-fill-ink);
  }
  .count[data-tone="heal"] {
    background: var(--mc-fill-heal);
  }
  .count[data-tone="red"] {
    background: var(--mc-fill-red);
  }
  .list {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-top: 16px;
  }
  .slot {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 10px 12px;
    border: 2px dashed color-mix(in srgb, var(--mc-line-ink) 60%, transparent);
  }
  .slot-name {
    font-size: 14px;
    opacity: 0.6;
  }
  .slot .note {
    font-size: var(--mc-small-10);
    opacity: 0.45;
  }
  .row {
    position: relative;
    display: flex;
    align-items: flex-start;
    gap: 10px;
    min-width: 0;
    padding: 6px 10px 6px 18px;
    background: var(--mc-fill-card);
    border: 2px solid var(--mc-line-ink);
  }
  .row::before {
    content: "";
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 6px;
    background: var(--mc-fill-red);
  }
  .row[data-helps="yes"]::before {
    background: var(--mc-fill-heal);
  }
  mc-card-art {
    flex: none;
    width: 56px;
    height: 56px;
    align-self: center;
  }
  .text {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .name {
    font-size: 15px;
  }
  .dest {
    opacity: 0.75;
  }
  .source {
    font-size: var(--mc-small-9);
    opacity: 0.5;
  }
  .badge-tag {
    flex: none;
    padding: 3px 8px;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 0.8px;
    color: var(--mc-text-paper);
    background: var(--mc-fill-red);
  }
  .badge-tag[data-helps="yes"] {
    background: var(--mc-fill-heal);
  }
  .legend {
    margin: 8px 0 0;
  }
`;
// src/components/dossier/mc-dossier-pool/McDossierPool.ts
/**
* # Dossier campaign pool
* The Campaign Pool (Mad Titan's Shadow): a header card with the counts of cards ON YOUR SIDE and AGAINST YOU (each says its words,
* so no tone stands alone), then one row per card with its stripe, picture, where it lands, where it came from and the same words
* as a badge. Before anything is won it is the dashed list of every slot the pool can hold. A card picture takes the hover popover.
*
* @element mc-dossier-pool
* @prop model - `DossierPoolModel`.
*/
var McDossierPool = class extends i$1 {
	static styles = [DossierTextStyles, McDossierPoolStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="head box-head">
        <span class="display title">${m.heading.toLocaleUpperCase()}</span>
        <span class="body">${m.caption}</span>
        <div class="counts">
          ${m.counts.map((count) => b`<span class="count" data-tone=${count.tone}>${count.text}</span>`)}
        </div>
      </div>
      <div class="list">
        ${m.rows.length === 0 ? m.slots.map((slot) => b`<div class="slot">
                    <span class="display slot-name">${slot.name.toLocaleUpperCase()}</span>
                    <span class="note">${slot.note}</span>
                  </div>`) : c(m.rows, (row) => row.fieldId, (row) => b`<div class="row" data-helps=${row.helps ? "yes" : "no"}>
                    <mc-card-art
                      hover-only
                      card-id=${row.cardId}
                      .picture=${row.picture}
                      ground="parchment"
                      .frame=${1}
                    ></mc-card-art>
                    <div class="text">
                      <span class="display name">${row.name.toLocaleUpperCase()}</span>
                      <span class="body dest">${row.destination}</span>
                      <span class="note source">${row.source}</span>
                    </div>
                    <span class="badge-tag" data-helps=${row.helps ? "yes" : "no"}>${row.badge}</span>
                  </div>`)}
      </div>
      ${m.legend ? b`<p class="note legend">${m.legend}</p>` : A}`;
	}
};
// src/components/dossier/mc-dossier-pool/mc-dossier-pool.ts
if (!customElements.get("mc-dossier-pool")) customElements.define("mc-dossier-pool", McDossierPool);
// src/components/dossier/mc-dossier-seat-card/mc-dossier-seat-card.styles.ts
var McDossierSeatCardStyles = [DossierBoxStyles, i`
    :host {
      width: 100%;
      max-width: 456px;
    }
    mc-card-art {
      display: block;
      height: 200px;
    }
    .plate {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      min-height: 34px;
      padding: 4px 10px;
      background: var(--mc-fill-parchment);
    }
    .name {
      font-size: 16px;
      min-width: 0;
    }
    .plate-note {
      flex: none;
      opacity: 0.6;
      font-size: var(--mc-small-10);
    }
    .rows {
      border-top: 0;
    }
    .row {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-height: 40px;
      padding: 6px 10px;
    }
    .row[data-empty] > * {
      opacity: 0.4;
    }
    .row[data-empty] .body {
      opacity: 0.45;
    }
  `];
// src/components/dossier/mc-dossier-seat-card/McDossierSeatCard.ts
/**
* # Dossier seat card
* A locked hero on the Overview: the hero's picture over a plate with the name and "SEAT #1 · LOCKED", then the log's rows for that
* seat, a label over its value. A row with nothing yet is dim and says so in words. The picture is a card picture: the mouse over it
* opens the card hover popover.
*
* @element mc-dossier-seat-card
* @prop model - `DossierSeatCardModel`.
*/
var McDossierSeatCard = class extends i$1 {
	static styles = [DossierTextStyles, McDossierSeatCardStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-card-art
        hover-only
        card-id=${m.cardId}
        .picture=${m.picture}
        ground="ink"
        .frame=${2}
      ></mc-card-art>
      <div class="plate">
        <span class="display name">${m.name.toLocaleUpperCase()}</span>
        <span class="label plate-note">${m.plate}</span>
      </div>
      <div class="box rows">
        ${m.rows.map((row) => b`<div class="row" ?data-empty=${row.empty}>
              <span class="emph label-text">${row.label}</span>
              <span class="body">${row.value}</span>
            </div>`)}
      </div>`;
	}
};
// src/components/dossier/mc-dossier-seat-card/mc-dossier-seat-card.ts
if (!customElements.get("mc-dossier-seat-card")) customElements.define("mc-dossier-seat-card", McDossierSeatCard);
// src/components/dossier/mc-dossier-still/mc-dossier-still.styles.ts
var McDossierStillStyles = i`
  .box {
    margin-top: 8px;
  }
  .row {
    display: grid;
    grid-template-columns: 18px minmax(0, 1fr) auto;
    column-gap: 8px;
    row-gap: 2px;
    min-height: 48px;
    padding: 6px 10px;
  }
  .mark {
    font-size: 16px;
    opacity: 0.45;
  }
  .cite {
    opacity: 0.4;
    font-size: var(--mc-small-9);
    text-align: right;
  }
  .detail {
    grid-column: 2 / 4;
    font-size: var(--mc-small-10);
  }
  .legend {
    margin: 8px 0 0;
  }
`;
// src/components/dossier/mc-dossier-still/McDossierStill.ts
/**
* # Dossier "still in play for"
* Every not-yet-resolved pool slot with the citation of the printed bullet that can still fill it, in a bordered list with a "?" mark.
*
* @element mc-dossier-still
* @prop model - `DossierStillModel`.
*/
var McDossierStill = class extends i$1 {
	static styles = [
		DossierTextStyles,
		DossierBoxStyles,
		McDossierStillStyles
	];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-section-heading label=${m.heading}></mc-section-heading>
      <div class="box">
        ${m.rows.map((row) => b`<div class="row">
              <span class="display mark">?</span>
              <span class="emph name">${row.name}</span>
              <span class="label cite">${row.citation}</span>
              <span class="note detail">${row.note}</span>
            </div>`)}
      </div>
      ${m.legend ? b`<p class="note legend">${m.legend}</p>` : A}`;
	}
};
// src/components/dossier/mc-dossier-still/mc-dossier-still.ts
if (!customElements.get("mc-dossier-still")) customElements.define("mc-dossier-still", McDossierStill);
// src/components/dossier/mc-dossier-table/mc-dossier-table.styles.ts
var McDossierTableStyles = i`
  .box {
    margin-top: 8px;
  }
  .gap {
    margin-top: 16px;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 2px 8px;
    min-height: 30px;
    padding: 8px 12px;
  }
  .row[data-muted] {
    background: var(--mc-fill-parchment);
  }
  .row[data-muted] .name {
    opacity: 0.6;
  }
  .name {
    flex: 1 1 0;
    min-width: 0;
    font-size: 18px;
  }
  .name[data-struck] {
    text-decoration: line-through;
    text-decoration-thickness: 2px;
  }
  .state {
    flex: none;
    font-size: var(--mc-small-11);
  }
  .state[data-tone="heal"] {
    color: var(--mc-text-heal);
  }
  .state[data-tone="red"] {
    color: var(--mc-text-red);
  }
  .state[data-tone="cost"] {
    color: var(--mc-text-cost);
  }
  .detail {
    flex: 1 0 100%;
  }
  .tallies {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 4px 16px;
    margin-top: 8px;
  }
  .tally {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 4px;
  }
`;
// src/components/dossier/mc-dossier-table/McDossierTable.ts
/**
* # Dossier state table
* The player-side-scheme table (NeXt Evolution) and the mission table (Age of Apocalypse): a heading, then a row per scheme or
* mission with its name, a state that is a mark and a word (never a colour alone) and a detail line; a removed row is struck through and
* also says REMOVED. A second list (the Overseers) and the log's other tallies sit under it.
*
* @element mc-dossier-table
* @prop model - `DossierTableModel`.
*/
var McDossierTable = class extends i$1 {
	static styles = [
		DossierTextStyles,
		DossierBoxStyles,
		McDossierTableStyles
	];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	#rows(rows) {
		return b`<div class="box">
      ${rows.map((row) => b`<div class="row" ?data-muted=${row.muted}>
            <span class="display name" ?data-struck=${row.struck}>${row.name.toLocaleUpperCase()}</span>
            <span class="label state" data-tone=${row.tone}>${row.state}</span>
            ${row.detail ? b`<span class="body detail">${row.detail}</span>` : A}
          </div>`)}
    </div>`;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-section-heading label=${m.heading}></mc-section-heading> ${this.#rows(m.rows)}
      ${m.second ? b`<mc-section-heading class="gap" label=${m.second.heading}></mc-section-heading
              >${this.#rows(m.second.rows)}` : A}
      ${m.tallies ? b`<mc-section-heading class="gap" label=${m.tallies.heading}></mc-section-heading>
              <div class="tallies">
                ${m.tallies.rows.map((row) => b`<div class="tally">
                      <span class="body">${row.label}</span><span class="emph">${row.value}</span>
                    </div>`)}
              </div>` : A}`;
	}
};
// src/components/dossier/mc-dossier-table/mc-dossier-table.ts
if (!customElements.get("mc-dossier-table")) customElements.define("mc-dossier-table", McDossierTable);
// src/components/dossier/mc-dossier-track/mc-dossier-track.styles.ts
var McDossierTrackStyles = i`
  .bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    margin-top: 8px;
    min-height: 30px;
    padding: 4px 10px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .bar-title {
    font-size: 15px;
  }
  .bar-marks {
    font-size: var(--mc-small-11);
    color: var(--mc-text-cost);
  }
  .rows {
    border-top: 0;
  }
  .row {
    display: grid;
    grid-template-columns: 22px minmax(0, 1fr) auto;
    align-items: center;
    column-gap: 10px;
    min-height: 42px;
    padding: 6px 10px;
  }
  .row[data-off] .mark,
  .row[data-off] .emph {
    opacity: 0.45;
  }
  .mark {
    font-size: 18px;
    text-align: center;
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .line {
    font-size: var(--mc-small-10);
    opacity: 0.65;
  }
  .caption {
    margin: 8px 0 0;
  }
`;
// src/components/dossier/mc-dossier-track/McDossierTrack.ts
/**
* # Dossier ladder or track
* The Bounty Ladder (Galaxy's Most Wanted) and the reputation track (Sinister Motives): an ink header bar with the title and what is
* marked, then one row per rung or node with its number, its name and detail lines, and a badge that says ACTIVE / NOT YET or MARKED /
* UNMARKED in words, so no state is a colour alone.
*
* @element mc-dossier-track
* @prop model - `DossierTrackModel`.
*/
var McDossierTrack = class extends i$1 {
	static styles = [
		DossierTextStyles,
		DossierBoxStyles,
		McDossierTrackStyles
	];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-section-heading label=${m.heading}></mc-section-heading>
      <div class="bar">
        <span class="display bar-title">${m.title.toLocaleUpperCase()}</span>
        <span class="label bar-marks">${m.marks}</span>
      </div>
      <div class="box rows">
        ${m.rows.map((row) => b`<div class="row" ?data-off=${!row.on}>
              <span class="display mark">${row.mark}</span>
              <div class="text">
                ${row.name ? b`<span class="emph">${row.name}</span>` : A}
                ${row.lines.map((line) => b`<span class="note line">${line}</span>`)}
              </div>
              <span class="badge" ?data-on=${row.on}>${row.badge}</span>
            </div>`)}
      </div>
      <p class="note caption">${m.caption}</p>`;
	}
};
// src/components/dossier/mc-dossier-track/mc-dossier-track.ts
if (!customElements.get("mc-dossier-track")) customElements.define("mc-dossier-track", McDossierTrack);
// src/components/dossier/mc-dossier-wallets/mc-dossier-wallets.styles.ts
var McDossierWalletsStyles = i`
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 360px));
    gap: 12px 16px;
    margin-top: 8px;
  }
  .wallet {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 10px;
    border: 2px solid var(--mc-line-ink);
  }
  .dim {
    opacity: 0.6;
    font-size: var(--mc-small-10);
  }
  .balance {
    font-size: 22px;
  }
  .card {
    opacity: 0.8;
  }
  .none {
    opacity: 0.4;
  }
`;
// src/components/dossier/mc-dossier-wallets/McDossierWallets.ts
/**
* # Dossier wallets
* Wallets (Galaxy's Most Wanted): one bordered card per seat, two to a row, with the seat's balance in big letters and the cards its
* Market visits granted, or a dash for none.
*
* @element mc-dossier-wallets
* @prop model - `DossierWalletsModel`.
*/
var McDossierWallets = class extends i$1 {
	static styles = [DossierTextStyles, McDossierWalletsStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-section-heading label=${m.heading}></mc-section-heading>
      <div class="grid">
        ${m.wallets.map((wallet) => b`<div class="wallet">
              <span class="label dim">${wallet.title}</span>
              <span class="display balance">${wallet.balance}</span>
              ${wallet.cards.length === 0 ? b`<span class="body none">—</span>` : wallet.cards.map((name) => b`<span class="body card">${name}</span>`)}
            </div>`)}
      </div>`;
	}
};
// src/components/dossier/mc-dossier-wallets/mc-dossier-wallets.ts
if (!customElements.get("mc-dossier-wallets")) customElements.define("mc-dossier-wallets", McDossierWallets);
// src/components/dossier/mc-dossier-world/mc-dossier-world.styles.ts
var McDossierWorldStyles = i`
  .box {
    margin-top: 8px;
  }
  .row {
    display: grid;
    grid-template-columns: 48px minmax(0, 1fr);
    column-gap: 12px;
    align-items: start;
    min-height: 44px;
    padding: 8px 12px;
  }
  .big {
    font-size: 24px;
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .when {
    font-size: var(--mc-small-11);
  }
  .footer {
    margin: 8px 0 0;
  }
`;
// src/components/dossier/mc-dossier-world/McDossierWorld.ts
/**
* # Dossier world
* "The world": the campaign's standing facts, each a big number or word, a label and the line that says when it matters. A row with no
* sentence of its own shows its label alone.
*
* @element mc-dossier-world
* @prop model - `DossierWorldModel`.
*/
var McDossierWorld = class extends i$1 {
	static styles = [
		DossierTextStyles,
		DossierBoxStyles,
		McDossierWorldStyles
	];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-section-heading label=${m.heading}></mc-section-heading>
      <div class="box">
        ${m.rows.map((row) => b`<div class="row">
              <span class="display big">${row.big}</span>
              <div class="text">
                <span class="emph">${row.label}</span>
                ${row.when ? b`<span class="body when">${row.when}</span>` : A}
              </div>
            </div>`)}
      </div>
      <p class="note footer">${m.note}</p>`;
	}
};
// src/components/dossier/mc-dossier-world/mc-dossier-world.ts
if (!customElements.get("mc-dossier-world")) customElements.define("mc-dossier-world", McDossierWorld);
// src/components/dossier/mc-dossier-overview/mc-dossier-overview.styles.ts
var McDossierOverviewStyles = i`
  :host {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 320px;
    gap: 24px;
    align-items: start;
  }
  :host([phone]) {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
  .left,
  .right {
    display: flex;
    flex-direction: column;
    gap: 24px;
    min-width: 0;
  }
  .right {
    gap: 16px;
  }
  .seats {
    display: flex;
    flex-wrap: wrap;
    gap: 24px 24px;
  }
  .seats > * {
    flex: 1 1 320px;
  }
  :host([phone]) .seats {
    flex-direction: column;
    gap: 16px;
  }
`;
// src/components/dossier/mc-dossier-overview/McDossierOverview.ts
/**
* # Dossier overview
* The Overview tab: the left column (the hidden-evidence envelope, then the wallets, the campaign pool or the locked hero cards,
* whichever the box has, then the ladder, the track, the side schemes and the missions) beside the world column ("still in play
* for" and "The world"). A phone stacks the world column under the left one.
*
* @element mc-dossier-overview
* @prop model - `DossierOverviewModel`.
* @attr phone - One column.
*/
var McDossierOverview = class extends i$1 {
	static styles = [DossierTextStyles, McDossierOverviewStyles];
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
		return b`<div class="left">
        ${m.hidden ? b`<mc-dossier-hidden .model=${m.hidden}></mc-dossier-hidden>` : A}
        ${m.wallets ? b`<mc-dossier-wallets .model=${m.wallets}></mc-dossier-wallets>` : m.pool ? b`<mc-dossier-pool .model=${m.pool}></mc-dossier-pool>` : b`<div class="seats">
                  ${c(m.seats, (seat) => seat.cardId, (seat) => b`<mc-dossier-seat-card .model=${seat}></mc-dossier-seat-card>`)}
                </div>`}
        ${m.ladder ? b`<mc-dossier-track .model=${m.ladder}></mc-dossier-track>` : A}
        ${m.reputation ? b`<mc-dossier-track .model=${m.reputation}></mc-dossier-track>` : A}
        ${m.sideSchemes ? b`<mc-dossier-table .model=${m.sideSchemes}></mc-dossier-table>` : A}
        ${m.missions ? b`<mc-dossier-table .model=${m.missions}></mc-dossier-table>` : A}
      </div>
      <div class="right">
        ${m.still ? b`<mc-dossier-still .model=${m.still}></mc-dossier-still>` : A}
        ${m.world ? b`<mc-dossier-world .model=${m.world}></mc-dossier-world>` : A}
      </div>`;
	}
};
// src/components/dossier/mc-dossier-overview/mc-dossier-overview.ts
if (!customElements.get("mc-dossier-overview")) customElements.define("mc-dossier-overview", McDossierOverview);
// src/components/dossier/dossier.types.ts
/**
* What every Dossier element says to the scene: one `mc-dossier` event whose `detail` is a `DossierEvent`. A feature's own
* events share one name (`packages/ui/ARCHITECTURE.md`), and that name is in `GUARDED_EVENTS` (`dom/dom-region.ts`) so the
* region holds them back while its scene is not taking input.
*
* - `back`: the top bar's Back (to the Cover).
* - `tab`: a tab of the strip (`overview`, `log`, `heroes`, `issues`).
* - `seat`: a seat of the Heroes tab (by its number).
* - `edit-deck`: the Heroes tab's one action, to the deck editor for the chosen seat.
* - `issue`: a finished issue's row, which opens that issue's page.
*/
var DOSSIER_EVENT = "mc-dossier";
// src/components/dossier/dossier.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against DossierEvent). */
var DOSSIER_FEATURE = defineFeature(DOSSIER_EVENT, {
	back: {},
	retry: {},
	tab: { tab: ["string"] },
	seat: { seat: ["number"] },
	"edit-deck": {},
	issue: { nodeId: ["string"] }
});
// src/views/dossier/responsive.styles.ts
/**
* The two arrangements of the Dossier. The scene says which (`phone` on the page: the game's own width after couch scaling, which a
* media query on the browser window would not see), and every part follows by attribute.
*/
var DossierResponsive = i`
  :host {
    --gutter: 24px;
    --action-height: 88px;
  }
  :host([phone]) {
    --gutter: 16px;
    --action-height: 80px;
  }
`;
// src/views/dossier/mc-dossier-page/mc-dossier-page.styles.ts
/**
* The page's own parts inside the campaign frame (`components/campaign/mc-campaign-page`: the art, the ink bar and the action slot):
* the tab rail, then the tab's body (Overview, Log and Issues scroll as one; Heroes lays its own columns out and scrolls them) and, on
* the Heroes tab, the ink action bar with the one edit button.
*/
var McDossierPageStyles = i`
  :host {
    display: block;
    width: 100%;
    height: 100%;
  }
  mc-campaign-page {
    --bar-height: auto;
  }
  mc-tab-rail {
    flex: none;
    min-height: 44px;
  }
  .body {
    flex: 1 1 0;
    min-height: 0;
    padding: var(--gutter);
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    display: flex;
    flex-direction: column;
  }
  .body > :not(mc-campaign-status) {
    flex: none;
  }
  .body[data-tab="heroes"] {
    overflow: hidden;
  }
  .body[data-tab="heroes"] > mc-dossier-heroes {
    flex: 1 1 0;
    min-height: 0;
  }
  .bar {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    height: var(--action-height);
    padding: 0 16px;
    background: var(--mc-fill-ink);
  }
  .edit {
    flex: 0 1 425px;
    min-width: 240px;
    height: 62px;
    --mc-button-size: 16px;
  }
  :host([phone]) .bar {
    padding: 0 12px;
  }
  :host([phone]) .edit {
    flex: 1 1 0;
    min-width: 0;
  }
`;
// src/views/dossier/mc-dossier-page/mc-dossier-page.ts
/**
* # Campaign Dossier (page)
* The whole screen as one element that only composes: the box art faded across the page, the ink top bar, the OVERVIEW / LOG /
* HEROES / ISSUES tab rail, the chosen tab's body and, on the Heroes tab, the ink action bar with the one "EDIT ... DECK" button. The
* scene mounts it in a `DomRegion`, sets `model`, and listens for `mc-dossier` (a `DossierEvent`); every control is a `data-stop`
* the focus route walks.
*
* @element mc-dossier-page
* @prop model - `DossierPageModel`.
* @attr phone - Set from the model: tighter gutters and one column.
* @fires mc-dossier - `DossierEvent`, from any part.
*/
var McDossierPage = class extends i$1 {
	static styles = [
		ThemeStyles,
		DossierResponsive,
		McDossierPageStyles
	];
	static properties = {
		model: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		}
	};
	#relay = new FeatureRelay(this, DOSSIER_FEATURE);
	constructor() {
		super();
		this.model = null;
		this.phone = false;
	}
	/** The scroller the stick and the page keys move: the body, or the Heroes tab's own column. */
	get scroller() {
		return this.renderRoot.querySelector(".body");
	}
	/** The scroller that holds `control` (the Heroes tab's columns scroll on their own), else the page's one. */
	scrollerFor(control) {
		const heroes = this.renderRoot.querySelector("mc-dossier-heroes");
		return scrollerHolding(control, [...heroes?.scrollers ?? [], ...this.scroller ? [this.scroller] : []]);
	}
	willUpdate() {
		this.phone = this.model?.phone ?? false;
	}
	#body(m) {
		const body = m.body;
		if (!body) return b`<mc-campaign-status
        kind=${m.retry ? "error" : "loading"}
        .message=${m.status ?? ""}
        .retryLabel=${m.retry ?? ""}
        @mc-campaign-retry=${(event) => {
			event.stopPropagation();
			this.#relay.say({ type: "retry" });
		}}
      ></mc-campaign-status>`;
		switch (body.tab) {
			case "overview": return b`<mc-dossier-overview ?phone=${m.phone} .model=${body.overview}></mc-dossier-overview>`;
			case "log": return b`<mc-dossier-log ?phone=${m.phone} .model=${body.log}></mc-dossier-log>`;
			case "heroes": return b`<mc-dossier-heroes ?stacked=${m.stacked} .model=${body.heroes}></mc-dossier-heroes>`;
			case "issues": return b`<mc-dossier-issues .model=${body.issues}></mc-dossier-issues>`;
		}
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const bar = m.topBar;
		return b`<mc-campaign-page
      .art=${m.art}
      .heading=${bar.title}
      .right=${bar.right}
      .backLabel=${bar.backLabel}
      .backName=${bar.backName}
      .backGlyph=${bar.backGlyph}
      ?compact=${m.phone}
      @mc-campaign-back=${(event) => {
			event.stopPropagation();
			this.#relay.say({ type: "back" });
		}}
    >
      ${m.body ? b`<mc-tab-rail
              .tabs=${m.tabs}
              .selected=${m.tab}
              @mc-activate=${(event) => {
			event.stopPropagation();
			this.#relay.say({
				type: "tab",
				tab: event.detail.id
			});
		}}
            ></mc-tab-rail>` : A}
      <div class="body" data-tab=${m.body?.tab ?? ""}>${this.#body(m)}</div>
      ${m.edit ? b`<div slot="actions" class="bar">
              <mc-hint-button
                class="edit"
                kind="primary"
                display
                data-stop="edit-deck"
                .label=${m.edit.label.toLocaleUpperCase()}
                .glyph=${m.edit.glyph}
                @mc-press=${(event) => {
			event.stopPropagation();
			this.#relay.say({ type: "edit-deck" });
		}}
              ></mc-hint-button>
            </div>` : A}
    </mc-campaign-page>`;
	}
};
if (!customElements.get("mc-dossier-page")) customElements.define("mc-dossier-page", McDossierPage);
// src/scenes/campaign/dossier/overview-model.ts
/**
* A pool card's own picture, resolved by name (`campaign-pool-model.ts`: a pool field names a card, never an id, since a carried
* card has no id of its own until it is composed into a game), against this build's playable pool. A card found in neither shows
* its "no scan" word, like any other card slot.
*/
var CARD_BY_NAME = new Map([...CARDS_BY_ID.values()].map((card) => [card.name, card]));
function poolPicture(leases, name) {
	const card = CARD_BY_NAME.get(name);
	if (!card) return {
		cardId: "",
		picture: null
	};
	return {
		cardId: card.id,
		picture: cardPicture(leases, card.id, t("inspect.noScan"))
	};
}
function hiddenOf(envelope) {
	return {
		stamp: envelope.label,
		state: envelope.revealedCards ? t("dossier.hidden.revealed") : tPlural("dossier.hidden.sealed", envelope.cardCount),
		caption: envelope.revealedCards ? envelope.revealedCards.join(", ") : t("dossier.hidden.caption"),
		citation: envelope.citation
	};
}
function walletsOf(overview) {
	if (!overview.wallets) return null;
	return {
		heading: t("dossier.wallets"),
		wallets: overview.wallets.map((wallet) => ({
			title: t("dossier.walletTitle", {
				hero: wallet.heroName.toLocaleUpperCase(),
				number: wallet.seatNumber
			}),
			balance: wallet.balanceLabel,
			cards: wallet.cardNames
		}))
	};
}
function poolOf(pool, leases) {
	const empty = pool.filledSlots === 0;
	return {
		heading: t("dossier.pool"),
		caption: empty ? t("dossier.pool.empty") : t("dossier.pool.caption"),
		counts: empty ? [{
			text: t("dossier.pool.zero", { total: pool.totalSlots }).toLocaleUpperCase(),
			tone: "ink"
		}] : [{
			text: t("dossier.pool.helps", { count: pool.helpsCount }).toLocaleUpperCase(),
			tone: "heal"
		}, {
			text: t("dossier.pool.hurts", { count: pool.hurtsCount }).toLocaleUpperCase(),
			tone: "red"
		}],
		rows: pool.cards.map((card) => ({
			fieldId: card.fieldId,
			...poolPicture(leases, card.name),
			name: card.name,
			destination: card.destination,
			source: card.source,
			helps: card.helps,
			badge: card.helps ? t("dossier.pool.side").toLocaleUpperCase() : t("dossier.pool.against").toLocaleUpperCase()
		})),
		slots: empty ? pool.emptySlots.map((slot) => ({
			name: slot.name,
			note: slot.note ?? ""
		})) : [],
		legend: empty ? "" : t("dossier.pool.legend")
	};
}
/** Not shown on the empty-pool state: the dashed slot list already names every card that can still fill the pool. */
function stillOf(pool) {
	if (!pool || pool.filledSlots === 0 || pool.stillInPlayFor.length === 0) return null;
	return {
		heading: t("dossier.still"),
		rows: pool.stillInPlayFor.map((row) => ({
			name: row.name,
			citation: row.citation,
			note: row.note
		})),
		legend: ""
	};
}
function ladderOf(ladder) {
	return {
		heading: t("dossier.ladder"),
		title: ladder.title,
		marks: ladder.marksLabel,
		rows: ladder.rungs.map((rung) => ({
			mark: String(rung.tier),
			name: rung.name,
			lines: [t("dossier.ladder.joins", { issue: rung.firstIssueLabel })],
			badge: rung.unlocked ? t("dossier.ladder.active").toLocaleUpperCase() : t("dossier.ladder.notYet").toLocaleUpperCase(),
			on: rung.unlocked
		})),
		caption: ladder.caption
	};
}
function reputationOf(track) {
	return {
		heading: t("dossier.track", { label: track.label.toLocaleLowerCase() }),
		title: track.label,
		marks: track.valueLabel,
		rows: track.nodes.map((node) => ({
			mark: String(node.node),
			name: "",
			lines: node.inForceText,
			badge: node.marked ? t("dossier.track.marked").toLocaleUpperCase() : t("dossier.track.unmarked").toLocaleUpperCase(),
			on: node.marked
		})),
		caption: track.caption
	};
}
var MISSION_MARK = {
	available: {
		mark: "○",
		tone: "ink"
	},
	drawn: {
		mark: "◆",
		tone: "cost"
	},
	defeated: {
		mark: "✓",
		tone: "heal"
	},
	notDefeated: {
		mark: "✕",
		tone: "red"
	},
	"overseer-defeated": {
		mark: "✓",
		tone: "heal"
	}
};
function missionsOf(table) {
	const row = (name, state, word, detail, struck) => ({
		name,
		state: `${MISSION_MARK[state].mark} ${word}`,
		tone: MISSION_MARK[state].tone,
		struck,
		muted: false,
		detail
	});
	return {
		heading: table.label,
		rows: table.missions.map((mission) => row(mission.name, mission.state, mission.stateWord, mission.detail, false)),
		second: {
			heading: table.overseersLabel,
			rows: table.overseers.map((overseer) => row(overseer.name, overseer.state === "defeated" ? "overseer-defeated" : overseer.state, overseer.stateWord, "", overseer.state === "defeated"))
		},
		tallies: null
	};
}
function schemeState(row) {
	switch (row.state) {
		case "removed": return {
			state: t("dossier.scheme.removed"),
			tone: "red"
		};
		case "earned": return {
			state: t("dossier.scheme.earned"),
			tone: "heal"
		};
		case "chosen": return {
			state: row.scenarioNumber ? t("dossier.scheme.chosenAt", { number: row.scenarioNumber }) : t("dossier.scheme.chosen"),
			tone: "cost"
		};
		default: return {
			state: t("dossier.scheme.open"),
			tone: "ink"
		};
	}
}
function sideSchemesOf(table) {
	return {
		heading: table.label,
		rows: table.rows.map((row) => ({
			name: row.name,
			...schemeState(row),
			struck: row.struck,
			muted: row.state === "removed",
			detail: [row.environment?.name, row.encounterAdded ? t("dossier.scheme.cardAdded") : null].filter(Boolean).join(" · ")
		})),
		second: null,
		tallies: table.tallies.length > 0 ? {
			heading: t("dossier.scheme.soFar"),
			rows: table.tallies.map((tally) => ({
				label: tally.label,
				value: tally.value
			}))
		} : null
	};
}
function worldOf(overview) {
	if (overview.world.length === 0) return null;
	return {
		heading: t("dossier.world"),
		rows: overview.world.map((row) => ({
			big: row.bigValue,
			label: row.label,
			when: row.when
		})),
		note: t("dossier.world.note")
	};
}
/** Which of the left column's panels the box has: wallets or a pool where MC10 shows its seat cards (no room, and no printed column, for both). */
function overviewModelOf(overview, leases) {
	const wallets = walletsOf(overview);
	const pool = !wallets && overview.pool ? poolOf(overview.pool, leases) : null;
	const seatsShown = !wallets && !pool;
	return {
		hidden: overview.hiddenEvidence ? hiddenOf(overview.hiddenEvidence) : null,
		seats: seatsShown ? overview.seats.map((seat) => ({
			cardId: seat.identityCardId,
			picture: heroFace(leases, seat.identityCardId),
			name: seat.heroName,
			plate: t("dossier.seatLocked", { number: seat.seatNumber }),
			rows: seat.rows.map((row) => ({
				label: row.label,
				value: row.empty ? row.note ?? "—" : row.value,
				empty: row.empty
			}))
		})) : [],
		wallets,
		pool,
		ladder: overview.bountyLadder ? ladderOf(overview.bountyLadder) : null,
		reputation: overview.reputationTrack ? reputationOf(overview.reputationTrack) : null,
		sideSchemes: overview.sideSchemes ? sideSchemesOf(overview.sideSchemes) : null,
		missions: overview.missions ? missionsOf(overview.missions) : null,
		still: stillOf(overview.pool),
		world: worldOf(overview)
	};
}
// src/scenes/campaign/dossier/state.ts
var TABS = [
	"overview",
	"log",
	"heroes",
	"issues"
];
function newDossierState(data) {
	return {
		data,
		loaded: null,
		tab: data.tab ?? "overview",
		seatNumber: data.seatNumber ?? 1,
		status: "loading"
	};
}
// src/scenes/campaign/dossier/page-model.ts
var cardOf = (id) => campaignCardsById().get(id);
function logOf(log) {
	return {
		sections: log.sections.map((section) => ({
			nodeId: section.nodeId,
			headline: section.headline,
			outcome: section.outcomeLabel,
			won: section.outcomeLabel.startsWith("WON"),
			entries: section.entries.map((entry) => ({
				key: entry.key,
				headline: entry.headline,
				detail: entry.detail,
				citation: entry.citation
			}))
		})),
		next: log.next ? {
			headline: log.next.headline,
			promise: log.next.promise
		} : null,
		inForce: {
			heading: t("dossier.inForce"),
			rows: log.inForce.map((row) => ({
				label: row.label,
				value: row.value,
				note: row.note
			})),
			footer: t("dossier.inForce.footer")
		}
	};
}
function heroOf(loaded, seatNumber, leases) {
	if (!loaded.heroes.has(seatNumber)) loaded.heroes.set(seatNumber, campaignDossierHero({
		...loaded.record,
		name: loaded.record.name
	}, loaded.definition, seatNumber, cardOf));
	const hero = loaded.heroes.get(seatNumber);
	if (!hero) return null;
	return {
		cardId: hero.identityCardId,
		picture: heroFace(leases, hero.identityCardId),
		quote: hero.quote,
		name: hero.heroName,
		subtitle: t("dossier.hero.subtitle", {
			alter: hero.alterEgoName ?? hero.heroName,
			number: hero.seatNumber
		}),
		boxes: hero.issues.map((box) => ({
			number: `#${box.number}`,
			label: box.label,
			state: box.state
		})),
		cardsHeading: t("dossier.hero.cards"),
		cards: hero.campaignCards.map((card) => ({
			typeLabel: card.typeLabel,
			name: card.name,
			text: card.textLine,
			improves: card.improvesIn ? t("dossier.hero.improves", { when: card.improvesIn }) : null
		})),
		statsHeading: t("dossier.hero.stats", { number: loaded.issueNumber }),
		stats: hero.stats.map((stat) => ({
			label: stat.label,
			value: stat.value,
			note: stat.note
		}))
	};
}
function heroesOf(loaded, seatNumber, leases) {
	return {
		seats: loaded.seatNumbers.map((number) => {
			const seat = loaded.overview.seats.find((candidate) => candidate.seatNumber === number);
			return {
				number,
				stop: `seat:${number}`,
				selected: number === seatNumber,
				name: seat?.heroName ?? t("dossier.seat", { number }),
				label: t("dossier.seat", { number }),
				cardId: seat?.identityCardId ?? "",
				picture: seat ? heroFace(leases, seat.identityCardId) : null
			};
		}),
		hero: heroOf(loaded, seatNumber, leases)
	};
}
function issueRowOf(issue, leases) {
	const finished = issue.status === "finished";
	const sealed = issue.status === "sealed";
	const kicker = sealed ? t("dossier.issue.sealed", { number: issue.number }) : issue.status === "open" ? t("dossier.issue.open") : `#${issue.number} · ${(issue.villain ?? "").toLocaleUpperCase()}`;
	return {
		nodeId: issue.nodeId,
		stop: `issue:${issue.nodeId}`,
		status: issue.status,
		kicker,
		title: issue.title,
		result: finished ? issue.resultLine : null,
		picture: sealed ? null : sourcePicture(leases, villainPicture(issue.nodeId), {
			x: .5,
			y: .12,
			centered: true
		}),
		grey: finished
	};
}
function bodyOf(state, loaded, leases) {
	switch (state.tab) {
		case "overview": return {
			tab: "overview",
			overview: overviewModelOf(loaded.overview, leases)
		};
		case "log": return {
			tab: "log",
			log: logOf(loaded.log)
		};
		case "heroes": return {
			tab: "heroes",
			heroes: heroesOf(loaded, state.seatNumber, leases)
		};
		case "issues": return {
			tab: "issues",
			issues: loaded.issues.map((issue) => issueRowOf(issue, leases))
		};
	}
}
/** The right of the top bar: where the run stands on the Overview, the box's name elsewhere. */
function rightOf(state, loaded) {
	if (!loaded) return "";
	if (loaded.lostLine) return loaded.lostLine;
	if (state.tab !== "overview") return loaded.campaignName;
	return loaded.lastCompletedNumber === null ? t("dossier.noIssues") : t("dossier.after", { number: loaded.lastCompletedNumber });
}
function dossierPageModelOf(input) {
	const { scene, state, leases, glyphs } = input;
	const frame = campaignFrame(scene);
	const loaded = state.loaded;
	const finale = loaded ? CAMPAIGN_RECORDS[loaded.campaignId]?.scenarioIds.at(-1) : void 0;
	const heroName = loaded?.overview.seats.find((seat) => seat.seatNumber === state.seatNumber)?.heroName;
	const showEdit = loaded !== null && state.tab === "heroes" && !loaded.finishedRun;
	return {
		phone: frame.phone,
		stacked: frame.phone || frame.width < 1e3,
		topBar: {
			backLabel: frame.phone ? "◂" : t("dossier.back"),
			backName: t("dossier.back").replace(/^◂\s*/, ""),
			title: t("dossier.title"),
			right: rightOf(state, loaded),
			backGlyph: glyphs.back
		},
		art: loaded && appSession().settings.fadedCampaignArt ? sourcePicture(leases, campaignCoverPicture(loaded.campaignId) ?? (finale ? villainPicture(finale) : null), {
			x: .5,
			y: .2
		}) : null,
		status: loaded ? null : state.status === "notFound" ? t("dossier.notFound") : state.status === "refused" ? t("briefing.error.finishedGame") : state.status === "error" ? t("dossier.error") : t("dossier.loading"),
		retry: !loaded && (state.status === "error" || state.status === "refused") ? t("dossier.retry") : null,
		tabs: TABS.map((id) => ({
			id,
			label: t(`dossier.tab.${id}`)
		})),
		tab: state.tab,
		body: loaded ? bodyOf(state, loaded, leases) : null,
		edit: showEdit ? {
			label: heroName ? t("dossier.edit", { hero: heroName }) : t("dossier.editDeck"),
			glyph: glyphs.edit
		} : null
	};
}
// src/scenes/campaign/dossier/read-run.ts
async function readRun(deps, runId, signal) {
	const record = await deps.load(runId);
	if (signal.aborted) return { kind: "routed" };
	if (!record) return { kind: "notFound" };
	const route = await deps.route(record, signal);
	if (signal.aborted || route.kind === "routed") return { kind: "routed" };
	if (route.kind === "refused") return { kind: "refused" };
	return {
		kind: "record",
		record
	};
}
// src/scenes/campaign/dossier.ts
/**
* C10/C10b/C10c — Dossier: the printed campaign log sheet, tabbed OVERVIEW / LOG / HEROES / ISSUES under the top bar
* (Campaign - Desktop #12/#13/#14). Every number, note and citation comes from `view/campaign-dossier-model.ts` over the real
* `CampaignRecord` and `CampaignDefinition`; Issues reuses `campaignRunModel`'s rows.
*
* The whole screen is one page element over the canvas (`views/dossier/mc-dossier-page`): it composes the Dossier's elements
* (`components/dossier/`), takes one typed model and raises one typed event, `mc-dossier` (`components/dossier/dossier.types.ts`). This
* scene is the thin owner: the shared campaign host (`shared/campaign-host.ts`), the load of the record, the model
* (`dossier/page-model.ts`) and navigation. It only reads the campaign record: looking at the Dossier writes nothing.
*/
var cardName = (id) => campaignCardsById().get(id)?.name ?? id;
var cardTypeOf = (name) => {
	for (const card of campaignCardsById().values()) if (card.name === name) return { type: card.type };
};
var heroNameOf = (identityCardId) => {
	const card = campaignCardsById().get(identityCardId);
	return card && card.type === "hero_identity" ? heroFaceDisplayName(card) : identityCardId;
};
var CampaignDossierScene = class extends __webpack_exports__default.Scene {
	#state = newDossierState({ runId: "" });
	#hints = null;
	#host = new CampaignHost(this, {
		tag: "mc-dossier-page",
		ready: () => this.#hints !== null,
		paint: (page, leases) => {
			page.model = dossierPageModelOf({
				scene: this,
				state: this.#state,
				leases,
				glyphs: {
					back: this.#hints.glyph("back"),
					edit: this.#hints.glyph("open")
				}
			});
		},
		route: () => ({
			onCancel: () => this.#back(),
			blocked: () => this.scene.isActive(SCENES.inspect),
			onTab: (direction) => {
				const next = TABS[(TABS.indexOf(this.#state.tab) + direction + TABS.length) % TABS.length];
				if (next && this.#state.loaded) this.#setTab(next);
			},
			onScroll: (_dx, dy) => this.#scrollBy(dy),
			onPage: (direction) => this.#scrollBy(direction * (this.#scrollerNow()?.clientHeight ?? 0) * .85),
			onHomeEnd: (edge) => {
				const scroller = this.#scrollerNow();
				if (scroller) scroller.scrollTop = edge === "home" ? 0 : scroller.scrollHeight;
			},
			primary: () => this.#host.stops.has("edit-deck") ? "edit-deck" : null
		})
	});
	constructor() {
		super(SCENES.campaignDossier);
	}
	create(data) {
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		this.#state = newDossierState(data);
		const host = this.#host;
		host.open();
		this.#hints = new BriefingHints(this, () => host.draw());
		host.own(() => {
			this.#hints?.dispose();
			this.#hints = null;
		});
		host.element.addEventListener(DOSSIER_EVENT, (event) => this.#heard(event.detail));
		this.#load(data);
		host.draw();
		fadeScreenIn(this);
	}
	/**
	* Loads the run under the host's visit-scoped `load` (the newest request wins; a visit that ended, or a Retry that superseded it,
	* reads nothing). The request's own signal goes to the unfolded-game resume, so a superseded request never resumes a game.
	*/
	async #load(data) {
		const state = this.#state;
		state.status = "loading";
		this.#host.draw();
		const outcome = await this.#host.load("run", (signal) => this.#fetch(data, signal));
		if (outcome.status === "stale") return;
		if (outcome.status === "error") {
			state.status = "error";
			this.#host.draw();
			return;
		}
		const result = outcome.value;
		if (result.kind === "routed") return;
		if (result.kind === "refused") {
			state.status = "refused";
			this.#host.draw();
			return;
		}
		if (result.kind === "notFound") {
			state.status = "notFound";
			this.#host.draw();
			return;
		}
		appSession().music?.playInterlude(result.loaded.campaignId);
		state.loaded = result.loaded;
		if (!result.loaded.seatNumbers.includes(state.seatNumber)) state.seatNumber = result.loaded.seatNumbers[0] ?? 1;
		this.#host.draw();
	}
	/** Reads the record (and sends an unfolded finished game on to its Aftermath), then builds what the screen shows. */
	async #fetch(data, signal) {
		const service = campaignService();
		const host = this.#host;
		const read = await readRun({
			load: (runId) => service.load(runId),
			route: (found, own) => routeUnfoldedGame(this, found, {
				alive: () => host.alive && !own.aborted,
				navigate: host.navigate.bind(host),
				signal: own
			})
		}, data.runId, signal);
		if (read.kind !== "record") return read;
		const { record } = read;
		const definition = service.definitionFor(record);
		const withMeta = {
			...record,
			name: record.name,
			box: record.box
		};
		const story = storyFor(record.campaignId);
		const firstPlayerSeat = record.seats.find((seat) => seat.seatNumber === 1) ?? record.seats[0];
		const firstPlayerName = firstPlayerSeat ? heroNameOf(firstPlayerSeat.identityCardId) : void 0;
		const overview = campaignDossierOverview(withMeta, definition, heroNameOf, cardName, cardTypeOf, story?.poolCopy, firstPlayerName);
		const log = campaignDossierLog(record, definition, cardName, heroNameOf);
		const run = campaignRunModel(withMeta, definition, story, cardName);
		const completed = definition.graph.nodes.map((node, index) => record.position.resolved[node.id] === "completed" ? index + 1 : null).filter((n) => n !== null);
		const seatNumbers = record.seats.map((seat) => seat.seatNumber);
		return {
			kind: "loaded",
			loaded: {
				campaignName: record.name,
				box: record.box,
				campaignId: record.campaignId,
				issueNumber: run.issueNumber,
				totalIssues: run.totalIssues,
				lastCompletedNumber: completed.length > 0 ? Math.max(...completed) : null,
				lostLine: lostAtLineOf(record, definition.graph.nodes.map((node) => node.id)),
				finishedRun: record.status !== "active",
				overview,
				log,
				issues: run.issues,
				seatNumbers,
				record,
				definition,
				heroes: /* @__PURE__ */ new Map()
			}
		};
	}
	/** What the page said (a tap, or the focus route's click on a stop). */
	#heard(detail) {
		switch (detail.type) {
			case "back": return this.#back();
			case "retry":
				this.#load(this.#state.data);
				return;
			case "tab": return this.#setTab(detail.tab);
			case "seat":
				this.#state.seatNumber = detail.seat;
				return this.#host.draw();
			case "edit-deck": return this.#editDeck();
			case "issue": return this.#openIssue(detail.nodeId);
		}
	}
	#back() {
		const campaignId = this.#state.loaded?.campaignId;
		if (!campaignId) this.#go(SCENES.campaignSaga);
		else this.#go(SCENES.campaignCover, {
			campaignId,
			runId: this.#state.data.runId
		});
	}
	/** The one way out of this screen: the host's requested-then-committed hand-over (a refused one gives the screen back). */
	#go(key, data) {
		this.#host.navigate(() => requestScreenAsync(this, key, data));
	}
	#setTab(tab) {
		if (tab === this.#state.tab) return;
		this.#state.tab = tab;
		this.#host.draw();
		this.#host.after(() => {
			const scroller = this.#host.element.scroller;
			if (scroller) scroller.scrollTop = 0;
		});
	}
	/** "EDIT <HERO>'S DECK" → the deck editor, returning to this seat's Heroes tab. */
	#editDeck() {
		const { runId } = this.#state.data;
		const seatNumber = this.#state.seatNumber;
		this.#go(SCENES.campaignDeckEdit, {
			runId,
			seatNumber,
			returnTo: {
				key: SCENES.campaignDossier,
				data: {
					runId,
					tab: "heroes",
					seatNumber
				}
			}
		});
	}
	#openIssue(nodeId) {
		this.#go(SCENES.campaignIssue, {
			runId: this.#state.data.runId,
			nodeId
		});
	}
	/** The scroller that holds the focused control (the Heroes tab's columns scroll on their own), else the page's one. */
	#scrollerNow() {
		return this.#host.alive ? this.#host.element.scrollerFor(this.#host.focusedElement()) : null;
	}
	#scrollBy(top) {
		this.#scrollerNow()?.scrollBy({ top });
	}
};
export { CampaignDossierScene };
