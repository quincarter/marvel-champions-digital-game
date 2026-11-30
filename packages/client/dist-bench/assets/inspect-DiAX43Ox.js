import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { A as tapped, C as c, G as i$1, J as b, K as A, S as glyphLabelShift, V as ThemeStyles, X as i, i as collectStops } from "./dom-ring-DIjOu6gq.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import { n as drawArt, t as cardArt } from "./card-art-Bs8oR0pl.js";
import { t as guidePrefs } from "./guide-store-BNm0s3vv.js";
import { U as cardOf, Z as getInstance } from "./setup-DwgtlrGq.js";
import { i as onInputDeviceChange, t as inputDevice } from "./input-device-Dd1CTaHi.js";
import { i as cardPlayOf } from "./deck-insights-D6XcfBGN.js";
import { t as loadDeckInsights } from "./player-stats-client-CD8WA0V1.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { t as GuideStampGlide } from "./guide-glide-run-DSigOJd0.js";
import { t as drawGuideStrip } from "./guide-strip-CZ-jIhC9.js";
import { t as destroyChildren } from "./destroy-children-BzZ_i2fM.js";
import { n as onTap } from "./tap-Dadqy6dX.js";
import { i as legalEntriesOf } from "./highlights-Ps3aF7yr.js";
import { d as formFactorFor, f as isTabbed } from "./layout-DGbpO-ga.js";
import { r as glyphsForShortcut } from "./input-glyph-model-Bok7nXPn.js";
import { c as glyphSetOf } from "./input-shortcuts-BDd0Axu9.js";
import { c as emptyCardHistoryLog, i as statLineOf, n as inspectModel, o as tuckedSiblings, r as referenceInspectModel, t as cardInspectModel } from "./inspect-model-x0RNV9Ub.js";
import { p as linearIntent } from "./pad-layer-bindings-CBUsQovO.js";
import { t as POOL_STATS_NAMES } from "./player-stats-names-BDSg95Sk.js";
import { n as tableGame } from "./table-game-kUCEb_UO.js";
import { n as bindKeyboard, t as bindGamepad } from "./input-DMPENlYx.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { i as t } from "./translate-7QrPtBxA.js";
import "./src-Bd5ah3Vu.js";
import { f as currentCardsById } from "./pool-H7vPnMc2.js";
import { n as gameDeps } from "./game-deps-B_0NJ16s.js";
import { x as faceOf } from "./board-model-BGIy28j4.js";
import { r as printedIdentitySide, t as cardSideToggle } from "./card-side-toggle-Cd1Lx9AM.js";
import { s as sourceCardsOf } from "./payment-model-DqnWftNe.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as OverlayScene } from "./overlay-scene-B39esnhS.js";
// src/components/inspect/shared/inspect-events.types.ts
/**
* What the Inspect elements raise: one `mc-inspect-page` event, bubbling and composed, whose detail says what the player
* pressed. The scene listens on the page element and turns each into an action. One name for all of them so the panel
* region can hold them back while its scene is not taking input (`GUARDED_EVENTS`).
*/
var INSPECT_EVENT = "mc-inspect-page";
/** The event for `detail`, ready to dispatch. */
var inspectEvent = (detail) => new CustomEvent(INSPECT_EVENT, {
	detail,
	bubbles: true,
	composed: true
});
/** Says `detail` from `host`: how an element with a button of its own reports its press. */
function sayInspect(host, detail) {
	host.dispatchEvent(inspectEvent(detail));
}
// src/components/inspect/mc-inspect-card/mc-inspect-card.styles.ts
var McInspectCardStyles = [ThemeStyles, i`
    :host {
      display: block;
      min-height: 0;
      color: var(--mc-text-ink);
    }
    .card {
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
      background: var(--mc-fill-paper);
      border: 5px solid var(--mc-line-ink);
      box-shadow: 14px 14px 0 rgb(0 0 0 / 0.5);
    }
    .head {
      display: flex;
      flex: none;
      min-height: 68px;
      border-bottom: 4px solid var(--mc-line-ink);
    }
    .cost {
      display: flex;
      flex: none;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      width: 62px;
      background: var(--mc-fill-red);
      color: var(--mc-text-paper);
      font-family: var(--mc-font-display);
    }
    .value {
      font-size: 44px;
      line-height: 1;
    }
    .cost[data-per-player="true"] .value {
      font-size: 30px;
    }
    .caption {
      font-family: var(--mc-font-body);
      font-size: 9px;
      font-weight: 800;
      letter-spacing: 0.1em;
      line-height: 1.1;
      text-align: center;
      text-transform: uppercase;
      white-space: pre-line;
    }
    .who {
      flex: 1 1 auto;
      min-width: 0;
      padding: 10px 14px 6px;
    }
    .name {
      margin: 0;
      font-family: var(--mc-font-display);
      font-weight: 400;
      font-size: 36px;
      line-height: 1.05;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      overflow-wrap: anywhere;
    }
    .name span {
      display: block;
    }
    .type {
      margin: 2px 0 0;
      font-size: var(--mc-small-10, 10px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.7;
    }
    .art {
      position: relative;
      flex: 0 1 auto;
      aspect-ratio: 1 / var(--art-aspect, 1);
      min-height: 60px;
      margin: 5px;
      display: grid;
      place-items: center;
      background: var(--mc-fill-parchment);
      border-bottom: 4px solid var(--mc-line-ink);
      margin-bottom: 0;
    }
    .missing {
      font-size: var(--mc-small-10, 10px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.6;
    }
    .stats {
      flex: none;
      margin: 10px 14px 0;
      font-family: var(--mc-font-display);
      font-size: 18px;
      letter-spacing: 1px;
    }
    .text {
      flex: 1 1 auto;
      min-height: 0;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .rules {
      margin: 0;
      font-size: var(--card-body, 14px);
      line-height: 1.45;
      white-space: pre-line;
    }
    .printed h4 {
      margin: 0 0 2px;
      font-size: var(--mc-small-9, 9px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.6;
    }
    .printed p {
      margin: 0;
      font-size: 11px;
      line-height: 1.45;
      white-space: pre-line;
      opacity: 0.8;
    }
    .flavor {
      margin: 0;
      font-size: 11px;
      font-style: italic;
      line-height: 1.4;
      opacity: 0.65;
      white-space: pre-line;
    }
    .pips {
      display: flex;
      align-items: center;
      gap: 6px;
      min-height: 26px;
    }
    .pip {
      display: grid;
      place-items: center;
      width: 18px;
      height: 18px;
      background: var(--mc-fill-red);
      color: var(--mc-text-paper);
      font-family: var(--mc-font-display);
      font-size: 10px;
    }
    .pips-label {
      font-size: var(--mc-small-10, 10px);
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      opacity: 0.7;
    }
    .foot {
      display: flex;
      flex: none;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 14px;
      border-top: 4px solid var(--mc-line-ink);
      font-size: var(--mc-small-10, 10px);
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      opacity: 0.8;
    }
  `];
// src/components/inspect/mc-inspect-card/McInspectCard.ts
/**
* # Inspect card
* The paper card panel of Inspect: a Hero Red cost block (with "2 per player" under a scaled price), the name in Bangers
* and the type line, the picture, the live stats, the rules text, the printed text an erratum superseded, the flavor, the
* resource pips ("generates 2 energy when spent") and the set and collector line. The picture is the canvas's: its box
* (`artArea`) is left empty for the scene to draw the scan through the region's hole, and says "no scan" or "facedown"
* itself only when there is none. The text scrolls natively when it outgrows the panel. The panel carries no controls, so
* a tap on it dismisses like the scrim does.
*
* @element mc-inspect-card
* @prop card - `InspectCardInput`.
* @fires mc-inspect-page - `{ type: "dismiss" }`.
*/
var McInspectCard = class extends i$1 {
	static styles = McInspectCardStyles;
	static properties = { card: { attribute: false } };
	constructor() {
		super();
		this.card = null;
	}
	/** The picture's box, for the scene to draw the scan in. */
	get artArea() {
		return this.renderRoot.querySelector(".art");
	}
	willUpdate() {
		if (this.card) {
			this.style.setProperty("--art-aspect", String(this.card.artAspect));
			this.style.setProperty("--card-body", this.card.largeText ? "17px" : "14px");
		}
	}
	render() {
		const card = this.card;
		if (!card) return A;
		return b`<article class="card" ${tapped(() => sayInspect(this, { type: "dismiss" }))}>
      <header class="head">
        ${card.cost ? b`<div class="cost" data-per-player=${card.cost.caption !== null}>
                <span class="value">${card.cost.value}</span>
                ${card.cost.caption ? b`<span class="caption">${card.cost.caption}</span>` : A}
              </div>` : A}
        <div class="who">
          <h2 class="name"><span>${card.name}</span></h2>
          <p class="type">${card.typeLine}</p>
        </div>
      </header>
      <div class="art" role="img" aria-label=${card.name}>
        ${card.artMissing ? b`<span class="missing">${card.artMissing}</span>` : A}
      </div>
      ${card.stats ? b`<p class="stats">${card.stats}</p>` : A}
      <div class="text scroller">
        <p class="rules">${card.rulesText}</p>
        ${card.printed ? b`<div class="printed">
                <h4>${card.printed.label}</h4>
                <p>${card.printed.text}</p>
              </div>` : A}
        ${card.flavor ? b`<p class="flavor">${card.flavor}</p>` : A}
        ${card.pips ? b`<div class="pips">
                ${card.pips.icons.map((icon) => b`<span class="pip">${icon}</span>`)}
                <span class="pips-label">${card.pips.label}</span>
              </div>` : A}
      </div>
      <footer class="foot"><span>${card.footerLeft}</span><span>${card.footerRight}</span></footer>
    </article>`;
	}
};
// src/components/inspect/mc-inspect-card/mc-inspect-card.ts
if (!customElements.get("mc-inspect-card")) customElements.define("mc-inspect-card", McInspectCard);
// src/components/inspect/mc-inspect-notice/mc-inspect-notice.styles.ts
var McInspectNoticeStyles = i`
  :host {
    display: block;
    color: inherit;
  }
  .box {
    padding: 12px;
    border: 3px solid var(--mc-line-red);
    background: color-mix(in srgb, var(--mc-fill-red) 20%, transparent);
  }
  .heading {
    margin: 0 0 6px;
    font-size: 14px;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }
  .text {
    margin: 0;
    font-size: 13px;
    line-height: 1.45;
  }
  .line {
    margin: 4px 0 0;
    font-size: 13px;
    font-weight: 700;
  }
  :host([tone="blue"]) .box {
    border-color: var(--mc-line-cost);
    background: color-mix(in srgb, var(--mc-fill-cost) 20%, transparent);
  }
  /* Ink on the caution amber on either ground. */
  :host([tone="caution"]) .box {
    background: var(--mc-fill-caution);
    border-color: var(--mc-text-ink-on-hue);
    color: var(--mc-text-ink-on-hue);
  }
  :host([tone="team"]) .box {
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
  }
  :host([tone="team-quiet"]) .box {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .link {
    --chip-color: currentColor;
    --chip-size: 12px;
    --chip-height: 44px;
    margin-top: 4px;
    display: block;
    text-decoration: underline;
  }
`;
// src/components/inspect/mc-inspect-notice/McInspectNotice.ts
/**
* # Inspect notice
* A callout box: a heading in capitals (a star on a Team-Up that is active, so the state is never colour alone), the
* words, bold lines under them and, on the campaign notice, a link to the rule. Tones: `red` (Right now, a note why the
* card cannot be chosen), `blue` (How this works), `caution` (Spent for good), `team` (an active Team-Up, filled) and
* `team-quiet` (one still waiting on a partner). A tap on the link raises `mc-pressed` with `{ type: "rules", query }`.
*
* @element mc-inspect-notice
* @prop notice - `InspectNoticeInput`.
* @attr tone - Reflected from the notice.
* @fires mc-pressed - The link's press (an `mc-chip`).
*/
var McInspectNotice = class extends i$1 {
	static styles = McInspectNoticeStyles;
	static properties = {
		notice: { attribute: false },
		tone: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.notice = null;
		this.tone = "red";
	}
	willUpdate() {
		if (this.notice) this.tone = this.notice.tone;
	}
	render() {
		const notice = this.notice;
		if (!notice) return A;
		return b`<div class="box">
      ${notice.heading ? b`<h4 class="heading">${notice.heading}</h4>` : A}
      <p class="text">${notice.text}</p>
      ${notice.lines.map((line) => b`<p class="line">${line}</p>`)}
      ${notice.link ? b`<mc-chip
              class="link"
              link
              data-stop="notice-link"
              .label=${`${notice.link.label} →`}
              .action=${{
			type: "rules",
			query: notice.link.query
		}}
            ></mc-chip>` : A}
    </div>`;
	}
};
// src/components/inspect/mc-inspect-notice/mc-inspect-notice.ts
if (!customElements.get("mc-inspect-notice")) customElements.define("mc-inspect-notice", McInspectNotice);
// src/components/inspect/mc-inspect-chips/mc-inspect-chips.styles.ts
var McInspectChipsStyles = i`
  :host {
    display: block;
    color: inherit;
  }
  .heading {
    margin: 0 0 6px;
    font-size: var(--mc-small-9, 9px);
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .chip {
    --chip-fill: transparent;
    --chip-color: currentColor;
    --chip-line: currentColor;
    --chip-font: var(--mc-font-body);
    --chip-weight: 700;
    --chip-tracking: 0.1em;
    --chip-size: var(--mc-small-10, 10px);
    --chip-height: 28px;
    --chip-pad: 8px;
    flex: none;
  }
  .plain {
    display: inline-grid;
    place-items: center;
    min-height: 28px;
    padding: 0 8px;
    border: 2px solid currentColor;
    font-size: var(--mc-small-10, 10px);
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }
`;
// src/components/inspect/mc-inspect-chips/McInspectChips.ts
/**
* # Inspect chips
* A labelled, wrapping row of outlined chips: a card's keywords (a tap opens Rules reference at that term), its traits
* (plain words in a box) or the cards attached to it (a tap opens that card in place). Each pressable chip is an `mc-chip`
* that raises `mc-pressed` with its action, a focus stop `chip:<kind>:<id>`.
*
* @element mc-inspect-chips
* @prop row - `InspectChipRowInput`.
* @fires mc-pressed - A chip's press, `{ type: "keyword" | "card", id }`.
*/
var McInspectChips = class extends i$1 {
	static styles = McInspectChipsStyles;
	static properties = { row: { attribute: false } };
	constructor() {
		super();
		this.row = null;
	}
	render() {
		const row = this.row;
		if (!row || row.chips.length === 0) return A;
		return b`${row.heading ? b`<h4 class="heading">${row.heading}</h4>` : A}
      <div class="chips">
        ${c(row.chips, (chip) => chip.action ? `chip:${chip.action.type}:${chip.action.id}` : `plain:${chip.text}`, (chip) => chip.action ? b`<mc-chip
                  class="chip"
                  data-stop=${`chip:${chip.action.type}:${chip.action.id}`}
                  .label=${chip.text}
                  .action=${chip.action}
                ></mc-chip>` : b`<span class="chip plain">${chip.text}</span>`)}
      </div>`;
	}
};
// src/components/inspect/mc-inspect-chips/mc-inspect-chips.ts
if (!customElements.get("mc-inspect-chips")) customElements.define("mc-inspect-chips", McInspectChips);
// src/components/inspect/mc-inspect-history/mc-inspect-history.styles.ts
var McInspectHistoryStyles = i`
  :host {
    display: block;
    color: inherit;
  }
  .heading {
    margin: 0 0 6px;
    font-size: var(--mc-small-9, 9px);
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    opacity: 0.6;
  }
`;
// src/components/inspect/mc-inspect-history/McInspectHistory.ts
/**
* # Inspect history
* "This card, this game": what has happened to this card so far, oldest first, each line with its round tag ("2.04") in a
* column and the words hanging beside it. The list is the owner's to scroll (Rules & state and the sheet's body scroll
* natively), so every line is here and none is cut off. Each line is an `mc-log-line` (history look); needs `@mc/ui` defined.
*
* @element mc-inspect-history
*
* @prop history - `InspectHistoryInput`.
*/
var McInspectHistory = class extends i$1 {
	static styles = McInspectHistoryStyles;
	static properties = { history: { attribute: false } };
	constructor() {
		super();
		this.history = null;
	}
	render() {
		const history = this.history;
		if (!history || history.rows.length === 0) return A;
		return b`<h4 class="heading">${history.heading}</h4>
      <div class="rows" role="list">
        ${history.rows.map((row) => b`<mc-log-line look="history" .tag=${row.tag} .text=${row.text}></mc-log-line>`)}
      </div>`;
	}
};
// src/components/inspect/mc-inspect-history/mc-inspect-history.ts
if (!customElements.get("mc-inspect-history")) customElements.define("mc-inspect-history", McInspectHistory);
// src/components/inspect/shared/inspect-events.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against InspectEventDetail). */
var INSPECT_FEATURE = defineFeature(INSPECT_EVENT, {
	close: {},
	dismiss: {},
	side: {},
	expand: {},
	action: { id: ["string"] },
	keyword: { id: ["string"] },
	card: { id: ["string"] },
	rules: { query: ["string"] }
});
// src/components/inspect/mc-inspect-sections/mc-inspect-sections.styles.ts
var McInspectSectionsStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: var(--inspect-gap, 16px);
    color: var(--mc-text-paper);
  }
  :host([ground="paper"]) {
    color: var(--mc-text-ink);
  }
  .label {
    margin: 0 0 6px;
    font-size: var(--mc-small-9, 9px);
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    opacity: 0.6;
  }
  :host([ground="paper"]) .label {
    color: var(--mc-text-red);
    opacity: 1;
  }
  .cost-row {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .badge {
    display: grid;
    place-items: center;
    width: 52px;
    height: 52px;
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
    font-family: var(--mc-font-display);
    font-size: 36px;
    line-height: 1;
  }
  .cost-words {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }
  .meta {
    font-size: var(--mc-small-10, 10px);
    opacity: 0.6;
  }
  .timing h5 {
    margin: 0 0 2px;
    font-size: 12px;
    font-weight: 700;
  }
  .timing p {
    margin: 0 0 12px;
    font-size: 12px;
    line-height: 1.55;
    opacity: 0.85;
  }
  .note {
    margin: 0;
    font-size: 13px;
    font-weight: 700;
    line-height: 1.4;
    white-space: pre-line;
  }
  .keywords {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .play {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    min-height: 18px;
    font-size: 12px;
  }
  .play span {
    opacity: 0.85;
  }
  .empty {
    margin: 0;
    font-size: 13px;
    opacity: 0.75;
  }
`;
// src/components/inspect/mc-inspect-sections/McInspectSections.ts
/**
* # Inspect sections
* What Rules & state and the phone sheet's body both list under the card's own words, in the order they read: the Team-Up
* and campaign callouts, "Right now" (the engine's own sentence), the per player cost, "How this works", timing, the notes
* (damage, threat, counters, hit points ...), the rows of chips, the keyword definitions, "Your play", the card's history,
* or a line saying there is nothing. `ground` says whether it sits on ink or paper, so the words take the right colour.
* Every press inside (a keyword, a card chip, the campaign link) is relayed as the one `mc-inspect-page` event.
*
* @element mc-inspect-sections
* @prop input - `InspectSectionsInput`.
* @attr ground - ink | paper (reflected from the input).
* @cssprop --inspect-gap - The space between sections (16px; the sheet sets 11px).
* @fires mc-inspect-page - `{ type: "keyword" | "card" | "rules" }`.
*/
var McInspectSections = class extends i$1 {
	static styles = McInspectSectionsStyles;
	static properties = {
		input: { attribute: false },
		ground: {
			type: String,
			reflect: true
		}
	};
	#relay = new FeatureRelay(this, INSPECT_FEATURE);
	constructor() {
		super();
		this.input = null;
		this.ground = "ink";
		this.#relay;
	}
	willUpdate() {
		if (this.input) this.ground = this.input.ground;
	}
	render() {
		const s = this.input;
		if (!s) return A;
		return b`${s.notices.map((notice) => b`<mc-inspect-notice .notice=${notice}></mc-inspect-notice>`)}
    ${s.rightNow ? b`<section>
            <h4 class="label">${s.rightNow.heading}</h4>
            <mc-inspect-notice
              .notice=${{
			tone: "red",
			heading: null,
			text: s.rightNow.text,
			lines: [],
			link: null
		}}
            ></mc-inspect-notice>
          </section>` : A}
    ${s.perPlayer ? b`<section class="cost">
            <h4 class="label">${s.perPlayer.heading}</h4>
            <div class="cost-row">
              <span class="badge">${s.perPlayer.badge}</span>
              <span class="cost-words"
                ><strong>${s.perPlayer.rate}</strong>${s.perPlayer.count ? b`<span class="meta">${s.perPlayer.count}</span>` : A}</span
              >
            </div>
          </section>` : A}
    ${s.howItWorks ? b`<section>
            <h4 class="label">${s.howItWorks.heading}</h4>
            <mc-inspect-notice
              .notice=${{
			tone: "blue",
			heading: null,
			text: s.howItWorks.text,
			lines: [],
			link: null
		}}
            ></mc-inspect-notice>
          </section>` : A}
    ${s.timing ? b`<section>
            <h4 class="label">${s.timing.heading}</h4>
            ${s.timing.entries.map((entry) => b`<div class="timing">
                  <h5>${entry.title}</h5>
                  <p>${entry.text}</p>
                </div>`)}
          </section>` : A}
    ${s.notes.map((note) => b`<section>
          ${note.title ? b`<h4 class="label">${note.title}</h4>` : A}
          <p class="note">${note.text}</p>
        </section>`)}
    ${s.chipRows.map((row) => b`<mc-inspect-chips .row=${row}></mc-inspect-chips>`)}
    ${s.keywords ? b`<section>
            <h4 class="label">${s.keywords.heading}</h4>
            <div class="keywords">
              ${s.keywords.entries.map((entry) => b`<mc-keyword-card
                    .keyword=${{
			id: entry.id,
			term: entry.term,
			definition: entry.definition,
			tone: "plain",
			tail: null
		}}
                  ></mc-keyword-card>`)}
            </div>
          </section>` : A}
    ${s.yourPlay ? b`<section>
            <h4 class="label">${s.yourPlay.heading}</h4>
            ${s.yourPlay.lines.map((line) => b`<div class="play"><span>${line.label}</span><strong>${line.value}</strong></div>`)}
          </section>` : A}
    ${s.history ? b`<mc-inspect-history .history=${s.history}></mc-inspect-history>` : A}
    ${s.empty ? b`<p class="empty">${s.empty}</p>` : A}`;
	}
};
// src/components/inspect/mc-inspect-sections/mc-inspect-sections.ts
if (!customElements.get("mc-inspect-sections")) customElements.define("mc-inspect-sections", McInspectSections);
// src/components/inspect/mc-inspect-actions/mc-inspect-actions.styles.ts
var McInspectActionsStyles = i`
  :host {
    display: block;
    color: var(--mc-text-paper);
    --mc-button-size: 12px;
  }
  .buttons {
    display: flex;
    gap: 9px;
  }
  .buttons[data-stack] {
    flex-direction: column;
    gap: 4px;
  }
  .button {
    flex: 1 1 0;
    min-width: 0;
    height: var(--inspect-button, 52px);
    --mc-button-size: 18px;
  }
  :host([compact]) .buttons {
    gap: 6px;
  }
  :host([compact]) .button[data-id="play"] {
    flex: 1.4 1 0;
  }
  .button[data-id^="ability:"]:not(:first-child) {
    --mc-button-size: 12px;
  }
  .note {
    display: grid;
    place-items: center;
    min-height: var(--inspect-button, 52px);
    margin: 0;
    padding: 6px 10px;
    text-align: center;
    font-size: 14px;
    line-height: 1.35;
    border: 3px solid var(--mc-line-red);
    background: color-mix(in srgb, var(--mc-fill-red) 20%, transparent);
  }
`;
// src/components/inspect/mc-inspect-actions/McInspectActions.ts
/**
* # Inspect actions
* The buttons that act on the card: Play it and Use as resource, a choice's Select and Cancel, one button per usable
* ability, or (when the card cannot be chosen) the note saying why. Each button is a focus stop by its id (`play`, `pay`,
* `choose`, `cancel`, `ability:<n>`) and says `{ type: "action", id }`. A disabled button stays in place, dimmed, with its
* reason as its tooltip ("dim, don't hide").
*
* @element mc-inspect-actions
* @prop input - `InspectActionsInput`.
* @attr compact - Phone sheet: shorter buttons, Play wider than Pay with.
* @fires mc-inspect-page - `{ type: "action", id }`.
*/
var McInspectActions = class extends i$1 {
	static styles = McInspectActionsStyles;
	static properties = {
		input: { attribute: false },
		compact: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.input = null;
		this.compact = false;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		if (input.note) return b`<p class="note" role="note">${input.note}</p>`;
		return b`<div class="buttons" ?data-stack=${input.stack}>
      ${c(input.buttons, (button) => button.id, (button) => b`<mc-button
            class="button"
            data-id=${button.id}
            data-stop=${button.id}
            kind=${button.kind}
            ?display=${button.big}
            ?disabled=${button.disabled !== void 0}
            .reason=${button.disabled ?? ""}
            .label=${button.value ? `${button.label} ${button.value}` : button.label}
            @mc-press=${() => sayInspect(this, {
			type: "action",
			id: button.id
		})}
          ></mc-button>`)}
    </div>`;
	}
};
// src/components/inspect/mc-inspect-actions/mc-inspect-actions.ts
if (!customElements.get("mc-inspect-actions")) customElements.define("mc-inspect-actions", McInspectActions);
// src/components/inspect/mc-inspect-rules/mc-inspect-rules.styles.ts
var McInspectRulesStyles = [ThemeStyles, i`
    :host {
      display: block;
      min-height: 0;
      color: var(--mc-text-paper);
    }
    .panel {
      display: flex;
      flex-direction: column;
      gap: 16px;
      height: 100%;
      min-height: 0;
      padding: 22px;
      background: var(--mc-fill-ink);
      border: 5px solid var(--mc-line-paper);
      box-shadow: 14px 14px 0 rgb(0 0 0 / 0.5);
    }
    :host([compact]) .panel {
      padding: 22px;
    }
    .head {
      display: flex;
      flex: none;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .title {
      margin: 0;
      font-family: var(--mc-font-display);
      font-weight: 400;
      font-size: 24px;
      letter-spacing: 1px;
      text-transform: uppercase;
    }
    .close-wrap {
      position: relative;
      flex: none;
      min-width: 50px;
      height: 44px;
      --mc-button-size: 11px;
    }
    .close {
      width: 100%;
      height: 100%;
      padding: 0 6px;
    }
    .body {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding-right: 6px;
      --mc-scrollbar-width: 6px;
    }
    .side {
      position: relative;
      flex: none;
      height: 44px;
      --mc-button-size: 12px;
    }
    .side mc-button {
      width: 100%;
      height: 100%;
    }
    .foot {
      flex: none;
    }
  `];
// src/components/inspect/mc-inspect-rules/McInspectRules.ts
/**
* # Inspect rules
* The ink "Rules & state" panel beside the card: its title and Esc / Close button (with the B glyph on a pad), the side
* toggle, then the sections the engine, the glossary and the card's history fill in (`mc-inspect-sections`), scrolling
* natively, and the action buttons fixed at the foot (`mc-inspect-actions`). With nothing to say beside an open choice it
* is `compact`: only the action strip.
*
* @element mc-inspect-rules
* @prop input - `InspectRulesInput`.
* @attr compact - Reflected from the input.
* @fires mc-inspect-page - `{ type: "close" | "side" }` from its own buttons; the sections and actions raise the rest.
*/
var McInspectRules = class extends i$1 {
	static styles = McInspectRulesStyles;
	static properties = {
		input: { attribute: false },
		compact: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.input = null;
		this.compact = false;
	}
	/** The sections' scroller, for the pad's right stick. */
	get scroller() {
		return this.renderRoot.querySelector(".body");
	}
	willUpdate() {
		if (this.input) this.compact = this.input.compact;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		const closeShift = glyphLabelShift(input.closeGlyph ?? void 0);
		return b`<section class="panel">
      ${input.compact ? A : b`<header class="head">
                <h2 class="title">${input.title}</h2>
                <div class="close-wrap">
                  <mc-button
                    class="close"
                    kind="onInk"
                    data-stop="close"
                    style=${`--mc-label-shift:${closeShift}px`}
                    .label=${input.closeLabel}
                    @mc-press=${() => sayInspect(this, { type: "close" })}
                  ></mc-button>
                  <mc-glyph-hint .glyph=${input.closeGlyph}></mc-glyph-hint>
                </div>
              </header>
              <div class="body scroller">
                ${input.side ? b`<div class="side">
                        <mc-button
                          kind="onInk"
                          data-stop="side"
                          style=${`--mc-label-shift:${glyphLabelShift(input.side.glyph ?? void 0)}px`}
                          .label=${input.side.label}
                          @mc-press=${() => sayInspect(this, { type: "side" })}
                        ></mc-button>
                        <mc-glyph-hint .glyph=${input.side.glyph}></mc-glyph-hint>
                      </div>` : A}
                <mc-inspect-sections .input=${input.sections}></mc-inspect-sections>
              </div>`}
      <footer class="foot"><mc-inspect-actions .input=${input.actions}></mc-inspect-actions></footer>
    </section>`;
	}
};
// src/components/inspect/mc-inspect-rules/mc-inspect-rules.ts
if (!customElements.get("mc-inspect-rules")) customElements.define("mc-inspect-rules", McInspectRules);
// src/components/inspect/mc-inspect-sheet/mc-inspect-sheet.styles.ts
var McInspectSheetStyles = [ThemeStyles, i`
    :host {
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      height: 100%;
      min-height: 0;
      pointer-events: none;
      color: var(--mc-text-ink);
    }
    .sheet {
      display: flex;
      flex-direction: column;
      min-height: 0;
      max-height: 78%;
      background: var(--mc-fill-paper);
      border: 4px solid var(--mc-line-paper);
      pointer-events: auto;
    }
    :host([stacked]) .sheet {
      max-height: 92%;
    }
    :host([expanded]) .sheet {
      height: 100%;
      max-height: 100%;
    }
    .handle {
      display: grid;
      place-items: center;
      flex: none;
      height: 18px;
    }
    .pill {
      width: 44px;
      height: 4px;
      background: color-mix(in srgb, var(--mc-fill-ink) 35%, transparent);
    }
    .body {
      flex: 1 1 auto;
      min-height: 0;
      padding: 0 14px 12px;
      display: flex;
      flex-direction: column;
      gap: 11px;
    }
    .top {
      display: flex;
      gap: 11px;
    }
    :host([stacked]) .top {
      flex-direction: column;
    }
    .art {
      position: relative;
      flex: none;
      display: grid;
      place-items: center;
      width: 116px;
      aspect-ratio: 1 / var(--art-aspect, 1.414);
      max-height: 164px;
      background: var(--mc-fill-parchment);
      border: 4px solid var(--mc-line-ink);
    }
    :host([stacked]) .art {
      width: 100%;
      max-height: none;
    }
    .missing {
      font-size: var(--mc-small-10, 10px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.6;
    }
    .col {
      flex: 1 1 auto;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .name {
      margin: 0;
      font-family: var(--mc-font-display);
      font-weight: 400;
      font-size: 26px;
      line-height: 1.05;
      letter-spacing: 0.4px;
      text-transform: uppercase;
      overflow-wrap: anywhere;
    }
    .name span {
      display: block;
    }
    .type {
      margin: -4px 0 0;
      font-size: var(--mc-small-10, 10px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.7;
    }
    .stats {
      margin: 0;
      font-family: var(--mc-font-display);
      font-size: 18px;
      letter-spacing: 1px;
    }
    .rules {
      margin: 0;
      font-size: var(--sheet-body, 13px);
      line-height: 1.4;
      white-space: pre-line;
    }
    .errata {
      margin: 4px 0 0;
      font-size: var(--mc-small-9, 9px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.6;
    }
    .printed {
      margin: 0;
      font-size: 11px;
      line-height: 1.4;
      white-space: pre-line;
      opacity: 0.8;
    }
    .flavor {
      margin: 0;
      font-size: 11px;
      font-style: italic;
      opacity: 0.65;
      white-space: pre-line;
    }
    .foot {
      flex: none;
      display: flex;
      flex-direction: column;
      gap: 7px;
      padding: 9px 12px 13px;
      background: var(--mc-fill-ink);
      color: var(--mc-text-paper);
      --inspect-button: 48px;
    }
    .quiet {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, 1fr);
      gap: 6px;
      height: 44px;
      --mc-button-size: 11px;
    }
    .glyphed {
      position: relative;
      min-width: 0;
    }
    .glyphed mc-button,
    .quiet > mc-button {
      width: 100%;
      height: 100%;
    }
  `];
// src/components/inspect/mc-inspect-sheet/McInspectSheet.ts
/**
* # Inspect sheet
* The phone's bottom sheet over the dimmed board: a grab handle, one natively scrolling body, and an ink footer. The body
* is the scan (a full-width picture over the text on a portrait phone, a small thumbnail beside it on a sideways one), the
* name, type line and live stats, the notes and chips, the card's words, then Team-Up, campaign and Right now callouts,
* the keyword definitions, Your play and the history. The footer has the primary row (Play and Pay with, a choice, or the
* abilities) over a quiet row (Full rules text or Collapse, Close, the side toggle). Full rules text grows the sheet to
* the whole screen. The picture box (`artArea`) is left for the scene to draw the scan through the region's hole; the
* scene reads `scroller` to follow the body's scroll.
*
* @element mc-inspect-sheet
* @prop input - `InspectSheetInput`.
* @attr expanded - Reflected from the input: the sheet fills the screen.
* @attr stacked - Reflected from the input: the scan spans the sheet.
* @fires mc-inspect-page - `{ type: "close" | "side" | "expand" }`; the sections and actions raise the rest.
*/
var McInspectSheet = class extends i$1 {
	static styles = McInspectSheetStyles;
	static properties = {
		input: { attribute: false },
		expanded: {
			type: Boolean,
			reflect: true
		},
		stacked: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.input = null;
		this.expanded = false;
		this.stacked = false;
	}
	/** The body's scroller: the scene follows it with the picture, and the pad's stick scrolls it. */
	get scroller() {
		return this.renderRoot.querySelector(".body");
	}
	/** The picture's box, for the scene to draw the scan in. */
	get artArea() {
		return this.renderRoot.querySelector(".art");
	}
	willUpdate() {
		const input = this.input;
		if (!input) return;
		this.expanded = input.expanded;
		this.stacked = input.stacked;
		this.style.setProperty("--art-aspect", String(input.card.artAspect));
		this.style.setProperty("--sheet-body", input.card.largeText ? "16px" : "13px");
	}
	#quiet(input) {
		const shift = (glyph) => `--mc-label-shift:${glyphLabelShift(glyph ?? void 0)}px`;
		if (input.hidden) return b`<mc-button
        kind="onInk"
        wrap
        data-stop="close"
        .label=${input.closeLabel}
        @mc-press=${() => sayInspect(this, { type: "close" })}
      ></mc-button>`;
		return b`<mc-button
        kind="onInk"
        wrap
        data-stop="expand"
        .label=${input.expandLabel}
        @mc-press=${() => sayInspect(this, { type: "expand" })}
      ></mc-button>
      <div class="glyphed">
        <mc-button
          kind="onInk"
          wrap
          data-stop="close"
          style=${shift(input.closeGlyph)}
          .label=${input.closeLabel}
          @mc-press=${() => sayInspect(this, { type: "close" })}
        ></mc-button>
        <mc-glyph-hint .glyph=${input.closeGlyph}></mc-glyph-hint>
      </div>
      ${input.side ? b`<div class="glyphed">
              <mc-button
                kind="onInk"
                wrap
                data-stop="side"
                style=${shift(input.side.glyph)}
                .label=${input.side.label}
                @mc-press=${() => sayInspect(this, { type: "side" })}
              ></mc-button>
              <mc-glyph-hint .glyph=${input.side.glyph}></mc-glyph-hint>
            </div>` : A}`;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		const card = input.card;
		return b`<section class="sheet">
      <div class="handle"><span class="pill"></span></div>
      <div class="body scroller">
        <div class="top">
          <div class="art" role="img" aria-label=${card.name}>
            ${card.artMissing ? b`<span class="missing">${card.artMissing}</span>` : A}
          </div>
          <div class="col">
            <h2 class="name"><span>${card.name}</span></h2>
            <p class="type">${card.typeLine}</p>
            ${card.stats ? b`<p class="stats">${card.stats}</p>` : A}
            <mc-inspect-sections .input=${input.header} style="--inspect-gap: 7px"></mc-inspect-sections>
            <p class="rules">${card.rulesText}</p>
            ${card.printed ? b`<h4 class="errata">${card.printed.label}</h4>
                    <p class="printed">${card.printed.text}</p>` : A}
            ${card.flavor ? b`<p class="flavor">${card.flavor}</p>` : A}
          </div>
        </div>
        <mc-inspect-sections .input=${input.sections} style="--inspect-gap: 11px"></mc-inspect-sections>
      </div>
      <footer class="foot">
        <mc-inspect-actions compact .input=${input.actions}></mc-inspect-actions>
        <div class="quiet" data-count=${input.hidden ? 1 : input.side ? 3 : 2}>${this.#quiet(input)}</div>
      </footer>
    </section>`;
	}
};
// src/components/inspect/mc-inspect-sheet/mc-inspect-sheet.ts
if (!customElements.get("mc-inspect-sheet")) customElements.define("mc-inspect-sheet", McInspectSheet);
// src/views/inspect/mc-inspect-page/mc-inspect-page.styles.ts
var McInspectPageStyles = i`
  :host {
    display: block;
    position: absolute;
    inset: 0;
    container-type: size;
    --strip: 0px;
  }
  .scrim {
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--mc-fill-void) 90%, transparent);
  }
  /* The panels' felt ground: D08's dot grid. */
  :host([mode="panels"]) .scrim {
    background-image: radial-gradient(color-mix(in srgb, var(--mc-text-paper) 9%, transparent) 1px, transparent 1px);
    background-size: 8px 8px;
    background-color: color-mix(in srgb, var(--mc-fill-void) 90%, transparent);
  }
  :host([mode="sheet"]) .scrim {
    background: color-mix(in srgb, var(--mc-fill-void) 72%, transparent);
  }
  .stage {
    position: absolute;
    inset: 0 0 var(--strip) 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: clamp(24px, 3cqw, 70px);
    pointer-events: none;
  }
  .pair {
    display: flex;
    align-items: stretch;
    justify-content: center;
    gap: clamp(10px, 1.8cqw, 26px);
    width: 100%;
    min-height: 0;
    max-height: calc(100% - 24px);
    pointer-events: none;
  }
  .pair > * {
    min-height: min(320px, 100%);
    pointer-events: auto;
  }
  mc-inspect-card {
    flex: 0 1 clamp(400px, 50cqh, 520px);
    min-width: 0;
    max-width: 47%;
  }
  mc-inspect-rules {
    flex: 0 1 440px;
    min-width: 0;
  }
  .hint {
    flex: none;
    display: flex;
    align-items: center;
    gap: 6px;
    height: 24px;
    margin: 0;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.15em;
    text-transform: uppercase;
    color: var(--mc-text-paper);
    opacity: 0.6;
  }
  .glyph {
    position: relative;
    display: inline-block;
    width: 40px;
    height: 18px;
  }
  .sheet-wrap {
    position: absolute;
    inset: 0 0 var(--strip) 0;
    pointer-events: none;
  }
  .strip {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: var(--strip);
  }
`;
// src/views/inspect/mc-inspect-page/mc-inspect-page.ts
/**
* # Inspect (page)
* The whole Inspect overlay as one element that only composes: the scrim, then either the card panel beside the ink
* Rules & state panel with the hint row under them (every form factor but a phone), or the bottom sheet (a phone). The
* card's picture is drawn in the canvas and shown through the hole the scene leaves at `artArea`; the guide's strip, when
* one is up, is the canvas's too, at `stripArea`. A tap on the scrim dismisses. The scene mounts it in an overlay
* `DomRegion` (`dom/element-popup.ts`), sets `input` and listens for `mc-inspect-page`.
*
* @element mc-inspect-page
* @prop input - `InspectPageInput`.
* @attr mode - panels | sheet (reflected from the input).
* @fires mc-inspect-page - `InspectEventDetail`, from any part.
*/
var McInspectPage = class extends i$1 {
	static styles = [ThemeStyles, McInspectPageStyles];
	static properties = {
		input: { attribute: false },
		mode: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.input = null;
		this.mode = "panels";
	}
	/** The picture's box, in whichever shape is up. */
	get artArea() {
		const root = this.renderRoot;
		return root.querySelector("mc-inspect-card")?.artArea ?? root.querySelector("mc-inspect-sheet")?.artArea ?? null;
	}
	/** The text that scrolls: the sheet's body, or Rules & state's sections. */
	get scroller() {
		const root = this.renderRoot;
		return root.querySelector("mc-inspect-sheet")?.scroller ?? root.querySelector("mc-inspect-rules")?.scroller ?? null;
	}
	/** Where the canvas draws the guide's strip, or null when none is up. */
	get stripArea() {
		return this.renderRoot.querySelector(".strip");
	}
	willUpdate() {
		if (!this.input) return;
		this.mode = this.input.mode;
		this.style.setProperty("--strip", `${this.input.stripHeight}px`);
	}
	#hint(input) {
		const { lead, close, glyph } = input.hint;
		return b`<p class="hint">
      <span>${lead}</span>${glyph ? b`<span class="glyph"><mc-glyph-hint .glyph=${glyph}></mc-glyph-hint></span><span>${close}</span>` : A}
    </p>`;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		return b`<div class="scrim" ${tapped(() => sayInspect(this, { type: "dismiss" }))}></div>
      ${input.mode === "sheet" && input.sheet ? b`<div class="sheet-wrap">
              <mc-inspect-sheet .input=${input.sheet}></mc-inspect-sheet>
            </div>` : b`<div class="stage">
              <div class="pair">
                <mc-inspect-card .card=${input.card}></mc-inspect-card>
                ${input.rules ? b`<mc-inspect-rules .input=${input.rules}></mc-inspect-rules>` : A}
              </div>
              ${this.#hint(input)}
            </div>`}
      ${input.stripHeight > 0 ? b`<div class="strip"></div>` : A}`;
	}
};
if (!customElements.get("mc-inspect-page")) customElements.define("mc-inspect-page", McInspectPage);
// src/progression/card-play.ts
/** How long folded insights are reused before the saves are read again. */
var KEEP_MS = 3e4;
var cached = null;
/** The insights, folded now or within the last `KEEP_MS`. */
function deckInsightsNow(listSaves, now = Date.now(), load = loadDeckInsights) {
	if (!cached || now - cached.at > KEEP_MS) {
		const insights = listSaves().then((saves) => load(saves));
		cached = {
			at: now,
			insights
		};
		insights.catch(() => {
			if (cached?.insights === insights) cached = null;
		});
	}
	return cached.insights;
}
/** Player card types Inspect shows "Your play" for: ones that sit in a deck. */
var DECK_TYPES = /* @__PURE__ */ new Set([
	"ally",
	"event",
	"support",
	"upgrade",
	"resource",
	"player_side_scheme"
]);
/** The section for `cardId`, with `identityCardId`'s games only when given; null for a card with nothing to say. */
function cardPlaySectionOf(insights, cardId, identityCardId, names) {
	if (!DECK_TYPES.has(names.cardType(cardId) ?? "")) return null;
	const lines = cardPlayOf(insights, cardId, identityCardId, names);
	if (!lines) return null;
	const hero = identityCardId ? (names.cardName(identityCardId) ?? identityCardId).replace(/ \(.*\)$/, "") : null;
	return {
		title: hero ? `Your play with ${hero}` : "Your play",
		lines
	};
}
// src/view/inspect-mode.ts
/** The shape for a viewport: the sheet for a phone, the pair for everything else. */
function inspectModeOf(viewport) {
	return formFactorFor(viewport.width, viewport.height) === "phone" ? "sheet" : "panels";
}
/** D08's own 250px art band at its own 400px panel width. */
var PANEL_ART_ASPECT = 250 / 400;
/** P14's own 116x164 thumbnail. */
var SHEET_THUMB = {
	width: 116,
	height: 164
};
var isLandscape = (scan) => scan !== null && scan.width > 0 && scan.height > 0 && scan.width > scan.height;
/**
* The card panel's picture box. A landscape scan (a main scheme, a villain stage) gets a band as tall as the card, not
* the portrait-friendly desktop band; otherwise a desktop gets the taller band and a tablet D08's.
*/
function panelArtAspect(scan, desktop) {
	if (isLandscape(scan)) return scan.height / scan.width;
	return desktop ? 1 : PANEL_ART_ASPECT;
}
/**
* The thumbnail box for a scan of `source` pixels: the portrait box as is, but a landscape scan gets a box only as tall
* as the card, so the art is not letterboxed in bands of empty parchment. `null` (the scan has not loaded yet, or there
* is none) keeps the portrait box.
*/
function thumbSizeFor(source) {
	if (!isLandscape(source)) return SHEET_THUMB;
	return {
		width: SHEET_THUMB.width,
		height: Math.min(SHEET_THUMB.height, Math.round(SHEET_THUMB.width * source.height / source.width))
	};
}
/** Portrait phone (taller than wide): the sheet stacks a full-width scan over the text. Landscape keeps the thumbnail beside it. */
function sheetStacked(viewport, inspectCard = "large") {
	return inspectCard === "large" && viewport.width < viewport.height;
}
/** The sheet's picture box, height over width: a stacked sheet follows the scan, a side-by-side one the thumbnail. */
function sheetArtAspect(scan, stacked) {
	if (stacked) return scan && scan.width > 0 && scan.height > 0 ? scan.height / scan.width : SHEET_THUMB.height / SHEET_THUMB.width;
	const thumb = thumbSizeFor(scan);
	return thumb.height / thumb.width;
}
function rulesPanelMode(sectionCount, historyCount, choiceOpen) {
	if (sectionCount > 0 || historyCount > 0) return "full";
	return choiceOpen ? "compact" : "full";
}
// src/scenes/inspect/art.ts
/** Requests the scan (a redraw asks again every time) and says whether it is loaded and how big it is. */
function artStateOf(scene, art) {
	const key = cardArt(scene).request(scene, art);
	if (!key || !scene.textures.exists(key)) return {
		key: null,
		scan: null
	};
	const image = scene.textures.get(key).getSourceImage();
	return {
		key,
		scan: {
			width: image.width,
			height: image.height
		}
	};
}
var ArtLayer = class {
	#objects = [];
	#scene;
	constructor(scene) {
		this.#scene = scene;
	}
	/** Draws the scan, `contain`ed in `rect`, over parchment; `alpha` follows the page's fade, `dy` its slide. */
	draw(key, rect, alpha, dy) {
		this.clear();
		if (!key || !rect || rect.width <= 0 || rect.height <= 0) return;
		const at = {
			...rect,
			y: rect.y + dy
		};
		const ground = this.#scene.add.graphics();
		ground.fillStyle(surface.parchment.hex, 1).fillRect(at.x, at.y, at.width, at.height).setAlpha(alpha);
		const image = drawArt(this.#scene, key, at);
		image?.setAlpha(alpha);
		this.#objects = image ? [ground, image] : [ground];
	}
	clear() {
		for (const object of this.#objects) object.destroy();
		this.#objects = [];
	}
};
// src/scenes/inspect/actions-model.ts
/**
* The buttons that act on the inspected card, from the view model and the engine's own answers (`status.playable`,
* `abilities`, the open choice): which are shown, what they say, which is dimmed and why, and what each runs. A button is
* never offered because the client guessed it was legal: the engine's `legalActions` already decided, in the model.
*/
/**
* One button per usable ability, led by "Play it" for a hand card whose play is listed too: Slingshot (50013) is an ally to
* play for 3 as well as "Spend a [energy] resource → put Slingshot into play from your hand" (issue #634), and with only
* the ability buttons a phone, whose tap opens this sheet, had no way to play her.
*/
function abilityButtons(ctx, ops) {
	const instanceId = ctx.instanceId;
	const uses = ctx.model.abilities.map((ability, index) => ({
		id: `ability:${index}`,
		label: ability.label,
		run: () => {
			ops.close();
			const source = ability.sourceInstanceId ?? instanceId;
			if (source) ops.useAbility(source, ability.abilityId);
		}
	}));
	if (!ctx.playListed) return uses;
	return [{
		id: "play",
		label: t("inspect.play"),
		run: () => {
			ops.close();
			if (instanceId) ops.play(instanceId);
		}
	}, ...uses];
}
var payWithOf = (ctx, ops) => () => {
	const instanceId = ctx.instanceId;
	ops.close();
	if (instanceId) ops.payWith(instanceId);
};
var playOf = (ctx, ops) => () => {
	const instanceId = ctx.instanceId;
	ops.close();
	if (instanceId) ops.play(instanceId);
};
var chooseOf = (ctx, ops) => {
	const optionId = ctx.choice?.optionId ?? "";
	return () => {
		ops.close();
		ops.choose(optionId);
	};
};
/** The "Rules & state" panel's buttons (every shape but a phone). */
function panelActions(ctx, ops) {
	const { model } = ctx;
	const runs = /* @__PURE__ */ new Map();
	const none = {
		input: {
			buttons: [],
			stack: false,
			note: null
		},
		runs,
		primary: null
	};
	if (ctx.note) return {
		...none,
		input: {
			buttons: [],
			stack: false,
			note: ctx.note
		}
	};
	if (ctx.choice) {
		runs.set("choose", chooseOf(ctx, ops));
		runs.set("cancel", ops.close);
		return {
			input: {
				stack: false,
				note: null,
				buttons: [{
					id: "choose",
					label: ctx.choice.label,
					kind: "primary",
					big: true
				}, {
					id: "cancel",
					label: t("inspect.cancel"),
					kind: "quiet",
					big: false
				}]
			},
			runs,
			primary: "choose"
		};
	}
	if (model.abilities.length > 0) {
		const uses = abilityButtons(ctx, ops);
		for (const use of uses) runs.set(use.id, use.run);
		return {
			input: {
				stack: uses.length > 1,
				note: null,
				buttons: uses.map((use, index) => ({
					id: use.id,
					label: use.label,
					kind: index === 0 ? "primary" : "secondary",
					big: uses.length === 1
				}))
			},
			runs,
			primary: uses[0]?.id ?? null
		};
	}
	const showPlay = model.status.playable === true;
	const showPay = model.resourceIcons.length > 0 && (ctx.isHandCard || ctx.spendableTucked);
	const buttons = [];
	let primary = null;
	if (showPlay) {
		runs.set("play", playOf(ctx, ops));
		primary = "play";
		buttons.push({
			id: "play",
			label: t("inspect.play"),
			kind: "primary",
			big: true,
			...model.perPlayerCost && model.currentCost !== null ? { value: String(model.currentCost) } : {}
		});
	}
	if (showPay) {
		const enabled = model.canPayAsResource;
		runs.set("pay", payWithOf(ctx, ops));
		if (enabled && !showPlay) primary = "pay";
		buttons.push({
			id: "pay",
			label: t("inspect.useAsResource"),
			kind: "onInk",
			big: !showPlay,
			...enabled ? {} : { disabled: t("inspect.openPayFirst") }
		});
	}
	return {
		input: {
			buttons,
			stack: false,
			note: null
		},
		runs,
		primary
	};
}
/** The phone sheet's footer buttons: "dim, don't hide", so Play stays in place when it cannot be pressed now. */
function sheetActions(ctx, ops) {
	const { model } = ctx;
	const runs = /* @__PURE__ */ new Map();
	const built = (buttons, primary) => ({
		input: {
			buttons,
			stack: false,
			note: null
		},
		runs,
		primary
	});
	if (ctx.choice) {
		runs.set("choose", chooseOf(ctx, ops));
		return built([{
			id: "choose",
			label: ctx.choice.label,
			kind: "primary",
			big: false
		}], "choose");
	}
	if (ctx.note) return built([{
		id: "note",
		label: t("inspect.cantChoose"),
		kind: "primary",
		big: false,
		disabled: ctx.note
	}], null);
	if (model.abilities.length > 0) {
		const uses = abilityButtons(ctx, ops);
		for (const use of uses) runs.set(use.id, use.run);
		return built(uses.map((use, index) => ({
			id: use.id,
			label: use.label,
			kind: index === 0 ? "primary" : "onInk",
			big: false
		})), uses[0]?.id ?? null);
	}
	const canPlay = model.status.playable === true;
	const showPlay = canPlay || model.status.playable === false && ctx.isHandCard;
	const showPay = model.resourceIcons.length > 0 && (ctx.isHandCard || ctx.spendableTucked);
	const buttons = [];
	let primary = null;
	if (showPlay) {
		runs.set("play", playOf(ctx, ops));
		if (canPlay) primary = "play";
		buttons.push({
			id: "play",
			label: t("inspect.playShort"),
			kind: "primary",
			big: false,
			...model.currentCost !== null ? { value: String(model.currentCost) } : {},
			...canPlay ? {} : { disabled: model.status.message ?? "" }
		});
	}
	if (showPay) {
		const enabled = model.canPayAsResource;
		runs.set("pay", payWithOf(ctx, ops));
		if (enabled && !canPlay) primary = "pay";
		buttons.push({
			id: "pay",
			label: t("inspect.payWith"),
			kind: "onInk",
			big: false,
			...enabled ? {} : { disabled: t("inspect.openPayFirst") }
		});
	}
	return built(buttons, primary);
}
// src/scenes/inspect/card-model.ts
/** "energy" to "E", the letter drawn inside a resource pip so its type is never colour-only. */
function resourcePipGlyph(icon) {
	switch (icon) {
		case "physical": return "P";
		case "mental": return "M";
		case "energy": return "E";
		case "wild": return "W";
	}
}
/** "generates 2 energy when spent": the pips grouped by type, so two energy pips read as "2 energy" rather than "energy, energy". */
function resourcePipLabel(model) {
	const counts = /* @__PURE__ */ new Map();
	for (const icon of model.resourceIcons) counts.set(icon, (counts.get(icon) ?? 0) + 1);
	const list = [...counts.entries()].map(([type, count]) => `${count} ${t(`deckBuilder.icon.${type}`).toLowerCase()}`);
	return t("inspect.pips", { list: list.join(", ") });
}
function cardFaceOf(model, options) {
	const perPlayer = model.perPlayerCost;
	return {
		name: model.name,
		typeLine: model.typeLine,
		cost: model.cost === null ? null : {
			value: String(model.cost),
			caption: perPlayer ? t("inspect.perPlayerCaption", { rate: perPlayer.rate }) : null
		},
		stats: model.stats.length > 0 ? statLineOf(model.stats) : null,
		rulesText: model.rulesText,
		printed: model.printedText ? {
			label: t("inspect.printedText"),
			text: model.printedText
		} : null,
		flavor: model.flavor,
		pips: model.resourceIcons.length > 0 ? {
			icons: model.resourceIcons.map(resourcePipGlyph),
			label: resourcePipLabel(model)
		} : null,
		footerLeft: model.footerLeft,
		footerRight: model.footerRight,
		artMissing: options.hasArt ? null : model.hidden ? t("inspect.facedown") : t("inspect.noScan"),
		artAspect: options.artAspect,
		largeText: options.largeText
	};
}
// src/scenes/inspect/sections-model.ts
/**
* The sections Rules & state and the phone sheet list under a card's own words, from the view model. Every sentence about
* the rules (the engine's verdict, the glossary's definitions, the notes) is the view model's; this only orders them,
* puts them under their translated labels and says which are shown in which shape. It decides no rules.
*/
/** "Playable. Cost 3 — you have 2 resources committed, 1 short. Legal targets: …": the engine's own sentence, never this scene's invention. */
function rightNowSentence(model) {
	const sentence = [
		model.status.message,
		model.priceNote,
		model.resourceNote,
		model.status.targets.length > 0 ? t("inspect.legalTargets", { targets: model.status.targets.join(", ") }) : null
	].filter((part) => Boolean(part)).map((part) => /[.!?]$/.test(part) ? part : `${part}.`).join(" ");
	return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}
/** The notes beside damage and threat that wave 8 adds, each with the title its section carries. */
function extraNotesOf(model) {
	const note = (title, lines) => ({
		title: t(title),
		text: lines.join("\n")
	});
	return [
		...model.hitPointFloorNote ? [note("inspect.note.hitPoints", [model.hitPointFloorNote])] : [],
		...model.resourceIconNote ? [note("inspect.note.icons", [model.resourceIconNote])] : [],
		...model.attackBarNote ? [note("inspect.note.attacks", [model.attackBarNote])] : [],
		...model.reverseNote ? [note("inspect.note.otherSide", [model.reverseNote])] : [],
		...model.forcedNote ? [note("inspect.note.forced", [model.forcedNote])] : [],
		...model.areaNotes.length > 0 ? [note("inspect.note.area", model.areaNotes)] : []
	];
}
/** "Attached to" / "Attached": the cards hanging on this one, each a chip that opens it, and the host a chip back. */
function linkRowsOf(model) {
	const links = model.attached;
	if (!links) return [];
	const chip = (link) => ({
		text: link.name,
		action: {
			type: "card",
			id: link.instanceId
		}
	});
	return [...links.host ? [{
		heading: t("inspect.attachedTo"),
		chips: [chip(links.host)]
	}] : [], ...links.attachments.length > 0 ? [{
		heading: t("inspect.attached"),
		chips: links.attachments.map(chip)
	}] : []];
}
function keywordChips(model, heading) {
	if (model.keywordChips.length === 0) return null;
	return {
		heading,
		chips: model.keywordChips.map((chip) => ({
			text: chip.text,
			action: chip.glossaryId ? {
				type: "keyword",
				id: chip.glossaryId
			} : null
		}))
	};
}
/** The Team-Up callout leads everything, then "Spent for good": the one thing on a card a player cannot take back. */
function noticesOf(model) {
	const out = [];
	const team = model.teamUpNotice;
	if (team) {
		const loud = team.kind === "active" || team.kind === "completes";
		out.push({
			tone: loud ? "team" : "team-quiet",
			heading: loud ? `★ ${team.heading}` : team.heading,
			text: team.text,
			lines: team.lines,
			link: null
		});
	}
	const campaign = model.campaignNotice;
	if (campaign) out.push({
		tone: "caution",
		heading: campaign.heading,
		text: campaign.text,
		lines: [],
		link: {
			label: campaign.linkLabel,
			query: campaign.rulesQuery
		}
	});
	return out;
}
var COUNT_NOTES = [
	["damageNote", "inspect.damage"],
	["threatNote", "inspect.threat"],
	["counterNote", "inspect.counters"]
];
function countNotes(model, titled) {
	return COUNT_NOTES.flatMap(([field, title]) => {
		const text = model[field];
		return text ? [{
			title: titled ? t(title) : "",
			text
		}] : [];
	});
}
var baseSections = (ground) => ({
	ground,
	notices: [],
	rightNow: null,
	perPlayer: null,
	howItWorks: null,
	timing: null,
	notes: [],
	chipRows: [],
	keywords: null,
	yourPlay: null,
	history: null,
	empty: null
});
var perPlayerOf = (model) => {
	const cost = model.perPlayerCost;
	if (!cost) return null;
	return {
		heading: t("inspect.cost"),
		badge: String(model.cost ?? cost.rate),
		rate: cost.rateLabel,
		count: cost.countLabel ?? null
	};
};
var yourPlayOf = (ctx) => ctx.yourPlay ? {
	heading: ctx.yourPlay.title,
	lines: ctx.yourPlay.lines
} : null;
var historyOf = (model, heading) => model.history.length > 0 ? {
	heading,
	rows: model.history.map((line) => ({
		tag: line.roundTag,
		text: line.text
	}))
} : null;
/** Whether the panel shows "Right now": skipped while this card is the answer to an open decision. */
var panelRightNow = (ctx) => Boolean(ctx.model.status.message || ctx.model.priceNote || ctx.model.resourceNote) && !ctx.choice;
/** The panel's sections, in D08's own order. */
function panelSections(ctx) {
	const { model } = ctx;
	const traits = model.traits.length > 0 ? {
		heading: t("inspect.traits"),
		chips: model.traits.map((text) => ({
			text,
			action: null
		}))
	} : null;
	const keywords = keywordChips(model, t("inspect.keywordsOnCard"));
	return {
		...baseSections("ink"),
		notices: noticesOf(model),
		rightNow: panelRightNow(ctx) ? {
			heading: t("inspect.rightNow"),
			text: rightNowSentence(model)
		} : null,
		perPlayer: perPlayerOf(model),
		howItWorks: ctx.howItWorksOn && model.howItWorks ? {
			heading: t("inspect.howItWorks"),
			text: model.howItWorks
		} : null,
		timing: model.timing.length > 0 ? {
			heading: t("inspect.timing"),
			entries: model.timing.map((entry) => ({
				title: entry.label,
				text: `${entry.definition} (${entry.citeLabel})`
			}))
		} : null,
		notes: [...countNotes(model, true), ...extraNotesOf(model)],
		chipRows: [
			...linkRowsOf(model),
			...keywords ? [keywords] : [],
			...traits ? [traits] : []
		],
		yourPlay: yourPlayOf(ctx),
		history: historyOf(model, t("inspect.history"))
	};
}
/** How many sections the panel has: nothing, with no history either, and no side toggle, makes it say so (or go compact). */
function panelSectionCount(sections, ctx) {
	return (ctx.sideToggle ? 1 : 0) + sections.notices.length + (sections.rightNow ? 1 : 0) + (sections.perPlayer ? 1 : 0) + (sections.howItWorks ? 1 : 0) + (sections.timing ? 1 : 0) + sections.notes.length + sections.chipRows.length + (sections.yourPlay ? 1 : 0);
}
/** The sheet's header column, under the type line: the live notes and the chips that open Rules or another card. */
function sheetHeader(ctx) {
	const { model } = ctx;
	const keywords = keywordChips(model, "");
	return {
		...baseSections("paper"),
		perPlayer: perPlayerOf(model),
		notes: [...countNotes(model, false), ...extraNotesOf(model).map((note) => ({
			title: "",
			text: note.text
		}))],
		chipRows: [...linkRowsOf(model), ...keywords ? [keywords] : []]
	};
}
/**
* The sheet's body after the card's words: the callouts, "Right now" for a card that cannot be played (a playable card's
* footer already says so), each keyword defined, "Your play" and the history.
*/
function sheetSections(ctx) {
	const { model } = ctx;
	const sentence = rightNowSentence(model);
	return {
		...baseSections("paper"),
		notices: noticesOf(model),
		rightNow: (model.status.playable === false || model.resourceNote) && sentence ? {
			heading: t("inspect.rightNow"),
			text: sentence
		} : null,
		keywords: model.keywordDefinitions.length > 0 ? {
			heading: t("inspect.keywords"),
			entries: model.keywordDefinitions.map((entry) => ({
				id: entry.label,
				term: entry.label,
				definition: entry.definition
			}))
		} : null,
		yourPlay: yourPlayOf(ctx),
		history: historyOf(model, t("inspect.historyShort"))
	};
}
// src/scenes/inspect/page-model.ts
/**
* Everything `mc-inspect-page` shows, assembled from the view model, the scene's state and the table's answers. The
* scene sets the result on the page; the page decides nothing and measures nothing.
*/
function hintOf(ctx) {
	const stepper = ctx.siblingCount > 1 ? t("inspect.hint.stepper") : "";
	if (ctx.padWording && ctx.glyphs.hint) return {
		lead: stepper.trimEnd(),
		close: t("inspect.hint.toClose"),
		glyph: ctx.glyphs.hint
	};
	return {
		lead: `${stepper}${t("inspect.hint.dismiss")}`,
		close: "",
		glyph: null
	};
}
function rulesOf(ctx, built) {
	const sections = panelSections(ctx);
	const count = panelSectionCount(sections, ctx);
	const compact = rulesPanelMode(count, ctx.model.history.length, Boolean(ctx.choice) && !ctx.note) === "compact";
	const empty = !compact && count === 0 && ctx.model.history.length === 0 ? t("inspect.empty") : null;
	return {
		compact,
		title: t("inspect.rulesTitle"),
		closeLabel: ctx.padWording ? t("inspect.close") : t("inspect.esc"),
		closeGlyph: ctx.glyphs.close,
		side: ctx.sideToggle ? {
			label: ctx.sideToggle.label,
			glyph: ctx.glyphs.side
		} : null,
		sections: {
			...sections,
			empty
		},
		actions: built.input
	};
}
function buildPage(ctx, ops, options) {
	const largeText = ctx.largeCardText;
	if (options.mode === "sheet") {
		const built = sheetActions(ctx, ops);
		const card = cardFaceOf(ctx.model, {
			hasArt: options.hasArt,
			artAspect: sheetArtAspect(options.scan, options.stacked),
			largeText
		});
		return {
			input: {
				mode: "sheet",
				card,
				rules: null,
				sheet: {
					card,
					stacked: options.stacked,
					expanded: options.expanded,
					header: sheetHeader(ctx),
					sections: sheetSections(ctx),
					actions: built.input,
					side: ctx.sideToggle ? {
						label: ctx.sideToggle.label,
						glyph: ctx.glyphs.side
					} : null,
					expandLabel: options.expanded ? t("inspect.collapse") : t("inspect.fullText"),
					closeLabel: t("inspect.close"),
					closeGlyph: null,
					hidden: ctx.model.hidden
				},
				hint: hintOf(ctx),
				stripHeight: options.stripHeight
			},
			runs: built.runs,
			primary: built.primary
		};
	}
	const built = panelActions(ctx, ops);
	return {
		input: {
			mode: "panels",
			card: cardFaceOf(ctx.model, {
				hasArt: options.hasArt,
				artAspect: panelArtAspect(options.scan, options.desktop),
				largeText
			}),
			rules: rulesOf(ctx, built),
			sheet: null,
			hint: hintOf(ctx),
			stripHeight: options.stripHeight
		},
		runs: built.runs,
		primary: built.primary
	};
}
// src/scenes/inspect/subject.ts
/**
* What Inspect is looking at, and the engine's answers about it: the view model for a card in a game, for a card from the
* content alone (the Title screen's pickers), or for a scenario's printed rules card; the side toggle; and which card
* "Your play" is about. Nothing here draws: the scene asks and the page model words the answer.
*/
/** Every card by id (the installed packs' included), for the sheets opened before a game exists. */
var cardById = (id) => currentCardsById().get(id);
/** The side toggle for this subject (a main scheme stage, a hero identity), or null when it has none. */
function sideToggleOf(subject) {
	if (subject.reference) return null;
	if (subject.card) return cardSideToggle(cardById(subject.card.cardId), subject.card.face, subject.sideStep);
	const game = tableGame(appSession().store.state.game);
	if (!game || !subject.instanceId) return null;
	return cardSideToggle(cardOf(game, subject.instanceId), faceOf(game, subject.instanceId), subject.sideStep);
}
/** The payment the open payment mode says about this card, or null when none is open. */
function paymentOf(view) {
	if (!view) return null;
	return {
		subjectInstanceId: view.subject,
		paid: view.paid,
		required: view.required,
		spendableInstanceIds: new Set([...view.spendable.values()].flatMap((source) => sourceCardsOf(source, view.sources))),
		notForInstanceIds: new Set(view.tableSources.filter((source) => source.notFor).map((source) => source.instanceId))
	};
}
/** The sheet's subject: a card in a game, or a card from the content alone. Null when there is neither. */
function modelOf(subject, board) {
	if (subject.reference) return referenceInspectModel(subject.reference);
	if (subject.card) {
		const face = sideToggleOf(subject)?.face ?? subject.card.face;
		return cardInspectModel(cardById(subject.card.cardId), face);
	}
	const { store } = appSession();
	const state = store.state;
	if (!state.game || state.perspectiveId === null || !subject.instanceId) return null;
	const game = tableGame(state.game);
	const card = cardOf(game, subject.instanceId);
	const printedSide = printedIdentitySide(card, faceOf(game, subject.instanceId), subject.sideStep);
	if (printedSide) return cardInspectModel(card, printedSide);
	const toggle = subject.sideStep > 0 ? sideToggleOf(subject) : null;
	return inspectModel(game, subject.instanceId, state.legal?.actions ?? null, state.perspectiveId, gameDeps(), {
		history: board?.cardHistory() ?? emptyCardHistoryLog(),
		payment: paymentOf(board?.paymentView() ?? null),
		...toggle ? { face: toggle.face } : {}
	});
}
/** The card and hero "Your play" is about: a player card, with its owner's hero in a game. Null for anything else. */
function playSubjectOf(subject) {
	if (subject.reference) return null;
	if (subject.card) return {
		cardId: subject.card.cardId,
		identityCardId: null
	};
	const game = tableGame(appSession().store.state.game);
	if (!game || !subject.instanceId) return null;
	const instance = getInstance(game, subject.instanceId);
	if (!instance?.ownerId) return null;
	const owner = game.players.find((player) => player.playerId === instance.ownerId);
	return {
		cardId: instance.cardId,
		identityCardId: owner?.identity.cardId ?? null
	};
}
// src/scenes/inspect.ts
/**
* The Inspect overlay: one card, whole.
*
* The table caps rules text at two lines on purpose (Components.dc.html section 06, "numbers before prose"), which only
* works if the full wording is always one gesture away. This is that gesture's destination, and it runs in parallel over
* Board so the table stays visible behind the scrim.
*
* **The screen is one page element**, `mc-inspect-page` (`views/inspect/`), in two shapes chosen by
* `view/inspect-mode.ts`: the card panel beside an ink "Rules & state" panel (every non-phone form factor, tablet
* included), or P14's bottom sheet (a phone). The page is CSS only; the scene gives it what the engine, the glossary and
* the card's history say (`scenes/inspect/page-model.ts`), listens for its one `mc-inspect-page` event and keeps the pad and
* keyboard (the arrows step through the hand, Enter presses the primary button, Esc closes). The card's picture is the one
* part that stays in the canvas (`scenes/inspect/art.ts`), shown through a hole at the page's picture box, as are the
* guided mode's `TRY THIS` stamp and strip. This scene decides nothing: it asks and shows the answer.
*
* Z-ORDER VS. THE PENDING-CHOICE OVERLAY (`scenes/choice.ts`)
* ---------------------------------------------------------------------------
* `scenes/villain-phase.ts` calls `this.scene.bringToTop(SCENES.choice)` on every store update while a choice is open, so
* the sheet the player must *act* on always wins over the walkthrough that only narrates. `bringToTop` splices the scene
* to the tail of the Scene Manager's render list, a standing position that survives until something moves it again: so the
* first villain-phase decision of a game leaves `SCENES.choice` above `SCENES.inspect`'s ordinary position for the rest of
* the session (the bug where Inspect, opened by right-clicking a card inside an open choice, rendered behind the choice
* sheet). Inspect was just opened deliberately to read the card the choice is asking about, so it must win:
* `#rebuild` re-asserts `bringToTop(SCENES.inspect)` on every store update it is subscribed to, and `SessionStore`
* notifies in subscription order, so Inspect, always subscribed after Choice/VillainPhase, claims last and wins.
*/
/** A glyph that shows on a pad only (a mouse and a keyboard have words for these). */
var padOnly = (id) => (set, snapshot) => set === "pad" ? glyphsForShortcut(id, snapshot.state, snapshot.settings) : null;
var InspectOverlay = class extends OverlayScene {
	#subject = {
		instanceId: null,
		card: void 0,
		reference: void 0,
		sideStep: 0
	};
	#siblings = [];
	#choice = void 0;
	#note = void 0;
	#unsubscribe = null;
	/** Phone only: "Full rules text" grows the sheet to the full viewport. Resets on step/reopen. */
	#expanded = false;
	#art;
	#artState = {
		key: null,
		scan: null
	};
	#unscroll = null;
	/** Whether the last draw worded its close controls for a controller. */
	#padWording = false;
	/** What each button's id runs this rebuild, and what Enter presses. */
	#runs = /* @__PURE__ */ new Map();
	#primary = null;
	/** "Your play" for this card (#529): what your finished games say about it, once the stats worker has answered. */
	#yourPlay = null;
	/** The card instance the guide wants a `TRY THIS` stamp on (guided mode G7b), set by `BoardGuideMount` via `setGuidePick`. */
	#guidePickInstanceId = null;
	/** This opening's `TRY THIS` stamp, gliding in from the board's highlight (#552). */
	#guideStamp = new GuideStampGlide();
	/** This rebuild's Play button rect once the stamp was drawn on it: headless click-through hook only (`__mcInspectDebug`). */
	#lastPlayRect = null;
	constructor() {
		super({ key: SCENES.inspect });
	}
	create(data) {
		this.#guideStamp = new GuideStampGlide();
		this.#subject = {
			instanceId: data.instanceId ?? null,
			card: data.card,
			reference: data.reference,
			sideStep: 0
		};
		const game = tableGame(appSession().store.state.game);
		this.#siblings = data.siblings ?? (game && data.instanceId && !data.choice && !data.card ? [...tuckedSiblings(game, data.instanceId)] : []);
		this.#choice = data.choice;
		this.#note = data.note;
		this.#expanded = false;
		this.#art = new ArtLayer(this);
		const { element, region } = this.openOverlay({
			tag: "mc-inspect-page",
			motion: () => this.#placeArt(),
			glyphs: true,
			shield: false,
			route: null,
			onDismiss: null,
			redraw: () => this.#rebuild()
		});
		element.addEventListener("mc-inspect-page", (event) => {
			if (this.takePress()) this.#heard(event.detail);
		});
		region.setHoles(() => this.#holes());
		const offInput = onInputDeviceChange(() => {
			if (this.#padInUse() !== this.#padWording && this.sys.isActive()) this.#rebuild();
		});
		const { store } = appSession();
		if (!this.#subject.card && !this.#subject.reference) this.#unsubscribe = store.subscribe(() => this.#rebuild());
		const artOff = cardArt(this).onArrived(() => this.#rebuild());
		const binding = {
			blocked: () => false,
			onIntent: (intent) => this.#onIntent(intent),
			onScroll: (_dx, dy) => {
				if (!this.leaving) this.scroller?.scrollBy({ top: dy });
			}
		};
		bindKeyboard(this, binding);
		bindGamepad(this, binding);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			offInput();
			this.#unsubscribe?.();
			this.#unsubscribe = null;
			this.#unscroll?.();
			artOff();
			delete window.__mcInspectDebug;
		});
		window.__mcInspectDebug = {
			playRect: () => this.#lastPlayRect,
			guidePickInstanceId: () => this.#guidePickInstanceId,
			guideStampRect: () => this.#guideStamp.shownRect(this)
		};
		this.#loadYourPlay();
		this.#rebuild();
	}
	/** Reads "Your play" for the card now shown, and draws it in when it arrives (the sheet may have moved on). */
	#loadYourPlay() {
		this.#yourPlay = null;
		const subject = playSubjectOf(this.#subject);
		if (!subject) return;
		deckInsightsNow(() => appSession().store.listSaves()).then((insights) => {
			const now = playSubjectOf(this.#subject);
			if (!this.sys.isActive() || now?.cardId !== subject.cardId) return;
			this.#yourPlay = cardPlaySectionOf(insights, subject.cardId, subject.identityCardId, POOL_STATS_NAMES);
			if (this.#yourPlay) this.#rebuild();
		}, () => void 0);
	}
	/** Whether the hints are the controller's right now (the close wording says B, not Esc or click). */
	#padInUse() {
		const settings = appSession().settings;
		return glyphSetOf(inputDevice(), settings.inputGlyphs, settings.glyphSource) === "pad";
	}
	#close() {
		this.close();
	}
	/**
	* The arrows (and Tab) step through the list the sheet was opened from, Enter or Space presses the primary button
	* (Select, the first ability, or Play it) and Escape closes. `inspect` steps the side toggle (a scheme's A/B sides, an
	* identity's forms) when the sheet has one, and means nothing otherwise: this already is Inspect.
	*/
	#onIntent(intent) {
		if (this.leaving) return;
		switch (linearIntent(intent)) {
			case "next":
				this.#step(1);
				break;
			case "previous":
				this.#step(-1);
				break;
			case "activate":
				if (this.#primary) this.#runs.get(this.#primary)?.();
				break;
			case "cancel":
				this.#close();
				break;
			case "inspect": if (sideToggleOf(this.#subject)) this.#stepSide();
		}
	}
	/** What the page said was pressed. */
	#heard(detail) {
		if (this.leaving) return;
		switch (detail.type) {
			case "close":
			case "dismiss":
				this.#close();
				break;
			case "side":
				this.#stepSide();
				break;
			case "expand":
				this.#expanded = !this.#expanded;
				this.#rebuild();
				break;
			case "action":
				this.#runs.get(detail.id)?.();
				break;
			case "keyword":
				this.#openRulesAt(detail.id);
				break;
			case "rules":
				this.#openRulesAt(detail.query);
				break;
			case "card": this.#openCard(detail.id);
		}
	}
	/** Opens another card's sheet in place (a link from the host to an attachment, or back), stepping through its group. */
	#openCard(id) {
		if (id === this.#subject.instanceId) return;
		const game = tableGame(appSession().store.state.game);
		if (!this.#siblings.includes(id) && game) this.#siblings = [...tuckedSiblings(game, id)];
		this.#show(id);
	}
	/** Steps through whatever list the overlay was opened from. */
	#step(direction) {
		const current = this.#subject.instanceId;
		if (this.#siblings.length < 2 || !current) return;
		const at = this.#siblings.indexOf(current);
		if (at < 0) return;
		const next = this.#siblings[(at + direction + this.#siblings.length) % this.#siblings.length];
		if (next) this.#show(next);
	}
	#show(id) {
		this.#subject = {
			...this.#subject,
			instanceId: id,
			sideStep: 0
		};
		this.#expanded = false;
		this.#loadYourPlay();
		this.#rebuild();
	}
	#stepSide() {
		this.#subject = {
			...this.#subject,
			sideStep: this.#subject.sideStep + 1
		};
		this.#rebuild();
	}
	#openRulesAt(glossaryId) {
		this.#close();
		this.scene.launch(SCENES.rules, {
			initialTab: "glossary",
			initialQuery: glossaryId
		});
	}
	/** The live Board scene, when one is running underneath: the source of the card-history fold and the open payment. */
	#boardScene() {
		if (!this.scene.isActive(SCENES.board)) return null;
		return this.scene.get(SCENES.board);
	}
	/** The guide's hook (`BoardGuideMount#syncInspectPick`, guided mode G7b). Idempotent; only rebuilds when the value changes. */
	setGuidePick(instanceId) {
		if (this.#guidePickInstanceId === instanceId) return;
		this.#guidePickInstanceId = instanceId;
		if (this.scene.isActive(SCENES.inspect)) this.#rebuild();
	}
	/** True while this sheet's own subject is the card the guide wants a `TRY THIS` stamp/strip on. */
	#isGuidePick() {
		return this.#guidePickInstanceId !== null && this.#subject.instanceId === this.#guidePickInstanceId;
	}
	#context(model) {
		const { game, perspectiveId, legal } = appSession().store.state;
		const instanceId = this.#subject.instanceId;
		const isHandCard = instanceId !== null && game !== null && perspectiveId !== null ? game.players.find((player) => player.playerId === perspectiveId)?.hand.includes(instanceId) ?? false : false;
		const spendableTucked = instanceId !== null && game !== null && model.canPayAsResource && Object.values(game.instances).some((instance) => instance.tucked.includes(instanceId));
		const actions = legal?.actions;
		const playListed = instanceId !== null && isHandCard && actions !== void 0 && actions !== null && legalEntriesOf(actions).some((entry) => entry.action.kind === "playCard" && entry.action.instanceId === instanceId);
		const drawer = this.glyphs;
		drawer.reset();
		const glyphs = {
			close: drawer.glyph("close", [], "ink", 28, "inside", padOnly("cancel")) ?? null,
			side: drawer.glyph("side", [], "ink", 44, "inside", padOnly("inspect")) ?? null,
			hint: drawer.glyph("hint", [], "ink", 18, "inside", padOnly("cancel")) ?? null
		};
		drawer.settled();
		return {
			model,
			instanceId,
			choice: this.#choice,
			note: this.#note,
			sideToggle: sideToggleOf(this.#subject),
			isHandCard,
			spendableTucked,
			playListed,
			yourPlay: this.#yourPlay,
			howItWorksOn: guidePrefs().level !== "off",
			largeCardText: appSession().settings.largeCardText,
			siblingCount: this.#siblings.length,
			padWording: this.#padWording,
			glyphs
		};
	}
	#ops() {
		return {
			close: () => this.#close(),
			play: (id) => this.game.events.emit("mc-play-card", id),
			payWith: (id) => this.#boardScene()?.payWithCard(id),
			choose: (optionId) => this.game.events.emit("mc-choice-toggle", optionId),
			useAbility: (source, abilityId) => this.game.events.emit("mc-use-ability", source, abilityId)
		};
	}
	#rebuild() {
		if (!this.overlay || this.leaving) return;
		const model = modelOf(this.#subject, this.#boardScene());
		if (!model) return;
		this.scene.bringToTop(SCENES.inspect);
		destroyChildren(this);
		this.#art.clear();
		this.#padWording = this.#padInUse();
		this.#lastPlayRect = null;
		const { width, height } = this.scale.gameSize;
		const backdrop = this.add.zone(0, 0, width, height).setOrigin(0, 0).setInteractive();
		onTap(backdrop, () => this.#close(), "inspect:backdrop");
		const formFactor = formFactorFor(width, height);
		const strip = this.#isGuidePick() && isTabbed(formFactor) ? this.#boardScene()?.inspectStripContent() ?? null : null;
		this.#artState = artStateOf(this, model.art);
		const mode = inspectModeOf({
			width,
			height
		});
		const built = buildPage(this.#context(model), this.#ops(), {
			mode,
			stacked: sheetStacked({
				width,
				height
			}, appSession().settings.inspectCard),
			expanded: this.#expanded,
			hasArt: this.#artState.key !== null,
			scan: this.#artState.scan,
			desktop: formFactor === "desktop",
			stripHeight: strip ? 72 : 0
		});
		this.#runs = built.runs;
		this.#primary = built.primary;
		this.cameras.main.setBackgroundColor("rgba(0,0,0,0)");
		this.present((page) => {
			page.input = built.input;
		}, { then: () => this.#afterRender(model.status.playable === true, strip) });
	}
	/** The page has laid out: the picture, the guide's stamp and strip go where it left room for them. */
	#afterRender(playable, strip) {
		const page = this.overlay.element;
		this.#placeArt();
		this.#unscroll?.();
		const scroller = page.input?.mode === "sheet" ? page.scroller : null;
		if (scroller) {
			const follow = () => this.#placeArt();
			scroller.addEventListener("scroll", follow, { passive: true });
			this.#unscroll = () => scroller.removeEventListener("scroll", follow);
		}
		const area = page.stripArea;
		if (strip && area) drawGuideStrip(this, this.overlay.region.rectOf(area), strip);
		const play = this.#stopRect("play");
		if (play && playable && this.#isGuidePick() && this.#runs.has("play")) {
			this.#guideStamp.draw(this, "tryThis", play, this.#boardScene()?.guideHighlightRect() ?? null);
			this.#lastPlayRect = play;
		}
	}
	#stopRect(key) {
		const mounted = this.overlay;
		const stop = mounted ? collectStops(mounted.element).find((entry) => entry.key === key) : void 0;
		return stop && mounted ? mounted.region.rectOf(stop.element) : null;
	}
	/** The picture box in game coordinates as the page has it now (sliding with the entrance), clipped to the sheet's scroller. */
	#artRect() {
		const mounted = this.overlay;
		const page = mounted?.element;
		const area = page?.artArea;
		if (!mounted || !page || !area || !page.isConnected) return null;
		const rect = mounted.region.rectOf(area);
		const scroller = page.input?.mode === "sheet" ? page.scroller : null;
		if (!scroller) return rect;
		const view = mounted.region.rectOf(scroller);
		const x = Math.max(rect.x, view.x);
		const y = Math.max(rect.y, view.y);
		const right = Math.min(rect.x + rect.width, view.x + view.width);
		const bottom = Math.min(rect.y + rect.height, view.y + view.height);
		return right > x && bottom > y ? {
			x,
			y,
			width: right - x,
			height: bottom - y
		} : null;
	}
	#placeArt() {
		const mounted = this.overlay;
		const area = mounted?.element.artArea;
		if (!area || this.#artState.key === null) return this.#art.clear();
		this.#art.draw(this.#artState.key, mounted.region.rectOf(area), this.alpha, 0);
	}
	/** What shows through the page: the picture, the guide's stamp and the guide's strip. */
	#holes() {
		const mounted = this.overlay;
		if (!mounted) return [];
		const holes = [];
		const art = this.#artState.key !== null ? this.#artRect() : null;
		if (art) holes.push(art);
		const stamp = this.#guideStamp.stampRect(this);
		if (stamp) holes.push(stamp);
		const strip = mounted.element.stripArea;
		if (strip) holes.push(mounted.region.rectOf(strip));
		return holes;
	}
};
export { InspectOverlay };
