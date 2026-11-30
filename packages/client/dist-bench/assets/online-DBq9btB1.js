import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i, a as focusStopsOf, f as mountElement, i as collectStops, r as bindStopFocus, t as domFocusRing } from "./dom-ring-DIjOu6gq.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import { w as ActivationGate } from "./input-DMPENlYx.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { Gt as roomIsOver, Ht as forgetRoom, N as roomState, T as rejoinRoom, Ut as recentRooms, Wt as rememberRoom, _ as onRejoinGame, b as onlineName, h as leaveRoom, m as joinRoom, p as hostRoom, y as onRoomState, zt as clearRoomAddress } from "./room-Dz31bzXh.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { n as pollLiveRooms } from "./live-rooms-By0-dh0h.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { r as joinTargetOf } from "./join-link-BJZ3WOe2.js";
import { O as wordsText, h as problemWords } from "./room-lobby-model-DSnFThL2.js";
import { t as syncServiceUrl } from "./transfer-config-C9eU-U5f.js";
import { a as setGuideRunLevelOverride } from "./guide-store-BNm0s3vv.js";
import { r as leaveSeatGame } from "./seat-play-DwCKnuP7.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { n as bindTextFieldEscape } from "./text-field-escape-DFcB3uix.js";
import { i as sceneLoader } from "./scene-loader-THBwn5d4.js";
import { i as suppressGameAddress, t as clearGameAddress } from "./game-address-cNskcKla.js";
import { t as resumeLocalSave } from "./resume-save-Dq5SREKU.js";
import { t as hintGlyphOf } from "./hint-glyph-H7a-DDLG.js";
import { t as backdropUrl } from "./art-backdrop-d_6KjPtQ.js";
import { a as campaignFrame } from "./campaign-chrome-CWcGWpa0.js";
// src/components/online/shared/online-events.types.ts
/**
* Everything Play online's elements say to the scene: one `mc-online` event (bubbles and composed) whose `detail` is one
* of these, so the region guard (`GUARDED_EVENTS`) holds the lot back while the scene is not taking input. The code
* field's own `mc-field-focus` passes through as it is (it is guarded already).
*/
var ONLINE_EVENT = "mc-online";
function onlineEvent(detail) {
	return new CustomEvent(ONLINE_EVENT, {
		detail,
		bubbles: true,
		composed: true
	});
}
// src/components/online/shared/online-events.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against OnlineEventDetail). */
var ONLINE_FEATURE = defineFeature(ONLINE_EVENT, {
	back: {},
	name: {},
	host: {},
	join: {},
	code: { text: ["string"] },
	live: { target: ["string"] }
});
// src/components/online/shared/online-base.styles.ts
/** What Play online's elements share: the paragraph and the look of the chips used as buttons. */
var OnlineBaseStyles = i`
  :host {
    display: block;
    min-width: 0;
  }
  p {
    margin: 0;
    font-size: 14px;
    line-height: 1.35;
    opacity: 0.85;
  }
  mc-chip {
    --chip-height: 44px;
    --chip-size: 15px;
    --chip-fill: var(--mc-fill-paper);
  }
  mc-chip.primary {
    --chip-height: 52px;
    --chip-size: 22px;
    --chip-fill: var(--mc-fill-red);
    --chip-color: var(--mc-text-paper);
    --chip-line: var(--mc-fill-red);
  }
`;
// src/components/online/mc-online-name-row/mc-online-name-row.styles.ts
var McOnlineNameRowStyles = [OnlineBaseStyles, i`
    :host {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .who {
      flex: 1 1 auto;
      min-width: 0;
      font-size: 17px;
      font-weight: 700;
      line-height: 1.2;
      overflow-wrap: anywhere;
    }
    mc-chip {
      flex: none;
      min-width: 130px;
    }
  `];
// src/components/online/mc-online-name-row/McOnlineNameRow.ts
/**
* # Online name row
* "Playing as Gareth" with a button to change it (or "Your name" with "Set a name" while none is set). The button is a
* focus stop, `name`; a tap says `{ type: "name" }`. It is dimmed and inert while a room is opening.
*
* Needs `@mc/ui` defined (`mc-chip`).
*
* @element mc-online-name-row
* @attr label - The line, already translated.
* @attr change-label - The button's words.
* @attr disabled - The button is inert.
* @fires mc-online - `{ type: "name" }`.
*/
var McOnlineNameRow = class extends i$1 {
	static styles = [ThemeStyles, McOnlineNameRowStyles];
	static properties = {
		label: { type: String },
		changeLabel: {
			type: String,
			attribute: "change-label"
		},
		disabled: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.label = "";
		this.changeLabel = "";
		this.disabled = false;
		new FeatureRelay(this, ONLINE_FEATURE);
	}
	render() {
		return b`<span class="who">${this.label}</span>
      <mc-chip
        .stop=${"name"}
        .label=${this.changeLabel}
        .action=${{ type: "name" }}
        ?disabled=${this.disabled}
      ></mc-chip>`;
	}
};
// src/components/online/mc-online-name-row/mc-online-name-row.ts
if (!customElements.get("mc-online-name-row")) customElements.define("mc-online-name-row", McOnlineNameRow);
// src/components/online/mc-online-host/mc-online-host.styles.ts
var McOnlineHostStyles = [OnlineBaseStyles, i`
    :host {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    mc-chip {
      width: 100%;
    }
  `];
// src/components/online/mc-online-host/McOnlineHost.ts
/**
* # Online host
* "Set up a table and invite others..." and the big Host a room button (the focus stop `host`; "Connecting..." while the
* room opens). A tap says `{ type: "host" }`; it is dimmed and inert while a room is opening.
*
* Needs `@mc/ui` defined (`mc-chip`).
*
* @element mc-online-host
* @attr detail - The paragraph, already translated.
* @attr label - The button's words.
* @attr disabled - The button is inert.
* @fires mc-online - `{ type: "host" }`.
*/
var McOnlineHost = class extends i$1 {
	static styles = [ThemeStyles, McOnlineHostStyles];
	static properties = {
		detail: { type: String },
		label: { type: String },
		disabled: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.detail = "";
		this.label = "";
		this.disabled = false;
		new FeatureRelay(this, ONLINE_FEATURE);
	}
	/** The one host: a press comes here and is refused the moment `disabled` is set (before the chip has redrawn). */
	host() {
		if (this.disabled) return false;
		this.dispatchEvent(onlineEvent({ type: "host" }));
		return true;
	}
	#pressed = (event) => {
		event.stopPropagation();
		this.host();
	};
	render() {
		return b`<p>${this.detail}</p>
      <mc-chip
        class="primary"
        .stop=${"host"}
        .label=${this.label}
        .action=${{ type: "host" }}
        ?disabled=${this.disabled}
        @mc-pressed=${this.#pressed}
      ></mc-chip>`;
	}
};
// src/components/online/mc-online-host/mc-online-host.ts
if (!customElements.get("mc-online-host")) customElements.define("mc-online-host", McOnlineHost);
// src/components/online/mc-online-join/mc-online-join.styles.ts
var McOnlineJoinStyles = [OnlineBaseStyles, i`
    :host {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .row {
      display: flex;
      gap: 10px;
      align-items: stretch;
    }
    mc-text-field {
      flex: 1 1 auto;
      min-width: 0;
      height: 52px;
    }
    mc-chip {
      flex: none;
      width: 110px;
      --chip-height: 52px;
    }
  `];
// src/components/online/mc-online-join/McOnlineJoin.ts
/**
* # Online join
* "Type the 6-character code..." with the code field (the focus stop `code`) and the Join button (`join`). The field
* says what was typed (`{ type: "code", text }`: the scene tidies a pasted link or code and puts the field back to what
* it accepted); Enter in it, or a tap on Join, says `{ type: "join" }`. Both are inert while a room is opening.
*
* Needs `@mc/ui` defined (`mc-text-field`, `mc-chip`).
*
* @element mc-online-join
* @attr detail - The paragraph, already translated.
* @attr value - The code as the scene accepted it.
* @attr placeholder - What the field says while empty.
* @attr go-label - The button's words.
* @attr disabled - The button is inert.
* @fires mc-online - `{ type: "code", text }` or `{ type: "join" }`.
*/
var McOnlineJoin = class extends i$1 {
	static styles = [ThemeStyles, McOnlineJoinStyles];
	static properties = {
		detail: { type: String },
		value: { type: String },
		placeholder: { type: String },
		goLabel: {
			type: String,
			attribute: "go-label"
		},
		disabled: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.detail = "";
		this.value = "";
		this.placeholder = "";
		this.goLabel = "";
		this.disabled = false;
		new FeatureRelay(this, ONLINE_FEATURE);
	}
	/** The code field, for the scene's `restoreValue`, its caret and the pad's way out of it (the page delegates here). */
	get field() {
		return this.renderRoot.querySelector("mc-text-field");
	}
	#typed = (event) => {
		event.stopPropagation();
		if (this.disabled) {
			this.field?.restoreValue(this.value);
			return;
		}
		this.dispatchEvent(onlineEvent({
			type: "code",
			text: event.detail.value
		}));
	};
	/** The one join: Enter and the Join chip both come here, and both are refused the moment `disabled` is set (before a redraw). */
	join() {
		if (this.disabled) return false;
		this.dispatchEvent(onlineEvent({ type: "join" }));
		return true;
	}
	#submitted = (event) => {
		event.stopPropagation();
		this.join();
	};
	#pressed = (event) => {
		event.stopPropagation();
		this.join();
	};
	render() {
		return b`<p>${this.detail}</p>
      <div class="row">
        <mc-text-field
          data-stop="code"
          maxlength="80"
          submits
          ?disabled=${this.disabled}
          .value=${this.value}
          .placeholder=${this.placeholder}
          @mc-input=${this.#typed}
          @mc-submit=${this.#submitted}
        ></mc-text-field>
        <mc-chip
          .stop=${"join"}
          .label=${this.goLabel}
          .action=${{ type: "join" }}
          ?disabled=${this.disabled}
          @mc-pressed=${this.#pressed}
        ></mc-chip>
      </div>`;
	}
};
// src/components/online/mc-online-join/mc-online-join.ts
if (!customElements.get("mc-online-join")) customElements.define("mc-online-join", McOnlineJoin);
// src/components/online/mc-online-live/mc-online-live.styles.ts
var McOnlineLiveStyles = [OnlineBaseStyles, i`
    :host {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .rows {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    mc-list-row {
      flex: none;
      height: 64px;
      --mc-badge-fill: var(--mc-fill-ink);
      --mc-badge-radius: 0;
    }
    mc-chip {
      width: 98px;
      --chip-height: 40px;
      --chip-size: 13px;
    }
  `];
// src/components/online/mc-online-live/McOnlineLive.ts
/**
* # Online live list
* The "Live now" panel: a heading, then one `mc-list-row` per room (this device's recent rooms, then the public ones),
* each with its own Rejoin / Join / Watch button in the row's `trailing` slot, or two lines saying there are none. A
* row's button is the focus stop `live:<code>:<action>` and says `{ type: "live", target }`. The list scrolls natively.
*
* Needs `@mc/ui` defined (`mc-section-header`, `mc-list-row`, `mc-chip`, `mc-empty-state`).
*
* @element mc-online-live
* @prop model - The rows or the empty note (`OnlineLiveModel`).
* @fires mc-online - `{ type: "live", target }`.
*/
var McOnlineLive = class extends i$1 {
	static styles = [ThemeStyles, McOnlineLiveStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
		new FeatureRelay(this, ONLINE_FEATURE);
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-section-header label=${m.heading} .size=${22}></mc-section-header> ${m.rows.length === 0 ? b`<mc-empty-state .message=${m.emptyTitle} .detail=${m.emptyBody}></mc-empty-state>` : b`<div class="rows">
              ${c(m.rows, (row) => row.key, (row) => b`<mc-list-row
                    .model=${{
			leading: row.badge,
			title: row.title,
			detail: row.detail,
			open: true,
			active: false
		}}
                  >
                    <mc-chip
                      slot="trailing"
                      .stop=${row.key}
                      .label=${row.actionLabel}
                      .action=${{
			type: "live",
			target: row.target
		}}
                      ?disabled=${row.disabled}
                    ></mc-chip>
                  </mc-list-row>`)}
            </div>`}`;
	}
};
// src/components/online/mc-online-live/mc-online-live.ts
if (!customElements.get("mc-online-live")) customElements.define("mc-online-live", McOnlineLive);
// src/views/online/mc-online-page/mc-online-page.styles.ts
/**
* The ink bar over a faded picture. The body scrolls natively; its content is one column at most 520px wide (stacked) or a
* two-column split with "Live now" at the left and the controls, in a column of their own width, at the right.
*/
var McOnlinePageStyles = i`
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    --gutter: 24px;
  }
  :host([phone]) {
    --gutter: 12px;
  }
  /* The session's title picture under a wash of the page colour, so text over it reads in the light and the dark theme. */
  .backdrop {
    position: absolute;
    inset: 0;
    background: var(--online-backdrop, none) 50% 35% / cover no-repeat;
  }
  .backdrop::after {
    content: "";
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--mc-fill-paper) 72%, transparent);
  }
  /* The bar keeps its own minimum height and grows when its title drops under the dark mode tab. */
  .bar {
    position: relative;
    flex: none;
  }
  .body {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    padding: 20px var(--gutter) var(--gutter);
  }
  .content {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 100%;
    max-width: 520px;
    margin: 0 auto;
  }
  .panel {
    display: flex;
    flex-direction: column;
    gap: 18px;
    padding: 16px;
    background: color-mix(in srgb, var(--mc-fill-paper) 96%, transparent);
    border: 2px solid var(--mc-line-ink);
  }
  .live {
    gap: 0;
  }
  .message {
    margin: 0;
    font-size: 15px;
    font-weight: 700;
  }
  :host([layout="split"]) .content {
    display: grid;
    grid-template-columns: minmax(0, 1fr) clamp(380px, 42%, 480px);
    grid-template-areas: "live controls";
    align-items: start;
    gap: calc(var(--gutter) * 1.5);
    max-width: none;
    margin: 0;
  }
  :host([layout="split"]) .controls {
    grid-area: controls;
  }
  :host([layout="split"]) .live {
    grid-area: live;
  }
`;
// src/views/online/mc-online-page/McOnlinePage.ts
/**
* # Play online (page)
* The whole screen as one element that only composes: the ink top bar (Back and the title), a faded picture behind, and
* two panels, the controls (name, Host, Join and a message line) and "Live now". A wide screen sets "Live now" at the left
* and the controls at the right; a phone or a portrait tablet stacks the controls over "Live now". The page scrolls
* natively. The scene mounts it, sets `model` and listens for `mc-online` (and the code field's `mc-field-focus`, which
* passes through).
*
* Needs `@mc/ui` defined (`mc-top-bar`, `mc-text-field`, `mc-chip`, `mc-list-row`, ...).
*
* @element mc-online-page
* @prop model - `OnlinePageModel`.
* @attr layout - split | stacked (reflected from the model).
* @attr phone - A phone's bar and gutters (reflected).
* @fires mc-online - Any section's `OnlineEventDetail`.
*/
var McOnlinePage = class extends i$1 {
	static styles = [ThemeStyles, McOnlinePageStyles];
	static properties = {
		model: { attribute: false },
		layout: {
			type: String,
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
		this.layout = "stacked";
		this.phone = false;
	}
	/** The room-code field, for the scene's `restoreValue`, its caret and the pad's way out of it. */
	get codeField() {
		return this.renderRoot.querySelector("mc-online-join")?.field ?? null;
	}
	/** The page's scrolling box, for the pad's stick and paging. */
	get scroller() {
		return this.renderRoot.querySelector(".body");
	}
	willUpdate(changed) {
		if (!changed.has("model") || !this.model) return;
		this.layout = this.model.layout;
		this.phone = this.model.phone;
		const art = this.model.backdrop;
		if (art) this.style.setProperty("--online-backdrop", `url("${art}")`);
		else this.style.removeProperty("--online-backdrop");
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="backdrop"></div>
      <mc-top-bar
        class="bar"
        .heading=${m.bar.title}
        .backLabel=${m.bar.backLabel}
        .backGlyph=${m.bar.backGlyph}
        ?compact=${m.phone}
        @mc-press=${(event) => {
			event.stopPropagation();
			this.dispatchEvent(onlineEvent({ type: "back" }));
		}}
      ></mc-top-bar>
      <div class="body scroller" tabindex="-1">
        <div class="content">
          <section class="panel controls">
            <mc-online-name-row
              .label=${m.name.label}
              .changeLabel=${m.name.changeLabel}
              ?disabled=${m.busy}
            ></mc-online-name-row>
            <mc-online-host .detail=${m.host.detail} .label=${m.host.label} ?disabled=${m.busy}></mc-online-host>
            <mc-online-join
              .detail=${m.join.detail}
              .value=${m.join.code}
              .placeholder=${m.join.placeholder}
              .goLabel=${m.join.goLabel}
              ?disabled=${m.busy}
            ></mc-online-join>
            ${m.message ? b`<p class="message" role="status">${m.message}</p>` : A}
          </section>
          <section class="panel live">
            <mc-online-live .model=${m.live}></mc-online-live>
          </section>
        </div>
      </div>`;
	}
};
// src/views/online/mc-online-page/mc-online-page.ts
if (!customElements.get("mc-online-page")) customElements.define("mc-online-page", McOnlinePage);
// src/view/room-join-input.ts
/**
* The "Join a room" field (issue #880): what the player typed or pasted, as the code it names. A bare code in any case
* (dashes and spaces ignored), a `#join=` link or a `marvelchampions://join/<code>` link all read the same, so pasting
* the host's link into the code field just works.
*/
/** The text a join call takes for `input`, or null while it does not name a room yet. */
function joinTargetFromInput(input) {
	const text = input.trim();
	if (text === "") return null;
	const fragment = /[#?&]join=([^&#\s]+)/.exec(text);
	if (fragment) return joinTargetOf(fragment[1]);
	const app = /^marvelchampions:\/\/join\/([^/?#\s]+)/i.exec(text);
	if (app) return joinTargetOf(app[1]);
	return joinTargetOf(text);
}
/** The field's own text kept tidy as it is typed: a short code in capitals, a pasted link left whole. */
function tidyJoinInput(input) {
	const text = input.trim();
	if (/[:/#=]/.test(text) || text.length > 16) return text;
	return text.replace(/[\s-]+/g, "").toUpperCase();
}
// src/scenes/online/online-closed-notice.ts
function showClosedNotice(scene, alive, problem, continueGameId, onContinue) {
	const words = wordsText(problemWords(problem));
	const data = { notices: [{
		title: t("room.closedNotice.title"),
		lead: continueGameId ? `${words}\n\n${t("room.closedNotice.continueLead")}` : words,
		okLabel: t("room.closedNotice.ok"),
		...continueGameId ? { action: {
			label: t("room.closedNotice.continue"),
			run: () => onContinue(continueGameId)
		} } : {},
		rows: []
	}] };
	const start = () => {
		if (!alive()) return;
		if (scene.scene.isActive(SCENES.optionNotice)) scene.scene.get(SCENES.optionNotice).queueNotices(data.notices);
		else scene.scene.launch(SCENES.optionNotice, data);
	};
	const loader = sceneLoader();
	if (loader) loader.load(SCENES.optionNotice).then(start);
	else start();
}
// src/view/host-game-resume.ts
/**
* `screenLoaded`: the save finished loading (resumed or not). `hostRoomId`: the room the rejoin named, learned from the
* first host state (null until seen). Returns the step and the room id to keep.
*/
function hostGameStep(loaded, hostRoomId, room) {
	const named = hostRoomId ?? (room.role === "host" ? room.roomId : null);
	if (!loaded.screenLoaded) return {
		step: { kind: "wait" },
		hostRoomId: named
	};
	if (room.role === "host" && room.connection === "connected" && room.roomId !== null && room.roomId === named) return {
		step: {
			kind: "open",
			toLobby: !loaded.resumed
		},
		hostRoomId: named
	};
	if (room.role === "guest" && room.connection !== "idle") return {
		step: {
			kind: "put-away",
			toLobby: room.connection === "connected"
		},
		hostRoomId: named
	};
	return {
		step: { kind: "wait" },
		hostRoomId: named
	};
}
// src/scenes/online/online-host-game.ts
/**
* A host who reloaded mid-game, rejoining their room from Play online. The worker names the save in progress for this
* room (`onRejoinGame`) before the room has answered, so the board waits for two things: the save loaded, and the room
* confirming this device as the host of the same room. A host token the room rejects falls back to a guest session, a
* gone room ends: the loaded game is then put away and the player lands in the guest lobby or on Play online, never on a
* host board (`view/host-game-resume.ts` is the decision).
*/
var HostGameResume = class {
	#host;
	#pending = null;
	#off = null;
	/** Bumped when a rejoin is given up, so a save still loading for it knows it was abandoned. */
	#ticket = 0;
	constructor(host) {
		this.#host = host;
	}
	/** A game is being resumed: the room's state waits on it. */
	get pending() {
		return this.#pending !== null;
	}
	/** Starts listening for the worker to name this room's game (replaces an earlier listener). */
	listen() {
		this.#off?.();
		this.#off = onRejoinGame((gameId) => void this.#resume(gameId));
	}
	/** Stops listening (the scene is shutting down). */
	stop() {
		this.#off?.();
		this.#off = null;
	}
	async #resume(gameId) {
		if (!this.#host.alive() || !this.#host.busy()) return;
		const ticket = ++this.#ticket;
		const pending = {
			gameId,
			screen: void 0,
			hostRoomId: null
		};
		this.#pending = pending;
		const screen = await resumeLocalSave(gameId);
		if (ticket !== this.#ticket || !this.#host.alive() || !this.#host.busy()) {
			this.#putAway(gameId);
			return;
		}
		pending.screen = screen;
		this.settle();
	}
	/** The loaded game stays where it is, unattached and out of the address (Title's Continue can still pick it up). */
	#putAway(gameId) {
		suppressGameAddress(gameId);
		clearGameAddress();
	}
	/** Gives up a pending host game (Cancel, Back, the room ending): a save that finished loading is put away. */
	abandon() {
		this.#ticket++;
		const pending = this.#pending;
		this.#pending = null;
		if (pending && pending.screen !== void 0) this.#putAway(pending.gameId);
	}
	/**
	* Runs on every room state and when the save finishes loading. The board opens only once this device is the connected
	* host of the room the rejoin named; a guest fallback puts the game away and goes to the guest lobby.
	*/
	settle() {
		const pending = this.#pending;
		if (!pending || pending.screen === void 0 || !this.#host.alive() || !this.#host.busy()) return;
		const state = roomState();
		const { step, hostRoomId } = hostGameStep({
			screenLoaded: true,
			resumed: pending.screen !== null
		}, pending.hostRoomId, state);
		pending.hostRoomId = hostRoomId;
		if (step.kind === "wait") return;
		this.#pending = null;
		if (step.kind === "open") {
			if (state.code) rememberRoom(state.code, "host");
			this.#host.stopWaiting();
			this.#host.goTo(step.toLobby ? SCENES.roomLobby : pending.screen ?? SCENES.roomLobby);
			return;
		}
		this.#putAway(pending.gameId);
		if (step.toLobby) {
			if (state.code) rememberRoom(state.code, "guest");
			this.#host.stopWaiting();
			this.#host.goTo(SCENES.roomLobby);
		}
	}
};
// src/view/online-model.ts
/** A public room asks to Join while its game has not started and a seat is free, else to Watch. */
var liveActionFor = (entry) => !entry.started && entry.seatsTaken < entry.seatsTotal ? "join" : "watch";
/**
* The key of a row's button, focus stop and action: the room's code plus the action kind, never its position in the
* list. A refresh that inserts or drops a room ahead of a held press must not hand the release to another room's button.
*/
var liveRowKey = (row) => `live:${row.target}:${row.action}`;
function liveRowsOf(recent, live = []) {
	const mine = recent.map((room) => ({
		id: room.code,
		title: room.code,
		kind: room.role === "host" ? "hosted" : "joined",
		art: null,
		scenario: null,
		players: null,
		at: room.at,
		action: "rejoin",
		target: room.code,
		host: null,
		mode: null,
		seatsTotal: null,
		started: false
	}));
	const known = new Set(recent.map((room) => room.code));
	const seen = /* @__PURE__ */ new Set();
	const others = [];
	for (const entry of live) {
		if (known.has(entry.code) || seen.has(entry.code)) continue;
		seen.add(entry.code);
		others.push({
			id: `live:${entry.code}`,
			title: entry.code,
			kind: "live",
			art: null,
			scenario: entry.scenario ?? null,
			players: entry.seatsTaken,
			at: null,
			action: liveActionFor(entry),
			target: entry.code,
			host: entry.host,
			mode: entry.mode,
			seatsTotal: entry.seatsTotal,
			started: entry.started
		});
	}
	return [...mine, ...others];
}
// src/scenes/online/online-page-model.ts
/** A public row's second line: the host, how many seats are taken, and whether the game is on. */
function liveDetailOf(row) {
	return [
		row.host ?? "",
		t("online.liveSeats", {
			taken: row.players ?? 0,
			total: row.seatsTotal ?? 0
		}),
		row.started ? t("online.liveStarted") : ""
	].filter((part) => part !== "").join(" · ");
}
function liveRowModel(row, busy) {
	const isLive = row.kind === "live";
	return {
		key: liveRowKey(row),
		badge: isLive ? ([...row.host ?? ""][0] ?? "?").toUpperCase() : t(row.kind === "hosted" ? "online.liveBadgeHosted" : "online.liveBadgeJoined"),
		title: isLive ? row.scenario ?? t("online.livePublic", { host: row.host ?? "" }) : row.title,
		detail: isLive ? liveDetailOf(row) : t(row.kind === "hosted" ? "online.liveHosted" : "online.liveJoined"),
		actionLabel: t(row.action === "watch" ? "online.liveWatch" : row.action === "join" ? "online.liveJoin" : "online.liveRejoin"),
		target: row.target,
		disabled: busy
	};
}
function buildOnlineModel(input) {
	const { scene, glyphs, busy: busyKind, code, live } = input;
	const { width, height, phone, formFactor } = campaignFrame(scene);
	const busy = busyKind !== null;
	const name = onlineName();
	const back = phone ? "◂" : `◂ ${t("online.back")}`;
	const title = t("online.title");
	const backGlyph = phone ? null : hintGlyphOf(glyphs.glyph("back", ["cancel"], "ink", 44));
	return {
		layout: formFactor === "desktop" || formFactor === "tabletLandscape" ? "split" : "stacked",
		phone,
		backdrop: backdropUrl(width, height),
		bar: {
			title,
			backLabel: back,
			backGlyph
		},
		name: {
			label: name ? t("online.playingAs", { name }) : t("online.nameTitle"),
			changeLabel: name ? t("online.change") : t("online.nameSettingNone")
		},
		host: {
			detail: t("online.hostDetail"),
			label: busyKind === "host" ? t("online.connecting") : t("online.host")
		},
		join: {
			detail: t("online.joinDetail"),
			code,
			placeholder: t("online.codePlaceholder"),
			goLabel: busyKind === "join" ? "…" : t("online.joinGo")
		},
		busy,
		message: busy ? t("online.connecting") : input.message,
		live: {
			heading: t("online.live").toUpperCase(),
			rows: liveRowsOf(recentRooms(), live).map((row) => liveRowModel(row, busy)),
			emptyTitle: t("online.liveEmpty"),
			emptyBody: t("online.liveEmptyBody")
		}
	};
}
// src/scenes/online.ts
/**
* Play online (issue #880): "Host a room" or "Join a room" with its 6-character code. Only an entry point: nothing
* online starts, no worker and no connection, until the player presses Host or Join, and a device with no connection (or a
* service that is down) says so here, in a line, and leaves everything else in the game alone. The first time, the
* player is asked for an online name (`scenes/online-name.ts`).
*
* Once the room answers, the lobby opens (`scenes/room-lobby.ts`); a room that cannot open is worded here
* (`view/room-lobby-model.ts`), never on a screen that is already the lobby.
*
* **The screen is one custom element**, `mc-online-page` (`views/online/`), composing the name row, the Host and Join
* blocks and the "Live now" list (`components/online/`) under the shared top bar. This scene mounts it, sets its model
* (`online/online-page-model.ts`) and handles its one `mc-online` event. It keeps what is a decision: the code typed (the
* accepted, tidied text; the field is put back to it), what is opening, the message, the focus route (ring drawn in the
* DOM) and navigation. A host reloading mid-game resumes through `online/online-host-game.ts`.
*/
/** The focus order: Back, the name, Host, the code, Join, then the "Live now" rows as they come. */
var ORDER = [
	"back",
	"name",
	"host",
	"code",
	"join"
];
var OnlineScene = class extends __webpack_exports__default.Scene {
	#data = {};
	/** The code field's accepted text (tidied): what Join reads and what the field is put back to. */
	#code = "";
	#busy = null;
	/** The code or id the current join asked for, so a room that is gone can be forgotten. */
	#joining = null;
	/** A line under the buttons: why the last try did not open a room. */
	#message = null;
	#typing = false;
	#route = null;
	#page = null;
	#glyphs;
	#alive = false;
	#off = null;
	#hostGame = new HostGameResume({
		alive: () => this.#alive,
		busy: () => this.#busy !== null,
		stopWaiting: () => this.#stopWaiting(),
		goTo: (screen) => this.#goTo(screen)
	});
	/** The public "Live now" rooms last fetched (empty when offline or the fetch failed), and the poll that refreshes them. */
	#live = [];
	#stopPoll = null;
	#render = new SceneRender(() => this.#alive);
	constructor() {
		super(SCENES.online);
	}
	init(data) {
		this.#joining = null;
		this.#data = data ?? {};
		this.#busy = null;
		this.#message = this.#data.invalidLink ? t("online.codeInvalid") : null;
		this.#code = "";
		this.#typing = false;
	}
	create() {
		this.#alive = true;
		this.#render.reopen();
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		this.#glyphs = new ControlGlyphs(this, () => this.#draw());
		bindTextFieldEscape(this, () => {
			const field = this.#page?.element.codeField;
			return field ? {
				focused: this.#typing,
				blur: () => field.blurInput()
			} : null;
		}, () => this.scene.isActive(SCENES.onlineName));
		this.#route = new FocusRoute(this, {
			ring: domFocusRing,
			blocked: () => this.#typing || this.scene.isActive(SCENES.onlineName),
			onCancel: () => this.#back(),
			onScroll: (_dx, dy) => this.#page?.element.scroller?.scrollBy({ top: dy })
		});
		const unbind = this.#mount();
		this.scale.on("resize", this.#draw, this);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#alive = false;
			this.#render.close();
			this.#off?.();
			this.#off = null;
			this.#hostGame.stop();
			this.#stopPoll?.stop();
			this.#stopPoll = null;
			this.#glyphs.dispose();
			unbind();
			this.scale.off("resize", this.#draw, this);
			this.#page = null;
		});
		this.#draw();
		this.#stopPoll = pollLiveRooms((rooms) => this.#onLive(rooms));
		const onVisible = () => this.#stopPoll?.refresh();
		document.addEventListener("visibilitychange", onVisible);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => document.removeEventListener("visibilitychange", onVisible));
		fadeScreenIn(this);
		if (this.#data.rejoin) this.#startRejoin(this.#data.rejoin);
		else if (this.#data.join) this.#startJoin(this.#data.join);
		else if (this.#data.intent === "host") this.#host();
		const closed = this.#data.closedNotice;
		if (closed) showClosedNotice(this, () => this.#alive, closed, this.#data.continueGameId, (id) => void this.#continueSingle(id));
	}
	/** Mounts the page and wires what it says; returns what undoes the focus binding. */
	#mount() {
		const { width, height } = this.scale.gameSize;
		const mounted = mountElement(this, "mc-online-page", {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#page = mounted;
		const { element } = mounted;
		const gate = new ActivationGate(this);
		element.addEventListener("mc-online", (event) => {
			if (event.detail.type !== "code" && !gate.take()) return;
			this.#heard(event.detail);
		});
		element.addEventListener("mc-field-focus", (event) => {
			this.#typing = event.detail.focused;
		});
		const unbind = bindStopFocus(element, (key) => this.#route?.focusKey(key));
		return () => {
			gate.destroy();
			unbind();
		};
	}
	/** The page said something (a tap, or the focus route's click on a stop). */
	#heard(detail) {
		switch (detail.type) {
			case "back": return this.#back();
			case "name": return this.#changeName();
			case "host": return this.#host();
			case "join": return this.#join();
			case "code": return this.#typed(detail.text);
			case "live": return this.#startJoin(detail.target);
		}
	}
	/** The field's text, tidied: what it holds is put back to the tidy text, so it never shows what the screen did not take. */
	#typed(text) {
		if (this.#busy) {
			this.#page?.element.codeField?.restoreValue(this.#code);
			return;
		}
		const tidy = tidyJoinInput(text);
		this.#code = tidy;
		if (tidy !== text) this.#page?.element.codeField?.restoreValue(tidy);
	}
	#changeName() {
		if (this.#busy) return;
		this.scene.launch(SCENES.onlineName, { onDone: () => this.#alive && this.#draw() });
	}
	/** "Continue in single player": opens the game this device kept of the closed room, as the Title's Continue does. */
	async #continueSingle(gameId) {
		if (this.#busy) return;
		const session = appSession();
		leaveSeatGame();
		session.guidedRun = false;
		session.guidedRunKind = void 0;
		setGuideRunLevelOverride(null);
		const { store } = session;
		await store.resume(gameId);
		if (!this.#alive) return;
		if (store.state.status === "failed") {
			this.#message = t("room.closedNotice.continueFailed");
			this.#draw();
			return;
		}
		this.#goTo(store.state.game?.step.phase === "setup" ? SCENES.setupDeal : SCENES.board);
	}
	/** A fresh public list, drawn when it changed. */
	#onLive(rooms) {
		if (!this.#alive || JSON.stringify(rooms) === JSON.stringify(this.#live)) return;
		this.#live = rooms;
		this.#draw();
	}
	/** Leaves Play online for `screen`. */
	#goTo(screen) {
		this.scale.off("resize", this.#draw, this);
		goToScreen(this, screen);
	}
	#back() {
		if (this.#busy) {
			this.#hostGame.abandon();
			this.#stopWaiting();
			leaveRoom();
			this.#busy = null;
			this.#draw();
			return;
		}
		clearRoomAddress();
		this.#goTo(SCENES.title);
	}
	/** Needs a name first: asks for one, then runs `then`. */
	#withName(then) {
		if (onlineName() !== "") return then();
		this.scene.launch(SCENES.onlineName, { onDone: () => {
			if (this.#alive) {
				this.#draw();
				then();
			}
		} });
	}
	#offline() {
		const noNetwork = typeof navigator !== "undefined" && navigator.onLine === false;
		if (noNetwork || !syncServiceUrl()) {
			this.#message = t(noNetwork ? "online.offline" : "room.problem.noService");
			this.#draw();
			return true;
		}
		return false;
	}
	#host() {
		if (this.#busy || this.#offline()) return;
		this.#withName(() => {
			this.#busy = "host";
			this.#message = null;
			this.#joining = null;
			hostRoom();
			this.#watchFor();
			this.#draw();
		});
	}
	#join() {
		if (this.#busy) return;
		const target = joinTargetFromInput(this.#code);
		if (!target) {
			this.#message = t("online.codeInvalid");
			this.#draw();
			return;
		}
		this.#startJoin(target);
	}
	/** A reload inside a room: back into it without asking, after a name when none is set. */
	#startRejoin(code) {
		if (this.#offline()) return;
		this.#withName(() => {
			this.#joining = code;
			this.#busy = "join";
			this.#message = null;
			this.#hostGame.listen();
			rejoinRoom(code);
			this.#watchFor();
			this.#draw();
			this.scene.launch(SCENES.rejoin, {
				kind: "room",
				code,
				onCancel: () => {
					this.#hostGame.abandon();
					this.#stopWaiting();
					this.#busy = null;
					this.#joining = null;
					this.#draw();
				}
			});
		});
	}
	#startJoin(target) {
		if (this.#busy) return;
		if (this.#offline()) return;
		this.#withName(() => {
			this.#joining = target;
			this.#busy = "join";
			this.#message = null;
			joinRoom(target);
			this.#watchFor();
			this.#draw();
		});
	}
	/** Waits for the room to answer: on to the lobby once it is up, else the reason, here. */
	#watchFor() {
		this.#stopWaiting();
		this.#off = onRoomState((state) => {
			if (!this.#alive || !this.#busy) return;
			if (this.#hostGame.pending && state.connection !== "connected") this.#hostGame.settle();
			if (state.connection === "connected") {
				if (this.#hostGame.pending) {
					this.#hostGame.settle();
					return;
				}
				if (state.code && (state.role === "host" || state.role === "guest")) rememberRoom(state.code, state.role);
				this.#stopWaiting();
				this.#goTo(SCENES.roomLobby);
			} else if (state.connection === "ended") {
				this.#hostGame.abandon();
				this.#stopWaiting();
				if (this.#joining && roomIsOver(state.problem)) forgetRoom(this.#joining);
				this.#message = wordsText(problemWords(state.problem ?? "unavailable"));
				this.#busy = null;
				leaveRoom();
				this.#draw();
			}
		});
	}
	#stopWaiting() {
		this.#off?.();
		this.#off = null;
		if (this.scene.isActive(SCENES.rejoin)) this.scene.stop(SCENES.rejoin);
	}
	/** Sets the page from what the scene holds. */
	#draw() {
		const page = this.#page;
		if (!this.#alive || !page) return;
		const { width, height } = this.scale.gameSize;
		page.region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		this.#glyphs.reset();
		page.element.model = buildOnlineModel({
			scene: this,
			glyphs: this.#glyphs,
			busy: this.#busy,
			code: this.#code,
			message: this.#message,
			live: this.#live
		});
		this.#glyphs.settled();
		this.#queueStops();
	}
	/** Reads the page's stops once it has drawn, its parts included, and hands the route the keys in focus order. */
	#queueStops() {
		if (!this.#page) return;
		const { element, region } = this.#page;
		this.#render.render(element, () => {
			const stops = focusStopsOf(element, (target) => region.rectOf(target));
			const rows = collectStops(element).map((stop) => stop.key).filter((key) => key.startsWith("live:"));
			if (this.#page?.element !== element) return;
			this.#route?.set([...ORDER, ...rows], stops);
		});
	}
};
export { OnlineScene };
