import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i, _ as McPress, x as fitTextWithin } from "./dom-ring-DIjOu6gq.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import { t as ModalController } from "./modal-controller-Db1hou_Q.js";
import { t as scrollerHolding } from "./scroll-target-BJ7C7kYL.js";
import { Fi as validateDeck } from "./setup-DwgtlrGq.js";
import "./mc-campaign-page-DcZbl1R4.js";
import { t as CampaignTextStyles } from "./mc-campaign-status-8eNFsZki.js";
import { t as FeatureElement } from "./feature-element-Cv7aVlLH.js";
import { _ as currentPoolKey, f as currentCardsById, g as currentPool, l as POOL_VERSION } from "./pool-H7vPnMc2.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { t as DeckSearchClient } from "./deck-search-client-CaGQXRr_.js";
import { a as requestScreenAsync, n as fadeScreenIn } from "./transitions-BhnwY3dE.js";
import { lt as CAMPAIGN_RECORDS, n as campaignService, r as deckStorage, t as appSession } from "./session-DZB5jeGQ.js";
import { r as rollSeed } from "./seed-DO1nJUFA.js";
import "./src-Bd5ah3Vu.js";
import { c as leadsNotReadyHero, r as NOT_READY_REASON, u as preconDecks } from "./deck-list-model-JTT_Ej7y.js";
import { r as aspectStampsOf, t as aspectName } from "./aspect-stamp-CfxuPBrd.js";
import { s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { t as deckDisplayName } from "./deck-names-D_XtwO2N.js";
import { t as cardDisplayName } from "./hero-names-Ca-JpI-O.js";
import { o as matchesSearch } from "./roster-filter-f09bs0Cg.js";
import { n as seatInsightsOf, r as seatedTeamUps, t as pairCatalogOf } from "./seat-recommendations-D1JvxAKg.js";
import { c as storyFor } from "./story-BYbBQe1z.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { n as bindTextFieldEscape } from "./text-field-escape-DFcB3uix.js";
import { J as tableRulesOf } from "./input-shortcuts-BDd0Axu9.js";
import { o as unresolvedConflicts, r as nameConflictsOf, t as applyDeckSwaps } from "./name-conflicts-B6nttorr.js";
import { n as openNameConflictSheet } from "./name-conflict-DXfzZXav.js";
import { t as rebuildOnPackChange } from "./pack-redraw-CxvlcjR_.js";
import { n as gatePanels, t as archiveRunOf } from "./archive-run-B7Gai8Cl.js";
import { n as BriefingHints, t as CampaignHost } from "./campaign-host-mB1wiS-j.js";
import { o as teamUpArtFor, r as TEAM_UP_ART } from "./team-up-art-DvWSinwI.js";
import { a as rosterBannerIn, o as rosterNoteIn } from "./campaign-text-CSEVGMT0.js";
import { t as heroPictureOf } from "./hero-picture-CEFXGkZa.js";
import { a as campaignFrame, f as villainPicture, i as campaignCoverPicture } from "./campaign-chrome-CWcGWpa0.js";
import { t as deckReasonText } from "./deck-reason-O4YuvoWU.js";
import { i as sourcePicture } from "./pictures-Bft3GQmN.js";
import { p as unlocks } from "./progression-CQTdvYyC.js";
import { n as PickerSearch, t as searchKeyOf } from "./search-key-HY6p1Tmv.js";
import { n as step, t as runTransaction } from "./transaction-_nlySm0b.js";
// src/components/campaign/mc-campaign-caption/mc-campaign-caption.styles.ts
var McCampaignCaptionStyles = i`
  :host {
    display: block;
    width: fit-content;
    max-width: 100%;
    box-sizing: border-box;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    border: 3px solid var(--mc-line-ink-on-hue, var(--mc-text-ink-on-hue));
    padding: 9px 12px;
  }
  p {
    margin: 0;
    font-family: var(--mc-font-body);
    font-style: italic;
    font-weight: 800;
    font-size: var(--mc-caption-size, 13px);
    line-height: 1.3;
  }
`;
// src/components/campaign/mc-campaign-caption/McCampaignCaption.ts
/**
* # Campaign caption
* The yellow caption box: an ink border and capitals in italic 800 type. It is as wide as its words, up to the room it has,
* and wraps after that. The words are capitalised here, so a spec reading the page sees the capitals the player does.
*
* @element mc-campaign-caption
* @attr text - The words, already translated.
*/
var McCampaignCaption = class extends i$1 {
	static styles = [McCampaignCaptionStyles];
	static properties = { text: { type: String } };
	constructor() {
		super();
		this.text = "";
	}
	render() {
		return b`<p>${this.text.toLocaleUpperCase()}</p>`;
	}
};
// src/components/campaign/mc-campaign-caption/mc-campaign-caption.ts
if (!customElements.get("mc-campaign-caption")) customElements.define("mc-campaign-caption", McCampaignCaption);
// src/components/roster/mc-roster-note/mc-roster-note.styles.ts
var McRosterNoteStyles = i`
  :host {
    display: flex;
    gap: 16px;
    box-sizing: border-box;
    padding: 6px 10px;
    border: 1.5px solid var(--mc-line-ink);
    color: var(--mc-text-ink);
  }
  .lines {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  p {
    margin: 0;
  }
  .word {
    margin-right: 12px;
  }
  .detail {
    font-weight: 700;
    font-size: 11px;
    opacity: 0.75;
  }
  .cast {
    flex: 1 1 0;
    min-width: 0;
    --campaign-label-size: 10px;
    opacity: 0.5;
  }
  :host([phone]) .cast {
    display: none;
  }
`;
// src/components/roster/mc-roster-note/McRosterNote.ts
/**
* # Roster note
* A thin ink frame with two lines, LOCKED in ink and FREE in green, each with its detail, and (a wide screen) the box's note about
* its cast at the right. The words carry the meaning; the green only agrees.
*
* @element mc-roster-note
* @prop model - `RosterNoteModel`.
*/
var McRosterNote = class extends i$1 {
	static styles = [
		ThemeStyles,
		CampaignTextStyles,
		McRosterNoteStyles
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
		return b`<div class="lines">
        <p>
          <span class="word row-title">${m.locked.word.toLocaleUpperCase()}</span
          ><span class="detail">${m.locked.detail}</span>
        </p>
        <p>
          <span class="word free row-title heal">${m.free.word.toLocaleUpperCase()}</span
          ><span class="detail">${m.free.detail}</span>
        </p>
      </div>
      ${m.cast ? b`<p class="cast label">${m.cast.toLocaleUpperCase()}</p>` : A}`;
	}
};
// src/components/roster/mc-roster-note/mc-roster-note.ts
if (!customElements.get("mc-roster-note")) customElements.define("mc-roster-note", McRosterNote);
// src/components/roster/mc-roster-pairs/mc-roster-pairs.styles.ts
var McRosterPairsStyles = i`
  :host {
    --columns: 4;
    --gap: 16px;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  :host([phone]) {
    --gap: 12px;
  }
  /* The centre of column n of the seat grid, across the strip's width. */
  .row {
    --col: calc((100% - (var(--columns) - 1) * var(--gap)) / var(--columns));
    position: relative;
    height: 22px;
  }
  .stem {
    position: absolute;
    top: 50%;
    bottom: 0;
    left: calc(var(--at) * (var(--col) + var(--gap)) + var(--col) / 2 - 1px);
    width: 2px;
    background: var(--mc-fill-red);
    /* The stem runs down to the cards under the strip. */
    height: 50%;
  }
  .line {
    position: absolute;
    top: calc(50% - 1px);
    height: 2px;
    background: var(--mc-fill-red);
    left: calc(var(--a) * (var(--col) + var(--gap)) + var(--col) / 2);
    width: calc((var(--b) - var(--a)) * (var(--col) + var(--gap)));
  }
  .pill {
    position: absolute;
    top: 0;
    height: 20px;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 6px;
    max-width: 100%;
    padding: 0 8px;
    background: var(--mc-fill-ink);
    border: 2px solid var(--mc-fill-red);
    color: var(--mc-text-paper);
    left: calc((var(--a) + var(--b)) / 2 * (var(--col) + var(--gap)) + var(--col) / 2);
    transform: translateX(-50%);
  }
  .ring {
    flex: none;
    width: 16px;
    height: 16px;
    margin-left: -6px;
  }
  .caption {
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
  }
`;
// src/components/roster/mc-roster-pairs/McRosterPairs.ts
/**
* # Roster Team-Up strip
* One row per pair, on the seat grid's own columns: a stem down from the middle of each partner's column that can reach the strip,
* a line across between the two stems and a pill centred on it (the pair's picture in a ring, then its words, shrunk by an ellipsis
* rather than run over the line). The words say the pair, so the strip never rests on the drawing alone.
*
* @element mc-roster-pairs
* @prop pairs - `RosterPairModel[]`.
* @attr columns - The seat grid's columns.
* @attr phone - The phone's narrower gap between the columns.
*/
var McRosterPairs = class extends i$1 {
	static styles = [ThemeStyles, McRosterPairsStyles];
	static properties = {
		pairs: { attribute: false },
		columns: { type: Number },
		phone: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.pairs = [];
		this.columns = 4;
		this.phone = false;
	}
	render() {
		this.style.setProperty("--columns", String(this.columns));
		return b`${c(this.pairs, (pair) => pair.key, (pair) => {
			const [a, b$1] = pair.seats.map((seat) => (seat - 1) % this.columns);
			const [first, second] = a < b$1 ? [a, b$1] : [b$1, a];
			return b`<div class="row" style=${`--a:${first};--b:${second}`}>
          ${pair.reach.map((reaches, index) => reaches ? b`<span class="stem" style=${`--at:${(pair.seats[index] - 1) % this.columns}`}></span>` : A)}
          <span class="line"></span>
          <span class="pill">
            ${pair.picture ? b`<mc-picture-tile class="ring" .picture=${{
				...pair.picture,
				cover: {
					x: .5,
					y: .5
				}
			}} .frame=${0}></mc-picture-tile>` : A}
            <span class="caption">${pair.caption.toLocaleUpperCase()}</span>
          </span>
        </div>`;
		})}`;
	}
};
// src/components/roster/mc-roster-pairs/mc-roster-pairs.ts
if (!customElements.get("mc-roster-pairs")) customElements.define("mc-roster-pairs", McRosterPairs);
// src/components/roster/mc-roster-pick-row/mc-roster-pick-row.styles.ts
var McRosterPickRowStyles = i`
  :host {
    display: flex;
    gap: 12px;
    box-sizing: border-box;
    min-width: 0;
    padding: 8px;
    cursor: pointer;
    background: var(--mc-fill-paper);
    border: 2.5px solid var(--mc-line-ink);
    color: var(--mc-text-ink);
  }
  :host([blocked]) {
    opacity: 0.55;
  }
  mc-card-art {
    flex: none;
    width: 56px;
    height: 56px;
    align-self: flex-start;
  }
  .text {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .name {
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    font-family: var(--mc-font-display);
    font-size: 16px;
    line-height: 1.1;
    letter-spacing: 0.5px;
  }
  .team {
    flex: none;
    padding: 2px 5px;
    background: var(--mc-fill-ink);
    border: 1.5px solid var(--mc-fill-red);
    color: var(--mc-text-paper);
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
  }
  .deck {
    font-weight: 700;
    font-size: 13px;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
  }
  .note {
    min-width: 0;
    font-weight: 700;
    font-size: 12px;
    opacity: 0.75;
  }
  .reason {
    font-weight: 700;
    font-size: 11px;
    opacity: 0.75;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
`;
// src/components/roster/mc-roster-pick-row/McRosterPickRow.ts
/**
* # Roster picker row
* A deck row. The picture is a card picture (the mouse over it opens the card hover popover; this press owns the hold). A hero
* that cannot be seated (locked, or already at another seat) is dimmed, says why in words where the source note goes, takes no
* seating press, and can still be looked at (Inspect). Aspect badges say their name on their printed colour and wrap.
*
* @element mc-roster-pick-row
* @prop model - `RosterPickRowModel`.
* @fires mc-pressed - `PressDetail` whose `action` is `{ type: "pick", deckId }` and, for a hold, `{ type: "inspect", cardId }`.
*/
var McRosterPickRow = class extends McPress {
	static styles = [ThemeStyles, McRosterPickRowStyles];
	static properties = {
		...McPress.properties,
		model: { attribute: false }
	};
	constructor() {
		super();
		this.model = null;
		this.inspectWhenDisabled = true;
	}
	/** The hero's name as the row draws it, for the specs' debug hook. */
	get heroName() {
		return this.model?.name ?? "";
	}
	willUpdate(changed) {
		if (!changed.has("model")) return;
		const m = this.model;
		this.stop = m?.stop ?? "";
		this.disabled = m?.blocked ?? false;
		this.action = m ? {
			type: "pick",
			deckId: m.deckId
		} : null;
		this.holdAction = m ? {
			type: "inspect",
			cardId: m.cardId
		} : null;
		this.toggleAttribute("blocked", m?.blocked ?? false);
	}
	updated() {
		fitTextWithin(this.renderRoot);
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-card-art
        hover-only
        card-id=${m.cardId}
        .picture=${m.picture}
        ground="parchment"
        .frame=${1.5}
      ></mc-card-art>
      <div class="text">
        <div class="head">
          <span class="name" data-fit>${m.name.toLocaleUpperCase()}</span>
          ${m.teamUp ? b`<span class="team">${m.teamUp.toLocaleUpperCase()}</span>` : A}
        </div>
        ${m.deckName ? b`<span class="deck">${m.deckName}</span>` : A}
        <div class="chips">
          ${m.stamps.map((stamp) => b`<mc-aspect-chip aspect=${stamp.aspect} label=${stamp.label} .height=${14} .size=${10}></mc-aspect-chip>`)}
          <span class="note">${m.note}</span>
        </div>
        ${m.reason ? b`<span class="reason">${m.reason}</span>` : A}
      </div>`;
	}
};
// src/components/roster/mc-roster-pick-row/mc-roster-pick-row.ts
if (!customElements.get("mc-roster-pick-row")) customElements.define("mc-roster-pick-row", McRosterPickRow);
// src/components/roster/roster.types.ts
/**
* What every Roster element says to the scene: one `mc-roster` event whose `detail` is a `RosterEvent`. A feature's own events
* share one name (`packages/ui/ARCHITECTURE.md`), and that name is in `GUARDED_EVENTS` (`dom/dom-region.ts`) so the region holds
* them back while its scene is not taking input.
*
* - `back`, `cta`: the top bar's Back and the one "Sign & open issue #1" button.
* - `seat`: a seat card, which opens that seat's deck picker.
* - `pick`: a deck row of the picker (by the deck's id); `close-picker` (the close button, or a tap on the scrim, never the lift
*   of a drag), `remove-seat` and `search` (the field's text after its typing pause).
* - `inspect`: a hold on a seat or a picker row (or the route's Inspect), which opens the hero's identity card.
*/
var ROSTER_EVENT = "mc-roster";
// src/components/roster/roster.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against RosterEvent). */
var ROSTER_FEATURE = defineFeature(ROSTER_EVENT, {
	back: {},
	cta: {},
	seat: { number: ["number"] },
	pick: { deckId: ["string"] },
	"close-picker": {},
	"remove-seat": {},
	search: { value: ["string"] },
	"retry-decks": {},
	inspect: { cardId: ["string"] }
});
// src/components/roster/mc-roster-picker/mc-roster-picker.styles.ts
var McRosterPickerStyles = i`
  :host {
    position: absolute;
    inset: 0;
    z-index: 5;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .scrim {
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--mc-fill-ink) 60%, transparent);
  }
  .panel {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 10px;
    box-sizing: border-box;
    width: min(460px, calc(100% - 32px));
    height: min(560px, calc(100% - 32px));
    padding: 16px 20px 16px;
    background: var(--mc-fill-paper);
    border: 3px solid var(--mc-line-ink);
    color: var(--mc-text-ink);
  }
  .top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
  }
  h2 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 20px;
    letter-spacing: 1px;
  }
  .close {
    flex: none;
    width: 44px;
    height: 44px;
    --mc-button-min-height: 30px;
    --mc-button-size: 16px;
  }
  .remove {
    flex: none;
    height: 44px;
    --mc-button-size: 13px;
  }
  .search {
    flex: none;
  }
  .decks {
    flex: none;
  }
  .note {
    margin: 4px 0 0;
    font-weight: 700;
    font-size: 13px;
    opacity: 0.75;
  }
  .list {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
    padding-right: 8px;
  }
  .list > * {
    flex: none;
  }
`;
// src/components/roster/mc-roster-picker/McRosterPicker.ts
/**
* # Roster seat picker
* A dialog over the whole roster. The scrim takes every press, so nothing under the picker answers while it is open; only a tap on it
* closes, never the lift of a drag through the list (issue #257: a part is pressed by a tap that began and ended on it). The panel has
* the seat's title, a close button, the remove button (a seat with a hero), the search field and one native scroller of deck rows,
* keyed by deck so a redraw keeps each row's place. The whole route is the picker's stops while it is open (`pick-close`,
* `pick-remove`, `pick-search`, then the rows).
*
* @element mc-roster-picker
* @prop model - `RosterPickerModel`.
* @fires mc-roster - `close-picker`, `remove-seat`, `search`, and the rows' `pick` and `inspect`.
*/
var McRosterPicker = class extends FeatureElement {
	static styles = [ThemeStyles, McRosterPickerStyles];
	feature = ROSTER_FEATURE;
	pressRelay = { also: { "mc-search": (event) => ({
		type: "search",
		value: event.detail.value
	}) } };
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	/** The panel's box, for the specs' debug hook and the focus ring. */
	get panel() {
		return this.renderRoot.querySelector(".panel");
	}
	/** Puts the real focus inside the dialog (its close button), as it opens. */
	focusFirst() {
		this.renderRoot.querySelector("[data-stop='pick-close']")?.focus();
	}
	/** The row of a deck, for the specs' debug hook. */
	rowOf(deckId) {
		return [...this.renderRoot.querySelectorAll("mc-roster-pick-row")].find((row) => row.model?.deckId === deckId) ?? null;
	}
	/** The list's own scroller, for the page keys. */
	get scroller() {
		return this.renderRoot.querySelector(".list");
	}
	/** The search field, for the scene's text-field escape and its caret. */
	get field() {
		return this.renderRoot.querySelector("mc-search-field");
	}
	act(action) {
		if (action === "scrim") this.emit({ type: "close-picker" });
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="scrim" data-action="scrim"></div>
      <section class="panel" role="dialog" aria-modal="true" aria-label=${m.title}>
        <header class="top">
          <h2>${m.title.toLocaleUpperCase()}</h2>
          <mc-button
            class="close"
            kind="secondary"
            data-stop="pick-close"
            .label=${"✕"}
            .accessibleLabel=${m.closeLabel}
            @mc-press=${(event) => {
			event.stopPropagation();
			this.emit({ type: "close-picker" });
		}}
          ></mc-button>
        </header>
        ${m.remove ? b`<mc-button
                class="remove"
                kind="secondary"
                display
                data-stop="pick-remove"
                .label=${m.remove.toLocaleUpperCase()}
                @mc-press=${(event) => {
			event.stopPropagation();
			this.emit({ type: "remove-seat" });
		}}
              ></mc-button>` : A}
        ${m.search ? b`<mc-search-field
                class="search"
                data-stop="pick-search"
                .value=${m.search.value}
                .placeholder=${m.search.placeholder}
                .clearLabel=${m.search.clearLabel}
                .maxLength=${80}
                .debounce=${140}
                escape-clears
              ></mc-search-field>` : A}
        ${m.decks ? b`<mc-campaign-status
                class="decks"
                kind=${m.decks.status === "failed" ? "error" : "loading"}
                message=${m.decks.message}
                retry-label=${m.decks.status === "failed" ? m.decks.retryLabel.toLocaleUpperCase() : ""}
                @mc-campaign-retry=${(event) => {
			event.stopPropagation();
			this.emit({ type: "retry-decks" });
		}}
              ></mc-campaign-status>` : A}
        ${m.note ? b`<p class="note">${m.note}</p>` : A}
        <div class="list">
          ${c(m.entries, (entry, index) => entry.kind === "row" ? entry.deckId : `heading-${index}`, (entry) => entry.kind === "row" ? b`<mc-roster-pick-row .model=${entry}></mc-roster-pick-row>` : b`<mc-section-header level="caption" label=${entry.text}></mc-section-header>`)}
        </div>
      </section>`;
	}
};
// src/components/roster/mc-roster-picker/mc-roster-picker.ts
if (!customElements.get("mc-roster-picker")) customElements.define("mc-roster-picker", McRosterPicker);
// src/components/roster/mc-roster-seat/mc-roster-seat.styles.ts
var McRosterSeatStyles = i`
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    min-width: 0;
    min-height: 0;
    cursor: pointer;
    border: 3px solid var(--mc-line-ink);
    background: var(--mc-fill-parchment);
    color: var(--mc-text-ink);
    container-type: size;
  }
  :host([empty]) {
    border: 2px dashed var(--mc-line-ink);
    background: none;
    align-items: center;
    justify-content: center;
  }
  .empty {
    font-family: var(--mc-font-body);
    font-style: italic;
    font-weight: 800;
    font-size: 12px;
    opacity: 0.5;
  }
  .art {
    position: relative;
    flex: 1 1 0;
    min-height: 40px;
  }
  mc-card-art {
    position: absolute;
    inset: 0;
  }
  .num,
  .team {
    position: absolute;
    top: 8px;
    padding: 4px 7px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .num {
    left: 8px;
    font-family: var(--mc-font-display);
    font-size: 14px;
    letter-spacing: 1px;
    line-height: 1.1;
    padding: 4px 7px;
  }
  .team {
    right: 8px;
    background: var(--mc-fill-red);
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
  }
  .foot {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-height: 48px;
    padding: 6px 8px 8px;
    background: var(--mc-fill-card);
  }
  .line {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
  }
  .name {
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    font-family: var(--mc-font-display);
    font-size: 15px;
    line-height: 1.1;
    letter-spacing: 0.5px;
  }
  .illegal {
    flex: none;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    color: var(--mc-text-red);
  }
  .deck {
    font-weight: 700;
    font-size: 12px;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .aspects {
    font-weight: 800;
    font-size: 9px;
    letter-spacing: 1.2px;
    opacity: 0.5;
  }
  /* A card too short for all three lines keeps the deck name, which tells two decks of a hero apart, and drops the aspects. */
  @container (max-height: 190px) {
    :host([named]) .aspects {
      display: none;
    }
  }
`;
// src/components/roster/mc-roster-seat/McRosterSeat.ts
/**
* # Roster seat
* A seat card. Filled: the hero's picture (a card picture: the mouse over it opens the card hover popover, the press owns the
* hold) with the seat number at its corner, the Team-Up tag a phone puts on a paired card, and the footer: the hero in Bangers, a
* saved deck's own name, the aspects and ILLEGAL in words when the deck is not legal. A card too short for all three lines keeps
* the deck name and drops the aspects. Empty: a dashed frame that says "+ Seat #3". Its stop is `seat-N`.
*
* @element mc-roster-seat
* @prop model - `RosterSeatModel`.
* @fires mc-pressed - `PressDetail` whose `action` is `{ type: "seat", number }` and, for a hold, `{ type: "inspect", cardId }`.
*/
var McRosterSeat = class extends McPress {
	static styles = [ThemeStyles, McRosterSeatStyles];
	static properties = {
		...McPress.properties,
		model: { attribute: false }
	};
	constructor() {
		super();
		this.model = null;
	}
	willUpdate(changed) {
		if (!changed.has("model")) return;
		const m = this.model;
		this.stop = m?.stop ?? "";
		this.action = m ? {
			type: "seat",
			number: m.number
		} : null;
		this.holdAction = m && !m.empty ? {
			type: "inspect",
			cardId: m.cardId
		} : null;
		this.setAttribute("aria-label", m ? m.empty ? m.emptyLabel : `#${m.number} ${m.name}` : "");
		this.toggleAttribute("empty", m?.empty ?? false);
		this.toggleAttribute("named", !!m?.deckName);
	}
	updated() {
		fitTextWithin(this.renderRoot);
	}
	render() {
		const m = this.model;
		if (!m) return A;
		if (m.empty) return b`<span class="empty">${m.emptyLabel.toLocaleUpperCase()}</span>`;
		return b`<div class="art">
        <mc-card-art hover-only card-id=${m.cardId} .picture=${m.picture} ground="parchment" .frame=${0}></mc-card-art>
        <span class="num">${`#${m.number}`}</span>
        ${m.teamUp ? b`<span class="team">${m.teamUp.toLocaleUpperCase()}</span>` : A}
      </div>
      <div class="foot">
        <div class="line">
          <span class="name" data-fit>${m.name.toLocaleUpperCase()}</span>
          ${m.illegal ? b`<span class="illegal">${m.illegal.toLocaleUpperCase()}</span>` : A}
        </div>
        ${m.deckName ? b`<span class="deck">${m.deckName}</span>` : A}
        <span class="aspects">${m.aspects.toLocaleUpperCase()}</span>
      </div>`;
	}
};
// src/components/roster/mc-roster-seat/mc-roster-seat.ts
if (!customElements.get("mc-roster-seat")) customElements.define("mc-roster-seat", McRosterSeat);
// src/views/roster/responsive.styles.ts
/**
* The two arrangements of the Roster. The scene says which (`phone` on the page: the game's own width after couch scaling, which a
* media query on the browser window would not see), and every part follows by attribute.
*/
var RosterResponsive = i`
  :host {
    --gutter: 24px;
    --bar-height: 60px;
    --action-height: 88px;
  }
  :host([phone]) {
    --gutter: 16px;
    --bar-height: 52px;
    --action-height: 80px;
  }
`;
// src/views/roster/mc-roster-page/mc-roster-page.styles.ts
/**
* The page, in the shared campaign frame (the box art, the ink bar, the content, the action slot): the body (the banner, the Team-Up strip, the four seats and the note; the
* seats fill what height is left, a 2 by 2 grid on a phone) and the ink action bar with the one sign button, with the deck picker over
* all of it. Layout is flow and grid; the body scrolls where the parts do not fit.
*/
var McRosterPageStyles = i`
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-paper);
  }
  .body {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: var(--gutter) var(--gutter) 8px;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
  }
  .body > * {
    flex: none;
  }
  mc-campaign-caption {
    margin-bottom: calc(var(--gutter) - 6px);
  }
  .seats {
    flex: 1 1 0;
    min-height: 220px;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
    margin-top: 6px;
  }
  :host([phone]) .seats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: repeat(2, minmax(150px, 1fr));
    gap: 12px;
    min-height: 330px;
  }
  mc-roster-note {
    margin-top: 12px;
  }
  .error {
    position: relative;
    flex: none;
    margin: 0;
    padding: 4px var(--gutter);
    font-weight: 800;
    font-size: var(--mc-small-12);
    letter-spacing: 1.2px;
    color: var(--mc-text-red);
    background: var(--mc-fill-paper);
  }
  .bar {
    position: relative;
    flex: none;
    display: flex;
    justify-content: flex-end;
    align-items: center;
    box-sizing: border-box;
    height: var(--action-height);
    padding: 0 16px;
    background: var(--mc-fill-ink);
  }
  .sign {
    flex: 0 1 360px;
    min-width: 240px;
    height: 52px;
    --mc-button-size: 16px;
  }
  :host([phone]) .bar {
    padding: 0 12px;
  }
  :host([phone]) .sign {
    flex: 1 1 0;
    min-width: 0;
  }
`;
// src/views/roster/mc-roster-page/mc-roster-page.ts
/**
* # Campaign Roster (page)
* The whole screen as one element that only composes, in the shared campaign frame (`mc-campaign-page`: the faded box art, the ink top
* bar, the content, the action bar and an overlay slot): the box's banner in the yellow caption box, the Team-Up strip, the four seat
* cards and the LOCKED / FREE note in the content, the one "Sign & open issue #1" button in the action bar, and the seat's deck
* picker in the overlay slot while one is open. The picker is a modal (`ModalController`): the page behind it is inert, the focus
* goes into the dialog and returns to the seat that opened it, and Escape asks to close it. The scene mounts the page in a
* `DomRegion`, sets `model`, and listens for `mc-roster` (a `RosterEvent`); every control is a `data-stop` the focus route walks.
*
* @element mc-roster-page
* @prop model - `RosterPageModel`.
* @attr phone - Set from the model: tighter gutters and a 2 by 2 seat grid.
* @fires mc-roster - `RosterEvent`, from any part.
*/
var McRosterPage = class extends i$1 {
	static styles = [
		ThemeStyles,
		RosterResponsive,
		McRosterPageStyles
	];
	static properties = {
		model: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		}
	};
	#relay = new FeatureRelay(this, ROSTER_FEATURE);
	/** The picker instance that has rendered its dialog: the modal opens only then (it needs the dialog to give focus to). */
	#ready = null;
	#modal = new ModalController(this, {
		open: () => !!this.model?.picker && this.#ready !== null && this.#ready === this.picker,
		dialog: () => this.picker?.panel ?? null,
		label: () => this.model?.picker?.title ?? "",
		background: () => this.#frame?.background ?? [],
		dismiss: () => this.#relay.say({ type: "close-picker" }),
		returnFocus: () => this.renderRoot.querySelector(`[data-stop='seat-${this.#lastSeat}']`)
	});
	#lastSeat = 0;
	constructor() {
		super();
		this.model = null;
		this.phone = false;
	}
	get #frame() {
		return this.renderRoot.querySelector("mc-campaign-page");
	}
	/** The open picker, or null. */
	get picker() {
		return this.renderRoot.querySelector("mc-roster-picker");
	}
	/** The scrolling parts: the picker's list while it is open, then the page's body. */
	get scrollers() {
		const body = this.renderRoot.querySelector(".body");
		return [this.picker?.scroller ?? null, body].filter((part) => part !== null);
	}
	/** The scroller that holds `target` (the control the focus route is on): the picker's list, else the body. */
	scrollerFor(target) {
		return scrollerHolding(target, this.scrollers);
	}
	/** The first scroller (what the stick moves with nothing focused). */
	get scroller() {
		return this.scrollers[0] ?? null;
	}
	willUpdate() {
		this.phone = this.model?.phone ?? false;
	}
	updated(changed) {
		if (!changed.has("model")) return;
		const open = this.model?.picker ?? null;
		if (!open) {
			this.#ready = null;
			return;
		}
		this.#lastSeat = open.seat;
		const picker = this.picker;
		if (!picker || this.#ready === picker) return;
		picker.updateComplete.then(() => {
			if (picker.isConnected && this.picker === picker && this.model?.picker) {
				this.#ready = picker;
				this.requestUpdate();
			}
		});
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const bar = m.topBar;
		const sign = m.sign;
		return b`<mc-campaign-page
      .art=${m.art ? {
			...m.art,
			cover: {
				x: .5,
				y: .2
			}
		} : null}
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
      <div class="body">
        ${m.banner ? b`<mc-campaign-caption .text=${m.banner}></mc-campaign-caption>` : A}
        <mc-roster-pairs ?phone=${m.phone} .columns=${m.phone ? 2 : 4} .pairs=${m.pairs}></mc-roster-pairs>
        <div class="seats">
          ${c(m.seats, (seat) => seat.number, (seat) => b`<mc-roster-seat .model=${seat}></mc-roster-seat>`)}
        </div>
        <mc-roster-note ?phone=${m.phone} .model=${m.note}></mc-roster-note>
      </div>
      ${m.error ? b`<p class="error" role="alert">${m.error}</p>` : A}
      <div slot="actions" class="bar">
        <mc-hint-button
          class="sign"
          kind="primary"
          display
          row
          data-stop="cta"
          .label=${sign.label.toLocaleUpperCase()}
          ?chevron=${sign.enabled}
          ?disabled=${!sign.enabled}
          .reason=${sign.reason ?? ""}
          .glyph=${sign.enabled && !m.picker ? sign.glyph : null}
          @mc-press=${(event) => {
			event.stopPropagation();
			if (sign.enabled) this.#relay.say({ type: "cta" });
		}}
        ></mc-hint-button>
      </div>
      ${m.picker ? b`<mc-roster-picker slot="overlay" .model=${m.picker}></mc-roster-picker>` : A}
    </mc-campaign-page>`;
	}
	/** The modal's state, for the specs. */
	get modalOpen() {
		return this.#modal.isOpen;
	}
};
if (!customElements.get("mc-roster-page")) customElements.define("mc-roster-page", McRosterPage);
function aspectsLabelOf(deck) {
	if (deck.aspects.length <= 1 && deck.source.kind === "precon") {
		const aspect = deck.aspects[0];
		return aspect ? t("roster.aspects.starter", { aspect: aspectName(aspect, artLanguageNow()) }) : t("roster.aspects.starterOnly");
	}
	return deck.aspects.length === 0 ? t("roster.aspects.none") : deck.aspects.map((aspect) => aspectName(aspect, artLanguageNow())).join(" + ");
}
/**
* The name a player saved or imported the deck under, or null for a precon (its name is the hero's own, which the
* row already shows) and for a blank name. Two Leadership decks of one hero differ only by this (#658).
*/
function savedDeckNameOf(deck) {
	if (deck.source.kind === "precon") return null;
	const name = deck.name.trim();
	return name === "" ? null : name;
}
function identityNameOf(deck, pool) {
	const card = Array.isArray(pool) ? pool.find((c) => c.id === deck.identityCardId) : pool[deck.identityCardId];
	return card ? cardDisplayName(card) : null;
}
/** The box's own cast, pre-filled: one precon per `castIdentityIds`, in order, at seats 1..N. Extra seats are empty. */
function preconRosterOf(castIdentityIds, poolVersion) {
	const precons = preconDecks(poolVersion);
	const seats = Array.from({ length: 4 }, () => null);
	castIdentityIds.forEach((identityId, index) => {
		if (index >= 4) return;
		seats[index] = precons.find((deck) => deck.identityCardId === identityId) ?? null;
	});
	return seats;
}
/** Every precon and saved deck, for this seat's picker: an installed pack's hero and its precon, and a saved deck
* holding a custom card, included (#978: the run copies their packs in, `CampaignRecord.heroPacks`). An identity
* already seated elsewhere is listed, not dropped, so a wave-2 hero at the bottom of the pool is never made
* unreachable by an earlier seat's pick — it's shown `blocked` instead, with the seat it's already sitting in. */
function rosterDeckOptions(seats, seatNumber, savedDecks, poolVersion, deckLockOf = () => null, pool = currentPool()) {
	const usedElsewhere = /* @__PURE__ */ new Map();
	seats.forEach((deck, index) => {
		if (index + 1 === seatNumber || !deck) return;
		usedElsewhere.set(deck.identityCardId, index + 1);
	});
	return [...preconDecks(poolVersion), ...savedDecks].map((deck) => {
		const seat = usedElsewhere.get(deck.identityCardId);
		const lock = leadsNotReadyHero(deck, pool) ? NOT_READY_REASON : deckLockOf(deck);
		return {
			deck,
			identityId: deck.identityCardId,
			stamps: aspectStampsOf(deck.aspects, artLanguageNow()),
			sourceLabel: deck.source.kind === "precon" ? t("deckSource.precon") : deck.source.kind === "imported" ? t("deckSource.imported") : t("deckSource.built"),
			deckName: savedDeckNameOf(deck),
			blocked: seat !== void 0 || lock !== null,
			blockedReason: seat !== void 0 ? t("roster.blocked.seatedAt", { number: seat }) : lock
		};
	});
}
function rosterModelOf(seats, pool) {
	const filled = seats.map((deck, index) => ({
		deck,
		seatNumber: index + 1
	})).filter((seat) => seat.deck !== null);
	const identityIds = filled.map((seat) => seat.deck.identityCardId);
	const uniqueIdentities = new Set(identityIds).size === identityIds.length;
	const seatViews = seats.map((deck, index) => {
		if (!deck) return {
			seatNumber: index + 1,
			deck: null,
			identityName: null,
			aspectsLabel: null,
			deckName: null,
			legal: false
		};
		return {
			seatNumber: index + 1,
			deck,
			identityName: identityNameOf(deck, pool),
			aspectsLabel: aspectsLabelOf(deck),
			deckName: savedDeckNameOf(deck),
			legal: validateDeck(deck, pool).ok && !leadsNotReadyHero(deck, pool)
		};
	});
	const allLegal = filled.every((seat) => validateDeck(seat.deck, pool).ok);
	const anyNotReady = filled.some((seat) => leadsNotReadyHero(seat.deck, pool));
	let blockedReason = null;
	if (filled.length === 0) blockedReason = t("roster.reason.none");
	else if (!uniqueIdentities) blockedReason = t("roster.reason.duplicate");
	else if (anyNotReady) blockedReason = NOT_READY_REASON;
	else if (!allLegal) blockedReason = t("roster.reason.illegal");
	return {
		seats: seatViews,
		canSign: blockedReason === null,
		blockedReason
	};
}
/**
* The heroes pinned above seat `seatNumber`'s list, once anyone else is seated (at any seat, seat 1's own picker
* included: changing seat 1 with seat 2 filled recommends against seat 2), the best few by score, best first (Team-Up
* partners first, then aspect coverage, `seat-recommendations.ts`). A hero whose row is blocked (already seated,
* locked) is never recommended. Worked out once per picker, not per keystroke: the search only filters what this returns.
*/
function pickerRecommendationsOf(seats, seatNumber, options, pool, catalog) {
	const others = seats.filter((deck, index) => deck !== null && index + 1 !== seatNumber);
	if (others.length === 0) return [];
	return seatInsightsOf({
		seated: others,
		activeSeatIndex: -1,
		candidates: options.map((option) => ({
			deck: option.deck,
			shown: !option.blocked
		})),
		pool,
		catalog,
		limit: 5
	}).recommended;
}
/** The hero's name as every row shows it, for sorting and searching. */
function pickerHeroNameOf(option, pool) {
	const card = pool.get(option.identityId);
	return card ? cardDisplayName(card) : option.identityId;
}
/**
* What the picker's search looks in for each deck (view/deck-search.ts), sent to the worker when the option list
* changes: hero and deck names first, then the alter ego, aspects and where the deck came from.
*/
function pickerSearchDocumentsOf(options, pool) {
	return options.map((option) => {
		const identity = pool.get(option.identityId);
		const hero = identity?.type === "hero_identity" ? identity : void 0;
		return {
			id: option.deck.id,
			primary: [
				pickerHeroNameOf(option, pool),
				deckDisplayName(option.deck),
				hero?.hero.faceName,
				hero?.alterEgo.faceName
			].filter((t) => typeof t === "string" && t !== ""),
			secondary: [
				...option.deck.aspects.map((aspect) => aspectName(aspect)),
				option.sourceLabel,
				...hero?.hero.traits ?? []
			]
		};
	});
}
/**
* The picker's rows for seat `seatNumber` (the owner, 2026-10-19, #272): the recommended heroes under their own heading
* in recommendation order, the best partner first; then every other hero the player can seat, A to Z by hero name, then
* deck name; then the heroes that can't be seated (locked, or already at another seat), A to Z, under a heading of
* their own. A recommended hero is not listed twice. A list with only the available group has no headings. `query`
* keeps the decks whose hero, deck name, aspect or source matches it; a group it empties loses its heading. `ranking`
* (deck id to score, from the search worker) replaces `query`: only the ranked decks stay, best first within each of
* the two A to Z groups.
*/
function pickerEntriesOf(seatNumber, options, recommendations, pool, query = "", ranking = null) {
	const names = options.map((option) => pickerHeroNameOf(option, pool));
	const shown = options.map((option, index) => index).filter((index) => {
		const option = options[index];
		if (ranking) return ranking.has(option.deck.id);
		return matchesSearch([
			names[index],
			deckDisplayName(option.deck),
			option.sourceLabel,
			...option.deck.aspects.map((aspect) => aspectName(aspect))
		], query);
	});
	const byName = (a, b) => (ranking ? (ranking.get(options[b].deck.id) ?? 0) - (ranking.get(options[a].deck.id) ?? 0) : 0) || names[a].localeCompare(names[b], void 0, { sensitivity: "base" }) || deckDisplayName(options[a].deck).localeCompare(deckDisplayName(options[b].deck), void 0, { sensitivity: "base" }) || a - b;
	const recOf = new Map(recommendations.map((rec) => [rec.deckId, rec]));
	const recRank = new Map(recommendations.map((rec, rank) => [rec.deckId, rank]));
	const rankOf = (index) => recRank.get(options[index].deck.id) ?? 0;
	const recommended = shown.filter((index) => recOf.has(options[index].deck.id)).sort((a, b) => rankOf(a) - rankOf(b) || a - b);
	const rest = shown.filter((index) => !recOf.has(options[index].deck.id)).sort(byName);
	const available = rest.filter((index) => !options[index].blocked);
	const unavailable = rest.filter((index) => options[index].blocked);
	const row = (index) => {
		const rec = recOf.get(options[index].deck.id) ?? null;
		return {
			kind: "option",
			optionIndex: index,
			recommended: rec !== null,
			rec
		};
	};
	if (recommended.length === 0 && unavailable.length === 0) return available.map(row);
	const group = (text, indexes) => indexes.length > 0 ? [{
		kind: "heading",
		text
	}, ...indexes.map(row)] : [];
	return [
		...group(t("roster.heading.recommended", { number: seatNumber }), recommended),
		...group(recommended.length > 0 ? t("roster.heading.other") : t("roster.heading.available"), available),
		...group(t("roster.heading.locked"), unavailable)
	];
}
// src/scenes/campaign/roster/recs-key.ts
/** One deck as far as a recommendation can tell: who it is, what it holds up front, and its name (a rename shows in the list). */
var deckKey = (deck) => [
	deck.id,
	deck.identityCardId,
	deck.aspects.join("+"),
	deck.name,
	deck.cards.length
].join(":");
function recsKeyOf(input) {
	const seated = input.seats.map((deck) => deck ? deckKey(deck) : "-").join(",");
	const candidates = input.options.map((option) => `${deckKey(option.deck)}:${option.blocked ? "b" : "o"}:${option.blockedReason ?? ""}`).join(",");
	return [
		input.poolKey,
		input.language,
		input.seat,
		seated,
		candidates
	].join("|");
}
// src/scenes/campaign/roster/state.ts
var cached = null;
/** The pool's Team-Up pairs, rebuilt when the loaded packs change, so a pack hero's team-up cards are known. */
function rosterPairCatalog() {
	const key = currentPoolKey();
	if (cached?.key !== key) cached = {
		key,
		catalog: pairCatalogOf(currentCardsById())
	};
	return cached.catalog;
}
// src/scenes/campaign/roster/picker-model.ts
/** The focus stop of a deck's row: its deck id, so it names the same deck through every reorder, filter and pack change. */
var pickStopOf = (deckId) => `pick-deck:${deckId}`;
/**
* The picker for `seat`. `syncSearch` hands the search worker the decks when the list changes (and asks the open query of the new
* list), as the scene owns the worker.
*/
function pickerModelOf(state, seat, leases, syncSearch) {
	const options = rosterDeckOptions(state.seats, seat, state.saved.decks, POOL_VERSION, (deck) => unlocks().deckLock(deck));
	const base = {
		seat,
		title: t("roster.picker.title", { number: seat }),
		closeLabel: t("roster.picker.close"),
		remove: state.seats[seat - 1] ? t("roster.picker.remove") : null,
		decks: state.saved.status === "ready" ? null : {
			status: state.saved.status,
			message: t(state.saved.status === "loading" ? "roster.picker.loadingDecks" : "roster.picker.decksFailed"),
			retryLabel: t("roster.picker.retryDecks")
		}
	};
	if (options.length === 0) return {
		options,
		model: {
			...base,
			search: null,
			note: t("roster.picker.none"),
			entries: []
		}
	};
	const search = {
		value: state.search.query,
		placeholder: t("roster.picker.search"),
		clearLabel: t("deckPicker.searchClear")
	};
	const recsKey = recsKeyOf({
		poolKey: currentPoolKey(),
		language: artLanguageNow(),
		seat,
		seats: state.seats,
		options
	});
	if (state.pickerRecs?.key !== recsKey) state.pickerRecs = {
		key: recsKey,
		recs: pickerRecommendationsOf(state.seats, seat, options, currentCardsById(), rosterPairCatalog())
	};
	syncSearch(options);
	const entries = pickerEntriesOf(seat, options, state.pickerRecs.recs, currentCardsById(), state.search.query.trim() !== "" && state.search.ranking === null ? state.search.query.trim() : "", state.search.query.trim() === "" ? null : state.search.ranking);
	if (entries.length === 0) return {
		options,
		model: {
			...base,
			search,
			note: t("roster.picker.noMatch"),
			entries: []
		}
	};
	const rows = entries.map((entry) => {
		if (entry.kind === "heading") return {
			kind: "heading",
			text: entry.text
		};
		const option = options[entry.optionIndex];
		const identity = currentCardsById().get(option.identityId);
		const hero = heroPictureOf(identity, leases);
		return {
			kind: "row",
			stop: pickStopOf(option.deck.id),
			deckId: option.deck.id,
			cardId: option.identityId,
			picture: hero.src === null ? null : {
				src: hero.src,
				cover: hero.cover,
				...hero.retry ? { retry: hero.retry } : {}
			},
			name: identity ? cardDisplayName(identity) : option.identityId,
			deckName: option.deckName,
			stamps: option.stamps.map((stamp) => ({
				aspect: stamp.aspect,
				label: stamp.label,
				fill: stamp.fill
			})),
			note: option.blocked ? deckReasonText(option.blockedReason) ?? t("roster.blocked.seated") : option.sourceLabel,
			blocked: option.blocked,
			teamUp: entry.rec && entry.rec.teamUps.length > 0 ? t("roster.teamUp") : null,
			reason: entry.rec?.reason ?? null
		};
	});
	return {
		options,
		model: {
			...base,
			search,
			note: null,
			entries: rows
		}
	};
}
// src/scenes/campaign/roster/page-model.ts
/** The modes of this run, said after the title ("Expert · Balanced"): on the bar's right, where they keep their full words. */
var modesOf = (state) => [...state.expertCampaign ? [t("roster.mode.expert")] : [], ...state.balanced ? [t("campaign.balancedTag")] : []].join(" · ");
function seatModelOf(state, number, pairs, phone, leases) {
	const deck = state.seats[number - 1] ?? null;
	const stop = `seat-${number}`;
	const emptyLabel = t("roster.addSeat", { number });
	if (!deck) return {
		number,
		stop,
		empty: true,
		emptyLabel,
		cardId: "",
		picture: null,
		name: "",
		deckName: null,
		aspects: "",
		illegal: null,
		teamUp: null
	};
	const view = state.model?.seats[number - 1] ?? null;
	const identity = currentCardsById().get(deck.identityCardId);
	const hero = heroPictureOf(identity, leases);
	return {
		number,
		stop,
		empty: false,
		emptyLabel,
		cardId: deck.identityCardId,
		picture: hero.src === null ? null : {
			src: hero.src,
			cover: hero.cover,
			...hero.retry ? { retry: hero.retry } : {}
		},
		name: identity ? cardDisplayName(identity) : deck.identityCardId,
		deckName: view?.deckName ?? null,
		aspects: view?.aspectsLabel ?? "",
		illegal: view && !view.legal ? t("deckStatus.illegal") : null,
		teamUp: phone && pairs.some((pair) => pair.seats.includes(number)) ? t("roster.teamUp") : null
	};
}
function pairModelOf(pair, phone, leases) {
	const art = teamUpArtFor(TEAM_UP_ART, pair.pair.names)?.badge ?? null;
	const held = art ? leases.image(art) : null;
	const picture = held?.src ? {
		src: held.src,
		...held.retry ? { retry: held.retry } : {}
	} : null;
	return {
		key: pair.pair.key,
		caption: phone ? `${pair.label} · #${pair.seats[0]} + #${pair.seats[1]}` : pair.label,
		seats: pair.seats,
		reach: [!phone || pair.seats[0] <= 2, !phone || pair.seats[1] <= 2],
		picture
	};
}
function noteOf(state, phone) {
	const story = storyFor(state.campaignId);
	return {
		locked: {
			word: t("roster.locked"),
			detail: t("roster.lockedDetail")
		},
		free: {
			word: t("roster.free"),
			detail: t("roster.freeDetail")
		},
		cast: !phone && story ? story.rosterNote === void 0 ? t("roster.castNote") : rosterNoteIn(state.campaignId, story.rosterNote) : null
	};
}
function rosterPageModelOf(input) {
	const { scene, state, leases, glyphs } = input;
	const phone = campaignFrame(scene).phone;
	const story = storyFor(state.campaignId);
	const pairs = seatedTeamUps(state.seats, currentCardsById(), rosterPairCatalog()).slice(0, 3);
	const blocked = state.model?.canSign === true && !state.signing ? null : deckReasonText(state.model?.blockedReason ?? null);
	const enabled = state.model?.canSign === true && !state.signing;
	const finale = CAMPAIGN_RECORDS[state.campaignId]?.scenarioIds.at(-1);
	const picker = state.pickerSeat === null ? null : pickerModelOf(state, state.pickerSeat, leases, input.syncSearch);
	return {
		model: {
			phone,
			topBar: {
				backLabel: phone ? "◂" : t("roster.back"),
				backName: t("roster.back").replace(/^◂\s*/, ""),
				title: t("roster.title"),
				right: modesOf(state),
				backGlyph: glyphs.back
			},
			art: appSession().settings.fadedCampaignArt ? sourcePicture(leases, campaignCoverPicture(state.campaignId) ?? (finale ? villainPicture(finale) : null), {
				x: .5,
				y: .2
			}) : null,
			banner: story ? rosterBannerIn(state.campaignId, story.rosterBanner) : null,
			pairs: pairs.map((pair) => pairModelOf(pair, phone, leases)),
			seats: Array.from({ length: 4 }, (_, index) => seatModelOf(state, index + 1, pairs, phone, leases)),
			note: noteOf(state, phone),
			sign: {
				label: state.signing ? t("roster.signing") : t("roster.sign"),
				enabled,
				reason: enabled ? null : blocked ?? null,
				glyph: glyphs.sign
			},
			error: state.error,
			picker: picker?.model ?? null
		},
		picker
	};
}
// src/scenes/campaign/roster/signing.ts
/**
* Signing the roster as one transaction (`shared/transaction.ts`) that belongs to the visit that started it. Creating the run is a
* step whose compensation archives it; the hand-over to the opener is the `proceed`. The scene captures the visit's scope
* (`host.scope()`) when signing starts, so everything done to the screen is gated on that visit still being the open one.
*
* **One signing at a time, across visits.** Signings (and the clean-up they start with) run one after another through the
* `SigningGate`, which lives as long as the scene object and so outlives any one visit: a visit that opens while another's
* signing is still pending waits its turn, and finds the earlier one's orphan (if any) before it creates anything.
*
* - A write that fails: the screen is given back with the reason (`failed`).
* - A hand-over that is refused: the compensation archives the run just made, so no run is left behind a screen that did not move. If
*   that archive fails the run is an ORPHAN: its id joins the gate's set of unresolved ids, the screen says so, and no run is
*   started until every orphan is archived (the next Sign tries that first and fails with the reason if it cannot).
* - A visit that ended while the write was pending (`whenLeft: "compensate"`): nothing is shown or navigated, and the run is
*   archived (or kept as an orphan if that fails), since nobody will land on it.
*/
/** What outlives a visit while signing: the queue that makes signings one at a time, and every run a clean-up could not archive. */
var SigningGate = class {
	#orphans = /* @__PURE__ */ new Set();
	#queue = Promise.resolve();
	/** The runs a failed clean-up left behind (all of them, not only the latest). */
	get orphans() {
		return this.#orphans;
	}
	add(id) {
		this.#orphans.add(id);
	}
	resolve(id) {
		this.#orphans.delete(id);
	}
	/** Runs `operation` after every earlier one has finished (whether it worked or not). */
	serialize(operation) {
		const run = this.#queue.then(operation, operation);
		this.#queue = run.catch(() => void 0);
		return run;
	}
};
function signRun(deps, gate) {
	return gate.serialize(async () => {
		for (const id of [...gate.orphans]) try {
			await deps.abandon(id);
			gate.resolve(id);
		} catch (error) {
			if (deps.alive()) deps.release(deps.messages.failed(error));
			return;
		}
		if (!deps.alive()) return;
		let created = null;
		const result = await runTransaction({
			steps: [step({
				name: "create-run",
				apply: async () => {
					created = await deps.start();
					return created;
				},
				compensate: (record) => deps.abandon(record.id)
			})],
			proceed: () => created ? deps.navigate(created) : Promise.resolve(false),
			visit: deps.alive,
			whenLeft: "compensate"
		});
		const run = created;
		switch (result.status) {
			case "committed":
			case "skipped": return;
			case "failed":
				if (deps.alive()) deps.release(deps.messages.failed(result.error));
				return;
			case "refused":
				if (result.compensationErrors.length > 0 && run) {
					gate.add(run.id);
					if (deps.alive()) deps.release(deps.messages.orphaned);
				} else if (deps.alive()) deps.release(deps.messages.fallback);
				return;
			case "cancelled":
				if (result.compensationErrors.length > 0 && run) gate.add(run.id);
				return;
		}
	});
}
// src/scenes/campaign/roster/saved-decks.ts
var SavedDecks = class {
	decks = [];
	status = "loading";
	/** A read is about to start (a new visit, or Try again): nothing from before, and the state says reading. */
	reset() {
		this.decks = [];
		this.status = "loading";
	}
	ready(decks) {
		this.decks = decks;
		this.status = "ready";
	}
	fail() {
		this.decks = [];
		this.status = "failed";
	}
};
// src/scenes/campaign/roster.ts
/**
* C02 — Sign the roster: the seats a fresh campaign run is signed with. Pre-filled with the box's own cast
* (`story.castIdentityIds`' precons); any seat can be reassigned to any legal deck through this screen's own picker
* (there is no separate tile for it — design tiles show only the filled state).
*
* `view/campaign-roster-model.ts` owns every rule this screen enforces (1-4 seats, unique identities, deck
* legality); this scene only turns a tap into a seat edit or the sign action.
*
* The whole screen is one page element over the canvas (`views/roster/mc-roster-page`): it composes the Roster's elements
* (`components/roster/`), takes one typed model and raises one typed event, `mc-roster` (`components/roster/roster.types.ts`). This
* scene is the thin owner: the shared campaign host (`shared/campaign-host.ts`: mount, render turns, art leases, focus route, card
* hover, visit lifetime), the search worker, Inspect, signing and navigation.
*/
/** The keys of the picker's own controls, in the order the focus walks them ahead of the deck rows. */
var PICKER_HEAD = [
	"pick-close",
	"pick-remove",
	"retry",
	"pick-search"
];
var CampaignRosterScene = class extends __webpack_exports__default.Scene {
	#hints = null;
	#build = null;
	#typing = false;
	/** What outlives a visit while signing: the one-at-a-time queue and every run a clean-up could not archive. */
	#signing = new SigningGate();
	/** Ranks the picker's decks for the query off the main thread. */
	#worker = new DeckSearchClient();
	#state = {
		seats: Array.from({ length: 4 }, () => null),
		saved: new SavedDecks(),
		model: null,
		balanced: null,
		campaignId: "",
		expertCampaign: false,
		pickerSeat: null,
		search: new PickerSearch(this.#worker, () => this.#host.draw()),
		pickerRecs: null,
		signing: false,
		error: null,
		swaps: [],
		kept: []
	};
	#host = new CampaignHost(this, {
		tag: "mc-roster-page",
		paint: (page, leases) => {
			const state = this.#state;
			state.model = rosterModelOf(state.seats, currentPool());
			this.#build = rosterPageModelOf({
				scene: this,
				state,
				leases,
				glyphs: {
					back: this.#hints.glyph("back"),
					sign: this.#hints.glyph("open")
				},
				syncSearch: (options) => this.#syncSearchDocuments(options)
			});
			page.model = this.#build.model;
			this.#publishDebug();
		},
		ready: () => this.#hints !== null,
		arrange: (keys) => this.#state.pickerSeat !== null ? [...PICKER_HEAD.filter((key) => keys.includes(key)), ...keys.filter((key) => key.startsWith("pick-") && !PICKER_HEAD.includes(key))] : [
			"back",
			...Array.from({ length: 4 }, (_, i) => `seat-${i + 1}`),
			"cta"
		].filter((key) => keys.includes(key)),
		hoverBlocked: () => this.#typing,
		route: () => ({
			blocked: () => this.#covered() || this.#typing || this.#state.signing,
			primary: () => this.#state.pickerSeat === null ? "cta" : null,
			onCancel: () => this.#onCancel(),
			onPage: (direction) => this.#scrollBy(direction * (this.#scrollerNow()?.clientHeight ?? 0) * .9),
			onScroll: (_dx, dy) => this.#scrollBy(dy),
			onHomeEnd: (edge) => {
				const scroller = this.#scrollerNow();
				if (scroller) scroller.scrollTop = edge === "home" ? 0 : scroller.scrollHeight;
			}
		})
	});
	constructor() {
		super(SCENES.campaignRoster);
	}
	#covered() {
		return this.scene.isActive(SCENES.nameConflict) || this.scene.isActive(SCENES.inspect);
	}
	create(data) {
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		const host = this.#host;
		this.#build = null;
		this.#typing = false;
		host.open();
		this.#hints = new BriefingHints(this, () => host.draw());
		host.own(() => {
			this.#hints?.dispose();
			this.#hints = null;
			this.#state.search.close();
			this.#worker.destroy();
			delete window.__mcRosterPickerDebug;
		});
		const element = host.element;
		element.addEventListener(ROSTER_EVENT, (event) => this.#heard(event.detail));
		element.addEventListener("mc-search-focus", (event) => {
			this.#typing = event.detail.focused;
		});
		bindTextFieldEscape(this, () => {
			const field = host.element.picker?.field;
			return field ? {
				focused: field.focused ?? false,
				blur: () => field.blurInput?.()
			} : null;
		}, () => this.#covered());
		const state = this.#state;
		state.campaignId = data.campaignId;
		state.expertCampaign = data.expertCampaign ?? false;
		state.balanced = data.balanced ?? null;
		state.seats = preconRosterOf(storyFor(state.campaignId)?.castIdentityIds ?? [], POOL_VERSION);
		state.pickerSeat = null;
		state.search.reset();
		state.pickerRecs = null;
		state.signing = false;
		state.error = null;
		state.swaps = [];
		state.kept = [];
		state.model = rosterModelOf(state.seats, currentPool());
		this.#loadSavedDecks();
		rebuildOnPackChange(this, () => host.draw());
		queueMicrotask(() => host.draw());
		fadeScreenIn(this);
	}
	/** The scroller that holds the control the route is on (the picker's list, else the page's body). */
	#scrollerNow() {
		return this.#host.alive ? this.#host.element.scrollerFor(this.#host.focusedElement()) : null;
	}
	#scrollBy(top) {
		this.#scrollerNow()?.scrollBy({ top });
	}
	/** What the page said (a tap, or the focus route's click on a stop). */
	#heard(detail) {
		if (this.#state.signing) return;
		switch (detail.type) {
			case "back": return this.#onCancel(true);
			case "cta": return this.#onSign();
			case "seat": return this.#openPicker(detail.number);
			case "close-picker": return this.#closePicker();
			case "remove-seat": {
				const seat = this.#state.pickerSeat;
				if (seat !== null) this.#state.seats[seat - 1] = null;
				return this.#closePicker();
			}
			case "pick": {
				const option = this.#build?.picker?.options.find((candidate) => candidate.deck.id === detail.deckId);
				if (option) this.#pickDeck(option);
				return;
			}
			case "search":
				this.#state.search.setQuery(detail.value);
				return;
			case "retry-decks":
				this.#loadSavedDecks();
				return;
			case "inspect": return this.#inspectIdentity(detail.cardId);
		}
	}
	/**
	* Hands the worker the picker's decks when any word it ranks by changes (a language switch, a deck renamed under the same id, a pack):
	* `PickerSearch` drops the ranking it held, asks the open query of the new words, and ignores whatever answers an older epoch.
	*/
	#syncSearchDocuments(options) {
		const documents = pickerSearchDocumentsOf(options, currentCardsById());
		this.#state.search.documents(documents, searchKeyOf(currentPoolKey(), documents));
	}
	/**
	* Reads the saved decks under the host's visit-scoped load (a newer read, or the visit ending, drops an older answer). The list was
	* reset for this visit and says it is being read; a failed read says so with Try again and keeps no stale decks.
	*/
	async #loadSavedDecks() {
		const saved = this.#state.saved;
		saved.reset();
		this.#host.draw();
		const outcome = await this.#host.load("saved-decks", () => deckStorage().list());
		if (outcome.status === "stale") return;
		if (outcome.status === "ok") saved.ready(outcome.value);
		else saved.fail();
		this.#host.draw();
	}
	#resetPickerSearch() {
		this.#state.search.reset();
		this.#state.pickerRecs = null;
	}
	#openPicker(seatNumber) {
		this.#state.pickerSeat = seatNumber;
		this.#resetPickerSearch();
		this.#host.draw();
	}
	#closePicker() {
		this.#state.pickerSeat = null;
		this.#typing = false;
		this.#resetPickerSearch();
		this.#host.draw();
	}
	#pickDeck(option) {
		const seatNumber = this.#state.pickerSeat;
		if (option.blocked || seatNumber === null) return;
		const state = this.#state;
		const before = state.seats.filter((deck) => deck !== null);
		state.seats[seatNumber - 1] = option.deck;
		const after = state.seats.filter((deck) => deck !== null);
		if (!before.every((deck) => after.some((other) => other.id === deck.id))) {
			state.swaps = [];
			state.kept = [];
		}
		this.#closePicker();
	}
	/** B or Back: the open picker closes first (Back leaves), else the Cover. Nothing leaves while the run is being signed. */
	#onCancel(fromBack = false) {
		if (this.#state.signing) return;
		if (this.#state.pickerSeat !== null && !fromBack) {
			this.#closePicker();
			return;
		}
		this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignCover, { campaignId: this.#state.campaignId }));
	}
	/** Y or a hold: the hero's identity card in full. */
	#inspectIdentity(cardId) {
		this.scene.launch(SCENES.inspect, { card: {
			cardId,
			face: { kind: "front" }
		} });
		this.scene.bringToTop(SCENES.inspect);
	}
	/** The signed decks as the roster stands: each seat's deck with this run's replacements applied. */
	#effectiveDecks() {
		return this.#state.seats.filter((deck) => deck !== null).map((deck) => applyDeckSwaps(deck, this.#state.swaps));
	}
	/** Cards that cannot be played beside another seat's hero and have not been answered. */
	#unresolved() {
		const found = nameConflictsOf(this.#effectiveDecks().map((deck) => ({ deck })), currentCardsById(), tableRulesOf(appSession().settings));
		return unresolvedConflicts(found, this.#state.kept);
	}
	#openConflictSheet() {
		openNameConflictSheet(this, {
			decks: this.#state.seats.filter((deck) => deck !== null),
			swaps: this.#state.swaps,
			kept: this.#state.kept,
			tableRules: tableRulesOf(appSession().settings),
			continueLabel: t("roster.sign.conflictContinue"),
			onChange: (swaps, kept) => {
				this.#state.swaps = swaps;
				this.#state.kept = kept;
				this.#host.draw();
			},
			onContinue: () => this.#sign()
		});
	}
	/** "Sign" with a clash still open asks first (the sheet's Continue signs); otherwise signs. */
	#onSign() {
		if (this.#state.pickerSeat !== null) return;
		if (this.#state.model?.canSign && this.#unresolved().length > 0) {
			this.#openConflictSheet();
			return;
		}
		this.#sign();
	}
	#rectOf(element) {
		return element && this.#host.alive ? this.#host.region.rectOf(element) : null;
	}
	/** Dev e2e hook (never referenced by product code): the picker's rows and whether it is open, and where its panel sits. */
	#publishDebug() {
		const rows = () => {
			const picker = this.#host.alive ? this.#host.element.picker : null;
			return (this.#build?.model.picker?.entries ?? []).flatMap((entry) => entry.kind === "row" ? [{
				name: entry.name,
				picture: entry.picture !== null,
				badges: entry.stamps.map((stamp) => ({
					label: stamp.label,
					fill: stamp.fill
				})),
				rect: this.#rectOf(picker?.rowOf(entry.deckId) ?? null)
			}] : []);
		};
		window.__mcRosterPickerDebug = {
			rows: () => rows().map(({ name, picture, badges }) => ({
				name,
				picture,
				badges
			})),
			rowTexts: () => rows().flatMap(({ name, rect }) => rect ? [{
				name,
				rect
			}] : []),
			open: () => this.#state.pickerSeat !== null,
			panel: () => this.#rectOf(this.#host.alive ? this.#host.element.picker?.panel ?? null : null)
		};
	}
	/**
	* Signs the run (`roster/signing.ts`). While it is pending the page is held (nothing on it takes a press, a key or a touch, and the
	* route is blocked). The visit, its signal and its page are captured here and checked when the write finishes, so one that comes
	* back after a leave and reopen touches nothing in the new visit. A failed write lifts the hold and says why; a refused hand-over
	* archives the run just made, and if that archive fails the run is kept as an orphan, said on the screen, and no second run is
	* started until it is cleaned up (the next Sign tries that first).
	*/
	#sign() {
		const state = this.#state;
		if (state.signing) return;
		const model = state.model;
		if (!model || !model.canSign) return;
		state.signing = true;
		state.error = null;
		const page = this.#host.element;
		const scope = this.#host.scope();
		const alive = () => !scope.signal.aborted;
		gatePanels([page], true);
		this.#host.draw();
		const seats = this.#effectiveDecks().map((deck) => ({
			identityCardId: deck.identityCardId,
			deck
		}));
		const tableRules = tableRulesOf(appSession().settings);
		const campaignId = state.campaignId;
		const expertCampaign = state.expertCampaign;
		const balanced = state.balanced;
		signRun({
			start: () => campaignService().start({
				campaignId,
				seats,
				...expertCampaign ? { expertCampaign: true } : {},
				...balanced ? { balanced } : {},
				poolVersion: POOL_VERSION,
				seed: rollSeed(),
				...tableRules ? { tableRules } : {}
			}),
			abandon: (id) => archiveRunOf(campaignService(), id),
			navigate: (record) => scope.navigate(() => requestScreenAsync(this, SCENES.campaignOpener, { runId: record.id })),
			alive,
			release: (message) => {
				state.signing = false;
				state.error = message;
				gatePanels([page], false);
				scope.draw();
			},
			messages: {
				fallback: t("roster.error.fallback"),
				orphaned: t("roster.error.orphaned"),
				failed: (error) => error instanceof Error ? error.message : t("roster.error.fallback")
			}
		}, this.#signing);
	}
};
export { CampaignRosterScene };
