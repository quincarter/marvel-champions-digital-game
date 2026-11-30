import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { B as BlockStyles, C as c, H as ScrollerStyles, J as b, K as A, M as e$1, N as i, P as t, S as glyphLabelShift, V as ThemeStyles, W as BaseStyles, X as i$1, a as focusStopsOf, b as o, f as mountElement, q as E, r as bindStopFocus, t as domFocusRing, z as PressSurfaceStyles } from "./dom-ring-DIjOu6gq.js";
import { t as FeatureElement } from "./feature-element-Cv7aVlLH.js";
import { i as oneOfAt, n as defineFeature } from "./feature-relay-DTyu1jQK.js";
import { C as searchLinkRow, S as SearchLinkRowStyles, b as pauseSettingRowsOf, h as settingsTabsFor, m as settingsDeviceRowsFor, s as controlsShown, v as PauseSearchSession, w as PauseTypeStyles, x as SettingsSearchClient, y as groupPauseResults } from "./settings-env-A2NY9GiN.js";
import { t as addPressShield } from "./press-shield-mFTWGQ8Y.js";
import { d as playableScenarioOffer } from "./scenario-options-ieT5nTSj.js";
import { T as sceneOpen, h as renderNow } from "./input-DMPENlYx.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { t as CardEvents } from "./card-events-CVmxKsGk.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { l as resetHoverCards, t as HoverPreview, u as screenHoverArea } from "./card-hover-preview-CFsrLbyE.js";
import { a as gameScenarios, i as gameEncounterSets, n as gameDeps } from "./game-deps-B_0NJ16s.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { o as rulesGlossaryOf } from "./rules-reference-B2qmc0io.js";
import { E as guideRowInfoOf, M as nextGuidePrefsAfterRow, R as nextSettingsAfterCardSize, T as guideRowDetailOf, dt as settingsRowInfoOf, o as cardSizeRowInfoOf, s as cheatUnlockWarningOf, tt as nextSettingsAfterToggle } from "./settings-rows-CjKjObel.js";
import { i as setGuidePrefs, n as onGuidePrefsChange, t as guidePrefs } from "./guide-store-BNm0s3vv.js";
import { t as appSession, x as powerSavingOn } from "./session-DZB5jeGQ.js";
import { D as releaseSeat, N as roomState, V as setSeatShowsHand, et as watchRoomGame, y as onRoomState } from "./room-Dz31bzXh.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { r as goToScreen, t as OverlayMotion } from "./transitions-BhnwY3dE.js";
import { a as tPlural, i as t$1 } from "./translate-7QrPtBxA.js";
import { i as onLiveStatus, n as liveStatus } from "./live-watch-D67-b6K5.js";
import { c as roomChatOn, i as watchLinkLabelOf, n as pauseWatchLinkOf, o as handoverOn, t as copyWatchLink } from "./live-watch-ui-B8nbnd-o.js";
import { n as bindTextFieldEscape } from "./text-field-escape-DFcB3uix.js";
import { t as logLineWords } from "./pause-log-window-BDeakoKn.js";
import { o as pauseFocusOrder } from "./screen-focus-Bmm8sjJZ.js";
import { m as withLevel } from "./guide-prefs-CzNMKVzA.js";
import { n as concedeRouteOf } from "./competitive-concede-BpQe63Q1.js";
import { r as leaveSeatGame, t as activeSeat } from "./seat-play-DwCKnuP7.js";
import { i as watchReplay } from "./replay-entry-yGhpnQCE.js";
import { n as detectPlatform } from "./platform-gHsC5gzk.js";
import { a as padAvailable, t as inputDevice } from "./input-device-Dd1CTaHi.js";
import { o as roomCheatsOf, u as askAllowedOf } from "./session-store-Br3D6ePJ.js";
import { i as showHandToggleOf, s as inRoomGame } from "./hand-privacy-DuIY2gOK.js";
import { i as drawnDensity, n as applyTextResolution } from "./screen-settings-CqjeaOsQ.js";
import { o as earnedItems, p as unlocks, r as applyEarnedItems, s as earnedPromoSets } from "./progression-CQTdvYyC.js";
import { r as askToConfirm } from "./end-turn-confirm-DuJXp_Q-.js";
import { s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { o as readConsent } from "./global-consent-DAJNIse5.js";
import { t as followsWindowsMixer } from "./app-volume-s-6nvkwl.js";
import { i as heroPromoShown } from "./hero-art-choice-DEeor7qG.js";
import "./src-DScCXzM6.js";
import { i as describeCivilWar, r as civilWarKindOf } from "./continue-label-Wy4wmbIM.js";
import { n as blindSheetLines, t as blindRevealOf } from "./civil-war-blind-Bu3a_911.js";
import { y as difficultyLabelOf } from "./session-core-nZsStAzY.js";
import { c as playerName } from "./names-Bs13_Idf.js";
import { n as seatResultOf, t as seatResultLabel } from "./team-outcome-ZLUncJd6.js";
// ../../node_modules/.pnpm/lit-html@3.3.3/node_modules/lit-html/directives/class-map.js
/**
* @license
* Copyright 2018 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/ var e = e$1(class extends i {
	constructor(t$2) {
		if (super(t$2), t$2.type !== t.ATTRIBUTE || "class" !== t$2.name || t$2.strings?.length > 2) throw Error("`classMap()` can only be used in the `class` attribute and must be the only part in the attribute.");
	}
	render(t) {
		return " " + Object.keys(t).filter((s) => t[s]).join(" ") + " ";
	}
	update(s, [i]) {
		if (void 0 === this.st) {
			this.st = /* @__PURE__ */ new Set(), void 0 !== s.strings && (this.nt = new Set(s.strings.join(" ").split(/\s/).filter((t) => "" !== t)));
			for (const t in i) i[t] && !this.nt?.has(t) && this.st.add(t);
			return this.render(i);
		}
		const r = s.element.classList;
		for (const t of this.st) t in i || (r.remove(t), this.st.delete(t));
		for (const t in i) {
			const s = !!i[t];
			s === this.st.has(t) || this.nt?.has(t) || (s ? (r.add(t), this.st.add(t)) : (r.remove(t), this.st.delete(t)));
		}
		return E;
	}
});
// src/components/pause/shared/pause-events.types.ts
/**
* What the Pause elements raise: one `mc-pause` event, bubbling and composed, whose detail says what the player pressed.
* The scene listens on the page element and turns each into an action. One name for all of them so the panel region can
* hold them back while its scene is not taking input (`GUARDED_EVENTS`).
*/
var PAUSE_EVENT = "mc-pause";
/** What a pressed control's `action` means to Pause (null: nothing). */
function pauseDetailOf(action) {
	return typeof action === "object" && action !== null && "type" in action ? action : null;
}
// src/components/pause/shared/pause-events.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against PauseEventDetail). */
var PAUSE_FEATURE = defineFeature(PAUSE_EVENT, {
	menu: { id: oneOfAt()([
		"close",
		"stats",
		"report",
		"settings",
		"resume",
		"full-game-log",
		"rules-reference",
		"save-quit",
		"music",
		"watch-link",
		"show-hand",
		"guide-stop-tutorial",
		"guide-turn-guide-off",
		"manual-adjust",
		"concede",
		"concede-confirm-yes",
		"concede-confirm-cancel"
	]) },
	keyword: { id: ["string"] },
	moment: { id: ["string"] },
	"quick-toggle": {},
	quick: { id: ["string"] },
	table: { id: ["string"] },
	"card-size": { value: ["string"] },
	"guide-level": { value: ["string"] },
	guide: { id: ["string"] },
	result: { id: ["string"] },
	setting: {
		id: ["string"],
		value: ["string", "undefined"]
	}
});
// src/components/pause/shared/PauseElement.ts
/**
* The base of Pause's section elements: the relay turns what the generic controls raise (`mc-pressed` from an `@mc/ui`
* row, cell or card) into the one `mc-pause` event, and leaves a press it does not read to bubble. A section with an
* `mc-button` of its own says its press with `emit`.
*/
var PauseElement = class extends FeatureElement {
	feature = PAUSE_FEATURE;
	pressRelay = {
		detailOf: pauseDetailOf,
		keepUnknown: true
	};
};
// src/components/pause/mc-pause-header/mc-pause-header.styles.ts
var McPauseHeaderStyles = [
	BaseStyles,
	BlockStyles,
	PressSurfaceStyles,
	ScrollerStyles,
	PauseTypeStyles,
	i$1`
    :host {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      color: var(--mc-text-paper);
    }
    .titles {
      flex: 1;
      min-width: 0;
    }
    .title {
      margin: 0;
      font-family: var(--mc-font-display);
      font-weight: 400;
      font-size: 30px;
      line-height: 1.1;
      letter-spacing: 1px;
      text-transform: uppercase;
    }
    .status {
      margin-top: 4px;
      font-size: var(--mc-small-11, 11px);
      font-weight: 800;
      letter-spacing: 0.14em;
      line-height: 1.35;
      text-transform: uppercase;
      opacity: 0.75;
      overflow-wrap: anywhere;
    }
    .blind {
      margin: 6px 0 0;
      padding: 0;
      list-style: none;
      font-size: var(--mc-small-10, 10px);
      line-height: 1.35;
      opacity: 0.75;
    }
    .note {
      margin-top: 6px;
      font-size: var(--mc-small-11, 11px);
      line-height: 1.3;
      opacity: 0.75;
    }
    .ctl {
      position: relative;
      flex: none;
      width: 44px;
      height: 44px;
      --mc-button-size: 16px;
    }
    mc-button {
      width: 100%;
      height: 100%;
    }
    :host([mode="phone"]) {
      padding-bottom: 10px;
      border-bottom: 2px solid color-mix(in srgb, var(--mc-line-paper) 40%, transparent);
    }
    :host([mode="phone"]) .title {
      font-size: 26px;
    }
    /* A short screen (a phone held sideways): the title and status come closer. */
    @media (max-height: 480px) {
      .title {
        font-size: 22px;
      }
      .status {
        margin-top: 2px;
      }
    }
  `
];
// src/components/pause/mc-pause-header/McPauseHeader.ts
/**
* # Pause header
* "Paused", the status line (round, phase, seed, seat), a Civil War game's scenario sheet and the adjusted note. On the
* phone it ends in the boxed ✕ that closes Pause (a 44px press target, with the B glyph while a pad is in use).
*
* Focus stop: `close`.
*
* @element mc-pause-header
* @prop input - The header (`PauseHeaderInput`).
* @attr mode - wide | phone.
* @fires mc-pause - `{ type: "menu", id: "close" }` on a press on ✕.
*/
var McPauseHeader = class extends PauseElement {
	static styles = McPauseHeaderStyles;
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
		this.mode = "wide";
	}
	render() {
		const input = this.input;
		if (!input) return A;
		const close = input.close;
		return b`<div class="titles">
        <h1 class="title">${input.title}</h1>
        <div class="status">${input.status}</div>
        ${input.blind.length > 0 ? b`<ul class="blind">
                ${input.blind.map((line) => b`<li>${line}</li>`)}
              </ul>` : A}
        ${input.note ? b`<div class="note">${input.note}</div>` : A}
      </div>
      ${close ? b`<div class="ctl" style=${o({ "--mc-label-shift": `${glyphLabelShift(close.glyph)}px` })}>
              <mc-button
                kind="secondary"
                plain
                data-stop="close"
                .label=${close.label}
                @mc-press=${() => this.emit({
			type: "menu",
			id: "close"
		})}
              ></mc-button>
              <mc-glyph-hint .glyph=${close.glyph}></mc-glyph-hint>
            </div>` : A}`;
	}
};
// src/components/pause/mc-pause-header/mc-pause-header.ts
if (!customElements.get("mc-pause-header")) customElements.define("mc-pause-header", McPauseHeader);
// src/components/pause/mc-pause-log/mc-pause-log.styles.ts
var McPauseLogStyles = [
	BaseStyles,
	BlockStyles,
	PressSurfaceStyles,
	ScrollerStyles,
	PauseTypeStyles,
	i$1`
    :host {
      display: flex;
      flex-direction: column;
      min-height: 0;
      color: var(--mc-text-ink);
    }
    .head {
      flex: none;
      margin-bottom: 8px;
    }
    .title {
      margin: 0;
      font-family: var(--mc-font-display);
      font-weight: 400;
      font-size: 18px;
      letter-spacing: 1px;
      text-transform: uppercase;
    }
    .note {
      margin: 4px 0 0;
      font-size: var(--mc-small-9, 9px);
      line-height: 1.4;
      opacity: 0.75;
    }
    .frame {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
      background: var(--mc-fill-parchment);
      border: 2px solid var(--mc-line-ink);
    }
    .lines {
      flex: 1;
      min-height: 0;
      padding: 10px 8px 6px 12px;
    }
    .empty {
      margin: 0;
      font-size: var(--mc-small-10, 10px);
      opacity: 0.5;
    }
    .hint {
      flex: none;
      padding: 6px 12px 8px;
      font-size: var(--mc-small-9, 9px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.6;
      border-top: 1px solid color-mix(in srgb, var(--mc-line-ink) 25%, transparent);
    }
    /* A short screen: the pane scrolls as a whole, so the box keeps a readable height of its own. */
    @media (max-height: 520px) {
      :host {
        flex: none;
      }
      .frame {
        flex: none;
        height: 190px;
      }
    }
  `
];
// src/components/pause/mc-pause-log/McPauseLog.ts
/**
* # Pause log
* A heading over a parchment box of log lines, newest first, scrolling natively: "Jump to a moment" beside the Rules
* reference, or the Full game log taking the pane (with a note on how to go back). The lines Undo can get back to are
* outlined, marked ↶ and pressable (`mc-log-line`); a line under the box says which they are.
*
* @element mc-pause-log
* @prop input - The heading, the lines and the hint (`PauseLogInput`).
* @fires mc-pause - `{ type: "moment", id }` on a press on an undoable line.
*/
var McPauseLog = class extends PauseElement {
	static styles = McPauseLogStyles;
	static properties = { input: { attribute: false } };
	constructor() {
		super();
		this.input = null;
	}
	/** The box's scrolling lines, for the scene to read back to the top after a new open. */
	get scroller() {
		return this.renderRoot.querySelector(".lines");
	}
	render() {
		const input = this.input;
		if (!input) return A;
		return b`<header class="head">
        <h2 class="title">${input.title}</h2>
        ${input.note ? b`<p class="note">${input.note}</p>` : A}
      </header>
      <div class="frame">
        <div class="lines scroller">
          ${input.lines.length === 0 ? b`<p class="empty">${input.empty}</p>` : c(input.lines, (line) => line.id, (line) => b`<mc-log-line
                      .tag=${line.ref}
                      .text=${line.words}
                      .stop=${line.stop ?? ""}
                      .action=${line.stop ? {
			type: "moment",
			id: line.id
		} : null}
                    ></mc-log-line>`)}
        </div>
        <div class="hint">${input.hint}</div>
      </div>`;
	}
};
// src/components/pause/mc-pause-log/mc-pause-log.ts
if (!customElements.get("mc-pause-log")) customElements.define("mc-pause-log", McPauseLog);
// src/components/pause/mc-pause-menu/mc-pause-menu.styles.ts
var McPauseMenuStyles = [
	BaseStyles,
	BlockStyles,
	PressSurfaceStyles,
	ScrollerStyles,
	PauseTypeStyles,
	i$1`
    :host {
      display: flex;
      flex-direction: column;
      min-height: min-content;
      --mc-button-size: 18px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    /* Concede and the rest of the foot sit at the bottom when there is room, and follow the menu when there is not. */
    .foot {
      margin-top: auto;
      padding-top: 16px;
    }
    .item {
      position: relative;
      height: 48px;
    }
    .item.full {
      grid-column: 1 / -1;
    }
    mc-button {
      width: 100%;
      height: 100%;
    }
    /* The footer of the phone sheet: Resume over Save & quit and Concede side by side. */
    :host([mode="phone"]) .foot {
      margin-top: 0;
      padding-top: 0;
    }
    :host([mode="phone"]) .item {
      height: 44px;
    }
    :host([mode="phone"]) .item.primary {
      height: 52px;
    }
    :host([mode="phone"]) {
      --mc-button-size: 16px;
    }
    /* A short screen (a phone held sideways): smaller buttons, closer together, and the foot follows the menu. */
    @media (max-height: 480px) {
      :host {
        --mc-button-size: 15px;
      }
      .grid {
        gap: 6px;
      }
      .item {
        height: 38px;
      }
      :host([mode="wide"]) .item.full:not(.primary) {
        grid-column: auto;
      }
      :host([mode="wide"]) .foot .item.full {
        grid-column: 1 / -1;
      }
      .foot {
        padding-top: 6px;
      }
      :host([mode="phone"]) .grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
      :host([mode="phone"]) .item,
      :host([mode="phone"]) .item.primary {
        height: 44px;
      }
      :host([mode="phone"]) .item.full {
        grid-column: auto;
      }
    }
  `
];
// src/components/pause/mc-pause-menu/McPauseMenu.ts
/**
* # Pause menu
* The buttons of the ink menu column (wide) or the footer (phone): Resume, Full game log, Rules reference, Settings, Your
* stats, Save & quit, Music, Report, and the ones a game adds (a watch link, Show my hand, Stop tutorial, Manual adjust).
* Concede, and any other `foot` item, sits at the foot of the column when there is room and follows the rest when the
* screen is short, so no button ever draws over another: the page scrolls the column. Each button is a focus stop named by
* its id.
*
* @element mc-pause-menu
* @prop items - The buttons (`PauseMenuItem`).
* @attr mode - wide | phone.
* @fires mc-pause - `{ type: "menu", id }` on a press on a button.
*/
var McPauseMenu = class extends PauseElement {
	static styles = McPauseMenuStyles;
	static properties = {
		items: { attribute: false },
		mode: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.items = [];
		this.mode = "wide";
	}
	#button(item) {
		return b`<div
      class=${e({
			item: true,
			full: item.span === 2,
			primary: item.kind === "primary"
		})}
      style=${o({ "--mc-label-shift": `${glyphLabelShift(item.glyph)}px` })}
    >
      <mc-button
        kind=${item.kind}
        display
        ?selected=${item.selected ?? false}
        data-stop=${item.id}
        .label=${item.label}
        @mc-press=${() => this.emit({
			type: "menu",
			id: item.id
		})}
      ></mc-button>
      ${item.glyph ? b`<mc-glyph-hint .glyph=${item.glyph}></mc-glyph-hint>` : A}
    </div>`;
	}
	render() {
		const main = this.items.filter((item) => !item.foot);
		const foot = this.items.filter((item) => item.foot);
		return b`<div class="grid">
        ${c(main, (item) => item.id, (item) => this.#button(item))}
      </div>
      ${foot.length > 0 ? b`<div class="grid foot">
              ${c(foot, (item) => item.id, (item) => this.#button(item))}
            </div>` : A}`;
	}
};
// src/components/pause/mc-pause-menu/mc-pause-menu.ts
if (!customElements.get("mc-pause-menu")) customElements.define("mc-pause-menu", McPauseMenu);
// src/components/pause/mc-pause-quick/mc-pause-quick.styles.ts
var McPauseQuickStyles = [
	BaseStyles,
	BlockStyles,
	PressSurfaceStyles,
	ScrollerStyles,
	PauseTypeStyles,
	SearchLinkRowStyles,
	i$1`
    .line {
      display: flex;
      gap: 8px;
    }
    .line > * {
      flex: 1 1 0;
      min-width: 0;
    }
    .toggle {
      flex-grow: 1.35;
      min-height: 44px;
      --mc-button-size: 12px;
    }
    .rows {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 8px;
      margin-top: 8px;
    }
  `
];
// src/components/pause/mc-pause-quick/McPauseQuick.ts
/**
* # Pause quick reference
* The phone's Reference group: one toggle on a line it shares with the compact cells (Music, Report, Controls, a watch
* link), and under it, while open, the Reference rows in as many columns as fit.
*
* Focus stops: `quick-toggle`, then each row's own.
*
* @element mc-pause-quick
* @prop input - The toggle and the rows (`PauseQuickInput`).
* @fires mc-pause - `{ type: "quick-toggle" }`, or a row's own event.
*/
var McPauseQuick = class extends PauseElement {
	static styles = McPauseQuickStyles;
	static properties = { input: { attribute: false } };
	constructor() {
		super();
		this.input = null;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		const compact = input.rows.filter((row) => row.variant === "compact");
		const full = input.rows.filter((row) => row.variant !== "compact");
		return b`<div class="line">
        <mc-button
          class="toggle"
          kind="onInk"
          plain
          data-stop="quick-toggle"
          .label=${`${input.toggle.label} ${input.toggle.open ? "▾" : "▸"}`}
          ?selected=${false}
          @mc-press=${() => this.emit({ type: "quick-toggle" })}
        ></mc-button>
        ${c(compact, (row) => row.stop, (row) => searchLinkRow(row))}
      </div>
      ${full.length > 0 ? b`<div class="rows">
              ${c(full, (row) => row.stop, (row) => searchLinkRow(row))}
            </div>` : A}`;
	}
};
// src/components/pause/mc-pause-quick/mc-pause-quick.ts
if (!customElements.get("mc-pause-quick")) customElements.define("mc-pause-quick", McPauseQuick);
// src/components/pause/mc-pause-results/McPauseResults.ts
/**
* # Pause search results
* Pause's search answer: the feature-neutral `mc-search-results` list inside Pause's own relay, so a press on one of its rows
* (a Settings switch or choice that can be changed in place, a row that opens its page) is raised as `mc-pause`.
*
* @element mc-pause-results
* @prop input - The answer (`PauseResultsInput`).
* @fires mc-pause - `result` or `setting`.
*/
var McPauseResults = class extends PauseElement {
	static properties = { input: { attribute: false } };
	constructor() {
		super();
		this.input = null;
	}
	render() {
		return this.input ? b`<mc-search-results .input=${this.input}></mc-search-results>` : A;
	}
};
// src/components/pause/mc-pause-results/mc-pause-results.ts
if (!customElements.get("mc-pause-results")) customElements.define("mc-pause-results", McPauseResults);
// src/components/pause/mc-pause-rules/mc-pause-rules.styles.ts
var McPauseRulesStyles = [
	BaseStyles,
	BlockStyles,
	PressSurfaceStyles,
	ScrollerStyles,
	PauseTypeStyles,
	i$1`
    :host {
      display: flex;
      flex-direction: column;
      min-height: 0;
      color: var(--mc-text-ink);
    }
    .head {
      flex: none;
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 10px;
    }
    .title {
      margin: 0;
      font-family: var(--mc-font-display);
      font-weight: 400;
      font-size: 20px;
      letter-spacing: 1px;
      text-transform: uppercase;
    }
    .rule {
      flex: 1;
      height: 2px;
      background: color-mix(in srgb, var(--mc-line-ink) 30%, transparent);
    }
    .filtered {
      font-size: var(--mc-small-9, 9px);
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.75;
    }
    .grid {
      flex: 1;
      min-height: 0;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
      grid-auto-rows: min-content;
      align-content: start;
      gap: 12px;
      padding: 0 4px 4px 0;
    }
    .empty {
      margin: 0;
      font-size: var(--mc-small-10, 10px);
      line-height: 1.4;
      opacity: 0.5;
    }
    /* A short screen: the pane scrolls as a whole, so the grid shows every card. */
    @media (max-height: 520px) {
      .grid {
        overflow: visible;
        flex: none;
      }
    }
  `
];
// src/components/pause/mc-pause-rules/McPauseRules.ts
/**
* # Pause rules reference
* The paper pane's top section: "Rules reference" with what it is filtered to, over a grid of keyword and status cards for
* what is on the table right now. The grid takes the room the pane gives it and scrolls natively; on a short screen the
* pane itself scrolls and the grid grows to its cards.
*
* @element mc-pause-rules
* @prop input - The title, the filter line and the cards (`PauseRulesInput`).
* @fires mc-pause - `{ type: "keyword", id }` on a press on a card.
*/
var McPauseRules = class extends PauseElement {
	static styles = McPauseRulesStyles;
	static properties = { input: { attribute: false } };
	constructor() {
		super();
		this.input = null;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		return b`<header class="head">
        <h2 class="title">${input.title}</h2>
        <span class="rule"></span>
        <span class="filtered">${input.filtered}</span>
      </header>
      ${input.entries.length === 0 ? b`<p class="empty">${input.empty}</p>` : b`<div class="grid scroller">
              ${input.entries.map((entry) => b`<mc-keyword-card .keyword=${entry}></mc-keyword-card>`)}
            </div>`}`;
	}
};
// src/components/pause/mc-pause-rules/mc-pause-rules.ts
if (!customElements.get("mc-pause-rules")) customElements.define("mc-pause-rules", McPauseRules);
// src/components/pause/mc-pause-table/mc-pause-table.styles.ts
var McPauseTableStyles = [
	BaseStyles,
	BlockStyles,
	PressSurfaceStyles,
	ScrollerStyles,
	PauseTypeStyles,
	i$1`
    :host {
      color: var(--mc-text-paper);
    }
    mc-settings-list {
      --settings-choice-margin: 4px 0 8px;
    }
    .run {
      height: 44px;
      margin-bottom: 8px;
      --mc-button-size: 12px;
    }
    .run mc-button {
      width: 100%;
      height: 100%;
    }
  `
];
// src/components/pause/mc-pause-table/McPauseTable.ts
/**
* # Pause Table and Guide
* The phone's inline settings: "Stop tutorial" and "Turn guide off" during a guided run, then Table (the card size and a
* switch per quick setting), then Guide (the level as three tiles and a switch or door per row). Every row is a focus stop;
* a press raises `mc-pause`. The page scrolls it.
*
* Focus stops: `guide-stop-tutorial`, `guide-turn-guide-off`, `table:card-size:<size>`, `table:<row>`,
* `guide:guide-level:<level>`, `guide:<row>`.
*
* @element mc-pause-table
* @prop input - The groups (`PauseTableInput`).
* @fires mc-pause - `card-size`, `table`, `guide-level`, `guide`, or `{ type: "menu" }` for the guided run's buttons.
*/
var McPauseTable = class extends PauseElement {
	static styles = McPauseTableStyles;
	static properties = { input: { attribute: false } };
	constructor() {
		super();
		this.input = null;
	}
	#choice(choice, caption) {
		return {
			kind: "choice",
			id: choice.id,
			...caption ? { caption } : {},
			look: choice.look,
			options: choice.options
		};
	}
	#switch(r) {
		return {
			kind: "switch",
			id: r.id,
			stop: r.stop,
			title: r.title,
			detail: r.detail,
			state: r.state,
			on: r.on,
			unavailable: r.unavailable,
			action: r.action
		};
	}
	render() {
		const input = this.input;
		if (!input) return A;
		const rows = [
			...input.guideRun.map((button) => ({
				kind: "slot",
				id: `run:${button.id}`,
				name: button.id
			})),
			{
				kind: "heading",
				id: "heading:table",
				text: input.tableHeading
			},
			this.#choice(input.cardSize, input.cardSize.title),
			...input.rows.map((r) => this.#switch(r)),
			{
				kind: "heading",
				id: "heading:guide",
				text: input.guideHeading
			},
			...input.level ? [this.#choice(input.level)] : [],
			...input.guideRows.map((r) => this.#switch(r))
		];
		return b`<mc-settings-list .rows=${rows}>
      ${c(input.guideRun, (button) => button.id, (button) => b`<div class="run" slot=${button.id}>
            <mc-button
              kind="secondary"
              plain
              data-stop=${button.id}
              .label=${button.label}
              @mc-press=${() => this.emit({
			type: "menu",
			id: button.id
		})}
            ></mc-button>
          </div>`)}
    </mc-settings-list>`;
	}
};
// src/components/pause/mc-pause-table/mc-pause-table.ts
if (!customElements.get("mc-pause-table")) customElements.define("mc-pause-table", McPauseTable);
// src/views/pause/mc-pause-page/mc-pause-page.styles.ts
/**
* The sheet is centred in the page (the scrim is the scene's). Wide: the ink panel and the pane side by side, in the
* design's 1055 by 710 at most. Phone: one ink sheet that fills the screen. On a short screen (a phone held sideways,
* about 860 by 360) the margins and paddings tighten, the ink column scrolls, and the pane scrolls as a whole so its
* sections keep their own readable heights.
*/
var McPausePageStyles = [i$1`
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
`, i$1`
    :host {
      position: relative;
      display: block;
      width: 100%;
      height: 100%;
      overflow: hidden;
      color: var(--mc-text-paper);
      --margin: 24px;
    }
    .stage {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      padding: var(--margin);
    }
    .sheet {
      min-height: 0;
      min-width: 0;
    }
    .search {
      flex: none;
      height: 44px;
    }
    .body {
      min-height: 0;
    }

    /* Wide. */
    :host([mode="wide"]) .sheet {
      display: grid;
      grid-template-columns: minmax(260px, 305px) minmax(0, 1fr);
      gap: 16px;
      width: min(1055px, 100%);
      height: min(710px, 100%);
    }
    .left {
      display: flex;
      flex-direction: column;
      gap: 16px;
      min-height: 0;
      padding: 24px;
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      background-color: var(--mc-fill-ink);
      background-image: radial-gradient(
        circle,
        color-mix(in srgb, var(--mc-line-paper) 8%, transparent) 1px,
        transparent 1.5px
      );
      background-size: 8px 8px;
      border: 4px solid var(--mc-line-paper);
      box-shadow: 8px 8px 0 color-mix(in srgb, var(--mc-fill-ink) 50%, transparent);
    }
    .left mc-pause-header {
      flex: none;
    }
    .left mc-pause-menu {
      flex: 1 0 auto;
    }
    .right {
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-height: 0;
      padding: 24px;
      overflow: hidden;
      background-color: var(--mc-fill-paper);
      background-image: radial-gradient(
        circle,
        color-mix(in srgb, var(--mc-line-ink) 10%, transparent) 1px,
        transparent 1.5px
      );
      background-size: 6px 6px;
      color: var(--mc-text-ink);
      border: 4px solid var(--mc-line-ink);
      box-shadow: 8px 8px 0 color-mix(in srgb, var(--mc-fill-ink) 50%, transparent);
    }
    /* Searching: the pane turns ink, the ground the results are drawn for. */
    .right.ink {
      background-color: var(--mc-fill-ink);
      background-image: radial-gradient(
        circle,
        color-mix(in srgb, var(--mc-line-paper) 8%, transparent) 1px,
        transparent 1.5px
      );
      color: var(--mc-text-paper);
      border-color: var(--mc-line-paper);
    }
    :host([mode="wide"]) .body {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    :host([mode="wide"]) .body.scroller {
      display: block;
    }
    .rules {
      flex: 0 1 auto;
      max-height: 60%;
    }
    .log {
      flex: 1 1 0;
      min-height: 120px;
    }

    /* Phone: one ink sheet. */
    :host([mode="phone"]) {
      --margin: 8px;
    }
    :host([mode="phone"]) .sheet {
      display: flex;
      flex-direction: column;
      gap: 10px;
      width: min(100%, 640px);
      height: 100%;
      padding: 12px 14px;
      background-color: var(--mc-fill-ink);
      background-image: radial-gradient(
        circle,
        color-mix(in srgb, var(--mc-line-paper) 8%, transparent) 1px,
        transparent 1.5px
      );
      background-size: 8px 8px;
      border: 4px solid var(--mc-line-paper);
    }
    :host([mode="phone"]) .body {
      flex: 1;
    }
    :host([mode="phone"]) .log {
      height: 260px;
      color: var(--mc-text-ink);
    }
    :host([mode="phone"]) .sheet > mc-pause-header,
    :host([mode="phone"]) .sheet > mc-pause-menu {
      flex: none;
    }

    /* A short screen (a phone held sideways): tighter, the ink column scrolls, the pane scrolls as a whole. */
    @media (max-height: 520px) {
      :host {
        --margin: 8px;
      }
      :host([mode="wide"]) .sheet {
        gap: 10px;
      }
      .left {
        gap: 8px;
        padding: 10px 12px;
        border-width: 3px;
      }
      .right {
        gap: 8px;
        padding: 12px;
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
        border-width: 3px;
      }
      :host([mode="wide"]) .body,
      :host([mode="wide"]) .body.scroller {
        flex: none;
        overflow: visible;
      }
      .rules {
        flex: none;
        max-height: none;
      }
      .log {
        flex: none;
      }
      :host([mode="phone"]) .sheet {
        gap: 6px;
        padding: 8px 10px;
        border-width: 3px;
      }
    }
  `];
// src/views/pause/mc-pause-page/McPausePage.ts
/**
* # Pause
* The page: it only composes the sections and holds no state.
*
* Wide (desktop and tablet, both orientations): an ink panel on the left (the header over the menu column) beside a pane
* on the right: the search field, and under it either the Rules reference over "Jump to a moment", the Full game log, or,
* with something typed, the search results (the pane turns ink). Phone: one ink sheet: the header with its ✕, the search
* field, a body that scrolls (the results, or the Reference group over the Table and Guide groups or the log), and the
* footer. Layout is CSS: native scrolling, and on a short screen (a phone held sideways) the menu column scrolls and
* compacts, so no button is ever drawn over another. The Concede confirm covers the sheet while it is up.
*
* @element mc-pause-page
* @prop model - What the page shows (`PausePageModel`).
* @fires mc-pause - every section's event, as it bubbles.
* @fires mc-search - the search field's text (`McSearchDetail`).
* @fires mc-search-focus - the caret went into or left the search field.
*/
var McPausePage = class extends PauseElement {
	static styles = [ThemeStyles, McPausePageStyles];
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
	willUpdate() {
		this.mode = this.model?.mode ?? "wide";
	}
	/** The search field, for the scene (the caret, a pad's focus). */
	get searchField() {
		return this.renderRoot.querySelector("mc-search-field");
	}
	/** Reads the results and the groups again from their top (a new query, the Reference toggled). */
	resetScroll() {
		for (const scroller of this.renderRoot.querySelectorAll(".scroller")) scroller.scrollTop = 0;
	}
	#search(model) {
		const { value, placeholder, clearLabel } = model.search;
		return b`<mc-search-field
      class="search"
      data-stop="search"
      .value=${value}
      .placeholder=${placeholder}
      .clearLabel=${clearLabel}
      .debounce=${120}
    ></mc-search-field>`;
	}
	#wide(model) {
		const searching = model.searching;
		return b`<div class="sheet">
      <aside class="left">
        <mc-pause-header .input=${model.header} mode="wide"></mc-pause-header>
        <mc-pause-menu .items=${model.menu} mode="wide"></mc-pause-menu>
      </aside>
      <section class=${e({
			right: true,
			ink: searching
		})}>
        ${this.#search(model)}
        <div class=${e({
			body: true,
			scroller: searching
		})}>
          ${searching && model.results ? b`<mc-pause-results .input=${model.results}></mc-pause-results>` : model.logExpanded ? b`<mc-pause-log class="log" .input=${model.log}></mc-pause-log>` : b`<mc-pause-rules class="rules" .input=${model.rules}></mc-pause-rules>
                    <mc-pause-log class="log" .input=${model.log}></mc-pause-log>`}
        </div>
      </section>
    </div>`;
	}
	#phone(model) {
		return b`<div class="sheet">
      <mc-pause-header .input=${model.header} mode="phone"></mc-pause-header>
      ${this.#search(model)}
      <div class="body scroller">
        ${model.searching && model.results ? b`<mc-pause-results .input=${model.results}></mc-pause-results>` : b`<mc-pause-quick .input=${model.quick}></mc-pause-quick> ${model.logExpanded ? b`<mc-pause-log class="log" .input=${model.log}></mc-pause-log>` : b`<mc-pause-table .input=${model.table}></mc-pause-table>`}`}
      </div>
      <mc-pause-menu .items=${model.menu} mode="phone"></mc-pause-menu>
    </div>`;
	}
	/** The Concede confirm: `mc-confirm-prompt` in its ink tone, locked, its buttons' stops the ids Pause already uses. */
	#confirm(confirm) {
		const buttons = [{
			key: "concede-confirm-yes",
			label: confirm.yes,
			kind: "primary"
		}, {
			key: "concede-confirm-cancel",
			label: confirm.cancel,
			kind: "onInk"
		}];
		return b`<mc-confirm-prompt
      tone="ink"
      locked
      alert
      .width=${420}
      .label=${confirm.sentence}
      .body=${confirm.sentence}
      .buttons=${buttons}
      @mc-activate=${(event) => {
			event.stopPropagation();
			this.emit({
				type: "menu",
				id: event.detail.key
			});
		}}
    ></mc-confirm-prompt>`;
	}
	render() {
		const model = this.model;
		if (!model) return A;
		return b`<div class="stage" ?inert=${model.confirm !== null}>
        ${model.mode === "phone" ? this.#phone(model) : this.#wide(model)}
      </div>
      ${model.confirm ? this.#confirm(model.confirm) : A}`;
	}
};
// src/views/pause/mc-pause-page/mc-pause-page.ts
if (!customElements.get("mc-pause-page")) customElements.define("mc-pause-page", McPausePage);
var pauseModeOf = (width) => width < 700 ? "phone" : "wide";
/** The retained log's newest lines shown: a long game keeps hundreds, and the box scrolls through them. */
var LOG_LINES_SHOWN = 400;
var STATUS_TONES = /* @__PURE__ */ new Set([
	"stunned",
	"confused",
	"tough"
]);
function wideMenu(c) {
	const onInk = (id, label, span = 2, more = {}) => ({
		id,
		label,
		kind: "onInk",
		span,
		...more
	});
	return [
		{
			id: "resume",
			label: t$1("pause.resume"),
			kind: "primary",
			span: 2,
			...c.cancelGlyph ? { glyph: c.cancelGlyph } : {}
		},
		onInk("full-game-log", t$1("pause.fullGameLog"), 2, { selected: c.logExpanded }),
		onInk("rules-reference", t$1("pause.rulesReference")),
		onInk("settings", t$1("settings.title"), 1),
		onInk("stats", c.roomChat ? t$1("chat.open") : t$1("pause.yourStats"), 1),
		onInk("save-quit", c.quitLabel),
		onInk("music", t$1("pause.music"), 1),
		onInk("report", t$1("pause.report"), 1),
		...c.watchLinkLabel ? [onInk("watch-link", c.watchLinkLabel)] : [],
		...c.showHandLabel ? [onInk("show-hand", c.showHandLabel)] : [],
		...c.guidedRunActive ? [onInk("guide-stop-tutorial", t$1("pause.stopTutorial"), 1), onInk("guide-turn-guide-off", t$1("pause.turnGuideOff"), 1)] : [],
		...c.manualAdjustOn ? [onInk("manual-adjust", c.adjustLabel, 2, { foot: true })] : [],
		onInk("concede", t$1("pause.concede"), 2, { foot: true })
	];
}
function phoneFooter(c) {
	return [
		{
			id: "resume",
			label: t$1("pause.resume"),
			kind: "primary",
			span: 2
		},
		{
			id: "save-quit",
			label: c.quitLabel,
			kind: "onInk",
			span: 1
		},
		{
			id: "concede",
			label: t$1("pause.concede"),
			kind: "onInk",
			span: 1
		}
	];
}
function linkOf(row) {
	return {
		stop: `quick:${row.id}`,
		title: row.title,
		detail: row.unavailable ?? row.detail,
		variant: row.compact ? "compact" : "panel",
		...row.enabled ? {} : { disabled: true },
		action: {
			type: "quick",
			id: row.id
		}
	};
}
var switchState = (on, unavailable) => unavailable ? "—" : on ? t$1("settings.toggleOn") : t$1("settings.toggleOff");
function guideSwitch(row) {
	const unavailable = row.kind === "action" && row.unavailable !== void 0;
	return {
		id: `guide:${row.id}`,
		stop: `guide:${row.id}`,
		title: row.title,
		detail: guideRowDetailOf(row),
		state: unavailable ? "—" : row.kind === "toggle" ? switchState(row.on, false) : t$1("settings.open"),
		on: row.kind === "toggle" && row.on,
		unavailable,
		action: {
			type: "guide",
			id: row.id
		}
	};
}
function logOf(c) {
	return {
		title: c.logExpanded ? t$1("pause.fullGameLog") : t$1("pause.jump"),
		note: c.logExpanded ? t$1("pause.fullLogNote") : "",
		empty: t$1("pause.logEmpty"),
		hint: c.undoable.size > 0 ? t$1("pause.logUndoHint") : t$1("pause.logUndoNone"),
		lines: [...c.logLines].reverse().slice(0, LOG_LINES_SHOWN).map((line) => ({
			id: line.id,
			ref: line.ref,
			words: logLineWords(line),
			stop: c.undoable.has(line.id) ? `moment:${line.id}` : null
		}))
	};
}
/** The results rows, and the stop keys they draw in order. */
function resultsOf(c) {
	if (!c.searching) return null;
	if (c.results === null) return {
		input: {
			note: t$1("pause.searching"),
			groups: []
		},
		stops: []
	};
	const query = c.query.trim();
	const rowsById = new Map(c.settingRows.map((row) => [row.id, row]));
	const stops = [];
	const rowOf = (result) => {
		const { entry } = result;
		const target = entry.target;
		const setting = target.kind === "setting" ? rowsById.get(target.item) : void 0;
		if (setting && setting.control.kind === "toggle") {
			const unavailable = setting.control.unavailable !== void 0;
			stops.push(`result:${setting.id}`);
			return {
				kind: "switch",
				row: {
					id: `result:${setting.id}`,
					stop: `result:${setting.id}`,
					title: setting.title,
					detail: setting.detail,
					state: switchState(setting.control.on, unavailable),
					on: setting.control.on && !unavailable,
					unavailable,
					action: {
						type: "setting",
						id: setting.id
					}
				}
			};
		}
		if (setting && setting.control.kind === "choice") {
			const control = setting.control;
			return {
				kind: "choice",
				row: {
					id: setting.id,
					title: setting.title,
					detail: setting.detail,
					look: "cell",
					options: control.options.map((option) => {
						const stop = `result:${setting.id}:${option.value}`;
						stops.push(stop);
						return {
							stop,
							label: option.label,
							selected: control.selected === option.value,
							action: {
								type: "setting",
								id: setting.id,
								value: option.value
							}
						};
					})
				}
			};
		}
		stops.push(`result:${entry.id}`);
		return {
			kind: "link",
			row: {
				stop: `result:${entry.id}`,
				title: entry.title,
				detail: entry.detail,
				place: entry.place,
				variant: "result",
				titleRanges: result.titleRanges,
				detailRanges: result.detailRanges,
				action: {
					type: "result",
					id: entry.id
				}
			}
		};
	};
	const groups = groupPauseResults(c.results).map((group) => {
		const rows = group.results.map(rowOf);
		if (group.id === "rules") rows.push(rowOf({
			entry: {
				id: "pause-glossary-search",
				title: t$1("pause.glossarySearch", { query }),
				detail: t$1("pause.glossarySearchDetail"),
				place: t$1("pause.rulesReference"),
				target: {
					kind: "rules",
					tab: "glossary",
					query
				}
			},
			titleRanges: [],
			detailRanges: []
		}));
		return {
			id: group.id,
			title: group.title,
			rows
		};
	});
	return {
		input: {
			note: c.results.length === 0 ? t$1("pause.noMatch") : "",
			groups
		},
		stops
	};
}
/** The Pause page's model, and the focus route's order, from what the scene gathered. */
function composePause(c) {
	const phone = c.mode === "phone";
	const results = resultsOf(c);
	const quickRows = c.quickExpanded ? c.quickRows : c.quickRows.filter((row) => row.compact);
	const compactFirst = [...quickRows.filter((row) => row.compact), ...quickRows.filter((row) => !row.compact)];
	const levelRow = c.guideRows.find((row) => row.kind === "segmented");
	const afterLevel = c.guideRows.filter((row) => row.kind !== "segmented");
	const log = logOf(c);
	const momentIds = log.lines.filter((line) => line.stop !== null).map((line) => line.id);
	const model = {
		mode: c.mode,
		searching: c.searching,
		header: {
			title: t$1("pause.title"),
			status: c.hasGame ? c.status : t$1("pause.noGame"),
			blind: c.blindLines,
			note: !phone && c.adjusted ? t$1("pause.adjusted") : "",
			close: phone ? {
				label: "✕",
				...c.cancelGlyph ? { glyph: c.cancelGlyph } : {}
			} : null
		},
		menu: phone ? phoneFooter(c) : wideMenu(c),
		search: {
			value: c.query,
			placeholder: t$1("pause.searchPlaceholder"),
			clearLabel: t$1("pause.cancel")
		},
		results: results?.input ?? null,
		rules: {
			title: t$1("pause.rulesReference"),
			filtered: c.hasGame ? t$1("pause.filtered") : t$1("pause.filteredNone"),
			empty: c.hasGame ? t$1("pause.keywordsNone") : t$1("pause.keywordsNoGame"),
			entries: c.entries.map((entry) => {
				const card = entry.cardRefs[0];
				return {
					id: entry.id,
					term: entry.displayName,
					definition: entry.definition,
					tone: STATUS_TONES.has(entry.id) ? entry.id : "plain",
					tail: card ? {
						text: t$1("pause.onCard", { card: card.name }),
						cardId: card.cardId
					} : null
				};
			})
		},
		log,
		logExpanded: c.logExpanded,
		quick: {
			toggle: {
				label: t$1("pause.reference"),
				open: quickRows.some((row) => !row.compact)
			},
			rows: compactFirst.map(linkOf)
		},
		table: {
			guideRun: c.guidedRunActive ? [{
				id: "guide-stop-tutorial",
				label: t$1("pause.stopTutorial")
			}, {
				id: "guide-turn-guide-off",
				label: t$1("pause.turnGuideOff")
			}] : [],
			tableHeading: t$1("pause.table"),
			cardSize: {
				id: "card-size",
				title: c.cardSize.title,
				detail: "",
				look: "cell",
				options: c.cardSize.options.map((option) => ({
					stop: `table:card-size:${option.value}`,
					label: option.label,
					selected: c.cardSize.selected === option.value,
					action: {
						type: "card-size",
						value: option.value
					}
				}))
			},
			rows: c.tableRows.map((row) => ({
				id: `table:${row.id}`,
				stop: `table:${row.id}`,
				title: row.title,
				detail: row.unavailable ?? row.detail,
				state: switchState(row.on, row.unavailable !== void 0),
				on: row.on && row.unavailable === void 0,
				unavailable: row.unavailable !== void 0,
				action: {
					type: "table",
					id: row.id
				}
			})),
			guideHeading: t$1("pause.guide"),
			level: levelRow && levelRow.kind === "segmented" ? {
				id: "guide-level",
				title: "",
				detail: "",
				look: "tile",
				options: levelRow.options.map((option) => ({
					stop: `guide:guide-level:${option.value}`,
					label: option.label,
					detail: option.detail,
					selected: levelRow.selected === option.value,
					action: {
						type: "guide-level",
						value: option.value
					}
				}))
			} : null,
			guideRows: afterLevel.map(guideSwitch)
		},
		confirm: c.confirmingConcede ? {
			sentence: c.concedeSentence,
			yes: c.seatGame ? t$1("concede.seatConfirm") : t$1("pause.concedeYes"),
			cancel: t$1("pause.cancel")
		} : null
	};
	const searchResultIds = results ? { searchResultIds: results.stops } : {};
	return {
		model,
		order: phone ? pauseFocusOrder({
			...searchResultIds,
			kind: "phone",
			quickReferenceIds: compactFirst.map((row) => row.id),
			momentIds: c.logExpanded ? momentIds : [],
			tableRowIds: c.logExpanded ? [] : [...c.cardSize.options.map((option) => `card-size:${option.value}`), ...c.tableRows.map((row) => row.id)],
			guideRowIds: c.logExpanded ? [] : [...levelRow && levelRow.kind === "segmented" ? levelRow.options.map((option) => `guide-level:${option.value}`) : [], ...afterLevel.map((row) => row.id)],
			confirmingConcede: c.confirmingConcede,
			guidedRunActive: c.guidedRunActive && !c.logExpanded
		}) : pauseFocusOrder({
			...searchResultIds,
			kind: "wide",
			keywordIds: c.logExpanded ? [] : c.entries.map((entry) => entry.id),
			momentIds,
			confirmingConcede: c.confirmingConcede,
			guidedRunActive: c.guidedRunActive,
			watchLink: c.watchLinkLabel !== null,
			showHand: c.showHandLabel !== null
		})
	};
}
// src/scenes/seat-drop.ts
/** Leaves the seat and shows the room's game as a watch; the Title if the watch cannot open. */
async function leaveSeatForWatch(board) {
	const room = roomState();
	if (!handoverOn(room)) {
		goToScreen(board, SCENES.title, {});
		return;
	}
	board.holdForLeave?.();
	for (const id of room.mySeats) releaseSeat(id);
	const watched = await watchRoomGame();
	leaveSeatGame();
	if (!watched.ok) {
		goToScreen(board, SCENES.title, {});
		return;
	}
	try {
		await watchReplay(board, watched.host, SCENES.title);
	} catch {
		goToScreen(board, SCENES.title, {});
	}
}
// src/scenes/pause/pause-open-entry.ts
/** A press on a result with no control of its own: its page, on the spot it was found. */
function openSearchEntry(host, entry) {
	const target = entry.target;
	switch (target.kind) {
		case "setting": return host.launchOver(SCENES.settings, { focus: {
			item: target.item,
			tab: target.tab
		} });
		case "rules": return host.openRules({
			initialTab: target.tab,
			initialScope: "all",
			...target.query !== void 0 ? { initialQuery: target.query } : {}
		});
		case "unlocks": return host.launchOver(SCENES.unlocks, {
			...target.row !== void 0 ? { row: target.row } : {},
			...target.guideSection !== void 0 ? { guideSection: target.guideSection } : {}
		});
		case "saveData": return host.launchOver(SCENES.saveData, { row: target.row });
		case "controls": return host.launchOver(SCENES.controls, { tab: target.tab });
		case "stats":
			if (!host.isActive(SCENES.playerStats)) host.launch(SCENES.playerStats, {
				from: SCENES.pause,
				overlay: true,
				tab: target.tab
			});
			return;
		case "pause":
			if (target.id === "jumpLog") return host.toggleFullGameLog();
			return host.quick().find((row) => row.id === target.id)?.open?.();
	}
}
// src/view/scenario-card-list.ts
function scenarioCardListOf(game, encounterSets) {
	const setNames = new Map(encounterSets.map((set) => [set.id, set.name]));
	const namesBySet = /* @__PURE__ */ new Map();
	for (const card of Object.values(game.cardPool)) {
		if (!("encounterSetIds" in card)) continue;
		for (const setId of card.encounterSetIds) {
			const names = namesBySet.get(setId) ?? /* @__PURE__ */ new Set();
			names.add(card.name);
			namesBySet.set(setId, names);
		}
	}
	return [...namesBySet.entries()].map(([setId, names]) => ({
		setId,
		setName: setNames.get(setId) ?? setId,
		cardNames: [...names].sort()
	})).sort((a, b) => a.setName.localeCompare(b.setName));
}
// src/scenes/pause/pause-quick-rows.ts
/** Other words a player might search Pause's Reference rows by. Searched, never drawn. */
var REFERENCE_KEYWORDS = {
	villainPhase: [
		"villain turn",
		"steps",
		"order",
		"phase"
	],
	glossary: [
		"keywords",
		"terms",
		"definitions",
		"status"
	],
	cardList: [
		"encounter sets",
		"cards",
		"scenario",
		"modular"
	],
	jumpLog: [
		"history",
		"log",
		"undo",
		"rewind",
		"jump to a moment",
		"what happened"
	],
	settings: [
		"options",
		"preferences",
		"all settings"
	],
	stats: [
		"record",
		"wins",
		"losses",
		"win rate"
	],
	manualAdjust: [
		"fix",
		"edit",
		"change",
		"override",
		"health",
		"threat",
		"counters",
		"bug",
		"misclick"
	],
	music: [
		"songs",
		"soundtrack",
		"jukebox",
		"player"
	],
	report: [
		"bug",
		"feedback",
		"issue",
		"wrong ruling",
		"problem"
	],
	controls: [
		"controller",
		"gamepad",
		"keyboard",
		"shortcuts",
		"buttons"
	]
};
/** The phone's Reference rows: wide mode's menu links straight to Rules reference and Settings instead. */
function quickEntriesOf(host, game) {
	const glossaryCount = game ? rulesGlossaryOf(game, gameDeps()).length : 0;
	const cardListSetCount = game ? scenarioCardListOf(game, gameEncounterSets()).length : 0;
	const chat = host.roomChat();
	const showHand = host.showHandLabel();
	return [
		{
			id: "villainPhase",
			title: t$1("pause.q.villainPhase.title"),
			detail: t$1("pause.q.villainPhase.detail"),
			open: () => host.openRules({ initialTab: "villainPhase" })
		},
		{
			id: "glossary",
			title: t$1("pause.q.glossary.title"),
			detail: game ? tPlural("pause.q.glossary.count", glossaryCount) : t$1("pause.noGame"),
			open: () => host.openRules({ initialTab: "glossary" })
		},
		{
			id: "cardList",
			title: t$1("pause.q.cardList.title"),
			detail: game ? tPlural("pause.q.cardList.count", cardListSetCount) : t$1("pause.noGame"),
			open: () => host.openRules({ initialTab: "cardList" })
		},
		{
			id: "jumpLog",
			title: t$1("pause.q.log.title"),
			detail: host.logExpanded() ? t$1("pause.q.log.shown") : t$1("pause.q.log.detail"),
			open: () => host.toggleFullGameLog()
		},
		{
			id: "settings",
			title: t$1("pause.q.settings.title"),
			detail: t$1("pause.q.settings.detail"),
			open: () => host.launchOver(SCENES.settings, {})
		},
		{
			id: "stats",
			title: chat ? t$1("chat.title") : t$1("pause.yourStats"),
			detail: chat ? t$1("chat.pauseDetail") : t$1("pause.q.stats.detail"),
			open: () => chat ? host.openChat() : host.openStats()
		},
		...host.manualAdjustOn() ? [{
			id: "manualAdjust",
			title: host.adjustLabel(),
			detail: host.seatGame() ? t$1("ask.changeDetail") : t$1("pause.q.adjust.detail"),
			open: () => host.openManualAdjust()
		}] : [],
		{
			id: "music",
			title: t$1("pause.music"),
			detail: t$1("pause.q.music.detail"),
			compact: true,
			open: () => host.openLauncher(SCENES.musicPlayer)
		},
		{
			id: "report",
			title: t$1("pause.report"),
			detail: t$1("pause.q.report.detail"),
			compact: true,
			open: () => host.openLauncher(SCENES.reportIssue)
		},
		...host.watchLinkShown() ? [{
			id: "watch-link",
			title: watchLinkLabelOf(host.linkCopied(), true),
			detail: t$1("live.copyLink"),
			compact: true,
			open: () => host.copyWatchLink()
		}] : [],
		...showHand ? [{
			id: "show-hand",
			title: showHand,
			detail: showHand,
			open: () => host.flipShowHand()
		}] : [],
		...detectPlatform() !== "capacitor" || padAvailable() ? [{
			id: "controls",
			title: t$1("pause.q.controls.title"),
			detail: t$1("pause.q.controls.detail"),
			compact: true,
			open: () => host.launch(SCENES.controls)
		}] : []
	];
}
/** The rows as the page's context wants them. */
var quickRowsOf = (entries) => entries.map(({ open, ...row }) => ({
	...row,
	enabled: open !== void 0
}));
// src/scenes/pause/pause-room.ts
/** This device plays a room's game from a seat (a guest): Pause leaves instead of saving, and Concede leaves the seat. */
var seatGame = () => activeSeat() !== null;
/** Manual adjust is offered when Settings allows it and the game is not a strict lobby room's (`view/room-strict.ts`). */
function manualAdjustOn() {
	if (seatGame()) return askAllowedOf("adjust", roomState().settings);
	return roomCheatsOf(appSession().settings, appSession().store.state.config).manualAdjust;
}
/** The room's chat is on in this room game: Pause has a Chat entry (the stats' place) (#881). */
function roomChatShown() {
	const room = roomState();
	return inRoomGame(room) && roomChatOn(room);
}
/** What the Concede confirm says: a guest's Concede is leaving the seat, not ending the game. */
function concedeSentenceOf() {
	if (!seatGame()) return t$1("pause.concedeSentence");
	return handoverOn(roomState()) ? `${t$1("concede.seatTitle")} ${t$1("concede.seatBody")}` : `${t$1("concede.seatTitle")} ${t$1("concede.seatStays")}`;
}
/** The "Show my hand" control's words in a room game, else null (single player, offline, every hand already open, no seat). */
function showHandLabelOf(short) {
	const toggle = showHandToggleOf(roomState());
	if (!toggle) return null;
	const key = toggle.on ? "room.showHand.hide" : "room.showHand.show";
	return t$1(short ? `${key}Short` : key);
}
/** Flips the hands this device may show; the room echoes the new lobby state, which redraws Pause. */
function flipShowHand() {
	const toggle = showHandToggleOf(roomState());
	if (toggle) for (const seat of toggle.seats) setSeatShowsHand(seat, !toggle.on);
}
/** A change to the room's hand sharing or seats, as a string, so Pause redraws only when it matters. */
var showHandKey = () => JSON.stringify(showHandToggleOf(roomState()));
// src/scenes/pause/pause-settings-actions.ts
/** The rows whose change the music player has to hear about. */
var MUSIC_ROW_IDS = /* @__PURE__ */ new Set([
	"sound",
	"music-shuffle",
	"music-volume",
	"effects-volume"
]);
function land(host, row, before, next) {
	if (next.settings !== before.settings) {
		if (row.id === "sharper-text") applyTextResolution(next.settings);
		if (MUSIC_ROW_IDS.has(row.id)) appSession().music?.syncSettings(next.settings);
		appSession().settings = next.settings;
		applyEarnedItems();
		if (row.id === "effects-volume") appSession().music?.playEffect("basic-attack");
		if (row.id.startsWith("achievement-popup-")) host.scene.scene.get(SCENES.achievementToast)?.preview();
	}
	if (next.guide !== before.guide) setGuidePrefs(next.guide);
	else host.refresh();
}
/** A press on a Settings toggle (no `value`) or one of a choice's options, found by the search. */
function applySetting(host, row, value) {
	if (!row.apply) return;
	const before = {
		settings: appSession().settings,
		guide: guidePrefs()
	};
	const next = row.apply(before, value, drawnDensity());
	const warning = cheatUnlockWarningOf(before.settings, next.settings);
	if (warning) {
		askToConfirm(host.scene, warning.title, warning.sentence, warning.confirmLabel, () => {
			if (!host.leaving()) land(host, row, before, next);
		});
		return;
	}
	land(host, row, before, next);
}
/** A press on a Table row's switch (phone). */
function toggleTableRow(host, id) {
	const next = nextSettingsAfterToggle(appSession().settings, id, drawnDensity());
	if (id === "sharper-text") applyTextResolution(next);
	if (id === "sound" || id === "music-shuffle") appSession().music?.syncSettings(next);
	appSession().settings = next;
	host.refresh();
}
/** A press on a Guide row: a switch flips, "Play the tutorial" is for the scene (`onTutorial`), the rest has no target yet. */
function activateGuideRow(host, row, onTutorial) {
	if (!row || row.kind === "segmented") return;
	if (row.kind === "action") {
		if (row.id === "play-tutorial") onTutorial();
		return;
	}
	setGuidePrefs(nextGuidePrefsAfterRow(guidePrefs(), row.id));
	host.refresh();
}
// src/scenes/pause/pause-search-host.ts
/** The Settings rows this device shows and Pause can find, as they read now. */
function settingRowsOf() {
	const settings = appSession().settings;
	return pauseSettingRowsOf(settings, guidePrefs(), {
		powerSaving: powerSavingOn(),
		mixer: followsWindowsMixer(),
		promoShown: heroPromoShown(earnedPromoSets(), settings.promoArtOn),
		earned: earnedItems()
	});
}
/** Pause's own Reference rows, as search entries. */
function referenceEntriesOf(entries) {
	return entries.map((row) => ({
		id: `pause:${row.id}`,
		title: row.title,
		detail: row.detail,
		place: t$1("pause.place"),
		target: {
			kind: "pause",
			id: row.id
		},
		...REFERENCE_KEYWORDS[row.id] ? { keywords: REFERENCE_KEYWORDS[row.id] } : {}
	}));
}
/** What Settings' search worker indexes, with Pause's Settings rows and Reference rows, as they read now. */
function searchIndexInputOf(game, quick) {
	const { width, height } = game.scale.gameSize;
	const settings = appSession().settings;
	const { progress, prefs, devUnlockAll, achievementPoints } = unlocks();
	return {
		tabs: settingsTabsFor(game, width, height, settings, guideRowInfoOf(guidePrefs())),
		rows: [...settingsDeviceRowsFor(game, width, height, settings), ...settingRowsOf().map((row) => [row.id, {
			title: row.title,
			detail: row.detail
		}])],
		settings,
		pad: inputDevice().pad,
		unlocks: {
			progress,
			prefs,
			devUnlockAll,
			achievementPoints
		},
		globalConsent: readConsent(),
		controls: controlsShown(),
		language: artLanguageNow(),
		extra: referenceEntriesOf(quick)
	};
}
// src/scenes/pause/pause-actions.ts
/**
* What Pause's buttons, rows and search results do: the scene's state that a press changes (the log open, the Reference
* rows open, the Concede confirm, "Link copied") and the screens it opens, leaves or closes. `scenes/pause.ts` mounts the
* page and draws its model; this answers the page's `mc-pause` events.
*/
/** The overlays Save & quit and Play the tutorial close before they leave the game. */
var LEAVE_OVERLAYS = [
	SCENES.rules,
	SCENES.settings,
	SCENES.playerStats,
	SCENES.manualAdjust,
	SCENES.controls,
	SCENES.choice,
	SCENES.inspect,
	SCENES.villainPhase
];
var PauseActions = class {
	/** Wide: "Full game log" swaps the Rules reference for the fuller retained log. Phone: the "Game log" row swaps the Table/Guide group. */
	logExpanded = false;
	/** Phone: the rows under the Reference toggle are open. */
	quickExpanded = false;
	confirmingConcede = false;
	/** "Link copied" shows on the watch link item for a moment after a copy (#876). */
	linkCopied = false;
	/** The results read from their top on the next draw (a new query, the Reference toggled). */
	fromTop = false;
	/** What the last draw showed, for the events that name a row by id. */
	quick = [];
	entries = [];
	guideRows = [];
	#api;
	constructor(api) {
		this.#api = api;
		this.#settingsHost = {
			scene: api.scene,
			leaving: () => api.motion.leaving,
			refresh: () => {
				api.search()?.reindex();
				api.draw();
			}
		};
	}
	get #scenes() {
		return this.#api.scene.scene;
	}
	/** What the Reference rows and search results ask of Pause. */
	quickHost = {
		openRules: (data) => this.#openRules(data),
		toggleFullGameLog: () => this.toggleFullGameLog(),
		launchOver: (key, data) => this.#launchOver(key, data),
		launch: (key, data) => this.#scenes.launch(key, data),
		isActive: (key) => this.#scenes.isActive(key),
		quick: () => this.quick,
		logExpanded: () => this.logExpanded,
		roomChat: () => roomChatShown(),
		openChat: () => this.#openChat(),
		openStats: () => this.#openStats(),
		manualAdjustOn: () => manualAdjustOn(),
		seatGame: () => seatGame(),
		adjustLabel: () => seatGame() ? t$1("ask.change") : t$1("pause.manualAdjust"),
		openManualAdjust: () => this.#openManualAdjust(),
		openLauncher: (key) => this.#openLauncher(key),
		watchLinkShown: () => pauseWatchLinkOf(liveStatus()) !== null,
		linkCopied: () => this.linkCopied,
		copyWatchLink: () => this.#copyWatchLink(),
		showHandLabel: () => showHandLabelOf(false),
		flipShowHand: () => flipShowHand()
	};
	#settingsHost;
	/** The page said something (a tap, or the focus route's click on a stop). */
	heard(detail) {
		if (this.#api.motion.leaving) return;
		switch (detail.type) {
			case "menu": return this.#menu(detail.id);
			case "keyword": {
				const entry = this.entries.find((candidate) => candidate.id === detail.id);
				return this.#openRules({
					initialTab: "glossary",
					...entry ? { initialQuery: entry.displayName } : {}
				});
			}
			case "moment": {
				const target = this.#boardScene()?.undoMoments().get(detail.id);
				if (target !== void 0) this.#undoTo(target);
				return;
			}
			case "quick-toggle":
				this.quickExpanded = !this.#api.quickOpen();
				this.fromTop = true;
				return this.#api.draw();
			case "quick": return this.quick.find((row) => row.id === detail.id)?.open?.();
			case "table": return toggleTableRow(this.#settingsHost, detail.id);
			case "card-size":
				appSession().settings = nextSettingsAfterCardSize(appSession().settings, detail.value);
				return this.#api.draw();
			case "guide-level":
				setGuidePrefs(nextGuidePrefsAfterRow(guidePrefs(), "guide-level", detail.value));
				return this.#api.draw();
			case "guide": return activateGuideRow(this.#settingsHost, this.guideRows.find((row) => row.id === detail.id), () => this.#leaveTo(() => this.#scenes.start(SCENES.howToWin, {}), false));
			case "result": return this.#openResult(detail.id);
			case "setting": {
				const row = settingRowsOf().find((candidate) => candidate.id === detail.id);
				if (row) applySetting(this.#settingsHost, row, detail.value);
				return;
			}
		}
	}
	#menu(id) {
		switch (id) {
			case "close":
			case "resume": return this.resume();
			case "full-game-log": return this.toggleFullGameLog();
			case "rules-reference": return this.#openRules({ initialTab: "glossary" });
			case "settings": return this.#launchOver(SCENES.settings, {});
			case "stats": return roomChatShown() ? this.#openChat() : this.#openStats();
			case "save-quit": return this.#leaveTo(() => this.#scenes.start(SCENES.title, {}), true);
			case "music": return this.#openLauncher(SCENES.musicPlayer);
			case "report": return this.#openLauncher(SCENES.reportIssue);
			case "watch-link": return this.#copyWatchLink();
			case "show-hand": return flipShowHand();
			case "guide-stop-tutorial":
				this.#boardScene()?.stopGuide();
				return this.#api.draw();
			case "guide-turn-guide-off":
				setGuidePrefs(withLevel(guidePrefs(), "off"));
				this.#boardScene()?.stopGuide();
				return this.#api.draw();
			case "manual-adjust": return this.#openManualAdjust();
			case "concede": return this.setConfirmingConcede(true);
			case "concede-confirm-yes":
				this.#onConcedeConfirmed();
				return;
			case "concede-confirm-cancel": return this.setConfirmingConcede(false);
		}
	}
	resume() {
		this.#api.motion.exit(this.#api.scene, () => this.#scenes.stop());
	}
	setConfirmingConcede(value) {
		const { game, perspectiveId } = appSession().store.state;
		if (value && perspectiveId && concedeRouteOf(game, seatGame()) === "sheet") {
			this.#openLauncher(SCENES.competitiveConcede);
			return;
		}
		this.confirmingConcede = value;
		this.#api.draw();
	}
	toggleFullGameLog() {
		const search = this.#api.search();
		if (search?.searching) {
			this.#api.page()?.searchField?.restoreValue("");
			search.setQuery("");
			this.logExpanded = true;
		} else this.logExpanded = !this.logExpanded;
		this.#api.draw();
	}
	#openRules(data) {
		this.#scenes.launch(SCENES.rules, data);
	}
	#openLauncher(key) {
		if (!this.#scenes.isActive(key)) this.#scenes.launch(key);
	}
	/** The live Board scene, when one is running underneath. */
	#boardScene() {
		return this.#scenes.isActive(SCENES.board) ? this.#scenes.get(SCENES.board) : null;
	}
	guidedRunActive() {
		return this.#boardScene()?.guidedRunActive() ?? false;
	}
	undoable() {
		return this.#boardScene()?.undoMoments() ?? /* @__PURE__ */ new Map();
	}
	/** Manual adjust, over this sheet (#791): Done there closes it and Pause takes input again. */
	#openManualAdjust() {
		if (!manualAdjustOn() || this.#scenes.isActive(SCENES.manualAdjust)) return;
		if (seatGame()) return this.#openLauncher(SCENES.roomAsk);
		this.#scenes.launch(SCENES.manualAdjust, { from: SCENES.pause });
	}
	#openChat() {
		if (!this.#scenes.isActive(SCENES.roomChat)) this.#launchOver(SCENES.roomChat, {});
	}
	/** Your stats, over this sheet: Back there closes it and Pause takes input again. */
	#openStats() {
		if (!this.#scenes.isActive(SCENES.playerStats)) this.#scenes.launch(SCENES.playerStats, {
			from: SCENES.pause,
			overlay: true
		});
	}
	/**
	* Leaves the running game: fades this sheet, stops every overlay and the Board, then `next` (Title for Save & quit, How
	* to win for the tutorial). Saves are continuous (every command is written as it lands), so quitting has nothing to
	* flush. `scene.start` stops this scene as part of starting the next one.
	*/
	#leaveTo(next, withAdjust) {
		this.#api.motion.exit(this.#api.scene, () => {
			for (const overlay of withAdjust ? LEAVE_OVERLAYS : LEAVE_OVERLAYS.filter((key) => key !== SCENES.manualAdjust)) if (this.#scenes.isActive(overlay) || this.#scenes.isSleeping(overlay)) this.#scenes.stop(overlay);
			if (this.#scenes.isActive(SCENES.board)) this.#scenes.stop(SCENES.board);
			next();
		});
	}
	async #onConcedeConfirmed() {
		if (seatGame()) {
			const board = this.#boardScene();
			this.setConfirmingConcede(false);
			this.resume();
			if (board) leaveSeatForWatch(board);
			return;
		}
		const { store } = appSession();
		const playerId = store.state.perspectiveId;
		const conceded = playerId ? await store.dispatch({
			type: "concede",
			playerId
		}) : false;
		this.setConfirmingConcede(false);
		if (conceded) this.resume();
	}
	/** Copies the live room's watch link; the item says "Link copied" for a moment after (#876). */
	#copyWatchLink() {
		const url = pauseWatchLinkOf(liveStatus());
		if (!url) return;
		const scene = this.#api.scene;
		copyWatchLink(url).then((ok) => {
			if (!ok || !scene.sys.isActive()) return;
			this.linkCopied = true;
			this.#api.draw();
			scene.time.delayedCall(2500, () => {
				this.linkCopied = false;
				if (scene.sys.isActive()) this.#api.draw();
			});
		});
	}
	/** Opens `key` over this sheet, which takes no input until it closes (its panel sits over this one's rows). */
	#launchOver(key, data) {
		const scene = this.#api.scene;
		if (this.#scenes.isActive(key)) return;
		scene.input.enabled = false;
		this.#scenes.launch(key, data);
		this.#scenes.moveAbove(this.#scenes.key, key);
		this.#scenes.get(key).events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			scene.input.enabled = true;
			if (!scene.sys.isActive()) return;
			this.#api.search()?.reindex();
			this.#api.draw();
		});
	}
	async #undoTo(target) {
		if (await this.#boardScene()?.undoTo(target)) this.resume();
	}
	/** A press on a result with no control of its own: its page, on the spot it was found. */
	#openResult(id) {
		const search = this.#api.search();
		this.#api.page()?.searchField?.blurInput();
		if (id === "pause-glossary-search") return this.#openRules({
			initialTab: "glossary",
			initialScope: "all",
			initialQuery: (search?.query ?? "").trim()
		});
		const entry = search?.results?.find((result) => result.entry.id === id)?.entry;
		if (entry) openSearchEntry(this.quickHost, entry);
	}
};
// src/view/pause-model.ts
/**
* The Pause menu's lines for a built or rolled (not blind) Civil War game: "Custom Civil War" or "Random Civil
* War", the two stages and the sets by name, one to a line. Empty for a leader as printed and for every other scenario.
*/
function buildSheetLines(config, names) {
	if (!config || config.blind) return [];
	const kind = civilWarKindOf(config);
	if (kind !== "custom" && kind !== "random") return [];
	const [stage1, stage2] = config.mainSchemeStageIds ?? [];
	return [
		`${kind === "random" ? "Random" : "Custom"} Civil War`,
		...stage1 ? [`Stage 1: ${names.stage(stage1)}`] : [],
		...stage2 ? [`Stage 2: ${names.stage(stage2)}`] : [],
		"Modular sets:",
		...(config.modularSetIds ?? []).map((id) => `· ${names.set(id)}`)
	];
}
/**
* The printed names the blind sheet prints for a Civil War game: a main scheme stage by the id of its printed B face
* (from the scenario's offer), a modular set by its id (from `setNames`). An id nobody knows prints as itself.
*/
function blindSheetNamesOf(offer, setNames) {
	const stages = /* @__PURE__ */ new Map();
	for (const row of offer?.mainSchemeStages?.stages ?? []) for (const o of row.options) stages.set(o.printedCardId, o.name);
	return {
		stage: (printedCardId) => stages.get(printedCardId) ?? printedCardId,
		set: (setId) => setNames.get(setId) ?? setId
	};
}
/**
* Mirrors `board-model.ts`'s own `phaseOf` switch, worded for a status line rather
* than a step label. A concession reads as one, never as a defeat (`conceded.test.ts`).
*/
function phaseLabelOf(state, config) {
	if (state.outcome) return seatResultLabel(seatResultOf(state.outcome, state.teams, config?.localSeats));
	switch (state.step.phase) {
		case "setup": return t$1("pause.phase.setup");
		case "player": return t$1("pause.phase.player");
		case "villain": return t$1("pause.phase.villain");
		default: return t$1("pause.phase.over");
	}
}
/** " · Seed 54472" for the end of a status line, or nothing when the game has no seed on hand. */
var seedSuffixOf = (status) => status.seed === null ? "" : ` · ${t$1("pause.seed", { seed: status.seed })}`;
/** " · Adjusted: not counted toward stats" for the end of a status line of a game stepped outside the rules; else nothing. */
var adjustedSuffixOf = (status) => status.adjusted ? ` · ${t$1("pause.adjusted")}` : "";
function pauseStatusOf(game, perspectiveId, config, scenarios, blindNames, adjusted = false) {
	const reveal = blindNames ? blindRevealOf(config, game) : null;
	const scenario = config ? scenarios.find((candidate) => candidate.id === config.scenarioId) : void 0;
	return {
		scenarioName: (config && describeCivilWar(config)) ?? scenario?.name ?? config?.scenarioId ?? "This game",
		difficultyLabel: difficultyLabelOf(config ?? null) ?? "—",
		round: game.round,
		phaseLabel: phaseLabelOf(game, config ?? null),
		seatLabel: playerName(game, perspectiveId),
		seed: config?.seed ?? null,
		adjusted,
		...reveal && blindNames ? { blindSheet: blindSheetLines(reveal, blindNames, config?.mainSchemeStageIds?.[0] ?? null) } : {},
		...blindNames && buildSheetLines(config, blindNames).length > 0 ? { buildSheet: buildSheetLines(config, blindNames) } : {}
	};
}
// src/scenes/pause/pause-status.ts
/**
* A Civil War game played blind (docs/phase7-wave10-client.md 2.6): the stage pair and the modular sets as they stand,
* hidden pieces worded and counted; a built or rolled game (not blind) lists its stages and sets. Empty for every
* other game, and for a leader as printed.
*/
function blindSheetOf(game, perspectiveId, config) {
	if (!config) return [];
	let offer = null;
	try {
		offer = playableScenarioOffer(config.scenarioId);
	} catch {
		offer = null;
	}
	const setNames = new Map(gameEncounterSets().map((set) => [set.id, set.name]));
	const status = pauseStatusOf(game, perspectiveId, config, gameScenarios(), blindSheetNamesOf(offer, setNames), appSession().store.state.adjusted);
	return status.blindSheet ?? status.buildSheet ?? [];
}
/** The phone header's full line: scenario · difficulty · round · phase · seat (and the seed, and the adjusted note). */
function statusLineOf(game, perspectiveId, config) {
	const s = pauseStatusOf(game, perspectiveId, config, gameScenarios(), void 0, appSession().store.state.adjusted);
	return `${s.scenarioName} · ${s.difficultyLabel} · ${t$1("pause.round", { round: s.round })} · ${s.phaseLabel} · ${s.seatLabel}${seedSuffixOf(s)}${adjustedSuffixOf(s)}`;
}
/**
* D13's own shorter read ("Round 3 · player phase · your turn"): the wide menu is a narrow column, so it drops the
* scenario and difficulty the board's own chrome underneath still shows.
*/
function wideStatusLineOf(game, perspectiveId, config) {
	const s = pauseStatusOf(game, perspectiveId, config, gameScenarios(), void 0, appSession().store.state.adjusted);
	return `${t$1("pause.round", { round: s.round })} · ${s.phaseLabel.toLowerCase()}${seedSuffixOf(s)} · ${s.seatLabel}`;
}
// src/scenes/pause.ts
/**
* Pause (docs/phase4-screen-gaps.md §3 "W4"; owner decision 2026-09-18 — see `view/pause-model.ts`'s own header).
*
* The whole screen is one page element, `mc-pause-page` (`views/pause/`), made of section elements
* (`components/pause/`): wide (desktop and tablet, both orientations) an ink menu beside a pane (the search field over the
* Rules reference and "Jump to a moment", the Full game log, or the search results), phone one ink sheet (header with ✕,
* search, the Reference and Table/Guide groups or the log, footer). This scene only mounts it, hands it a model
* (`scenes/pause/pause-compose.ts`, from the live game, the settings and the room) and lets `PauseActions`
* (`scenes/pause/pause-actions.ts`) answer its `mc-pause` events. It keeps the scrim and press shield, the entrance and
* exit, the focus route (the page's `data-stop` parts, read by `dom/element-stops.ts`), the card hover popover for the
* keyword cards' card names, and Settings' search worker.
*
* Launched over the Board by its own MENU/≡ chrome button, or by Escape when nothing else owns it (`scenes/board.ts`). The
* board keeps running underneath, like every other overlay.
*/
/** The pages that open over Pause and own the input while they are up (and the Board's own warnings). */
var COVERING_SCENES = [
	SCENES.rules,
	SCENES.settings,
	SCENES.playerStats,
	SCENES.manualAdjust,
	SCENES.endTurnConfirm,
	SCENES.controls,
	SCENES.unlocks,
	SCENES.saveData,
	SCENES.inspect
];
var PauseOverlay = class extends __webpack_exports__default.Scene {
	#render = new SceneRender(() => sceneOpen(this));
	#page = null;
	#scrim = null;
	#shield = null;
	#route = null;
	#cards = null;
	#hover = null;
	#glyphs;
	#motion = new OverlayMotion();
	#actions;
	/** The caret is in the search field: the focus route stands aside. */
	#typing = false;
	#searchClient = null;
	#search = null;
	/** What the last draw showed: the route's order and the Reference toggle's state. */
	#composed = null;
	constructor() {
		super(SCENES.pause);
	}
	create() {
		this.#render.reopen();
		this.#motion = new OverlayMotion();
		this.#typing = false;
		this.#page = null;
		this.#composed = null;
		this.#actions = new PauseActions({
			scene: this,
			motion: this.#motion,
			draw: () => this.#draw(),
			page: () => this.#page?.element ?? null,
			search: () => this.#search,
			quickOpen: () => this.#composed?.model.quick.toggle.open ?? false
		});
		this.#glyphs = new ControlGlyphs(this, () => this.#draw());
		let linkShown = pauseWatchLinkOf(liveStatus()) !== null;
		const liveOff = onLiveStatus((status) => {
			const shown = pauseWatchLinkOf(status) !== null;
			if (shown === linkShown) return;
			linkShown = shown;
			if (this.sys.isActive()) this.#draw();
		});
		let handKey = showHandKey();
		const roomOff = onRoomState(() => {
			const key = showHandKey();
			if (key === handKey) return;
			handKey = key;
			if (this.sys.isActive()) this.#draw();
		});
		this.#searchClient = new SettingsSearchClient();
		this.#search = new PauseSearchSession(this.#searchClient, () => searchIndexInputOf(this.game, this.#actions.quick), (newQuery) => {
			if (newQuery) this.#actions.fromTop = true;
			if (this.sys.isActive()) this.#draw();
		});
		const storeOff = appSession().store.subscribe(() => this.#draw());
		const guideOff = onGuidePrefsChange(() => {
			this.#search?.reindex();
			this.#draw();
		});
		const onResize = () => {
			this.#search?.reindex();
			this.#backdrop();
			this.#draw();
		};
		this.scale.on("resize", onResize, this);
		bindTextFieldEscape(this, () => {
			const field = this.#page?.element.searchField;
			return field ? {
				focused: field.isFocused,
				blur: () => field.blurInput()
			} : null;
		}, () => this.#covered());
		this.#route = new FocusRoute(this, {
			ring: domFocusRing,
			blocked: () => this.#covered() || this.#typing,
			onCancel: () => this.#actions.confirmingConcede ? this.#actions.setConfirmingConcede(false) : this.#actions.resume()
		});
		const unbind = this.#mount();
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#render.close();
			liveOff();
			roomOff();
			storeOff();
			guideOff();
			unbind();
			this.scale.off("resize", onResize, this);
			this.#hover?.destroy();
			this.#hover = null;
			this.#cards?.destroy();
			this.#cards = null;
			this.#glyphs.dispose();
			this.#page = null;
			this.#searchClient?.destroy();
			this.#searchClient = null;
			this.#search = null;
		});
		this.#draw();
		this.#search.reindex();
	}
	/** Mounts the page, the scrim and the shield (kept for the life of the scene), and wires what the page says. */
	#mount() {
		const { width, height } = this.scale.gameSize;
		this.#scrim = this.add.graphics();
		this.#backdrop();
		const anchor = this.add.graphics();
		const mounted = mountElement(this, "mc-pause-page", {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#page = mounted;
		const { element, region } = mounted;
		region.follow(anchor);
		element.addEventListener(PAUSE_EVENT, (event) => this.#actions.heard(event.detail));
		element.addEventListener("mc-search", (event) => {
			this.#search?.setQuery(event.detail.value);
			this.#draw();
		});
		element.addEventListener("mc-search-focus", (event) => {
			this.#typing = event.detail.focused;
		});
		this.#hover = new HoverPreview(this, {
			cardIds: () => this.#cards?.hovered() ?? /* @__PURE__ */ new Map(),
			area: (pointer) => screenHoverArea(this, pointer)
		});
		region.forwardMouseMoves(() => this.#hover?.suppress());
		region.setHoles(() => {
			const popover = this.#hover?.shownRect;
			return popover ? [popover] : [];
		});
		this.#cards = new CardEvents(region);
		this.#cards.onInspect = (cardId, face) => this.scene.launch(SCENES.inspect, { card: {
			cardId,
			face: face ?? { kind: "front" }
		} });
		this.#motion.enter(this, {
			scrim: [this.#scrim],
			panels: [anchor]
		});
		return bindStopFocus(element, (key) => this.#route?.focusKey(key));
	}
	/** The dim scrim over the board, and the shield that keeps a press outside the sheet off the board. */
	#backdrop() {
		const { width, height } = this.scale.gameSize;
		this.#scrim?.clear().fillStyle(surface.void.hex, .7).fillRect(0, 0, width, height);
		this.#shield?.destroy();
		this.#shield = addPressShield(this, {
			x: 0,
			y: 0,
			width,
			height
		});
	}
	/** True while a page opened from here (or the Board's own warning) is over this sheet and owns the input. */
	#covered() {
		return COVERING_SCENES.some((key) => this.scene.isActive(key));
	}
	/** Everything the page shows that comes from the live game, the settings and the room. */
	#context() {
		const { store, settings } = appSession();
		const { game, perspectiveId, config } = store.state;
		const mode = pauseModeOf(this.scale.gameSize.width);
		const withGame = game !== null && perspectiveId !== null;
		const actions = this.#actions;
		actions.quick = quickEntriesOf(actions.quickHost, game);
		actions.entries = game ? rulesGlossaryOf(game, gameDeps()) : [];
		actions.guideRows = guideRowInfoOf(guidePrefs());
		this.#glyphs.reset();
		return {
			mode,
			hasGame: withGame,
			status: withGame ? (mode === "phone" ? statusLineOf : wideStatusLineOf)(game, perspectiveId, config) : "",
			blindLines: withGame ? blindSheetOf(game, perspectiveId, config) : [],
			adjusted: store.state.adjusted,
			seatGame: seatGame(),
			roomChat: roomChatShown(),
			manualAdjustOn: manualAdjustOn(),
			adjustLabel: actions.quickHost.adjustLabel(),
			quitLabel: seatGame() ? t$1("ask.leave") : t$1("pause.saveQuit"),
			concedeSentence: concedeSentenceOf(),
			confirmingConcede: actions.confirmingConcede,
			logExpanded: actions.logExpanded,
			quickExpanded: actions.quickExpanded,
			guidedRunActive: actions.guidedRunActive(),
			watchLinkLabel: pauseWatchLinkOf(liveStatus()) !== null ? watchLinkLabelOf(actions.linkCopied, false) : null,
			showHandLabel: showHandLabelOf(true),
			quickRows: quickRowsOf(actions.quick),
			query: this.#search?.query ?? "",
			searching: this.#search?.searching ?? false,
			results: this.#search?.results ?? null,
			settingRows: settingRowsOf(),
			tableRows: settingsRowInfoOf(settings),
			cardSize: cardSizeRowInfoOf(settings),
			guideRows: actions.guideRows,
			entries: actions.entries,
			logLines: appSession().gameLog.lines,
			undoable: actions.undoable(),
			cancelGlyph: this.#glyphs.glyph("cancel", ["cancel"], "ink", mode === "phone" ? 44 : 48)
		};
	}
	#draw() {
		if (this.#motion.leaving || !this.#page) return;
		const { width, height } = this.scale.gameSize;
		resetHoverCards(this);
		const composed = composePause(this.#context());
		this.#glyphs.settled();
		this.#composed = composed;
		const { element, region } = this.#page;
		region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		element.model = composed.model;
		renderNow(element);
		if (this.#actions.fromTop) {
			element.resetScroll();
			this.#actions.fromTop = false;
		}
		this.#hover?.onDraw();
		this.#render.render(element, () => this.#syncStops());
	}
	#syncStops() {
		const page = this.#page;
		if (!page || !this.#route || !this.#composed) return;
		this.#route.set(this.#composed.order, focusStopsOf(page.element, (target) => page.region.rectOf(target)));
	}
};
export { PauseOverlay };
