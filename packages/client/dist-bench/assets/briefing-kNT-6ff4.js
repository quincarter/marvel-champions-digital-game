import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i, Y as w, _ as McPress } from "./dom-ring-DIjOu6gq.js";
import { t as FeatureElement } from "./feature-element-Cv7aVlLH.js";
import { n as defineFeature } from "./feature-relay-DTyu1jQK.js";
import { n as BriefingTextStyles, t as BriefingPressStyles } from "./mc-briefing-speech-bubble-Dzie7TKZ.js";
import { t as i$2 } from "./keyed-BvRCi1jO.js";
import { Wr as CAMPAIGN_ACCEPT, i as illegalDecksOf } from "./setup-DwgtlrGq.js";
import { a as tPlural, i as t } from "./translate-7QrPtBxA.js";
import { s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { d as playableScenarioOffer } from "./scenario-options-ieT5nTSj.js";
import { n as aspectStampOf, t as aspectName } from "./aspect-stamp-CfxuPBrd.js";
import "./mc-campaign-page-DcZbl1R4.js";
import "./mc-campaign-status-8eNFsZki.js";
import { t as ModalController } from "./modal-controller-Db1hou_Q.js";
import { t as scrollerHolding } from "./scroll-target-BJ7C7kYL.js";
import { r as liveWatchDefault } from "./live-watch-D67-b6K5.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { a as requestScreenAsync, n as fadeScreenIn } from "./transitions-BhnwY3dE.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { a as issueStoryFor, c as storyFor, o as lineForRoster, s as setupCallCopyFor } from "./story-BYbBQe1z.js";
import { Ct as easierStartIsOn, Gt as gameInProgressOf, St as easierStartBriefingOf, Tt as workingFieldsOf, Ut as seatDeckSizeSplit, lt as CAMPAIGN_RECORDS, n as campaignService, t as appSession, vt as balancedTagOf, wt as campaignStepRows } from "./session-DZB5jeGQ.js";
import { n as campaignPool, t as campaignCardsById } from "./campaign-pool-Ddw6KGNO.js";
import { c as villainIn, r as issueTitleIn, u as ISSUE_COPY_ES } from "./campaign-text-CSEVGMT0.js";
import { s as CAMPAIGN_NEXT_NODE_INSTRUCTION } from "./src-Bd5ah3Vu.js";
import { a as optionLabelsOf, i as idWords, l as isPoolDestinationText, o as sideSchemeOptionLabels, r as hiddenEvidenceEnvelope, s as campaignBriefingPool, t as sideSchemeBriefingOf, u as poolFieldsOf } from "./campaign-side-scheme-model-BrrmaIUv.js";
import { t as missionBriefingOf } from "./campaign-mission-model-DnrpSMmT.js";
import { Nn as AOS_EVIDENCE_COMBINATIONS, Rc as cardId, Tc as setAsideModularSetCountFor, Tn as AOS_BOARD_MEMBER_LOG, hc as EVIDENCE_KINDS, t as CAMPAIGNS, zn as AOS_CARDS } from "./src-CjKF1qqL.js";
import { r as evidenceGridOf } from "./evidence-model-Dg6Yxa6G.js";
import { n as en } from "./es-BWBBODjg.js";
import { i as issueNumberOfRecord, r as currentNodeIdOf, t as awaitsIssuePick } from "./campaign-issue-pick-CS2gvvwT.js";
import { i as isMarketPendingChoice } from "./campaign-market-model-HvHsZO6F.js";
import "./src-DScCXzM6.js";
import { R as cardCountForSet, ct as modesOfChoice, lt as playModeRows, st as applyPlayModeOption, ut as reconcileSkirmish, z as descriptorForSet } from "./setup-draft-DtQ6zPy2.js";
import { t as routeUnfoldedGame } from "./unfolded-game-route-FL3Rm0e7.js";
import { n as BriefingHints, t as CampaignHost } from "./campaign-host-mB1wiS-j.js";
import { a as campaignFrame, f as villainPicture, i as campaignCoverPicture } from "./campaign-chrome-CWcGWpa0.js";
import { S as packNameOf, i as POOL_ENCOUNTER_SETS, s as POOL_SCENARIOS, t as CARDS_BY_ID } from "./pool-H7vPnMc2.js";
import { r as localizedNameOf } from "./card-names-BMYNKMU4.js";
import { i as qualifiedHeroName, n as heroFaceDisplayName } from "./hero-names-Ca-JpI-O.js";
import { i as sourcePicture, n as coverOf, r as heroFace, t as cardPicture } from "./pictures-Bft3GQmN.js";
import { r as campaignFadeFillOf } from "./campaign-fade-color-CRhKLZyF.js";
import { i as CAMPAIGN_ART, o as campaignCoverFor } from "./hero-art-B0d4E6cL.js";
// src/components/briefing/briefing.types.ts
/**
* What every Briefing element says to the scene: one `mc-briefing` event whose `detail` is a `BriefingDetail`. A feature's
* own events share one name (`packages/ui/ARCHITECTURE.md`), and that name is in `GUARDED_EVENTS` (`dom/dom-region.ts`) so
* the region holds them back while its scene is not taking input.
*
* - `back`, `open`, `watch`: the top bar's Back, the red Open / Continue issue button and the "Let people watch this game"
*   toggle.
* - `edit-decks` (no `seat`: the one a problem points at, else the "which deck?" chooser), `close-seat-picker`.
* - `answer`: the pending call's answer (the options picked; empty for a decline).
* - `toggle-easier`, `set-mode`: the easier-start card and a mode chip.
* - `inspect`: a card picture or name pressed or held; `choice` adds a "Take this card" button to Inspect.
*/
var BRIEFING_EVENT = "mc-briefing";
/**
* A step inside a call (a role chosen, Back, Confirm, Take, a filter, a page turned): it stays within the call that owns the
* progress and never reaches the scene (the owner stops it).
*/
var BRIEFING_STEP_EVENT = "mc-briefing-step";
/** Raises one `mc-briefing-step` from `source`. */
function raiseStep(source, detail) {
	source.dispatchEvent(new CustomEvent(BRIEFING_STEP_EVENT, {
		detail,
		bubbles: true,
		composed: true
	}));
}
/** The `inspect` detail a card stands for: the one derivation every picture, chip and button that reads a card uses. */
function inspectOf(card) {
	return {
		type: "inspect",
		...card
	};
}
// src/components/briefing/briefing.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against BriefingDetail). */
var BRIEFING_FEATURE = defineFeature(BRIEFING_EVENT, {
	back: {},
	open: {},
	retry: {},
	watch: {},
	"edit-decks": { seat: ["number", "undefined"] },
	"close-seat-picker": {},
	answer: { picked: ["array"] },
	"toggle-easier": {},
	"set-mode": { action: ["string"] },
	inspect: {
		cardId: ["string"],
		name: ["string"],
		choice: ["object", "undefined"]
	}
});
// src/components/briefing/shared/BriefingElement.ts
/**
* The base of every Briefing element that speaks to the scene (`emit` raises `mc-briefing`) or hears what the generic
* controls raise: the feature relay turns an `@mc/ui` chip, card or row `mc-pressed` carrying a Briefing action into the
* one typed event, and only when this feature authored the control and the payload fits the schema (`briefing.feature.ts`).
* A press it does not own bubbles on unread.
*/
var BriefingElement = class extends FeatureElement {
	feature = BRIEFING_FEATURE;
	pressRelay = { keepUnknown: true };
};
// src/components/briefing/mc-briefing-watch-toggle/mc-briefing-watch-toggle.styles.ts
var McBriefingWatchToggleStyles = i`
  :host {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 40px;
    padding: 0 10px;
    min-width: 0;
  }
  .box {
    flex: none;
    width: 22px;
    height: 22px;
    border: 2px solid currentColor;
    display: grid;
    place-items: center;
    font-weight: 800;
    font-size: 15px;
    line-height: 1;
  }
  .words {
    min-width: 0;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  :host([onink]) {
    color: var(--mc-text-paper);
  }
`;
// src/components/briefing/mc-briefing-watch-toggle/McBriefingWatchToggle.ts
/**
* # Briefing watch toggle
* "Let people watch this game" (#876): a ticked box and its words, one press. The tick and the box say the state, never colour
* alone, and it is a switch (`aria-checked`) for assistive technology. A tap flips it (the press and the lift of a swipe are not a tap, issue #227); the scene stores the flip.
*
* @element mc-briefing-watch-toggle
* @attr label - The words, already translated.
* @attr checked - Ticked.
* @attr onink - On the ink action bar: paper words and box.
* @fires mc-pressed - `PressDetail` whose `action` is `{ type: "watch" }`.
*/
var McBriefingWatchToggle = class extends McPress {
	static styles = [BriefingPressStyles, McBriefingWatchToggleStyles];
	static properties = {
		...McPress.properties,
		label: { type: String },
		checked: {
			type: Boolean,
			reflect: true
		},
		onink: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.label = "";
		this.checked = false;
		this.onink = false;
		this.action = { type: "watch" };
	}
	/** A switch whose state is `checked` (as `mc-switch-row`), so assistive technology hears on or off and not only a button. */
	semantics() {
		return {
			role: "switch",
			checked: this.checked
		};
	}
	render() {
		return b`<span class="box" aria-hidden="true">${this.checked ? "✓" : ""}</span
      ><span class="words">${this.label}</span>`;
	}
};
// src/components/briefing/mc-briefing-watch-toggle/mc-briefing-watch-toggle.ts
if (!customElements.get("mc-briefing-watch-toggle")) customElements.define("mc-briefing-watch-toggle", McBriefingWatchToggle);
// src/components/briefing/mc-briefing-action-bar/mc-briefing-action-bar.styles.ts
var McBriefingActionBarStyles = i`
  :host {
    display: flex;
    align-items: center;
    gap: 12px;
    box-sizing: border-box;
    height: 88px;
    padding: 0 16px 0 var(--gutter, 24px);
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .beside {
    flex: 1 1 0;
    min-width: 220px;
    display: flex;
    align-items: center;
  }
  .reason {
    margin: 0;
    font-weight: 800;
    font-size: 15px;
    letter-spacing: 1.2px;
    line-height: 1.2;
    text-transform: uppercase;
    color: var(--mc-text-red);
  }
  .watch {
    max-width: 380px;
    min-width: 0;
  }
  .edit {
    flex: none;
    width: 150px;
    height: 62px;
    --mc-button-size: 16px;
  }
  .open {
    flex: 0 1 425px;
    min-width: 240px;
    height: 62px;
    --mc-button-size: 22px;
  }
  :host([phone]) {
    height: 80px;
    padding: 0 12px;
  }
  :host([phone]) .beside {
    display: none;
  }
  :host([phone]) .edit,
  :host([phone]) .open {
    flex: 1 1 0;
    width: auto;
    min-width: 0;
    height: 48px;
    --mc-button-size: 15px;
  }
`;
// src/components/briefing/mc-briefing-action-bar/McBriefingActionBar.ts
/**
* # Briefing action bar
* The ink bar at the foot: EDIT DECKS (a phone DECKS) and the one red OPEN ISSUE button. Beside the buttons on a wide screen (a
* phone has the watch strip above its bar instead) it says why Open waits in red words (a deck setup would refuse, a call still to
* answer) or, with nothing to say, holds the "Let people watch this game" toggle. Open stays in place, dimmed, while it cannot be
* pressed, and is a focus stop (`open`) only when it can: the pad primary goes forward only when it can. Edit decks is always a
* stop (`edit-decks`).
*
* @element mc-briefing-action-bar
* @prop model - `ActionBarModel`.
* @attr phone - Two equal buttons across the bar, the reason and the toggle on the strip above it.
* @fires mc-briefing - `{ type: "edit-decks" }`, `{ type: "open" }` and `{ type: "watch" }`.
*/
var McBriefingActionBar = class extends BriefingElement {
	static styles = [ThemeStyles, McBriefingActionBarStyles];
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
	/** The Edit decks button: where focus returns when the "which deck?" chooser (opened from it) closes. */
	get editButton() {
		return this.renderRoot.querySelector("[data-stop=\"edit-decks\"]");
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const beside = this.phone ? A : m.reason ? b`<p class="reason">${m.reason}</p>` : m.watch ? b`<mc-briefing-watch-toggle
              class="watch"
              onink
              .stop=${"watch"}
              .label=${m.watch.label}
              ?checked=${m.watch.on}
            ></mc-briefing-watch-toggle>` : A;
		return b`<div class="beside">${beside}</div>
      <mc-button
        class="edit"
        kind="onInk"
        display
        data-stop="edit-decks"
        .label=${m.editLabel}
        @mc-press=${(event) => {
			event.stopPropagation();
			this.emit({ type: "edit-decks" });
		}}
      ></mc-button>
      <mc-hint-button
        class="open"
        kind="primary"
        display
        data-stop=${m.canOpen ? "open" : A}
        ?disabled=${!m.canOpen}
        .label=${m.openLabel}
        .glyph=${m.canOpen && !this.phone ? m.openGlyph : null}
        @mc-press=${(event) => {
			event.stopPropagation();
			if (m.canOpen) this.emit({ type: "open" });
		}}
      ></mc-hint-button>`;
	}
};
// src/components/briefing/mc-briefing-action-bar/mc-briefing-action-bar.ts
if (!customElements.get("mc-briefing-action-bar")) customElements.define("mc-briefing-action-bar", McBriefingActionBar);
// src/components/briefing/mc-briefing-seat-header/mc-briefing-seat-header.styles.ts
var McBriefingSeatHeaderStyles = i`
  :host {
    display: flex;
    align-items: center;
    gap: 14px;
    min-width: 0;
    --portrait: 64px;
  }
  :host([phone]) {
    --portrait: 56px;
  }
  .portrait {
    position: relative;
    flex: none;
    width: var(--portrait);
    height: var(--portrait);
    background: var(--mc-fill-ink);
    border: 3px solid var(--mc-line-ink);
    box-sizing: border-box;
    overflow: hidden;
  }
  mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .name {
    font-size: 26px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  :host([phone]) .name {
    font-size: 22px;
  }
  .chips {
    display: flex;
    gap: 6px;
  }
`;
// src/components/briefing/mc-briefing-seat-header/McBriefingSeatHeader.ts
/**
* # Briefing seat header
* The seat hero above its prompt: the roster own portrait (`art/heroes`) in a 3px ink frame, "SEAT 1 · COLOSSUS" in Bangers and the
* deck aspect chips under the name (the same chips the role tiles wear).
*
* @element mc-briefing-seat-header
* @prop model - `SeatHeaderModel`.
* @attr phone - The phone size: a 56px portrait instead of 64px.
*/
var McBriefingSeatHeader = class extends i$1 {
	static styles = [ThemeStyles, McBriefingSeatHeaderStyles];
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
		return b`<div class="portrait">
        ${m.picture?.src ? b`<mc-picture-tile .picture=${m.picture} ground="ink" .frame=${0}></mc-picture-tile>` : A}
      </div>
      <div class="text">
        <span class="name display">${m.title}</span>
        ${m.stamps.length > 0 ? b`<span class="chips"
                >${m.stamps.map((stamp) => b`<mc-aspect-chip aspect=${stamp.aspect} label=${stamp.label}></mc-aspect-chip>`)}</span
              >` : A}
      </div>`;
	}
};
// src/components/briefing/mc-briefing-seat-header/mc-briefing-seat-header.ts
if (!customElements.get("mc-briefing-seat-header")) customElements.define("mc-briefing-seat-header", McBriefingSeatHeader);
// src/components/briefing/mc-briefing-call-head/mc-briefing-call-head.styles.ts
var McBriefingCallHeadStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  mc-section-heading {
    margin-bottom: 4px;
  }
  .hint {
    margin: 0;
    font-weight: 800;
    font-size: 15px;
    letter-spacing: 1.2px;
    line-height: 1.2;
    text-transform: uppercase;
    color: var(--mc-text-red);
  }
`;
// src/components/briefing/mc-briefing-call-head/McBriefingCallHead.ts
/**
* # Briefing call head
* What every call opens with: the "YOUR CALL" heading, the red line saying why Open issue waits, and the seat header of a
* per-seat call.
*
* @element mc-briefing-call-head
* @prop model - `CallHeadModel`.
*/
var McBriefingCallHead = class extends i$1 {
	static styles = [ThemeStyles, McBriefingCallHeadStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-section-heading .label=${t("briefing.call.heading").toLocaleUpperCase()}></mc-section-heading>
      ${m.hint ? b`<p class="hint">${m.hint}</p>` : A}
      ${m.seat ? b`<mc-briefing-seat-header ?phone=${m.phone} .model=${m.seat}></mc-briefing-seat-header>` : A}`;
	}
};
// src/components/briefing/mc-briefing-call-head/mc-briefing-call-head.ts
if (!customElements.get("mc-briefing-call-head")) customElements.define("mc-briefing-call-head", McBriefingCallHead);
// src/components/briefing/mc-briefing-call-prompt/mc-briefing-call-prompt.styles.ts
var McBriefingCallPromptStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .quiet {
    opacity: 0.6;
  }
  .explain {
    margin: 0 0 4px;
    font-weight: 700;
    font-size: var(--mc-small-11);
    line-height: 1.4;
  }
  .rule {
    margin: 0;
    font-size: var(--mc-small-11);
    line-height: 1.45;
  }
`;
// src/components/briefing/mc-briefing-call-prompt/McBriefingCallPrompt.ts
/**
* # Briefing call prompt
* What a plain pick (role tiles, accept / decline, a list of options) says about its question: who is deciding (a decision for the
* whole table is labelled as that, never spoken as if "the team" were a character), the box plain words and the printed rule under
* its own "The rule" label.
*
* @element mc-briefing-call-prompt
* @prop model - `CallPromptModel`.
*/
var McBriefingCallPrompt = class extends i$1 {
	static styles = [
		ThemeStyles,
		BriefingTextStyles,
		McBriefingCallPromptStyles
	];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`${m.who ? b`<span class="label red">${m.who.toLocaleUpperCase()}</span>` : A}
      ${m.explain ? b`<p class="explain">${m.explain}</p>
              <span class="label quiet">${t("briefing.call.rule").toLocaleUpperCase()}</span>` : A}
      <p class="rule">${m.rule}</p>`;
	}
};
// src/components/briefing/mc-briefing-call-prompt/mc-briefing-call-prompt.ts
if (!customElements.get("mc-briefing-call-prompt")) customElements.define("mc-briefing-call-prompt", McBriefingCallPrompt);
// src/components/briefing/mc-briefing-option-tile/mc-briefing-option-tile.styles.ts
var McBriefingOptionTileStyles = i`
  :host {
    display: block;
    min-width: 0;
  }
  mc-press-card {
    height: 100%;
  }
  .tile {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-height: 56px;
    padding: 2px 4px 2px 2px;
  }
  .tile.striped {
    padding-left: 10px;
  }
  .tile.striped::before {
    content: "";
    position: absolute;
    left: -10px;
    top: -8px;
    bottom: -8px;
    width: 6px;
    background: var(--mc-fill-heal);
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-width: 0;
  }
  .name {
    flex: 0 1 auto;
    min-width: 0;
    font-size: 22px;
    line-height: 1.05;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chips {
    flex: none;
    display: inline-flex;
    gap: 6px;
  }
  .words.body {
    margin: 0;
  }
  .words.label {
    font-size: var(--mc-small-10);
  }
  .foot {
    margin-top: auto;
    font-size: var(--mc-small-10);
    opacity: 0.75;
  }
  .foot.cost,
  .foot.heal,
  .foot.red {
    opacity: 1;
  }
`;
// src/components/briefing/mc-briefing-option-tile/McBriefingOptionTile.ts
/**
* # Briefing option tile
* The tile the role call, the modular-set call and the easier-start toggle share: a framed paper card (`mc-press-card`) with
* a Bangers name (and aspect chips at its right end), a few words and a label at its foot, all one press. A tile that cannot
* be picked is dimmed and says why in words (never dimmed alone) and takes no press and no focus stop; one already chosen
* wears a heal-green stripe and its words; a switched-on tile (the easier start) wears the 4px red frame, and its words say
* the state too.
*
* @element mc-briefing-option-tile
* @prop tile - `OptionTileModel`.
* @fires mc-briefing - When the tile action is a `BriefingDetail`.
* @fires mc-pressed - `PressDetail` whose `action` is the tile action, when it is not (a role step the owner handles).
*/
var McBriefingOptionTile = class extends BriefingElement {
	static styles = [
		ThemeStyles,
		BriefingTextStyles,
		McBriefingOptionTileStyles
	];
	static properties = { tile: { attribute: false } };
	constructor() {
		super();
		this.tile = null;
	}
	render() {
		const tile = this.tile;
		if (!tile) return A;
		return b`<mc-press-card
      .stop=${tile.available ? tile.stop : ""}
      .action=${tile.available ? tile.action : null}
      ?dim=${!tile.available && !tile.stripe}
      ?selected=${tile.on === true}
    >
      <div class="tile ${tile.stripe ? "striped" : ""}">
        <div class="head">
          <span class="name display">${tile.title}</span>
          ${tile.chips && tile.chips.length > 0 ? b`<span class="chips"
                  >${tile.chips.map((chip) => b`<mc-aspect-chip aspect=${chip.aspect} label=${chip.label}></mc-aspect-chip>`)}</span
                >` : A}
        </div>
        <span class=${tile.bodyWarn ? "words label red" : "words body"}>${tile.body}</span>
        ${tile.footer ? b`<span class="foot label ${tile.footerTone ?? ""}">${tile.footer}</span>` : A}
      </div>
    </mc-press-card>`;
	}
};
// src/components/briefing/mc-briefing-option-tile/mc-briefing-option-tile.ts
if (!customElements.get("mc-briefing-option-tile")) customElements.define("mc-briefing-option-tile", McBriefingOptionTile);
// src/components/briefing/mc-briefing-modular/mc-briefing-modular.styles.ts
var McBriefingModularStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
    container-type: inline-size;
  }
  .question,
  .explain {
    margin: 0;
  }
  .explain {
    margin-bottom: 2px;
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  mc-briefing-option-tile {
    min-height: 78px;
    --name-size: 18px;
  }
  .lines {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: var(--mc-small-11);
  }
  .lines p {
    margin: 0;
  }
  @container (min-width: 640px) {
    .tiles {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
`;
// src/components/briefing/mc-briefing-modular/McBriefingModular.ts
/** A set tile as the shared tile takes it: picking it answers with the set id; a chosen set wears the stripe and its words. */
function modularTileModel(tile) {
	const footerTone = tile.status === "chosen" ? "heal" : tile.status === "reusable" ? "cost" : "red";
	return {
		stop: `call-option:${tile.id}`,
		action: {
			type: "answer",
			picked: [tile.id]
		},
		title: tile.name,
		body: tile.detail,
		...tile.statusLabel ? {
			footer: tile.statusLabel,
			footerTone
		} : {},
		available: tile.available,
		...tile.status === "chosen" ? { stripe: true } : {}
	};
}
/**
* # Briefing modular-set call
* The modular-set call: the question, its one-line explanation, one tile per set and the two lines under them (the checked-off rule,
* "what is a genre set"). A set already chosen wears a heal-green stripe and its words; one checked off is dimmed and says so in words
* as well as tone. Plain drawing over `ModularSetCallView` (`view/campaign-modular-call-model.ts`), its sentences already in the
* player language (`modularViewIn`). A tile press answers with the set id.
*
* @element mc-briefing-modular
* @prop view - `ModularSetCallView`.
* @fires mc-briefing - `{ type: "answer", picked: [setId] }`.
*/
var McBriefingModular = class extends i$1 {
	static styles = [
		ThemeStyles,
		BriefingTextStyles,
		McBriefingModularStyles
	];
	static properties = { view: { attribute: false } };
	constructor() {
		super();
		this.view = null;
	}
	render() {
		const view = this.view;
		if (!view) return A;
		return b`<p class="question row-title">${view.question}</p>
      <p class="explain body">${view.explain}</p>
      <div class="tiles">
        ${view.tiles.map((tile) => b`<mc-briefing-option-tile .tile=${modularTileModel(tile)}></mc-briefing-option-tile>`)}
      </div>
      <div class="lines body">
        ${view.rule !== null ? b`<p>${view.rule}</p>` : A}
        <p>${view.whatIs}</p>
      </div>`;
	}
};
// src/components/briefing/mc-briefing-modular/mc-briefing-modular.ts
if (!customElements.get("mc-briefing-modular")) customElements.define("mc-briefing-modular", McBriefingModular);
// src/components/briefing/shared/BriefingInspectPress.ts
/**
* A press that opens one card in Inspect and answers nothing: a tap and a hold (the pad Inspect) both carry the card's
* `inspect` detail, from the one derivation (`inspectOf`), so every card picture and "Inspect" chip behaves the same.
* With no `card` it presses nothing. A subclass draws it (`render`) and keeps its own stop.
*
* @prop card - The card it opens (with a `choice` that adds "Take this card" to Inspect).
* @fires mc-pressed - `PressDetail` whose `action` is the inspect detail.
*/
var BriefingInspectPress = class extends McPress {
	static properties = {
		...McPress.properties,
		card: { attribute: false }
	};
	constructor() {
		super();
		this.card = null;
	}
	willUpdate(changed) {
		if (changed.has("card")) {
			const detail = this.card ? inspectOf(this.card) : null;
			this.action = detail;
			this.holdAction = detail;
		}
	}
};
// src/components/briefing/mc-briefing-card-thumb/mc-briefing-card-thumb.styles.ts
var McBriefingCardThumbStyles = [BriefingPressStyles, i`
    :host {
      position: relative;
      flex: none;
      width: var(--thumb-width, auto);
      height: var(--thumb-height, auto);
      aspect-ratio: 1 / 1.42;
    }
    :host([shape="landscape"]) {
      aspect-ratio: 1.42 / 1;
    }
    :host([shape="square"]) {
      aspect-ratio: 1 / 1;
    }
    mc-picture-tile {
      width: 100%;
      height: 100%;
      pointer-events: none;
    }
    .badge {
      position: absolute;
      top: 3px;
      right: 3px;
      width: 22px;
      height: 22px;
      padding: 4px;
      box-sizing: border-box;
      border-radius: 50%;
      background: color-mix(in srgb, var(--mc-fill-ink) 85%, transparent);
      color: var(--mc-text-paper);
      pointer-events: none;
    }
  `];
// src/components/briefing/mc-briefing-card-thumb/McBriefingCardThumb.ts
/**
* # Briefing card thumb
* A card as a picture a row or a tile shows: the scan on a parchment ground (a word in its place while it loads or when
* there is none), an ink frame and, when asked, a magnifier badge. A tap or a hold opens the card in Inspect and answers
* nothing, so reading a card can never record a choice; on desktop the mouse over it raises the card hover popover
* (the composed `mc-card-art`, hover only, since this press owns the hold). With no `card` it is the plain frame and presses nothing. Its focus stop is the `stop` it is given, with
* Inspect for a pad hold. Its size is its owner: set `--thumb-width` or `--thumb-height` (the other follows the shape).
*
* @element mc-briefing-card-thumb
* @prop picture - The scan (`PictureSource`).
* @prop card - The card it opens in Inspect; none for a plain frame.
* @attr shape - `portrait` (default) | `landscape` (a scheme) | `square`.
* @attr badge - Draw the magnifier badge on the picture.
* @fires mc-pressed - `PressDetail` whose `action` is the inspect detail.
* @fires mc-card-hover - From the `mc-card-art` it draws.
*/
var McBriefingCardThumb = class extends BriefingInspectPress {
	static styles = [McBriefingCardThumbStyles];
	static properties = {
		...BriefingInspectPress.properties,
		picture: { attribute: false },
		shape: {
			type: String,
			reflect: true
		},
		badge: { type: Boolean },
		hoverCardId: {
			type: String,
			attribute: "hover-card-id"
		}
	};
	constructor() {
		super();
		this.picture = null;
		this.shape = "portrait";
		this.badge = false;
		this.hoverCardId = "";
	}
	render() {
		return b`<mc-card-art
        hover-only
        card-id=${this.card?.cardId ?? this.hoverCardId}
        .picture=${this.picture}
        ground="parchment"
        .frame=${2}
      ></mc-card-art>
      ${this.badge ? b`<span class="badge" aria-hidden="true">
              ${w`<svg viewBox="0 0 26 26" width="100%" height="100%"><circle cx="11" cy="11" r="5.5" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M15 15 L20 20" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>`}
            </span>` : A}`;
	}
};
// src/components/briefing/mc-briefing-card-thumb/mc-briefing-card-thumb.ts
if (!customElements.get("mc-briefing-card-thumb")) customElements.define("mc-briefing-card-thumb", McBriefingCardThumb);
// src/components/briefing/mc-briefing-options/mc-briefing-options.styles.ts
var McBriefingOptionsStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
    min-width: 0;
  }
  .pair {
    display: flex;
    gap: 12px;
  }
  .grid {
    align-self: stretch;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
    gap: 12px;
  }
  .grid.cards {
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  }
  .cell {
    display: flex;
    align-items: stretch;
    gap: 12px;
    --thumb-height: 76px;
  }
  .cell mc-button {
    flex: 1;
    min-width: 0;
    min-height: 76px;
  }
  mc-button {
    min-height: 44px;
  }
  mc-button.decline,
  mc-button.accept,
  mc-hint-button.confirm {
    width: 160px;
    height: 44px;
  }
`;
// src/components/briefing/mc-briefing-options/McBriefingOptions.ts
/**
* # Briefing options
* A plain pick of options (single or multi): one button per option in a wrapped grid, each option beside its card picture when every
* option is a card (the picture opens Inspect and answers nothing; the option own button takes it). A single pick answers on the
* press; a multi pick toggles and Confirm (enabled once exactly `count` are chosen) submits them. An optional pick adds Decline. A
* random draw is "Take it" and Decline. The list is as long as it is: the page scrolls, there are no pages. Stop keys:
* `call-option:<id>`, `call-inspect:<id>`, `call-confirm`, `call-decline`, `call-accept`.
*
* @element mc-briefing-options
* @prop model - `OptionsModel`.
* @fires mc-briefing - `{ type: "answer", picked }`, or an `inspect` from a card picture.
*/
var McBriefingOptions = class extends BriefingElement {
	static styles = [ThemeStyles, McBriefingOptionsStyles];
	static properties = {
		model: { attribute: false },
		picking: { state: true }
	};
	constructor() {
		super();
		this.model = null;
		this.picking = [];
	}
	/** The model changed under the same question (the offer is the engine's): a choice no longer offered is dropped. */
	willUpdate(changed) {
		if (!changed.has("model")) return;
		const kept = this.#offered(this.picking);
		if (kept.length !== this.picking.length) this.picking = kept;
	}
	updated(changed) {
		super.updated(changed);
		if (changed.has("picking") || changed.has("model")) this.emitRendered();
	}
	/** `ids` that are among the options the model offers now. */
	#offered(ids) {
		const offered = new Set(this.model?.options.map((option) => option.id));
		return ids.filter((id) => offered.has(id));
	}
	#answer(picked) {
		this.emit({
			type: "answer",
			picked
		});
	}
	#stop = (event) => event.stopPropagation();
	#toggle(id) {
		const m = this.model;
		if (!m) return;
		if (m.count <= 1) return this.#answer([id]);
		this.picking = this.picking.includes(id) ? this.picking.filter((one) => one !== id) : [...this.picking, id];
	}
	#decline() {
		return b`<mc-button
      class="decline"
      kind=${this.model?.random ? "secondary" : "quiet"}
      data-stop="call-decline"
      .label=${t("prompt.decline")}
      @mc-press=${(event) => {
			this.#stop(event);
			this.#answer([]);
		}}
    ></mc-button>`;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		if (m.random) return b`<div class="pair">
        ${this.#decline()}
        <mc-button
          class="accept"
          kind="primary"
          data-stop="call-accept"
          .label=${t("briefing.call.accept")}
          @mc-press=${(event) => {
			this.#stop(event);
			this.#answer([m.acceptValue]);
		}}
        ></mc-button>
      </div>`;
		const ready = this.#offered(this.picking).length === m.count;
		return b`<div class=${m.options.some((option) => option.card) ? "grid cards" : "grid"}>
        ${c(m.options, (option) => option.id, (option) => {
			const button = b`<mc-button
              kind="secondary"
              wrap
              data-stop=${`call-option:${option.id}`}
              ?selected=${this.picking.includes(option.id)}
              .label=${option.label}
              @mc-press=${(event) => {
				this.#stop(event);
				this.#toggle(option.id);
			}}
            ></mc-button>`;
			return option.card ? b`<div class="cell">
                  <mc-briefing-card-thumb
                    .stop=${`call-inspect:${option.id}`}
                    .card=${{
				cardId: option.card.cardId,
				name: option.card.name
			}}
                    .picture=${option.card.picture}
                    shape=${option.card.shape}
                    badge
                  ></mc-briefing-card-thumb>
                  ${button}
                </div>` : button;
		})}
      </div>
      ${m.count > 1 ? b`<mc-hint-button
              class="confirm"
              kind="primary"
              data-stop=${ready ? "call-confirm" : A}
              ?disabled=${!ready}
              .label=${t("briefing.call.confirm")}
              .glyph=${ready ? m.confirmGlyph : null}
              @mc-press=${(event) => {
			this.#stop(event);
			if (ready) this.#answer(this.#offered(this.picking));
		}}
            ></mc-hint-button>` : A}
      ${m.optional ? this.#decline() : A}`;
	}
};
// src/components/briefing/mc-briefing-options/mc-briefing-options.ts
if (!customElements.get("mc-briefing-options")) customElements.define("mc-briefing-options", McBriefingOptions);
var THWART_TEXT = /\bthwart|remove (?:\d+|x|all|1) threat|remove threat/i;
var ATTACK_TEXT = /\battack|\bdeal \w+ damage|\bstun/i;
function leanOfText(text) {
	const thwart = THWART_TEXT.test(text);
	const attack = ATTACK_TEXT.test(text);
	return thwart && attack ? "both" : thwart ? "thwart" : attack ? "attack" : "none";
}
/** Which of THW / ATK the hero leans toward, from the printed stats. */
function heroLeanOf(atk, thw) {
	if (atk === null || thw === null || atk === thw) return "none";
	return thw > atk ? "thwart" : "attack";
}
var label = (aspect) => aspectStampOf(aspect).label;
var deckLabelOf = (aspects) => aspects.length === 0 ? "current" : aspects.map(label).join(" + ");
function scoreCard(card, ctx) {
	let score = 0;
	const aspectClauses = [];
	const otherClauses = [];
	if (!ctx.deckAspects.includes(card.aspect)) {
		score += 3;
		aspectClauses.push(`Gives ${ctx.heroName} ${label(card.aspect)}, which the ${deckLabelOf(ctx.deckAspects)} deck lacks`);
	} else {
		score += 1;
		aspectClauses.push(`Strengthens the ${label(card.aspect)} deck`);
	}
	const heroLean = heroLeanOf(ctx.atk, ctx.thw);
	const lean = leanOfText(card.text);
	if (heroLean !== "none" && (lean === heroLean || lean === "both")) {
		score += lean === "both" ? 1 : 2;
		otherClauses.push(heroLean === "thwart" ? `Thwart effect suits ${ctx.heroName}'s THW ${ctx.thw} vs ATK ${ctx.atk}` : `Attack effect suits ${ctx.heroName}'s ATK ${ctx.atk} vs THW ${ctx.thw}`);
	}
	if (card.cost !== null && card.cost <= 2) {
		score += 2;
		otherClauses.push(card.cost === 0 ? "Free to play" : `Cheap: costs ${card.cost}`);
	}
	return {
		score,
		clauses: [...aspectClauses, ...otherClauses]
	};
}
var ROLE_BUILD_START = {
	aspect: null,
	selected: null
};
/**
* The cards of one role-building choice, ordered recommended-first and narrowed by the aspect chip. The
* recommendation is computed over every option, so a filter hides a recommendation but never changes which cards
* are recommended.
*/
function roleBuildOf(cards, ctx, state) {
	const scored = cards.map((card) => ({
		card,
		...scoreCard(card, ctx)
	})).sort((a, b) => b.score - a.score || (a.card.cost ?? 99) - (b.card.cost ?? 99) || a.card.name.localeCompare(b.card.name) || a.card.id.localeCompare(b.card.id));
	const pickedNames = /* @__PURE__ */ new Set();
	const recommendedIds = /* @__PURE__ */ new Map();
	for (const entry of scored) {
		if (recommendedIds.size >= 3) break;
		if (pickedNames.has(entry.card.name)) continue;
		pickedNames.add(entry.card.name);
		recommendedIds.set(entry.card.id, `${entry.clauses.slice(0, 2).join(". ")}.`);
	}
	const viewOf = (card) => ({
		id: card.id,
		label: card.label,
		name: card.name,
		aspect: aspectStampOf(card.aspect),
		cost: card.cost,
		recommended: recommendedIds.has(card.id),
		reason: recommendedIds.get(card.id) ?? null
	});
	const byName = (a, b) => a.label.localeCompare(b.label) || a.id.localeCompare(b.id);
	const shown = (view) => state.aspect === null || view.aspect.aspect === state.aspect;
	const recommended = scored.filter((entry) => recommendedIds.has(entry.card.id)).map((entry) => viewOf(entry.card));
	const all = cards.map(viewOf).sort(byName);
	return {
		noun: cards[0]?.type ?? "event",
		chips: [{
			aspect: null,
			label: "All",
			count: cards.length,
			selected: state.aspect === null
		}, ...ctx.roleAspects.map((aspect) => ({
			aspect,
			label: label(aspect),
			count: cards.filter((card) => card.aspect === aspect).length,
			selected: state.aspect === aspect
		}))],
		recommended: recommended.filter(shown),
		rest: all.filter((view) => !view.recommended && shown(view)),
		all
	};
}
/**
* True when `pending` is a role-building pick: an optional single event or upgrade, per seat, every option within the
* seat's role's two aspects. Detected by shape (never by campaign id), like `isRoleChoice`.
*/
function isRoleBuildChoice(pending, role, cardOf) {
	if (!role || pending.random || !pending.optional || pending.count !== 1 || pending.seatNumber === null) return false;
	if (pending.options.length === 0) return false;
	return pending.options.every((id) => {
		const card = cardOf(id);
		return !!card && (card.type === "event" || card.type === "upgrade") && role.aspects.includes(card.aspect ?? "");
	});
}
/**
* The role a seat took: the answer it gave to this briefing's role question (composing re-runs from the top on every
* answer, so a role picked a moment ago is in `answers` before it is in the seat's log), else its `role` log field.
*/
function seatRoleOf(seat, roles, answers = []) {
	const answered = [...answers].reverse().find((answer) => answer.seatNumber === seat?.seatNumber && roles.some((role) => role.id === answer.picked[0]));
	if (answered) return roles.find((role) => role.id === answered.picked[0]) ?? null;
	const field = seat?.fields["role"];
	if (field?.kind !== "choice") return null;
	return roles.find((role) => role.id === field.option) ?? null;
}
/** Choosing a chip narrows the list; tapping it again (or "All") clears it. */
function setRoleBuildFilter(state, aspect) {
	return {
		...state,
		aspect: state.aspect === aspect ? null : aspect
	};
}
/** A card opens its confirm step; one that isn't on offer can't. */
function selectRoleBuildCard(state, view, id) {
	return view.all.some((card) => card.id === id) ? {
		...state,
		selected: id
	} : state;
}
/** Back keeps the filter, so the list returns to the same place. */
var backFromRoleBuild = (state) => ({
	...state,
	selected: null
});
/** The one answer Confirm records, or null when nothing is selected. */
function confirmedRoleBuildCard(state, view) {
	return view.all.find((card) => card.id === state.selected)?.id ?? null;
}
// src/components/briefing/mc-briefing-confirm-bar/mc-briefing-confirm-bar.styles.ts
var McBriefingConfirmBarStyles = i`
  :host {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    min-width: 0;
    container-type: inline-size;
  }
  mc-button,
  mc-hint-button {
    height: 48px;
  }
  .back,
  .confirm {
    flex: 0 1 180px;
    min-width: 0;
  }
  /* Inspect under Back on a wide bar. */
  .read {
    order: 3;
    flex: 0 0 180px;
    height: 44px;
  }
  /* A narrow bar puts Back, Inspect and Confirm in one row, so the bar is one button tall and can be pinned. */
  @container (max-width: 559px) {
    :host {
      flex-wrap: nowrap;
    }
    .back {
      flex: 0 0 27%;
    }
    .read {
      order: 0;
      flex: 0 0 29%;
      height: 48px;
    }
    .confirm {
      flex: 1 1 0;
    }
  }
`;
// src/components/briefing/mc-briefing-confirm-bar/McBriefingConfirmBar.ts
/**
* # Briefing confirm bar
* The Back / Confirm bar under a confirm step (the role, a role-building card): only Confirm records the answer, Back returns to
* the choice. An optional quiet Inspect button sits with them (in the same row on a narrow bar, under them on a wide one). Confirm
* is the screen forward button, so it carries the pad Start glyph and its stop is one of the page forward stops.
*
* @element mc-briefing-confirm-bar
* @prop model - `ConfirmBarModel`.
* @fires mc-briefing-step - `{ type: "back" }`, `{ type: "confirm" }` or `{ type: "read" }`, for the call that owns the step.
*/
var McBriefingConfirmBar = class extends i$1 {
	static styles = [ThemeStyles, McBriefingConfirmBarStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	#step = (type) => (event) => {
		event.stopPropagation();
		raiseStep(this, { type });
	};
	render() {
		const m = this.model;
		if (!m) return A;
		const read = m.stops.read;
		return b`<mc-button
        class="back"
        kind="secondary"
        data-stop=${m.stops.back}
        .label=${t("common.back")}
        @mc-press=${this.#step("back")}
      ></mc-button>
      ${read ? b`<mc-button
              class="read"
              kind="quiet"
              data-stop=${read}
              .label=${t("decks.card.inspect")}
              @mc-press=${this.#step("read")}
            ></mc-button>` : A}
      <mc-hint-button
        class="confirm"
        kind="primary"
        data-stop=${m.stops.confirm}
        .label=${t("briefing.call.confirm")}
        .glyph=${m.glyph}
        @mc-press=${this.#step("confirm")}
      ></mc-hint-button>`;
	}
};
// src/components/briefing/mc-briefing-confirm-bar/mc-briefing-confirm-bar.ts
if (!customElements.get("mc-briefing-confirm-bar")) customElements.define("mc-briefing-confirm-bar", McBriefingConfirmBar);
// src/components/briefing/mc-briefing-role-build-list/cost-line.ts
/** "Cost 2 · Justice": the cost in the player language, then the aspect name. */
function costLineOf(card) {
	return `${card.cost === null ? t("briefing.call.costX") : t("briefing.call.cost", { cost: card.cost })} · ${aspectStampOf(card.aspect.aspect, artLanguageNow()).label}`;
}
// src/components/briefing/mc-briefing-role-build-card/mc-briefing-role-build-card.styles.ts
var McBriefingRoleBuildCardStyles = i`
  :host {
    display: block;
    padding: 14px;
    border: 2px solid var(--mc-line-ink);
    min-width: 0;
  }
  .title {
    margin: 0 0 10px;
    font-size: 28px;
    line-height: 1;
    overflow-wrap: anywhere;
  }
  .title.phone {
    font-size: 24px;
  }
  .body-row {
    display: flex;
    gap: 14px;
    align-items: flex-start;
    --thumb-width: 150px;
  }
  .body-row.phone {
    --thumb-width: 120px;
  }
  .text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .name {
    font-weight: 700;
    font-size: 13px;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
  .name.cost {
    margin-top: -6px;
  }
  .note {
    font-size: var(--mc-small-11);
    line-height: 1.45;
    opacity: 0.75;
  }
`;
// src/components/briefing/mc-briefing-role-build-card/McBriefingRoleBuildCard.ts
/**
* # Briefing role-building confirm card
* Role-building confirm step: "ADD DROP KICK TO COLOSSUS DECK?". The card picture beside its name, cost, why it is recommended
* (when it is) and what taking it does. Only Confirm (the bar under it) records the card; Back returns to the same place in the
* list; Inspect reads the card. The picture is the card, not a press: the bar has the Inspect button.
*
* @element mc-briefing-role-build-card
* @prop model - `RoleBuildCardModel`.
*/
var McBriefingRoleBuildCard = class extends i$1 {
	static styles = [
		ThemeStyles,
		BriefingTextStyles,
		McBriefingRoleBuildCardStyles
	];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const { card } = m;
		return b`<h3 class="title display ${m.phone ? "phone" : ""}">
        ${t("briefing.call.build.confirmTitle", {
			card: card.name,
			hero: m.heroName
		}).toLocaleUpperCase()}
      </h3>
      <div class="body-row ${m.phone ? "phone" : ""}">
        <mc-briefing-card-thumb .picture=${m.picture} .hoverCardId=${card.id}></mc-briefing-card-thumb>
        <div class="text">
          <span class="name">${card.label}</span>
          <span class="name cost">${costLineOf(card)}</span>
          ${card.reason ? b`<span class="note">${t("briefing.call.build.recommendedReason", { reason: card.reason })}</span>` : A}
          <span class="note">${t(`briefing.call.build.confirmDetail_${m.noun}`)}</span>
        </div>
      </div>`;
	}
};
// src/components/briefing/mc-briefing-role-build-card/mc-briefing-role-build-card.ts
if (!customElements.get("mc-briefing-role-build-card")) customElements.define("mc-briefing-role-build-card", McBriefingRoleBuildCard);
// src/components/briefing/mc-briefing-role-build-option/mc-briefing-role-build-option.styles.ts
var McBriefingRoleBuildOptionStyles = i`
  :host {
    display: block;
    min-width: 0;
  }
  .rec {
    display: flex;
    gap: 12px;
    padding: 8px 8px 8px 0;
    --thumb-width: 104px;
  }
  .rec-text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .tag {
    align-self: flex-start;
    padding: 0 6px;
    background: var(--mc-fill-red);
    color: var(--mc-text-paper);
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 1.2px;
    line-height: 18px;
  }
  .rec-name {
    margin-top: 2px;
    font-weight: 800;
    font-size: 14px;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .reason {
    font-size: var(--mc-small-11);
    line-height: 1.45;
    opacity: 0.75;
  }
  .rec-buttons {
    display: flex;
    gap: 6px;
    margin-top: auto;
  }
  .rec-buttons mc-button {
    flex: 1;
    height: 40px;
  }
  .cell {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    padding: 2px 0;
    --thumb-width: 100%;
  }
  .cell .art {
    width: 100%;
  }
  .read-block {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding-top: 2px;
  }
  .read {
    inset: 0;
  }
  .cell-name {
    font-weight: 800;
    font-size: var(--mc-small-11);
    line-height: 1.25;
    min-height: 3.7em;
    overflow-wrap: anywhere;
  }
  .cell-cost {
    font-size: var(--mc-small-10);
    opacity: 0.75;
  }
  .cell mc-button {
    height: 36px;
  }
`;
// src/components/briefing/mc-briefing-role-build-option/McBriefingRoleBuildOption.ts
var NONE$2 = { src: null };
/**
* # Briefing role-building option
* One role-building card, in the one presentation both groups share: the card picture (a tap or hold reads it in Inspect,
* which offers "Take this card"), the name and a Take button, as the `recommended` layout (a RECOMMENDED tag, a reason and
* an Inspect button beside Take) or as a grid cell (the name and cost read the card too). Only Take raises the step that
* opens the confirm. Stops: `rb-card:<id>` (the picture), `rb-take:<id>`, `rb-inspect:<id>` (recommended) and `rb-read:<id>`
* (a cell's name and cost).
*
* @element mc-briefing-role-build-option
* @prop card - `RoleBuildCardView`.
* @prop picture - The card picture.
* @attr recommended - The recommended layout.
* @fires mc-briefing-step - `{ type: "take", id }`.
* @fires mc-briefing - `{ type: "inspect", cardId, name, choice }`.
*/
var McBriefingRoleBuildOption = class extends BriefingElement {
	static styles = [
		ThemeStyles,
		BriefingTextStyles,
		McBriefingRoleBuildOptionStyles
	];
	static properties = {
		card: { attribute: false },
		picture: { attribute: false },
		recommended: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.card = null;
		this.picture = null;
		this.recommended = false;
	}
	#inspectCard(card) {
		return {
			cardId: card.id,
			name: card.name,
			choice: {
				optionId: card.id,
				label: t("briefing.call.takeThis")
			}
		};
	}
	#take(card) {
		return b`<mc-button
      kind=${this.recommended ? "primary" : "secondary"}
      data-stop=${`rb-take:${card.id}`}
      .label=${t("briefing.call.take")}
      @mc-press=${(event) => {
			event.stopPropagation();
			raiseStep(this, {
				type: "take",
				id: card.id
			});
		}}
    ></mc-button>`;
	}
	#thumb(card) {
		return b`<mc-briefing-card-thumb
      class="art"
      .stop=${`rb-card:${card.id}`}
      .card=${this.#inspectCard(card)}
      .picture=${this.picture ?? NONE$2}
      badge
    ></mc-briefing-card-thumb>`;
	}
	render() {
		const card = this.card;
		if (!card) return A;
		if (this.recommended) return b`<div class="rec">
        ${this.#thumb(card)}
        <div class="rec-text">
          <span class="tag">${t("briefing.call.build.recommended").toLocaleUpperCase()}</span>
          <span class="rec-name">${card.label}</span>
          <span class="reason">${card.reason ?? ""}</span>
          <div class="rec-buttons">
            <mc-button
              kind="quiet"
              data-stop=${`rb-inspect:${card.id}`}
              .label=${t("decks.card.inspect")}
              @mc-press=${(event) => {
			event.stopPropagation();
			this.emit(inspectOf(this.#inspectCard(card)));
		}}
            ></mc-button>
            ${this.#take(card)}
          </div>
        </div>
      </div>`;
		const detail = inspectOf(this.#inspectCard(card));
		return b`<div class="cell">
      ${this.#thumb(card)}
      <div class="read-block">
        <mc-hit-area class="read" .stop=${`rb-read:${card.id}`} .action=${detail} .holdAction=${detail}></mc-hit-area>
        <span class="cell-name">${card.label}</span>
        <span class="cell-cost">${costLineOf(card)}</span>
      </div>
      ${this.#take(card)}
    </div>`;
	}
};
// src/components/briefing/mc-briefing-role-build-option/mc-briefing-role-build-option.ts
if (!customElements.get("mc-briefing-role-build-option")) customElements.define("mc-briefing-role-build-option", McBriefingRoleBuildOption);
// src/components/briefing/mc-briefing-role-build-list/mc-briefing-role-build-list.styles.ts
var McBriefingRoleBuildListStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    padding: 0 4px;
  }
  .group-label {
    margin: 6px 0 0;
    font-weight: 800;
    font-size: var(--mc-small-11);
    letter-spacing: 1.2px;
    opacity: 0.7;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
    gap: 8px;
  }
`;
// src/components/briefing/mc-briefing-role-build-list/McBriefingRoleBuildList.ts
var NONE$1 = { src: null };
/**
* # Briefing role-building list
* Role-building card list: a "Recommended for you" group (a picture, a RECOMMENDED tag, the name, a one-line reason, Inspect and
* Take) and then every other card as a grid of pictures with name, cost and aspect, and a Take button each. A tap on a picture or
* its name reads the card in Inspect (which offers "Take this card"); only Take opens the confirm step. Every card keeps its stops:
* `rb-card:<id>` (the picture), `rb-take:<id>`, `rb-inspect:<id>` (recommended) and `rb-read:<id>` (a grid card name and cost).
*
* @element mc-briefing-role-build-list
* @prop model - `RoleBuildListModel`.
* @fires mc-briefing-step - `{ type: "take", id }`.
* @fires mc-briefing - `{ type: "inspect", cardId, name, choice }`, from a picture, a name or Inspect.
*/
var McBriefingRoleBuildList = class extends BriefingElement {
	static styles = [
		ThemeStyles,
		BriefingTextStyles,
		McBriefingRoleBuildListStyles
	];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	/** The section label above a group: "RECOMMENDED FOR YOU", then "ALL OTHER EVENTS" (or "ALL EVENTS" with none recommended). */
	#label(view, first) {
		if (first && view.recommended.length > 0) return t("briefing.call.build.recommendedHeading");
		const key = view.recommended.length > 0 ? "others" : "all";
		return t(`briefing.call.build.${key}_${view.noun}`);
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const { view, pictures } = m;
		return b`${view.recommended.length > 0 ? b`<span class="group-label">${this.#label(view, true).toLocaleUpperCase()}</span> ${c(view.recommended, (card) => card.id, (card) => b`<mc-briefing-role-build-option
                  recommended
                  .card=${card}
                  .picture=${pictures.get(card.id) ?? NONE$1}
                ></mc-briefing-role-build-option>`)}` : A}
    ${view.rest.length > 0 ? b`<span class="group-label">${this.#label(view, false).toLocaleUpperCase()}</span>
            <div class="grid">
              ${c(view.rest, (card) => card.id, (card) => b`<mc-briefing-role-build-option
                    .card=${card}
                    .picture=${pictures.get(card.id) ?? NONE$1}
                  ></mc-briefing-role-build-option>`)}
            </div>` : A}`;
	}
};
// src/components/briefing/mc-briefing-role-build-list/mc-briefing-role-build-list.ts
if (!customElements.get("mc-briefing-role-build-list")) customElements.define("mc-briefing-role-build-list", McBriefingRoleBuildList);
// src/components/briefing/mc-briefing-role-build/mc-briefing-role-build.styles.ts
var McBriefingRoleBuildStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    min-height: 0;
    height: 100%;
    container-type: inline-size;
  }
  .intro {
    margin: 0;
    font-size: var(--mc-small-12);
    line-height: 1.4;
  }
  .chips {
    display: flex;
    gap: 6px;
    flex: none;
  }
  mc-chip {
    flex: 1 1 0;
    --chip-size: 15px;
    --chip-height: 44px;
  }
  .list,
  .confirm-scroll {
    flex: 1 1 0;
    min-height: 140px;
  }
  .none {
    opacity: 0.75;
  }
  .decline {
    flex: none;
    height: 52px;
  }
  .bar {
    flex: none;
  }
  /* A narrow call shrinks the chip words so "AGGRESSION 65" is not cut. */
  @container (max-width: 480px) {
    mc-chip {
      --chip-size: 12px;
    }
  }
`;
// src/components/briefing/mc-briefing-role-build/McBriefingRoleBuild.ts
var NONE = { src: null };
/**
* # Briefing role-building
* Role-building (MC32 p. 5): each player may take up to 1 event and 1 upgrade from their role two aspects. The call takes the whole
* screen under the heading and the seat header: an intro, the aspect filter chips, the card list in its own native scroller
* (`mc-briefing-role-build-list`) and Decline pinned at the foot; a card chosen with Take (or from Inspect "Take this card") opens the
* confirm step instead: the card (`mc-briefing-role-build-card`, scrolling on a screen too short for it) over the Back / Inspect /
* Confirm bar pinned at the foot, so Confirm is reachable without scrolling. The engine decides what may be chosen
* (`pending.options` already skips cards in the deck); the view model only presents it. This element owns the filter and the chosen
* card, and starts again with every new question. Stops: `rb-chip:<aspect|all>`, `rb-card:<id>`, `call-decline`, then `rb-back`,
* `rb-confirm`, `rb-inspect`.
*
* @element mc-briefing-role-build
* @prop model - `RoleBuildCallModel`.
* @fires mc-briefing - `{ type: "answer", picked: [id | none] }`, or an `inspect`.
*/
var McBriefingRoleBuild = class extends BriefingElement {
	static styles = [
		ThemeStyles,
		BriefingTextStyles,
		McBriefingRoleBuildStyles
	];
	static properties = {
		model: { attribute: false },
		state: { state: true }
	};
	/** The list scroll position held while the confirm step stands in for the list. */
	#listTop = 0;
	constructor() {
		super();
		this.model = null;
		this.state = ROLE_BUILD_START;
		this.addEventListener("mc-briefing-step", (event) => this.#step(event.detail, event));
	}
	get #view() {
		const m = this.model;
		return m ? roleBuildOf(m.build.cards, m.build.ctx, this.state) : null;
	}
	/** A card chosen in the Inspect sheet ("Take this card") opens its confirm step: the same as Take on the list. */
	take(id) {
		const view = this.#view;
		if (view) this.#choose(view, id);
	}
	/** The part of this call that scrolls now (the list, or the confirm step's card), for the keys and the stick. */
	get scroller() {
		return this.renderRoot.querySelector(".list, .confirm-scroll");
	}
	#choose(view, id) {
		const list = this.renderRoot.querySelector(".list");
		if (list) this.#listTop = list.scrollTop;
		this.state = selectRoleBuildCard(this.state, view, id);
	}
	#step(detail, event) {
		const view = this.#view;
		if (!view) return;
		if (detail.type === "take") this.#choose(view, detail.id);
		else if (detail.type === "back") this.state = backFromRoleBuild(this.state);
		else if (detail.type === "confirm") {
			const id = confirmedRoleBuildCard(this.state, view);
			if (id !== null) this.emit({
				type: "answer",
				picked: [id]
			});
		} else if (detail.type === "read") {
			const card = view.all.find((one) => one.id === this.state.selected);
			if (card) this.emit({
				type: "inspect",
				cardId: card.id,
				name: card.name
			});
		} else return;
		event.stopPropagation();
	}
	#filter(aspect) {
		this.#listTop = 0;
		this.state = setRoleBuildFilter(this.state, aspect);
		const list = this.renderRoot.querySelector(".list");
		if (list) list.scrollTop = 0;
	}
	updated(changed) {
		super.updated(changed);
		if (changed.has("state")) {
			if (changed.get("state")?.selected != null && this.state.selected === null) {
				const list = this.renderRoot.querySelector(".list");
				if (list && this.#listTop > 0) list.scrollTop = this.#listTop;
			}
			if (this.state.selected === null) this.#listTop = 0;
		}
		if (changed.has("state") || changed.has("model")) this.emitRendered();
	}
	#chips(view) {
		const lang = artLanguageNow();
		return b`<div class="chips">
      ${c(view.chips, (chip) => chip.aspect ?? "all", (chip) => {
			const stamp = chip.aspect ? aspectStampOf(chip.aspect, lang) : null;
			const word = stamp ? stamp.label : t("briefing.call.build.all");
			const hex = (value) => `#${value.toString(16).padStart(6, "0")}`;
			return b`<mc-chip
            .stop=${`rb-chip:${chip.aspect ?? "all"}`}
            .label=${`${chip.selected ? "✓ " : ""}${word.toLocaleUpperCase()} ${chip.count}`}
            ?selected=${chip.selected}
            .action=${{
				type: "filter",
				aspect: chip.aspect
			}}
            style=${stamp ? `--chip-fill:${hex(stamp.fill)};--chip-color:${hex(stamp.ink)}` : ""}
            @mc-pressed=${(event) => {
				event.stopPropagation();
				this.#filter(chip.aspect);
			}}
          ></mc-chip>`;
		})}
    </div>`;
	}
	render() {
		const m = this.model;
		const view = this.#view;
		if (!m || !view) return A;
		const selected = view.all.find((card) => card.id === this.state.selected);
		if (selected) return b`<div class="confirm-scroll scroller">
          <mc-briefing-role-build-card
            .model=${{
			card: selected,
			picture: m.pictures.get(selected.id) ?? NONE,
			heroName: m.build.ctx.heroName,
			noun: view.noun,
			phone: m.phone
		}}
          ></mc-briefing-role-build-card>
        </div>
        <mc-briefing-confirm-bar
          class="bar"
          .model=${{
			stops: {
				back: "rb-back",
				confirm: "rb-confirm",
				read: "rb-inspect"
			},
			glyph: m.confirmGlyph
		}}
        ></mc-briefing-confirm-bar>`;
		const lang = artLanguageNow();
		const aspects = m.build.ctx.roleAspects.map((aspect) => aspectStampOf(aspect, lang).label).join(" + ");
		return b`<p class="intro body">
        ${t(`briefing.call.build.intro_${view.noun}`, {
			role: m.build.ctx.roleName,
			aspects
		})}
      </p>
      ${this.#chips(view)}
      ${view.rest.length + view.recommended.length === 0 ? b`<span class="none label">${t(`briefing.call.build.none_${view.noun}`)}</span>` : b`<div class="list scroller">
              <mc-briefing-role-build-list .model=${{
			view,
			pictures: m.pictures
		}}></mc-briefing-role-build-list>
            </div>`}
      <mc-button
        class="decline"
        kind="secondary"
        data-stop="call-decline"
        .label=${t(`briefing.call.build.decline_${view.noun}`)}
        @mc-press=${(event) => {
			event.stopPropagation();
			this.emit({
				type: "answer",
				picked: []
			});
		}}
      ></mc-button>`;
	}
};
// src/components/briefing/mc-briefing-role-build/mc-briefing-role-build.ts
if (!customElements.get("mc-briefing-role-build")) customElements.define("mc-briefing-role-build", McBriefingRoleBuild);
// src/components/briefing/mc-briefing-role-confirm/mc-briefing-role-confirm.styles.ts
var McBriefingRoleConfirmStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
  }
  .box {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 14px;
    border: 2px solid var(--mc-line-ink);
  }
  .title {
    margin: 0;
    font-size: 28px;
    line-height: 1;
    overflow-wrap: anywhere;
  }
  .box.phone .title {
    font-size: 24px;
  }
  .chips {
    display: flex;
    gap: 6px;
  }
  .summary {
    margin: 0;
    font-weight: 700;
    font-size: var(--mc-small-11);
    line-height: 1.4;
  }
  .relation {
    opacity: 0.75;
  }
  .notes {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin: 4px 0 0;
    font-size: var(--mc-small-11);
    line-height: 1.45;
    opacity: 0.75;
  }
`;
// src/components/briefing/mc-briefing-role-confirm/McBriefingRoleConfirm.ts
/**
* # Briefing role confirm
* The role call confirm step ("COLOSSUS WILL BE THE BRAWLER"): the role aspect chips, its plain-words summary, how it sits against the
* seat deck and what a role does, in one ink-framed box, with the Back / Confirm bar under it. Only Confirm records the role; Back
* returns to the tiles. The steps go up to the call that owns them.
*
* @element mc-briefing-role-confirm
* @prop model - `RoleConfirmModel`.
* @fires mc-briefing-step - `{ type: "back" }` or `{ type: "confirm" }`, from the bar.
*/
var McBriefingRoleConfirm = class extends i$1 {
	static styles = [
		ThemeStyles,
		BriefingTextStyles,
		McBriefingRoleConfirmStyles
	];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="box ${m.phone ? "phone" : ""}">
        <h3 class="title display">${m.title}</h3>
        <span class="chips"
          >${m.chips.map((chip) => b`<mc-aspect-chip aspect=${chip.aspect} label=${chip.label}></mc-aspect-chip>`)}</span
        >
        <p class="summary">${m.summary}</p>
        <span class="label relation">${m.relation.toLocaleUpperCase()}</span>
        <p class="notes">${m.notes.map((line) => b`<span>${line}</span>`)}</p>
      </div>
      <mc-briefing-confirm-bar .model=${m.bar}></mc-briefing-confirm-bar>`;
	}
};
// src/components/briefing/mc-briefing-role-confirm/mc-briefing-role-confirm.ts
if (!customElements.get("mc-briefing-role-confirm")) customElements.define("mc-briefing-role-confirm", McBriefingRoleConfirm);
// src/components/briefing/mc-briefing-role-tiles/mc-briefing-role-tiles.styles.ts
var McBriefingRoleTilesStyles = i`
  :host {
    display: block;
    min-width: 0;
    container-type: inline-size;
  }
  .tiles {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }
  mc-briefing-option-tile {
    min-height: 96px;
  }
  .note {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-top: 12px;
  }
  .note-heading {
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
  }
  .note-line {
    font-size: var(--mc-small-11);
    line-height: 1.45;
    opacity: 0.75;
  }
  @container (min-width: 560px) {
    .tiles {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    mc-briefing-option-tile {
      min-height: 98px;
    }
  }
`;
// src/components/briefing/mc-briefing-role-tiles/McBriefingRoleTiles.ts
/**
* # Briefing role tiles
* The role call (MC32 p. 5, "Campaign roles"): four explainer tiles (name, aspect chips, a plain-words summary, how the role sits
* against the seat deck, or who already took it) and the "What roles do" note. A tap selects a role and the call opens its confirm
* step; what is legal is the engine offer, and a role an earlier seat holds is shown, spelled out, and cannot be picked.
*
* @element mc-briefing-role-tiles
* @prop model - `RoleTilesModel`.
* @fires mc-briefing-step - `{ type: "role", id }`.
*/
var McBriefingRoleTiles = class extends i$1 {
	static styles = [ThemeStyles, McBriefingRoleTilesStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
		this.addEventListener("mc-pressed", (event) => {
			const action = event.detail.action;
			if (action?.type !== "role" || action.id === void 0) return;
			event.stopPropagation();
			raiseStep(this, {
				type: "role",
				id: action.id
			});
		});
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="tiles">
        ${c(m.tiles, (tile) => tile.stop, (tile) => b`<mc-briefing-option-tile .tile=${tile}></mc-briefing-option-tile>`)}
      </div>
      <div class="note">
        <span class="note-heading">${m.note.heading.toLocaleUpperCase()}</span>
        ${m.note.lines.map((line) => b`<span class="note-line">${line}</span>`)}
      </div>`;
	}
};
// src/components/briefing/mc-briefing-role-tiles/mc-briefing-role-tiles.ts
if (!customElements.get("mc-briefing-role-tiles")) customElements.define("mc-briefing-role-tiles", McBriefingRoleTiles);
// src/components/briefing/mc-briefing-framed-row/mc-briefing-framed-row.styles.ts
var McBriefingFramedRowStyles = i`
  :host {
    display: block;
    position: relative;
    min-width: 0;
    background: var(--mc-fill-card);
    border: 2px solid var(--mc-line-ink);
  }
  :host([fill="parchment"]) {
    background: var(--mc-fill-parchment);
  }
  :host([fill="none"]) {
    background: transparent;
  }
  .stripe {
    display: none;
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 6px;
  }
  :host([stripe="heal"]) .stripe {
    display: block;
    background: var(--mc-fill-heal);
  }
  :host([stripe="red"]) .stripe {
    display: block;
    background: var(--mc-fill-red);
  }
`;
// src/components/briefing/mc-briefing-framed-row/McBriefingFramedRow.ts
/**
* # Briefing framed row
* A paper row with a 2px ink frame, and a stripe down its left edge when `stripe` is given (green when a fact helps or is
* settled, red against). It holds whatever is slotted and decides nothing. The stripe is never the only mark: the owner
* puts a word or a check beside it.
*
* @element mc-briefing-framed-row
* @attr stripe - `heal` | `red`; none draws no stripe.
* @attr fill - `card` (default, the paper white) | `parchment` | `none` (the page shows through).
* @slot - The row content.
*/
var McBriefingFramedRow = class extends i$1 {
	static styles = [ThemeStyles, McBriefingFramedRowStyles];
	static properties = {
		stripe: {
			type: String,
			reflect: true
		},
		fill: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.stripe = "";
		this.fill = "card";
	}
	render() {
		return b`<div class="stripe" aria-hidden="true"></div>
      <slot></slot>`;
	}
};
// src/components/briefing/mc-briefing-framed-row/mc-briefing-framed-row.ts
if (!customElements.get("mc-briefing-framed-row")) customElements.define("mc-briefing-framed-row", McBriefingFramedRow);
// src/components/briefing/mc-briefing-pick-card/mc-briefing-pick-card.styles.ts
var McBriefingPickCardStyles = i`
  :host {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 4px 8px;
    min-width: 0;
    --thumb-height: var(--pick-height, 76px);
  }
  .words {
    flex: 1 1 78px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .quiet {
    opacity: 0.6;
  }
  .name {
    font-weight: 800;
    font-size: var(--mc-small-11);
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
`;
// src/components/briefing/mc-briefing-pick-card/McBriefingPickCard.ts
/**
* # Briefing pick card
* One card an option is about (the scheme, the environment it earns, the encounter card it brings, or the card an option
* is): its picture, with what the card is to the option and its name beside the picture when there is room, and under it
* when there is not (the words wrap; no measuring). The environment it earns reads green. A tap or hold on the picture opens
* the card in Inspect and answers nothing. Focus stop: the `stop` it is given.
*
* @element mc-briefing-pick-card
* @prop card - `PickCardModel`.
* @attr stop - The picture focus stop key.
* @attr badge - The magnifier badge on the picture.
* @fires mc-briefing - `{ type: "inspect", cardId, name }`.
*/
var McBriefingPickCard = class extends BriefingElement {
	static styles = [
		ThemeStyles,
		BriefingTextStyles,
		McBriefingPickCardStyles
	];
	static properties = {
		card: { attribute: false },
		stop: { type: String },
		badge: { type: Boolean }
	};
	constructor() {
		super();
		this.card = null;
		this.stop = "";
		this.badge = false;
	}
	render() {
		const card = this.card;
		if (!card) return A;
		return b`<mc-briefing-card-thumb
        .stop=${this.stop}
        .card=${{
			cardId: card.cardId,
			name: card.name
		}}
        .picture=${card.picture}
        shape=${card.shape}
        ?badge=${this.badge}
      ></mc-briefing-card-thumb>
      <div class="words">
        ${card.caption ? b`<span class=${card.earned ? "label heal" : "label quiet"}>${card.caption.toLocaleUpperCase()}</span>` : A}
        <span class="name">${card.name}</span>
      </div>`;
	}
};
// src/components/briefing/mc-briefing-pick-card/mc-briefing-pick-card.ts
if (!customElements.get("mc-briefing-pick-card")) customElements.define("mc-briefing-pick-card", McBriefingPickCard);
// src/components/briefing/mc-briefing-scheme-pick/mc-briefing-scheme-pick.styles.ts
var McBriefingSchemePickStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    container-type: inline-size;
  }
  .prompt,
  .note {
    margin: 0;
  }
  .note {
    margin-bottom: 2px;
  }
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      "title pick"
      "cards cards";
    align-items: center;
    gap: 8px 12px;
    padding: 8px 12px 10px;
  }
  .title {
    grid-area: title;
    font-size: 14px;
    overflow-wrap: anywhere;
  }
  .cards {
    grid-area: cards;
    display: grid;
    grid-template-columns: repeat(var(--cards, 3), minmax(0, 1fr));
    gap: 8px;
  }
  mc-briefing-pick-card {
    --pick-height: 64px;
  }
  .pick {
    grid-area: pick;
    width: 84px;
    height: 44px;
  }
  /* Wide: one line, the captions beside their pictures, Pick at the end; the label is the captions. */
  @container (min-width: 560px) {
    .row {
      grid-template-columns: minmax(0, 1fr) auto;
      grid-template-areas: "cards pick";
    }
    .title {
      display: none;
    }
    mc-briefing-pick-card {
      --pick-height: 76px;
    }
    .pick {
      width: 96px;
    }
  }
`;
// src/components/briefing/mc-briefing-scheme-pick/McBriefingSchemePick.ts
/**
* # Briefing side-scheme pick
* The player-side-scheme call (NeXt Evolution, MC40 p. 7): one row per offered scheme with its cards as pictures (the scheme, the
* environment it earns, the encounter card it brings) and a PICK button that answers with the row name. A picture opens Inspect and
* answers nothing, so reading a card can never record the choice. A wide row is one line (the pictures with their captions beside
* them, Pick at the end); a narrow one is headed by its label ("Mission Prep → Mission Prepped") with the pictures in equal
* cells under it.
*
* @element mc-briefing-scheme-pick
* @prop model - `SchemePickModel`.
* @fires mc-briefing - `{ type: "answer", picked: [name] }`, or an `inspect` from a picture.
*/
var McBriefingSchemePick = class extends BriefingElement {
	static styles = [
		ThemeStyles,
		BriefingTextStyles,
		McBriefingSchemePickStyles
	];
	static properties = { model: { attribute: false } };
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<p class="prompt row-title">${t("briefing.call.scheme.prompt")}</p>
      <p class="note body">${t("briefing.call.scheme.note")}</p>
      ${c(m.rows, (row) => row.name, (row) => b`<mc-briefing-framed-row>
            <div class="row" style=${`--cards:${row.cards.length}`}>
              <span class="title row-title">${row.label}</span>
              <div class="cards">
                ${c(row.cards, (card) => card.key, (card) => b`<mc-briefing-pick-card
                      .stop=${`call-scheme:${row.name}:${card.key}`}
                      .card=${card}
                      badge
                    ></mc-briefing-pick-card>`)}
              </div>
              <mc-button
                class="pick"
                kind="primary"
                data-stop=${`call-option:${row.name}`}
                .label=${t("briefing.call.pick").toLocaleUpperCase()}
                @mc-press=${(event) => {
			event.stopPropagation();
			this.emit({
				type: "answer",
				picked: [row.name]
			});
		}}
              ></mc-button>
            </div>
          </mc-briefing-framed-row>`)}`;
	}
};
// src/components/briefing/mc-briefing-scheme-pick/mc-briefing-scheme-pick.ts
if (!customElements.get("mc-briefing-scheme-pick")) customElements.define("mc-briefing-scheme-pick", McBriefingSchemePick);
// src/components/briefing/mc-briefing-call/mc-briefing-call.styles.ts
var McBriefingCallStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
  }
  /* Role-building scrolls its own list: the call fills the column and the list takes what the head leaves. */
  :host([owns-scroll]) {
    height: 100%;
    min-height: 0;
  }
  mc-briefing-role-build {
    flex: 1 1 0;
    min-height: 0;
  }
`;
// src/components/briefing/mc-briefing-call/McBriefingCall.ts
/**
* # Briefing call
* "Your call": the question the engine asked while composing the issue, as the Briefing shows it. It opens with the head (the
* heading, why Open waits, the seat header) and, for a plain pick, the prompt, then switches on the kind of question: role-building,
* the side-scheme pick, the modular-set pick, the role tiles (and their confirm step), or a plain list of options. A call answers
* with `answer`; what is legal is the engine offer, never decided here. Its own progress (the role chosen, role-building filter and
* card, the options picked) is the progress of the element that owns it and starts again with every new question (`key`).
*
* @element mc-briefing-call
* @prop call - `CallModel`.
* @fires mc-briefing - `{ type: "answer", picked }` and `inspect`.
*/
var McBriefingCall = class extends BriefingElement {
	static styles = [ThemeStyles, McBriefingCallStyles];
	static properties = {
		call: { attribute: false },
		role: { state: true },
		ownsScroll: {
			type: Boolean,
			reflect: true,
			attribute: "owns-scroll"
		}
	};
	constructor() {
		super();
		this.call = null;
		this.role = null;
		this.ownsScroll = false;
		this.addEventListener("mc-briefing-step", (event) => this.#step(event.detail, event));
	}
	updated(changed) {
		super.updated(changed);
		if (changed.has("role") || changed.has("call")) this.emitRendered();
	}
	willUpdate(changed) {
		if (changed.has("call")) {
			if (changed.get("call")?.key !== this.call?.key) this.role = null;
			this.ownsScroll = this.call?.ownsScroll ?? false;
		}
	}
	/** The part of this call that scrolls itself (role-building's list or confirm card), or null: the page scrolls it. */
	get scroller() {
		return this.renderRoot.querySelector("mc-briefing-role-build")?.scroller ?? null;
	}
	/** A card chosen in the Inspect sheet ("Take this card"): role-building opens its confirm step. */
	takeFromInspect(optionId) {
		this.renderRoot.querySelector("mc-briefing-role-build")?.take(optionId);
	}
	#step(detail, event) {
		if (this.call?.body.kind !== "role") return;
		if (detail.type === "role") this.role = detail.id;
		else if (detail.type === "back") this.role = null;
		else if (detail.type === "confirm" && this.role !== null) this.emit({
			type: "answer",
			picked: [this.role]
		});
		else return;
		event.stopPropagation();
	}
	render() {
		const call = this.call;
		if (!call) return A;
		const { body } = call;
		return i$2(call.key, b`<mc-briefing-call-head .model=${call.head}></mc-briefing-call-head>
        ${call.prompt ? b`<mc-briefing-call-prompt .model=${call.prompt}></mc-briefing-call-prompt>` : A}
        ${body.kind === "roleBuild" ? b`<mc-briefing-role-build .model=${body.model}></mc-briefing-role-build>` : body.kind === "sideScheme" ? b`<mc-briefing-scheme-pick .model=${body.model}></mc-briefing-scheme-pick>` : body.kind === "modular" ? b`<mc-briefing-modular .view=${body.view}></mc-briefing-modular>` : body.kind === "role" ? this.role !== null && body.confirms.has(this.role) ? b`<mc-briefing-role-confirm .model=${body.confirms.get(this.role)}></mc-briefing-role-confirm>` : b`<mc-briefing-role-tiles .model=${body.tiles}></mc-briefing-role-tiles>` : b`<mc-briefing-options .model=${body.model}></mc-briefing-options>`}`);
	}
};
// src/components/briefing/mc-briefing-call/mc-briefing-call.ts
if (!customElements.get("mc-briefing-call")) customElements.define("mc-briefing-call", McBriefingCall);
// src/components/briefing/mc-briefing-deck-row/mc-briefing-deck-row.styles.ts
var McBriefingDeckRowStyles = i`
  :host {
    min-width: 0;
    container-type: inline-size;
  }
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    column-gap: 12px;
    row-gap: 4px;
    padding: 12px;
    min-height: 44px;
  }
  .row.problem {
    background: color-mix(in srgb, var(--mc-fill-red) 10%, transparent);
  }
  .title {
    font-size: 16px;
    letter-spacing: 1px;
    line-height: 1.1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .count {
    font-weight: 800;
    font-size: 14px;
    white-space: nowrap;
  }
  .go {
    font-weight: 800;
    font-size: 18px;
  }
  .why {
    grid-column: 1 / -1;
    font-weight: 800;
    font-size: 14px;
    line-height: 1.25;
    color: var(--mc-text-red);
    overflow-wrap: anywhere;
  }
  @container (max-width: 300px) {
    .count {
      grid-column: 1;
      grid-row: 2;
    }
    .title {
      grid-column: 1;
    }
    .go {
      grid-column: 3;
      grid-row: 1;
    }
  }
`;
// src/components/briefing/mc-briefing-deck-row/McBriefingDeckRow.ts
/**
* # Briefing deck row
* One seat deck on the Decks panel: "HERO · ASPECT" in Bangers, the deck count and a "▸". The whole row is a button into that
* seat own deck (a tap raises `mc-pressed` with an `edit-decks` action; the press and the lift of a swipe are not a tap). A row
* naming a problem wraps it under the hero in red behind a "!" (words and a mark, never the red wash alone). A narrow row puts
* the count on its own line instead of over the name.
*
* @element mc-briefing-deck-row
* @prop row - `DeckRowModel`.
* @fires mc-pressed - `PressDetail` whose `action` is `{ type: "edit-decks", seat }`.
*/
var McBriefingDeckRow = class extends McPress {
	static styles = [BriefingPressStyles, McBriefingDeckRowStyles];
	static properties = {
		...McPress.properties,
		row: { attribute: false }
	};
	constructor() {
		super();
		this.row = null;
	}
	willUpdate(changed) {
		if (changed.has("row")) this.action = this.row ? {
			type: "edit-decks",
			seat: this.row.seat
		} : null;
	}
	render() {
		const row = this.row;
		if (!row) return A;
		return b`<div class=${row.problem ? "row problem" : "row"}>
      <span class="title display">${row.title}</span>
      <span class="count">${row.count}</span>
      <span class="go" aria-hidden="true">▸</span>
      ${row.problem ? b`<span class="why">! ${row.problem}</span>` : A}
    </div>`;
	}
};
// src/components/briefing/mc-briefing-deck-row/mc-briefing-deck-row.ts
if (!customElements.get("mc-briefing-deck-row")) customElements.define("mc-briefing-deck-row", McBriefingDeckRow);
// src/components/briefing/mc-briefing-decks/mc-briefing-decks.styles.ts
var McBriefingDecksStyles = i`
  :host {
    display: block;
    min-width: 0;
  }
  mc-section-heading {
    margin-bottom: 12px;
  }
  .list {
    border: 2px solid var(--mc-line-ink);
  }
  .list mc-briefing-deck-row + mc-briefing-deck-row {
    border-top: 1px solid color-mix(in srgb, var(--mc-line-ink) 20%, transparent);
  }
  .note {
    margin: 12px 0 0;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 0;
    line-height: 1.3;
    opacity: 0.6;
  }
  .list + .note {
    margin-top: 12px;
  }
`;
// src/components/briefing/mc-briefing-decks/McBriefingDecks.ts
/**
* # Briefing decks
* The Decks panel: one row per seat (`mc-briefing-deck-row`), each a way into that seat own deck, and the line under it about
* what counts toward the deck size. While the issue waits on a call or is composing, the panel says so instead of listing decks.
*
* @element mc-briefing-decks
* @prop model - `DecksModel`.
* @fires mc-briefing - `{ type: "edit-decks", seat }`.
*/
var McBriefingDecks = class extends BriefingElement {
	static styles = [ThemeStyles, McBriefingDecksStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-section-heading .label=${t("briefing.decks").toLocaleUpperCase()}></mc-section-heading> ${m.waiting !== null ? b`<p class="note">${m.waiting}</p>` : b`<div class="list">
                ${c(m.rows, (row) => row.seat, (row) => b`<mc-briefing-deck-row .stop=${`deck-seat-${row.seat}`} .row=${row}></mc-briefing-deck-row>`)}
              </div>
              <p class="note">${m.note}</p>`}`;
	}
};
// src/components/briefing/mc-briefing-decks/mc-briefing-decks.ts
if (!customElements.get("mc-briefing-decks")) customElements.define("mc-briefing-decks", McBriefingDecks);
// src/components/briefing/mc-briefing-easier-start/mc-briefing-easier-start.styles.ts
var McBriefingEasierStartStyles = i`
  :host {
    display: block;
    min-width: 0;
  }
  mc-section-heading {
    display: block;
    margin-bottom: 12px;
  }
  mc-briefing-option-tile {
    --name-size: 18px;
  }
`;
// src/components/briefing/mc-briefing-easier-start/McBriefingEasierStart.ts
/**
* # Briefing easier start
* The Briefing easier-start toggle (Age of Apocalypse issue #3, `view/campaign-easier-start-model.ts`) as the setup screen option
* card: one framed card that is the whole button, the 4px red frame while on, its name and one short line of state (off is a
* choice, not a dead control: full-strength frame and text, the state in words). The model decides where it applies; this only
* shows it and reports the press. Focus stop `easier-start`.
*
* @element mc-briefing-easier-start
* @attr on - The toggle is on.
* @fires mc-briefing - `{ type: "toggle-easier" }`.
*/
var McBriefingEasierStart = class extends i$1 {
	static styles = [ThemeStyles, McBriefingEasierStartStyles];
	static properties = { on: {
		type: Boolean,
		reflect: true
	} };
	constructor() {
		super();
		this.on = false;
	}
	render() {
		return b`<mc-section-heading .label=${t("briefing.easier.heading").toLocaleUpperCase()}></mc-section-heading>
      <mc-briefing-option-tile
        .tile=${{
			stop: "easier-start",
			action: { type: "toggle-easier" },
			title: t("briefing.easier.name"),
			body: t(this.on ? "briefing.easier.on" : "briefing.easier.off"),
			available: true,
			on: this.on
		}}
      ></mc-briefing-option-tile
      >${A}`;
	}
};
// src/components/briefing/mc-briefing-easier-start/mc-briefing-easier-start.ts
if (!customElements.get("mc-briefing-easier-start")) customElements.define("mc-briefing-easier-start", McBriefingEasierStart);
// src/components/briefing/mc-briefing-handled-row/mc-briefing-handled-row.styles.ts
var McBriefingHandledRowStyles = i`
  :host {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 8px 12px 12px;
    min-width: 0;
  }
  .mark {
    flex: none;
    width: 24px;
    text-align: center;
    font-weight: 800;
    font-size: 14px;
    line-height: 1.25;
  }
  .mark.done {
    color: var(--mc-text-heal);
  }
  .mark.later {
    color: var(--mc-text-cost);
  }
  .text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .title {
    font-weight: 800;
    font-size: 14px;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .detail {
    font-size: var(--mc-small-11);
    line-height: 1.45;
    opacity: 0.75;
    overflow-wrap: anywhere;
  }
  .citation {
    flex: none;
    max-width: 90px;
    padding-top: 2px;
    text-align: right;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.4;
  }
`;
// src/components/briefing/mc-briefing-handled-row/McBriefingHandledRow.ts
/**
* # Briefing handled row
* One thing setup did for the player: a green check when it happens this issue or a blue arrow for a value held for a later one
* (never Hero Red, which is the call to action), its title, an optional detail line and the printed page it comes from at the
* right edge. The mark is a shape as well as a colour.
*
* @element mc-briefing-handled-row
* @prop row - `HandledRow`, its words already in the player language.
*/
var McBriefingHandledRow = class extends i$1 {
	static styles = [ThemeStyles, McBriefingHandledRowStyles];
	static properties = { row: { attribute: false } };
	constructor() {
		super();
		this.row = null;
	}
	render() {
		const row = this.row;
		if (!row) return A;
		return b`<span class=${row.status === "done" ? "mark done" : "mark later"}
        >${row.status === "done" ? "✓" : "→"}</span
      >
      <div class="text">
        <span class="title">${row.title}</span>
        ${row.detail.length > 0 ? b`<span class="detail">${row.detail}</span>` : A}
      </div>
      ${row.citation ? b`<span class="citation">${row.citation}</span>` : A}`;
	}
};
// src/components/briefing/mc-briefing-handled-row/mc-briefing-handled-row.ts
if (!customElements.get("mc-briefing-handled-row")) customElements.define("mc-briefing-handled-row", McBriefingHandledRow);
// src/components/briefing/mc-briefing-handled/mc-briefing-handled.styles.ts
var McBriefingHandledStyles = i`
  :host {
    display: block;
    min-width: 0;
  }
  mc-section-heading {
    margin-bottom: 12px;
  }
  .list {
    border: 2px solid var(--mc-line-ink);
    padding: 2px 0;
  }
  .list mc-briefing-handled-row + mc-briefing-handled-row {
    border-top: 1px solid color-mix(in srgb, var(--mc-line-ink) 20%, transparent);
  }
  .note,
  .none {
    margin: 0;
    font-size: var(--mc-small-11);
    line-height: 1.45;
    opacity: 0.75;
  }
  .none {
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    text-transform: uppercase;
  }
`;
// src/components/briefing/mc-briefing-handled/McBriefingHandled.ts
/**
* # Briefing handled for you
* "Handled for you": one framed list of what setup did automatically (`mc-briefing-handled-row`), under the section heading.
* While the issue waits on a call, or is still composing, the list is a line saying so instead.
*
* @element mc-briefing-handled
* @prop model - `HandledModel`.
*/
var McBriefingHandled = class extends i$1 {
	static styles = [ThemeStyles, McBriefingHandledStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-section-heading .label=${t("briefing.handled").toLocaleUpperCase()}></mc-section-heading> ${m.waiting !== null ? b`<p class="note">${m.waiting}</p>` : m.rows.length === 0 ? b`<p class="none">${t("briefing.handled.none")}</p>` : b`<div class="list">
                ${m.rows.map((row) => b`<mc-briefing-handled-row .row=${row}></mc-briefing-handled-row>`)}
              </div>`}`;
	}
};
// src/components/briefing/mc-briefing-handled/mc-briefing-handled.ts
if (!customElements.get("mc-briefing-handled")) customElements.define("mc-briefing-handled", McBriefingHandled);
// src/components/briefing/shared/section-text.ts
var sectionTextIn = () => ({
	poolDestination: (text) => text,
	missionSetup: (text) => text,
	carried: (text) => text,
	flipNote: (text) => text,
	numberLabel: (text) => text,
	numberUsedIn: (text) => text,
	seatStatus: (text) => text,
	carryTitle: (text) => text,
	carryDetail: (text) => text
});
// src/components/briefing/mc-briefing-kicker/mc-briefing-kicker.styles.ts
var McBriefingKickerStyles = i`
  :host {
    display: block;
    min-width: 0;
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    line-height: 1.2;
    color: var(--mc-text-red);
  }
  :host([tone="cost"]) {
    color: var(--mc-text-cost);
  }
  :host([tone="heal"]) {
    color: var(--mc-text-heal);
  }
  :host([tone="ink"]) {
    color: var(--mc-text-ink);
    opacity: 0.6;
  }
`;
// src/components/briefing/mc-briefing-kicker/McBriefingKicker.ts
/**
* # Briefing kicker
* A short label in capitals over a row or a block (a mission's kind, "EVIDENCE · 1 GAINED"): the small tracked line, in
* Hero Red, the blue of a held value, green, or the quiet ink. The words are capitalised here, so a spec reading the page
* sees the capitals the player does.
*
* @element mc-briefing-kicker
* @attr text - The words, already translated.
* @attr tone - `red` (default) | `cost` | `heal` | `ink`.
*/
var McBriefingKicker = class extends i$1 {
	static styles = [ThemeStyles, McBriefingKickerStyles];
	static properties = {
		text: { type: String },
		tone: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.text = "";
		this.tone = "red";
	}
	render() {
		return b`<span>${this.text.toLocaleUpperCase()}</span>`;
	}
};
// src/components/briefing/mc-briefing-kicker/mc-briefing-kicker.ts
if (!customElements.get("mc-briefing-kicker")) customElements.define("mc-briefing-kicker", McBriefingKicker);
// src/components/briefing/mc-briefing-inspect-chip/mc-briefing-inspect-chip.styles.ts
var McBriefingInspectChipStyles = [BriefingPressStyles, i`
    :host {
      min-height: 44px;
      min-width: 0;
    }
    .chip {
      display: flex;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
      height: 100%;
      min-height: 44px;
      padding: 0 10px;
      border: 2px solid color-mix(in srgb, var(--mc-line-ink) 55%, transparent);
      font-weight: 800;
      font-size: var(--mc-small-11);
      letter-spacing: 1.2px;
      text-transform: uppercase;
      text-align: center;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    :host(:hover) .chip {
      background: color-mix(in srgb, var(--mc-fill-ink) 8%, transparent);
    }
  `];
// src/components/briefing/mc-briefing-inspect-chip/McBriefingInspectChip.ts
/**
* # Briefing inspect chip
* A quiet full-size button that opens one card in Inspect: the "Inspect" chip on a mission row, a carried-in card name. A tap
* or a hold (the pad Inspect) raises `mc-pressed` with `{ type: "inspect", cardId, name }`, which the owning section turns
* into `mc-briefing`. It answers nothing. Its focus stop is the `stop` it is given.
*
* @element mc-briefing-inspect-chip
* @attr label - The words, already translated (a card name keeps its case).
* @prop card - The card it opens.
* @fires mc-pressed - `PressDetail` whose `action` is the inspect detail.
*/
var McBriefingInspectChip = class extends BriefingInspectPress {
	static styles = [McBriefingInspectChipStyles];
	static properties = {
		...BriefingInspectPress.properties,
		label: { type: String }
	};
	constructor() {
		super();
		this.label = "";
	}
	render() {
		return b`<span class="chip">${this.label}</span>`;
	}
};
// src/components/briefing/mc-briefing-inspect-chip/mc-briefing-inspect-chip.ts
if (!customElements.get("mc-briefing-inspect-chip")) customElements.define("mc-briefing-inspect-chip", McBriefingInspectChip);
// src/components/briefing/mc-briefing-mission-row/mc-briefing-mission-row.styles.ts
var McBriefingMissionRowStyles = i`
  :host {
    display: block;
    min-width: 0;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 54px;
    padding: 6px 12px 8px 16px;
  }
  .text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .name {
    font-size: 20px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .detail {
    font-size: var(--mc-small-11);
    line-height: 1.45;
    opacity: 0.75;
    overflow-wrap: anywhere;
  }
  mc-briefing-inspect-chip {
    flex: none;
    width: 92px;
  }
`;
// src/components/briefing/mc-briefing-mission-row/McBriefingMissionRow.ts
/**
* # Briefing mission row
* One mission or Overseer row: a green stripe, the kind in red capitals, the card name in the display face, a short line and an
* Inspect chip at the right that opens the card. The row grows to hold a long line instead of cutting it.
*
* @element mc-briefing-mission-row
* @prop row - `MissionRowModel`.
* @fires mc-briefing - `{ type: "inspect", cardId, name }`.
*/
var McBriefingMissionRow = class extends BriefingElement {
	static styles = [ThemeStyles, McBriefingMissionRowStyles];
	static properties = { row: { attribute: false } };
	constructor() {
		super();
		this.row = null;
	}
	render() {
		const row = this.row;
		if (!row) return A;
		return b`<mc-briefing-framed-row stripe="heal">
      <div class="row">
        <div class="text">
          <mc-briefing-kicker .text=${row.kind}></mc-briefing-kicker>
          <span class="name display">${row.name.toLocaleUpperCase()}</span>
          ${row.detail ? b`<span class="detail">${row.detail}</span>` : A}
        </div>
        ${row.cardId !== null ? b`<mc-briefing-inspect-chip
                .stop=${`mission-${row.key}`}
                .label=${t("briefing.mission.inspect")}
                .card=${{
			cardId: row.cardId,
			name: row.name
		}}
              ></mc-briefing-inspect-chip>` : A}
      </div>
    </mc-briefing-framed-row>`;
	}
};
// src/components/briefing/mc-briefing-mission-row/mc-briefing-mission-row.ts
if (!customElements.get("mc-briefing-mission-row")) customElements.define("mc-briefing-mission-row", McBriefingMissionRow);
// src/components/briefing/mc-briefing-mission/mc-briefing-mission.styles.ts
var McBriefingMissionStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  mc-section-heading {
    margin-bottom: 4px;
  }
  .note {
    margin: 0;
    font-size: var(--mc-small-12);
    line-height: 1.45;
    opacity: 0.75;
  }
`;
// src/components/briefing/mc-briefing-mission/McBriefingMission.ts
/** The rows this scenario drew, in the words of the player language. */
function missionRowsOf(mission) {
	const text = sectionTextIn();
	const rows = [];
	if (mission.mission) rows.push({
		key: "mission",
		kind: t(mission.fixed ? "briefing.mission.fixed" : "briefing.mission.drawn"),
		name: mission.mission.name,
		detail: text.missionSetup(mission.mission.setup),
		cardId: mission.mission.cardId
	});
	if (mission.overseer) rows.push({
		key: "overseer",
		kind: t("briefing.mission.overseer"),
		name: mission.overseer.name,
		detail: mission.prelateAbsent ? t("briefing.mission.absent", { prelate: mission.prelateAbsent }) : t("briefing.mission.inArea"),
		cardId: mission.overseer.cardId
	});
	return rows;
}
/**
* # Briefing mission
* The Briefing mission section (Age of Apocalypse, MC45 p. 5): this scenario drawn mission and Overseer, which Prelate is absent in
* scenario 3, a retry earlier draws and the penalties carried over. Plain drawing over `MissionBriefing`
* (`view/campaign-mission-model.ts`); the Inspect chip opens the card, and nothing here decides what was drawn.
*
* @element mc-briefing-mission
* @prop mission - `MissionBriefing`.
* @fires mc-briefing - `{ type: "inspect", cardId, name }`.
*/
var McBriefingMission = class extends i$1 {
	static styles = [ThemeStyles, McBriefingMissionStyles];
	static properties = { mission: { attribute: false } };
	constructor() {
		super();
		this.mission = null;
	}
	render() {
		const mission = this.mission;
		if (!mission) return A;
		const text = sectionTextIn();
		return b`<mc-section-heading .label=${t("briefing.mission.heading").toLocaleUpperCase()}></mc-section-heading>
      ${mission.attempt > 1 ? b`<mc-briefing-kicker tone="cost" .text=${t("briefing.mission.attempt", { number: mission.attempt })}></mc-briefing-kicker>` : A}
      ${missionRowsOf(mission).map((row) => b`<mc-briefing-mission-row .row=${row}></mc-briefing-mission-row>`)}
      ${mission.earlier.map((draw) => {
			const drew = [draw.mission, draw.overseer].filter((word) => word !== null).join(" · ");
			return b`<p class="note">${t("briefing.mission.drew", {
				number: draw.attempt,
				cards: drew
			})}</p>`;
		})}
      ${mission.carried.length > 0 ? b`<mc-briefing-kicker tone="cost" .text=${t("briefing.mission.carried")}></mc-briefing-kicker>
              ${mission.carried.map((line) => b`<p class="note">${text.carried(line)}</p>`)}` : A}`;
	}
};
// src/components/briefing/mc-briefing-mission/mc-briefing-mission.ts
if (!customElements.get("mc-briefing-mission")) customElements.define("mc-briefing-mission", McBriefingMission);
// src/components/briefing/mc-briefing-modes/mc-briefing-modes.styles.ts
var McBriefingModesStyles = i`
  :host {
    display: block;
    min-width: 0;
  }
  mc-section-heading {
    display: block;
    margin-bottom: 12px;
  }
  .mode + .mode {
    margin-top: 10px;
  }
  .head {
    display: flex;
    align-items: baseline;
    gap: 10px;
    min-height: 22px;
    min-width: 0;
  }
  .name {
    flex: none;
    font-size: 16px;
  }
  .meta {
    min-width: 0;
    font-size: var(--mc-small-11);
    opacity: 0.75;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chips {
    display: flex;
    gap: 6px;
    margin-top: 0;
  }
  mc-chip {
    flex: 1 1 0;
    max-width: 120px;
    --chip-size: 18px;
    --chip-height: 44px;
  }
`;
// src/components/briefing/mc-briefing-modes/modes-text.ts
/**
* The modes' words. The models (`campaign-modes-model.ts`, `play-mode-options.ts`) write each row's name, its line of state and
* its chips' labels in English; the row's id and the chip's own label say which, so they are said here in the player's
* language. A label this does not know (a Roman stage numeral, "−", "+", a level) is shown as the model wrote it.
*/
var CHIP_WORDS = {
	standard: "briefing.modes.standard",
	expert: "briefing.modes.expert",
	off: "briefing.modes.off",
	on: "briefing.modes.on"
};
/** A chip's word in the player's language; any other label (a Roman stage numeral, "-", "+", a level) is shown as the model wrote it. */
var chipTextIn = (chip) => chip.word ? t(CHIP_WORDS[chip.word]) : chip.label;
function metaIn(row) {
	const { state } = row;
	if (row.id === "expert") return t(state.expert ? "briefing.modes.meta.expert" : "briefing.modes.meta.standard");
	if (row.id === "heroic") {
		const level = state.level ?? 0;
		return level > 0 ? t(level === 1 ? "briefing.modes.meta.heroic_one" : "briefing.modes.meta.heroic_other", { level }) : t("briefing.modes.off");
	}
	if (row.id === "skirmish") {
		if (state.on && state.stage) return t("briefing.modes.meta.stage", { stage: state.stage });
		return state.on ? t("briefing.modes.meta.skirmishOn") : t("briefing.modes.off");
	}
	return row.meta;
}
var nameIn = (row) => row.id === "expert" ? t("briefing.modes.difficulty") : row.id === "heroic" ? t("briefing.modes.heroic") : row.id === "skirmish" ? t("briefing.modes.skirmish") : row.name;
var modeRowTextIn = (row) => ({
	name: nameIn(row),
	meta: metaIn(row),
	chips: row.chips.map((chip) => ({
		...chip,
		text: chipTextIn(chip)
	}))
});
// src/components/briefing/mc-briefing-modes/McBriefingModes.ts
/**
* # Briefing modes
* The Briefing mode section (`view/campaign-modes-model.ts`): a heading and one row per mode, its name and line of state over
* full-size chips (ink when chosen, the state in words as well as in colour). A chip the model disables is shown and takes no
* press; a press raises `set-mode` with the chip action, and the scene stores the mode and composes the issue again.
*
* @element mc-briefing-modes
* @prop rows - `IssueModeRow[]`.
* @fires mc-briefing - `{ type: "set-mode", action }`.
*/
var McBriefingModes = class extends BriefingElement {
	static styles = [
		ThemeStyles,
		BriefingTextStyles,
		McBriefingModesStyles
	];
	static properties = { rows: { attribute: false } };
	constructor() {
		super();
		this.rows = [];
	}
	render() {
		if (this.rows.length === 0) return A;
		return b`<mc-section-heading .label=${t("briefing.modes.heading").toLocaleUpperCase()}></mc-section-heading>
      ${c(this.rows, (row) => row.id, (row) => {
			const text = modeRowTextIn(row);
			return b`<div class="mode">
            <div class="head">
              <span class="name display">${text.name}</span>
              <span class="meta">${text.meta}</span>
            </div>
            <div class="chips">
              ${c(text.chips, (chip) => chip.action || chip.label, (chip, index) => {
				const live = chip.enabled && chip.action !== "";
				return b`<mc-chip
                    .stop=${live ? `mode:${chip.action}` : ""}
                    .label=${chip.text}
                    .action=${live ? {
					type: "set-mode",
					action: chip.action
				} : null}
                    ?selected=${chip.selected}
                    ?disabled=${!live && !chip.selected ? true : false}
                    data-index=${index}
                  ></mc-chip>`;
			})}
            </div>
          </div>`;
		})}`;
	}
};
// src/components/briefing/mc-briefing-modes/mc-briefing-modes.ts
if (!customElements.get("mc-briefing-modes")) customElements.define("mc-briefing-modes", McBriefingModes);
// src/components/briefing/mc-briefing-pool-row/mc-briefing-pool-row.styles.ts
var McBriefingPoolRowStyles = i`
  :host {
    display: block;
    min-width: 0;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 54px;
    padding: 8px 12px 8px 14px;
    --thumb-width: 44px;
  }
  .text {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .name {
    font-size: 15px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .where {
    font-size: var(--mc-small-11);
    line-height: 1.45;
    opacity: 0.7;
    overflow-wrap: anywhere;
  }
  .mark {
    flex: none;
    width: 24px;
    text-align: center;
    font-weight: 800;
    font-size: 16px;
  }
`;
// src/components/briefing/mc-briefing-pool-row/McBriefingPoolRow.ts
/**
* # Briefing pool row
* One flat row of "From the pool": a stripe (green when the card helps, red when it is against the team), the card picture, its
* name, where this issue setup puts it, and a mark at the right. The mark is a check or a cross as well as a colour, so helps and
* against never read by colour alone. A tap or hold on the picture reads the card in Inspect.
*
* @element mc-briefing-pool-row
* @prop row - `PoolRowModel`.
* @fires mc-briefing - `{ type: "inspect", cardId, name }`.
*/
var McBriefingPoolRow = class extends BriefingElement {
	static styles = [
		ThemeStyles,
		BriefingTextStyles,
		McBriefingPoolRowStyles
	];
	static properties = { row: { attribute: false } };
	constructor() {
		super();
		this.row = null;
	}
	render() {
		const row = this.row;
		if (!row) return A;
		return b`<mc-briefing-framed-row stripe=${row.helps ? "heal" : "red"}>
      <div class="row">
        <mc-briefing-card-thumb
          shape="square"
          .stop=${`pool-card:${row.fieldId}`}
          .card=${row.card}
          .picture=${row.picture}
        ></mc-briefing-card-thumb>
        <div class="text">
          <span class="name display">${row.name.toLocaleUpperCase()}</span>
          <span class="where">${sectionTextIn().poolDestination(row.destination)}</span>
        </div>
        <span class=${row.helps ? "mark heal" : "mark red"}>${row.helps ? "✓" : "✗"}</span>
      </div>
    </mc-briefing-framed-row>`;
	}
};
// src/components/briefing/mc-briefing-pool-row/mc-briefing-pool-row.ts
if (!customElements.get("mc-briefing-pool-row")) customElements.define("mc-briefing-pool-row", McBriefingPoolRow);
// src/components/briefing/mc-briefing-pool/pool-text.ts
/**
* The pool section's words. The model (`view/campaign-pool-model.ts`) writes each group's title and caption and each row's
* badge in English, one per destination kind, so they are said here in the player's language by that kind; a row's destination
* line is the box's own story text and goes through `sectionTextIn`.
*/
var poolHeadingIn = (cards) => cards === null ? t("briefing.pool.heading") : tPlural("briefing.pool.headingCount", cards);
var poolGroupTitleIn = (kind) => t(`briefing.pool.group.${kind}`);
var poolGroupNoteIn = (kind) => t(`briefing.pool.note.${kind}`);
/** ALLY / ENEMY for a card that becomes a game object; HELPS / AGAINST for one that rides in a deck. */
function poolBadgeIn(row) {
	if (row.destinationKind === "intoPlay" || row.destinationKind === "encounterDeck") return t(row.helps ? "briefing.pool.badge.ally" : "briefing.pool.badge.enemy");
	return t(row.helps ? "briefing.pool.badge.helps" : "briefing.pool.badge.against");
}
// src/components/briefing/mc-briefing-pool-group/mc-briefing-pool-group.styles.ts
var McBriefingPoolGroupStyles = i`
  :host {
    display: block;
    min-width: 0;
  }
  .bar {
    padding: 4px 8px;
    background: color-mix(in srgb, var(--mc-fill-ink) 8%, transparent);
    margin-bottom: 6px;
  }
  .flat {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  :host(:not([phone])) {
    border: 2px solid var(--mc-line-ink);
  }
  .head {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 4px 10px 6px;
    background: var(--mc-fill-parchment);
  }
  .title {
    opacity: 0.8;
    font-size: var(--mc-small-11);
  }
  .note {
    font-size: var(--mc-small-10);
    opacity: 0.55;
  }
  .tiles {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 18px;
    padding: 10px 10px 6px;
  }
  .tile {
    width: 64px;
    display: flex;
    flex-direction: column;
    gap: 3px;
    --thumb-width: 64px;
  }
  .rule {
    height: 3px;
    background: var(--mc-fill-red);
  }
  .rule.heal {
    background: var(--mc-fill-heal);
  }
  .name {
    font-size: var(--mc-small-11);
    line-height: 1.1;
    overflow-wrap: anywhere;
  }
  .label {
    font-size: var(--mc-small-9);
  }
`;
// src/components/briefing/mc-briefing-pool-group/McBriefingPoolGroup.ts
/**
* # Briefing pool group
* The finale groups of "From the pool": one group per destination. On a phone each is a thin header bar over the same flat rows
* every other issue uses; on a wide column the group is boxed, a header (its title and caption) over small picture tiles with the
* card name and its ALLY / ENEMY / HELPS / AGAINST word under each.
*
* @element mc-briefing-pool-group
* @prop group - `PoolGroupModel`.
* @attr phone - The stacked form.
* @fires mc-briefing - `{ type: "inspect", cardId, name }`.
*/
var McBriefingPoolGroup = class extends BriefingElement {
	static styles = [
		ThemeStyles,
		BriefingTextStyles,
		McBriefingPoolGroupStyles
	];
	static properties = {
		group: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.group = null;
		this.phone = false;
	}
	render() {
		const group = this.group;
		if (!group) return A;
		if (this.phone) return b`<div class="bar">
          <mc-briefing-kicker tone="ink" .text=${poolGroupTitleIn(group.kind)}></mc-briefing-kicker>
        </div>
        <div class="flat">
          ${group.rows.map((row) => b`<mc-briefing-pool-row .row=${row}></mc-briefing-pool-row>`)}
        </div>`;
		return b`<div class="head">
        <span class="label title">${poolGroupTitleIn(group.kind).toLocaleUpperCase()}</span>
        <span class="note">${poolGroupNoteIn(group.kind)}</span>
      </div>
      <div class="tiles">
        ${group.rows.map((row) => {
			const tone = row.helps ? "heal" : "red";
			return b`<div class="tile">
            <mc-briefing-card-thumb
              shape="square"
              .stop=${`pool-card:${row.fieldId}`}
              .card=${row.card}
              .picture=${row.picture}
            ></mc-briefing-card-thumb>
            <span class="rule ${tone}"></span>
            <span class="name display">${row.name.toLocaleUpperCase()}</span>
            <span class="label ${tone}">${poolBadgeIn(row).toLocaleUpperCase()}</span>
          </div>`;
		})}
      </div>`;
	}
};
// src/components/briefing/mc-briefing-pool-group/mc-briefing-pool-group.ts
if (!customElements.get("mc-briefing-pool-group")) customElements.define("mc-briefing-pool-group", McBriefingPoolGroup);
// src/components/briefing/mc-briefing-pool/mc-briefing-pool.styles.ts
var McBriefingPoolStyles = i`
  :host {
    display: block;
    min-width: 0;
  }
  mc-section-heading {
    margin-bottom: 12px;
  }
  .rows,
  .groups {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .groups {
    gap: 6px;
  }
  :host(:not([phone])) .groups {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px 24px;
    align-items: start;
  }
`;
// src/components/briefing/mc-briefing-pool/McBriefingPool.ts
/**
* # Briefing pool
* "From the pool": one row per resolved pool card this issue setup reads back (`mc-briefing-pool-row`), each with its stripe,
* picture and a check (helps) or cross (against); or, for the box finale, one group per destination (`mc-briefing-pool-group`: a
* stack on a phone, a grid of boxed groups on a wide column). It fills the wide left column, where "Handled for you" moves right.
*
* @element mc-briefing-pool
* @prop model - `PoolModel`.
* @attr phone - The stacked groups.
*/
var McBriefingPool = class extends i$1 {
	static styles = [ThemeStyles, McBriefingPoolStyles];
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
		const heading = poolHeadingIn(m.groups ? m.rows.length : null).toLocaleUpperCase();
		return b`<mc-section-heading .label=${heading}></mc-section-heading> ${m.groups ? b`<div class="groups">
              ${m.groups.map((group) => b`<mc-briefing-pool-group ?phone=${this.phone} .group=${group}></mc-briefing-pool-group>`)}
            </div>` : b`<div class="rows">
              ${m.rows.map((row) => b`<mc-briefing-pool-row .row=${row}></mc-briefing-pool-row>`)}
            </div>`}`;
	}
};
// src/components/briefing/mc-briefing-pool/mc-briefing-pool.ts
if (!customElements.get("mc-briefing-pool")) customElements.define("mc-briefing-pool", McBriefingPool);
// src/components/briefing/mc-briefing-carry-in/mc-briefing-carry-in.styles.ts
var McBriefingCarryInStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 8px 12px;
    border: 2px solid var(--mc-line-ink);
    min-width: 0;
  }
  .title {
    font-weight: 800;
    font-size: 14px;
    line-height: 1.25;
  }
  .detail {
    font-size: var(--mc-small-11);
    line-height: 1.45;
    opacity: 0.75;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 4px;
  }
  mc-briefing-inspect-chip {
    width: 160px;
    max-width: 100%;
  }
`;
// src/components/briefing/mc-briefing-carry-in/McBriefingCarryIn.ts
/** Each distinct card once, in the order named, with how many times. */
function countedOf(cards) {
	const counts = /* @__PURE__ */ new Map();
	for (const card of cards) {
		const seen = counts.get(card.cardId);
		if (seen) seen.count += 1;
		else counts.set(card.cardId, {
			card,
			count: 1
		});
	}
	return [...counts.values()];
}
/**
* # Briefing carry-in
* One fact the side-scheme section carries in from the campaign log: its few words, a detail line and each card it names as an
* Inspect chip (a repeat reads "x2"). Framed, with no fill, so the page shows through. A chip reads the card and answers nothing.
*
* @element mc-briefing-carry-in
* @prop carry - `CarryInRow`.
* @fires mc-briefing - `{ type: "inspect", cardId, name }`.
*/
var McBriefingCarryIn = class extends BriefingElement {
	static styles = [ThemeStyles, McBriefingCarryInStyles];
	static properties = { carry: { attribute: false } };
	constructor() {
		super();
		this.carry = null;
	}
	render() {
		const carry = this.carry;
		if (!carry) return A;
		const text = sectionTextIn();
		const counted = countedOf(carry.cards);
		return b`<span class="title">${text.carryTitle(carry.title)}</span>
      ${carry.detail ? b`<span class="detail">${text.carryDetail(carry.detail)}</span>` : A}
      ${counted.length > 0 ? b`<div class="chips">
              ${counted.map(({ card, count }) => b`<mc-briefing-inspect-chip
                    .stop=${`carry:${carry.key}:${card.cardId}`}
                    .label=${count > 1 ? `${card.name} ×${count}` : card.name}
                    .card=${{
			cardId: card.cardId,
			name: card.name
		}}
                  ></mc-briefing-inspect-chip>`)}
            </div>` : A}`;
	}
};
// src/components/briefing/mc-briefing-carry-in/mc-briefing-carry-in.ts
if (!customElements.get("mc-briefing-carry-in")) customElements.define("mc-briefing-carry-in", McBriefingCarryIn);
// src/components/briefing/mc-briefing-scheme/mc-briefing-scheme.styles.ts
var McBriefingSchemeStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  mc-section-heading {
    margin-bottom: 4px;
  }
  .chosen-body {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 8px 12px 10px 16px;
  }
  .heading {
    font-size: 22px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cards {
    display: flex;
    gap: 8px;
    margin-top: 8px;
  }
  mc-briefing-pick-card {
    flex: 1 1 0;
  }
  .fixed-body {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 8px 12px;
  }
  .sets {
    font-size: 14px;
    overflow-wrap: anywhere;
  }
`;
// src/components/briefing/mc-briefing-scheme/McBriefingScheme.ts
/**
* # Briefing side scheme
* What the answered side-scheme choice leaves on the Briefing (NeXt Evolution, MC40 p. 7): the chosen row with its cards as
* pictures (each opens Inspect and answers nothing), "Same as last time" when a retry repeats it, what carries in from the log
* (`mc-briefing-carry-in`), and the encounter sets the issue fixes. The picker itself is a call (`mc-briefing-scheme-pick`).
*
* @element mc-briefing-scheme
* @prop model - `SchemeSectionModel`.
* @fires mc-briefing - `{ type: "inspect", cardId, name }`, from a picture or a chip.
*/
var McBriefingScheme = class extends i$1 {
	static styles = [
		ThemeStyles,
		BriefingTextStyles,
		McBriefingSchemeStyles
	];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-section-heading .label=${t("briefing.scheme.heading").toLocaleUpperCase()}></mc-section-heading> ${m.chosen ? b`<mc-briefing-framed-row class="chosen" stripe="heal">
              <div class="chosen-body">
                <span class="heading display">${m.chosen.heading}</span>
                ${m.chosen.repeated ? b`<mc-briefing-kicker tone="cost" .text=${t("briefing.scheme.same")}></mc-briefing-kicker>` : A}
                <div class="cards">
                  ${m.chosen.cards.map((card) => b`<mc-briefing-pick-card
                        .stop=${`scheme-chosen:${card.key}`}
                        .card=${card}
                        badge
                      ></mc-briefing-pick-card>`)}
                </div>
              </div>
            </mc-briefing-framed-row>` : A}
      ${m.carryIns.map((carry) => b`<mc-briefing-carry-in .carry=${carry}></mc-briefing-carry-in>`)}
      ${m.fixedSets ? b`<mc-briefing-framed-row class="fixed" fill="parchment">
              <div class="fixed-body">
                <mc-briefing-kicker .text=${t("briefing.scheme.fixed")}></mc-briefing-kicker>
                <span class="row-title sets">${m.fixedSets}</span>
              </div>
            </mc-briefing-framed-row>` : A}`;
	}
};
// src/components/briefing/mc-briefing-scheme/mc-briefing-scheme.ts
if (!customElements.get("mc-briefing-scheme")) customElements.define("mc-briefing-scheme", McBriefingScheme);
// src/components/briefing/mc-briefing-seat-picker/mc-briefing-seat-picker.styles.ts
var McBriefingSeatPickerStyles = i`
  :host {
    position: absolute;
    inset: 0;
    z-index: 10;
    display: grid;
    place-items: center;
    padding: 16px;
    box-sizing: border-box;
    background: color-mix(in srgb, var(--mc-fill-void) 55%, transparent);
  }
  .scrim {
    position: absolute;
    inset: 0;
  }
  .panel {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: min(420px, 100%);
    box-sizing: border-box;
    padding: 16px;
    background: var(--mc-fill-paper);
    border: 2px solid var(--mc-line-ink);
  }
  .title {
    margin: 0 0 4px;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 22px;
    letter-spacing: 1px;
  }
  mc-button {
    height: 56px;
  }
`;
// src/components/briefing/mc-briefing-seat-picker/McBriefingSeatPicker.ts
/**
* # Briefing seat picker
* "Edit which deck?": one button per seat, over a scrim that takes every press so nothing behind it moves. Opened by EDIT DECKS
* when several seats could be meant and none is the problem. A tap on the scrim, or Cancel, closes it. Its buttons are the whole
* focus route while it is up (the scene replaces the stops with them).
*
* @element mc-briefing-seat-picker
* @prop model - `SeatPickerModel`.
* @fires mc-briefing - `{ type: "edit-decks", seat }` or `{ type: "close-seat-picker" }`.
*/
var McBriefingSeatPicker = class extends BriefingElement {
	static styles = [ThemeStyles, McBriefingSeatPickerStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-hit-area class="scrim" .action=${{ type: "close-seat-picker" }}></mc-hit-area>
      <div class="panel">
        <h2 class="title">${m.title.toLocaleUpperCase()}</h2>
        ${c(m.seats, (seat) => seat.seat, (seat) => b`<mc-button
              kind="primary"
              data-stop=${`pick-seat-${seat.seat}`}
              .label=${seat.label}
              @mc-press=${(event) => {
			event.stopPropagation();
			this.emit({
				type: "edit-decks",
				seat: seat.seat
			});
		}}
            ></mc-button>`)}
        <mc-button
          kind="secondary"
          data-stop="pick-cancel"
          .label=${m.cancel}
          @mc-press=${(event) => {
			event.stopPropagation();
			this.emit({ type: "close-seat-picker" });
		}}
        ></mc-button>
      </div>`;
	}
};
// src/components/briefing/mc-briefing-seat-picker/mc-briefing-seat-picker.ts
if (!customElements.get("mc-briefing-seat-picker")) customElements.define("mc-briefing-seat-picker", McBriefingSeatPicker);
// src/components/briefing/mc-briefing-shield-pictures/mc-briefing-shield-pictures.styles.ts
var McBriefingShieldPicturesStyles = i`
  :host {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
    --thumb-width: 104px;
  }
  :host([phone]) {
    --thumb-width: 78px;
  }
  .cell {
    width: var(--thumb-width);
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .caption {
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 1.2px;
    line-height: 1.2;
    opacity: 0.75;
    overflow-wrap: anywhere;
  }
`;
// src/components/briefing/mc-briefing-shield-pictures/McBriefingShieldPictures.ts
/**
* # Briefing shield pictures
* A wrapped row of card pictures with a few words under each (the evidence the players hold, the Executive Board). Every picture
* opens Inspect, is its own focus stop (`<key-base>-<index>`) and on desktop opens the card hover popover; the words are text,
* never colour alone ("3 secrets", "ATTACHMENT").
*
* @element mc-briefing-shield-pictures
* @prop cards - `ShieldPicture[]`.
* @attr key-base - The stop keys are `<key-base>-<index>`.
* @attr phone - Smaller pictures.
* @fires mc-briefing - `{ type: "inspect", cardId, name }`.
*/
var McBriefingShieldPictures = class extends BriefingElement {
	static styles = [ThemeStyles, McBriefingShieldPicturesStyles];
	static properties = {
		cards: { attribute: false },
		keyBase: {
			type: String,
			attribute: "key-base"
		},
		phone: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.cards = [];
		this.keyBase = "shield";
		this.phone = false;
	}
	render() {
		return b`${this.cards.map((card, index) => b`<div class="cell">
          <mc-briefing-card-thumb
            .stop=${`${this.keyBase}-${index}`}
            .card=${{
			cardId: card.cardId,
			name: card.name
		}}
            .picture=${card.picture}
            badge
          ></mc-briefing-card-thumb>
          <span class="caption">${card.caption.toLocaleUpperCase()}</span>
        </div>`)}`;
	}
};
// src/components/briefing/mc-briefing-shield-pictures/mc-briefing-shield-pictures.ts
if (!customElements.get("mc-briefing-shield-pictures")) customElements.define("mc-briefing-shield-pictures", McBriefingShieldPictures);
// src/components/briefing/mc-briefing-shield/mc-briefing-shield.styles.ts
var McBriefingShieldStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }
  mc-section-heading {
    margin-bottom: 4px;
  }
  .gap {
    margin-top: 8px;
  }
  .note {
    margin: 0;
    font-size: var(--mc-small-12);
    line-height: 1.45;
    opacity: 0.75;
  }
  .note.strong {
    font-size: var(--mc-small-11);
    opacity: 1;
  }
  .note.caution {
    font-size: var(--mc-small-12);
    opacity: 0.9;
    color: var(--mc-text-caution);
  }
`;
// src/components/briefing/mc-briefing-shield/shield-text.ts
/**
* The case file's words: its labels, in the player's language. The numbers, flip note and hit-point lines are the box's own
* story text and go through `sectionTextIn`.
*/
/** "Means", "Motive" or "Opportunity": what an evidence card is the answer to. */
var evidenceKindIn = (kind) => kind === "means" || kind === "motive" || kind === "opportunity" ? t(`briefing.shield.kind.${kind}`) : kind;
var evidenceHeadingIn = (count) => tPlural("briefing.shield.evidence", count);
var openLineIn = (brief) => t("briefing.shield.open", {
	open: brief.rowsOpen,
	total: brief.rowsTotal,
	sealed: brief.sealedCount
});
/** "Hill: 4 open · Fury: 3 open": the member's name without its "Chief" title, and how many combinations name it. */
var membersLineIn = (members) => members.map((member) => t("briefing.shield.memberOpen", {
	name: member.name.replace(/^Chief\s+/i, ""),
	count: member.open
})).join(" · ");
var boardHeadingIn = (after) => after === null ? t("briefing.shield.board.none") : t("briefing.shield.board.after", { number: after });
/** The words under a board member's picture: "ATTACHMENT · 2 secrets" or "3 secrets". */
var boardCaptionIn = (member) => {
	const secrets = tPlural("briefing.shield.secrets", member.secrets);
	return member.attachment ? `${t("briefing.shield.attachment")} · ${secrets}` : secrets;
};
// src/components/briefing/mc-briefing-shield/McBriefingShield.ts
/**
* # Briefing case file
* The Briefing case file (Agents of S.H.I.E.L.D., MC50 pp. 5, 6 and 24): the evidence the players hold as pictures, how many
* combinations are still open, the Executive Board secrets and which members are attachments now, the numbers the next Setups read,
* and in an expert campaign each seat hit points. Plain drawing over `ShieldBriefing` (`view/campaign-shield-model.ts`); it never
* reads the sealed A.I.M. envelope.
*
* @element mc-briefing-shield
* @prop model - `ShieldSectionModel`.
* @fires mc-briefing - `{ type: "inspect", cardId, name }`, from a picture.
*/
var McBriefingShield = class extends i$1 {
	static styles = [
		ThemeStyles,
		BriefingTextStyles,
		McBriefingShieldStyles
	];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const { shield } = m;
		const text = sectionTextIn();
		return b`<mc-section-heading .label=${t("briefing.shield.heading").toLocaleUpperCase()}></mc-section-heading>
      <mc-briefing-kicker .text=${evidenceHeadingIn(m.evidence.length)}></mc-briefing-kicker>
      ${m.evidence.length > 0 ? b`<mc-briefing-shield-pictures key-base="shield-evidence" ?phone=${m.phone} .cards=${m.evidence}></mc-briefing-shield-pictures>` : A}
      <p class="note">${openLineIn(shield)}</p>
      <p class="note strong">${membersLineIn(shield.members)}</p>
      <mc-briefing-kicker class="gap" .text=${boardHeadingIn(shield.boardAfter)}></mc-briefing-kicker>
      ${m.board.length > 0 ? b`<mc-briefing-shield-pictures key-base="shield-board" ?phone=${m.phone} .cards=${m.board}></mc-briefing-shield-pictures>` : A}
      <p class="note strong">${text.flipNote(shield.flipNote)}</p>
      ${shield.numbers.length > 0 ? b`<mc-briefing-kicker class="gap" .text=${t("briefing.shield.carried")}></mc-briefing-kicker>
              ${shield.numbers.map((row) => b`<p class="note">
                    ${`${text.numberLabel(row.label)}: ${row.value}  (${text.numberUsedIn(row.usedIn)})`}
                  </p>`)}` : A}
      ${shield.seats.length > 0 ? b`<mc-briefing-kicker class="gap" .text=${t("briefing.shield.expert")}></mc-briefing-kicker>
              ${shield.seats.map((seat) => b`<p class=${seat.sitsOut ? "note caution" : "note strong"}>
                    ${`${seat.heroName}: ${text.seatStatus(seat.status)}`}
                  </p>`)}` : A}`;
	}
};
// src/components/briefing/mc-briefing-shield/mc-briefing-shield.ts
if (!customElements.get("mc-briefing-shield")) customElements.define("mc-briefing-shield", McBriefingShield);
// src/components/briefing/mc-briefing-speaker/mc-briefing-speaker.styles.ts
var McBriefingSpeakerStyles = i`
  :host {
    display: flex;
    align-items: flex-start;
    gap: 16px;
    min-width: 0;
    --portrait: 84px;
    --bubble-size: 15px;
  }
  :host([phone]) {
    --portrait: 64px;
    --bubble-size: 14px;
  }
  .portrait {
    position: relative;
    flex: none;
    width: var(--portrait);
    height: var(--portrait);
    border-radius: 50%;
    overflow: hidden;
    background: var(--mc-fill-ink);
    border: 3px solid var(--mc-line-ink);
    box-sizing: border-box;
    display: grid;
    place-items: center;
  }
  mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .initial {
    font-family: var(--mc-font-display);
    font-size: calc(var(--portrait) * 0.5);
    color: var(--mc-text-paper);
    line-height: 1;
  }
  mc-briefing-speech-bubble {
    flex: 1 1 0;
    min-width: 0;
    margin-left: 4px;
  }
`;
// src/components/briefing/mc-briefing-speaker/McBriefingSpeaker.ts
/**
* # Briefing speaker
* Whoever the story briefing line speaks as (a hero, the villain, an NPC, or the first seat for narration): a round portrait with
* a 3px ink ring, and the speech bubble beside it. A voice with no picture draws its initial rather than somebody else face.
*
* @element mc-briefing-speaker
* @prop model - `SpeakerModel`.
* @attr phone - The phone size: a 64px portrait instead of 84px.
*/
var McBriefingSpeaker = class extends i$1 {
	static styles = [ThemeStyles, McBriefingSpeakerStyles];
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
		const picture = m.portrait.picture;
		return b`<div class="portrait">
        ${picture?.src ? b`<mc-picture-tile .picture=${picture} ground="ink" .frame=${0}></mc-picture-tile>` : m.portrait.initial ? b`<span class="initial">${m.portrait.initial.toLocaleUpperCase()}</span>` : A}
      </div>
      <mc-briefing-speech-bubble .text=${m.text} .speaker=${m.speaker ?? ""}></mc-briefing-speech-bubble>`;
	}
};
// src/components/briefing/mc-briefing-speaker/mc-briefing-speaker.ts
if (!customElements.get("mc-briefing-speaker")) customElements.define("mc-briefing-speaker", McBriefingSpeaker);
// src/components/briefing/mc-briefing-watch-strip/mc-briefing-watch-strip.styles.ts
var McBriefingWatchStripStyles = i`
  :host {
    display: block;
    box-sizing: border-box;
    background: var(--mc-fill-paper);
    padding: 0 8px;
  }
  .reason {
    margin: 0;
    padding: 6px 8px;
    font-weight: 800;
    font-size: 15px;
    letter-spacing: 1.2px;
    line-height: 1.2;
    text-transform: uppercase;
    color: var(--mc-text-red);
  }
`;
// src/components/briefing/mc-briefing-watch-strip/McBriefingWatchStrip.ts
/**
* # Briefing watch strip
* The phone strip just above the action bar, on the page paper so the scrolling briefing never runs under it: the red reason Open
* issue waits (a deck setup would refuse, a call still to answer), as tall as it wraps, or, when there is none, the "Let people
* watch this game" toggle. The two never show together: a problem outranks the toggle. Nothing when there is neither.
*
* @element mc-briefing-watch-strip
* @attr reason - The reason line, already translated; empty for none.
* @prop watch - `WatchModel`, or null for no toggle (an issue already on the table).
* @fires mc-briefing - `{ type: "watch" }`.
*/
var McBriefingWatchStrip = class extends BriefingElement {
	static styles = [ThemeStyles, McBriefingWatchStripStyles];
	static properties = {
		reason: { type: String },
		watch: { attribute: false }
	};
	constructor() {
		super();
		this.reason = "";
		this.watch = null;
	}
	render() {
		if (this.reason) return b`<p class="reason">${this.reason}</p>`;
		if (!this.watch) return A;
		return b`<mc-briefing-watch-toggle
      .stop=${"watch"}
      .label=${this.watch.label}
      ?checked=${this.watch.on}
    ></mc-briefing-watch-toggle>`;
	}
};
// src/components/briefing/mc-briefing-watch-strip/mc-briefing-watch-strip.ts
if (!customElements.get("mc-briefing-watch-strip")) customElements.define("mc-briefing-watch-strip", McBriefingWatchStrip);
// src/views/briefing/responsive.styles.ts
/**
* The two arrangements of the Briefing. The scene says which (`phone` on the page: the game own width after couch scaling, which a
* media query on the browser window would not see), and every part follows by attribute.
*/
var BriefingResponsive = i`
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
// src/views/briefing/mc-briefing-page/mc-briefing-page.styles.ts
/**
* The page: the box art faded across it, the ink bar, then the body (a phone: one scrolling page of the story and, across its foot,
* the coloured pane with a paper panel; wide: the left column and the coloured right pane flush to the right edge with a paper panel
* hugging the decks and sections), the phone strip, the error line and the ink action bar, with the "which deck?" chooser over all
* of it. Layout is flow, grid and native scrolling; while a call scrolls itself (role-building) the page and the left column do not.
*/
var McBriefingPageStyles = i`
  :host {
    display: block;
    width: 100%;
    height: 100%;
    container-type: inline-size;
  }
  mc-campaign-page {
    --campaign-art-opacity: 0.12;
  }
  .body {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .story {
    display: flex;
    flex-direction: column;
    gap: 20px;
    min-width: 0;
  }
  .composing {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  /* The coloured pane: the chosen ground, the box art over it, the dark veil and its frame. */
  .pane {
    position: relative;
    isolation: isolate;
    background: var(--pane-ground);
  }
  .pane-art {
    position: absolute;
    inset: 0;
    opacity: 0.34;
    z-index: -2;
    pointer-events: none;
  }
  .pane::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    background: color-mix(in srgb, var(--mc-fill-ink-on-hue) 34%, transparent);
    box-shadow: inset 0 0 0 3px color-mix(in srgb, var(--mc-fill-ink-on-hue) 34%, transparent);
    pointer-events: none;
  }
  .panel {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 24px;
    min-width: 0;
    box-sizing: border-box;
    padding: 12px;
    background: var(--mc-fill-paper);
    border: 2px solid var(--mc-line-ink);
  }
  /* Phone: one scrolling page from under the bar to the strip. */
  .page {
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  .page .story {
    padding: 20px var(--gutter) 0;
  }
  .page .pane {
    margin-top: 20px;
    padding: 20px 4px 16px;
  }
  .page[data-own] {
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .page[data-own] .story {
    flex: 1 1 0;
    min-height: 0;
    padding-bottom: 12px;
  }
  /* Wide: the left column scrolls on its own, and the right pane sits flush to the right edge. */
  .columns {
    flex: 1 1 0;
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(0, 58fr) minmax(0, 42fr);
  }
  .left {
    min-height: 0;
    min-width: 0;
    padding: 20px 16px 16px var(--gutter);
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
  }
  .left[data-own] {
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .left[data-own] .story {
    flex: 1 1 0;
    min-height: 0;
  }
  .right {
    display: flex;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
    padding: 28px;
  }
  @container (min-width: 1000px) {
    .right {
      padding: 40px;
    }
  }
  .right .panel {
    flex: 0 1 auto;
    min-height: 0;
    padding: 16px;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
  }
  mc-briefing-watch-strip {
    flex: none;
  }
  mc-campaign-status.status {
    flex: none;
    --campaign-status-padding: 4px var(--gutter);
    background: var(--mc-fill-paper);
    position: relative;
  }
  mc-briefing-action-bar {
    position: relative;
    flex: none;
    height: var(--action-height);
  }
  mc-briefing-call[owns-scroll] {
    flex: 1 1 0;
    min-height: 0;
  }
`;
// src/views/briefing/mc-briefing-page/mc-briefing-page.ts
/**
* # Campaign Briefing (page)
* The whole screen as one element that only composes sections: the box art faded across the page, the ink top bar, the speaker, "From
* the pool" or "Handled for you", the issue sections (side scheme, mission, case file, easier start), "Your call", the Decks panel
* on the coloured pane with its paper panel, the modes, the phone strip, the ink action bar and the "which deck?" chooser. The
* scene mounts it in a `DomRegion`, sets `model`, and listens for `mc-briefing` (a `BriefingDetail`); every control is a `data-stop`
* the focus route walks. Layout is CSS only, native scrolling.
*
* Phone: one scrolling page (the story, then the coloured pane across its foot). Wide: the left column (scrolling on its own) and
* the right pane. While the call scrolls itself (role-building) the page and the left column do not scroll.
*
* @element mc-briefing-page
* @prop model - `BriefingPageModel`.
* @attr phone - Set from the model: the phone arrangement.
* @fires mc-briefing - `BriefingDetail`, from any section.
*/
var McBriefingPage = class extends BriefingElement {
	static styles = [
		ThemeStyles,
		BriefingResponsive,
		McBriefingPageStyles
	];
	static properties = {
		model: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		}
	};
	#callKey = null;
	#callEl = null;
	/** The "which deck?" chooser: a modal over the page (dialog semantics, the page behind inert, focus in and back, Escape). */
	#modal = new ModalController(this, {
		open: () => this.model?.seatPicker != null,
		dialog: () => this.renderRoot.querySelector("mc-briefing-seat-picker"),
		label: () => this.model?.seatPicker?.title ?? "",
		background: () => this.renderRoot.querySelector("mc-campaign-page")?.background ?? [],
		dismiss: () => this.emit({ type: "close-seat-picker" }),
		returnFocus: () => this.renderRoot.querySelector("mc-briefing-action-bar")?.editButton ?? null
	});
	constructor() {
		super();
		this.model = null;
		this.phone = false;
	}
	willUpdate() {
		this.phone = this.model?.phone ?? false;
	}
	updated(changed) {
		super.updated(changed);
		if (this.model?.seatPicker) this.renderRoot.querySelector("mc-campaign-page")?.updateComplete.then(() => this.#modal.sync());
		const key = this.model?.call?.key ?? null;
		if (changed.has("model") && key !== this.#callKey) {
			this.#callKey = key;
			for (const scroller of this.scrollers) scroller.scrollTop = 0;
		}
	}
	/**
	* The scroller that holds `target` (a focused control, anywhere in this page's composed tree), the innermost when they nest
	* (`dom/scroll-target.ts`): the column the stick and the page keys should move. With no target, or one no scroller holds, the first.
	*/
	scrollerFor(target) {
		return scrollerHolding(target, this.scrollers);
	}
	/** The scrolling parts the stick and the page keys move, the one a call keeps for itself last. */
	get scrollers() {
		const root = this.renderRoot;
		return [
			root.querySelector(".page:not([data-own])"),
			root.querySelector(".left:not([data-own])"),
			this.#call?.scroller ?? null,
			root.querySelector(".right .panel")
		].filter((one) => one !== null);
	}
	/** The scroller the stick and the page keys move now: the page, else the left column, else the call list, else the right pane. */
	get scroller() {
		return this.scrollers[0] ?? null;
	}
	get #call() {
		return this.#callEl;
	}
	/**
	* The one call element, kept for the whole question: the phone and the wide arrangements put it in different places, and a
	* template that made its own would lose the call's progress (the options picked, the role confirm step, the role-building
	* filter and card) when the window crosses the phone breakpoint. Moving this node keeps all of it; a new question (`key`) starts
	* afresh inside the call, and no call drops the node.
	*/
	#callNode(call) {
		if (!call) {
			this.#callEl = null;
			return null;
		}
		this.#callEl ??= document.createElement("mc-briefing-call");
		this.#callEl.call = call;
		return this.#callEl;
	}
	/** A card chosen in the Inspect sheet ("Take this card"): role-building opens its confirm step. */
	takeFromInspect(optionId) {
		this.#call?.takeFromInspect(optionId);
	}
	#issueSections(m) {
		const { scheme, mission, shield, easier } = m.sections;
		return b`${scheme ? b`<mc-briefing-scheme .model=${scheme}></mc-briefing-scheme>` : A}
    ${mission ? b`<mc-briefing-mission .mission=${mission}></mc-briefing-mission>` : A}
    ${shield ? b`<mc-briefing-shield .model=${shield}></mc-briefing-shield>` : A}
    ${easier ? b`<mc-briefing-easier-start ?on=${easier.on}></mc-briefing-easier-start>` : A}`;
	}
	#modes(m) {
		return m.sections.modes.length > 0 ? b`<mc-briefing-modes .rows=${m.sections.modes}></mc-briefing-modes>` : A;
	}
	/** The speaker, then the pool or the handled rows, then the issue sections and the call: the column both layouts share. */
	#story(m, withMain) {
		const { plan } = m;
		return b`<div class="story">
      ${plan.seatCall ? A : b`${m.speaker ? b`<mc-briefing-speaker ?phone=${m.phone} .model=${m.speaker}></mc-briefing-speaker>` : A}
            ${plan.hasPool && m.pool ? b`<mc-briefing-pool ?phone=${m.phone} .model=${m.pool}></mc-briefing-pool>` : b`<mc-briefing-handled .model=${m.handled}></mc-briefing-handled>`}
            ${withMain ? b`${this.#issueSections(m)}${m.phone ? this.#modes(m) : A}` : A}`}
      ${this.#callNode(m.call) ?? (m.composing ? b`<p class="composing">${m.composing}</p>` : A)}
    </div>`;
	}
	/** The Decks panel (or "Handled for you" with a pool). */
	#panelBody(m) {
		return m.plan.hasPool && !m.plan.seatCall ? b`<mc-briefing-handled .model=${m.handled}></mc-briefing-handled>` : b`<mc-briefing-decks .model=${m.decks}></mc-briefing-decks>`;
	}
	#phone(m) {
		const own = m.plan.callOwnsScroll;
		return b`<div class="page" ?data-own=${own}>
      ${this.#story(m, true)}
      ${own ? A : b`<div class="pane">
              ${m.art.picture ? b`<mc-picture-tile class="pane-art" .picture=${m.art.picture} .frame=${0}></mc-picture-tile>` : A}
              <div class="panel">${this.#panelBody(m)}</div>
            </div>`}
    </div>`;
	}
	#wide(m) {
		const { plan } = m;
		const aside = plan.seatCall ? A : b`${plan.hasPool ? A : this.#issueSections(m)}${this.#modes(m)}`;
		return b`<div class="columns">
      <div class="left" ?data-own=${plan.callOwnsScroll}>${this.#story(m, plan.hasPool)}</div>
      <div class="right pane">
        ${m.art.picture ? b`<mc-picture-tile class="pane-art" .picture=${m.art.picture} .frame=${0}></mc-picture-tile>` : A}
        <div class="panel">${this.#panelBody(m)}${aside}</div>
      </div>
    </div>`;
	}
	/** A run that would not load: the frame with Back, and the message with Try again, so the page is never blank. */
	#fault(m) {
		const fault = m.fault;
		return b`<mc-campaign-page
      .heading=${m.topBar.title}
      .backLabel=${m.topBar.backLabel}
      .backGlyph=${m.topBar.backGlyph}
      ?compact=${m.phone}
      @mc-campaign-back=${this.#back}
    >
      <mc-campaign-status
        kind="error"
        .message=${fault.message}
        .retryLabel=${fault.retry}
        @mc-campaign-retry=${this.#retry}
      ></mc-campaign-status>
    </mc-campaign-page>`;
	}
	#back = (event) => {
		event.stopPropagation();
		this.emit({ type: "back" });
	};
	#retry = (event) => {
		event.stopPropagation();
		this.emit({ type: "retry" });
	};
	render() {
		const m = this.model;
		if (!m) return A;
		if (m.fault) return this.#fault(m);
		return b`<mc-campaign-page
      .art=${m.art.picture}
      .heading=${m.topBar.title}
      .right=${m.topBar.right}
      .backLabel=${m.topBar.backLabel}
      .backGlyph=${m.topBar.backGlyph}
      ?compact=${m.phone}
      @mc-campaign-back=${this.#back}
    >
      <div class="body" style=${`--pane-ground:${m.art.paneGround}`}>${m.phone ? this.#phone(m) : this.#wide(m)}</div>
      ${m.phone && m.strip ? b`<mc-briefing-watch-strip .reason=${m.strip.reason} .watch=${m.strip.watch}></mc-briefing-watch-strip>` : A}
      ${m.error ? b`<mc-campaign-status
              class="status"
              kind="error"
              .message=${m.error}
              .retryLabel=${m.retry ?? ""}
              @mc-campaign-retry=${this.#retry}
            ></mc-campaign-status>` : A}
      <mc-briefing-action-bar slot="actions" ?phone=${m.phone} .model=${m.actionBar}></mc-briefing-action-bar>
      ${m.seatPicker ? b`<mc-briefing-seat-picker slot="overlay" .model=${m.seatPicker}></mc-briefing-seat-picker>` : A}
    </mc-campaign-page>`;
	}
};
if (!customElements.get("mc-briefing-page")) customElements.define("mc-briefing-page", McBriefingPage);
// src/scenes/campaign/briefing/context.ts
/** The stops Start (and A with nothing focused) takes, best first: a confirm, or the issue Open button. */
var FORWARD_STOPS = [
	"rb-confirm",
	"role-confirm",
	"call-confirm",
	"open"
];
/**
* The shared store or the saved run is being changed (a game is being created, the composed attempt discarded, a mode saved): the
* controller's B and the page take no input until it is done, so the screen is never left while a late result is on its way.
*/
var briefingBusy = (state) => state.starting || state.editing || state.toggling;
/** A fresh state for a visit to the screen. */
function newBriefingState(data, watchable) {
	return {
		data,
		record: null,
		story: null,
		definition: null,
		nodeIds: [],
		issueNumber: 1,
		nodeAtLoad: null,
		inProgress: false,
		pending: null,
		answers: data.answers ? [...data.answers] : [],
		composing: false,
		loadError: null,
		composeFailed: false,
		editing: false,
		starting: false,
		toggling: false,
		watchable,
		startError: null,
		seatPicker: false,
		deckProblemsFor: null
	};
}
// src/campaign/briefing-copy-es.ts
var BRIEFING_LINE_ES = {
	"trors/crossbones": {
		text: "Calavera, una montaña llena de prototipos y un reloj en marcha. Vamos.",
		fallback: "Calavera, una montaña llena de prototipos y un reloj en marcha."
	},
	"trors/absorbing-man": {
		text: "Es un muro. No hay que romperlo, hay que pasar al otro lado.",
		fallback: "Es un muro. Nadie tiene que romperlo: basta con pasar al otro lado."
	},
	"trors/taskmaster": {
		text: "El Quinjet ha caído, la ciudad ha cambiado de bando y Supervisor nos está cazando. Esto es lo que llevamos encima.",
		fallback: "El Quinjet ha caído, la ciudad ha cambiado de bando y Supervisor anda de caza. Esto es lo que lleva el equipo encima."
	},
	"trors/zola": {
		text: "Zola tiene a gente metida en tarros. Nos los llevamos a casa.",
		fallback: "Zola tiene a gente metida en tarros. Hoy vuelven a casa."
	},
	"trors/red-skull": {
		text: "Todo lo que hemos hecho nos ha traído hasta aquí. Que valga la pena.",
		fallback: "Todo lo que ha hecho el equipo lleva hasta aquí. Es hora de que valga la pena."
	},
	"gmw/brotherhood-of-badoon": {
		text: "Badoon en el casco y un cobrador de deudas en la radio. Acabemos rápido.",
		fallback: "Badoon en el casco y un cobrador de deudas en la radio."
	},
	"gmw/infiltrate-the-museum": {
		text: "Yo soy Groot.",
		fallback: "Los especímenes robados de la galería salen esta noche, por las buenas o por las malas."
	},
	"gmw/escape-the-museum": {
		text: "La única salida es la azotea, y ahí arriba hay un problema con forma de Coleccionista. Andando.",
		fallback: "La única salida es la azotea, y ahí arriba hay un problema con forma de Coleccionista."
	},
	"gmw/nebula": {
		text: "Nébula nos saca ventaja y alguien la espera al otro lado. Hay que recortar distancia ya.",
		fallback: "Nébula saca ventaja y alguien la espera al otro lado."
	},
	"gmw/ronan-the-accuser": {
		text: "Yo soy Groot.",
		fallback: "Ronan quiere la Gema y a todo el que se interponga entre él y ella. Aquí no se mueve nadie."
	},
	"mts/ebony-maw": {
		text: "Knowhere está sitiado, y busque lo que busque Fauces Negras, nosotros llegamos antes.",
		fallback: "Knowhere está sitiado. Quien lo controle cuando esto acabe mantiene a raya la reserva de campaña."
	},
	"mts/tower-defense": {
		text: "Dos villanos, dos planes, una torre. O nos separamos o lo perdemos todo.",
		fallback: "Dos villanos, dos planes, una torre."
	},
	"mts/thanos": {
		text: "El mismísimo Thanos, y todas las Gemas que aún le faltan. Esta es la pelea de verdad.",
		fallback: "El mismísimo Thanos, en persona, a por las Gemas que quedan."
	},
	"mts/hela": {
		text: "Odín ha desaparecido y Hela lo tiene. Con Piedras de las nornas o sin ellas, no vamos a dejarlo allí.",
		fallback: "Odín ha desaparecido. Hela lo tiene, y no vamos a dejarlo allí."
	},
	"mts/loki": {
		text: "Todo lo que hemos cargado, de golpe. Odín está aquí. Y también todo lo que dejamos escapar.",
		fallback: "Todo lo que ha cargado la campaña pasa factura aquí, de golpe."
	},
	"sm/sandman": {
		text: "El primer nombre de la lista es Flint Marko, y ya ha cambiado de sitio tres manzanas.",
		fallback: "El primer nombre de la lista es Flint Marko, y ya ha cambiado de sitio tres manzanas del centro."
	},
	"sm/venom": {
		text: "Lo que tenían encadenado bajo Oscorp ya no está encadenado, y no le ha hecho ninguna gracia la espera.",
		fallback: "Lo que Oscorp tenía encadenado en su sótano ya no está encadenado."
	},
	"sm/mysterio": {
		text: "Beck no pelea limpio, y la mitad de lo que vamos a ver ni siquiera será real. Fijaos en las costuras.",
		fallback: "Quentin Beck no pelea limpio, y la mitad de lo que se avecina ni siquiera será real."
	},
	"sm/sinister-six": {
		text: "Esta noche no van por turnos. Todos los nombres de la lista aparecen a la vez, o ninguno de nosotros vuelve a casa.",
		fallback: "Todos los villanos de la lista aparecen a la vez esta noche, o nadie del equipo vuelve a casa."
	},
	"sm/venom-goblin": {
		text: "Aquí es donde todo lo que dejamos correr nos pasa factura por fin. Todo, esta noche.",
		fallback: "Todo lo que la partida dejó correr pasa factura por fin esta noche, de golpe."
	},
	"mut_gen/sabretooth": {
		text: "El senador nos quiere fuera y Dientes de Sable lo quiere muerto. Lo salvamos de todos modos.",
		fallback: "El senador quiere a la Patrulla-X fuera y Dientes de Sable lo quiere muerto. El equipo lo salva de todos modos."
	},
	"mut_gen/project-wideawake": {
		text: "Lo salvamos y él llamó a un ejército. A veces no entiendo a la gente.",
		fallback: "La Patrulla-X salvó al senador y él llamó a un ejército de Centinelas."
	},
	"mut_gen/master-mold": {
		text: "Magneto dice que nos enseñará la fábrica de Centinelas. No me gusta creerle.",
		fallback: "Magneto se ofrece a enseñar a la Patrulla-X la fábrica de Centinelas. A nadie le gusta lo bien que suena."
	},
	"mut_gen/mansion-attack": {
		text: "Atacan donde duermen los alumnos. Eso no lo voy a permitir.",
		fallback: "La Hermandad ataca la escuela donde duermen los alumnos. Eso no se puede permitir."
	},
	"mut_gen/magneto": {
		text: "Los prisioneros, luego. Ahora impedimos que Magneto vuelva a despertar al Molde Maestro.",
		fallback: "Los prisioneros pueden esperar. Primero, la Patrulla-X impide que Magneto reactive al Molde Maestro."
	},
	"mojo/magog": { text: "Un episodio piloto necesita un gran nombre y un público aún mayor. Yo tengo a MaGog. Vosotros tenéis... bueno, a vosotros. Intentad ser entretenidos." },
	"mojo/spiral": { text: "Mojo me quiere de vuelta en el plató. Mojo quiere muchas cosas. Encontradme si podéis, y traed un doble de riesgo." },
	"mojo/mojo": { text: "Esta noche nos despedimos en todos los géneros que tengo. Tranquilos: ya os diré cuándo poner cara de sorpresa." },
	"next_evol/morlock-siege": {
		text: "Hope ha pedido refuerzos. Encontramos a los Merodeadores, protegemos a los Morlocks, y ella se queda al margen.",
		fallback: "Hope ha pedido refuerzos. El equipo encontrará a los Merodeadores y protegerá a los Morlocks."
	},
	"next_evol/on-the-run": {
		text: "Nos han dejado un rastro. Lo seguimos, recuperamos a la chica y mantenemos a su jefe fuera del edificio.",
		fallback: "Han dejado un rastro. El equipo lo sigue para recuperar a Hope."
	},
	"next_evol/juggernaut": {
		text: "Grandote, mal genio, y cada vez va más rápido. No le dejéis coger carrerilla.",
		fallback: "Juggernaut no hace más que acelerar. El equipo no debe dejar que coja carrerilla."
	},
	"next_evol/mister-sinister": {
		text: "Siniestro quiere a Hope para su último experimento. No la tendrá, y no le daremos ni un minuto a solas.",
		fallback: "Mister Siniestro quiere a Hope para su último experimento. El equipo no dejará que se la lleve."
	},
	"next_evol/stryfe": {
		text: "Es mi clon y es más fuerte que yo. No es más fuerte que todos nosotros.",
		fallback: "Dyscordia es más fuerte que Cable solo. No es más fuerte que X-Force."
	},
	"aoa/unus": {
		text: "Algo ha cambiado la línea temporal. Ya averiguaremos qué. Primero hay que sobrevivir a la próxima hora.",
		fallback: "Algo ha cambiado la línea temporal. Los héroes tienen que sobrevivir a la próxima hora antes de saber qué."
	},
	"aoa/four-horsemen": {
		text: "Magneto dice que este mundo es de Apocalipsis. Sus Jinetes dicen lo mismo, a gritos.",
		fallback: "Magneto dice que este mundo pertenece a Apocalipsis. Sus cuatro Jinetes están de acuerdo, a gritos."
	},
	"aoa/apocalypse": {
		text: "Nos está esperando. Bien. Eso significa que no mira hacia ningún otro sitio.",
		fallback: "Apocalipsis sabe que los héroes vienen. Eso significa que no mira hacia ningún otro sitio."
	},
	"aoa/dark-beast": {
		text: "Dijo que podía abrir el camino de vuelta. Tendría que haberle preguntado por qué sonreía.",
		fallback: "Bestia Oscura dice que puede abrir el camino de vuelta. Nadie le pregunta por qué sonríe."
	},
	"aoa/en-sabah-nur": {
		text: "Una oportunidad. Protegemos al Profesor, y todo lo demás se deshace.",
		fallback: "Los héroes tienen una oportunidad. Si protegen al Profesor, todo lo demás se deshace."
	},
	"aos/black-widow": {
		text: "Falta una especialista y la Junta esconde algo. Empezamos por la especialista.",
		fallback: "Falta una especialista y la Junta esconde algo. Los héroes empiezan por la especialista."
	},
	"aos/batroc": {
		text: "La Junta no va a dar el visto bueno. Si fallamos, el golpe nos cae a nosotros.",
		fallback: "La Junta no va a dar el visto bueno. Si los héroes fallan, el golpe les cae a ellos."
	},
	"aos/modok": {
		text: "Si I.M.A. tiene un topo en la Junta, una llamada equivocada y sabrán que vamos.",
		fallback: "Si I.M.A. tiene un topo en la Junta, una llamada equivocada y sabrán que los héroes van."
	},
	"aos/thunderbolts": {
		text: "Dicen que los envía la Junta. O la Junta miente, o miente uno de sus miembros.",
		fallback: "Dicen que los envía la Junta. O la Junta miente, o miente uno de sus miembros."
	},
	"aos/baron-zemo": {
		text: "Se nos acaba el tiempo. Nombramos al topo con lo que tenemos, y más vale que acertemos.",
		fallback: "A los héroes se les acaba el tiempo. Nombrarán al topo con lo que tienen, y más les vale acertar."
	},
	"fne/art-museum-heist": {
		text: "Oigo la alarma y a la banda. Mismo edificio, distintas plantas. Separémoslos.",
		fallback: "La alarma suena y la banda está repartida por el edificio. El equipo los separa."
	},
	"fne/the-getaway": {
		text: "Son rápidos, pero estas calles son mías. Sé dónde acaba cada esquina.",
		fallback: "Son rápidos, pero las calles son del equipo. El equipo sabe dónde acaba cada esquina."
	},
	"fne/protection-racket": {
		text: "Esta gente tiene miedo de hablar. Démosles un motivo para dejar de tenerlo.",
		fallback: "Los tenderos tienen miedo de hablar. El equipo les da un motivo para dejar de tenerlo."
	},
	"fne/the-raft-breakout": {
		text: "Demasiados latidos, todos camino de la puerta. Aguantamos la línea aquí.",
		fallback: "Demasiados presos van camino de la puerta. El equipo aguanta la línea."
	},
	"fne/stop-the-presses": {
		text: "Las rotativas no paran, y las amenazas tampoco. Protegemos a la plantilla y mantenemos viva la historia.",
		fallback: "Las rotativas no paran, y las amenazas tampoco. El equipo protege al personal y mantiene viva la historia."
	},
	"fne/kingpin": {
		text: "Se acabaron los intermediarios. Es él contra nosotros, y no tengo miedo.",
		fallback: "Se acabaron los intermediarios. Es Kingpin contra el equipo, y el equipo no tiene miedo."
	},
	"shadowland/shadows-in-the-night": {
		text: "Los ninjas rodean la fortaleza. Quien da las órdenes desde el tenshu baja a las calles a pelear.",
		fallback: "Los ninjas rodean la fortaleza. Quien da las órdenes desde el tenshu baja a las calles a pelear."
	},
	"shadowland/shadow-labyrinth": {
		text: "No hay mapa: los muros se mueven, hay trampas por todas partes y alguien vigila desde la oscuridad.",
		fallback: "No hay mapa: los muros se mueven, hay trampas por todas partes y alguien vigila desde la oscuridad."
	},
	"shadowland/heart-of-shadow": {
		text: "Krahllak apunta su ritual contra ti. La corrupción que cargas es el arma que usa.",
		fallback: "Krahllak apunta su ritual contra ti. La corrupción que cargas es el arma que usa."
	}
};
// src/campaign/briefing-notes-es.ts
var row = (title, detail, repeatDetail) => repeatDetail === void 0 ? {
	title,
	detail
} : {
	title,
	detail,
	repeatDetail
};
/** The Mad Titan's Shadow: the Infinity Gauntlet's setup, shared by Thanos and Loki. */
var GAUNTLET_ON = (villain) => row(`Guantelete del Infinito vinculado a ${villain}`, "Los seis Entornos de Gema se barajan en su propio mazo.");
/** Agents of S.H.I.E.L.D.: the rows its scenarios 2 to 5 share (`stories/aos.ts`'s `BOARD_BACK` and the rest). */
var BOARD_BACK = row("La Junta directiva vuelve", "Cada Miembro de la junta vuelve con los secretos y la cara que anotó el registro. Un miembro que se dio la vuelta sigue siendo un Accesorio.");
var EVIDENCE_SETUPS = row("Preparación de las pruebas", "Después de renovar las manos iniciales, cada prueba que tengáis ofrece a cada héroe su Preparación: un contador de Secreto para buscar en tu colección, o 1 de Amenaza para buscar en tu mazo.");
var EXPERT = row("Campaña en modo Experto", "Cada héroe empieza con la Vida que anotó el registro. Un héroe puede poner un contador de Secreto sobre un Miembro de la junta para curarse tanto como su REC. Un héroe derrotado elige antes de preparar el escenario: volver, y pagar ese contador al curarse, o quedarse fuera y no contar.");
var RECORDED = (extra) => row("Se anota al final", `Los secretos y la cara de cada Miembro de la junta van al registro. ${extra}Un Miembro de la junta sin secretos da una prueba.`);
var BRIEFING_NOTES_ES = {
	"mts/thanos": [
		row("Reserva resuelta en el orden impreso", "Primero los Aliados y las cartas de mazo, después los enemigos."),
		GAUNTLET_ON("Thanos"),
		row("La reserva sigue creciendo", "Una victoria aquí puede añadir Calambrazo. Duele, así que derrota a Protocolos de defensa.")
	],
	"mts/loki": [
		row("Reserva resuelta en el orden impreso", "Los grupos van de arriba abajo, igual que en la preparación impresa."),
		GAUNTLET_ON("Loki"),
		row("La reserva se cierra", "Último número. No se añade nada más. El registro se cierra después de este.")
	],
	"sm/venom": [row("El registro de reputación sigue en pie", "Lo que marcó el grupo en el número anterior ya está en vigor en este."), row("El registro sigue moviéndose", "Se gane o se pierda, esta noche añade sus propias marcas antes de la Preparación del siguiente número.")],
	"sm/venom-goblin": [row("El registro de reputación se cierra aquí", "Cada marca que hizo el grupo en toda la partida se gasta por fin, para bien o para mal."), row("Puntuación final opcional", "El registro puede anotar hasta dónde llegó la reputación, cuando este número se decida en un sentido u otro.")],
	"mojo/magog": [
		row("Longshot se baraja en el mazo de Encuentros", "La preparación lo baraja con todo lo demás. Si está en juego cuando ganas, la campaña lo recuerda."),
		row("Tu conjunto de género entra en el mazo de Encuentros", "El set que elegiste se baraja con las cartas de MaGog, así que este episodio se juega en ese género."),
		row("Los héroes quedan fijados", "Se anota ahora el héroe de cada jugador, y es el mismo durante los tres números."),
		row("Una victoria tacha el conjunto de género y anota una carta", "No podrás volver a elegir este set en el núm. 2, y cada jugador puede anotar un Apoyo o una Mejora.")
	],
	"mojo/spiral": [
		row("Tres conjuntos de género, ninguno ya usado", "Los sets tachados en el núm. 1 no se vuelven a ofrecer. Cada uno que elijas se baraja en el mazo de Encuentros."),
		row("Longshot vuelve, o se baraja", "Si estaba en juego al acabar el núm. 1, un jugador puede mostrarlo. Si nadie lo hace, o no estaba en juego, se baraja en el mazo de Encuentros."),
		row("Las cartas anotadas entran en juego", "Cada jugador puede coger la carta que anotó del mazo de cualquier jugador y ponerla en juego. Se añade al plan principal tanta Amenaza como el coste total de esas cartas."),
		row("Una victoria tacha los tres sets", "Esos sets ya no estarán disponibles en el núm. 3, y cada jugador puede anotar otro Apoyo u otra Mejora.")
	],
	"mojo/mojo": [
		row("Un conjunto de género, más uno por héroe", "Los sets que elijas se apartan, y el primero que elijas entra primero. Si quedan menos sets sin tachar de los que hacen falta, se pueden elegir sets tachados una vez agotados los demás."),
		row("Longshot vuelve, o se baraja", "Si estaba en juego al acabar el núm. 2, un jugador puede mostrarlo. Si nadie lo hace, o no estaba en juego, se baraja en el mazo de Encuentros."),
		row("Todas las cartas anotadas entran en juego", "Cada jugador puede coger cada carta que anotó y ponerla en juego. Se añade al plan principal tanta Amenaza como su coste total."),
		row("Una victoria termina la campaña", "Derrota a Mojo y MojoManía estará completa.")
	],
	"next_evol/morlock-siege": [
		row("Tu plan secundario entra en juego", "El grupo elige un Plan secundario de jugador. Entra en juego y su carta de Encuentro se baraja en el mazo.", "El plan secundario que elegisteis la última vez vuelve a entrar en juego, con su carta de Encuentro barajada en el mazo. No se pregunta nada."),
		row("Los Merodeadores derrotados se anotan", "Cada Merodeador al que pongas en fuga se recuerda, así que ninguno vuelve como villano en solitario en el siguiente número."),
		row("Los Morlocks que salves cuentan", "Cada Morlock que siga en juego al ganar te ayudará al principio del siguiente número.")
	],
	"next_evol/on-the-run": [
		row("Un nuevo Merodeador, elegido al azar", "Los Merodeadores que ya pusiste en fuga salen del mazo, así que el villano es uno al que no has derrotado."),
		row("Los Morlocks que salvaste echan una mano", "Por cada uno, un jugador que elijáis busca una carta en su mazo y la añade a su mano."),
		row("Un Entorno ganado te ayuda", "Si ganaste uno en el número anterior, está en juego, y ahora cada enemigo recibe una carta de estado Duro."),
		row("Un nuevo plan secundario, un nuevo Entorno", "Un plan que no elegiste antes. Derrótalo para ganar su Entorno en todos los números siguientes.", "Vuelve el plan que elegisteis la última vez. Derrótalo para ganar su Entorno en todos los números siguientes.")
	],
	"next_evol/juggernaut": [
		row("Todos los Entornos ganados están en juego", "Cada uno se pone en juego, y Juggernaut empieza con un contador de Inercia por cada uno."),
		row("Se reparte a Tom Cassidy el Negro", "Se reparten boca abajo a cada jugador una o dos cartas de su conjunto. Una carta va al mazo de Encuentros."),
		row("Se anota el daño de Hope", "Lo herida que esté Hope cuando ganes pasa al siguiente número.")
	],
	"next_evol/mister-sinister": [
		row("Teletransportado a otro lugar entra en juego", "Empieza con Amenaza adicional por cada Entorno ganado que haya en juego."),
		row("El daño de Hope continúa", "El grupo elige: poner ese daño sobre Hope, o poner esa misma Amenaza sobre Teletransportado a otro lugar."),
		row("Se vuelve a anotar el daño de Hope", "Lo herida que esté cuando ganes pasa al último número.")
	],
	"next_evol/stryfe": [
		row("Los Entornos ganados están en juego", "En las garras de Dyscordia empieza con Amenaza adicional por cada uno. El daño de Hope puede ir ahí en su lugar."),
		row("Cada jugador muestra un Esbirro o una carta Psiónico", "Por orden de jugadores, descarta del mazo de Encuentros hasta que salga una, y después vuelve a barajar la pila de descartes."),
		row("Una victoria termina la campaña", "Derrota a Dyscordia y la campaña está ganada. En Experto, una derrota aquí termina la campaña.")
	],
	"aos/black-widow": [
		row("Pruebas preparadas", "Una carta de cada tipo se sella en el sobre de I.M.A. sin enseñarla. Las otras seis esperan en el sobre de S.H.I.E.L.D."),
		row("Junta directiva", "Cada Miembro de la junta empieza con 2 contadores de Secreto, y las tres Interferencias de I.M.A. entran en el mazo de Encuentros."),
		RECORDED("También se anotan los Esbirros y los planes secundarios en juego. ")
	],
	"aos/batroc": [
		BOARD_BACK,
		row("Nivel de alerta", "Empieza con tanta Amenaza como Esbirros y planes secundarios se anotaron tras el escenario 1."),
		EVIDENCE_SETUPS,
		EXPERT,
		RECORDED("También se anotan los Prisioneros liberados en juego. ")
	],
	"aos/modok": [
		BOARD_BACK,
		row("Contadores de Cautiverio de la Celda de detención", "La Celda de detención de arriba recibe contadores de Cautiverio adicionales: 3 por héroe, menos 1 por héroe por cada Prisionero liberado anotado."),
		EVIDENCE_SETUPS,
		EXPERT,
		RECORDED("También se marcan los Entornos Adaptoide en juego. ")
	],
	"aos/thunderbolts": [
		BOARD_BACK,
		EVIDENCE_SETUPS,
		EXPERT,
		RECORDED("También se anotan los Esbirros Thunderbolt en juego. ")
	],
	"aos/baron-zemo": [
		BOARD_BACK,
		row("Vuelven los Adaptoides", "Cada Entorno Adaptoide marcado en el registro entra en juego, y cada Esbirro Adaptoide entra en el mazo de Encuentros."),
		row("Vuelven los Thunderbolts", "Los Thunderbolts supervivientes y sus conjuntos de Encuentros, salvo el de Jolt, se barajan en el mazo de Encuentros."),
		row("Sobres apartados", "Los sobres de I.M.A. y de S.H.I.E.L.D. se guardan para la acusación. En este escenario, las pruebas solo se consiguen con la oferta de Zemo."),
		EVIDENCE_SETUPS,
		EXPERT
	]
};
// src/campaign/briefing-notes-sources.ts
/**
* The English row each Spanish "Handled for you" row in `briefing-notes-es.ts` was written for: its English title, in
* order, by `<campaignId>/<nodeId>`. `briefingNotesIn` (`briefing-text.ts`) uses the Spanish rows only when the story's
* rows still carry exactly these titles in this order, so reordering, replacing or inserting an English row never pairs
* Spanish copy with another row's status or citation: the English rows show until the Spanish is rewritten and this list
* updated alongside it.
*/
var BRIEFING_NOTE_SOURCES = {
	"mts/thanos": [
		"Pool resolved in printed order",
		"Infinity Gauntlet attached to Thanos",
		"Pool keeps growing"
	],
	"mts/loki": [
		"Pool resolved in printed order",
		"Infinity Gauntlet attached to Loki",
		"Pool closes"
	],
	"sm/venom": ["Reputation track carries over", "The track keeps moving"],
	"sm/venom-goblin": ["The reputation track closes out here", "Optional final score"],
	"mojo/magog": [
		"Longshot is shuffled into the encounter deck",
		"Your genre set joins the encounter deck",
		"Heroes are locked in",
		"A win checks off the genre set and records a card"
	],
	"mojo/spiral": [
		"Three genre sets, none you have used",
		"Longshot comes back, or is shuffled in",
		"Recorded cards come into play",
		"A win checks off all three sets"
	],
	"mojo/mojo": [
		"One genre set, plus one for each hero",
		"Longshot comes back, or is shuffled in",
		"Every recorded card comes into play",
		"A win finishes the campaign"
	],
	"next_evol/morlock-siege": [
		"Your side scheme comes into play",
		"Defeated Marauders are recorded",
		"Morlocks you save count"
	],
	"next_evol/on-the-run": [
		"A new Marauder, chosen at random",
		"Morlocks you saved lend a hand",
		"An earned environment helps you",
		"A new side scheme, a new environment"
	],
	"next_evol/juggernaut": [
		"Every earned environment is in play",
		"Black Tom Cassidy is dealt out",
		"Hope's damage is recorded"
	],
	"next_evol/mister-sinister": [
		"Teleported Away comes into play",
		"Hope's damage carries over",
		"Hope's damage is recorded again"
	],
	"next_evol/stryfe": [
		"Earned environments are in play",
		"Each player reveals a minion or Psionic card",
		"A win finishes the campaign"
	],
	"aos/black-widow": [
		"Evidence prepared",
		"Executive Board",
		"Recorded at the end"
	],
	"aos/batroc": [
		"Executive Board restored",
		"Alert Level",
		"Evidence setups",
		"Expert campaign",
		"Recorded at the end"
	],
	"aos/modok": [
		"Executive Board restored",
		"Holding Cell locks",
		"Evidence setups",
		"Expert campaign",
		"Recorded at the end"
	],
	"aos/thunderbolts": [
		"Executive Board restored",
		"Evidence setups",
		"Expert campaign",
		"Recorded at the end"
	],
	"aos/baron-zemo": [
		"Executive Board restored",
		"Adaptoids return",
		"Thunderbolts return",
		"Envelopes set aside",
		"Evidence setups",
		"Expert campaign"
	]
};
// src/campaign/briefing-calls-es.ts
var call = (name, explain) => ({
	name,
	explain
});
var each = (ids, copy) => Object.fromEntries(ids.map((id) => [id, copy]));
var LONGSHOT = call("Longshot", "Longshot estaba en juego cuando acabó el número anterior. Un jugador que elijáis puede mostrarlo y ponerlo en juego, o podéis barajarlo en el mazo de Encuentros.");
var MOJO_HEAL = call("Curación (Experto)", "Campaña en modo Experto: recibe una carta de Encuentro boca abajo para curar a tu héroe hasta su Vida máxima.");
var MC40_HEAL = call("Curación (Experto)", "Campaña en modo Experto: paga el precio de este escenario para curar a tu héroe hasta su Vida máxima.");
var hopeHurt = (scheme) => call("Las heridas de Hope", `Hope salió herida en el número anterior. El grupo elige: poner ese daño sobre ella, o poner esa misma Amenaza sobre ${scheme}.`);
var MC45_HEAL = call("Curación (Experto)", "Campaña en modo Experto: coloca 3 de Amenaza sobre la misión para curar a tu héroe hasta su Vida máxima, o renuncia. Un héroe que volvió en este escenario paga aquí las 3 de Amenaza, sin una segunda pregunta.");
var MC45_REJOIN = call("Volver o quedarse fuera", "Campaña en modo Experto: un héroe derrotado en el escenario anterior elige antes de prepararlo. Volver cuesta 3 de Amenaza sobre la misión, que se colocan al curarse, y lo cura hasta su Vida máxima. Un héroe que se queda fuera no cuenta: el escenario se prepara para los héroes que juegan.");
var MC50_HEAL = call("Curación (Experto)", "Campaña en modo Experto: pon 1 contador de Secreto sobre un Miembro de la junta para curar a tu héroe tanto como su REC, o renuncia. Un héroe que volvió en este escenario lo paga aquí: elige el Miembro de la junta.");
var MC50_REJOIN = call("Volver o quedarse fuera", "Campaña en modo Experto: un héroe derrotado en el escenario anterior elige antes de prepararlo. Volver cuesta 1 contador de Secreto sobre un Miembro de la junta, que se paga al curarse, y cura tanto como su REC. Un héroe que se queda fuera no cuenta: el escenario se prepara para los héroes que juegan.");
var MC50_EVIDENCE = call("Preparación de las pruebas", "Cada prueba que tengáis da a cada héroe dos ofertas: poner un contador de Secreto sobre un Miembro de la junta para buscar en tu colección, o poner 1 de Amenaza sobre el plan principal para buscar en tu mazo.");
var EVIDENCE_CARD_IDS = [
	"50185",
	"50186",
	"50187",
	"50188",
	"50189",
	"50190",
	"50191",
	"50192",
	"50193"
];
var SCENARIOS = [
	2,
	3,
	4,
	5
];
var UNDERLING_NODES = [
	"art-museum-heist",
	"the-getaway",
	"protection-racket",
	"the-raft-breakout",
	"stop-the-presses"
];
var FNE_VILLAIN_CALL = call("Elige el villano", "En una primera vez, la opción de la lista recomendada sigue el orden del reglamento (Cabeza de Martillo, Bullseye, Electro, y después Hombre Púrpura o María Tifoidea), y la opción al azar saca uno al que aún no os habéis enfrentado. Si solo quedan Hombre Púrpura y María Tifoidea, elegid a cuál os enfrentáis.");
var SETUP_CALL_COPY_ES = {
	...each(["mojo.s2.setup.longshot", "mojo.s3.setup.longshot"], LONGSHOT),
	"mojo.s2.setup.recorded-card": call("Carta anotada", "Puedes coger la carta que anotaste del mazo de cualquier jugador y ponerla en juego. El plan principal recibe tanta Amenaza como su coste, así que es un trato: ventaja inicial para ti, más presión en la mesa."),
	"mojo.s3.setup.recorded-cards": call("Cartas anotadas", "Puedes coger cada carta que anotaste del mazo de cualquier jugador y ponerla en juego. El plan principal recibe tanta Amenaza como el coste total de las cartas que cojas, así que es un trato: ventaja inicial para ti, más presión en la mesa."),
	...each(["mojo.s2.setup.heal", "mojo.s3.setup.heal"], MOJO_HEAL),
	"mc40.s2.setup.morlocks-saved": call("Ayuda Morlock", "Por cada Morlock que salvasteis, un jugador que elijáis busca una carta en su mazo y la añade a su mano."),
	"mc40.s4.setup.hope": hopeHurt("Teletransportado a otro lugar"),
	"mc40.s5.setup.hope": hopeHurt("En las garras de Dyscordia"),
	...each(SCENARIOS.map((n) => `mc40.s${n}.setup.heal`), MC40_HEAL),
	"mc45.setup.ally-search": call("Buscar un Aliado", "Busca un Aliado en tu mazo y añádelo a tu mano. Cuenta para tu tamaño de mano."),
	"mc45.setup.ally-search.expert": call("Buscar un Aliado", "Campaña en modo Experto: busca en tu mazo un Aliado que comparta un rasgo con tu héroe y añádelo a tu mano."),
	"mc45.setup.carried.desperate-measures": call("Medidas desesperadas", "Liberar el Núcleo de Seattle fue derrotado, así que cada héroe puede barajar una Medidas desesperadas en su mazo para esta partida. No cuenta para el tamaño del mazo."),
	...each(SCENARIOS.map((n) => `mc45.s${n}.setup.heal`), MC45_HEAL),
	...each(SCENARIOS.map((n) => `mc45.s${n}.setup.rejoin`), MC45_REJOIN),
	...each(SCENARIOS.map((n) => `mc50.s${n}.setup.heal`), MC50_HEAL),
	...each(SCENARIOS.map((n) => `mc50.s${n}.setup.rejoin`), MC50_REJOIN),
	...each(SCENARIOS.flatMap((n) => EVIDENCE_CARD_IDS.map((id) => `mc50.s${n}.setup.evidence.${id}`)), MC50_EVIDENCE),
	"campaign.nextNode": call("Elige el siguiente escenario", "Elige cuál de los escenarios abiertos jugáis a continuación. Los abiertos son los cinco escenarios de subordinados que aún no habéis superado; el villano de cada uno se elige justo después. Kingpin solo llega cuando los cinco están hechos."),
	"mc60.choice.playthrough": call("¿Primera vez?", "Se responde una sola vez para toda la campaña. La primera vez os deja seguir el orden de villanos del reglamento, escenario a escenario, o sacarlos al azar. Si no es la primera vez, todos los villanos salen al azar, sin más preguntas."),
	...each(UNDERLING_NODES.map((id) => `mc60.${id}.compose.villain`), FNE_VILLAIN_CALL)
};
/** Fear No Evil's villain sets by their Spanish villain card name. */
var FNE_VILLAIN_ES = {
	hammerhead: "Cabeza de Martillo",
	bullseye: "Bullseye",
	electro: "Electro",
	purple_man: "Hombre Púrpura",
	typhoid_mary: "María Tifoidea"
};
/** The English option labels of the villain method (`@mc/cards`' `FNE_VILLAIN_LISTED` / `FNE_VILLAIN_RANDOM`). */
var FNE_METHOD_ES = {
	"The next villain on the recommended list": "el siguiente villano de la lista recomendada",
	"A random unrecorded villain": "un villano al azar de los no anotados"
};
/** A villain set or a scenario id in Spanish; an id with neither reads as its own words. */
var fneNameOf = (id) => FNE_VILLAIN_ES[id] ?? ISSUE_COPY_ES[`fne/${id}`]?.title ?? id.replace(/[-_]+/g, " ");
/** `stories/fne.ts`'s `handledWords`, sentence for sentence: "" (left out) and undefined (log wording) match it. */
var FNE_HANDLED_WORDS_ES = (fact) => {
	if (fact.kind === "write") {
		if (fact.value.kind === "choice" && fact.field.startsWith("villain.")) return `${fneNameOf(fact.value.option)} es el villano de ${fneNameOf(fact.field.slice(8))}.`;
		if (fact.field === "unrecordedVillains" && fact.value.kind === "strikeList") {
			const struck = new Set(fact.value.struck);
			const left = (fact.options ?? []).filter((id) => !struck.has(id)).map(fneNameOf);
			return left.length === 0 ? "Ya os habéis enfrentado a todos los villanos." : `Villanos a los que aún no os habéis enfrentado: ${left.join(", ")}.`;
		}
		if (fact.field === "playthrough" || fact.field === "villainMethod" || fact.field === "checks") return "";
		return;
	}
	if (fact.kind === "choice") {
		const picked = fact.picked[0] ?? "";
		switch (fact.slot) {
			case "playthrough": return /^first/i.test(picked) ? "Es la primera vez que el grupo juega la campaña." : "No es la primera vez que el grupo juega la campaña.";
			case "drawA":
			case "drawB": return `Ha salido ${fneNameOf(picked)}, que recibe una marca.`;
			case "villainMethod": {
				const method = FNE_METHOD_ES[picked];
				return method === void 0 ? void 0 : `El grupo eligió ${method}.`;
			}
			case "villain": return "";
			default: return;
		}
	}
	if (fact.field === "checks" && fact.value.kind === "number") {
		const marks = fact.value.value;
		return `${fneNameOf(fact.nodeId)} tiene ${marks} marca${marks === 1 ? "" : "s"} en el registro de campaña.`;
	}
};
/** A box's plain-words facts in Spanish, by `Campaign.id` (only the boxes whose story writes `handledWords`). */
var HANDLED_WORDS_ES = { fne: FNE_HANDLED_WORDS_ES };
// src/campaign/briefing-text.ts
/**
* The Briefing's (C08) story words in the player's language, as `campaign-text.ts` does for the Saga, Cover and Roster:
* each issue's opening line, its "Handled for you" rows, the setup calls' plain sentences and the box's plain-words
* facts. English is the story data itself (`stories/*.ts`), passed in unchanged; Spanish comes from
* `briefing-copy-es.ts`, `briefing-notes-es.ts` and `briefing-calls-es.ts`. Anything with no Spanish entry (a pack
* campaign's own story, an issue or call not yet written) reads in English, never blank.
*/
/**
* An issue's Briefing line (`IssueStory.briefing`) in `lang`: the same speaker and placement, with the Spanish text and
* narrator fallback. A Spanish entry with no fallback keeps none (the speaker is a villain or a guest, never absent).
*/
function briefingLineIn(campaignId, nodeId, line, lang = artLanguageNow()) {
	const es = lang === "en" ? void 0 : BRIEFING_LINE_ES[`${campaignId}/${nodeId}`];
	if (!es) return line;
	const { fallback: _english, ...rest } = line;
	return es.fallback === void 0 ? {
		...rest,
		text: es.text
	} : {
		...rest,
		text: es.text,
		fallback: es.fallback
	};
}
/** A printed citation's words in Spanish ("MC40 p. 9" -> "MC40 pág. 9", "Insert p. 7" -> "Inserto pág. 7"). */
function citationIn(citation, lang = artLanguageNow()) {
	if (lang === "en") return citation;
	return citation.replace(/^Insert\b/, "Inserto").replace(/\bp\. (?=\d)/g, "pág. ");
}
/**
* An issue's own "Handled for you" rows (`IssueStory.briefingNotes`) in `lang`: each row keeps its status and
* citation and takes the Spanish words. Undefined stays undefined (the generic rows are built elsewhere), and an issue
* whose Spanish rows are missing, or whose English rows are no longer the ones they were written for
* (`briefing-notes-sources.ts`), keeps the English rows.
*/
function briefingNotesIn(campaignId, nodeId, notes, lang = artLanguageNow()) {
	if (notes === void 0 || lang === "en") return notes;
	const es = BRIEFING_NOTES_ES[`${campaignId}/${nodeId}`];
	const sources = BRIEFING_NOTE_SOURCES[`${campaignId}/${nodeId}`];
	if (!es || !sources || es.length !== notes.length || notes.some((note, index) => note.title !== sources[index])) return notes;
	return notes.map((note, index) => {
		const words = es[index];
		const citation = note.citation === void 0 ? {} : { citation: citationIn(note.citation, lang) };
		const repeat = note.repeatDetail === void 0 ? {} : { repeatDetail: words.repeatDetail ?? note.repeatDetail };
		return {
			status: note.status,
			title: words.title,
			detail: words.detail,
			...repeat,
			...citation
		};
	});
}
/** A setup call's plain words (`setupCallCopyFor(instructionId)`) in `lang`; null stays null. */
function setupCallCopyIn(instructionId, english, lang = artLanguageNow()) {
	if (english === null || lang === "en") return english;
	return SETUP_CALL_COPY_ES[instructionId] ?? english;
}
/**
* A box's plain-words facts (`CampaignStory.handledWords`) in `lang`; a story with none keeps none, and a box with no
* Spanish (a pack campaign's own) keeps its English.
*/
function handledWordsIn(campaignId, english, lang = artLanguageNow()) {
	if (english === void 0 || lang === "en") return english;
	return HANDLED_WORDS_ES[campaignId] ?? english;
}
// src/view/campaign-shield-model.ts
/**
* What the Briefing shows about Agents of S.H.I.E.L.D. between scenarios (MC50 pp. 5, 6, 9 to 19, 24), read from the
* campaign log: the evidence the players hold and how far it narrows the mole, each Board Member's secrets and whether it
* has turned into an attachment, the numbers the next Setups read (Alert Level, Rescued Captives, Adaptoid
* environments, surviving Thunderbolts), and in an expert campaign each seat's hit points and whether it sits out.
*
* **The sealed A.I.M. envelope is never read.** The log keeps it under `hidden` and nothing here touches that map: the
* only fact shown about it is that it holds one card of each kind (the box's printed count, `EVIDENCE_KINDS`). The grid
* rows left are worked out from the evidence the players *hold* (`shared.evidence`), through the same `evidenceGridOf`
* the in-game Evidence sheet uses.
*
* Found by shape: a definition with the `evidence` and `secrets1` log fields. Any other box gets null.
*/
/** The log fields this module reads, by the ids `AOS_CAMPAIGN_DEFINITION` declares. */
var FIELDS = {
	evidence: "evidence",
	secrets: [
		"secrets1",
		"secrets2",
		"secrets3",
		"secrets4"
	],
	minions: "minionsAndSideSchemes",
	captives: "rescuedCaptives",
	adaptoids: "adaptoidEnvironments",
	thunderbolts: "survivingThunderbolts",
	hp: "remainingHp"
};
/** True for a definition with the evidence and board-secret fields. */
function hasShieldLog(definition) {
	const ids = new Set(definition.logFields.map((field) => field.id));
	return ids.has(FIELDS.evidence) && FIELDS.secrets.every((id) => ids.has(id));
}
var cardsOf = (value) => value?.kind === "cardList" ? value.cardIds : [];
var numberOf = (value) => value?.kind === "number" ? value.value : null;
var CARD_BY_ID = new Map(AOS_CARDS.map((card) => [card.id, card]));
var kindOf = (id) => {
	return CARD_BY_ID.get(id)?.evidence ?? "evidence";
};
/** The latest `secretsN` the log holds, and the scenario number it was recorded after. */
function latestBoardOf(shared) {
	for (let index = FIELDS.secrets.length - 1; index >= 0; index--) {
		const value = shared[FIELDS.secrets[index]];
		if (value?.kind === "cardState" && Object.keys(value.cards).length > 0) return {
			after: index + 1,
			value
		};
	}
	return null;
}
function shieldBriefingOf(record, definition, cardName, upcomingIssue) {
	if (!hasShieldLog(definition)) return null;
	const gained = cardsOf(record.shared[FIELDS.evidence]);
	const lookup = (id) => CARD_BY_ID.get(id);
	const grid = evidenceGridOf(AOS_EVIDENCE_COMBINATIONS, gained, lookup);
	const latest = latestBoardOf(record.shared);
	const board = [];
	if (latest && latest.value.kind === "cardState") for (const front of AOS_BOARD_MEMBER_LOG.boardMemberIds) {
		const state = latest.value.cards[front];
		if (!state) continue;
		const attachment = state.face !== void 0;
		const shown = attachment ? cardId(state.face) : front;
		board.push({
			cardId: shown,
			name: cardName(shown),
			attachment,
			secrets: state.counters[AOS_BOARD_MEMBER_LOG.counter] ?? 0
		});
	}
	const numbers = [];
	const minions = numberOf(record.shared[FIELDS.minions]);
	if (minions !== null) numbers.push({
		key: "alert",
		label: "Alert Level",
		value: `${minions} threat`,
		usedIn: "Scenario #2 Setup",
		usedInIssue: 2
	});
	const captives = numberOf(record.shared[FIELDS.captives]);
	if (captives !== null) numbers.push({
		key: "captives",
		label: "Rescued Captives",
		value: String(captives),
		usedIn: "Scenario #3 Setup",
		usedInIssue: 3
	});
	const adaptoids = cardsOf(record.shared[FIELDS.adaptoids]);
	const thunderbolts = cardsOf(record.shared[FIELDS.thunderbolts]);
	if (adaptoids.length > 0) numbers.push({
		key: "adaptoids",
		label: "Adaptoid environments",
		value: adaptoids.map((id) => cardName(id)).join(", "),
		usedIn: "Scenario #5 Setup",
		usedInIssue: 5
	});
	if (thunderbolts.length > 0) numbers.push({
		key: "thunderbolts",
		label: "Surviving Thunderbolts",
		value: thunderbolts.map((id) => cardName(id)).join(", "),
		usedIn: "Scenario #5 Setup",
		usedInIssue: 5
	});
	const seats = record.modes.campaign?.expertCampaign ? record.seats.map((seat) => {
		const hp = numberOf(seat.fields[FIELDS.hp]);
		const sitsOut = hp === 0;
		return {
			seatNumber: seat.seatNumber,
			heroName: cardName(seat.identityCardId),
			status: hp === null ? "Full hit points" : sitsOut ? "Defeated: pays to rejoin, or sits out" : `${hp} hit ${hp === 1 ? "point" : "points"}`,
			sitsOut
		};
	}) : [];
	const flip = AOS_BOARD_MEMBER_LOG.flipAtSecrets;
	return {
		evidence: gained.map((id) => ({
			cardId: id,
			name: cardName(id),
			kind: kindOf(id)
		})),
		sealedCount: EVIDENCE_KINDS.length,
		rowsOpen: grid.openCount,
		rowsTotal: grid.total,
		members: grid.members.map((member) => ({
			name: member.name,
			open: member.open
		})),
		boardAfter: latest?.after ?? null,
		board,
		numbers: upcomingIssue === void 0 ? numbers : numbers.filter((row) => row.usedInIssue >= upcomingIssue),
		seats,
		flipNote: record.modes.campaign?.expertCampaign ? `A Board Member flips at ${flip.expert} secrets (expert) and stays flipped.` : `A Board Member flips at ${flip.standard} secrets and stays flipped.`
	};
}
// src/view/campaign-briefing-model.ts
/**
* C08 Briefing (`scenes/campaign/briefing.ts`): the "HANDLED FOR YOU" list and the "DECKS" rows, built from a
* composed attempt's real trace (`CampaignAttempt.steps`) and the log's own seats — never invented prose, per the
* common brief ("prefer the printed instruction text + concrete values over invented prose, and omit no-op/skipped
* steps"). Pure, over `CampaignRecord` plus a card-name lookup, so it is Vitest-tested against `seedDesignRun`
* states without a scene.
*/
/**
* The line under the Decks panel: a card the campaign pins into a deck is exempt from deck size (MC10 p. 3) unless the
* box says it counts. Age of Apocalypse's rewards are not one of the 40 and are one of the 50 (owner decision,
* 2026-10-08; MC45 p. 24 prints "That card does not count against your minimum deck size").
*/
var DECK_NOTE_EXEMPT = "Tap a deck to edit it. Decks can change now; hero can't. Pinned campaign cards don't count toward deck size.";
var DECK_NOTE_REWARD = "Tap a deck to edit it. Decks can change now; hero can't. A reward isn't one of your 40 cards, but it is one of your 50.";
/** Whether the definition ever grants a card that counts toward deck size (`grantCard` with a `deckSize` rule, MC45 p. 24). */
function grantsCountTowardDeckSize(definition) {
	if (!definition) return false;
	const walk = (value) => {
		if (Array.isArray(value)) return value.some(walk);
		if (value === null || typeof value !== "object") return false;
		const record = value;
		if (record.kind === "grantCard" && record.deckSize !== void 0 && record.deckSize !== "exempt") return true;
		return Object.values(record).some(walk);
	};
	return walk([definition.everyNodeSetup ?? [], definition.graph]);
}
var ASPECT_ABBREVIATION = {
	aggression: "aspect.abbr.aggression",
	justice: "aspect.abbr.justice",
	leadership: "aspect.abbr.leadership",
	protection: "aspect.abbr.protection",
	basic: "aspect.abbr.basic",
	pool: "aspect.abbr.pool"
};
function aspectLabelOf(aspects) {
	if (aspects.length <= 1) return aspectName(aspects[0] ?? "", artLanguageNow()).toLocaleUpperCase();
	const lang = artLanguageNow();
	return aspects.map((aspect) => {
		const key = ASPECT_ABBREVIATION[aspect];
		return key ? t(key, void 0, lang) : aspect.toLocaleUpperCase();
	}).join("/");
}
/**
* Whether a step's effects happen in *this* issue ("done") or are only being recorded for a later one ("later").
* A step that grants, removes or picks something has visibly changed the game the player is about to sit down to;
* a bare `record` (log-only) step is read as "held" — the shape a delay-counter or tally instruction takes (MC10's
* own "held for issue #5" line). Approximate rather than a hard rule the engine states anywhere; a box whose
* `record` steps *do* apply immediately would need a sharper signal than `kind` alone.
*/
function statusOf(step) {
	if (step.grants.length > 0 || step.removedFromCampaign.length > 0 || step.choices.length > 0) return "done";
	if (step.kind === "inGame") return "done";
	return "later";
}
/**
* Every campaign-log field id an effect tree reads (`kind: "campaignLog"`), walked structurally rather than by
* shape — the same generic walk `@mc/engine`'s campaign runner uses internally (`campaign/runner.ts`'s
* `fieldsReadBy`, not exported) to decide what a game's `CampaignLogView` needs to carry. No card or field name is
* ever named here: an effect tree that happens not to read the log at all just returns an empty set.
*/
function fieldsReadBy(effects, found = /* @__PURE__ */ new Set()) {
	if (Array.isArray(effects)) {
		for (const item of effects) fieldsReadBy(item, found);
		return found;
	}
	if (effects !== null && typeof effects === "object") {
		const record = effects;
		if (record.kind === "campaignLog" && typeof record.field === "string") found.add(record.field);
		for (const value of Object.values(record)) fieldsReadBy(value, found);
	}
	return found;
}
/** Whether a log value is worth a row at all — an empty card list or a zero count says nothing happened. */
function isMeaningfulValue(value) {
	if (!value) return false;
	switch (value.kind) {
		case "number": return value.value !== 0;
		case "flag": return value.value === true;
		case "cardList": return value.cardIds.length > 0;
		case "strikeList": return value.struck.length > 0;
		case "cardState": return Object.keys(value.cards).length > 0;
		case "instructionList": return value.ids.length > 0;
		case "text": return value.value.length > 0;
		case "choice": return value.option.length > 0;
		case "cardRef": return true;
	}
}
/** A compact figure for a title ("2", not "Emergency Teleporter, Upgrade Attack") — the count for a list, the number for a number. */
function compactValueOf(value) {
	switch (value.kind) {
		case "number": return String(value.value);
		case "flag": return t(value.value ? "briefing.value.yes" : "briefing.value.no");
		case "cardList": return String(value.cardIds.length);
		case "strikeList": return String(value.struck.length);
		case "cardState": return String(Object.keys(value.cards).length);
		case "instructionList": return String(value.ids.length);
		case "choice": return value.option;
		case "text": return value.value;
		case "cardRef": return "1";
	}
}
/**
* Rows built from campaign-log fields rather than from a `CampaignStepTrace` — generic over any box's log fields,
* naming none of them:
*  - one ✓ row per composed in-game instruction (`attempt.input.instructions`) that reads a field with a
*    meaningful current value, titled from the field's own printed label and that value, detailed with the
*    instruction's own printed sentence;
*  - one → row per shared field with a meaningful value that *this* issue's instructions never read but a
*    *later* node's own setup does — "held for issue #N", N being that node's 1-based position in the graph,
*    detailed with that later instruction's own printed sentence.
*/
/**
* A field the briefing names by what the player does with it, not by the sheet's own label: MC32's `captives` (the
* CAPTIVE allies recorded in #2, which pp. 12/16/19 let a player shuffle into a deck) and `heldAllies` (the allies that
* ended under Find the Prisoners or Rescue Captives, struck from the campaign at #3). A row with this wording is its
* own row (never folded into one "A: n; B: m" title), with its own one-line meaning.
*/
var BRIEFING_FIELD_WORDS = {
	captives: {
		label: "briefing.field.captives",
		detail: "briefing.field.captivesDetail"
	},
	heldAllies: {
		label: "briefing.field.heldAllies",
		detail: "briefing.field.heldAlliesDetail"
	}
};
/** The box's own plain sentences for the log facts a row shows, when its story writes some (`CampaignStory.handledWords`). */
function stepWordsOf(definition) {
	const say = definition ? handledWordsIn(definition.campaignId, storyFor(definition.campaignId)?.handledWords) : void 0;
	if (!definition || !say) return void 0;
	return {
		say,
		optionsOf: (field) => {
			const type = definition.logFields.find((candidate) => candidate.id === field)?.type;
			return type && (type.kind === "choice" || type.kind === "strikeList") ? type.options : void 0;
		}
	};
}
function fieldLogRowsOf(attempt, record, definition, nodeIds) {
	const words = stepWordsOf(definition);
	const fieldLabel = (id) => (BRIEFING_FIELD_WORDS[id] ? t(BRIEFING_FIELD_WORDS[id].label) : void 0) ?? definition.logFields.find((field) => field.id === id)?.label ?? id;
	const poolFieldIds = new Set(poolFieldsOf(definition).map((field) => field.fieldId));
	const readThisIssue = /* @__PURE__ */ new Set();
	const nowRows = [];
	for (const instruction of attempt.input.instructions) {
		const fields = [...fieldsReadBy(instruction.effects)].filter((fieldId) => !poolFieldIds.has(fieldId));
		if (fields.length === 0) continue;
		const parts = [];
		for (const fieldId of fields) {
			readThisIssue.add(fieldId);
			const value = record.shared[fieldId];
			if (!isMeaningfulValue(value)) continue;
			const said = words?.say({
				kind: "field",
				field: fieldId,
				value,
				nodeId: attempt.nodeId
			});
			if (said !== void 0) {
				if (said !== "") parts.push(said);
				continue;
			}
			const fieldWords = BRIEFING_FIELD_WORDS[fieldId];
			if (fieldWords) nowRows.push({
				key: `field:${instruction.instructionId}:${fieldId}`,
				status: "done",
				title: `${t(fieldWords.label)}: ${compactValueOf(value)}`,
				detail: t(fieldWords.detail)
			});
			else parts.push(`${fieldLabel(fieldId)}: ${compactValueOf(value)}`);
		}
		if (parts.length === 0) continue;
		nowRows.push({
			key: `field:${instruction.instructionId}`,
			status: "done",
			title: parts.join("; "),
			detail: instruction.text
		});
	}
	const currentIndex = nodeIds.indexOf(attempt.nodeId);
	const laterRows = [];
	if (currentIndex >= 0) for (const [fieldId, value] of Object.entries(record.shared)) {
		if (readThisIssue.has(fieldId) || !isMeaningfulValue(value) || poolFieldIds.has(fieldId)) continue;
		for (let index = currentIndex + 1; index < nodeIds.length; index++) {
			const node = definition.graph.nodes.find((candidate) => candidate.id === nodeIds[index]);
			if (!node) continue;
			const found = [
				...definition.everyNodeSetup ?? [],
				...node.composition ?? [],
				...node.setup
			].find((instruction) => instruction.step.kind === "inGame" && fieldsReadBy(instruction.step.effects).has(fieldId));
			if (!found) continue;
			laterRows.push({
				key: `field-later:${fieldId}`,
				status: "later",
				title: t("briefing.field.held", {
					label: fieldLabel(fieldId),
					value: compactValueOf(value),
					number: index + 1
				}),
				detail: found.text
			});
			break;
		}
	}
	return [...nowRows, ...laterRows];
}
/**
* A pooled card's own grant (Shawarma's `poolDeckGrant`, MC21 p. 17/21/25) is never named here: "From the pool"
* already shows it, correctly, as "shuffled into their deck" rather than the MC10-only "start in play" wording the
* first row prints — listing it here too would say the same card lands in two different places.
*/
/**
* The seats' campaign grants as up to two rows, each saying what really happens to its cards:
*  - the ones the campaign puts in play at setup (MC10 p. 3's TECH/Basic Condition upgrades): "start in play";
*  - rewards (`deckSize: "maximumOnly"`, MC45 p. 24's "They may include 1 copy of that card in their deck"): they are
*    in the shuffled deck, not in play, and one the player left out of the deck in Edit deck is not.
* Only a grant the campaign keeps counts: a "this game" grant is a card added to the deck for that game (MC32 p. 5's
* role-building) and its own per-seat row says so.
*/
function grantRowsOf(record, cardName, definition) {
	const poolNames = definition ? new Set(poolFieldsOf(definition).map((field) => field.name)) : /* @__PURE__ */ new Set();
	const linesOf = (pick) => record.seats.map((seat) => {
		const names = seat.grants.filter((grant) => grant.permanence !== "thisGame" && pick(grant)).map((grant) => cardName(grant.cardId)).filter((name) => !poolNames.has(name));
		return names.length > 0 ? `${cardName(seat.identityCardId)}: ${names.join(", ")}.` : null;
	}).filter((line) => line !== null);
	const isReward = (grant) => grant.deckSize === "maximumOnly";
	const rows = [];
	const inPlay = linesOf((grant) => !isReward(grant));
	if (inPlay.length > 0) rows.push({
		key: "grants",
		status: "done",
		title: t("briefing.handledRow.grants"),
		detail: inPlay.join(" ")
	});
	const inDeck = linesOf((grant) => isReward(grant) && grant.leftOut !== true);
	if (inDeck.length > 0) rows.push({
		key: "rewards",
		status: "done",
		title: t("briefing.handledRow.rewards"),
		detail: t("briefing.handledRow.rewardsDetail", { lines: inDeck.join(" ") })
	});
	const leftOut = linesOf((grant) => isReward(grant) && grant.leftOut === true);
	if (leftOut.length > 0) rows.push({
		key: "rewards-left-out",
		status: "done",
		title: t("briefing.handledRow.leftOut"),
		detail: leftOut.join(" ")
	});
	return rows;
}
function joinNames(names) {
	if (names.length <= 1) return names[0] ?? "";
	return t("briefing.handledRow.and", {
		head: names.slice(0, -1).join(", "),
		last: names.at(-1) ?? ""
	});
}
/**
* A step in which seats picked cards that were then granted "for this game" (Mutant Genesis's role-building, MC32
* p. 5) as one row per seat, in a sentence a player would write: "Colossus (Brawler) added Get Over Here! and Marked
* to the deck for this game." Null for any other step, which keeps the generic trace rows. The role is the one the
* seat took in this attempt's own steps, else its `role` log field.
*/
function grantedPickRowsOf(attempt, record, step, cardName, status) {
	if (step.skipped || step.choices.length === 0) return null;
	const grantedThisGame = new Set(step.grants.filter((grant) => grant.permanence === "thisGame").map((grant) => grant.cardId));
	const picksCard = step.choices.some((choice) => choice.picked.some((id) => grantedThisGame.has(id)));
	const allDeclined = step.choices.every((choice) => choice.picked.length === 0 && /^role/i.test(choice.slot));
	if (!picksCard && !allDeclined || step.choices.some((choice) => choice.seatNumber === null)) return null;
	return [...new Set(step.choices.map((choice) => choice.seatNumber))].map((seatNumber) => {
		const seat = record.seats.find((candidate) => candidate.seatNumber === seatNumber);
		const hero = seat ? cardName(seat.identityCardId) : t("briefing.seatFallback", { number: seatNumber });
		const roleChoice = attempt.steps.flatMap((other) => other.choices).reverse().find((choice) => choice.seatNumber === seatNumber && choice.slot === "role");
		const field = seat?.fields["role"];
		const roleId = roleChoice?.picked[0] ?? (field?.kind === "choice" ? field.option : void 0);
		const who = roleId ? `${hero} (${roleWords(roleId)})` : hero;
		const names = step.choices.filter((choice) => choice.seatNumber === seatNumber).flatMap((choice) => choice.picked).filter((id) => grantedThisGame.has(id)).map((id) => cardName(id));
		return {
			key: `${step.instructionId}:seat${seatNumber}`,
			status,
			title: names.length > 0 ? t("briefing.handledRow.added", {
				who,
				names: joinNames(names)
			}) : t("briefing.handledRow.addedNothing", { who }),
			detail: t("briefing.handledRow.addedDetail"),
			citation: step.citation
		};
	});
}
var roleWords = idWords;
/**
* A step in which seats chose a campaign role, or drew a random role upgrade, as one sentence per seat in the same
* voice as `grantedPickRowsOf`: "Colossus took the Brawler role." and "Colossus (Brawler) drew Brazen Defense as a
* role upgrade." (not "Seat 1 chose brawler for Role"). Null for any other step, which keeps the generic rows.
*/
function rolePickRowsOf(attempt, record, step, cardName, status) {
	if (step.skipped || step.choices.length === 0) return null;
	const roleSlots = /* @__PURE__ */ new Set(["role", "roleUpgrade"]);
	if (!step.choices.every((choice) => roleSlots.has(choice.slot) && choice.seatNumber !== null)) return null;
	const roleOf = (seatNumber) => {
		const taken = attempt.steps.flatMap((other) => other.choices).reverse().find((choice) => choice.seatNumber === seatNumber && choice.slot === "role");
		const field = record.seats.find((seat) => seat.seatNumber === seatNumber)?.fields["role"];
		const id = taken?.picked[0] ?? (field?.kind === "choice" ? field.option : void 0);
		return id ? roleWords(id) : null;
	};
	return step.choices.map((choice) => {
		const seatNumber = choice.seatNumber;
		const seat = record.seats.find((candidate) => candidate.seatNumber === seatNumber);
		const hero = seat ? cardName(seat.identityCardId) : t("briefing.seatFallback", { number: seatNumber });
		const picked = choice.picked[0];
		let title;
		if (choice.slot === "role") title = picked ? t("briefing.handledRow.tookRole", {
			hero,
			role: roleWords(picked)
		}) : t("briefing.handledRow.tookNoRole", { hero });
		else {
			const role = roleOf(seatNumber);
			const who = role ? `${hero} (${role})` : hero;
			title = picked ? t(choice.random ? "briefing.handledRow.drewUpgrade" : "briefing.handledRow.tookUpgrade", {
				who,
				card: cardName(picked)
			}) : t("briefing.handledRow.noUpgrade", { who });
		}
		return {
			key: `${step.instructionId}:seat${seatNumber}:${choice.slot}`,
			status,
			title,
			detail: "",
			citation: step.citation
		};
	});
}
function stepRowOf(row, statusById) {
	if (row.skipped || row.effects.length === 0) return null;
	return {
		key: row.instructionId,
		status: statusById.get(row.instructionId) ?? "done",
		title: row.text,
		detail: row.effects.join(" ")
	};
}
/**
* Every step of a composed attempt, rendered as the Briefing's "HANDLED FOR YOU" rows. Grants get one combined row
* up front; the attempt's own between-games steps follow; then the campaign-log-driven rows (`fieldLogRowsOf`) —
* what this issue's in-game instructions read off the log, and what a later issue is still waiting to read. Steps
* and fields with nothing to show (skipped, no writes/grants/choices/removals, or an empty/zero value) are dropped.
*
* `definition` and `nodeIds` (the graph's node ids, 1-based issue order) are only needed for the "held for issue
* #N" rows — a caller that doesn't have them handy can omit `nodeIds` and simply won't get those rows.
*/
/**
* `handledRowsOf`'s own generic assembly, always available as the fallback a box with no `briefingNotes` gets.
* Split out so `handledRowsOf` can choose it over a box's authored notes without duplicating the wiring.
*/
function genericHandledRowsOf(attempt, record, cardName, definition, nodeIds = []) {
	const grants = grantRowsOf(record, cardName, definition);
	const statusById = new Map(attempt.steps.map((step) => [step.instructionId, statusOf(step)]));
	const stepRows = campaignStepRows(attempt.steps, cardName, stepWordsOf(definition), {
		nodeId: attempt.nodeId,
		workingFields: workingFieldsOf(definition)
	}).filter((row) => {
		const step = attempt.steps.find((candidate) => candidate.instructionId === row.instructionId);
		if (step && step.grants.length > 0 && step.writes.length === 0 && step.choices.length === 0) return false;
		return !isPoolDestinationText(row.text) && !row.text?.trimStart().startsWith("(Not printed");
	}).flatMap((row) => {
		const step = attempt.steps.find((candidate) => candidate.instructionId === row.instructionId);
		const rowStatus = statusById.get(row.instructionId) ?? "done";
		const sentences = step ? grantedPickRowsOf(attempt, record, step, cardName, rowStatus) ?? rolePickRowsOf(attempt, record, step, cardName, rowStatus) : null;
		if (sentences) return sentences;
		const plain = stepRowOf(row, statusById);
		return plain ? [plain] : [];
	});
	const fieldRows = definition ? fieldLogRowsOf(attempt, record, definition, nodeIds) : [];
	return [
		...grants,
		...stepRows,
		...fieldRows
	];
}
/**
* `briefingNotes`: a box's own authored replacement for this issue's whole "Handled for you" list (design tiles
* 24/26's "Pool resolved in printed order" / "Infinity Gauntlet attached to Thanos" / "Pool keeps growing") — a
* pool box's own automated setup is specific enough (which environments, which order) that the generic per-step/
* per-field rows above read as a spreadsheet instead of a briefing. Present and non-empty, it *replaces* the
* generic assembly rather than appending to it, so the box's author owns the whole list once they write it rather
* than fighting duplicate rows the generic assembly still produces. Absent (every non-pool box, and a pool box
* before its story is written), the generic assembly is exactly what rendered before this option existed.
*/
function handledRowsOf(attempt, record, cardName, definition, nodeIds = [], briefingNotes) {
	if (briefingNotes && briefingNotes.length > 0) {
		const repeated = attempt.steps.some((step) => step.choices.some((choice) => choice.repeated === true));
		return briefingNotes.map(({ repeatDetail, ...note }, index) => ({
			key: `note:${index}`,
			...note,
			detail: repeated && repeatDetail ? repeatDetail : note.detail
		}));
	}
	return genericHandledRowsOf(attempt, record, cardName, definition, nodeIds);
}
/** One short, true label per `validateDeck` problem code; a code not listed reads as the generic "Deck not legal". */
/** `validateDeck`'s own size sentence, "The deck has 39 cards; a deck must have between 40 and 50 ...". */
var SIZE_SENTENCE = /has (\d+) cards?; a deck must have between (\d+) and (\d+)/;
function problemWords(problem) {
	if (problem.code === "deck_size") {
		const size = SIZE_SENTENCE.exec(problem.message);
		if (size) return t("briefing.problem.size", {
			have: size[1],
			min: size[2],
			max: size[3]
		});
	}
	const key = `briefing.problem.${problem.code}`;
	return key in en ? t(key) : t("briefing.problem.generic");
}
/** A few words for a deck's refusals, from the engine's own problem codes; "+N" when more than one kind fails. */
function deckProblemLabel(problems) {
	const first = problems[0];
	if (!first) return "";
	const kinds = new Set(problems.map((problem) => problem.code));
	const words = problemWords(first);
	return kinds.size > 1 ? `${words} +${kinds.size - 1}` : words;
}
/**
* The seats whose deck the engine would refuse when this composed issue opens, by `seatNumber` (`illegalDecksOf` is
* `createGame`'s own check, so the Briefing says before the press what the press would say). Empty when every deck is
* legal. `config` is the composed `SessionConfig`'s players and campaign input, plus the card pool.
*/
function deckProblemsOf(record, config) {
	const out = /* @__PURE__ */ new Map();
	for (const illegal of illegalDecksOf(config)) {
		const seat = record.seats[illegal.seatIndex];
		if (seat) out.set(seat.seatNumber, deckProblemLabel(illegal.problems));
	}
	return out;
}
/**
* The calls a composed attempt already answered, as answers a re-compose replays — so a deck edit (which throws the
* attempt away, `discardAttempt`) re-asks nothing the player already decided. A drawn `random` op comes back as its
* accept token; the draw itself is the log's own RNG, restored with the attempt, so it reproduces and cannot be
* rerolled by editing a deck and returning. An answer the recompose no longer asks is ignored by the engine.
*
* A `choice` graph's scenario pick (Fear No Evil, MC60 p. 9 step 4) is not one of the attempt's steps, so it rides
* along as the attempt's own node: without it a deck edit asked for the scenario again and replayed its opening
* comic (#451). A linear graph never asks for its node, so there the answer is simply unused.
*/
function answersOfAttempt(attempt) {
	return [...attempt.steps.flatMap((step) => step.choices.map((choice) => ({
		instructionId: step.instructionId,
		slot: choice.slot,
		seatNumber: choice.seatNumber,
		picked: choice.random ? [CAMPAIGN_ACCEPT] : choice.picked
	}))), {
		instructionId: CAMPAIGN_NEXT_NODE_INSTRUCTION,
		slot: "node",
		seatNumber: null,
		picked: [attempt.nodeId]
	}];
}
function deckRowsOf(record, cardName, problems = /* @__PURE__ */ new Map()) {
	return record.seats.map((seat) => {
		const { counted: deckSize, pinned: pinnedCount } = seatDeckSizeSplit(seat);
		return {
			seatNumber: seat.seatNumber,
			heroName: cardName(seat.identityCardId),
			aspectLabel: aspectLabelOf(seat.deck.aspects),
			deckSize,
			pinnedCount,
			...problems.has(seat.seatNumber) ? { problem: problems.get(seat.seatNumber) } : {}
		};
	});
}
/**
* Both halves of the Briefing's real data, from a record whose issue is already composed (`record.attempt` set).
* `cardTypeOf` feeds the pool panel's helps/hurts classification (`campaign-pool-model.ts`); omit it on a box with
* no pool, or where a card lookup isn't handy yet — a pool card just reads "helps" by default (its own doc comment).
*/
function briefingViewOf(record, cardName, issueNumber, definition, nodeIds = [], cardTypeOf, poolCopy, firstPlayerName, briefingNotes, deckProblems) {
	if (!record.attempt) return null;
	const node = definition?.graph.nodes.find((candidate) => candidate.id === record.attempt.nodeId);
	const isFinale = definition ? nodeIds[nodeIds.length - 1] === record.attempt.nodeId : false;
	return {
		issueNumber,
		deckNote: grantsCountTowardDeckSize(definition) ? DECK_NOTE_REWARD : DECK_NOTE_EXEMPT,
		handled: handledRowsOf(record.attempt, record, cardName, definition, nodeIds, briefingNotes),
		pool: definition && node ? campaignBriefingPool(record, definition, node, cardTypeOf, isFinale, poolCopy, firstPlayerName) : null,
		decks: deckRowsOf(record, cardName, deckProblems),
		hiddenEvidence: definition ? hiddenEvidenceEnvelope(record, definition, cardName) : null,
		sideScheme: definition ? sideSchemeBriefingOf({
			definition,
			record,
			cardName
		}) : null,
		missions: definition ? missionBriefingOf(record, definition) : null,
		shield: definition ? shieldBriefingOf(record, definition, cardName, issueNumber) : null
	};
}
var pickCardShapeOf = (type) => type !== void 0 && type.endsWith("scheme") ? "landscape" : "portrait";
/**
* The cards a side-scheme row shows, in reading order: the scheme, the environment on its back (earned by defeating
* it), and the encounter card the pick brings into the deck. A card the definition does not name is left out.
*/
function sideSchemePickCards(row, typeOf) {
	const cards = [];
	const add = (key, caption, ref) => {
		if (!ref || ref.cardId === "") return;
		cards.push({
			key,
			caption,
			cardId: ref.cardId,
			name: ref.name,
			shape: pickCardShapeOf(typeOf(ref.cardId))
		});
	};
	add("scheme", "Scheme", row.scheme);
	add("environment", "Earns", row.environment);
	add("encounter", "Brings", row.encounterCard);
	return cards;
}
/**
* The card each option of a plain "Your call" pick is, when every option is a card (a box's "you may shuffle in X",
* a pick from a deck): the option buttons then carry the card's picture, which opens Inspect. Null when any option
* is not a card (a set, a yes/no, a role), so a mixed list stays plain buttons.
*/
function cardPickOptionsOf(options, cardOf) {
	if (options.length === 0) return null;
	const cards = /* @__PURE__ */ new Map();
	for (const id of options) {
		const card = cardOf(id);
		if (!card) return null;
		cards.set(id, {
			key: "card",
			caption: "",
			cardId: id,
			name: card.name,
			shape: pickCardShapeOf(card.type)
		});
	}
	return cards;
}
// src/view/campaign-modes-model.ts
/**
* The Briefing's mode choice for one campaign issue: "players can choose which other mode(s) they wish to play for each
* individual scenario" (RRG 1.8 "Campaign Mode", p. 29; FAQ p. 61), Expert, Heroic and Skirmish in any combination.
*
* **Where the choice lives.** On the stored record as `CampaignRecord.issueModes`: `CampaignService.compose` joins it to
* the campaign's own modes, so the attempt carries them and the issue's `whenModes` gates and its villain stages read
* them like any other mode. Changing it composes the issue again. It is dropped when the game is folded, so every issue,
* and a retry after a loss (issue #611 question 4), starts from standard and may be chosen anew.
*/
function skirmishOfferFor(scenarioId, modes, villainSetId) {
	try {
		return playableScenarioOffer(scenarioId, {
			modes,
			...villainSetId ? { villainSetId } : {}
		}).skirmish;
	} catch {
		return null;
	}
}
var chipsOf = (row) => {
	const { control } = row;
	if (control.kind === "groups") return control.groups.flatMap((group) => group.chips.map((chip) => chip.action === "skirmish:off" ? {
		...chip,
		word: "off"
	} : chip));
	if (control.kind === "stepper") return [
		control.down,
		{
			action: "",
			label: control.valueLabel,
			selected: false,
			enabled: false
		},
		control.up
	];
	const on = row.active;
	return [{
		action: on ? control.action : "",
		label: "Off",
		word: "off",
		selected: !on,
		enabled: on
	}, {
		action: on ? "" : control.action,
		label: "On",
		word: "on",
		selected: on,
		enabled: !on
	}];
};
var stateOf = (id, modes) => id === "heroic" ? { level: modes.heroic ?? 0 } : id === "skirmish" ? {
	on: Boolean(modes.skirmish),
	stage: modes.skirmish?.villainVersion ?? null
} : {};
/** The Standard/Expert chips, then Heroic, then Skirmish where the scenario offers it. */
function issueModeRowsOf(scenarioId, modes, villainSetId) {
	const expert = modes.expert === true;
	const rows = playModeRows({
		heroicLevel: modes.heroic ?? 0,
		skirmish: modes.skirmish ?? null
	}, skirmishOfferFor(scenarioId, modes, villainSetId));
	return [{
		id: "expert",
		name: "Difficulty",
		meta: expert ? "Expert set added" : "Standard set only",
		state: { expert },
		chips: [{
			action: "expert:off",
			label: "Standard",
			word: "standard",
			selected: !expert,
			enabled: true
		}, {
			action: "expert:on",
			label: "Expert",
			word: "expert",
			selected: expert,
			enabled: true
		}]
	}, ...rows.map((row) => ({
		id: row.id,
		name: row.name,
		meta: row.meta,
		state: stateOf(row.id, modes),
		chips: chipsOf(row)
	}))];
}
/** Applies one chip's action; a skirmish version the new difficulty does not use moves to the first one it does. */
function applyIssueMode(scenarioId, modes, action, villainSetId) {
	const offer = skirmishOfferFor(scenarioId, modes, villainSetId);
	if (action === "expert:on" || action === "expert:off") {
		const next = {
			...withoutExpert(modes),
			...action === "expert:on" ? { expert: true } : {}
		};
		const skirmish = reconcileSkirmish(next.skirmish, skirmishOfferFor(scenarioId, next, villainSetId));
		const { skirmish: _old, ...rest } = next;
		return {
			...rest,
			...skirmish ? { skirmish } : {}
		};
	}
	const choice = applyPlayModeOption({
		heroicLevel: modes.heroic ?? 0,
		skirmish: modes.skirmish ?? null
	}, action, offer);
	return {
		...modes.expert ? { expert: true } : {},
		...modesOfChoice(choice)
	};
}
function withoutExpert(modes) {
	const { expert: _expert, ...rest } = modes;
	return rest;
}
// src/scenes/campaign/briefing/flow.ts
var BriefingFlow = class {
	#scene;
	#state;
	#host;
	/** What a rejected compose puts back: the offer the answer cleared, and the answers before it. */
	#undo = null;
	constructor(scene, state, host) {
		this.#scene = scene;
		this.#state = state;
		this.#host = host;
	}
	#redraw() {
		this.#host.draw();
	}
	get #alive() {
		return !this.#host.signal.aborted && this.#scene.sys.isActive();
	}
	/** A hand-over to another screen: the host blocks the screen while it runs and gives it back when it is not accepted. */
	#go(key, data) {
		return this.#host.navigate(() => requestScreenAsync(this.#scene, key, data));
	}
	/**
	* A redirect away from a run that is gone or finished. A hand-over that is not accepted (the next screen's chunk would not load)
	* leaves a recoverable error on the page, with Back and Try again, never a screen that loads forever.
	*/
	async #redirect(key, data) {
		if (await this.#go(key, data) || !this.#alive) return;
		this.#state.loadError = t("briefing.error.route");
		this.#redraw();
	}
	/** Loads the run; a failure is shown (with Try again and Back) instead of leaving a blank page. */
	async load() {
		const state = this.#state;
		state.loadError = null;
		try {
			await this.#load();
		} catch (error) {
			if (!this.#alive) return;
			state.loadError = t("briefing.error.load", { reason: error instanceof Error ? error.message : String(error) });
			this.#redraw();
		}
	}
	async #load() {
		const state = this.#state;
		const service = campaignService();
		const outcome = await this.#host.load("run", () => service.load(state.data.runId));
		if (outcome.status === "stale" || !this.#alive) return;
		if (outcome.status === "error") throw outcome.error;
		const loaded = outcome.value;
		const guard = {
			alive: () => this.#alive,
			signal: this.#host.signal,
			navigate: (go) => this.#host.navigate(go)
		};
		const route = loaded ? await routeUnfoldedGame(this.#scene, loaded, guard) : { kind: "none" };
		if (route.kind === "routed") return;
		if (!this.#alive) return;
		if (route.kind === "refused") {
			state.loadError = t("briefing.error.finishedGame");
			this.#redraw();
			return;
		}
		const record = loaded ? await service.discardStaleAttempt(loaded) : null;
		if (!this.#alive) return;
		if (!record) {
			await this.#redirect(SCENES.campaignSaga);
			return;
		}
		const definition = service.definitionFor(record);
		if (!currentNodeIdOf(record) && !awaitsIssuePick(definition, record)) {
			await this.#redirect(SCENES.campaignDossier, { runId: record.id });
			return;
		}
		appSession().music?.playInterlude(record.campaignId);
		state.inProgress = state.data.replaySeed === void 0 && gameInProgressOf(record, await appSession().store.listSaves()) !== null;
		if (!this.#alive) return;
		state.record = record;
		state.definition = definition;
		state.nodeAtLoad = currentNodeIdOf(record);
		state.nodeIds = definition.graph.nodes.map((node) => node.id);
		this.#syncIssue(record);
		this.#redraw();
		this.compose();
	}
	/** The issue being briefed: its story and number, from the node the record has settled on (none yet, in a choice). */
	#syncIssue(record) {
		const state = this.#state;
		const nodeId = currentNodeIdOf(record);
		state.story = nodeId ? issueStoryFor(record.campaignId, nodeId) : null;
		if (state.definition) state.issueNumber = issueNumberOfRecord(state.definition, record);
	}
	async compose() {
		const state = this.#state;
		const record = state.record;
		if (!record || record.attempt || state.composing) {
			this.#redraw();
			return;
		}
		state.composing = true;
		state.composeFailed = false;
		this.#redraw();
		const outcome = await this.#host.load("compose", () => campaignService().compose(record, state.answers));
		if (outcome.status === "stale" || !this.#alive) return;
		if (outcome.status === "error") {
			const error = outcome.error;
			state.composing = false;
			if (this.#undo) {
				state.pending = this.#undo.pending;
				state.answers = this.#undo.answers;
				this.#undo = null;
			}
			state.composeFailed = state.pending === null;
			state.startError = t("briefing.error.compose", { reason: error instanceof Error ? error.message : String(error) });
			this.#redraw();
			return;
		}
		const result = outcome.value;
		this.#undo = null;
		state.composing = false;
		if (result.kind === "pending") {
			if (isMarketPendingChoice(result.choice, (id) => campaignCardsById().get(id))) {
				if (!await this.#go(SCENES.campaignMarket, {
					runId: record.id,
					answers: state.answers,
					...state.data.replaySeed === void 0 ? {} : { replaySeed: state.data.replaySeed }
				}) && this.#alive) {
					state.pending = result.choice;
					this.#redraw();
				}
				return;
			}
			state.pending = result.choice;
		} else {
			state.record = result.record;
			this.#syncIssue(result.record);
			state.pending = null;
			state.answers = [];
			const picked = currentNodeIdOf(result.record);
			if (state.nodeAtLoad === null && picked !== state.data.openerReadNodeId && picked !== null && (state.story?.comicBeats?.length ?? 0) > 0) {
				if (await this.#go(SCENES.campaignOpener, {
					runId: result.record.id,
					nodeId: picked,
					returnTo: {
						key: SCENES.campaignBriefing,
						data: {
							runId: result.record.id,
							...state.data.replaySeed === void 0 ? {} : { replaySeed: state.data.replaySeed }
						}
					}
				}) || !this.#alive) return;
			}
		}
		this.#redraw();
	}
	/** Try again after a failed load, or a rejected compose with no offer to answer again. */
	retry() {
		const state = this.#state;
		state.startError = null;
		if (state.record === null) {
			this.load();
			return;
		}
		state.composeFailed = false;
		this.compose();
	}
	/** Submits one answer for the current pending choice and composes again. */
	answer(picked) {
		const state = this.#state;
		const pending = state.pending;
		if (!pending) return;
		this.#undo = {
			pending,
			answers: state.answers
		};
		state.startError = null;
		state.answers = [...state.answers, {
			instructionId: pending.instructionId,
			slot: pending.slot,
			seatNumber: pending.seatNumber,
			picked
		}];
		state.pending = null;
		this.compose();
	}
	/**
	* The seats whose deck `createGame` would refuse for the composed issue, by the engine's own check
	* (`illegalDecksOf`), so the Briefing shows before the press what pressing Open issue would say. Empty before an
	* issue is composed. Memoized on the attempt: it validates every seat against the whole pool.
	*/
	deckProblems(record) {
		const state = this.#state;
		const attempt = record.attempt;
		if (!attempt) return /* @__PURE__ */ new Map();
		if (state.deckProblemsFor?.key === attempt) return state.deckProblemsFor.problems;
		let problems = /* @__PURE__ */ new Map();
		try {
			const { players, campaign } = campaignService().launchConfig(record);
			problems = deckProblemsOf(record, {
				players: players.filter((player) => "deck" in player),
				...campaign ? { campaign } : {},
				cards: campaignPool()
			});
		} catch {}
		state.deckProblemsFor = {
			key: attempt,
			problems
		};
		return problems;
	}
	/**
	* Opens one seat's deck. The composed attempt is thrown away on the way (a deck edit makes it stale), but the calls
	* it already answered, and any answered so far, ride back with the Briefing so the issue composes again without
	* re-asking them (a role, a role-building pick), and its random draws replay from the restored RNG.
	*/
	async editDecks(seatNumber) {
		const state = this.#state;
		const record = state.record;
		if (!record || state.editing || state.starting || state.toggling || state.composing) return;
		const seats = record.seats.map((seat) => seat.seatNumber);
		const problemSeat = [...this.deckProblems(record).keys()][0];
		const target = seatNumber ?? problemSeat ?? (seats.length > 1 ? null : seats[0] ?? 1);
		if (target === null) {
			state.seatPicker = true;
			this.#redraw();
			return;
		}
		const kept = [...state.answers, ...record.attempt ? answersOfAttempt(record.attempt) : []];
		state.editing = true;
		state.startError = null;
		this.#redraw();
		if (!await this.#go(SCENES.campaignDeckEdit, {
			runId: state.data.runId,
			seatNumber: target,
			returnTo: {
				key: SCENES.campaignBriefing,
				data: {
					runId: state.data.runId,
					...kept.length > 0 ? { answers: kept } : {},
					...record.attempt ? { openerReadNodeId: record.attempt.nodeId } : {}
				}
			}
		}) && this.#alive) {
			state.editing = false;
			this.#redraw();
		}
	}
	/**
	* Opens the issue, or picks up the game already on the table. Guarded: a rejection anywhere (the saves, the resume, the
	* launch config, the start) shows its message, gives the screen back (Open works again, which is the retry), and never leaves
	* `starting` set; the visit is checked after every await, before the next side effect on the shared store.
	*/
	async openIssue() {
		const state = this.#state;
		const record = state.record;
		if (!record?.attempt || state.starting || state.toggling || state.editing) return;
		state.starting = true;
		state.startError = null;
		this.#redraw();
		const fail = (message) => {
			state.starting = false;
			state.startError = message;
			this.#redraw();
		};
		try {
			const { store } = appSession();
			const saves = state.data.replaySeed === void 0 ? await store.listSaves() : [];
			if (!this.#alive) return;
			const playing = state.data.replaySeed === void 0 ? gameInProgressOf(record, saves) : null;
			if (playing) {
				await store.resume(playing.id, { signal: this.#host.signal });
				if (!this.#alive) return;
				if (store.state.status !== "failed") {
					const board = store.state.game?.step.phase === "setup" ? SCENES.setupDeal : SCENES.board;
					if (!await this.#go(board) && this.#alive) fail(t("briefing.error.setup"));
					return;
				}
			}
			const composed = campaignService().launchConfig(record);
			const replaySeed = state.data.replaySeed;
			const config = replaySeed === void 0 ? composed : {
				...composed,
				seed: replaySeed
			};
			await store.start(state.watchable ? {
				...config,
				watchable: true
			} : config, { signal: this.#host.signal });
			if (!this.#alive) return;
			if (store.state.status === "failed") {
				fail(store.state.setupError?.illegalDecks[0] ? t("briefing.error.illegalDeck") : store.state.error ?? t("briefing.error.setup"));
				return;
			}
			if (!await this.#go(SCENES.setupDeal) && this.#alive) fail(t("briefing.error.setup"));
		} catch (error) {
			if (!this.#alive) return;
			fail(error instanceof Error ? error.message : t("briefing.error.setup"));
		}
	}
	/**
	* One mode chip: stores the modes and composes the issue again under them. Transactional: the answers the attempt already
	* holds, and the opener's node, are committed only once the new modes are stored, so a rejection leaves the state as it was
	* and a retry never adds the same answers twice.
	*/
	async setIssueMode(action) {
		const state = this.#state;
		const record = state.record;
		if (!record?.attempt || state.starting || state.toggling || state.editing) return;
		const { scenarioId, villainSetId } = campaignService().launchConfig(record);
		const attempt = record.attempt;
		state.toggling = true;
		state.startError = null;
		this.#redraw();
		const outcome = await this.#host.load("mode", () => campaignService().setIssueModes(record, applyIssueMode(scenarioId, record.issueModes ?? {}, action, villainSetId)));
		if (outcome.status === "stale" || !this.#alive) return;
		if (outcome.status === "error") {
			state.toggling = false;
			state.startError = outcome.error instanceof Error ? outcome.error.message : t("briefing.error.mode");
			this.#redraw();
			return;
		}
		const saved = outcome.value;
		state.answers = [...state.answers, ...answersOfAttempt(attempt)];
		state.data = {
			...state.data,
			openerReadNodeId: attempt.nodeId
		};
		state.record = saved;
		state.toggling = false;
		this.compose();
	}
	/** Flips the toggle (stored on the run, off by default) and redraws; nothing is composed again. */
	async toggleEasierStart() {
		const state = this.#state;
		const record = state.record;
		if (!record?.attempt || state.starting || state.toggling || state.editing) return;
		state.toggling = true;
		state.startError = null;
		this.#redraw();
		const outcome = await this.#host.load("easier", () => campaignService().setEasierStart(record, !easierStartIsOn(record)));
		if (outcome.status === "stale" || !this.#alive) return;
		state.toggling = false;
		if (outcome.status === "ok") state.record = outcome.value;
		else state.startError = outcome.error instanceof Error ? outcome.error.message : t("briefing.error.easier");
		if (this.#alive) this.#redraw();
	}
};
// src/view/campaign-role-call-model.ts
/** The seat a per-seat choice belongs to, with its hero. Null for a team-wide choice or a seat the log doesn't have. */
function seatHeaderOf(pending, seats, heroNameOf) {
	if (pending.seatNumber === null) return null;
	const seat = seats.find((candidate) => candidate.seatNumber === pending.seatNumber);
	if (!seat) return null;
	const heroName = heroNameOf(seat.identityCardId);
	return {
		seatNumber: seat.seatNumber,
		identityCardId: seat.identityCardId,
		heroName,
		title: `Seat ${seat.seatNumber} · ${heroName}`.toUpperCase(),
		deckAspects: (seat.deck?.aspects ?? []).map((aspect) => aspectStampOf(aspect))
	};
}
/** One line each, in plain words, grounded in what the role's two aspects do (MC32 p. 5). */
var ROLE_SUMMARIES = {
	brawler: "The front-line fighter: hits hard and shrugs off damage.",
	commander: "The team leader: hits hard and calls in allies.",
	defender: "The guardian: stops schemes and keeps everyone safe.",
	peacekeeper: "The organizer: stops schemes and builds the team."
};
var ROLE_EXPLAINER = {
	heading: "What roles do",
	upgrades: "Role upgrades: win the campaign side scheme to earn them. Once earned, one random upgrade from your role's set of 5 starts each game in play, and it is lost after that game.",
	building: "Role-building: each game you may add up to 1 event and 1 upgrade from your role's two aspects to your deck. They don't count toward deck size.",
	rule: "Each player needs a different role, and a role doesn't have to match your aspect."
};
var capitalize = (word) => word.charAt(0).toUpperCase() + word.slice(1);
var listOf = (aspects) => aspects.map(capitalize).join(" and ");
/**
* How a role's two aspects sit against the seat's deck aspects (wording matches role-building's reasons):
* neither in the deck "Adds A and B"; one in it "Builds on your A deck and adds B"; both "Builds on your A + B deck".
*/
function roleRelationOf(roleAspects, deckAspects) {
	const have = roleAspects.filter((aspect) => deckAspects.includes(aspect));
	const added = roleAspects.filter((aspect) => !deckAspects.includes(aspect));
	if (have.length === 0) return `Adds ${listOf(added)}`;
	const deck = have.map(capitalize).join(" + ");
	return added.length === 0 ? `Builds on your ${deck} deck` : `Builds on your ${deck} deck and adds ${listOf(added)}`;
}
/** True when `pending` is a pick of exactly one of the campaign's roles (every option is a role id). */
function isRoleChoice(pending, roles) {
	if (!roles || roles.length === 0 || pending.random || pending.count !== 1 || pending.options.length === 0) return false;
	const ids = new Set(roles.map((role) => role.id));
	return pending.options.every((option) => ids.has(option));
}
/**
* The role tiles for a role choice: every role of the box in its printed order, the ones an earlier seat took marked
* with who took them. An earlier seat's pick is read from the answers already given to this same question.
*/
function roleCallOf(pending, roles, answers, seats, heroNameOf) {
	const deckAspects = seats.find((candidate) => candidate.seatNumber === pending.seatNumber)?.deck?.aspects ?? [];
	const takenBy = /* @__PURE__ */ new Map();
	for (const answer of answers) {
		if (answer.instructionId !== pending.instructionId || answer.slot !== pending.slot) continue;
		const picked = answer.picked[0];
		if (picked !== void 0 && answer.seatNumber !== null) takenBy.set(picked, answer.seatNumber);
	}
	const offered = new Set(pending.options);
	return { tiles: roles.map((role) => {
		const seatNumber = takenBy.get(role.id) ?? null;
		const seat = seats.find((candidate) => candidate.seatNumber === seatNumber);
		const aspects = role.aspects;
		return {
			id: role.id,
			name: role.name,
			aspects: aspects.map((aspect) => aspectStampOf(aspect)),
			aspectsLabel: aspects.map(capitalize).join(" + "),
			summary: ROLE_SUMMARIES[role.id] ?? `Draws on ${aspects.map(capitalize).join(" and ")}.`,
			relation: roleRelationOf(aspects, deckAspects),
			takenBySeat: seatNumber,
			takenByName: seat ? heroNameOf(seat.identityCardId) : null,
			available: offered.has(role.id) && seatNumber === null
		};
	}) };
}
// src/scenes/campaign/briefing/copy.ts
/**
* The Briefing's words. Two kinds, kept apart:
*
* - **Chrome** (`t` in en.ts / es.ts): the headings, buttons, hints, waiting notes and errors, translated here.
* - **Story text** (the speaker's line, the handled rows, the deck note, a deck's problem, the hidden-evidence field's
*   label): authored per box in English, and still English. They all go through `briefingTextIn`, so the campaign
*   copy translation (`campaign/campaign-copy-es.ts`) fills them from this one place without the layout changing.
*/
function briefingTextIn(_lang = artLanguageNow()) {
	return {
		bubble: (text) => text,
		handledRow: (row) => row,
		deckNote: (text) => text === "Tap a deck to edit it. Decks can change now; hero can't. Pinned campaign cards don't count toward deck size." ? t("briefing.deckNote.exempt") : text === "Tap a deck to edit it. Decks can change now; hero can't. A reward isn't one of your 40 cards, but it is one of your 50." ? t("briefing.deckNote.reward") : text,
		deckProblem: (text) => text,
		hiddenLabel: (text) => text
	};
}
/** What an unfilled panel says while the issue waits on a call, or is still composing. */
function waitingNoteIn(panel, state, genreSetPick) {
	if (state === "composing") return t("briefing.waiting.composing");
	const what = t(genreSetPick ? "briefing.waiting.what.genre" : "briefing.waiting.what.call");
	return t(panel === "handled" ? "briefing.waiting.handled" : "briefing.waiting.decks", { what });
}
/**
* Why the red Open issue button is greyed while a call is pending or the issue is composing (`view/campaign-open-hint.ts`
* decides when; these are its words). `call` is the line under the "Your call" heading.
*/
function openHintIn(input) {
	if (input.deckBlocked || input.starting) return null;
	const number = input.issueNumber;
	if (input.pending) return {
		bar: t("briefing.hint.answer", { number }),
		call: t("briefing.hint.answerCall", { number })
	};
	if (input.composing) return {
		bar: t("briefing.hint.composing", { number }),
		call: null
	};
	return null;
}
/** The hidden-evidence marker on the bar's right: its label, then what is known of the envelope. */
function hiddenMarkerIn(hidden, text) {
	const label = text.hiddenLabel(hidden.label);
	return hidden.revealedCards ? `${label} · ${hidden.revealedCards.join(", ")}` : tPlural("briefing.hidden.sealed", hidden.cardCount, { label });
}
// src/scenes/campaign/briefing/names.ts
/** A card's name in the player's language (its Spanish name when it has one), else the printed English one. */
var cardNameOf = (id) => {
	const english = campaignCardsById().get(id)?.name ?? id;
	const lang = artLanguageNow();
	return lang === "en" ? english : localizedNameOf(id, lang) ?? english;
};
/** A seat's hero as the table names it ("Colossus"; "Spider-Man (Peter Parker)" where a name is shared), in the player's language. */
var heroNameOf = (id) => {
	const card = campaignCardsById().get(id);
	if (card?.type !== "hero_identity") return cardNameOf(id);
	const lang = artLanguageNow();
	if (lang === "en") return heroFaceDisplayName(card);
	return qualifiedHeroName(card, localizedNameOf(id, lang) ?? card.hero.faceName);
};
/** A pool field names a card by name, never an id (see `scenes/campaign/dossier.ts`'s own copy of this). */
var CARD_BY_NAME = new Map([...CARDS_BY_ID.values()].map((card) => [card.name, card]));
var cardOfName = (name) => CARD_BY_NAME.get(name);
var cardTypeOf = (name) => {
	const card = cardOfName(name);
	return card ? { type: card.type } : void 0;
};
var ENCOUNTER_SET_NAMES = new Map(POOL_ENCOUNTER_SETS.map((set) => [set.id, set.name]));
var KNOWN_ENCOUNTER_SET_IDS = new Set(ENCOUNTER_SET_NAMES.keys());
// src/scenes/campaign/briefing/sections/sections-model.ts
/**
* The pool and the issue sections, as the models their elements take: what each reads comes from the engine and the view models
* (`BriefingView`'s pool, side scheme, mission and case file; the easier start and the modes from the game the composed issue would
* launch), the client decides none of it. A record that cannot be launched shows neither the easier start nor the modes. Pictures are
* leased here and handed in.
*/
/** What a pick card is to its option, in the player language ("Scheme", "Earns", "Brings"); any other caption as given. */
function pickCaptionIn(card) {
	if (card.key === "scheme") return t("briefing.call.scheme.scheme");
	if (card.key === "environment") return t("briefing.call.scheme.earns");
	if (card.key === "encounter") return t("briefing.call.scheme.brings");
	return card.caption;
}
/** A side-scheme row cards as the pick cards the elements take. */
function schemeCardsOf(row, leases) {
	return sideSchemePickCards(row, (id) => campaignCardsById().get(id)?.type).map((card) => ({
		key: card.key,
		caption: pickCaptionIn(card),
		earned: card.key === "environment",
		cardId: card.cardId,
		name: card.name,
		shape: card.shape,
		picture: cardPicture(leases, card.cardId, card.name)
	}));
}
/** The settled section shows when a scheme is chosen or the node fixes sets. */
var hasSideScheme = (scheme) => scheme.chosen !== null || scheme.requiredSetIds.length > 0;
function schemeModelOf(scheme, leases, phone) {
	const row = scheme.chosen;
	return {
		chosen: row ? {
			heading: (row.environment ? `${row.name} → ${row.environment.name}` : row.name).toLocaleUpperCase(),
			repeated: scheme.repeated,
			cards: schemeCardsOf(row, leases)
		} : null,
		carryIns: scheme.carryIns,
		fixedSets: scheme.requiredSetIds.length > 0 ? scheme.requiredSetIds.map((id) => ENCOUNTER_SET_NAMES.get(id) ?? id).join(", ") : null,
		phone
	};
}
function shieldModelOf(shield, leases, phone) {
	const picture = (cardId, name) => cardPicture(leases, cardId, name);
	return {
		shield,
		evidence: shield.evidence.map((card) => ({
			...card,
			caption: evidenceKindIn(card.kind),
			picture: picture(card.cardId, card.name)
		})),
		board: shield.board.map((member) => ({
			cardId: member.cardId,
			name: member.name,
			caption: boardCaptionIn(member),
			picture: picture(member.cardId, member.name)
		})),
		phone
	};
}
/** "From the pool": each row with the card it names (by its printed name) and its scan. */
function poolModelOf(pool, leases) {
	const rowOf = (row) => {
		const card = cardOfName(row.name);
		return {
			fieldId: row.fieldId,
			name: row.name,
			destination: row.destination,
			destinationKind: row.destinationKind,
			helps: row.helps,
			card: card ? {
				cardId: card.id,
				name: row.name
			} : null,
			picture: card ? cardPicture(leases, card.id, t("briefing.pool.noScan")) : { src: null }
		};
	};
	return {
		rows: pool.rows.map(rowOf),
		groups: pool.groups ? pool.groups.map((group) => ({
			kind: group.kind,
			rows: group.rows.map(rowOf)
		})) : null
	};
}
function launchedOf(record) {
	try {
		const config = campaignService().launchConfig(record);
		const easier = easierStartBriefingOf(record, config);
		return {
			easier: easier ? { on: easier.on } : null,
			modes: issueModeRowsOf(config.scenarioId, record.issueModes ?? {}, config.villainSetId)
		};
	} catch {
		return {
			easier: null,
			modes: []
		};
	}
}
var NO_SECTIONS = {
	scheme: null,
	mission: null,
	shield: null,
	easier: null,
	modes: []
};
/** The sections of the composed issue; every one null or empty before an issue is composed. */
function sectionsModelOf(state, view, leases, phone) {
	const record = state.record;
	if (!record || !view) return NO_SECTIONS;
	const launched = record.attempt ? launchedOf(record) : {
		easier: null,
		modes: []
	};
	const scheme = view.sideScheme;
	return {
		scheme: scheme && hasSideScheme(scheme) ? schemeModelOf(scheme, leases, phone) : null,
		mission: view.missions,
		shield: view.shield ? shieldModelOf(view.shield, leases, phone) : null,
		easier: launched.easier,
		modes: state.inProgress ? [] : launched.modes
	};
}
// src/view/campaign-modular-call-model.ts
/** True when `pending` is a pick of exactly one encounter set (every option is a known set id). */
function isModularSetChoice(pending, knownSetIds) {
	return !pending.random && pending.count === 1 && !pending.optional && pending.options.length > 0 && pending.options.every((option) => knownSetIds.has(option));
}
/**
* Whether the Briefing draws `pending` as the modular-set call: a pick of one encounter set, and not a pick of one
* of the box's roles. MC32's roles (Brawler, Commander, ...) share their names with encounter sets in the pool, so
* the box's own `roles` decide which of the two a pick of those ids is.
*/
function isModularSetCall(pending, knownSetIds, roles) {
	return isModularSetChoice(pending, knownSetIds) && !isRoleChoice(pending, roles);
}
/**
* The encounter-set ids a pick can be a genre-set pick of: every known set but the box's own role ids, which
* MC32 shares with encounter sets ("Brawler"). Used by the picks row, which reads the step trace and so has no
* pending choice to ask `isRoleChoice` of.
*/
function modularSetIdsWithout(knownSetIds, roles) {
	if (!roles || roles.length === 0) return knownSetIds;
	const roleIds = new Set(roles.map((role) => role.id));
	return new Set([...knownSetIds].filter((id) => !roleIds.has(id)));
}
/** How many sets this scenario's setup picks at this table size: shuffled in, or set aside. */
function modularPickTotalOf(scenario, seatCount) {
	if (!scenario) return null;
	const shuffledIn = scenario.modularSetCount ?? 1;
	const total = shuffledIn > 0 ? shuffledIn : setAsideModularSetCountFor(scenario, Math.max(1, seatCount));
	return total > 0 ? total : null;
}
/** Sets this issue's earlier picks already took, in the order the table chose them. */
function chosenEarlierOf(pending, answers) {
	return answers.filter((answer) => answer.instructionId === pending.instructionId && answer.picked.length === 1).map((answer) => answer.picked[0]);
}
function modularSetCallOf(input) {
	const { pending, scenario } = input;
	const chosenEarlier = chosenEarlierOf(pending, input.answers);
	const pickNumber = chosenEarlier.length + 1;
	const pickTotal = modularPickTotalOf(scenario, input.seatCount);
	const offered = new Set(pending.options);
	const checked = new Set(input.checkedOff);
	const tiles = [.../* @__PURE__ */ new Set([...input.universe, ...pending.options])].map((id) => {
		const count = input.cardCountOf(id);
		const descriptor = input.descriptorOf(id);
		const detail = [count > 0 ? `${count} cards` : null, descriptor ? descriptor.toLowerCase() : null].filter((part) => part !== null).join(" · ");
		const base = {
			id,
			name: input.setNameOf(id),
			detail
		};
		const earlier = chosenEarlier.indexOf(id);
		if (earlier >= 0) return {
			...base,
			status: "chosen",
			statusLabel: `CHOSEN · PICK ${earlier + 1}`,
			available: false
		};
		if (checked.has(id)) return offered.has(id) ? {
			...base,
			status: "reusable",
			statusLabel: "CHECKED OFF · REUSABLE",
			available: true
		} : {
			...base,
			status: "checkedOff",
			statusLabel: "CHECKED OFF",
			available: false
		};
		return {
			...base,
			status: "open",
			statusLabel: "",
			available: offered.has(id)
		};
	});
	const setAside = !!scenario && (scenario.modularSetCount ?? 1) === 0;
	const reusing = tiles.some((tile) => tile.status === "reusable");
	const anyChecked = tiles.some((tile) => tile.status === "checkedOff" || tile.status === "reusable");
	const rule = reusing ? "Every set that was not checked off is already chosen, so a checked-off set may be reused." : anyChecked ? "A set used in an earlier issue is checked off in the campaign log and can't be chosen again." : pickNumber === 1 ? "Nothing is checked off yet, so any of these sets may be chosen." : null;
	return {
		question: pickTotal !== null && pickTotal > 1 ? `Choose genre set ${pickNumber} of ${pickTotal}.` : "Choose this issue's genre set.",
		explain: setAside ? "The sets you choose are set aside until setup brings them in, first pick first." : "Each set you choose is shuffled into the encounter deck for this issue.",
		whatIs: "A genre set is a themed pack of extra encounter cards that changes what this issue throws at you.",
		rule,
		pickNumber,
		pickTotal,
		tiles
	};
}
/** The log field a `choose` offers its options from (`fieldOptions`, possibly under `excludingTitles`), or null. */
function optionFieldOf(source) {
	if (source === null || typeof source !== "object") return null;
	const record = source;
	if (record.kind === "fieldOptions" && typeof record.field === "string") return record.field;
	return optionFieldOf(record.from);
}
/** Walks an op tree for the `choose` of `slot` and returns the log field it picks from. */
function chooseFieldOf(ops, slot) {
	if (Array.isArray(ops)) {
		for (const op of ops) {
			const found = chooseFieldOf(op, slot);
			if (found) return found;
		}
		return null;
	}
	if (ops === null || typeof ops !== "object") return null;
	const record = ops;
	if (record.kind === "choose" && record.slot === slot) return optionFieldOf(record.from);
	for (const value of Object.values(record)) {
		const found = chooseFieldOf(value, slot);
		if (found) return found;
	}
	return null;
}
/**
* The log field `pending` picks its set from, read off the instruction that asks it: the list of every set (its
* options, in printed order) and the sets checked off in the log under that same field (its struck entries). Null
* when the choice does not pick from a log field's options at all (a role, a card), which is how a pick of
* something that merely shares an id with an encounter set is never taken for a modular-set call.
*/
function modularCallSourceOf(pending, instructions, logFields, shared) {
	const instruction = instructions.find((candidate) => candidate.id === pending.instructionId);
	const fieldId = instruction ? chooseFieldOf(instruction.step.ops, pending.slot) : null;
	const field = logFields.find((candidate) => candidate.id === fieldId);
	if (!fieldId || field?.type.kind !== "strikeList") return null;
	const value = shared[fieldId];
	return {
		universe: field.type.options ?? pending.options,
		checkedOff: value?.kind === "strikeList" ? value.struck ?? [] : []
	};
}
/**
* "Genre sets you chose: Crime, Western": the Briefing's own record of the modular-set calls the players just made,
* put first in "Handled for you" so the answer does not disappear once the call is gone. Null when no call picked a
* set. `describe` gives each set's name and one-line detail ("6 cards · minions").
*/
function modularPicksRowOf(steps, knownSetIds, describe) {
	const picked = steps.flatMap((step) => step.choices).filter((choice) => choice.picked.length === 1 && knownSetIds.has(choice.picked[0])).map((choice) => choice.picked[0]);
	if (picked.length === 0) return null;
	const described = picked.map(describe);
	return {
		key: "modular-picks",
		status: "done",
		title: `${picked.length === 1 ? "Genre set" : "Genre sets"} you chose: ${described.map((set) => set.name).join(", ")}`,
		detail: described.map((set) => set.detail ? `${set.name}: ${set.detail}` : set.name).join(". ") + "."
	};
}
// src/scenes/campaign/briefing/calls/call-kind.ts
/**
* Which question the pending call is, and the data its kind draws from. Pure over the Briefing's state and the pending
* choice (the engine's own offer): what is legal is read from `pending.options`, never recomputed here. The order is the
* old screen's: role-building, the side-scheme pick, the modular-set pick, then a plain pick (a role tile set, a random
* accept / decline, or a list of options).
*/
var rolesOf = (state) => CAMPAIGNS.find((campaign) => campaign.id === state.record?.campaignId)?.roles;
/** Role-building's context and its cards (the seat's role, deck aspects and hero stats), or null for any other choice. */
function roleBuildDataOf(state, pending) {
	const record = state.record;
	const roles = rolesOf(state);
	const seat = record?.seats.find((candidate) => candidate.seatNumber === pending.seatNumber);
	if (!roles || !seat) return null;
	const role = seatRoleOf(seat, roles, state.answers);
	const cardOf = (id) => {
		const card = campaignCardsById().get(id);
		return card ? {
			type: card.type,
			aspect: card.aspect ?? ""
		} : void 0;
	};
	if (!role || !isRoleBuildChoice(pending, role, cardOf)) return null;
	const hero = campaignCardsById().get(seat.identityCardId);
	const labels = optionLabelsOf(pending.options, (id) => campaignCardsById().get(id), packNameOf);
	return {
		cards: pending.options.map((id) => {
			const card = campaignCardsById().get(id);
			return {
				id,
				label: labels.get(id) ?? card.name,
				name: card.name,
				type: card.type,
				aspect: card.aspect,
				cost: card.specialCost ? null : card.cost ?? null,
				text: card.text?.current ?? ""
			};
		}),
		ctx: {
			heroName: heroNameOf(seat.identityCardId),
			roleName: role.name,
			roleAspects: role.aspects,
			deckAspects: seat.deck.aspects,
			atk: hero?.type === "hero_identity" ? hero.hero.atk : null,
			thw: hero?.type === "hero_identity" ? hero.hero.thw : null
		}
	};
}
/** The question the pending call is. */
function callKindOf(state, pending) {
	const { record, definition } = state;
	if (record) {
		const build = roleBuildDataOf(state, pending);
		if (build) return {
			kind: "roleBuild",
			build
		};
		if (definition && pending.seatNumber === null) {
			const scheme = sideSchemeBriefingOf({
				definition,
				record,
				pending,
				cardName: cardNameOf
			});
			if (scheme && scheme.instructionId === pending.instructionId && scheme.offered.length > 0) return {
				kind: "sideScheme",
				scheme
			};
		}
		const roles = rolesOf(state);
		if (definition && isModularSetCall(pending, KNOWN_ENCOUNTER_SET_IDS, roles)) {
			const node = definition.graph.nodes.find((candidate) => candidate.id === record.position.nextNodeId);
			const source = node ? modularCallSourceOf(pending, [
				...definition.everyNodeSetup ?? [],
				...node.composition ?? [],
				...node.setup
			], definition.logFields, record.shared) : null;
			if (node && source) {
				const scenarioId = node.scenario.kind === "fixed" ? node.scenario.scenarioId : null;
				return {
					kind: "modular",
					view: modularSetCallOf({
						pending,
						answers: state.answers,
						universe: source.universe,
						checkedOff: source.checkedOff,
						scenario: POOL_SCENARIOS.find((scenario) => scenario.id === scenarioId),
						seatCount: record.seats.length,
						setNameOf: (id) => ENCOUNTER_SET_NAMES.get(id) ?? id,
						cardCountOf: (id) => cardCountForSet(id, campaignCardsById()),
						descriptorOf: (id) => descriptorForSet(id, campaignCardsById())
					})
				};
			}
		}
		const header = seatHeaderOf(pending, record.seats, heroNameOf);
		if (roles && header && isRoleChoice(pending, roles)) return {
			kind: "role",
			roles,
			header
		};
	}
	if (pending.random) return { kind: "random" };
	return {
		kind: "options",
		cards: cardPickOptionsOf(pending.options, (id) => campaignCardsById().get(id))
	};
}
var memo = null;
/** `callKindOf`, kept for the pending call: the page asks it several times a draw (shape, draw, Inspect), and a redraw must not rebuild it. */
function callKindFor(state, pending) {
	if (memo && memo.pending === pending && memo.record === state.record) return memo.kind;
	const kind = callKindOf(state, pending);
	memo = {
		pending,
		record: state.record,
		kind
	};
	return kind;
}
var ROLE_SUMMARY_ES = {
	brawler: "El luchador de primera línea: golpea fuerte y aguanta el daño.",
	commander: "El líder del equipo: golpea fuerte y convoca aliados.",
	defender: "El guardián: detiene planes y mantiene a todos a salvo.",
	peacekeeper: "El organizador: detiene planes y forma el equipo."
};
/** A role's one-line summary. */
function roleSummaryIn(id, english, lang = artLanguageNow()) {
	return lang === "en" ? english : ROLE_SUMMARY_ES[id] ?? english;
}
/** The Spanish list of aspects: "Agresividad y Protección". */
var listIn = (aspects, lang, joiner) => aspects.map((aspect) => aspectName(aspect, lang)).join(joiner);
/**
* How a role's two aspects sit against the seat's deck aspects, in Spanish (`roleRelationOf` is the English): neither in the deck
* "Añade A y B"; one in it "Se apoya en tu mazo de A y añade B"; both "Se apoya en tu mazo de A + B".
*/
function roleRelationIn(roleAspects, deckAspects, english, lang = artLanguageNow()) {
	if (lang === "en") return english;
	const have = roleAspects.filter((aspect) => deckAspects.includes(aspect));
	const added = roleAspects.filter((aspect) => !deckAspects.includes(aspect));
	if (have.length === 0) return `Añade ${listIn(added, lang, " y ")}`;
	const deck = listIn(have, lang, " + ");
	return added.length === 0 ? `Se apoya en tu mazo de ${deck}` : `Se apoya en tu mazo de ${deck} y añade ${listIn(added, lang, " y ")}`;
}
/** The "What roles do" note's three lines. */
function roleExplainerIn(lang = artLanguageNow()) {
	if (lang === "en") return ROLE_EXPLAINER;
	return {
		heading: t("briefing.call.role.heading", void 0, lang),
		upgrades: t("briefing.call.role.upgrades", void 0, lang),
		building: t("briefing.call.role.building", void 0, lang),
		rule: t("briefing.call.role.rule", void 0, lang)
	};
}
/** An option's label: the Fear No Evil villain-method buttons are translated; every other label is the card's own name or id words. */
function optionLabelIn(optionId, label, lang = artLanguageNow()) {
	if (optionId === "The next villain on the recommended list") return t("briefing.call.villain.listed", void 0, lang);
	if (optionId === "A random unrecorded villain") return t("briefing.call.villain.random", void 0, lang);
	if (optionId === "First playthrough") return t("briefing.call.fne.first", void 0, lang);
	if (optionId === "Not the first playthrough") return t("briefing.call.fne.later", void 0, lang);
	return label;
}
// src/scenes/campaign/briefing/calls/modular-text.ts
var SENTENCES_ES = {
	"Choose this issue's genre set.": "Elige el conjunto de género de este número.",
	"The sets you choose are set aside until setup brings them in, first pick first.": "Los conjuntos que elijas se apartan hasta que la preparación los incorpora, el primero elegido primero.",
	"Each set you choose is shuffled into the encounter deck for this issue.": "Cada conjunto que elijas se baraja en el mazo de encuentro de este número.",
	"A genre set is a themed pack of extra encounter cards that changes what this issue throws at you.": "Un conjunto de género es un paquete temático de cartas de encuentro extra que cambia lo que te lanza este número.",
	"Every set that was not checked off is already chosen, so a checked-off set may be reused.": "Todos los conjuntos que no están tachados ya están elegidos, así que se puede reutilizar uno tachado.",
	"A set used in an earlier issue is checked off in the campaign log and can't be chosen again.": "Un conjunto usado en un número anterior queda tachado en el registro de la campaña y no se puede elegir de nuevo.",
	"Nothing is checked off yet, so any of these sets may be chosen.": "Todavía no hay ninguno tachado, así que se puede elegir cualquiera de estos conjuntos.",
	"CHECKED OFF": "TACHADO",
	"CHECKED OFF · REUSABLE": "TACHADO · SE PUEDE REUTILIZAR"
};
/** The dominant card type a tile names (`SET_TYPE_LABELS` in `view/modular-sets.ts`, lowercased by the model). */
var TYPES_ES = {
	minions: "esbirros",
	"side schemes": "planes secundarios",
	treacheries: "traiciones",
	attachments: "anexos",
	environment: "entorno",
	obligations: "obligaciones"
};
var sentenceIn = (text) => SENTENCES_ES[text] ?? text;
/** "Choose genre set 2 of 3." and its siblings, and the sentences of the table. */
function questionIn(text) {
	const numbered = /^Choose genre set (\d+) of (\d+)\.$/.exec(text);
	return numbered ? `Elige el conjunto de género ${numbered[1]} de ${numbered[2]}.` : sentenceIn(text);
}
/** "6 cards · side schemes" as "6 cartas · planes secundarios". */
function detailIn(text) {
	const match = /^(\d+) cards?(?: · (.+))?$/.exec(text);
	if (!match) return text;
	const count = Number(match[1]);
	const kind = match[2] ? TYPES_ES[match[2]] ?? match[2] : null;
	return [`${count} ${count === 1 ? "carta" : "cartas"}`, kind].filter(Boolean).join(" · ");
}
/** "CHOSEN · PICK 2" as "ELEGIDO · ELECCIÓN 2". */
function statusIn(text) {
	const chosen = /^CHOSEN · PICK (\d+)$/.exec(text);
	return chosen ? `ELEGIDO · ELECCIÓN ${chosen[1]}` : sentenceIn(text);
}
var tileIn = (tile) => ({
	...tile,
	detail: detailIn(tile.detail),
	statusLabel: statusIn(tile.statusLabel)
});
/** `view` with its English sentences said in `lang`. */
function modularViewIn(view, lang = artLanguageNow()) {
	if (lang === "en") return view;
	return {
		...view,
		question: questionIn(view.question),
		explain: sentenceIn(view.explain),
		whatIs: sentenceIn(view.whatIs),
		rule: view.rule === null ? null : sentenceIn(view.rule),
		tiles: view.tiles.map(tileIn)
	};
}
// src/scenes/campaign/briefing/calls/call-model.ts
/**
* "Your call" as the `CallModel` the Briefing page shows: which question the engine asked (`call-kind.ts`) and, for each kind, the words,
* pictures and options its element takes. What is legal is read from `pending.options` (the engine own offer), never recomputed here.
* A call answers through the page (`answer`); its own progress lives in its element.
*/
/** How the pending call shapes the page: a per-seat call takes a phone column top; role-building scrolls itself. */
function callShapeOf(state, pending, phone) {
	return {
		seatCall: pending.seatNumber !== null && phone,
		ownsScroll: callKindFor(state, pending).kind === "roleBuild"
	};
}
/** True when `pending` is the modular-set (genre-set) pick, which the waiting notes name. */
var isGenreSetPick = (state, pending) => callKindFor(state, pending).kind === "modular";
/** The labels the options wear: a card name (plus what tells two apart), a scenario title, the villain-method words. */
function optionLabelsFor(state, options) {
	const record = state.record;
	const base = optionLabelsOf(options, (id) => campaignCardsById().get(id), packNameOf, (id) => {
		const title = record ? issueStoryFor(record.campaignId, id)?.title : void 0;
		return title === void 0 ? void 0 : issueTitleIn(record.campaignId, id, title);
	});
	return new Map(options.map((id) => [id, optionLabelIn(id, base.get(id) ?? cardNameOf(id))]));
}
function seatHeaderModelOf(header, leases) {
	const lang = artLanguageNow();
	return {
		title: t("briefing.call.seatTitle", {
			number: header.seatNumber,
			hero: header.heroName
		}).toLocaleUpperCase(),
		picture: heroFace(leases, header.identityCardId),
		stamps: header.deckAspects.map((stamp) => {
			const made = aspectStampOf(stamp.aspect, lang);
			return {
				aspect: made.aspect,
				label: made.label
			};
		})
	};
}
var stampsOf = (aspects) => {
	const lang = artLanguageNow();
	return aspects.map((stamp) => {
		const made = aspectStampOf(stamp.aspect, lang);
		return {
			aspect: made.aspect,
			label: made.label
		};
	});
};
function roleBody(state, pending, kind, hints, phone) {
	const record = state.record;
	const lang = artLanguageNow();
	const view = roleCallOf(pending, kind.roles, state.answers, record.seats, heroNameOf);
	const deck = record.seats.find((candidate) => candidate.seatNumber === pending.seatNumber)?.deck?.aspects ?? [];
	const words = roleExplainerIn();
	const confirms = /* @__PURE__ */ new Map();
	return {
		kind: "role",
		tiles: {
			tiles: view.tiles.map((tile) => {
				const roleAspects = kind.roles.find((role) => role.id === tile.id)?.aspects;
				const taken = tile.takenBySeat !== null && !tile.available;
				if (tile.available) confirms.set(tile.id, {
					roleId: tile.id,
					title: t("briefing.call.role.confirm", {
						hero: kind.header.heroName,
						role: tile.name
					}).toLocaleUpperCase(),
					chips: stampsOf(tile.aspects),
					summary: roleSummaryIn(tile.id, tile.summary, lang),
					relation: roleRelationIn(roleAspects, deck, tile.relation, lang),
					notes: [
						words.upgrades,
						words.building,
						t("briefing.call.role.recorded")
					],
					bar: {
						stops: {
							back: "role-back",
							confirm: "role-confirm"
						},
						glyph: hints.glyph("confirm")
					},
					phone
				});
				return {
					stop: `role:${tile.id}`,
					action: {
						type: "role",
						id: tile.id
					},
					title: tile.name,
					chips: stampsOf(tile.aspects),
					body: taken ? (tile.takenByName ? t("briefing.call.takenBy", {
						number: tile.takenBySeat,
						hero: tile.takenByName
					}) : t("briefing.call.taken", { number: tile.takenBySeat })).toLocaleUpperCase() : roleSummaryIn(tile.id, tile.summary, lang),
					...taken ? { bodyWarn: true } : { footer: roleRelationIn(roleAspects, deck, tile.relation, lang) },
					available: tile.available
				};
			}),
			note: {
				heading: words.heading,
				lines: [
					words.upgrades,
					words.building,
					words.rule
				]
			}
		},
		confirms
	};
}
function optionsBody(state, pending, kind, leases, hints) {
	const random = kind.kind === "random";
	const labels = random ? /* @__PURE__ */ new Map() : optionLabelsFor(state, pending.options);
	const cards = kind.kind === "options" ? kind.cards : null;
	return {
		random,
		acceptValue: CAMPAIGN_ACCEPT,
		count: pending.count,
		optional: pending.optional,
		confirmGlyph: hints.glyph("confirm"),
		options: random ? [] : pending.options.map((id) => {
			const card = cards?.get(id);
			return {
				id,
				label: labels.get(id) ?? id,
				card: card ? {
					cardId: card.cardId,
					name: card.name,
					shape: card.shape,
					picture: cardPicture(leases, card.cardId, card.name)
				} : null
			};
		})
	};
}
/** "Your call" for the pending question. */
function callModelOf(input) {
	const { state, pending, leases, hints, phone } = input;
	const kind = callKindFor(state, pending);
	const record = state.record;
	const header = record ? seatHeaderOf(pending, record.seats, heroNameOf) : null;
	const head = {
		hint: openHintIn({
			issueNumber: state.issueNumber,
			pending: true,
			composing: false,
			starting: false,
			deckBlocked: false
		})?.call ?? null,
		seat: header ? seatHeaderModelOf(header, leases) : null,
		phone
	};
	const base = {
		key: `${pending.instructionId}|${pending.slot}|${pending.seatNumber ?? "all"}|${state.answers.length}`,
		head,
		glyph: hints.glyph("confirm"),
		ownsScroll: kind.kind === "roleBuild"
	};
	const prompt = () => ({
		who: header ? null : pending.seatNumber !== null ? t("briefing.call.seat", { number: pending.seatNumber }) : t("briefing.call.together"),
		explain: setupCallCopyIn(pending.instructionId, setupCallCopyFor(pending.instructionId))?.explain ?? null,
		rule: pending.text
	});
	switch (kind.kind) {
		case "roleBuild": return {
			...base,
			prompt: null,
			body: {
				kind: "roleBuild",
				model: {
					build: kind.build,
					pictures: new Map(kind.build.cards.map((card) => [card.id, cardPicture(leases, card.id, card.name)])),
					confirmGlyph: hints.glyph("confirm"),
					phone
				}
			}
		};
		case "sideScheme": {
			const labels = sideSchemeOptionLabels(kind.scheme.offered);
			return {
				...base,
				prompt: null,
				body: {
					kind: "sideScheme",
					model: { rows: kind.scheme.offered.map((row) => ({
						name: row.name,
						label: labels.get(row.name) ?? row.name,
						cards: schemeCardsOf(row, leases)
					})) }
				}
			};
		}
		case "modular": return {
			...base,
			prompt: null,
			body: {
				kind: "modular",
				view: modularViewIn(kind.view)
			}
		};
		case "role": return {
			...base,
			prompt: prompt(),
			body: roleBody(state, pending, kind, hints, phone)
		};
		case "random":
		case "options": return {
			...base,
			prompt: prompt(),
			body: {
				kind: "options",
				model: optionsBody(state, pending, kind, leases, hints)
			}
		};
	}
}
// src/scenes/campaign/briefing/chrome-model.ts
/** The line the bar gives for why Open waits: a deck setup would refuse (outranks), or a call / composing hint. Null when none. */
function reasonOf(state, deckProblems) {
	const record = state.record;
	if (!record) return null;
	const blockedSeat = [...deckProblems.keys()][0];
	if (!!record.attempt && blockedSeat !== void 0) {
		const seat = record.seats.find((candidate) => candidate.seatNumber === blockedSeat);
		const who = seat ? cardNameOf(seat.identityCardId) : t("briefing.seatFallback", { number: blockedSeat });
		return `! ${t("briefing.deckProblem", {
			who,
			problem: briefingTextIn().deckProblem(deckProblems.get(blockedSeat))
		})}`;
	}
	const hint = openHintIn({
		issueNumber: state.issueNumber,
		pending: !!state.pending,
		composing: state.composing,
		starting: state.starting,
		deckBlocked: false
	});
	return hint ? hint.bar : null;
}
/** The ink bar, the phone strip and the error line. */
function bottomModelOf(state, record, deckProblems, openGlyph, phone) {
	const blocked = !!record.attempt && deckProblems.size > 0;
	const canOpen = !!record.attempt && !state.pending && !state.composing && !state.starting && !state.toggling && !state.editing && !blocked;
	const label = state.starting ? t("briefing.opening") : blocked ? t("briefing.fixDeck") : t(state.inProgress ? "briefing.continue" : "briefing.open", { number: state.issueNumber });
	const reason = reasonOf(state, deckProblems);
	const watch = reason === null && !state.seatPicker && !state.inProgress ? {
		label: t("live.setup.title"),
		on: state.watchable
	} : null;
	return {
		actionBar: {
			editLabel: t(phone ? "briefing.edit.phone" : "briefing.edit").toLocaleUpperCase(),
			openLabel: label.toLocaleUpperCase(),
			canOpen,
			openGlyph,
			reason,
			watch
		},
		strip: reason !== null ? {
			reason,
			watch: null
		} : watch ? {
			reason: "",
			watch
		} : null,
		error: state.startError
	};
}
/** "Edit which deck?": one button per seat, over everything. Null while closed. */
function seatPickerOf(state, record) {
	if (!state.seatPicker) return null;
	return {
		title: t("briefing.picker.title"),
		seats: record.seats.map((seat) => ({
			seat: seat.seatNumber,
			label: t("briefing.picker.seat", {
				name: cardNameOf(seat.identityCardId),
				number: seat.seatNumber
			})
		})),
		cancel: t("briefing.picker.cancel")
	};
}
/** The box art faded across the page (unless the setting is off) and the colour the side pane fades into. */
function artOf(record, leases) {
	const settings = appSession().settings;
	const campaignId = record.campaignId;
	const finale = CAMPAIGN_RECORDS[campaignId]?.scenarioIds.at(-1);
	const picture = campaignCoverPicture(campaignId) ?? (finale ? villainPicture(finale) : null);
	return {
		picture: settings.fadedCampaignArt ? sourcePicture(leases, picture, {
			x: .5,
			y: .2
		}) : null,
		paneGround: cssOf(campaignFadeFillOf(settings.campaignFadeColor))
	};
}
/** The ink bar: Back, the title (with the campaign modes after it) and the hidden-evidence marker. */
function topBarOf(state, record, frame, backGlyph) {
	const hidden = state.definition ? hiddenEvidenceEnvelope(record, state.definition, cardNameOf) : null;
	const modes = [...record.modes.campaign?.expertCampaign ? [t("roster.mode.expert")] : [], ...balancedTagOf(record.modes) ? [t("campaign.balancedTag")] : []];
	const title = [t("briefing.title", { number: state.issueNumber }), ...modes].join(" · ").toLocaleUpperCase();
	const right = hidden ? hiddenMarkerIn(hidden, briefingTextIn()).toLocaleUpperCase() : "";
	return {
		backLabel: frame.phone ? "◂" : t("briefing.back"),
		title,
		right,
		backGlyph
	};
}
// src/view/campaign-briefing-speaker.ts
function briefingSpeakerOf(speaker, issue, firstSeatIdentityId) {
	switch (speaker.kind) {
		case "hero": return {
			heroIdentityId: speaker.identityId,
			villainScenarioId: null,
			name: null,
			initial: speaker.name.charAt(0)
		};
		case "villain": return {
			heroIdentityId: null,
			villainScenarioId: issue.scenarioId,
			name: issue.villainName,
			initial: issue.villainName.charAt(0)
		};
		case "npc": return {
			heroIdentityId: null,
			villainScenarioId: speaker.portraitScenarioId ?? null,
			name: speaker.name,
			initial: speaker.name.charAt(0)
		};
		case "narrator": return {
			heroIdentityId: firstSeatIdentityId,
			villainScenarioId: null,
			name: null,
			initial: ""
		};
	}
}
// src/scenes/campaign/briefing/speaker-model.ts
/**
* The speaker of the story briefing line: whoever the line speaks as (a hero, the villain, an NPC, or the first seat for narration),
* as the `SpeakerModel` the speaker element shows. A hero whose portrait is not filed yet (a new box `art/heroes/_pending/`) speaks
* over the box own cover; a voice with no picture gets its initial, never somebody else face.
*/
/** A speaker named in the story data, in the player language: the villain table, else a card of that name own Spanish name. */
function speakerNameIn(name) {
	const lang = artLanguageNow();
	if (lang === "en") return name;
	const villain = villainIn(name, lang);
	if (villain !== name) return villain;
	const card = cardOfName(name);
	return card && localizedNameOf(card.id, lang) || name;
}
function speakerModelOf(state, leases) {
	const { record, story } = state;
	if (!record || !story) return null;
	const nodeKey = record.attempt?.nodeId ?? record.position.nextNodeId ?? "";
	const resolved = lineForRoster(briefingLineIn(record.campaignId, nodeKey, story.briefing), record.seats.map((seat) => seat.identityCardId));
	if (!resolved) return null;
	const speaker = briefingSpeakerOf(resolved.speaker, {
		scenarioId: nodeKey,
		villainName: story.villain
	}, record.seats[0]?.identityCardId ?? null);
	let picture = null;
	if (speaker.villainScenarioId) picture = sourcePicture(leases, villainPicture(speaker.villainScenarioId));
	else if (speaker.heroIdentityId) {
		const cover = campaignCoverFor(CAMPAIGN_ART, record.campaignId);
		picture = heroFace(leases, speaker.heroIdentityId) ?? sourcePicture(leases, cover, coverOf(cover?.focus));
	}
	return {
		portrait: {
			picture,
			initial: !speaker.heroIdentityId && speaker.initial ? speaker.initial : null
		},
		speaker: speaker.name ? speakerNameIn(speaker.name) : null,
		text: briefingTextIn().bubble(resolved.text)
	};
}
// src/scenes/campaign/briefing/view-of.ts
/**
* The composed attempt BriefingView for the page: the model own view, with the modular-set picks row first in
* "Handled for you" so the answer does not disappear once the call is gone.
*/
/** Null until an issue is composed (the model needs an attempt). */
function briefingViewFor(state, deckProblems) {
	const { record, definition, nodeIds, issueNumber, story } = state;
	if (!record?.attempt) return null;
	const campaignStory = storyFor(record.campaignId);
	const first = record.seats.find((seat) => seat.seatNumber === 1) ?? record.seats[0];
	const base = briefingViewOf(record, cardNameOf, issueNumber, definition ?? void 0, nodeIds, cardTypeOf, campaignStory?.poolCopy, first ? cardNameOf(first.identityCardId) : void 0, briefingNotesIn(record.campaignId, record.attempt.nodeId, story?.briefingNotes), deckProblems(record));
	if (!base) return null;
	const boxRoles = CAMPAIGNS.find((campaign) => campaign.id === record.campaignId)?.roles;
	const picks = modularPicksRowOf(record.attempt.steps, modularSetIdsWithout(KNOWN_ENCOUNTER_SET_IDS, boxRoles), (id) => ({
		name: ENCOUNTER_SET_NAMES.get(id) ?? id,
		detail: [tPlural("briefing.setCards", cardCountForSet(id, campaignCardsById())), descriptorForSet(id, campaignCardsById())?.toLowerCase()].filter(Boolean).join(" · ")
	}));
	return picks ? {
		...base,
		handled: [picks, ...base.handled]
	} : base;
}
// src/scenes/campaign/briefing/page-model.ts
var countOf = (row) => row.pinnedCount > 0 ? t("briefing.decks.pinned", {
	size: row.deckSize,
	pinned: row.pinnedCount
}) : `${row.deckSize}`;
/** A run that would not load: the top bar (Back works) and the message with Try again, independent of any record. */
function faultModelOf(scene, state, hints) {
	const frame = campaignFrame(scene);
	return {
		phone: frame.phone,
		topBar: {
			backLabel: frame.phone ? "◂" : t("briefing.back"),
			title: t("briefing.loadFailed.title").toLocaleUpperCase(),
			right: "",
			backGlyph: hints.glyph("back")
		},
		art: {
			picture: null,
			paneGround: "transparent"
		},
		plan: {
			hasPool: false,
			seatCall: false,
			callOwnsScroll: false
		},
		speaker: null,
		pool: null,
		handled: {
			rows: [],
			waiting: null
		},
		decks: {
			rows: [],
			note: "",
			waiting: null
		},
		sections: NO_SECTIONS,
		call: null,
		composing: null,
		actionBar: {
			editLabel: "",
			openLabel: "",
			canOpen: false,
			openGlyph: null,
			reason: null,
			watch: null
		},
		strip: null,
		error: null,
		seatPicker: null,
		fault: {
			message: state.loadError ?? "",
			retry: t("briefing.retry")
		}
	};
}
/** The page for the state now; null before the run is loaded. */
function pageModelOf(input) {
	const { scene, state, leases, hints } = input;
	const record = state.record;
	if (!record) return state.loadError === null ? null : faultModelOf(scene, state, hints);
	const frame = campaignFrame(scene);
	const phone = frame.phone;
	const problems = input.deckProblems(record);
	const view = briefingViewFor(state, input.deckProblems);
	const pending = state.pending;
	const shape = pending ? callShapeOf(state, pending, phone) : {
		seatCall: false,
		ownsScroll: false
	};
	const plan = {
		hasPool: !!view?.pool,
		seatCall: shape.seatCall || shape.ownsScroll,
		callOwnsScroll: shape.ownsScroll
	};
	const text = briefingTextIn();
	const genre = !!pending && isGenreSetPick(state, pending);
	const waiting = (panel) => view ? null : waitingNoteIn(panel, pending ? "asking" : "composing", genre);
	const handled = {
		rows: view ? view.handled.map((row) => text.handledRow(row)) : [],
		waiting: waiting("handled")
	};
	const decks = {
		rows: view ? view.decks.map((row) => ({
			seat: row.seatNumber,
			title: `${row.heroName.toLocaleUpperCase()} · ${row.aspectLabel}`,
			count: countOf(row),
			problem: row.problem ? text.deckProblem(row.problem) : null
		})) : [],
		note: text.deckNote(view?.deckNote ?? "Tap a deck to edit it. Decks can change now; hero can't. Pinned campaign cards don't count toward deck size."),
		waiting: waiting("decks")
	};
	const bottom = bottomModelOf(state, record, problems, hints.glyph("open"), phone);
	return {
		phone,
		topBar: topBarOf(state, record, frame, hints.glyph("back")),
		art: artOf(record, leases),
		plan,
		speaker: plan.seatCall ? null : speakerModelOf(state, leases),
		pool: plan.hasPool && view?.pool ? poolModelOf(view.pool, leases) : null,
		handled,
		decks,
		sections: plan.seatCall ? NO_SECTIONS : sectionsModelOf(state, view, leases, phone),
		call: pending ? callModelOf({
			state,
			pending,
			leases,
			hints,
			phone
		}) : null,
		composing: !pending && state.composing ? t("briefing.composing") : null,
		...bottom,
		retry: state.composeFailed ? t("briefing.retry") : null,
		seatPicker: seatPickerOf(state, record)
	};
}
// src/scenes/campaign/briefing.ts
/**
* C08 - Briefing: composes the next issue's between-games setup (answering any question it asks), shows what happened automatically
* and what the player still has to decide, shows the two decks, and starts the game.
*
* The whole screen is one page element over the canvas (`views/briefing/mc-briefing-page`, mounted with `dom/element-region.ts`): it
* composes section and call elements (`components/briefing/`), takes one typed model and raises one typed event, `mc-briefing`
* (`components/briefing/briefing.types.ts`). This scene is the thin owner: the shared campaign host (`shared/campaign-host.ts`: mount, render turns,
* art leases, focus route, visit lifetime), Inspect, the model (`briefing/page-model.ts`, from the state `briefing/context.ts`), compose / answer / open / edit decks (`briefing/flow.ts`) and
* navigation.
*/
var CampaignBriefingScene = class extends __webpack_exports__default.Scene {
	#state = newBriefingState({ runId: "" }, false);
	#flow;
	#hints = null;
	#host = new CampaignHost(this, {
		tag: "mc-briefing-page",
		ready: () => (this.#state.record !== null || this.#state.loadError !== null) && this.#hints !== null,
		paint: (page, leases) => {
			page.model = pageModelOf({
				scene: this,
				state: this.#state,
				leases,
				hints: this.#hints,
				deckProblems: (record) => this.#flow.deckProblems(record)
			});
		},
		arrange: (keys) => {
			const open = this.#state.seatPicker ? keys.filter((key) => key.startsWith("pick-")) : keys;
			return [...open.filter((key) => key !== "watch"), ...open.filter((key) => key === "watch")];
		},
		renderedEvent: "mc-briefing-rendered",
		hoverBlocked: () => this.#state.seatPicker,
		route: () => ({
			onCancel: () => {
				if (this.#state.seatPicker) {
					this.#state.seatPicker = false;
					this.#host.draw();
				} else this.#back();
			},
			blocked: () => this.scene.isActive(SCENES.inspect) || briefingBusy(this.#state),
			onPage: (direction) => this.#scrollBy(direction * 400),
			onScroll: (_dx, dy) => this.#scrollBy(dy),
			onHomeEnd: (edge) => {
				const scroller = this.#scrollerNow();
				if (scroller) scroller.scrollTop = edge === "home" ? 0 : scroller.scrollHeight;
			},
			primary: () => this.#state.seatPicker ? null : FORWARD_STOPS.find((key) => this.#host.stops.has(key)) ?? null
		})
	});
	constructor() {
		super(SCENES.campaignBriefing);
	}
	init(data) {
		this.#state = newBriefingState(data, liveWatchDefault());
	}
	create() {
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		const host = this.#host;
		host.open();
		this.#hints = new BriefingHints(this, () => host.draw());
		host.own(() => {
			this.#hints?.dispose();
			this.#hints = null;
		});
		this.game.events.on("mc-choice-toggle", this.#onInspectTake, this);
		host.own(() => this.game.events.off("mc-choice-toggle", this.#onInspectTake, this));
		host.element.addEventListener(BRIEFING_EVENT, (event) => this.#heard(event.detail));
		this.#flow = new BriefingFlow(this, this.#state, host.scope());
		this.#flow.load();
		fadeScreenIn(this);
	}
	/** What the page said (a tap, or the focus route click on a stop). */
	#heard(detail) {
		if (this.#state.starting) return;
		switch (detail.type) {
			case "back": return this.#back();
			case "open":
				this.#flow.openIssue();
				return;
			case "retry": return this.#flow.retry();
			case "watch":
				this.#state.watchable = !this.#state.watchable;
				return this.#host.draw();
			case "edit-decks":
				this.#flow.editDecks(detail.seat);
				return;
			case "close-seat-picker":
				this.#state.seatPicker = false;
				return this.#host.draw();
			case "answer": return this.#flow.answer(detail.picked);
			case "toggle-easier":
				this.#flow.toggleEasierStart();
				return;
			case "set-mode":
				this.#flow.setIssueMode(detail.action);
				return;
			case "inspect": return this.#inspectCard(detail.cardId, detail.choice);
		}
	}
	#back() {
		this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignRun, { runId: this.#state.data.runId }));
	}
	#inspectCard(cardId, choice) {
		this.scene.launch(SCENES.inspect, {
			card: {
				cardId,
				face: { kind: "front" }
			},
			...choice ? { choice } : {}
		});
	}
	/** A card chosen in the Inspect sheet ("Take this card") goes to the call, which opens its confirm step. */
	#onInspectTake(optionId) {
		if (!this.sys.isActive()) return;
		this.#host.element.takeFromInspect(optionId);
	}
	/** The scroller that holds the focused control (the right pane's, the left column's, a call's list), else the first. */
	#scrollerNow() {
		return this.#host.alive ? this.#host.element.scrollerFor(this.#host.focusedElement()) : null;
	}
	#scrollBy(top) {
		this.#scrollerNow()?.scrollBy({ top });
	}
};
export { CampaignBriefingScene };
