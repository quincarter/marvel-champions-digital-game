import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i, _ as McPress } from "./dom-ring-DIjOu6gq.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import { t as FeatureElement } from "./feature-element-Cv7aVlLH.js";
import { t as CampaignTextStyles } from "./mc-campaign-status-8eNFsZki.js";
import { l as POOL_VERSION } from "./pool-H7vPnMc2.js";
import { t as campaignCardsById } from "./campaign-pool-Ddw6KGNO.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { a as requestScreenAsync, n as fadeScreenIn } from "./transitions-BhnwY3dE.js";
import { c as queryScoreOf } from "./deck-search-BIRMHXTh.js";
import { a as resolveComicBeats, c as SpotlightAutoPan, d as drawComicReaderStep, i as prevComicBeat, r as nextComicBeat, s as CinematicDriver, t as comicReaderViewOf } from "./comic-reader-model-DZTuBWNC.js";
import { Kt as isAttemptGame, lt as CAMPAIGN_RECORDS, n as campaignService, qt as unfoldedGameOf, t as appSession } from "./session-DZB5jeGQ.js";
import { t as DeckSearchClient } from "./deck-search-client-CaGQXRr_.js";
import { n as missionResultWordsOf } from "./campaign-mission-model-DnrpSMmT.js";
import { a as issueStoryFor, c as storyFor, i as issueNumberOf, n as aftermathCallCopyFor } from "./story-BYbBQe1z.js";
import { n as removalStagingFieldIds, t as lastWriteGroupsOf } from "./campaign-log-deltas-B__wm1wm.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { n as bindTextFieldEscape } from "./text-field-escape-DFcB3uix.js";
import { n as BriefingHints, t as CampaignHost } from "./campaign-host-mB1wiS-j.js";
import { t as cardDisplayName } from "./hero-names-Ca-JpI-O.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { a as campaignFrame, f as villainPicture, i as campaignCoverPicture, n as artboardPicture } from "./campaign-chrome-CWcGWpa0.js";
import { i as sourcePicture, t as cardPicture } from "./pictures-Bft3GQmN.js";
import { n as PickerSearch, t as searchKeyOf } from "./search-key-HY6p1Tmv.js";
// src/components/aftermath/aftermath.types.ts
/**
* What every Aftermath element says to the scene: one `mc-aftermath` event whose `detail` is an `AftermathEvent`. A feature's own
* events share one name (`packages/ui/ARCHITECTURE.md`), and that name is in `GUARDED_EVENTS` (`dom/dom-region.ts`).
*
* - `pick` / `decline`: a hero takes one card of its column (by seat and card), or keeps none. Local until the commit.
* - `commit`: the bar's one button while a question is open ("Each hero takes one", "Confirm picks" or "Confirm"): the scene knows
*   which of the batch commit and the one-seat-at-a-time confirm it is.
* - `next`: the bar's forward button on the summary ("On to issue #3", "To the finale"), and the comic's last step.
* - `comic`: the comic summary's Next and Back steps.
* - `aspect` / `search`: the collection picker's aspect chip and its field's text (after its typing pause).
* - `inspect`: a hold on a card (or the route's Inspect). `retry`: after a failed fold. `back`: out of a failed fold.
*/
var AFTERMATH_EVENT = "mc-aftermath";
// src/components/aftermath/aftermath.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against AftermathEvent). */
var AFTERMATH_FEATURE = defineFeature(AFTERMATH_EVENT, {
	pick: {
		seat: ["number"],
		cardId: ["string"]
	},
	decline: { seat: ["number"] },
	commit: {},
	next: {},
	comic: { step: ["string"] },
	aspect: { aspect: ["string"] },
	search: { value: ["string"] },
	inspect: { cardId: ["string"] },
	retry: {},
	back: {}
});
// src/components/aftermath/shared/AftermathElement.ts
/**
* The base of every Aftermath element that speaks to the scene (`emit` raises `mc-aftermath`) or hears what the generic controls
* raise: the feature relay turns a press carrying an Aftermath action into the one typed event, only when this feature authored the
* control and the payload fits the schema (`aftermath.feature.ts`).
*/
var AftermathElement = class extends FeatureElement {
	feature = AFTERMATH_FEATURE;
	pressRelay = { keepUnknown: true };
};
// src/components/aftermath/shared/aftermath.styles.ts
/** The type every Aftermath element shares: paper words on the ink ground, tracked capitals, the body face and Bangers. */
var AftermathTextStyles = [CampaignTextStyles, i`
    :host {
      display: block;
      min-width: 0;
      box-sizing: border-box;
      font-family: var(--mc-font-body);
      color: var(--mc-text-paper);
      --campaign-label-size: var(--mc-small-11);
      --campaign-body-size: var(--mc-small-12);
      --campaign-body-opacity: 1;
    }
    *,
    *::before,
    *::after {
      box-sizing: inherit;
    }
    .label {
      opacity: 0.7;
    }
    .body {
      line-height: 1.35;
    }
  `];
// src/components/aftermath/mc-aftermath-bar/mc-aftermath-bar.styles.ts
var McAftermathBarStyles = i`
  :host {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 24px;
    height: var(--action-height, 88px);
    padding: 0 16px;
    background: var(--mc-fill-ink);
    border-top: 1px solid color-mix(in srgb, var(--mc-text-paper) 30%, transparent);
  }
  .note {
    flex: 1 1 0;
    min-width: 0;
    margin: 0;
    opacity: 0.7;
  }
  .cta {
    flex: 0 1 425px;
    min-width: 240px;
    height: 52px;
    --mc-button-size: 16px;
  }
  :host([phone]) {
    padding: 0 12px;
  }
  :host([phone]) .cta {
    flex: 1 1 0;
    min-width: 0;
  }
  :host([phone]) .note {
    display: none;
  }
`;
// src/components/aftermath/mc-aftermath-bar/McAftermathBar.ts
/**
* # Aftermath bar
* The ink action bar: a note on the left (wide only) and the one forward button on the right: "Each hero takes one" / "Confirm picks"
* / "Confirm" while a question is open, "On to issue #3" or "To the finale" once everything is logged. A button that cannot be
* pressed yet is dimmed and says why (its tooltip), and takes no press.
*
* @element mc-aftermath-bar
* @prop model - `AftermathBarModel`.
* @attr phone - Full-width button, no note.
* @fires mc-aftermath - `{ type: "commit" | "next" }`.
*/
var McAftermathBar = class extends AftermathElement {
	static styles = [AftermathTextStyles, McAftermathBarStyles];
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
		return b`${m.note ? b`<p class="body note">${m.note}</p>` : A}
      <mc-hint-button
        class="cta"
        kind="primary"
        display
        .stop=${m.stop}
        data-stop=${m.stop}
        .label=${m.label.toLocaleUpperCase()}
        ?disabled=${!m.enabled}
        .reason=${m.reason ?? ""}
        .glyph=${m.enabled ? m.glyph : null}
        @mc-press=${(event) => {
			event.stopPropagation();
			if (m.enabled) this.emit({ type: m.action });
		}}
      ></mc-hint-button>`;
	}
};
// src/components/aftermath/mc-aftermath-bar/mc-aftermath-bar.ts
if (!customElements.get("mc-aftermath-bar")) customElements.define("mc-aftermath-bar", McAftermathBar);
// src/components/aftermath/mc-aftermath-decline/mc-aftermath-decline.styles.ts
var McAftermathDeclineStyles = i`
  :host {
    display: grid;
    place-items: center;
    min-height: 64px;
    padding: 8px;
    border: 2px dashed color-mix(in srgb, var(--mc-text-paper) 35%, transparent);
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
  .words {
    font-style: italic;
    font-weight: 800;
    opacity: 0.6;
  }
  :host([chosen]) .words {
    opacity: 1;
  }
  :host([chosen]) {
    border-style: solid;
    border-color: var(--mc-line-caution);
  }
  /* The press is the whole control: its words are never the pointer's target (a real pointer on them did not press). */
  .words {
    pointer-events: none;
  }
`;
// src/components/aftermath/mc-aftermath-decline/McAftermathDecline.ts
/**
* # Aftermath keep-none row
* The dashed row under an optional choice: "Keep none" (the card's own wording). It is chosen when this hero declined, and says so
* to assistive technology (`aria-pressed`) as well as by a brighter label.
*
* @element mc-aftermath-decline
* @attr label - The words, already translated.
* @attr seat - The seat it speaks for.
* @attr chosen - This hero declined.
* @fires mc-pressed - `PressDetail` whose `action` is `{ type: "decline", seat }`.
*/
var McAftermathDecline = class extends McPress {
	static styles = [AftermathTextStyles, McAftermathDeclineStyles];
	static properties = {
		...McPress.properties,
		label: { type: String },
		seat: { type: Number },
		chosen: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.label = "";
		this.seat = 0;
		this.chosen = false;
	}
	semantics() {
		return {
			role: "button",
			pressed: this.chosen
		};
	}
	tapAction() {
		return {
			type: "decline",
			seat: this.seat
		};
	}
	render() {
		return this.label ? b`<span class="label words">${this.label}</span>` : A;
	}
};
// src/components/aftermath/mc-aftermath-decline/mc-aftermath-decline.ts
if (!customElements.get("mc-aftermath-decline")) customElements.define("mc-aftermath-decline", McAftermathDecline);
// src/components/aftermath/mc-aftermath-option/mc-aftermath-option.styles.ts
var McAftermathOptionStyles = i`
  :host {
    position: relative;
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 76px;
    padding: 6px 14px 6px 6px;
    background: var(--mc-fill-void);
    border: 1.5px solid color-mix(in srgb, var(--mc-text-paper) 30%, transparent);
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
  :host([selected]) {
    border: 2.5px solid var(--mc-line-caution);
  }
  :host([disabled]) {
    cursor: default;
  }
  :host([taken]) .text,
  :host([taken]) mc-card-art {
    opacity: 0.5;
  }
  mc-card-art {
    flex: none;
    height: 62px;
    aspect-ratio: 2.5 / 3.5;
  }
  .text {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .name {
    font-size: 16px;
  }
  .effect {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    opacity: 0.85;
  }
  .tag {
    position: absolute;
    top: -12px;
    right: 8px;
    padding: 3px 8px;
    font-family: var(--mc-font-display);
    letter-spacing: 1px;
    font-size: 11px;
    color: var(--mc-text-ink-on-hue);
    background: var(--mc-fill-caution);
    border: 2px solid var(--mc-line-ink-on-hue);
  }
  .with {
    position: absolute;
    top: 10px;
    right: 10px;
    font-size: var(--mc-small-10);
  }
  /* The press is the whole control: its words are never the pointer's target (a real pointer on them did not press). */
  .text,
  .tag,
  .with {
    pointer-events: none;
  }
`;
// src/components/aftermath/mc-aftermath-option/McAftermathOption.ts
/**
* # Aftermath option row
* One card a hero may take: its picture, its name and its effect (at most two lines; the card's own text is one hold away). The
* card this hero picked is framed in yellow and says YOURS; a card another hero took says WITH THEM, is dimmed and cannot be taken.
* A row of a confirmed column cannot be pressed either; every row can still be read (a hold, or the route's Inspect). The mouse over
* the picture opens the card hover popover.
*
* @element mc-aftermath-option
* @prop model - `AftermathOptionModel`.
* @fires mc-pressed - `PressDetail` whose `action` is `{ type: "pick", seat, cardId }`, and for a hold `{ type: "inspect", cardId }`.
*/
var McAftermathOption = class extends McPress {
	static styles = [AftermathTextStyles, McAftermathOptionStyles];
	static properties = {
		...McPress.properties,
		model: { attribute: false },
		selected: {
			type: Boolean,
			reflect: true
		},
		taken: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.selected = false;
		this.taken = false;
		this.inspectWhenDisabled = true;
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
		this.stop = m?.pickable ? m.stop : "";
		this.disabled = !(m?.pickable ?? false);
		this.selected = m?.yours != null;
		this.taken = m?.taken != null;
		this.action = m?.pickable ? {
			type: "pick",
			seat: m.seat,
			cardId: m.cardId
		} : null;
		this.holdAction = m ? {
			type: "inspect",
			cardId: m.cardId
		} : null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-card-art
        hover-only
        card-id=${m.cardId}
        .picture=${m.picture}
        ground="ink"
        .frame=${1}
      ></mc-card-art>
      <div class="text">
        <span class="display name">${m.name.toLocaleUpperCase()}</span>
        ${m.effect ? b`<span class="body effect">${m.effect}</span>` : A}
      </div>
      ${m.yours ? b`<span class="tag yours">${m.yours.toLocaleUpperCase()}</span>` : A}
      ${m.taken ? b`<span class="label with">${m.taken.toLocaleUpperCase()}</span>` : A}`;
	}
};
// src/components/aftermath/mc-aftermath-option/mc-aftermath-option.ts
if (!customElements.get("mc-aftermath-option")) customElements.define("mc-aftermath-option", McAftermathOption);
// src/components/aftermath/mc-aftermath-column/mc-aftermath-column.styles.ts
var McAftermathColumnStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .name {
    margin: 0;
    font-size: 22px;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .heading {
    margin-bottom: 4px;
    font-size: var(--mc-small-11);
  }
  .rows {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding-top: 6px;
  }
  .waiting {
    opacity: 0.7;
    font-size: var(--mc-small-12);
  }
`;
// src/components/aftermath/mc-aftermath-column/McAftermathColumn.ts
/**
* # Aftermath column
* One hero's column: the hero's name, where it stands ("Choosing now", "Confirmed", "Waiting"), the cards it may take and, for an
* optional choice, a dashed "keep none" row. A dealt-per-seat choice shows only a waiting line until the engine reaches this seat's
* turn (showing another seat's cards would be a guess).
*
* @element mc-aftermath-column
* @prop model - `AftermathColumnModel`.
* @fires mc-aftermath - `{ type: "pick" | "decline" | "inspect" }`, from its rows.
*/
var McAftermathColumn = class extends AftermathElement {
	static styles = [AftermathTextStyles, McAftermathColumnStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<h3 class="display name">${m.name.toLocaleUpperCase()}</h3>
      <span class="label heading">${m.heading}</span>
      <div class="rows">
        ${m.waiting ? b`<span class="label waiting">${m.waiting}</span>` : c(m.options, (option) => option.cardId, (option) => b`<mc-aftermath-option .model=${option}></mc-aftermath-option>`)}
        ${m.decline ? b`<mc-aftermath-decline
                .stop=${m.decline.pressable ? m.decline.stop : ""}
                ?disabled=${!m.decline.pressable}
                .label=${m.decline.label}
                .seat=${m.seat}
                ?chosen=${m.decline.chosen}
              ></mc-aftermath-decline>` : A}
      </div>`;
	}
};
// src/components/aftermath/mc-aftermath-column/mc-aftermath-column.ts
if (!customElements.get("mc-aftermath-column")) customElements.define("mc-aftermath-column", McAftermathColumn);
// src/components/aftermath/mc-aftermath-comic/mc-aftermath-comic.styles.ts
var McAftermathComicStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
  }
  .head {
    background: var(--mc-fill-ink);
    flex: none;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
    padding: 14px 24px 12px;
  }
  :host([phone]) .head {
    padding: 14px 16px 12px;
  }
  .titles {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .title {
    font-size: 28px;
  }
  :host([phone]) .title {
    font-size: 20px;
  }
  .credit,
  .counter {
    opacity: 0.6;
  }
  .counter {
    flex: none;
    letter-spacing: 1px;
  }
  .stage {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    cursor: pointer;
  }
  .tags {
    position: absolute;
    top: 12px;
    left: 12px;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
  .tags mc-stamp[data-each] {
    --stamp-outline: var(--mc-fill-heal);
  }
  .stage[data-caption] .tags {
    top: 78px;
  }
  .dots {
    background: var(--mc-fill-ink);
    flex: none;
    display: flex;
    justify-content: center;
    gap: 10px;
    padding: 7px 0;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--mc-fill-paper);
    opacity: 0.3;
  }
  .dot[data-on] {
    background: var(--mc-fill-red);
    opacity: 1;
  }
  .bar {
    flex: none;
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: flex-end;
    height: 88px;
    padding: 0 16px;
    background: var(--mc-fill-ink);
  }
  :host([phone]) .bar {
    height: 68px;
    padding: 0 12px;
  }
  .back {
    flex: 0 0 110px;
    height: 62px;
  }
  :host([phone]) .back {
    flex-basis: 64px;
  }
  .next {
    flex: 0 1 425px;
    min-width: 0;
    height: 62px;
    --mc-button-size: 16px;
  }
  :host([phone]) .next {
    flex: 1 1 0;
  }
`;
// src/components/aftermath/mc-aftermath-comic/McAftermathComic.ts
/**
* # Aftermath comic summary
* The summary of a page-based box: the issue's guided read after the fight. The page and its camera are the Phaser reader's, drawn
* behind this element into its transparent stage (the scene reads `stage`); this draws the header, the fold's own log tags stacked
* over the art ("ISSUE #2 · WON" and what was logged, never words the tile hard-coded), a dot per beat and the bar with Back and
* Next. A tap on the stage is Next. The last beat's Next leaves for the next issue (or the Market, when the next issue's setup raises
* one).
*
* @element mc-aftermath-comic
* @prop model - `AftermathComicModel`.
* @attr phone - A phone's smaller header and bar.
* @fires mc-aftermath - `{ type: "comic", step }` for a step, `{ type: "next" }` from the last beat.
*/
var McAftermathComic = class extends AftermathElement {
	static styles = [AftermathTextStyles, McAftermathComicStyles];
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
	act(action) {
		if (action === "stage") this.#advance();
	}
	#advance() {
		const dots = this.model?.dots;
		const last = dots ? dots.current >= dots.total - 1 : true;
		this.emit(last ? { type: "next" } : {
			type: "comic",
			step: "next"
		});
	}
	/** The transparent stage the Phaser reader draws the page into: the scene reads its rect. */
	get stage() {
		return this.renderRoot.querySelector(".stage");
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<header class="head">
        <div class="titles">
          <span class="label kicker">${m.kicker}</span>
          <span class="display title">${m.title.toLocaleUpperCase()}</span>
          ${m.credit ? b`<span class="label credit">${m.credit}</span>` : A}
        </div>
        <span class="label counter">${m.counter}</span>
      </header>
      <div class="stage" data-action="stage" role="img" aria-label=${m.stageLabel} ?data-caption=${m.hasCaption}>
        <div class="tags">
          <mc-stamp tone="caution" .label=${m.won}></mc-stamp>
          ${m.tags.map((tag) => b`<mc-stamp tone="outline" ?data-each=${tag.each} .label=${tag.text}></mc-stamp>`)}
        </div>
      </div>
      ${m.dots.total > 1 ? b`<div class="dots" aria-hidden="true">
              ${Array.from({ length: m.dots.total }, (_, index) => b`<span class="dot" ?data-on=${index === m.dots.current}></span>`)}
            </div>` : A}
      <div class="bar">
        ${m.back ? b`<mc-button
                class="back"
                kind="onInk"
                data-stop="back"
                .label=${m.back.label}
                @mc-press=${(event) => {
			event.stopPropagation();
			this.emit({
				type: "comic",
				step: "back"
			});
		}}
              ></mc-button>` : A}
        <mc-hint-button
          class="next"
          kind="primary"
          display
          data-stop="next"
          .label=${m.next.label.toLocaleUpperCase()}
          .glyph=${m.next.glyph}
          @mc-press=${(event) => {
			event.stopPropagation();
			this.#advance();
		}}
        ></mc-hint-button>
      </div>`;
	}
};
// src/components/aftermath/mc-aftermath-comic/mc-aftermath-comic.ts
if (!customElements.get("mc-aftermath-comic")) customElements.define("mc-aftermath-comic", McAftermathComic);
// src/components/aftermath/mc-aftermath-picker-cell/mc-aftermath-picker-cell.styles.ts
var McAftermathPickerCellStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 4px;
    background: var(--mc-fill-void);
    border: 1px solid color-mix(in srgb, var(--mc-text-paper) 25%, transparent);
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
    content-visibility: auto;
    contain-intrinsic-size: auto 240px;
  }
  :host([selected]) {
    border: 2.5px solid var(--mc-line-caution);
    padding: 2.5px;
  }
  mc-card-art {
    aspect-ratio: 2.5 / 3.5;
    width: 100%;
  }
  .name {
    text-align: center;
    opacity: 0.85;
    font-size: var(--mc-small-11);
    letter-spacing: 0;
    text-transform: none;
    overflow-wrap: anywhere;
  }
  /* The press is the whole control: its words are never the pointer's target (a real pointer on them did not press). */
  .name {
    pointer-events: none;
  }
`;
// src/components/aftermath/mc-aftermath-picker-cell/McAftermathPickerCell.ts
/**
* # Aftermath picker card
* One card of the collection picker: its picture over its name. The card this hero chose is framed in yellow and says it is pressed
* (`aria-pressed`). A press chooses it; a hold (or the route's Inspect) reads it. The mouse over the picture opens the hover popover.
*
* @element mc-aftermath-picker-cell
* @prop model - `AftermathPickerCellModel`.
* @fires mc-pressed - `PressDetail` whose `action` is `{ type: "pick", seat, cardId }` (the page sets `seat`), and for a hold `{ type: "inspect", cardId }`.
*/
var McAftermathPickerCell = class extends McPress {
	static styles = [AftermathTextStyles, McAftermathPickerCellStyles];
	static properties = {
		...McPress.properties,
		model: { attribute: false },
		seat: { type: Number },
		selected: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.seat = 0;
		this.selected = false;
	}
	semantics() {
		return {
			role: "button",
			pressed: this.selected
		};
	}
	willUpdate(changed) {
		if (!changed.has("model") && !changed.has("seat")) return;
		const m = this.model;
		this.stop = m?.stop ?? "";
		this.selected = m?.selected ?? false;
		this.action = m ? {
			type: "pick",
			seat: this.seat,
			cardId: m.cardId
		} : null;
		this.holdAction = m ? {
			type: "inspect",
			cardId: m.cardId
		} : null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-card-art
        hover-only
        card-id=${m.cardId}
        .picture=${m.picture}
        ground="ink"
        .frame=${0}
      ></mc-card-art>
      <span class="label name">${m.name}</span>`;
	}
};
// src/components/aftermath/mc-aftermath-picker-cell/mc-aftermath-picker-cell.ts
if (!customElements.get("mc-aftermath-picker-cell")) customElements.define("mc-aftermath-picker-cell", McAftermathPickerCell);
// src/components/aftermath/mc-aftermath-picker/mc-aftermath-picker.styles.ts
var McAftermathPickerStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .seats {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin: 0 0 8px;
    padding: 0;
    list-style: none;
  }
  .status {
    opacity: 0.5;
  }
  .status[data-tone="current"] {
    opacity: 1;
  }
  .status[data-tone="confirmed"] {
    opacity: 0.85;
  }
  .search {
    width: min(340px, 100%);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 118px), 1fr));
    gap: 10px;
    margin-top: 6px;
  }
  .none {
    opacity: 0.7;
    margin: 0;
  }
`;
// src/components/aftermath/mc-aftermath-picker/McAftermathPicker.ts
/**
* # Aftermath collection picker
* MC27 p. 22's node 9 ("add the maximum number of copies of any aspect card from your whole collection"): one status line per seat
* (whose turn it is and what a confirmed seat took), a search field, a rail of aspect chips (each says its name; the chosen one is
* filled and pressed) and a grid of cards from the whole collection. The list is native, so it scrolls with the page; a card's
* picture loads as it scrolls near. Only the seat whose real turn it is gets the field and the grid.
*
* @element mc-aftermath-picker
* @prop model - `AftermathPickerModel`.
* @prop seat - The seat whose turn it is (a cell's pick names it).
* @fires mc-aftermath - `{ type: "aspect" | "search" | "pick" | "inspect" }`.
*/
var McAftermathPicker = class extends FeatureElement {
	static styles = [AftermathTextStyles, McAftermathPickerStyles];
	feature = AFTERMATH_FEATURE;
	pressRelay = {
		keepUnknown: true,
		also: { "mc-search": (event) => ({
			type: "search",
			value: event.detail.value
		}) }
	};
	static properties = {
		model: { attribute: false },
		seat: { type: Number }
	};
	constructor() {
		super();
		this.model = null;
		this.seat = 0;
	}
	/** The search field, for the scene's text-field escape and its caret. */
	get field() {
		return this.renderRoot.querySelector("mc-search-field");
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<ul class="seats" aria-label=${m.label}>
        ${m.seats.map((seat) => b`<li class="label status" data-tone=${seat.tone}>${seat.text.toLocaleUpperCase()}</li>`)}
      </ul>
      ${m.search ? b`<mc-search-field
                class="search"
                data-stop="picker-search"
                .value=${m.search.value}
                .placeholder=${m.search.placeholder}
                .clearLabel=${m.search.clearLabel}
                .maxLength=${80}
                .debounce=${140}
                escape-clears
              ></mc-search-field>
              <div class="chips" role="group">
                ${c(m.chips, (chip) => chip.aspect, (chip) => b`<mc-chip
                      .stop=${chip.stop}
                      .label=${chip.label}
                      ?selected=${chip.selected}
                      .action=${{
			type: "aspect",
			aspect: chip.aspect
		}}
                    ></mc-chip>`)}
              </div>
              ${m.none ? b`<p class="body none">${m.none}</p>` : b`<div class="grid">
                      ${c(m.cells, (cell) => cell.cardId, (cell) => b`<mc-aftermath-picker-cell .seat=${this.seat} .model=${cell}></mc-aftermath-picker-cell>`)}
                    </div>`}` : A}`;
	}
};
// src/components/aftermath/mc-aftermath-picker/mc-aftermath-picker.ts
if (!customElements.get("mc-aftermath-picker")) customElements.define("mc-aftermath-picker", McAftermathPicker);
// src/components/aftermath/mc-aftermath-story/mc-aftermath-story.styles.ts
var McAftermathStoryStyles = i`
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .art {
    position: relative;
    flex: 1 1 auto;
    min-height: 110px;
    background: var(--mc-fill-void);
    display: grid;
    place-items: center;
  }
  .art mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .note {
    padding: 12px;
    text-align: center;
  }
  .bubble {
    position: relative;
    z-index: 1;
    align-self: flex-start;
    max-width: min(420px, calc(100% - 32px));
    margin: -64px 16px 16px;
    padding: 10px 14px;
    background: var(--mc-fill-card);
    color: var(--mc-text-ink);
    border: 2px solid var(--mc-line-ink);
    box-shadow: 4px 4px 0 var(--mc-fill-red);
  }
  .speaker {
    margin-bottom: 4px;
    opacity: 0.6;
    color: var(--mc-text-ink);
  }
  .line {
    margin: 0;
    font-weight: 700;
    font-size: 14px;
    line-height: 1.35;
  }
`;
// src/components/aftermath/mc-aftermath-story/McAftermathStory.ts
/**
* # Aftermath story panel
* The issue's villain (or its own artboard) full-bleed, with the issue's closing line in a speech bubble at the foot: a card-coloured
* box with the speaker's name over the line and a red shadow. With no picture the art says what it would show.
*
* @element mc-aftermath-story
* @prop model - `AftermathStoryModel`.
*/
var McAftermathStory = class extends i$1 {
	static styles = [AftermathTextStyles, McAftermathStoryStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="art">
        ${m.picture ? b`<mc-picture-tile .picture=${m.picture} .frame=${0}></mc-picture-tile>` : b`<span class="label note">${m.note}</span>`}
      </div>
      ${m.bubble ? b`<figure class="bubble">
              ${m.bubble.speaker ? b`<figcaption class="label speaker">${m.bubble.speaker}</figcaption>` : A}
              <p class="line">${m.bubble.text}</p>
            </figure>` : A}`;
	}
};
// src/components/aftermath/mc-aftermath-story/mc-aftermath-story.ts
if (!customElements.get("mc-aftermath-story")) customElements.define("mc-aftermath-story", McAftermathStory);
// src/views/aftermath/mc-aftermath-page/mc-aftermath-page.styles.ts
/**
* The page, on the ink ground. Wide: the story panel on the left (a dashed rule between), then the heroes' columns scrolling over the
* ink action bar. A phone: the stamp on top, then one column that scrolls the story and the columns together, and the bar.
*/
var McAftermathPageStyles = i`
  :host {
    --action-height: 88px;
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-family: var(--mc-font-body);
  }
  :host([phone]) {
    --action-height: 72px;
  }
  :host([comic]) {
    background: transparent;
  }
  .page-art {
    position: absolute;
    inset: 0;
    opacity: 0.12;
    pointer-events: none;
  }
  .main {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    display: grid;
    grid-template-columns: min(645px, 44.8%) minmax(0, 1fr);
  }
  .story {
    position: relative;
    display: flex;
    flex-direction: column;
    min-height: 0;
    padding-top: 70px;
    border-right: 1px dashed color-mix(in srgb, var(--mc-text-paper) 15%, transparent);
  }
  .story mc-aftermath-story {
    flex: 1 1 0;
    min-height: 0;
  }
  .right {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .scroll {
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
  }
  .inline-story {
    display: none;
  }
  .content {
    padding: 24px;
  }
  .columns {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 24px;
    align-items: start;
  }
  .nothing {
    margin: 0;
    font-size: var(--mc-small-12);
  }
  .stamp {
    position: absolute;
    top: 16px;
    left: 16px;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  mc-campaign-status {
    position: relative;
    margin: auto;
    color: var(--mc-text-paper);
  }
  mc-aftermath-comic {
    position: relative;
  }
  :host([phone]) .main {
    display: block;
    padding-top: 62px;
  }
  :host([phone]) .main,
  :host([phone]) .right {
    display: flex;
    flex-direction: column;
    flex: 1 1 0;
  }
  :host([phone]) .story {
    display: none;
  }
  :host([phone]) .inline-story {
    display: flex;
    min-height: 110px;
    margin-bottom: 10px;
  }
  :host([phone]) .content {
    padding: 16px;
  }
  :host([phone]) .columns {
    grid-template-columns: minmax(0, 1fr);
    gap: 22px;
  }
`;
// src/views/aftermath/mc-aftermath-page/mc-aftermath-page.ts
/**
* # Campaign Aftermath (page)
* The whole screen as one element that only composes, on the ink ground: while the fold runs a line saying so; while a victory
* question is open the issue's story panel (the villain and its closing line) beside every hero's column (or, for the collection
* pick, the picker) over the ink action bar; once everything is logged the same layout as a summary with the forward button; and, for
* a page-based box, the guided comic read. A phone scrolls the story and the columns as one under the stamp. The scene mounts it in
* a `DomRegion`, sets `model`, and listens for `mc-aftermath`.
*
* @element mc-aftermath-page
* @prop model - `AftermathPageModel`.
* @attr phone - Set from the model.
* @fires mc-aftermath - `AftermathEvent`, from any part.
*/
var McAftermathPage = class extends i$1 {
	static styles = [ThemeStyles, McAftermathPageStyles];
	static properties = {
		model: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		},
		comic: {
			type: Boolean,
			reflect: true
		}
	};
	#relay = new FeatureRelay(this, AFTERMATH_FEATURE);
	constructor() {
		super();
		this.model = null;
		this.phone = false;
		this.comic = false;
	}
	/** The open collection picker, or null. */
	get picker() {
		return this.renderRoot.querySelector("mc-aftermath-picker");
	}
	/** The comic summary's transparent stage, where the scene draws the reader; null outside the comic. */
	get comicStage() {
		return this.renderRoot.querySelector("mc-aftermath-comic")?.stage ?? null;
	}
	/** The scroller the stick and the page keys move. */
	get scroller() {
		return this.renderRoot.querySelector(".scroll");
	}
	willUpdate() {
		this.phone = this.model?.phone ?? false;
		this.comic = this.model?.comic != null;
	}
	#content(m) {
		const content = m.content;
		if (!content) return A;
		if (content.kind === "nothing") return b`<p class="nothing">${content.text}</p>`;
		if (content.kind === "picker") return b`<mc-aftermath-picker .seat=${content.seat} .model=${content.picker}></mc-aftermath-picker>`;
		return b`<div class="columns">
      ${c(content.columns, (column) => column.seat, (column) => b`<mc-aftermath-column .model=${column}></mc-aftermath-column>`)}
    </div>`;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const art = m.art ? b`<mc-picture-tile
          class="page-art"
          .picture=${{
			...m.art,
			cover: {
				x: .5,
				y: .2
			}
		}}
          .frame=${0}
        ></mc-picture-tile>` : A;
		if (m.comic) return b`<mc-aftermath-comic ?phone=${m.phone} .model=${m.comic}></mc-aftermath-comic>`;
		if (!m.content) return b`${art}<mc-campaign-status
          kind=${m.retry ? "error" : "loading"}
          .message=${m.status ?? ""}
          .retryLabel=${m.retry?.label ?? ""}
          .backLabel=${m.retry?.back ?? ""}
          @mc-campaign-retry=${(event) => {
			event.stopPropagation();
			this.#relay.say({ type: "retry" });
		}}
          @mc-campaign-back=${(event) => {
			event.stopPropagation();
			this.#relay.say({ type: "back" });
		}}
        ></mc-campaign-status>`;
		return b`${art}
      <div class="main">
        <aside class="story">
          ${m.story ? b`<mc-aftermath-story .model=${m.story}></mc-aftermath-story>` : A}
        </aside>
        <div class="right">
          <div class="scroll">
            ${m.story ? b`<mc-aftermath-story class="inline-story" .model=${m.story}></mc-aftermath-story>` : A}
            <div class="content">${this.#content(m)}</div>
          </div>
          ${m.bar ? b`<mc-aftermath-bar ?phone=${m.phone} .model=${m.bar}></mc-aftermath-bar>` : A}
        </div>
      </div>
      ${m.stamp ? b`<div class="stamp">
              <mc-stamp tone="heal" .label=${m.stamp.won}></mc-stamp>
              ${m.stamp.logged ? b`<mc-stamp tone="outline" .label=${m.stamp.logged}></mc-stamp>` : A}
            </div>` : A}`;
	}
};
if (!customElements.get("mc-aftermath-page")) customElements.define("mc-aftermath-page", McAftermathPage);
// src/view/campaign-collection-picker-model.ts
/**
* MC27 p. 22's node 9 reward ("Aspect Advantage"): "add the maximum number of copies of any aspect card from your
* whole collection" — the engine's own real pending choice already carries the exact legal card ids (a `choose`
* op with `from: { kind: "collection", filter: {} }`, `sm.ts`'s node9 block), which can run into the hundreds of
* cards across every released aspect. A short column of rows (the Aftermath's other choices — MC10's TECH pool, a
* handful of options) doesn't read at that size; this module is a pure, Vitest-tested search/filter/sort over
* exactly those options, never inventing or widening what's legal — the engine's `options` list is always this
* module's own upper bound.
*
* Deliberately over `AnyCard` rather than `AftermathOption`: an aspect chip rail needs the card's own aspect, which
* `AftermathOption` never carried (no other Aftermath choice needed it).
*/
/** The card's own aspect, `deck-builder-model.ts`'s own duck-typed read (every player-deck card has one). */
function aspectOf(card) {
	if (!("aspect" in card)) return null;
	const aspect = card.aspect;
	return aspect.startsWith("hero:") ? "identity" : aspect;
}
/** Every option the engine actually offered, resolved to a card — an id the pool doesn't carry (shouldn't happen,
* `resolveChoiceSource` only ever names real pool cards) is dropped rather than shown as a blank row. */
function collectionPickerRows(optionIds, cardsById) {
	const rows = [];
	for (const id of optionIds) {
		const card = cardsById.get(id);
		if (!card) continue;
		rows.push({
			cardId: id,
			name: card.name,
			aspect: aspectOf(card),
			typeLabel: card.type
		});
	}
	return rows;
}
/** Every distinct aspect the offered rows actually carry, in a fixed, stable chip order — never every aspect that
* exists in the whole card pool, so a collection with (say) no Pool cards granted yet shows no "Pool" chip. */
var ASPECT_ORDER = [
	"aggression",
	"justice",
	"leadership",
	"protection",
	"pool",
	"basic",
	"identity"
];
function collectionPickerAspects(rows) {
	const present = new Set(rows.map((row) => row.aspect).filter((aspect) => aspect !== null));
	return ASPECT_ORDER.filter((aspect) => present.has(aspect));
}
/**
* What the picker's search looks in for each offered card (view/deck-search.ts), sent to the worker when the option
* list changes: the card's name, then its aspect, type and traits, and its rules text last.
*/
function collectionPickerSearchDocumentsOf(optionIds, cardsById) {
	const documents = [];
	for (const id of optionIds) {
		const card = cardsById.get(id);
		if (!card) continue;
		const text = "text" in card ? card.text : null;
		const current = typeof text === "string" ? text : text?.current ?? "";
		documents.push({
			id,
			primary: [card.name],
			secondary: [
				aspectOf(card) ?? "",
				card.type.replace(/_/g, " "),
				..."traits" in card ? card.traits : []
			].filter((t) => t !== ""),
			notes: current === "" ? [] : [current.replace(/[[\]]/g, " ").replace(/_/g, " ")]
		});
	}
	return documents;
}
/** `rows`, narrowed by `filter` and sorted by name — the search box + aspect chip rail's own combined result. */
function filterCollectionPicker(rows, filter) {
	const text = filter.text?.trim() ?? "";
	const ranking = filter.ranking;
	const kept = rows.filter((row) => !filter.aspect || row.aspect === filter.aspect).filter((row) => ranking ? ranking.has(row.cardId) : !text || queryScoreOf(text, { primary: [row.name] }) !== null);
	if (ranking) return kept.sort((a, b) => (ranking.get(b.cardId) ?? 0) - (ranking.get(a.cardId) ?? 0));
	return kept.sort((a, b) => a.name.localeCompare(b.name));
}
// src/view/campaign-aftermath-model.ts
/**
* C05/C06 Aftermath's victory-choice groups (docs/campaign-mode-design.md §7, §10.2).
*
* `resolveBetweenGames`/`applyCampaignResult` ask one seat at a time — a later seat's options depend on an earlier
* seat's pick (`excludeGranted`), so the runner can never offer every seat's choice in one call. The design shows
* every seat's column at once (`Campaign - Desktop.dc.html`'s "EACH HERO TAKES ONE"), so this module is the pure
* state that reconciles the two: an `AftermathChoiceGroup` remembers the printed choice's full option catalog (the
* very first real prompt the engine returned, before anyone had picked anything) and every seat's own decision —
* confirmed once the engine has actually accepted it, local until then. A seat the engine hasn't reached yet is
* shown the catalog minus whatever any other seat has already decided, its options marked "taken" rather than
* removed, exactly as the common brief asks.
*
* **Nothing here invents an answer.** `offersAnswer` is the guard a caller runs before sending a locally-decided
* pick to a real `fold`/`compose` call: if the engine's real prompt doesn't actually offer what the UI guessed, the
* caller surfaces the mismatch instead of sending it — this module only ever proposes what `answerFor` derives
* from a seat's own recorded decision, never a synthesized one.
*/
/** Slots whose options are dealt fresh per seat at random rather than drawn from one shared pool — see
* `AftermathChoiceGroup.dealtPerSeat`'s doc comment (`pendingIsDealtPerSeat` also covers a seat's own recorded
* card or deck). A slot name, the same convention `dev-fixtures.ts`'s
* `smAutoAnswer` already uses to recognize this choice. */
var DEALT_PER_SEAT_SLOTS = /* @__PURE__ */ new Set(["shieldTech", "recordedCard"]);
/** Whether `slot`'s options should never be guessed ahead of a seat's own real turn (`DEALT_PER_SEAT_SLOTS`). */
function isDealtPerSeatSlot(slot) {
	return DEALT_PER_SEAT_SLOTS.has(slot);
}
/** Choice sources whose options are the asked seat's own: what was dealt or recorded for it, its own deck or set. */
var SEAT_OWN_SOURCES = /* @__PURE__ */ new Set([
	"values",
	"ownDeck",
	"perSeatSet"
]);
/**
* Whether `pending`'s options belong to the seat asked rather than to one pool the table shares, so another seat's
* column must wait for its own offer instead of copying this one. MC10 p. 12's "replace their 'Basic' Condition
* upgrade" offers each hero only the upgrade recorded for them (#496). The engine's `source` decides it; the slot
* list is the fallback for a pending choice stored before `source` existed.
*/
function pendingIsDealtPerSeat(pending) {
	if (isDealtPerSeatSlot(pending.slot)) return true;
	return pending.perSeat === true && pending.source !== void 0 && SEAT_OWN_SOURCES.has(pending.source);
}
/**
* Where a folded win goes: the Finale when the campaign is won, the campaign-lost Rewind when the last scenario was
* won and the campaign lost anyway (MC45 p. 20: Protect the Professor not defeated), and the ordinary summary for every
* other win. A won campaign whose last issue names aftermath beats plays them first (the summary), then the Finale.
*/
function postFoldDestination(status, hasAftermathBeats = false) {
	if (status === "won") return hasAftermathBeats ? "summary" : "finale";
	return status === "lost" ? "campaignLost" : "summary";
}
/** Where the summary's last button goes: the Finale once the campaign is won, otherwise the next issue's opener. */
function leaveSummaryDestination(status) {
	return status === "won" ? "finale" : "opener";
}
/** Slots whose shared catalog is never exclusive — see `AftermathChoiceGroup.noExclusivity`'s doc comment. */
var NO_EXCLUSIVITY_SLOTS = /* @__PURE__ */ new Set(["aspectAdvantage"]);
function isNoExclusivitySlot(slot) {
	return NO_EXCLUSIVITY_SLOTS.has(slot);
}
var COLLECTION_PICK_SLOTS = /* @__PURE__ */ new Set(["aspectAdvantage", "reward"]);
/** Whether this choice is a whole-collection pick, drawn as the picker instead of columns. */
function isCollectionPick(slot, optionCount, source) {
	if (slot === "aspectAdvantage") return true;
	if (source !== void 0) return source === "collection";
	return COLLECTION_PICK_SLOTS.has(slot) && optionCount >= 13;
}
/** `isCollectionPick` for a pending choice, reading the engine's `source`. */
var pendingIsCollectionPick = (pending) => isCollectionPick(pending.slot, pending.options.length, pending.source);
/**
* The decline row's own wording (MC10's TECH: "No mark for me" — the printed log sheet really does call it a
* "mark"; MC27 p. 22's node 1 S.H.I.E.L.D. Tech deal: "Keep none" — nothing is being marked, there are three real
* cards on offer and this says the seat keeps none of them). Keyed on `dealtPerSeat` rather than the slot id: any
* future box's own dealt-per-seat choice is "keep none" of what it was dealt, the same shape as this one.
*/
function declineLabelOf(group) {
	if (group.copy?.declineLabel !== void 0) return group.copy.declineLabel;
	return group.dealtPerSeat ? "Keep none" : "No mark for me";
}
/** True when `pending` is still asking about the printed choice `group` is already showing. */
function continuesGroup(group, pending) {
	return pending.instructionId === group.instructionId && pending.slot === group.slot;
}
/** Whether `seatNumber`'s own offer is known: always, except a dealt-per-seat seat the engine has not reached. */
function offerKnown(group, seatNumber) {
	return !group.dealtPerSeat || group.catalogBySeat[seatNumber] !== void 0;
}
/** `true` when the engine has made this seat an offer with nothing in it ("each player MAY record one ..." and
* this hero controls no eligible card). */
function seatHasNothingToPick(group, seatNumber) {
	if (!offerKnown(group, seatNumber)) return false;
	return (group.dealtPerSeat ? group.catalogBySeat[seatNumber] ?? [] : group.catalog).length === 0;
}
/**
* A seat whose offer is known and empty has nothing to decide, so it is settled as "declined" (an empty answer) and
* can never hold the seats behind it, in any position. A seat with options keeps its own decision.
*/
function settleEmptySeats(group) {
	let decisions = group.decisions;
	for (const seat of group.seatOrder) {
		if (group.confirmedSeatNumbers.includes(seat)) continue;
		if (decisions[seat]?.kind === "declined" || !seatHasNothingToPick(group, seat)) continue;
		decisions = {
			...decisions,
			[seat]: { kind: "declined" }
		};
	}
	return decisions === group.decisions ? group : {
		...group,
		decisions
	};
}
/** A fresh group from the first real pending choice seen for a printed victory choice. */
function startAftermathGroup(pending, seats, optionOf) {
	const catalog = pending.options.map((id) => optionOf(id));
	const decisions = {};
	for (const seat of seats) decisions[seat.seatNumber] = { kind: "undecided" };
	const dealtPerSeat = pendingIsDealtPerSeat(pending);
	const currentSeatNumber = pending.seatNumber ?? seats[0]?.seatNumber ?? 0;
	return settleEmptySeats({
		instructionId: pending.instructionId,
		slot: pending.slot,
		text: pending.text,
		citation: pending.citation,
		optional: pending.optional,
		copy: aftermathCallCopyFor(pending.instructionId),
		catalog,
		dealtPerSeat,
		dealtAtRandom: isDealtPerSeatSlot(pending.slot),
		catalogBySeat: dealtPerSeat ? { [currentSeatNumber]: catalog } : {},
		noExclusivity: isNoExclusivitySlot(pending.slot) || (pending.exclusive !== void 0 ? !pending.exclusive : pendingIsCollectionPick(pending)),
		collectionPick: pendingIsCollectionPick(pending),
		seatOrder: seats.map((seat) => seat.seatNumber),
		currentSeatNumber,
		confirmedSeatNumbers: [],
		decisions
	});
}
/**
* A seat's own local decision — a no-op (returns `group` unchanged) for a seat already confirmed, for a card
* another seat already holds, or for declining a choice that isn't optional: exactly the guard a click handler
* needs before calling this, expressed once here instead of in every scene.
*/
function decideForSeat(group, seatNumber, decision) {
	if (group.confirmedSeatNumbers.includes(seatNumber)) return group;
	if (decision.kind === "picked") {
		if (group.dealtPerSeat) {
			if (!(group.catalogBySeat[seatNumber] ?? []).some((option) => option.cardId === decision.cardId)) return group;
		} else if (!group.noExclusivity && group.seatOrder.some((other) => {
			if (other === seatNumber) return false;
			const otherDecision = group.decisions[other];
			return otherDecision?.kind === "picked" && otherDecision.cardId === decision.cardId;
		}) || !group.catalog.some((option) => option.cardId === decision.cardId)) return group;
	}
	if (decision.kind === "declined" && !group.optional && !seatHasNothingToPick(group, seatNumber)) return group;
	return {
		...group,
		decisions: {
			...group.decisions,
			[seatNumber]: decision
		}
	};
}
/**
* After the real `fold`/`compose` call for `confirmedSeatNumber` returns: either the next real prompt for this
* same group (the group carries on, its `currentSeatNumber` advanced), or null — the group is finished, whether
* because the engine moved on to a different instruction or because it has nothing left to ask at all.
*/
function advanceAftermathGroup(group, confirmedSeatNumber, nextPending, optionOf) {
	const confirmedSeatNumbers = group.confirmedSeatNumbers.includes(confirmedSeatNumber) ? group.confirmedSeatNumbers : [...group.confirmedSeatNumbers, confirmedSeatNumber];
	if (nextPending && continuesGroup(group, nextPending)) {
		const currentSeatNumber = nextPending.seatNumber ?? group.currentSeatNumber;
		const catalogBySeat = group.dealtPerSeat && optionOf && group.catalogBySeat[currentSeatNumber] === void 0 ? {
			...group.catalogBySeat,
			[currentSeatNumber]: nextPending.options.map((id) => optionOf(id))
		} : group.catalogBySeat;
		return settleEmptySeats({
			...group,
			confirmedSeatNumbers,
			currentSeatNumber,
			catalogBySeat
		});
	}
	return null;
}
/** Every seat has decided (picked or, for an optional choice, declined). */
function readyToCommit(group) {
	return group.seatOrder.every((seat) => group.decisions[seat]?.kind !== "undecided");
}
/** The columns the scene draws, one per seat, in seat order. */
function aftermathColumns(group, heroNameOf) {
	return group.seatOrder.map((seatNumber) => {
		const decision = group.decisions[seatNumber] ?? { kind: "undecided" };
		const status = group.confirmedSeatNumbers.includes(seatNumber) ? "confirmed" : seatNumber === group.currentSeatNumber ? "current" : "pending";
		const rows = (group.dealtPerSeat ? group.catalogBySeat[seatNumber] ?? [] : group.catalog).map((option) => {
			const takenBy = group.dealtPerSeat || group.noExclusivity ? void 0 : group.seatOrder.find((other) => {
				if (other === seatNumber) return false;
				const otherDecision = group.decisions[other];
				return otherDecision?.kind === "picked" && otherDecision.cardId === option.cardId;
			});
			return {
				option,
				takenByHeroName: takenBy === void 0 ? null : heroNameOf(takenBy),
				selected: decision.kind === "picked" && decision.cardId === option.cardId
			};
		});
		const nothingToPick = seatHasNothingToPick(group, seatNumber);
		return {
			seatNumber,
			heroName: heroNameOf(seatNumber),
			status,
			rows,
			decision,
			optional: group.optional,
			declineLabel: declineLabelOf(group),
			heading: nothingToPick ? group.copy?.nothing ?? "Nothing on offer." : group.copy?.heading ?? (group.optional ? "Choose one, or stay as you are." : "Takes one"),
			awaitingOffer: !offerKnown(group, seatNumber),
			nothingToPick,
			waiting: group.copy?.waiting ?? (group.dealtAtRandom ? "Waiting to be dealt…" : "Offered once the hero before has decided."),
			showCost: group.copy?.showCost === true
		};
	});
}
/** The answer to send for `seatNumber`, built from its own recorded decision — never from another seat's. */
function answerFor(group, seatNumber) {
	const decision = group.decisions[seatNumber] ?? { kind: "undecided" };
	return {
		instructionId: group.instructionId,
		slot: group.slot,
		seatNumber,
		picked: decision.kind === "picked" ? [decision.cardId] : []
	};
}
/**
* The answer to send for the prompt the engine is showing *now*: the local decision of the seat `pending` names.
* Never the group's remembered `currentSeatNumber` — the runner asks one seat at a time, so after seat 1 is sent the
* next prompt is seat 2's, and re-sending seat 1's card as seat 2's answer is refused (it is no longer offered).
*/
function answerForPending(group, pending) {
	return answerFor(group, pending.seatNumber ?? group.currentSeatNumber);
}
/**
* Whether `answer` is something the real `pending` choice actually offers — the guard against sending a guessed
* pick the runner never presented. A caller that finds this false has a stale guess (another seat's real answer
* changed what's on offer) and must re-derive the decision from `pending.options`, never send `answer` as-is.
*/
function offersAnswer(pending, answer) {
	if (answer.picked.length === 0) return pending.optional || pending.options.length === 0;
	return answer.picked.length <= pending.count && answer.picked.every((id) => pending.options.includes(id));
}
/**
* MC10's eight campaign upgrades (`trors.ts`'s TECH and "Basic" Condition choices) print their mechanics as a
* "Setup." keyword line, then the effect — deriving "the first sentence" from that would read "Setup.", which
* tells a player nothing. These eight are hand-written from the printed card text (never invented) so the option
* rows are legible; every other card falls back to the generic derivation.
*/
var AFTERMATH_EFFECT_OVERRIDES = {
	"04155": "Ready and heal 5.",
	"04156": "Draw 5 cards.",
	"04157": "Fetch an ally, make it tough.",
	"04158": "5 damage to villain + your enemies.",
	"04159a": "+2 HP · hero +1 THW",
	"04160a": "+1 HP · hero +1 ATK",
	"04161a": "+3 HP · hero +1 DEF",
	"04162a": "+4 HP · alter-ego +1 REC",
	"27182a": "Attack: spend a dart, deal 1 damage.",
	"27183a": "+2 HP · reduce 1 enemy damage (interrupt).",
	"27184a": "-1 THW · hero +1 ATK, overkill.",
	"27185a": "Take 2 damage to ready your hero.",
	"27186a": "Thwart biggest scheme only · +1 THW.",
	"27187a": "Discard top card; no boost = stun enemy.",
	"27188a": "-1 ATK · +1 DEF, retaliate 1, steady.",
	"27189a": "Attach to a minion/side scheme; draw on defeat."
};
/**
* A leading sentence that's only a keyword, not an effect — "Setup.", "Permanent.", in either printed order (MC10's
* "Permanent. Setup." vs. MC27 p. 4's "Setup. Permanent."), and however many of them a card stacks up front.
*/
var KEYWORD_ONLY_SENTENCES = /* @__PURE__ */ new Set(["setup", "permanent"]);
/** The card's own first sentence that isn't just a keyword, for a card with no hand-written override. */
function derivedEffectLine(text) {
	if (!text) return "";
	const sentences = text.split(/(?<=[.!?])\s+/);
	return (sentences.find((sentence) => !KEYWORD_ONLY_SENTENCES.has(sentence.replace(/[.!?]+$/, "").trim().toLowerCase())) ?? sentences.at(-1) ?? "").trim();
}
function cardText(card) {
	return card && "text" in card ? card.text.current : void 0;
}
/** Builds an `AftermathOption` for `cardId` from the real card pool — name and effect line, never invented. */
function aftermathOptionOf(cardId, cardsById) {
	const card = cardsById.get(cardId);
	return {
		cardId,
		name: card?.name ?? cardId,
		effect: AFTERMATH_EFFECT_OVERRIDES[cardId] ?? derivedEffectLine(cardText(card)),
		...card && "cost" in card && typeof card.cost === "number" ? { cost: card.cost } : {}
	};
}
/** "delayCounters" -> "DELAY COUNTERS": a field id read back as the short tag label the design's ink stamp wants. */
function shoutLabel(fieldId) {
	return fieldId.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/_/g, " ").toUpperCase();
}
/**
* The stamp for the issue just folded. `nodeId` selects the *last* history entry for that node — the one this
* fold just appended, even for a node that was rewound and replayed. `loggedTag` is derived from the entry's own
* `record`-kind writes, never invented: the first shared, non-hidden number a victory instruction wrote (MC10 p. 7's
* delay-counter count is the design's own example — zero is still a logged value, so it still tags).
*/
function aftermathStamp(log, nodeId, issueNumberOf) {
	const entry = log.history.filter((entry) => entry.nodeId === nodeId).at(-1);
	let loggedTag = null;
	if (entry) for (const step of entry.steps) {
		if (step.skipped) continue;
		const write = step.writes.find((candidate) => candidate.seatNumber === null && candidate.value.kind === "number");
		if (write && write.value.kind === "number") {
			loggedTag = `LOGGED · ${write.value.value} ${shoutLabel(write.field)}`;
			break;
		}
	}
	return {
		issueNumber: issueNumberOf(nodeId),
		loggedTag
	};
}
/**
* A field's own short tag label. `Power Stone Control` reads as `POWER STONE` and `Unspent Units` as `UNIT` on the
* printed tile — a shortened *display* label for the tag, hand-written per field the same way `aftermathOptionOf`'s
* `AFTERMATH_EFFECT_OVERRIDES` hand-writes an option's effect line, never invented from the write's own value. A
* field with no override falls back to its own printed `label`, so a future box's field still tags, just with its
* full log-sheet name instead of a shortened one.
*/
var LOG_TAG_LABEL_OVERRIDES = {
	powerStoneControl: "Power Stone",
	evasionCounters: "Evasion Counter",
	units: "Unit",
	futurePast: "Future Past Card",
	captives: "Captive"
};
function tagLabel(field) {
	return (LOG_TAG_LABEL_OVERRIDES[field.id] ?? field.label).toUpperCase();
}
/** `count === 1` singularizes a label that ends in "S" (the printed sheet's plural); otherwise pluralizes it. */
function countedLabel(label, count) {
	const bare = label.endsWith("S") ? label.slice(0, -1) : label;
	return count === 1 ? bare : `${bare}S`;
}
/** One shared-field write (`write.seatNumber === null`) as a "LOGGED · …" tag, or null for a value kind this tag
* stack doesn't have a plain-English rendering for yet (`strikeList`/`cardState`/`instructionList`/
* `text`) — a future box's field of that shape simply doesn't tag rather than printing something unreadable. */
function loggedTagFor(field, value, cardsById) {
	const label = tagLabel(field);
	if (value.kind === "number") return value.value === 0 ? null : `LOGGED · ${value.value} ${countedLabel(label, value.value)}`;
	if (value.kind === "cardRef") {
		const name = cardsById.get(value.cardId)?.name;
		return name ? `LOGGED · ${label}: ${name.toUpperCase()}` : null;
	}
	if (value.kind === "flag") return value.value ? `LOGGED · ${label}` : null;
	if (value.kind === "choice") {
		const mission = missionResultWordsOf(field.id, value.option);
		if (mission) return `LOGGED · ${mission.name.toUpperCase()}: ${mission.result.toUpperCase()}`;
		return `LOGGED · ${label}: ${value.option.toUpperCase()}`;
	}
	if (value.kind === "cardList") return value.cardIds.length === 0 ? null : `LOGGED · ${value.cardIds.length} ${countedLabel(label, value.cardIds.length)}`;
	return null;
}
/** "+1 UNIT EACH": every participating seat's own delta for one per-seat number field, when every seat's delta
* came out the same positive number — the shape every GMW per-seat write takes today, since none of its component
* queries (`keywordValueSum`, `threatOn`) currently vary by seat. A future write that *does* end up different per
* seat simply doesn't produce this tag (there is no single number left to print). */
function eachTagFor(field, deltasBySeat) {
	const deltas = [...deltasBySeat.values()];
	const first = deltas[0];
	if (first === void 0 || first <= 0 || !deltas.every((delta) => delta === first)) return null;
	return `+${first} ${countedLabel(tagLabel(field), first)} EACH`;
}
/**
* Every tag the Aftermath's comic page shows for the issue just folded: `nodeId`'s *last* history entry (as
* `aftermathStamp` reads it — the one this fold just appended, even for a rewound-and-replayed node).
*
* The delta math (`mode: "add"` writes are cumulative running totals, not amounts) lives in
* `campaign-log-deltas.ts`'s `lastWriteGroupsOf` — see its module doc comment.
*/
function aftermathLogTags(log, nodeId, fields, cardsById, stagedFieldIds = /* @__PURE__ */ new Set()) {
	const entry = log.history.filter((candidate) => candidate.nodeId === nodeId).at(-1);
	if (!entry) return [];
	const fieldsById = new Map(fields.map((field) => [field.id, field]));
	const groups = lastWriteGroupsOf(entry, (fieldId) => {
		const field = fieldsById.get(fieldId);
		return !!field && !field.hidden && !stagedFieldIds.has(fieldId);
	});
	const logged = [];
	const perSeatDeltas = /* @__PURE__ */ new Map();
	for (const group of groups) {
		const field = fieldsById.get(group.field);
		if (group.seatNumber === null) {
			const text = loggedTagFor(field, group.value, cardsById);
			if (text) logged.push({
				text,
				kind: "logged"
			});
		} else if (group.value.kind === "number") {
			const bySeat = perSeatDeltas.get(group.field) ?? /* @__PURE__ */ new Map();
			bySeat.set(group.seatNumber, group.value.value);
			perSeatDeltas.set(group.field, bySeat);
		}
	}
	const each = [];
	for (const [fieldId, deltas] of perSeatDeltas) {
		const field = fieldsById.get(fieldId);
		if (!field || field.hidden) continue;
		const text = eachTagFor(field, deltas);
		if (text) each.push({
			text,
			kind: "each"
		});
	}
	const removed = entry.steps.reduce((total, step) => total + (step.skipped ? 0 : step.removedFromCampaign.length), 0);
	const removal = removed > 0 ? [{
		text: `REMOVED · ${removed} ${removed === 1 ? "CARD" : "CARDS"} FROM THE CAMPAIGN`,
		kind: "logged"
	}] : [];
	return [
		...logged,
		...each,
		...removal
	];
}
/**
* Whether the *next* node's own setup raises a Market visit, read from that node's printed setup instruction text
* (MC16 p. 5's Market instruction is the only GMW setup line that ever mentions "Market") — detected from the
* definition's own data, never from `campaignId`, so a later box whose next setup names a Market the same way
* picks this up for free. Null `nodeId` (the last issue, with nothing next) reads as false.
*/
function nextIssueRaisesMarket(definition, nodeId) {
	const nodes = definition.graph.nodes;
	return nodes[nodes.findIndex((node) => node.id === nodeId) + 1]?.setup.some((instruction) => /\bmarket\b/i.test(instruction.text)) ?? false;
}
// src/scenes/campaign/aftermath/flow.ts
var heroNameOfCard = (id) => {
	const card = campaignCardsById().get(id);
	return card ? cardDisplayName(card) : void 0;
};
/** A request that was superseded or whose visit ended: it throws this at its next check and `host.load` reports it as stale. */
var Superseded = class extends Error {};
var AftermathFlow = class {
	state;
	draw;
	host;
	constructor(state, draw, host) {
		this.state = state;
		this.draw = draw;
		this.host = host;
	}
	/** The game being folded was adjusted by hand or undone past a reveal (issue #791): the run stops earning rewards. */
	#adjusted() {
		return appSession().store.state.adjusted === true;
	}
	#optionOf = (cardId) => aftermathOptionOf(cardId, campaignCardsById());
	/** Runs `work` as the newest request of `key`; `done` only for it while the visit is open; a failure shows Retry. */
	async #run(key, work, done) {
		const outcome = await this.host.load(key, (signal) => work(() => {
			if (signal.aborted) throw new Superseded();
		}, signal));
		if (outcome.status === "stale") return;
		if (outcome.status === "error") {
			this.state.busy = false;
			this.state.phase = "error";
			this.state.error = outcome.error instanceof Error ? outcome.error.message : String(outcome.error);
			this.draw();
			return;
		}
		await done(outcome.value);
	}
	/** Loads the run and the finished game, folds a loss at once, and opens a win's first question. */
	load() {
		const state = this.state;
		state.phase = "loading";
		state.error = null;
		this.draw();
		return this.#run("fold", async (check, signal) => {
			const service = campaignService();
			const record = await service.load(state.data.runId);
			check();
			if (!record) return { kind: "gone" };
			if (!record.attempt) return {
				kind: "unfolded",
				record
			};
			const { store } = appSession();
			if (!store.state.game?.outcome || !isAttemptGame(record, store.state.config)) {
				const saves = await store.listSaves();
				check();
				const own = unfoldedGameOf(record, saves);
				if (own) {
					await store.resume(own.id, { signal });
					check();
				}
				if (!store.state.game?.outcome || !isAttemptGame(record, store.state.config)) return {
					kind: "briefing",
					record
				};
			}
			const won = store.state.game?.outcome?.result === "win";
			const saved = await store.save();
			check();
			const gameId = unfoldedGameOf(record, await store.listSaves())?.id ?? null;
			check();
			if (!won) {
				const result = await service.fold(record, saved, [], gameId, this.#adjusted());
				check();
				if (result.kind !== "done") throw new Error("This box's loss asks a question this screen doesn't know how to show yet.");
				return {
					kind: "lost",
					record: result.record,
					saved,
					gameId
				};
			}
			return {
				kind: "won",
				record,
				saved,
				gameId
			};
		}, async (loaded) => {
			if (loaded.kind === "gone") return void await this.#exit(SCENES.campaignSaga);
			if (loaded.kind === "unfolded") {
				const { record } = loaded;
				await (record.status === "won" ? this.#exit(SCENES.campaignFinale, { runId: record.id }) : this.#exit(SCENES.campaignRun, { runId: record.id }));
				return;
			}
			if (loaded.kind === "briefing") {
				await this.#exit(SCENES.campaignBriefing, { runId: loaded.record.id });
				return;
			}
			const { record } = loaded;
			state.record = record;
			state.nodeId = loaded.kind === "lost" ? state.nodeId : record.attempt.nodeId;
			if (loaded.kind === "won" || state.nodeId === null) state.nodeId = record.attempt?.nodeId ?? state.nodeId;
			state.seats = record.seats.map((seat) => ({
				seatNumber: seat.seatNumber,
				heroName: heroNameOfCard(seat.identityCardId) ?? `Seat ${seat.seatNumber}`
			}));
			state.saved = loaded.saved;
			state.gameId = loaded.gameId;
			if (loaded.kind === "lost") {
				const nodeId = loaded.record.history.at(-1)?.nodeId ?? state.nodeId;
				state.record = loaded.record;
				await this.#exit(SCENES.campaignRewind, {
					runId: loaded.record.id,
					nodeId
				});
				return;
			}
			await this.advance();
		});
	}
	/**
	* Hands over to another screen. A refused hand-over gives the screen back saying so; the destination is kept so that Retry only
	* asks the hand-over again, never the fold that is already committed.
	*/
	async #exit(key, data) {
		const state = this.state;
		state.exit = {
			key,
			...data ? { data } : {}
		};
		state.busy = false;
		if (await this.host.go(key, data)) return;
		state.phase = "error";
		state.error = "The hand-over to the next screen did not go through.";
		this.draw();
	}
	/** Retry after a failure: only the hand-over if the fold is already committed, else where the fold stopped. */
	retry() {
		const exit = this.state.exit;
		if (exit) return this.#exit(exit.key, exit.data);
		return this.state.record && this.state.saved ? this.advance() : this.load();
	}
	/** `startAftermathGroup`, plus resetting the picker's own search and filter: a fresh group starts with none carried over. */
	#startGroup(pending) {
		this.resetPicker();
		return startAftermathGroup(pending, this.state.seats, this.#optionOf);
	}
	resetPicker() {
		this.state.search.reset();
		this.state.pickerAspect = null;
	}
	/** Calls `fold` with the answers accumulated so far and updates the phase from what comes back. */
	advance() {
		const state = this.state;
		const { record, saved } = state;
		if (!record || !saved || state.exit) return Promise.resolve();
		state.phase = state.group ? state.phase : "loading";
		state.error = null;
		return this.#run("fold", async (check) => {
			check();
			const result = await campaignService().fold(record, saved, state.answers, state.gameId, this.#adjusted());
			check();
			return result;
		}, async (result) => {
			state.busy = false;
			if (result.kind === "done") return this.#onFolded(result.record);
			const pending = result.choice;
			if (state.group && continuesGroup(state.group, pending)) {
				const lastConfirmed = state.answers.at(-1)?.seatNumber ?? state.group.currentSeatNumber;
				state.group = advanceAftermathGroup(state.group, lastConfirmed, pending, this.#optionOf) ?? state.group;
			} else state.group = this.#startGroup(pending);
			state.phase = "group";
			this.draw();
		});
	}
	/** The fold is done: its record is the state at once; a Finale or lost-campaign hand-over is awaited and retried alone. */
	async #onFolded(record) {
		const state = this.state;
		state.record = record;
		const nodeId = state.nodeId;
		const pages = storyFor(record.campaignId)?.pages;
		const story = nodeId ? issueStoryFor(record.campaignId, nodeId) : null;
		const comicSteps = story?.aftermathBeats && pages ? resolveComicBeats(pages, story.aftermathBeats) : [];
		const destination = postFoldDestination(record.status, comicSteps.length > 0);
		if (destination === "finale") return this.#exit(SCENES.campaignFinale, { runId: record.id });
		if (destination === "campaignLost" && nodeId) return this.#exit(SCENES.campaignRewind, {
			runId: record.id,
			nodeId
		});
		state.comicSteps = comicSteps;
		state.comicCurrent = 0;
		state.phase = "summary";
		this.draw();
	}
	/** A hero takes a card, or keeps none: local until the commit. */
	pick(seatNumber, cardId) {
		const state = this.state;
		if (!state.group || state.busy) return;
		state.group = decideForSeat(state.group, seatNumber, cardId === null ? { kind: "declined" } : {
			kind: "picked",
			cardId
		});
		this.draw();
	}
	/** The right column's "EACH HERO TAKES ONE" ▸ commit loop: real fold calls, one confirmed seat at a time. */
	commit() {
		const state = this.state;
		const initial = state.group;
		const { record, saved } = state;
		if (!initial || !record || !saved || state.busy || state.exit || !readyToCommit(initial)) return Promise.resolve();
		state.busy = true;
		this.draw();
		return this.#run("fold", async (check) => {
			let group = initial;
			const answers = [...state.answers];
			for (let guard = 0; guard < 8; guard++) {
				check();
				const peek = await campaignService().fold(record, saved, answers, state.gameId, this.#adjusted());
				check();
				if (peek.kind === "done") return {
					kind: "done",
					record: peek.record,
					group,
					answers
				};
				const pending = peek.choice;
				if (!continuesGroup(group, pending)) return {
					kind: "next",
					pending,
					group,
					answers
				};
				const seatNumber = pending.seatNumber ?? group.currentSeatNumber;
				const answer = answerForPending(group, pending);
				if (!offersAnswer(pending, answer)) return {
					kind: "reset",
					pending,
					group,
					answers
				};
				answers.push(answer);
				group = advanceAftermathGroup(group, seatNumber, pending, this.#optionOf) ?? group;
				if (!readyToCommit(group) || group.confirmedSeatNumbers.length === group.seatOrder.length) break;
			}
			return {
				kind: "again",
				group,
				answers
			};
		}, async (outcome) => {
			state.busy = false;
			state.answers = outcome.answers;
			if (outcome.kind === "done") return this.#onFolded(outcome.record);
			if (outcome.kind === "next" || outcome.kind === "reset") {
				state.group = this.#startGroup(outcome.pending);
				state.phase = "group";
				return this.draw();
			}
			state.group = outcome.group;
			await this.advance();
		});
	}
	/**
	* `AftermathChoiceGroup.dealtPerSeat`'s own confirm: sends exactly the current seat's already-decided answer, one real `fold` call.
	* Never `commit`'s peek-ahead loop: a future seat's dealt cards don't exist until the engine reaches that seat, so pre-answering it
	* (even with an "empty, declined" guess) would send a real answer for a choice the player was never shown.
	*/
	confirmSeat() {
		const state = this.state;
		const { group, record, saved } = state;
		if (!group || !record || !saved || state.busy || state.exit) return Promise.resolve();
		const seatNumber = group.currentSeatNumber;
		if (group.decisions[seatNumber]?.kind === "undecided") return Promise.resolve();
		const answer = answerFor(group, seatNumber);
		const answers = [...state.answers, answer];
		state.busy = true;
		this.draw();
		return this.#run("fold", async (check) => {
			check();
			const result = await campaignService().fold(record, saved, answers, state.gameId, this.#adjusted());
			check();
			return result;
		}, async (result) => {
			state.busy = false;
			state.answers = answers;
			if (result.kind === "done") return this.#onFolded(result.record);
			const pending = result.choice;
			if (continuesGroup(group, pending)) {
				state.group = advanceAftermathGroup(group, seatNumber, pending, this.#optionOf) ?? group;
				this.resetPicker();
			} else {
				state.group = this.#startGroup(pending);
				state.phase = "group";
			}
			this.draw();
		});
	}
};
// src/scenes/campaign/aftermath/page-model.ts
var ASPECT_KEY = {
	aggression: "aftermath.aspect.aggression",
	justice: "aftermath.aspect.justice",
	leadership: "aftermath.aspect.leadership",
	protection: "aftermath.aspect.protection",
	pool: "aftermath.aspect.pool",
	basic: "aftermath.aspect.basic",
	identity: "aftermath.aspect.identity"
};
var aspectLabel = (aspect) => aspect in ASPECT_KEY ? t(ASPECT_KEY[aspect]) : aspect.toLocaleUpperCase();
/** The bubble's speaker label: a name for a hero or NPC line, nothing for the narrator. */
function speakerNameOf(line) {
	return line.speaker.kind === "npc" || line.speaker.kind === "hero" ? line.speaker.name ?? null : null;
}
var heroNameOf = (state, seatNumber) => state.seats.find((seat) => seat.seatNumber === seatNumber)?.heroName ?? t("briefing.seatFallback", { number: seatNumber });
/** "On to issue #N ▸" (or the finale, past the last issue): the summary's forward button. */
function nextLabelOf(state) {
	const record = state.record;
	if (!record) return "";
	if (leaveSummaryDestination(record.status) === "finale") return t("aftermath.toFinale");
	const nodeIds = campaignService().definitionFor(record).graph.nodes.map((node) => node.id);
	const at = state.nodeId ? nodeIds.indexOf(state.nodeId) : -1;
	return t("aftermath.nextIssue", { number: at + 2 });
}
function columnsOf(state, group, leases) {
	return aftermathColumns(group, (seat) => heroNameOf(state, seat)).map((column) => {
		const confirmed = column.status === "confirmed";
		const waiting = column.awaitingOffer && !confirmed ? column.waiting : null;
		const shownDecline = column.optional && !(column.nothingToPick && !confirmed);
		return {
			seat: column.seatNumber,
			name: column.heroName,
			heading: column.heading,
			waiting,
			options: column.rows.map((row) => {
				const cardId = row.option.cardId;
				const effect = column.showCost && row.option.cost !== void 0 ? t("aftermath.cost", {
					cost: row.option.cost,
					effect: row.option.effect
				}) : row.option.effect;
				return {
					seat: column.seatNumber,
					cardId,
					stop: `pick:${column.seatNumber}:${cardId}`,
					picture: cardPicture(leases, cardId, t("inspect.noScan")),
					name: row.option.name,
					effect,
					yours: row.selected ? t("aftermath.yours") : null,
					taken: row.takenByHeroName !== null ? t("aftermath.with", { hero: row.takenByHeroName }) : null,
					pickable: !confirmed && row.takenByHeroName === null
				};
			}),
			decline: shownDecline && !waiting ? {
				stop: `decline:${column.seatNumber}`,
				label: column.declineLabel,
				chosen: column.decision.kind === "declined",
				pressable: !confirmed
			} : null
		};
	});
}
function pickerOf(state, group, leases, phone) {
	const seat = group.currentSeatNumber;
	const rowsAll = collectionPickerRows(group.catalog.map((option) => option.cardId), campaignCardsById());
	const decision = group.decisions[seat];
	const confirmed = group.confirmedSeatNumbers.includes(seat);
	const filtered = filterCollectionPicker(rowsAll, {
		ranking: state.search.query.trim() === "" ? null : state.search.ranking,
		aspect: state.pickerAspect
	});
	return {
		label: t("aftermath.picker.label"),
		seats: group.seatOrder.map((number) => {
			const isConfirmed = group.confirmedSeatNumbers.includes(number);
			const current = !isConfirmed && number === group.currentSeatNumber;
			const hero = heroNameOf(state, number);
			const picked = group.decisions[number];
			const name = picked?.kind === "picked" ? campaignCardsById().get(picked.cardId)?.name ?? picked.cardId : "—";
			return {
				seat: number,
				tone: isConfirmed ? "confirmed" : current ? "current" : "waiting",
				text: isConfirmed ? t("aftermath.picker.confirmed", {
					hero,
					card: name
				}) : current ? t(phone ? "aftermath.picker.nowShort" : "aftermath.picker.now", { hero }) : t("aftermath.picker.waiting", { hero })
			};
		}),
		search: confirmed ? null : {
			value: state.search.query,
			placeholder: t("aftermath.picker.search"),
			clearLabel: t("deckPicker.searchClear")
		},
		chips: [{
			aspect: "all",
			label: t("aftermath.aspect.all"),
			stop: "picker-aspect:all",
			selected: state.pickerAspect === null
		}, ...collectionPickerAspects(rowsAll).map((aspect) => ({
			aspect,
			label: aspectLabel(aspect),
			stop: `picker-aspect:${aspect}`,
			selected: state.pickerAspect === aspect
		}))],
		none: filtered.length === 0 ? t("aftermath.picker.none") : null,
		cells: filtered.map((row) => ({
			cardId: row.cardId,
			stop: `picker-card:${row.cardId}`,
			picture: cardPicture(leases, row.cardId, t("inspect.noScan")),
			name: row.name,
			selected: decision?.kind === "picked" && decision.cardId === row.cardId
		}))
	};
}
function storyOf(state, leases, phone) {
	const record = state.record;
	const nodeId = state.nodeId;
	if (!record || !nodeId) return null;
	const story = issueStoryFor(record.campaignId, nodeId);
	if (!story) return null;
	const art = story.aftermathArt;
	let picture = null;
	let note = "";
	if (art?.kind === "note") note = art.text;
	else if (art?.kind === "artboard") {
		picture = sourcePicture(leases, artboardPicture(record.campaignId, art.name), {
			x: art.focusX ?? .5,
			y: art.focusY ?? .4,
			centered: true
		});
		note = art.text;
	} else {
		picture = sourcePicture(leases, villainPicture(nodeId), {
			x: .5,
			y: .25,
			centered: true
		});
		note = t("aftermath.panelArt", { villain: story.villain ?? "" });
	}
	if (phone && !art && !story.villain) return null;
	return {
		picture,
		note,
		bubble: story.aftermath ? {
			speaker: speakerNameOf(story.aftermath),
			text: story.aftermath.text
		} : null
	};
}
function barOf(state, phone, glyph) {
	const group = state.group;
	if (state.phase === "summary") return {
		note: null,
		label: nextLabelOf(state),
		stop: "next-issue",
		enabled: true,
		reason: null,
		glyph,
		action: "next"
	};
	if (!group) return null;
	if (group.dealtPerSeat || group.collectionPick) {
		const decision = group.decisions[group.currentSeatNumber];
		const decided = decision !== void 0 && decision.kind !== "undecided";
		return {
			note: phone ? null : group.copy?.note ?? (group.dealtAtRandom ? t("aftermath.note.dealt") : t("aftermath.note.oneAtATime")),
			label: t("aftermath.confirm"),
			stop: "commit",
			enabled: decided && !state.busy,
			reason: decided ? null : group.optional ? t("aftermath.reason.pickOrNone") : t("aftermath.reason.pick"),
			glyph,
			action: "commit"
		};
	}
	const ready = readyToCommit(group);
	return {
		note: phone ? null : t("aftermath.note.single"),
		label: ready ? t("aftermath.confirmPicks") : group.optional ? t("aftermath.eachDecides") : t("aftermath.eachTakes"),
		stop: "commit",
		enabled: ready && !state.busy,
		reason: ready ? null : t("aftermath.reason.everySeat"),
		glyph,
		action: "commit"
	};
}
function comicOf(state, leases, glyph) {
	const record = state.record;
	const nodeId = state.nodeId;
	if (!record || !nodeId || state.comicSteps.length === 0) return null;
	const definition = campaignService().definitionFor(record);
	const number = issueNumberOf(definition.graph.nodes.map((node) => node.id), nodeId);
	const view = comicReaderViewOf(state.comicSteps, state.comicCurrent, record.seats.map((seat) => seat.identityCardId));
	const step = view.step;
	const tags = aftermathLogTags(record, nodeId, definition.logFields, campaignCardsById(), removalStagingFieldIds(definition));
	return {
		kicker: t("aftermath.after", { number }),
		title: issueStoryFor(record.campaignId, nodeId)?.villain ?? "",
		counter: `${step.pageLabel} · ${step.beatLabel}`,
		credit: step.credit,
		hasCaption: step.caption !== null,
		stageLabel: step.caption ?? issueStoryFor(record.campaignId, nodeId)?.villain ?? "",
		tags: tags.map((tag) => ({
			text: tag.text,
			each: tag.kind === "each"
		})),
		won: t("aftermath.won", { number }),
		dots: {
			total: state.comicSteps.length,
			current: state.comicCurrent
		},
		back: view.isFirst ? null : { label: t("aftermath.back") },
		next: {
			label: view.isLast ? nextIssueRaisesMarket(definition, nodeId) ? t("aftermath.toMarket") : nextLabelOf(state) : t("aftermath.next"),
			glyph
		}
	};
}
function aftermathPageModelOf(input) {
	const { scene, state, leases, glyph } = input;
	const phone = campaignFrame(scene).phone;
	const record = state.record;
	const finale = record ? CAMPAIGN_RECORDS[record.campaignId]?.scenarioIds.at(-1) : void 0;
	const base = {
		phone,
		art: record && appSession().settings.fadedCampaignArt ? sourcePicture(leases, campaignCoverPicture(record.campaignId) ?? (finale ? villainPicture(finale) : null), {
			x: .5,
			y: .2
		}) : null,
		stamp: null,
		story: null,
		content: null,
		bar: null,
		comic: null
	};
	if (state.phase === "loading") return {
		...base,
		status: t("aftermath.logging"),
		retry: null
	};
	if (state.phase === "error" || !record || !state.nodeId) return {
		...base,
		status: t("aftermath.error"),
		retry: {
			label: t("aftermath.retry"),
			back: t("aftermath.backOut")
		}
	};
	const comic = state.phase === "summary" ? comicOf(state, leases, glyph) : null;
	if (comic) return {
		...base,
		status: null,
		retry: null,
		comic
	};
	const nodeIds = campaignService().definitionFor(record).graph.nodes.map((node) => node.id);
	const number = issueNumberOf(nodeIds, state.nodeId);
	const group = state.group;
	const stamp = {
		won: t("aftermath.won", { number }),
		logged: state.phase === "summary" ? aftermathStamp(record, state.nodeId, (id) => issueNumberOf(nodeIds, id)).loggedTag : null
	};
	return {
		...base,
		status: null,
		retry: null,
		stamp,
		story: storyOf(state, leases, phone),
		content: group ? group.collectionPick ? {
			kind: "picker",
			picker: pickerOf(state, group, leases, phone),
			seat: group.currentSeatNumber
		} : {
			kind: "columns",
			columns: columnsOf(state, group, leases)
		} : {
			kind: "nothing",
			text: t("aftermath.nothing")
		},
		bar: barOf(state, phone, glyph)
	};
}
// src/scenes/campaign/aftermath/state.ts
function newAftermathState(data, search) {
	return {
		data,
		record: null,
		nodeId: null,
		saved: null,
		gameId: null,
		answers: [],
		group: null,
		seats: [],
		phase: "loading",
		busy: false,
		error: null,
		comicSteps: [],
		comicCurrent: 0,
		search,
		pickerAspect: null,
		exit: null
	};
}
// src/scenes/campaign/aftermath.ts
/**
* C05/C06 — Aftermath: folding a finished campaign game back into the log (docs/campaign-mode-design.md §7).
*
* Entered straight from Game over ("Continue the campaign ▸"). The whole screen is one page element over the canvas
* (`views/aftermath/mc-aftermath-page`): it composes the Aftermath's elements (`components/aftermath/`), takes one typed model and
* raises one typed event, `mc-aftermath` (`components/aftermath/aftermath.types.ts`). This scene is the thin owner: the shared
* campaign host (`shared/campaign-host.ts`), the collection picker's search worker, Inspect, the model (`aftermath/page-model.ts`),
* the fold (`aftermath/flow.ts`, which also holds the rules this screen follows) and navigation.
*
* The guided comic read of a page-based box is a simplified stage here: the beat's region of the page fitted whole, its caption and
* lines, the fold's log tags and the step controls; the cinematic camera of the Phaser reader (tweens between panels, a slow pan
* within a beat) is not carried over.
*/
var CampaignAftermathScene = class extends __webpack_exports__default.Scene {
	/** Ranks the collection picker's cards for the query off the main thread; one per visit. */
	#worker = new DeckSearchClient();
	#state = newAftermathState({ runId: "" }, new PickerSearch(this.#worker, () => void 0));
	#flow;
	#hints = null;
	/** The caret is in the picker's field: the route stands aside while someone types. */
	#typing = false;
	/**
	* The comic summary's page and camera are the Phaser reader's (`ui/comic-reader.ts`), drawn into the canvas behind the host's
	* transparent stage: what it adds to the display list is replaced on every paint, and its tweens redraw only that.
	*/
	#comicObjects = [];
	#cinematic = new CinematicDriver(() => this.#paintComic());
	#spotPan = null;
	#comicSeen = null;
	#host = new CampaignHost(this, {
		tag: "mc-aftermath-page",
		ready: () => this.#hints !== null,
		paint: (page, leases) => {
			this.#syncSearchDocuments();
			page.model = aftermathPageModelOf({
				scene: this,
				state: this.#state,
				leases,
				glyph: this.#hints.glyph("open")
			});
			this.#host.after(() => this.#paintComic());
		},
		hoverBlocked: () => this.#typing,
		route: () => ({
			blocked: () => this.scene.isActive(SCENES.inspect) || this.#typing || this.#state.busy,
			onCancel: () => this.#comic() ? this.#leaveToNext() : this.#host.route.focusKey(null),
			onView: () => this.#comic() ? this.#leaveToNext() : void 0,
			onPause: () => this.#comic() ? this.#leaveToNext() : this.#press(this.#primaryKey()),
			primary: () => this.#primaryKey(),
			onTab: (direction) => this.#stepAspect(direction),
			onScroll: (_dx, dy) => this.#scrollBy(dy),
			onPage: (direction) => this.#scrollBy(direction * (this.#host.element.scroller?.clientHeight ?? 0) * .85),
			onHomeEnd: (edge) => {
				const scroller = this.#host.element.scroller;
				if (scroller) scroller.scrollTop = edge === "home" ? 0 : scroller.scrollHeight;
			}
		})
	});
	constructor() {
		super(SCENES.campaignAftermath);
	}
	init(data) {
		this.#worker = new DeckSearchClient();
		this.#state = newAftermathState(data, new PickerSearch(this.#worker, () => this.#host.draw()));
		this.#typing = false;
	}
	create() {
		this.cameras.main.setBackgroundColor(cssOf(surface.ink.hex));
		const host = this.#host;
		host.open();
		this.#hints = new BriefingHints(this, () => host.draw());
		this.#spotPan = new SpotlightAutoPan(this, () => this.#paintComic());
		host.own(() => {
			this.#clearComic();
			this.#cinematic.destroy();
			this.#spotPan?.destroy();
			this.#spotPan = null;
			this.#hints?.dispose();
			this.#hints = null;
			this.#state.search.close();
			this.#worker.destroy();
		});
		bindTextFieldEscape(this, () => {
			const field = host.alive ? host.element.picker?.field : null;
			return field ? {
				focused: field.focused ?? false,
				blur: () => field.blurInput?.()
			} : null;
		}, () => this.scene.isActive(SCENES.inspect));
		host.element.addEventListener(AFTERMATH_EVENT, (event) => this.#heard(event.detail));
		host.element.addEventListener("mc-search-focus", (event) => {
			this.#typing = event.detail.focused;
		});
		const scope = host.scope();
		this.#flow = new AftermathFlow(this.#state, () => scope.draw(), {
			load: (key, run) => scope.load(key, run),
			go: (key, data) => scope.navigate(() => requestScreenAsync(this, key, data))
		});
		this.#flow.load();
		fadeScreenIn(this);
	}
	/** What the page said (a tap, or the focus route's click on a stop). */
	#heard(detail) {
		const state = this.#state;
		if (state.busy && detail.type !== "inspect") return;
		switch (detail.type) {
			case "pick": return this.#flow.pick(detail.seat, detail.cardId);
			case "decline": return this.#flow.pick(detail.seat, null);
			case "commit":
				state.group?.dealtPerSeat || state.group?.collectionPick ? this.#flow.confirmSeat() : this.#flow.commit();
				return;
			case "next":
				if (this.#comic() && this.#cinematic.isSettling()) return this.#skipCamera();
				return this.#leaveToNext();
			case "comic":
				if (this.#cinematic.isSettling()) return this.#skipCamera();
				state.comicCurrent = detail.step === "next" ? nextComicBeat(state.comicCurrent, state.comicSteps.length) : prevComicBeat(state.comicCurrent);
				return this.#host.draw();
			case "aspect":
				state.pickerAspect = detail.aspect === "all" ? null : detail.aspect;
				return this.#host.draw();
			case "search":
				this.#state.search.setQuery(detail.value);
				return this.#host.draw();
			case "inspect": return this.#inspectCard(detail.cardId);
			case "retry":
				this.#flow.retry();
				return;
			case "back": return this.#leaveToRun();
		}
	}
	/** Hands the search worker the picker's cards when the offered list changes, and re-asks the open query of the new list. */
	#syncSearchDocuments() {
		const group = this.#state.group;
		if (!group?.collectionPick) return;
		const documents = collectionPickerSearchDocumentsOf(group.catalog.map((option) => option.cardId), campaignCardsById());
		this.#state.search.documents(documents, searchKeyOf(POOL_VERSION, documents));
	}
	#clearComic() {
		for (const object of this.#comicObjects.splice(0)) object.destroy();
	}
	#skipCamera() {
		this.#cinematic.skipAhead();
		this.#paintComic();
	}
	/** Draws the current beat with the Phaser reader into the page's transparent stage (nothing outside the comic summary). */
	#paintComic() {
		this.#clearComic();
		const state = this.#state;
		const record = state.record;
		if (!this.#host.alive || !record || !this.#comic()) return;
		const stage = this.#host.element.comicStage;
		if (!stage) return;
		const rect = this.#host.region.rectOf(stage);
		if (rect.width <= 0 || rect.height <= 0) return;
		if (this.#comicSeen !== state.comicSteps) {
			this.#cinematic.reset();
			this.#comicSeen = state.comicSteps;
		}
		const view = comicReaderViewOf(state.comicSteps, state.comicCurrent, record.seats.map((seat) => seat.identityCardId));
		const reducedMotion = appSession().settings.reducedMotion;
		const spotPan = this.#spotPan?.progressFor(view.step, {
			width: rect.width,
			height: rect.height
		}, reducedMotion);
		const before = this.children.list.length;
		drawComicReaderStep(this, rect, record.campaignId, view.step, () => this.#paintComic(), void 0, spotPan, {
			driver: this.#cinematic,
			reducedMotion
		});
		this.#comicObjects = this.children.list.slice(before);
	}
	#comic() {
		return this.#state.phase === "summary" && this.#state.comicSteps.length > 0;
	}
	/** The one forward button of what is on screen right now: Next, Next issue, or Confirm. */
	#primaryKey() {
		const { phase } = this.#state;
		if (phase === "error" || phase === "loading") return null;
		if (this.#comic()) return "next";
		if (phase === "summary") return "next-issue";
		return "commit";
	}
	#press(key) {
		if (key !== null) this.#host.stops.get(key)?.activate();
	}
	/** LB / RB on the collection picker: the previous or next aspect chip. */
	#stepAspect(direction) {
		const group = this.#state.group;
		if (!group?.collectionPick) return;
		const keys = ["picker-aspect:all", ...collectionPickerAspects(collectionPickerRows(group.catalog.map((option) => option.cardId), campaignCardsById())).map((aspect) => `picker-aspect:${aspect}`)];
		const current = `picker-aspect:${this.#state.pickerAspect ?? "all"}`;
		const at = Math.max(0, keys.indexOf(current));
		this.#press(keys[Math.min(keys.length - 1, Math.max(0, at + direction))] ?? null);
	}
	/** "On to issue #N ▸" (or the finale, past the last issue). */
	#leaveToNext() {
		const record = this.#state.record;
		if (!record || this.#state.busy) return;
		const finale = leaveSummaryDestination(record.status) === "finale";
		this.#host.navigate(() => requestScreenAsync(this, finale ? SCENES.campaignFinale : SCENES.campaignOpener, { runId: record.id }));
	}
	#leaveToRun() {
		const runId = this.#state.data.runId;
		this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignRun, { runId }));
	}
	/** Y: the card in full. */
	#inspectCard(cardId) {
		this.scene.launch(SCENES.inspect, { card: {
			cardId,
			face: { kind: "front" }
		} });
		this.scene.bringToTop(SCENES.inspect);
	}
	#scrollBy(top) {
		this.#host.element.scroller?.scrollBy({ top });
	}
};
export { CampaignAftermathScene };
