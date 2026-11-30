import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i, Y as w, _ as McPress, a as focusStopsOf, f as mountElement, r as bindStopFocus, t as domFocusRing } from "./dom-ring-DIjOu6gq.js";
import { t as hintGlyphOf } from "./hint-glyph-H7a-DDLG.js";
import { t as FeatureElement } from "./feature-element-Cv7aVlLH.js";
import { i as oneOfAt, n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import { t as ownedTabId } from "./tab-activation-DMe6IaD7.js";
import { a as isPastGame, c as pastGameRowsOf, d as seatFatesOf, i as aspectsNotInName, l as pastGamesSidePanel, n as PAST_GAME_FILTERS, o as partialLogStop, r as aspectBadgesOf, s as pastGameCounts, t as PAST_GAME_ACTIONS, u as playedMinutesOf } from "./past-games-model-CbjeXuze.js";
import { t as bindRegionCards } from "./region-card-interaction-BaZgYlRV.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { t as PictureLeases } from "./picture-leases-DYgvZ6sq.js";
import { i as onLanguageChange, r as onArtChange } from "./language-change-FOdj55m0.js";
import { d as defaultFaceFor, s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { t as inputDevice } from "./input-device-Dd1CTaHi.js";
import { r as deckStorage, t as appSession } from "./session-DZB5jeGQ.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { l as resetHoverCards } from "./card-hover-preview-CFsrLbyE.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { i as cardInPacks, n as PAST_GAME_NAMES, r as TRACKER_EXPORT_NAMES } from "./game-label-names-Q7auDcyv.js";
import { a as pastGamesFocusOrder } from "./screen-focus-Bmm8sjJZ.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { n as detectPlatform } from "./platform-gHsC5gzk.js";
import { a as pickReplayFile, i as openReplay, n as deliverReplayFile, o as replayErrorKey, r as deliverTrackerCsv, t as deliverGameLog } from "./replay-files-DVXnqWkd.js";
import { a as ReplayOpenError } from "./replay-host-Blb0ZhWZ.js";
import { i as shareLinkOf, n as isAbort, r as shareFailureKey, t as deliverReplayLink } from "./replay-share-BmUt27Ua.js";
import { a as isCompetitiveSave, i as isAdjustedSave } from "./game-storage-DtGzLCd2.js";
import "./version-CV8y2rRT.js";
import { n as introReplay } from "./replay-entry-yGhpnQCE.js";
import { a as campaignFrame } from "./campaign-chrome-CWcGWpa0.js";
import { a as villainSourceOf, r as heroSourceOf } from "./matchup-pictures-DrmV4fB5.js";
import { n as bindTextFieldEscape } from "./text-field-escape-DFcB3uix.js";
// src/components/past-games/shared/past-games-events.types.ts
/**
* Everything Past games' elements say to the scene: one `mc-past-games` event (bubbles and composed) whose `detail` is
* one of these, so the region guard (`GUARDED_EVENTS`) holds the lot back while the scene is not taking input. (The
* search field's own `mc-search` and `mc-search-focus` pass through as they are: they are guarded already.)
*/
var PAST_GAMES_EVENT = "mc-past-games";
function pastGamesEvent(detail) {
	return new CustomEvent(PAST_GAMES_EVENT, {
		detail,
		bubbles: true,
		composed: true
	});
}
// src/components/past-games/shared/past-games-events.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against PastGamesEventDetail). */
var PAST_GAMES_FEATURE = defineFeature(PAST_GAMES_EVENT, {
	back: {},
	"open-file": {},
	"export-tracker": {},
	filter: { filter: oneOfAt()([
		"all",
		"won",
		"lost"
	]) },
	select: { id: ["string"] },
	close: {},
	action: {
		id: ["string"],
		action: oneOfAt()([
			"share",
			"watch",
			"export",
			"log"
		])
	}
});
// src/components/past-games/shared/PastGamesElement.ts
/** The base of Past games' elements: one typed way to speak to the scene (`mc-past-games`). */
var PastGamesElement = class extends FeatureElement {
	feature = PAST_GAMES_FEATURE;
};
// src/components/past-games/mc-past-game-details/mc-past-game-details.styles.ts
var McPastGameDetailsStyles = i`
  :host {
    display: block;
    min-width: 0;
    min-height: 0;
  }
  .panel {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 12px;
    height: 100%;
    min-height: 0;
    padding: 14px;
    background: var(--mc-fill-card);
    border: 3px solid var(--mc-line-ink);
    color: var(--mc-text-ink);
  }
  /* The words run in a region of their own above the actions: four heroes, a long title and a campaign line can outgrow
     the panel on a small screen, and the region scrolls (wheel, drag, the right stick) rather than cut any. */
  .words {
    flex: 1 1 0;
    min-height: 0;
    padding-right: 10px;
  }
  mc-past-game-actions {
    flex: none;
  }
  .close {
    position: absolute;
    top: 14px;
    right: 14px;
    width: 44px;
    height: 44px;
    z-index: 1;
    --mc-button-size: 16px;
  }
  /* A phone's popup: a scrim over the whole screen that takes every press and does nothing, the panel centred on it. */
  :host([popup]) {
    position: absolute;
    inset: 0;
    z-index: 20;
    display: flex;
    align-items: center;
    justify-content: center;
    background: color-mix(in srgb, var(--mc-fill-ink) 72%, transparent);
  }
  :host([popup]) .panel {
    width: min(460px, calc(100% - 24px));
    height: min(640px, calc(100% - 24px));
  }
  :host([popup]) mc-past-game-pictures {
    margin-top: 50px;
  }
`;
// src/components/past-games/mc-past-game-actions/mc-past-game-actions.styles.ts
var McPastGameActionsStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .watch {
    height: 52px;
    --mc-button-size: 16px;
  }
  .rest {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .rest mc-button {
    height: 44px;
    --mc-button-size: 13px;
  }
`;
// src/components/past-games/mc-past-game-actions/McPastGameActions.ts
/**
* # Past game actions
* A game's four actions: Watch (the primary one, full width) over Share link, Export and Log. Each is a stop,
* `action:<watch|share|export|log>`; while one runs they are all dimmed and press nothing.
*
* Needs `@mc/ui` defined (`mc-button`).
*
* @element mc-past-game-actions
* @prop actions - The buttons, Watch first (`PastGameActionButton`).
* @attr game-id - The game they act on.
* @attr busy - Something is running.
* @fires mc-past-games - `{ type: "action", id, action }`.
*/
var McPastGameActions = class extends PastGamesElement {
	static styles = [ThemeStyles, McPastGameActionsStyles];
	static properties = {
		gameId: {
			type: String,
			attribute: "game-id"
		},
		actions: { attribute: false },
		busy: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.gameId = "";
		this.actions = [];
		this.busy = false;
	}
	#button(button, primary) {
		return b`<mc-button
      class=${primary ? "watch" : ""}
      kind=${primary ? "primary" : "secondary"}
      data-stop=${`action:${button.action}`}
      data-key=${`action:${button.action}`}
      ?plain=${!primary}
      ?disabled=${this.busy}
      .label=${button.label}
      @mc-press=${(event) => {
			event.stopPropagation();
			this.emit({
				type: "action",
				id: this.gameId,
				action: button.action
			});
		}}
    ></mc-button>`;
	}
	render() {
		const [first, ...rest] = this.actions;
		if (!first) return A;
		return b`${this.#button(first, true)}
      <div class="rest">
        ${c(rest, (button) => button.action, (button) => this.#button(button, false))}
      </div>`;
	}
};
// src/components/past-games/mc-past-game-actions/mc-past-game-actions.ts
if (!customElements.get("mc-past-game-actions")) customElements.define("mc-past-game-actions", McPastGameActions);
// src/components/past-games/mc-past-game-pictures/mc-past-game-pictures.styles.ts
var McPastGamePicturesStyles = i`
  :host {
    display: flex;
    align-items: flex-end;
    gap: 6px;
    min-width: 0;
    flex: none;
  }
  .pic {
    position: relative;
    flex: 0 1 auto;
    min-width: 0;
    aspect-ratio: 63 / 88;
    height: var(--pic-h, 84px);
    outline: 1.5px solid color-mix(in srgb, var(--mc-line-ink) 85%, transparent);
    outline-offset: -0.75px;
    overflow: hidden;
  }
  /* A wider gap sets the villain apart from the heroes. */
  .pic[data-role="villain"] {
    margin-right: 12px;
  }
  .pic mc-picture-tile {
    width: 100%;
    height: 100%;
  }
  .pic mc-aspect-stamps {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
  }
  /* The details: the villain large, the heroes beside it, all shrinking to the panel's width. */
  :host([size="detail"]) {
    width: 100%;
    gap: 6px;
  }
  :host([size="detail"]) .pic {
    height: auto;
    flex: 1 1 0;
    max-width: 67px;
  }
  :host([size="detail"]) .pic[data-role="villain"] {
    flex: 1.6 1 0;
    max-width: 107px;
    margin-right: 2px;
  }
`;
// src/components/past-games/mc-past-game-pictures/McPastGamePictures.ts
/** An aspect chip as an `mc-aspect-stamps` stamp: the aspect's own colours from the panel layer, the name and its short forms. */
var stampsOf = (badges) => badges.map((badge) => ({
	label: badge.full,
	code: badge.code,
	letter: badge.letter,
	fill: `var(--mc-fill-${badge.id})`,
	ink: `var(--mc-text-on-${badge.id})`
}));
/**
* # Past game pictures
* A game's villain and heroes as card pictures: the villain first, a thin frame, the name printed on a stand-in when a
* picture has no art (a custom hero or villain whose pack is gone), a hero's aspect chips along its foot (`mc-aspect-stamps`). Every picture
* with a card is a card picture (the tile's `card-id`): a mouse over it opens the card hover popover, a hold opens Inspect.
* The pictures take no press of their own; the row or panel that holds them does.
*
* Needs `@mc/ui` defined (`mc-picture-tile`).
*
* @element mc-past-game-pictures
* @prop pictures - The pictures, villain first (`PastGamePicture`).
* @attr size - row (default) | detail.
* @cssprop --pic-h - A row picture's height (84px).
*/
var McPastGamePictures = class extends i$1 {
	static styles = [McPastGamePicturesStyles];
	static properties = {
		pictures: { attribute: false },
		size: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.pictures = [];
		this.size = "row";
	}
	render() {
		return b`${this.pictures.map((pic, index) => b`<div class="pic" data-role=${index === 0 ? "villain" : "hero"}>
          <mc-picture-tile .picture=${pic.picture} .frame=${0} .cardId=${pic.cardId ?? ""}></mc-picture-tile>
          ${pic.badges.length > 0 ? b`<mc-aspect-stamps look="fit" .stamps=${stampsOf(pic.badges)}></mc-aspect-stamps>` : A}
        </div>`)}`;
	}
};
// src/components/past-games/mc-past-game-pictures/mc-past-game-pictures.ts
if (!customElements.get("mc-past-game-pictures")) customElements.define("mc-past-game-pictures", McPastGamePictures);
// src/components/past-games/mc-past-game-seat/mc-past-game-seat.styles.ts
var McPastGameSeatStyles = i`
  :host {
    display: block;
    margin-bottom: 8px;
    font-family: var(--mc-font-body);
    color: var(--mc-text-ink);
  }
  .heading {
    font-size: 14px;
    font-weight: 800;
    line-height: 1.25;
  }
  .line {
    margin-top: 1px;
    font-size: 13px;
    line-height: 1.3;
    opacity: 0.75;
  }
`;
// src/components/past-games/mc-past-game-seat/McPastGameSeat.ts
/**
* # Past game seat
* One seat in a game's details: the hero (and whether it fell), its damage and thwart, the deck it played and the cards
* it played most (#756). Every seat at the table gets one, not only the first.
*
* @element mc-past-game-seat
* @prop model - The seat (`PastGameSeatModel`).
*/
var McPastGameSeat = class extends i$1 {
	static styles = [McPastGameSeatStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="heading">${m.heading}</div>
      ${m.lines.map((line) => b`<div class="line">${line}</div>`)}`;
	}
};
// src/components/past-games/mc-past-game-seat/mc-past-game-seat.ts
if (!customElements.get("mc-past-game-seat")) customElements.define("mc-past-game-seat", McPastGameSeat);
// src/components/past-games/mc-past-game-summary/mc-past-game-summary.styles.ts
var McPastGameSummaryStyles = i`
  :host {
    display: block;
    min-width: 0;
    font-family: var(--mc-font-body);
    color: var(--mc-text-ink);
  }
  .head {
    display: flex;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
  }
  .result {
    flex: none;
    font-family: var(--mc-font-display);
    font-size: 18px;
    line-height: 1.1;
    letter-spacing: 1px;
  }
  .result[data-tone="won"] {
    color: var(--mc-text-heal);
  }
  .result[data-tone="lost"] {
    color: var(--mc-text-red);
  }
  .reason {
    min-width: 0;
    font-size: 13px;
    opacity: 0.85;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* The title steps down to two lines at most. */
  .title {
    margin-top: 2px;
    font-size: 14px;
    font-weight: 800;
    line-height: 1.25;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    overflow-wrap: anywhere;
  }
  .when,
  .fates {
    margin-top: 3px;
    font-size: 13px;
    line-height: 1.3;
    opacity: 0.75;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .when {
    white-space: nowrap;
  }
  .fates {
    margin-top: 2px;
    opacity: 0.9;
    white-space: nowrap;
  }
  .campaign {
    margin: 0 0 10px;
    font-size: 12px;
    font-weight: 800;
    opacity: 0.75;
  }
  /* The details: the result large over its reason, the title and the facts under it. */
  :host([size="detail"]) .head {
    flex-direction: column;
    align-items: flex-start;
    gap: 0;
  }
  :host([size="detail"]) .result {
    font-size: 28px;
  }
  :host([size="detail"]) .reason {
    margin: 2px 0 4px;
    font-size: 15px;
    opacity: 1;
    white-space: normal;
  }
  :host([size="detail"]) .title {
    font-size: 16px;
    -webkit-line-clamp: unset;
    line-clamp: unset;
    display: block;
    margin-top: 0;
  }
  :host([size="detail"]) .when {
    margin: 4px 0 10px;
    font-size: 14px;
    opacity: 0.8;
    white-space: normal;
  }
  :host([size="detail"]) .when:has(+ .campaign) {
    margin-bottom: 2px;
  }
`;
// src/components/past-games/mc-past-game-summary/McPastGameSummary.ts
/**
* # Past game summary
* How a game went, in words: the result (WON, LOST, CONCEDED) with its reason beside it, the title, when and how long it
* was played, which heroes fell and which stood. On a row it is compact; in the details (`size="detail"`) the result is
* large over its reason and the campaign line is added. The result is a word first: the colour only agrees with it.
*
* @element mc-past-game-summary
* @prop model - The words (`PastGameSummaryModel`).
* @attr size - row (default) | detail.
*/
var McPastGameSummary = class extends i$1 {
	static styles = [McPastGameSummaryStyles];
	static properties = {
		model: { attribute: false },
		size: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.size = "row";
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="head">
        <span class="result" data-tone=${m.tone}>${m.result}</span>
        <span class="reason">${m.reason}</span>
      </div>
      <div class="title">${m.title}</div>
      <div class="when">${m.when}</div>
      ${m.campaign ? b`<div class="campaign">${m.campaign}</div>` : A}
      ${m.fates ? b`<div class="fates">${m.fates}</div>` : A}`;
	}
};
// src/components/past-games/mc-past-game-summary/mc-past-game-summary.ts
if (!customElements.get("mc-past-game-summary")) customElements.define("mc-past-game-summary", McPastGameSummary);
// src/components/past-games/mc-past-game-details/McPastGameDetails.ts
/**
* # Past game details
* A game's details: larger pictures, the words (result, why, title, when, the campaign, then every seat's hero, stats,
* deck and most played cards) in a region of their own that scrolls, and the four actions. Beside the list (desktop and
* tablet) it is a panel; as a phone's popup (`popup`) it stands over the screen on a scrim that takes every press, with a
* close button (stop `close`). The words' scroll is kept while the same game shows and starts over for another.
*
* Needs `@mc/ui` defined (`mc-button`, `mc-picture-tile`).
*
* @element mc-past-game-details
* @prop model - The game (`PastGameDetailsModel`); null draws nothing.
* @attr popup - A phone's popup.
* @fires mc-past-games - `{ type: "close" }` from the close button; the actions' `{ type: "action" }` pass through.
*/
var McPastGameDetails = class extends PastGamesElement {
	static styles = [ThemeStyles, McPastGameDetailsStyles];
	static properties = {
		model: { attribute: false },
		popup: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.popup = false;
	}
	/** The words' own scroller: the stick and the Page keys move it while the details have the ring. */
	get scroller() {
		return this.renderRoot.querySelector(".words");
	}
	willUpdate(changed) {
		const was = changed.get("model");
		if (changed.has("model") && was && this.model && was.id !== this.model.id) {
			const scroller = this.scroller;
			if (scroller) scroller.scrollTop = 0;
		}
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<section
      class="panel"
      role=${this.popup ? "dialog" : "region"}
      aria-modal=${this.popup ? "true" : "false"}
    >
      ${this.popup ? b`<mc-button
              class="close"
              kind="secondary"
              data-stop="close"
              data-key="close"
              label="✕"
              aria-label=${m.closeLabel}
              @mc-press=${(event) => {
			event.stopPropagation();
			this.emit({ type: "close" });
		}}
            ></mc-button>` : A}
      <mc-past-game-pictures size="detail" .pictures=${m.pictures}></mc-past-game-pictures>
      <div class="words scroller" tabindex="-1" data-key="details">
        <mc-past-game-summary size="detail" .model=${m.summary}></mc-past-game-summary>
        ${m.seats.map((seat) => b`<mc-past-game-seat .model=${seat}></mc-past-game-seat>`)}
      </div>
      <mc-past-game-actions .gameId=${m.id} .actions=${m.actions} ?busy=${m.busy}></mc-past-game-actions>
    </section>`;
	}
};
// src/components/past-games/mc-past-game-details/mc-past-game-details.ts
if (!customElements.get("mc-past-game-details")) customElements.define("mc-past-game-details", McPastGameDetails);
// src/components/past-games/mc-past-games-file-button/mc-past-games-file-button.styles.ts
var McPastGamesFileButtonStyles = i`
  :host {
    position: relative;
    display: block;
    width: 220px;
    height: 44px;
  }
  :host([phone]) {
    width: 128px;
  }
  mc-button {
    width: 100%;
    height: 100%;
    --mc-label-inset: 32px;
    --mc-button-size: 12px;
  }
  /* An open folder at the left, so the button reads as "open a file" at a glance (#858). */
  .icon {
    position: absolute;
    left: 12px;
    top: 50%;
    width: 18px;
    height: 13px;
    margin-top: -6.5px;
    color: var(--mc-text-paper);
    pointer-events: none;
  }
  :host([disabled]) .icon {
    opacity: var(--mc-disabled-alpha, 0.5);
  }
`;
// src/components/past-games/mc-past-games-file-button/McPastGamesFileButton.ts
/** An open folder: its back with the tab drawn as a line, its front swung open and filled (#858). */
var FOLDER = w`<svg class="icon" viewBox="0 0 20 14" aria-hidden="true">
  <polyline points="0,14 0,0 7,0 9,2.5 18,2.5 18,5" fill="none" stroke="currentColor" stroke-width="2" />
  <polygon points="0,14 4,5 20,5 16,14" fill="currentColor" />
</svg>`;
/**
* # Past games file button
* "Open a replay file" in the top bar's right end: an `onInk` button with an open-folder mark at its left. It watches a
* replay someone else made; dimmed while something is running. Stop: `open-file`.
*
* Needs `@mc/ui` defined (`mc-button`).
*
* @element mc-past-games-file-button
* @prop model - The label and whether it is dimmed (`PastGamesFileModel`).
* @attr phone - The narrower phone button.
* @fires mc-past-games - `{ type: "open-file" }`.
*/
var McPastGamesFileButton = class extends PastGamesElement {
	static styles = [McPastGamesFileButtonStyles];
	static properties = {
		model: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		},
		disabled: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = {
			label: "",
			disabled: false
		};
		this.phone = false;
		this.disabled = false;
	}
	willUpdate() {
		this.disabled = this.model.disabled;
	}
	render() {
		return b`<mc-button
        kind="onInk"
        data-stop="open-file"
        data-key="open-file"
        ?disabled=${this.model.disabled}
        .label=${this.model.label}
        @mc-press=${(event) => {
			event.stopPropagation();
			this.emit({ type: "open-file" });
		}}
      ></mc-button>
      ${FOLDER}`;
	}
};
// src/components/past-games/mc-past-games-file-button/mc-past-games-file-button.ts
if (!customElements.get("mc-past-games-file-button")) customElements.define("mc-past-games-file-button", McPastGamesFileButton);
// src/components/past-games/mc-past-games-filters/mc-past-games-filters.styles.ts
var McPastGamesFiltersStyles = i`
  :host {
    display: block;
  }
  mc-tab-rail {
    height: 44px;
  }
  /* LB / RB, pad only, under the strip's right end. */
  .hint {
    display: flex;
    justify-content: flex-end;
    height: 16px;
    margin-top: 4px;
  }
  .hint mc-glyph-hint {
    position: relative;
  }
`;
// src/components/past-games/mc-past-games-filters/McPastGamesFilters.ts
/**
* # Past games filters
* The tabs along the top: every game, only the wins or only the losses, each with its count. A tab is a stop,
* `filter:<all|won|lost>`. On a pad, LB / RB step them: the glyph hangs under the strip's right end.
*
* Needs `@mc/ui` defined (`mc-tab-rail`, `mc-glyph-hint`).
*
* @element mc-past-games-filters
* @prop tabs - The tabs (`TabRailTab`).
* @attr selected - The chosen filter.
* @prop glyph - The LB / RB hint (`ControlGlyph`), or none.
* @fires mc-past-games - `{ type: "filter", filter }`.
*/
var McPastGamesFilters = class extends PastGamesElement {
	static styles = [ThemeStyles, McPastGamesFiltersStyles];
	static properties = {
		tabs: { attribute: false },
		selected: { type: String },
		glyph: { attribute: false }
	};
	constructor() {
		super();
		this.tabs = [];
		this.selected = "all";
		this.glyph = void 0;
	}
	#pick = (event) => {
		const id = ownedTabId(event, {
			tabs: this.tabs,
			prefix: "filter:"
		});
		const filter = PAST_GAME_FILTERS.find((candidate) => candidate === id);
		if (filter) this.emit({
			type: "filter",
			filter
		});
	};
	render() {
		return b`<mc-tab-rail
        .tabs=${this.tabs}
        .selected=${this.selected}
        prefix="filter:"
        @mc-activate=${this.#pick}
      ></mc-tab-rail>
      ${this.glyph ? b`<div class="hint"><mc-glyph-hint .glyph=${this.glyph}></mc-glyph-hint></div>` : A}`;
	}
};
// src/components/past-games/mc-past-games-filters/mc-past-games-filters.ts
if (!customElements.get("mc-past-games-filters")) customElements.define("mc-past-games-filters", McPastGamesFilters);
// src/components/past-games/mc-past-games-list/mc-past-games-list.styles.ts
var McPastGamesListStyles = i`
  :host {
    display: block;
    min-width: 0;
    min-height: 0;
  }
  .scroller {
    display: flex;
    flex-direction: column;
    gap: 8px;
    height: 100%;
    padding: 4px 10px 4px 4px;
  }
  .scroller > mc-past-game-row {
    flex: none;
  }
  mc-empty-state {
    display: block;
    width: min(560px, 100%);
    margin: 24px auto 0;
  }
`;
// src/components/past-games/mc-past-game-row/mc-past-game-row.styles.ts
var McPastGameRowStyles = i`
  :host {
    display: block;
    box-sizing: border-box;
    min-width: 0;
    container-type: inline-size;
    /* A long history only draws the rows near the view. */
    content-visibility: auto;
    contain-intrinsic-size: auto 124px;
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
  .frame {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 10px;
    background: var(--mc-fill-card);
    border: 3px solid var(--mc-line-ink);
    color: var(--mc-text-ink);
    --pic-h: 84px;
  }
  :host([selected]) .frame {
    border-color: var(--mc-line-red);
    box-shadow: inset 0 0 0 2px var(--mc-line-red);
  }
  mc-past-game-summary {
    flex: 1 1 0;
    min-width: 0;
  }
  /* A phone's row: the pictures make a strip above the words. */
  @container (max-width: 519px) {
    .frame {
      flex-direction: column;
      gap: 8px;
      --pic-h: 64px;
    }
    mc-past-game-summary {
      flex: none;
      width: 100%;
    }
  }
`;
// src/components/past-games/mc-past-game-row/McPastGameRow.ts
/**
* # Past game row
* One finished game in the list: the villain's and the heroes' pictures and how it went, in a framed card that is itself
* the control (`McPress`: a tap, never the lift that ends a swipe, or the route's Enter, raises `mc-pressed` with the
* `action` its list gave it). The game whose details show wears the heavy red frame. The pictures are card pictures for
* the hover popover; they take no press of their own.
*
* Needs `@mc/ui` defined. Focus stop: `game:<id>` (set by the list through `data-stop`).
*
* @element mc-past-game-row
* @prop model - The row (`PastGameRowModel`).
* @attr selected - The details show this game.
* @fires mc-pressed - `PressDetail`, with the list's `action`.
*/
var McPastGameRow = class extends McPress {
	static styles = [McPastGameRowStyles];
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
	/** The chosen game is a pressed toggle: the one accessible state comes from here. */
	semantics() {
		return {
			role: "button",
			pressed: this.selected
		};
	}
	updated(changed) {
		super.updated(changed);
		if (this.model) this.setAttribute("aria-label", this.model.label);
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="frame">
      <mc-past-game-pictures .pictures=${m.pictures}></mc-past-game-pictures>
      <mc-past-game-summary .model=${m.summary}></mc-past-game-summary>
    </div>`;
	}
};
// src/components/past-games/mc-past-game-row/mc-past-game-row.ts
if (!customElements.get("mc-past-game-row")) customElements.define("mc-past-game-row", McPastGameRow);
// src/components/past-games/mc-past-games-list/McPastGamesList.ts
/**
* # Past games list
* The finished games, newest first, in a natively scrolling column: one `mc-past-game-row` per game (a long history only
* draws the rows near the view), or one sentence when there are none to show. A tap on a row says
* `{ type: "select", id }`. Rows are focus stops (`game:<id>`); the focus route scrolls the one it lands on into view.
*
* Needs `@mc/ui` defined (`mc-empty-state`, `mc-picture-tile`).
*
* @element mc-past-games-list
* @prop model - The rows or the empty sentence (`PastGamesListModel`).
* @fires mc-past-games - `{ type: "select", id }`.
*/
var McPastGamesList = class extends PastGamesElement {
	static styles = [ThemeStyles, McPastGamesListStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = {
			rows: [],
			empty: null
		};
		new FeatureRelay(this, PAST_GAMES_FEATURE);
	}
	/** The list's own scrolling box (the stick and the Page keys move it; the scene keeps and puts back its place). */
	get scroller() {
		return this.renderRoot.querySelector(".scroller");
	}
	/** Scrolls a game's row to the middle of the list (a linked game, once its row exists). */
	centerRow(id) {
		[...this.renderRoot.querySelectorAll("mc-past-game-row")].find((el) => el.dataset.stop === `game:${id}`)?.scrollIntoView({ block: "center" });
	}
	render() {
		const { rows, empty } = this.model;
		if (empty !== null) return b`<mc-empty-state align="center" size="11" .message=${empty}></mc-empty-state>`;
		return b`<div class="scroller" tabindex="-1" data-key="list">
      ${rows.length === 0 ? A : c(rows, (row) => row.id, (row) => b`<mc-past-game-row
                  .stop=${`game:${row.id}`}
                  .action=${{
			type: "select",
			id: row.id
		}}
                  .model=${row}
                  ?selected=${row.selected}
                ></mc-past-game-row>`)}
    </div>`;
	}
};
// src/components/past-games/mc-past-games-list/mc-past-games-list.ts
if (!customElements.get("mc-past-games-list")) customElements.define("mc-past-games-list", McPastGamesList);
// src/components/past-games/mc-past-games-search/mc-past-games-search.styles.ts
/**
* The row is the shared `mc-search-bar` (the export button in its `start` slot, then the field). Narrow, the field takes a
* whole line (its flex basis is 100% and the bar wraps), so the button sits over it; with room for both (the element's own
* width, a container query) the basis is 0% again and they share one line.
*/
var McPastGamesSearchStyles = i`
  :host {
    display: block;
    container-type: inline-size;
  }
  mc-search-bar {
    --search-bar-height: 44px;
    --search-bar-gap: 6px;
    --search-bar-field-basis: 100%;
  }
  mc-button {
    display: block;
    height: 44px;
    width: min(100%, 340px);
    --mc-button-size: 13px;
  }
  @container (min-width: 720px) {
    mc-search-bar {
      --search-bar-gap: 10px;
      --search-bar-field-basis: 0%;
    }
    mc-button {
      flex: none;
    }
  }
`;
// src/components/past-games/mc-past-games-search/McPastGamesSearch.ts
var EMPTY = {
	value: "",
	placeholder: "",
	clearLabel: "",
	exportLabel: "",
	exportDisabled: true
};
/**
* # Past games search
* The export button and the search box under the tabs: "Export for MC Tracker (CSV)" (the games the list shows now) and a
* real field that finds a game by hero, villain, deck, a card played or the year (fuzzy and accent-free: the matching is
* the client's, `view/deck-search.ts`). Side by side where there is room (the element's own width, a container query),
* else one under the other. Stops: `export-tracker` and `search`.
*
* The field's own `mc-search` and `mc-search-focus` events pass through: they are guarded already, and the scene hands it
* back the text it accepted as `value`, never the field's draft.
*
* Needs `@mc/ui` defined (`mc-button`, `mc-search-field`).
*
* @element mc-past-games-search
* @prop model - The words and state (`PastGamesSearchModel`).
* @fires mc-past-games - `{ type: "export-tracker" }`.
* @fires mc-search - The field's, with the text.
* @fires mc-search-focus - The caret went into or left the field.
*/
var McPastGamesSearch = class extends PastGamesElement {
	static styles = [ThemeStyles, McPastGamesSearchStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = EMPTY;
	}
	/** The search field (the shared bar's), for the scene's caret rules (Escape, a pad's B). */
	get field() {
		return this.renderRoot.querySelector("mc-search-bar")?.field ?? null;
	}
	render() {
		const m = this.model;
		return b`<mc-search-bar
      wrap
      escape-clears
      search-stop="search"
      .value=${m.value}
      .placeholder=${m.placeholder}
      .focusPlaceholder=${m.focusPlaceholder ?? ""}
      .clearLabel=${m.clearLabel}
    >
      <mc-button
        slot="start"
        kind="secondary"
        plain
        data-stop="export-tracker"
        data-key="export-tracker"
        ?disabled=${m.exportDisabled}
        .label=${m.exportLabel}
        @mc-press=${(event) => {
			event.stopPropagation();
			this.emit({ type: "export-tracker" });
		}}
      ></mc-button>
    </mc-search-bar>`;
	}
};
// src/components/past-games/mc-past-games-search/mc-past-games-search.ts
if (!customElements.get("mc-past-games-search")) customElements.define("mc-past-games-search", McPastGamesSearch);
// src/views/past-games/mc-past-games-page/mc-past-games-page.styles.ts
/**
* The ink bar across the top over a paper body with a faint halftone. The body holds one column at most 1220px wide: the
* tabs, the export and search row, then the list (and, wide, the details panel beside it). A phone's details are a popup
* the page stands over everything.
*/
var McPastGamesPageStyles = [i`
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
    .body {
      flex: 1 1 0;
      min-height: 0;
      padding: 12px var(--gutter) var(--gutter);
    }
    .content {
      display: flex;
      flex-direction: column;
      gap: 6px;
      width: 100%;
      max-width: 1220px;
      height: 100%;
      margin: 0 auto;
    }
    .content > * {
      flex: none;
    }
    .main {
      display: flex;
      justify-content: center;
      gap: 16px;
      flex: 1 1 0;
      min-height: 0;
      margin-top: 4px;
    }
    .list {
      flex: 1 1 0;
      min-width: 0;
    }
    :host([side]) .list {
      flex: 0 1 760px;
    }
    .details {
      flex: 0 0 clamp(320px, 42%, 440px);
      min-width: 0;
    }
  `];
// src/views/past-games/mc-past-games-page/McPastGamesPage.ts
/**
* # Past games (page)
* The whole screen as one element that only composes sections and holds no state: the ink top bar (Back, the title and
* "Open a replay file" in its end slot), the filter tabs, the export button and search box, then the finished games and,
* wide, the details panel beside them. A phone's details are a popup the page stands over everything. The scene mounts
* it in a `DomRegion`, sets `model` and listens for `mc-past-games` (and the search field's own `mc-search` and
* `mc-search-focus`, which pass through), `mc-image-error` and the card events its pictures raise.
*
* Needs `@mc/ui` defined (`mc-top-bar`, `mc-toast`).
*
* @element mc-past-games-page
* @prop model - `PastGamesPageModel`.
* @attr side - Set from the model: the details beside the list.
* @attr phone - Set from the model: the phone's bar and gutters.
* @fires mc-past-games - Any section's `PastGamesEventDetail`.
*/
var McPastGamesPage = class extends i$1 {
	static styles = [ThemeStyles, McPastGamesPageStyles];
	static properties = {
		model: { attribute: false },
		side: {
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
		this.side = false;
		this.phone = false;
	}
	willUpdate() {
		this.side = this.model?.side ?? false;
		this.phone = this.model?.phone ?? false;
	}
	/** The list's scrolling box. */
	get listScroller() {
		return this.renderRoot.querySelector("mc-past-games-list")?.scroller ?? null;
	}
	/** The details' words' scrolling box (the side panel's, or the open popup's). */
	get detailsScroller() {
		return this.renderRoot.querySelector("mc-past-game-details")?.scroller ?? null;
	}
	/** The search field, for the scene's caret rules. */
	get searchField() {
		return this.renderRoot.querySelector("mc-past-games-search")?.field ?? null;
	}
	/** Scrolls a game's row to the middle of the list. */
	centerRow(id) {
		this.renderRoot.querySelector("mc-past-games-list")?.centerRow(id);
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const popup = !m.side && m.details !== null;
		return b`
      <mc-top-bar
        class="bar"
        .heading=${m.bar.title}
        .backLabel=${m.bar.backLabel}
        .backGlyph=${hintGlyphOf(m.bar.backGlyph)}
        ?compact=${m.phone}
        @mc-press=${() => this.dispatchEvent(pastGamesEvent({ type: "back" }))}
      >
        <mc-past-games-file-button slot="end" ?phone=${m.phone} .model=${m.file}></mc-past-games-file-button>
      </mc-top-bar>
      <div class="body">
        <div class="content">
          <mc-past-games-filters
            .tabs=${m.filters.tabs}
            .selected=${m.filters.selected}
            .glyph=${m.filters.glyph}
          ></mc-past-games-filters>
          <mc-past-games-search .model=${m.search}></mc-past-games-search>
          <div class="main">
            <mc-past-games-list class="list" .model=${m.list}></mc-past-games-list>
            ${m.side && m.details ? b`<mc-past-game-details class="details" .model=${m.details}></mc-past-game-details>` : A}
          </div>
        </div>
      </div>
      ${popup ? b`<mc-past-game-details popup .model=${m.details}></mc-past-game-details>` : A}
      <mc-toast .text=${m.status}></mc-toast>
    `;
	}
};
// src/views/past-games/mc-past-games-page/mc-past-games-page.ts
if (!customElements.get("mc-past-games-page")) customElements.define("mc-past-games-page", McPastGamesPage);
// src/replay/past-game-actions.ts
/**
* Past games' Share, Export and Log (issue #706), apart from the scene so their order of steps can be tested. Each one
* opens the stored game in a replay worker of its own, writes what it needs and closes it again.
*
* `current` says whether the screen that started the action is still the one showing. It is asked after every wait,
* before anything that leaves the screen: an upload, the system's save dialog or share sheet. An action whose screen
* has gone (the player pressed Back while the worker was opening) closes its worker and does nothing more.
*/
async function exportPastGame(gameId, what, deps) {
	let host = null;
	try {
		host = await deps.open(gameId);
		if (!deps.current()) return { kind: "stale" };
		if (what === "export") {
			const { bytes, name } = await host.exportFile();
			host.dispose();
			host = null;
			if (!deps.current()) return { kind: "stale" };
			await deps.deliverFile(bytes, name);
			return {
				kind: "delivered",
				stopsAt: null
			};
		}
		const { text, name } = await host.exportLog();
		const stopsAt = partialLogStop(host.info);
		host.dispose();
		host = null;
		if (!deps.current()) return { kind: "stale" };
		await deps.deliverLog(text, name);
		return {
			kind: "delivered",
			stopsAt
		};
	} finally {
		host?.dispose();
	}
}
async function sharePastGame(gameId, deps) {
	let host = null;
	try {
		host = await deps.open(gameId);
		if (!deps.current()) return { ok: "stale" };
		const { bytes } = await host.exportFile();
		host.dispose();
		host = null;
		if (!deps.current()) return { ok: "stale" };
		return await deps.shareLink(bytes);
	} finally {
		host?.dispose();
	}
}
var TRACKER_COLUMNS = [
	"Date",
	"Title",
	"Result",
	"Scenario",
	"Villain",
	"Modular sets",
	"Modular sets source",
	"House rules",
	"Difficulty",
	"Heroic level",
	"Mode",
	"Players",
	...Array.from({ length: 4 }, (_, i) => [
		"Hero",
		"Identity",
		"Aspects",
		"Piloted",
		"Deck",
		"Decklist"
	].map((name) => `${name} ${i + 1}`)).flat(),
	"Rounds",
	"Notes"
];
var LOSS_NOTES = {
	schemeCompleted: "Lost: the main scheme was completed.",
	heroesDefeated: "Lost: every hero was defeated.",
	cardLoss: "Lost: a card's text lost the game.",
	encounterDeckExhausted: "Lost: the encounter deck ran out."
};
/** The saved decks' MarvelCDB links by deck id: the deck's recorded URL only (a deck id is not a decklist id, so none is guessed). */
function marvelcdbLinksOf(decks) {
	const links = /* @__PURE__ */ new Map();
	for (const deck of decks) {
		if (deck.source.kind !== "imported") continue;
		const link = deck.source.url;
		if (link) links.set(deck.id, link);
	}
	return links;
}
/**
* Lists the saved decks for their decklist links (a bonus: a deck store that will not list leaves the cells empty),
* then, only if the visit is still current, builds the CSV and hands it to `deliver`.
*/
async function runTrackerExport(args) {
	let decks = [];
	try {
		decks = await args.listDecks();
	} catch (cause) {
		console.warn("MC Tracker export: no decklist links", cause);
	}
	if (!args.isCurrent()) return { kind: "left" };
	const rows = trackerRowsOf({
		saves: args.saves,
		names: args.names,
		deckLinks: marvelcdbLinksOf(decks)
	});
	if (rows.length === 0) return { kind: "none" };
	await args.deliver(trackerCsvOfRows(rows), trackerFileNameOf(args.now()));
	return {
		kind: "done",
		games: rows.length
	};
}
/** `2026-11-02`: the local calendar day of `ms`. */
function dayOf(ms) {
	const date = new Date(ms);
	const pad = (n) => String(n).padStart(2, "0");
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
function difficultyOf(save, campaignName) {
	const { config } = save;
	const modes = config.modes;
	const expert = modes?.expert === true || config.difficulty === "expert";
	const campaign = modes?.campaign;
	const parts = [];
	if (modes?.skirmish) parts.push("Skirmish");
	if (save.campaignId !== null || campaign) parts.push(`${campaign?.expertCampaign ? "Expert Campaign" : "Campaign"}: ${campaignName ?? save.campaignId ?? ""}`.trim());
	return {
		difficulty: config.difficulty === "extreme" ? "Extreme" : expert ? "Expert" : "Standard",
		heroic: modes?.heroic ?? 0,
		mode: parts.join("; ")
	};
}
function rowOf(row, input) {
	const { save } = row;
	const { names } = input;
	const packs = save.config.packs;
	const gameNames = packs && packs.length > 0 && names.forPacks ? names.forPacks(packs) : names;
	const heroNames = row.seats.map((seat) => names.heroFace(seat.identityCardId, packs)?.hero ?? seat.name);
	const summaryVillains = save.summary?.villains ?? [];
	const villain = summaryVillains.length > 0 ? summaryVillains.join("; ") : (row.villainCardId ? gameNames.cardName?.(row.villainCardId) : void 0) ?? row.villainName ?? row.scenarioId;
	const chosen = save.config.modularSetIds;
	const recommended = names.recommendedSets(save.config.scenarioId, packs) ?? [];
	const extras = save.config.extraModularSetIds ?? [];
	const houseSets = save.config.houseModularSetIds ?? [];
	const setLabel = (id) => names.setName(id, packs) ?? id;
	const explicitSetAside = save.config.setAsideModularSetIds;
	const setAside = explicitSetAside ?? names.defaultSetAsideSets?.(save.config.scenarioId, save.config.players.length, packs) ?? [];
	const setLabels = [
		...(chosen ?? recommended).map(setLabel),
		...extras.map(setLabel),
		...setAside.map((id) => `${setLabel(id)} (set aside)`),
		...houseSets.map((id) => `${setLabel(id)} (house rule)`)
	];
	const sameAsRecommended = extras.length === 0 && houseSets.length === 0 && explicitSetAside === void 0 && (chosen === void 0 || chosen.length === recommended.length && chosen.every((id) => recommended.includes(id)));
	const houseRules = (save.config.houseRules ?? []).map((id) => (packs ?? []).find((pack) => pack.id === id)?.name ?? id);
	const { difficulty, heroic, mode } = difficultyOf(save, row.campaign);
	const summarized = save.summary?.seats;
	const seatIndexes = summarized && summarized.length > 0 ? summarized.flatMap((seat, i) => seat.satOut === true ? [] : [i]) : save.config.players.flatMap((player, i) => {
		return ("identityCardId" in player ? player.identityCardId : gameNames.starterIdentity(player.starterDeckId)) ? [i] : [];
	});
	const slots = [];
	for (let slot = 0; slot < 4; slot += 1) {
		const seat = row.seats[slot];
		if (!seat) {
			slots.push("", "", "", "", "", "");
			continue;
		}
		const at = seatIndexes[slot] ?? slot;
		const player = save.config.players[at];
		const deckId = save.summary?.seats?.[at]?.deckId ?? (player && "deckId" in player ? player.deckId : void 0);
		slots.push(heroNames[slot], seat.name, seat.aspects.join("; "), "Yes", seat.deckName ?? "", (deckId ? input.deckLinks?.get(deckId) : void 0) ?? "");
	}
	const notes = [`Played in Marvel Champions: Digital Edition v${input.appVersion ?? "1.0.0"}`, ...row.result === "lost" ? [LOSS_NOTES[row.reason] ?? "Lost."] : []].join(". ");
	return { cells: [
		dayOf(row.endedAt),
		`${villain} — ${heroNames.join(" & ")}`,
		row.result === "won" ? "Win" : "Loss",
		row.villainName ?? row.scenarioId,
		villain,
		setLabels.join("; "),
		sameAsRecommended ? "Recommended" : "Chosen",
		houseRules.join("; "),
		difficulty,
		String(heroic),
		mode,
		String(row.seats.length),
		...slots,
		String(row.round),
		notes
	] };
}
/** The export's rows, oldest game first (a log reads forward); won and lost games only. */
function trackerRowsOf(input) {
	const finished = input.saves.filter((save) => isPastGame(save, input.appVersion) && !isAdjustedSave(save) && !isCompetitiveSave(save));
	return pastGameRowsOf(finished, input.names, "all", input.appVersion).filter((row) => row.result === "won" || row.result === "lost").reverse().map((row) => rowOf(row, input));
}
/**
* One CSV cell: quoted when it holds a comma, quote, or line break; quotes doubled; text a spreadsheet would read as a
* formula (a leading `=`, `+`, `-`, `@`, tab or carriage return) gets a leading apostrophe, so a deck name starting
* with a sign arrives with that apostrophe.
*/
function csvCell(value) {
	const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
	return /[",\r\n]/.test(safe) ? `"${safe.replaceAll("\"", "\"\"")}"` : safe;
}
/** The file's text from rows already built: BOM, header, then a row per game, CRLF between rows (RFC 4180). */
function trackerCsvOfRows(rows) {
	return `﻿${[TRACKER_COLUMNS, ...rows.map((row) => row.cells)].map((cells) => cells.map(csvCell).join(",")).join("\r\n")}\r\n`;
}
/** The file's name: `marvel-champions-mc-tracker-2026-11-16.csv`. */
function trackerFileNameOf(now) {
	return `marvel-champions-mc-tracker-${dayOf(now)}.csv`;
}
// src/scenes/past-games/past-games-actions.ts
/** Links shared this run, by game id: Share never uploads a game twice. */
var sharedUrls = /* @__PURE__ */ new Map();
var PastGamesActions = class {
	#h;
	constructor(host) {
		this.#h = host;
	}
	/** What a press on a game's action does. */
	act(row, action) {
		const h = this.#h;
		if (h.busy() || h.leaving()) return;
		switch (action) {
			case "watch":
				this.#watch(row);
				break;
			case "share":
				this.#share(row);
				break;
			case "export":
			case "log": this.#export(row, action);
		}
	}
	async #watch(row) {
		const h = this.#h;
		const visit = h.visit();
		h.setBusy({
			id: row.id,
			action: "watch"
		}, visit);
		try {
			const host = await openReplay({
				kind: "stored",
				gameId: row.id
			});
			if (!h.current(visit)) return host.dispose();
			h.stopResizing();
			await introReplay(h.scene, host, SCENES.pastGames);
		} catch (cause) {
			h.setBusy(null, visit);
			h.sayIn(visit, t(replayErrorKey(cause)));
		}
	}
	/** The actions' steps (`replay/past-game-actions.ts`), each standing down once `visit` is no longer this one. */
	#deps(visit) {
		return {
			open: (gameId) => openReplay({
				kind: "stored",
				gameId
			}),
			current: () => this.#h.current(visit),
			deliverFile: deliverReplayFile,
			deliverLog: deliverGameLog,
			shareLink: (bytes) => shareLinkOf(bytes, detectPlatform() !== "web")
		};
	}
	/** Writes a game's replay file (or its log) and hands it out through the shell's own route. */
	async #export(row, kind) {
		const h = this.#h;
		const visit = h.visit();
		h.setBusy({
			id: row.id,
			action: kind
		}, visit);
		try {
			const outcome = await exportPastGame(row.id, kind, this.#deps(visit));
			if (outcome.kind === "delivered" && outcome.stopsAt !== null) h.sayIn(visit, t("pastGames.partialLog", { n: outcome.stopsAt }), 8e3);
		} catch (cause) {
			if (!isAbort(cause)) {
				console.warn("past game export failed", cause);
				h.sayIn(visit, t(cause instanceof ReplayOpenError ? replayErrorKey(cause) : "replay.exportFailed"));
			}
		} finally {
			h.setBusy(null, visit);
		}
	}
	async #share(row) {
		const h = this.#h;
		const cached = sharedUrls.get(row.id);
		if (cached) {
			await this.#deliverLink(cached);
			return;
		}
		const visit = h.visit();
		h.setBusy({
			id: row.id,
			action: "share"
		}, visit);
		let url = null;
		try {
			const shared = await sharePastGame(row.id, this.#deps(visit));
			if (shared.ok === "stale") return;
			if (!shared.ok) {
				h.sayIn(visit, t(shareFailureKey(shared.failure)));
				return;
			}
			url = shared.url;
			sharedUrls.set(row.id, url);
		} catch (cause) {
			if (!isAbort(cause)) {
				console.warn("past game share failed", cause);
				h.sayIn(visit, t(cause instanceof ReplayOpenError ? replayErrorKey(cause) : "replay.link.offline"));
			}
			return;
		} finally {
			h.setBusy(null, visit);
		}
		if (url && h.current(visit)) await this.#deliverLink(url);
	}
	async #deliverLink(url) {
		const delivered = await deliverReplayLink(url, t("replay.title"));
		if (delivered === "copied") this.#h.say(t("replay.link.copied"));
		else if (delivered === "manual") this.#h.say(`${t("replay.link.manual")} ${url}`, 3e4);
	}
	/**
	* "Export for MC Tracker (CSV)" (#757): the games the list shows now (the filter's), as one spreadsheet file, handed out
	* by the shell's own route (save dialog, Android Save, share sheet or download).
	*/
	async exportTracker() {
		const h = this.#h;
		if (h.busy() || h.leaving()) return;
		const visit = h.visit();
		const saves = h.rows().map((row) => row.save);
		h.setBusy({
			id: "",
			action: "tracker"
		}, visit);
		try {
			const outcome = await runTrackerExport({
				saves,
				names: TRACKER_EXPORT_NAMES,
				listDecks: () => deckStorage().list(),
				isCurrent: () => h.current(visit),
				deliver: deliverTrackerCsv,
				now: Date.now
			});
			if (outcome.kind === "left") return;
			if (outcome.kind === "none") return h.sayIn(visit, t("pastGames.exportTrackerNone"));
			h.sayIn(visit, outcome.games === 1 ? t("pastGames.exportTrackerOne") : t("pastGames.exportTrackerDone", { n: outcome.games }));
		} catch (cause) {
			if (!isAbort(cause)) {
				console.warn("MC Tracker export failed", cause);
				h.sayIn(visit, t("replay.exportFailed"));
			}
		} finally {
			h.setBusy(null, visit);
		}
	}
	/** "Open a replay file": a replay someone else made, watched on the board; Exit comes back here. */
	async openFile() {
		const h = this.#h;
		if (h.busy() || h.leaving()) return;
		const visit = h.visit();
		h.setBusy({
			id: "",
			action: "file"
		}, visit);
		try {
			const picked = await pickReplayFile();
			if (picked === null || !h.current(visit)) return h.setBusy(null, visit);
			if (picked === "unreadable") {
				h.setBusy(null, visit);
				return h.sayIn(visit, t("replay.error.damaged"));
			}
			h.setBusy({
				id: "",
				action: "watch"
			}, visit);
			const host = await openReplay({
				kind: "file",
				bytes: picked
			});
			if (!h.current(visit)) return host.dispose();
			h.stopResizing();
			await introReplay(h.scene, host, SCENES.pastGames);
		} catch (cause) {
			h.setBusy(null, visit);
			h.sayIn(visit, t(replayErrorKey(cause)));
		}
	}
};
// src/scenes/past-games/past-games-pictures.ts
var packsOf = (row) => row.save.config.packs;
/** The cards a game's pictures stand for, villain first. */
var picturedCards = (row) => [row.villainCardId, ...row.seats.map((seat) => seat.identityCardId)].slice(0, 5);
/** The card records those pictures stand for, from the game's own packs: the hover's card when its pack is gone. */
var picturedRecords = (row) => picturedCards(row).map((id) => id ? cardInPacks(packsOf(row), id) : void 0);
var picturedSources = (row) => [villainSourceOf(row.scenarioId, row.villainCardId, packsOf(row)), ...row.seats.map((seat) => heroSourceOf(seat.identityCardId, packsOf(row)))].slice(0, 5);
/** The names to print on pictures that have no art, villain first (a stand-in never reads as an unnamed blank, #758). */
var picturedNames = (row) => [row.villainName, ...row.seats.map((seat) => seat.name)].slice(0, 5);
/** A game's pictures, villain first, each leased now (call between `leases.begin()` and `leases.end()`). */
function picturesOf(row, leases) {
	const sources = picturedSources(row);
	const names = picturedNames(row);
	return picturedCards(row).map((cardId, i) => {
		const held = leases.image(sources[i] ?? null);
		const name = names[i];
		return {
			cardId,
			picture: {
				src: held.src,
				fill: "var(--mc-fill-parchment)",
				cover: {
					x: .5,
					y: .2
				},
				...name ? { missing: name } : {},
				...held.retry !== void 0 ? { retry: held.retry } : {}
			},
			badges: i > 0 ? aspectBadgesOf(row.seats[i - 1]?.aspectIds ?? []) : []
		};
	});
}
// src/scenes/past-games/past-games-words.ts
/** The words of a finished game: what the row and the details say, from `view/past-games-model.ts`'s data. */
/** Won reads green and a loss red, but only ever with the word beside it. */
var toneOf = (row) => row.result === "won" ? "won" : row.result === "lost" || row.result === "conceded" ? "lost" : "neutral";
/** Why it ended, when and how long, and which heroes fell and which stood. */
function summaryLines(row) {
	const minutes = playedMinutesOf(row.playedMs);
	const date = new Intl.DateTimeFormat(artLanguageNow(), {
		dateStyle: "medium",
		timeStyle: "short"
	}).format(row.endedAt);
	const fates = seatFatesOf(row.seats);
	let fatesText = null;
	if (fates.wiped && row.reason === "heroesDefeated") fatesText = null;
	else if (fates.wiped) fatesText = t(row.seats.length === 1 ? "pastGames.fates.heroFell" : "pastGames.fates.wiped");
	else if (fates.fell.length > 0 || fates.stood.length > 0) fatesText = [...fates.fell.length > 0 ? [t("pastGames.fates.fell", { names: fates.fell.join(", ") })] : [], ...fates.stood.length > 0 ? [t("pastGames.fates.stood", { names: fates.stood.join(", ") })] : []].join(" · ");
	return {
		reason: t(`pastGames.reason.${row.reason}`),
		when: [
			t(row.round === 1 ? "pastGames.oneRound" : "pastGames.rounds", { rounds: row.round }),
			...minutes === null ? [] : [t("pastGames.minutes", { minutes })],
			date
		].join(" · "),
		fates: fatesText
	};
}
/** The result word in capitals, the reason, the title, when and the fates; the campaign line only in the details. */
function summaryOf(row, detail) {
	const lines = summaryLines(row);
	return {
		result: t(`pastGames.result.${row.result}`).toUpperCase(),
		tone: toneOf(row),
		reason: lines.reason,
		title: row.title,
		when: lines.when,
		fates: detail ? null : lines.fates,
		campaign: detail && row.campaign ? t("pastGames.campaign", { name: row.campaign }) : null
	};
}
/** One seat in the details: its stats, aspects and deck, and the cards it played most (#756). */
function seatModelOf(seat) {
	const fate = seat.fell === null ? "" : ` · ${t(seat.fell ? "pastGames.seat.fell" : "pastGames.seat.stood")}`;
	const deckParts = [...seat.deckName ? [seat.deckName] : [], ...aspectsNotInName(seat.deckName, seat.aspects)];
	return {
		heading: `${seat.name}${fate}`,
		lines: [
			...seat.damage !== null && seat.thwart !== null ? [t("pastGames.seat.stats", {
				damage: seat.damage,
				thwart: seat.thwart
			})] : [],
			...deckParts.length > 0 ? [t("pastGames.seat.deck", { deck: deckParts.join(" · ") })] : [],
			...seat.topCards.length > 0 ? [t("pastGames.seat.top", { cards: seat.topCards.map((card) => `${card.name} ${card.count}×`).join(", ") })] : []
		]
	};
}
// src/scenes/past-games/past-games-page-model.ts
var FILTER_LABEL = {
	all: "pastGames.filter.all",
	won: "pastGames.filter.won",
	lost: "pastGames.filter.lost"
};
var ACTION_LABEL = {
	watch: "pastGames.watch",
	share: "pastGames.share",
	export: "pastGames.export",
	log: "pastGames.log"
};
function emptyNote(input, rows) {
	if (input.saves === null) return t("pastGames.loading");
	if (rows.length > 0) return null;
	if (input.query.trim() !== "") return t("pastGames.emptySearch");
	return t(input.filter === "all" ? "pastGames.empty" : "pastGames.emptyFilter");
}
function detailsOf(row, input) {
	const { busy } = input;
	return {
		id: row.id,
		pictures: picturesOf(row, input.leases),
		summary: summaryOf(row, true),
		seats: row.seats.map(seatModelOf),
		actions: PAST_GAME_ACTIONS.map((action) => ({
			action,
			label: busy?.id === row.id && busy.action === action ? t("pastGames.working") : t(ACTION_LABEL[action])
		})),
		busy: busy !== null,
		closeLabel: t("trophies.close")
	};
}
function buildPastGamesPage(input) {
	const { scene, saves, filter, query, busy } = input;
	const { width, phone } = campaignFrame(scene);
	const side = pastGamesSidePanel(width);
	const list = saves ?? [];
	const counts = pastGameCounts(list, void 0, {
		query,
		names: PAST_GAME_NAMES
	});
	const rows = pastGameRowsOf(list, PAST_GAME_NAMES, filter, void 0, query);
	let selected = rows.find((row) => row.id === input.selectedId) ?? null;
	if (!selected && side) selected = rows[0] ?? null;
	const popup = !side && selected !== null;
	input.leases.begin();
	const rowModels = rows.map((row) => {
		const summary = summaryOf(row, false);
		return {
			id: row.id,
			selected: row.id === selected?.id,
			label: `${summary.result}: ${row.title}`,
			pictures: picturesOf(row, input.leases),
			summary
		};
	});
	const details = selected ? detailsOf(selected, input) : null;
	const records = /* @__PURE__ */ new Map();
	for (const row of rows) picturedRecords(row).forEach((card, i) => {
		const id = [row.villainCardId, ...row.seats.map((seat) => seat.identityCardId)][i];
		if (card && id) records.set(id, card);
	});
	const back = phone ? "◂" : `◂ ${t(input.fromStats ? "pastGames.backStats" : "pastGames.backTitle")}`;
	const title = t("pastGames.title");
	const fileLabel = t(phone ? "pastGames.openFileShort" : "pastGames.openFile");
	return {
		model: {
			side,
			phone,
			bar: {
				backLabel: back,
				backGlyph: input.glyphs.glyph("back", ["cancel"], "ink", 44),
				title
			},
			file: {
				label: fileLabel,
				disabled: busy !== null
			},
			filters: {
				tabs: PAST_GAME_FILTERS.map((id) => ({
					id,
					label: `${t(FILTER_LABEL[id])} (${counts[id]})`
				})),
				selected: filter,
				glyph: input.pad ? input.glyphs.glyph("tabs", ["zonePrevious", "zoneNext"], "paper", 14) : void 0
			},
			search: {
				value: query,
				placeholder: t("pastGames.search"),
				...input.steam ? { focusPlaceholder: t("reader.steamKeyboard") } : {},
				clearLabel: t("decks.clearSearch"),
				exportLabel: busy?.action === "tracker" ? t("pastGames.working") : t("pastGames.exportTracker"),
				exportDisabled: busy !== null || rows.length === 0
			},
			list: {
				rows: rowModels,
				empty: emptyNote(input, rows)
			},
			details,
			status: input.status
		},
		rows,
		selected,
		dropSelection: !selected && saves !== null,
		popup,
		records
	};
}
// src/scenes/past-games.ts
/**
* Past games (issue #706): every finished game saved on this device, newest first, to look over and then watch again
* as a replay, share as a link, or export as a replay file or a game log. Reached from the Title's "Past games" button;
* Back returns there.
*
* **The screen is one custom element**, `mc-past-games-page` (`views/past-games/`), composing the sections in
* `components/past-games/`: the ink bar (Back, the title, "Open a replay file"), the filter tabs, the export button and
* the search box, the list of games and the details (a side panel beside the list on desktop and tablet, the newest game
* shown there at first; a popup over the list on a phone). Which games are listed, what a row says and where everything
* sits is `view/past-games-model.ts`'s and the page's CSS. Each row pictures the villain and the heroes (every picture
* opens the card hover popover under a resting mouse) and says how the game went. The details carry the larger
* pictures, each hero's damage and thwart, and the four actions: Watch (opens the game on the board as a replay; the
* transport's Exit comes back here), Share link, Export (the `.mcreplay` file) and Log (the game log as text). Share,
* Export and Log open the game in a replay worker of their own just long enough to write the file
* (`past-games/past-games-actions.ts`). A shared link is kept per game while the app runs.
*
* This scene mounts the page, sets its `model` from the saves and its own state (`past-games/past-games-page-model.ts`),
* handles the `mc-past-games` events and keeps what is a decision: the filter, the search text, the game picked, what is
* running, the focus route (its ring drawn in the panel layer), the card hover popover and navigation. A pad or keyboard
* walks Back, the tabs, the file button, the export button, the search, the rows and the details' actions; LB / RB step
* the tabs; B (Escape) closes the phone's popup before it leaves the screen. Every press is `onTap` (a button, a row),
* so the end of a swipe that lifts over a row or a button presses nothing (issue #227).
*/
/** How far a page (Page Up / Down, a shoulder button) scrolls, as a share of the scroller's height. */
var PAGE = .85;
var PastGamesScene = class extends __webpack_exports__default.Scene {
	#turns = new SceneRender(() => this.#alive);
	/** Every save on the device, or null while they are read. */
	#saves = null;
	#rows = [];
	/** What the search box says. Kept across visits like the filter (Phaser reuses the instance). */
	#query = "";
	/** The caret is in the search field: the screen's keyboard route stands aside. */
	#searchFocused = false;
	#filter = "all";
	/** Where the list was left: kept across visits and put back when the page is made again. */
	#listTop = 0;
	/** The list reads from its top on the next paint (a new filter or search). */
	#listFromTop = false;
	#listened = /* @__PURE__ */ new WeakSet();
	#mounted = null;
	/** The game whose details show (the side panel), or whose popup is open (a phone); null for none. */
	#selectedId = null;
	#revealId = null;
	/** Where Back goes: a screen that sent the player here. Cleared by Back, so a visit from the Title is not sent there. */
	#backTo = null;
	#busy = null;
	#route = null;
	#glyphs;
	#hover = null;
	#cardUi = null;
	#status = null;
	#popupOpen = false;
	#alive = false;
	#leases = new PictureLeases();
	#records = /* @__PURE__ */ new Map();
	#unbindStops = null;
	/** This visit's number: an open still running from an earlier visit stands down rather than act on this one. */
	#visit = 0;
	/** Back has started the fade out: no action starts until the next visit. */
	#leaving = false;
	#focusKey = null;
	#actions;
	constructor() {
		super(SCENES.pastGames);
		this.#actions = new PastGamesActions({
			scene: this,
			current: (visit) => this.#current(visit),
			visit: () => this.#visit,
			leaving: () => this.#leaving,
			busy: () => this.#busy,
			setBusy: (busy, visit = this.#visit) => this.#setBusy(busy, visit),
			say: (text, ms) => this.#say(text, ms),
			sayIn: (visit, text, ms) => {
				if (this.#current(visit)) this.#say(text, ms);
			},
			rows: () => this.#rows,
			stopResizing: () => this.scale.off("resize", this.#draw, this)
		});
	}
	init(data) {
		const gameId = data?.gameId;
		if (gameId) {
			this.#selectedId = gameId;
			this.#revealId = gameId;
			this.#filter = "all";
			this.#query = "";
			this.#listTop = 0;
			this.#listFromTop = true;
		}
		this.#backTo = data?.from ? {
			from: data.from,
			backData: data.backData ?? {}
		} : null;
	}
	create() {
		this.#turns.reopen();
		appSession().music?.playTitle();
		this.#alive = true;
		this.#leaving = false;
		this.#visit += 1;
		this.#busy = null;
		this.#status = null;
		this.#saves = null;
		this.#popupOpen = false;
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		const { width, height } = this.scale.gameSize;
		const mounted = mountElement(this, "mc-past-games-page", {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#mounted = mounted;
		const { region, element } = mounted;
		element.addEventListener("mc-past-games", (event) => !this.#leaving && this.#heard(event.detail));
		element.addEventListener("mc-search", (event) => {
			const { value } = event.detail;
			if (value === this.#query) return;
			this.#query = value;
			this.#resetScroll();
			this.#draw();
		});
		element.addEventListener("mc-search-focus", (event) => {
			this.#searchFocused = event.detail.focused;
		});
		this.#leases.watch(element);
		this.#unbindStops = bindStopFocus(element, (key) => this.#route?.focusKey(key), { visibleOnly: true });
		this.#glyphs = new ControlGlyphs(this, () => this.#draw());
		this.#cardUi = bindRegionCards(this, region, {
			recordOf: (cardId) => this.#records.get(cardId),
			inspect: (cardId, face) => {
				const card = this.#records.get(cardId) ?? cardInPacks(void 0, cardId);
				if (card) this.scene.launch(SCENES.inspect, { card: {
					cardId,
					face: face ?? defaultFaceFor(card)
				} });
			}
		});
		this.#hover = this.#cardUi.hover;
		bindTextFieldEscape(this, () => this.#page()?.searchField ?? null, () => this.#popupOpen);
		this.#route = new FocusRoute(this, {
			ring: domFocusRing,
			blocked: () => this.#searchFocused,
			onCancel: () => this.#cancel(),
			onTab: (direction) => {
				if (!this.#popupOpen) this.#stepFilter(direction);
			},
			onPage: (direction) => {
				const scroller = this.#activeScroller();
				scroller?.scrollBy({ top: direction * scroller.clientHeight * PAGE });
			},
			onHomeEnd: (edge) => {
				this.#activeScroller()?.scrollTo({ top: edge === "home" ? 0 : Number.MAX_SAFE_INTEGER });
			},
			onScroll: (_dx, dy) => {
				this.#activeScroller()?.scrollBy({ top: dy });
			},
			onFocusChange: (key) => {
				this.#focusKey = key;
			}
		});
		this.scale.on("resize", this.#draw, this);
		const offLanguage = onLanguageChange(() => this.#draw());
		const offArt = onArtChange(() => this.#draw());
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#turns.close();
			this.#alive = false;
			this.#visit += 1;
			offLanguage();
			offArt();
			this.scale.off("resize", this.#draw, this);
			this.#unbindStops?.();
			this.#unbindStops = null;
			this.#cardUi?.destroy();
			this.#cardUi = null;
			this.#hover = null;
			this.#glyphs.dispose();
			this.#leases.dispose();
			this.#mounted = null;
		});
		this.#draw();
		(typeof document === "undefined" ? void 0 : document.fonts?.ready)?.then(() => {
			if (this.#alive) this.#draw();
		});
		fadeScreenIn(this);
		this.#load();
	}
	#page() {
		return this.#mounted?.element ?? null;
	}
	/** The scroller the stick and the Page keys move: the details', or the list (never under the phone's popup). */
	#activeScroller() {
		const page = this.#page();
		if (this.#popupOpen || (this.#focusKey?.startsWith("action:") ?? false)) return page?.detailsScroller ?? null;
		return page?.listScroller ?? null;
	}
	/** True while `visit` is still this scene's visit: a wait that began in an earlier one acts on nothing. */
	#current(visit) {
		return this.#alive && !this.#leaving && this.#visit === visit;
	}
	async #load() {
		const visit = this.#visit;
		const saves = await appSession().store.listSaves();
		if (!this.#current(visit)) return;
		this.#saves = saves;
		await this.#render();
		this.#revealSelected();
	}
	/** Scrolls a linked game (`#revealId`) to the middle of the list, once its row exists. */
	#revealSelected() {
		const id = this.#revealId;
		if (!id) return;
		this.#revealId = null;
		if (this.#rows.some((row) => row.id === id)) this.#page()?.centerRow(id);
	}
	#heard(detail) {
		switch (detail.type) {
			case "back": return this.#back();
			case "open-file":
				this.#actions.openFile();
				return;
			case "export-tracker":
				this.#actions.exportTracker();
				return;
			case "filter": return this.#setFilter(detail.filter);
			case "select": {
				const row = this.#rows.find((r) => r.id === detail.id);
				if (row && !this.#popupOpen) this.#select(row);
				return;
			}
			case "close": return this.#closePopup();
			case "action": {
				const row = this.#rows.find((r) => r.id === detail.id);
				if (row) this.#actions.act(row, detail.action);
				return;
			}
		}
	}
	#back() {
		if (this.#busy?.action === "watch") return;
		this.#leaving = true;
		this.#visit += 1;
		this.scale.off("resize", this.#draw, this);
		const back = this.#backTo;
		this.#backTo = null;
		if (back) goToScreen(this, back.from, back.backData);
		else goToScreen(this, SCENES.title);
	}
	/** B / Escape: closes the phone's popup first, then leaves. */
	#cancel() {
		if (this.#popupOpen) return this.#closePopup();
		this.#back();
	}
	#closePopup() {
		const id = this.#selectedId;
		this.#selectedId = null;
		this.#render().then(() => {
			if (id) this.#route?.focusKey(`game:${id}`);
		});
	}
	#select(row) {
		this.#selectedId = row.id;
		this.#render().then(() => this.#route?.focusKey("action:watch"));
	}
	#setFilter(filter) {
		if (filter === this.#filter) return;
		this.#filter = filter;
		this.#resetScroll();
		this.#render().then(() => this.#route?.focusKey(`filter:${filter}`));
	}
	#stepFilter(direction) {
		const at = PAST_GAME_FILTERS.indexOf(this.#filter);
		this.#setFilter(PAST_GAME_FILTERS[(at + direction + PAST_GAME_FILTERS.length) % PAST_GAME_FILTERS.length]);
	}
	/** Says something at the foot of the screen for a while: a link copied, or why an action failed. */
	#say(text, ms = 4e3) {
		if (!this.#alive) return;
		const status = {
			text,
			until: Date.now() + ms
		};
		this.#status = status;
		this.#draw();
		this.time.delayedCall(ms, () => {
			if (this.#status !== status) return;
			this.#status = null;
			this.#draw();
		});
	}
	/** Sets what is running, for `visit` only. */
	#setBusy(busy, visit) {
		if (!this.#current(visit)) return;
		this.#busy = busy;
		this.#draw();
	}
	/** The list reads from its top on the next draw (a new filter or search). */
	#resetScroll() {
		this.#listTop = 0;
		this.#listFromTop = true;
		const scroller = this.#page()?.listScroller;
		if (scroller) scroller.scrollTop = 0;
	}
	#draw() {
		this.#render();
	}
	/** Sets the page from the saves and the state, and reads its stops once it has drawn. */
	async #render() {
		const mounted = this.#mounted;
		if (!this.#alive || !mounted) return;
		const { region, element } = mounted;
		const { width, height } = this.scale.gameSize;
		resetHoverCards(this);
		this.#glyphs.reset();
		const device = inputDevice();
		const build = buildPastGamesPage({
			scene: this,
			saves: this.#saves,
			filter: this.#filter,
			query: this.#query,
			selectedId: this.#selectedId,
			busy: this.#busy,
			status: this.#status && this.#status.until > Date.now() ? this.#status.text : "",
			fromStats: this.#backTo?.from === SCENES.playerStats,
			steam: device.mode === "pad" && device.pad?.steam === true,
			pad: device.mode === "pad",
			leases: this.#leases,
			glyphs: this.#glyphs
		});
		this.#glyphs.settled();
		if (build.dropSelection) this.#selectedId = null;
		this.#rows = build.rows;
		this.#popupOpen = build.popup;
		this.#records.clear();
		for (const [id, card] of build.records) this.#records.set(id, card);
		region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		element.model = build.model;
		this.#turns.render(element, () => {
			this.#leases.end();
			this.#placeList(element.listScroller);
			this.#syncStops(build);
			this.#hover?.onDraw();
		});
	}
	/** The list comes back to where it was left (a replay's Exit, a redraw), unless the filter or search reset it. */
	#placeList(scroller) {
		if (!scroller) return;
		if (this.#listFromTop) {
			scroller.scrollTop = 0;
			this.#listFromTop = false;
		}
		if (this.#listened.has(scroller)) return;
		this.#listened.add(scroller);
		scroller.scrollTop = this.#listTop;
		scroller.addEventListener("scroll", () => {
			this.#listTop = scroller.scrollTop;
		}, { passive: true });
	}
	/** The route's stops, read from the rendered page: Back, the tabs, the file button, the export button, the search, the rows, the details. */
	#syncStops(build) {
		const mounted = this.#mounted;
		const route = this.#route;
		if (!mounted || !route) return;
		const { region, element } = mounted;
		const stops = new Map(focusStopsOf(element, (target) => region.rectOf(target)));
		const actions = [
			"watch",
			"share",
			"export",
			"log"
		].map((a) => `action:${a}`);
		const order = build.popup ? ["close", ...actions] : pastGamesFocusOrder(build.rows.map((row) => row.id)).filter((key) => stops.has(key));
		route.set(order, stops);
	}
};
export { PastGamesScene };
