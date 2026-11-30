import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i, a as focusStopsOf, f as mountElement, r as bindStopFocus, t as domFocusRing } from "./dom-ring-DIjOu6gq.js";
import { o as WAVE10_SCENARIOS } from "./src-CjKF1qqL.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import { a as tPlural, i as t } from "./translate-7QrPtBxA.js";
import "./mc-set-tile-EXDl_GxH.js";
import { r as ownedDialogDismiss } from "./dialog-actions-DQ7EsVWV.js";
import { i as POOL_ENCOUNTER_SETS, s as POOL_SCENARIOS, t as CARDS_BY_ID } from "./pool-H7vPnMc2.js";
import { d as defaultFaceFor, o as artFor, s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { a as villainArtFor, t as ART_CATALOG } from "./scenario-art-C13ueZXn.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { t as hintGlyphOf } from "./hint-glyph-H7a-DDLG.js";
import { t as PictureLeases } from "./picture-leases-DYgvZ6sq.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { l as resetHoverCards } from "./card-hover-preview-CFsrLbyE.js";
import { t as bindRegionCards } from "./region-card-interaction-BaZgYlRV.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { L as cardSizeFactor } from "./input-shortcuts-BDd0Axu9.js";
import { c as setSheetFor, n as builderViewOf, r as defaultStatusOf, s as refusalOf, t as applyBuilderAction } from "./civil-war-builder-model-Ba_iX_d5.js";
import { t as cardsRandomizer } from "./civil-war-random-kzGK2hqE.js";
import { l as lastBuilderOrigin, o as handoffOf, u as rememberBuild } from "./civil-war-entry-DkOD3Z3C.js";
import { P as offerOf } from "./setup-draft-DtQ6zPy2.js";
import { a as stopSealing, n as sealedScenarioOf, r as sealingFor, t as heroSharingLeaderTitle } from "./competitive-seal-pemH8akP.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { N as roomState, Z as submitScenario } from "./room-Dz31bzXh.js";
import { i as onLanguageChange, r as onArtChange } from "./language-change-FOdj55m0.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/components/civil-war/civil-war.types.ts
/**
* Everything the Civil War builder's elements say to the scene: one `mc-civil-war` event (bubbles and composed), listed in
* `GUARDED_EVENTS`. A control raises `mc-pressed` with one of these as its action; `FeatureRelay` turns that into the event.
* Every choice is the builder model's own action string (`civil:side:...`, `civil:start`), so the scene sends it to
* `applyBuilderAction` and counts nothing itself.
*/
var CIVIL_WAR_EVENT = "mc-civil-war";
// src/components/civil-war/civil-war.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against CivilWarEventDetail). */
var CIVIL_WAR_FEATURE = defineFeature(CIVIL_WAR_EVENT, {
	act: { action: ["string"] },
	inspect: {
		cardId: ["string"],
		face: ["object"],
		choice: ["object", "undefined"]
	},
	sheet: { id: ["string", "null"] }
});
// src/components/civil-war/mc-civil-foot/mc-civil-foot.styles.ts
var McCivilFootStyles = i`
  :host {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    justify-content: flex-end;
  }
  mc-hint-button {
    height: 48px;
    min-width: 140px;
    --mc-button-size: 14px;
  }
  mc-hint-button[kind="primary"] {
    flex: 1 1 220px;
    max-width: 320px;
  }
`;
// src/components/civil-war/mc-civil-foot/McCivilFoot.ts
var act$1 = (action) => ({
	type: "act",
	action
});
/**
* # Civil War foot
* The sticky foot: Random and Random and blind (secondary) and Continue to heroes (primary, or the seal button in a
* Competitive room). Continue is dimmed with the reason in words while the build has a problem; a tap on it still says why.
*
* @element mc-civil-foot
* @attr start-label - The primary button's words.
* @attr random-label - Random's words (translated).
* @attr random-blind-label - Random and blind's words (translated).
* @attr start-reason - Why Continue is unavailable, or empty.
* @attr can-start - The build can start.
* @fires mc-civil-war - `{ type: "act", action }` for `civil:random`, `civil:random-blind` and `civil:start`.
*/
var McCivilFoot = class extends i$1 {
	static styles = [McCivilFootStyles];
	static properties = {
		startLabel: {
			type: String,
			attribute: "start-label"
		},
		startReason: {
			type: String,
			attribute: "start-reason"
		},
		canStart: {
			type: Boolean,
			attribute: "can-start"
		},
		randomLabel: {
			type: String,
			attribute: "random-label"
		},
		randomBlindLabel: {
			type: String,
			attribute: "random-blind-label"
		}
	};
	constructor() {
		super();
		this.startLabel = "";
		this.startReason = "";
		this.canStart = false;
		this.randomLabel = "";
		this.randomBlindLabel = "";
		new FeatureRelay(this, CIVIL_WAR_FEATURE);
	}
	#button(stop, label, kind, disabled = false, reason = "") {
		return b`<mc-hint-button
      kind=${kind}
      data-stop=${stop}
      .label=${label}
      ?disabled=${disabled}
      pressable
      .reason=${reason}
      @mc-press=${(event) => {
			event.stopPropagation();
			this.dispatchEvent(new CustomEvent(CIVIL_WAR_EVENT, {
				detail: act$1(stop),
				bubbles: true,
				composed: true
			}));
		}}
    ></mc-hint-button>`;
	}
	render() {
		return b`${this.#button("civil:random", this.randomLabel, "secondary")}${this.#button("civil:random-blind", this.randomBlindLabel, "secondary")}${this.#button("civil:start", this.startLabel, "primary", !this.canStart, this.startReason)}`;
	}
};
// src/components/civil-war/mc-civil-foot/mc-civil-foot.ts
if (!customElements.get("mc-civil-foot")) customElements.define("mc-civil-foot", McCivilFoot);
// src/components/civil-war/mc-civil-leaders/mc-civil-leaders.styles.ts
var McCivilLeadersStyles = i`
  :host {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
    gap: 14px;
    color: var(--mc-text-ink);
  }
  .top {
    display: flex;
    gap: 12px;
  }
  .portrait {
    flex: none;
    width: 110px;
    aspect-ratio: 5 / 7;
  }
  .facts {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .name {
    font-family: var(--mc-font-display);
    font-size: 22px;
    letter-spacing: 0.03em;
  }
  .word {
    font-size: var(--mc-small-10, 10px);
    font-weight: 800;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    opacity: 0.7;
  }
  .stage {
    font-size: var(--mc-small-12, 12px);
  }
  .note {
    font-size: var(--mc-small-11, 11px);
    opacity: 0.75;
  }
  .always {
    margin-top: 8px;
    font-size: var(--mc-small-13, 13px);
    font-weight: 800;
  }
  .faces {
    display: flex;
    gap: 10px;
    margin-top: 8px;
  }
  .face {
    position: relative;
    flex: 1;
    min-width: 0;
  }
  mc-card-art {
    display: block;
    aspect-ratio: 7 / 5;
    width: 100%;
  }
  .over {
    position: absolute;
    inset: 0 0 18px 0;
  }
  .read {
    display: block;
    margin-top: 4px;
    font-size: var(--mc-small-10, 10px);
    font-weight: 800;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    opacity: 0.8;
  }
`;
// src/components/civil-war/mc-civil-leaders/McCivilLeaders.ts
/**
* # Civil War leaders
* Step 2: one card per leader on the chosen side: the leader's picture, name, the stages this difficulty plays (hit points
* for each), the Expert note and the set that is always in. The card is the choice (red border when chosen); each stage's
* printed card sits under it with a "Read stage ▸" button, a mouse over it opens the card hover and a hold on the card
* reads its first stage. Reading a card that is not chosen offers "Choose this leader" in Inspect.
*
* @element mc-civil-leaders
* @prop leaders - `LeaderChoice[]`.
* @prop pictures - `CivilPictures`.
* @attr expert-note - Shown on each card in Expert, or empty.
* @fires mc-civil-war - `act` for a leader, `inspect` to read a stage.
*/
var McCivilLeaders = class extends i$1 {
	static styles = [McCivilLeadersStyles];
	static properties = {
		leaders: { attribute: false },
		pictures: { attribute: false },
		expertNote: {
			type: String,
			attribute: "expert-note"
		}
	};
	constructor() {
		super();
		this.leaders = [];
		this.pictures = null;
		this.expertNote = "";
		new FeatureRelay(this, CIVIL_WAR_FEATURE);
	}
	#read(leader, index) {
		const face = leader.stages[index]?.face;
		if (!face) return null;
		return {
			type: "inspect",
			cardId: face.cardId,
			face: face.face,
			...leader.selected ? {} : { choice: {
				optionId: leader.action,
				label: leader.copy.choose
			} }
		};
	}
	render() {
		const pictures = this.pictures;
		return b`${c(this.leaders, (leader) => leader.action, (leader) => b`<div class="leader">
          <mc-press-card
            .stop=${leader.action}
            ?selected=${leader.selected}
            .action=${{
			type: "act",
			action: leader.action
		}}
            .holdAction=${this.#read(leader, 0)}
          >
            <div class="top">
              <mc-picture-tile
                class="portrait"
                .picture=${pictures?.leader(leader.scenarioId, leader.cardId) ?? null}
                frame="1.5"
                ground="parchment"
              ></mc-picture-tile>
              <div class="facts">
                <div class="name">${leader.name}</div>
                <div class="word">${leader.word}</div>
                ${leader.copy.stageLines.map((line) => b`<div class="stage">${line}</div>`)}
                ${this.expertNote ? b`<div class="note">${this.expertNote}</div>` : A}
              </div>
            </div>
            <div class="always">${leader.copy.always}</div>
          </mc-press-card>
          <div class="faces">
            ${leader.stages.map((stage, index) => b`<div class="face">
                  <mc-card-art
                    .picture=${pictures?.face(stage.face) ?? null}
                    .cardId=${stage.face?.cardId ?? ""}
                    .face=${stage.face?.face}
                  ></mc-card-art>
                  ${this.#read(leader, index) ? b`<mc-hit-area class="over" .action=${this.#read(leader, index)}></mc-hit-area>` : A}
                  <span class="read">${leader.copy.readLabels[index]}</span>
                </div>`)}
          </div>
        </div>`)}`;
	}
};
// src/components/civil-war/mc-civil-leaders/mc-civil-leaders.ts
if (!customElements.get("mc-civil-leaders")) customElements.define("mc-civil-leaders", McCivilLeaders);
// src/components/civil-war/mc-civil-rail/mc-civil-rail.styles.ts
var McCivilRailStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 8px;
    color: var(--mc-text-ink);
  }
  :host([mode="phone"]) {
    flex-direction: row;
    gap: 4px;
  }
  mc-press-card {
    display: block;
  }
  .cell {
    flex: 1;
    text-align: center;
  }
  .mark {
    font-family: var(--mc-font-display);
    font-size: 20px;
    line-height: 36px;
  }
  .head {
    display: flex;
    justify-content: space-between;
    gap: 8px;
  }
  .name {
    font-weight: 800;
    font-size: var(--mc-small-13, 13px);
  }
  .line {
    margin-top: 2px;
    font-size: var(--mc-small-11, 11px);
    line-height: 1.3;
    opacity: 0.75;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .bang {
    margin-left: 2px;
    font-weight: 800;
  }
`;
// src/components/civil-war/mc-civil-rail/McCivilRail.ts
/**
* # Civil War step rail
* The five steps (side, leader, main scheme, modular sets, review and play). Wide and tablet: a column of cards, each its
* number and name, what is picked so far in one line and a "!" while it is incomplete. Phone: a bar of numbers (a "!" after an
* incomplete one). The active step is the red-bordered card or the ink cell; every step is a focus stop keyed by its action.
*
* @element mc-civil-rail
* @prop steps - `BuilderStepView[]`.
* @attr mode - wide | tablet | phone.
* @fires mc-civil-war - `{ type: "act", action }` for a step.
*/
var McCivilRail = class extends i$1 {
	static styles = [McCivilRailStyles];
	static properties = {
		steps: { attribute: false },
		mode: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.steps = [];
		this.mode = "wide";
		new FeatureRelay(this, CIVIL_WAR_FEATURE);
	}
	render() {
		if (this.mode === "phone") return b`${c(this.steps, (step) => step.action, (step) => b`<mc-press-card
            class="cell"
            .stop=${step.action}
            ?selected=${step.active}
            .action=${{
			type: "act",
			action: step.action
		}}
            ><span class="mark"
              >${step.step}${step.complete ? A : b`<span class="bang" aria-label=${step.incompleteLabel}>!</span>`}</span
            ></mc-press-card
          >`)}`;
		return b`${c(this.steps, (step) => step.action, (step) => b`<mc-press-card
          .stop=${step.action}
          ?selected=${step.active}
          .action=${{
			type: "act",
			action: step.action
		}}
        >
          <div class="head">
            <span class="name">${step.step}. ${step.title}</span>${step.complete ? A : b`<span class="bang" aria-label=${step.incompleteLabel}>!</span>`}
          </div>
          <div class="line">${step.line}</div>
        </mc-press-card>`)}`;
	}
};
// src/components/civil-war/mc-civil-rail/mc-civil-rail.ts
if (!customElements.get("mc-civil-rail")) customElements.define("mc-civil-rail", McCivilRail);
// src/components/civil-war/mc-civil-summary/mc-civil-summary.styles.ts
var McCivilSummaryStyles = i`
  :host {
    display: block;
    box-sizing: border-box;
    padding: 10px;
    background: var(--mc-fill-card);
    border: 1.5px solid color-mix(in srgb, var(--mc-line-ink) 70%, transparent);
    color: var(--mc-text-ink);
  }
  .head {
    display: flex;
    gap: 10px;
  }
  .leader {
    flex: none;
    width: 84px;
    aspect-ratio: 5 / 7;
  }
  p {
    margin: 0 0 3px;
    font-size: var(--mc-small-12, 12px);
    line-height: 1.4;
    opacity: 0.8;
  }
  p.first {
    opacity: 1;
    font-weight: 800;
  }
  .stages {
    display: flex;
    gap: 8px;
    margin-top: 10px;
  }
  figure {
    flex: 1;
    margin: 0;
    min-width: 0;
  }
  .card {
    position: relative;
  }
  mc-card-art {
    display: block;
    width: 100%;
    aspect-ratio: 7 / 5;
  }
  .back {
    display: block;
    width: 56px;
    aspect-ratio: 5 / 7;
    margin: 0 auto;
  }
  .over {
    position: absolute;
    inset: 0;
  }
  figcaption {
    margin-top: 3px;
    font-size: var(--mc-small-10, 10px);
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    opacity: 0.75;
  }
  .sets {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 10px;
  }
  .set {
    display: block;
    width: 44px;
    aspect-ratio: 5 / 7;
  }
  .facts {
    margin-top: 10px;
  }
`;
// src/components/civil-war/mc-civil-summary/McCivilSummary.ts
/**
* # Civil War summary
* The whole scenario at a glance: the leader's picture with the first facts beside it, the two main scheme stage cards
* (a mouse over one opens the card hover; a tap reads it), the chosen sets as card pictures, then the rest of the facts. A
* hidden item (Random and blind) is a card back, never its face, and the caption says "Hidden".
*
* @element mc-civil-summary
* @prop view - `BuilderView`.
* @prop pictures - `CivilPictures`.
* @fires mc-civil-war - `inspect` to read a stage.
*/
var McCivilSummary = class extends i$1 {
	static styles = [McCivilSummaryStyles];
	static properties = {
		view: { attribute: false },
		pictures: { attribute: false }
	};
	constructor() {
		super();
		this.view = null;
		this.pictures = null;
		new FeatureRelay(this, CIVIL_WAR_FEATURE);
	}
	render() {
		const view = this.view;
		const pictures = this.pictures;
		if (!view || !pictures) return A;
		const art = view.summaryArt;
		return b`<div class="head">
        <mc-picture-tile
          class="leader"
          .picture=${pictures.leader(art.leader.scenarioId, art.leader.cardId)}
          frame="1.5"
          ground="parchment"
        ></mc-picture-tile>
        <div class="lines">
          ${view.summary.slice(0, 3).map((line, index) => b`<p class=${index === 0 ? "first" : ""}>${line}</p>`)}
        </div>
      </div>
      <div class="stages">
        ${art.stages.map((stage) => stage.hidden ? b`<figure>
                <mc-picture-tile
                  class="back"
                  .picture=${pictures.back}
                  frame="1.5"
                  ground="parchment"
                ></mc-picture-tile>
                <figcaption>${stage.name}</figcaption>
              </figure>` : b`<figure>
                <div class="card">
                  <mc-card-art
                    .picture=${pictures.face(stage.face)}
                    .cardId=${stage.face?.cardId ?? ""}
                    .face=${stage.face?.face}
                  ></mc-card-art>
                  ${stage.face ? b`<mc-hit-area
                          class="over"
                          .action=${{
			type: "inspect",
			cardId: stage.face.cardId,
			face: stage.face.face
		}}
                        ></mc-hit-area>` : A}
                </div>
                <figcaption>${stage.name}</figcaption>
              </figure>`)}
      </div>
      <div class="sets">
        ${art.setsHidden ? Array.from({ length: art.setCount }, () => b`<mc-picture-tile
                    class="set"
                    .picture=${pictures.back}
                    frame="1"
                    ground="parchment"
                  ></mc-picture-tile>`) : art.sets.map((set) => b`<mc-card-art
                    class="set"
                    .picture=${pictures.face(set.faces[0] ?? null)}
                    .cardId=${set.faces[0]?.cardId ?? ""}
                    .face=${set.faces[0]?.face}
                  ></mc-card-art>`)}
      </div>
      <div class="facts">
        ${view.summary.slice(3).map((line) => b`<p>${line}</p>`)}
        ${view.expertNote ? b`<p>${view.expertNote}</p>` : A}
      </div>`;
	}
};
// src/components/civil-war/mc-civil-summary/mc-civil-summary.ts
if (!customElements.get("mc-civil-summary")) customElements.define("mc-civil-summary", McCivilSummary);
// src/components/civil-war/mc-civil-review/mc-civil-review.styles.ts
var McCivilReviewStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 12px;
    color: var(--mc-text-ink);
  }
  mc-press-card {
    display: block;
    font-weight: 800;
    font-size: var(--mc-small-13, 13px);
  }
  .row {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
    gap: 10px;
  }
  .pins {
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr));
  }
  .note {
    margin-top: 4px;
    font-weight: 400;
    font-size: var(--mc-small-11, 11px);
    line-height: 1.35;
    opacity: 0.75;
  }
`;
// src/components/civil-war/mc-civil-review/McCivilReview.ts
var act = (action) => ({
	type: "act",
	action
});
/**
* # Civil War review
* Step 5: the scenario summary (here only where the review column is not beside it: tablet and phone), the Preconstructed
* button, Standard or Expert, the three "keep" pins Random reads, and the game mode. Each is a press card, the chosen one
* red-bordered; a mode that is not offered is faded, and its note says why.
*
* @element mc-civil-review
* @prop view - `BuilderView`.
* @prop pictures - `CivilPictures`.
* @attr with-summary - Show the summary above (no review column beside the step).
* @fires mc-civil-war - `{ type: "act", action }`.
*/
var McCivilReview = class extends i$1 {
	static styles = [McCivilReviewStyles];
	static properties = {
		view: { attribute: false },
		pictures: { attribute: false },
		withSummary: {
			type: Boolean,
			attribute: "with-summary"
		}
	};
	constructor() {
		super();
		this.view = null;
		this.pictures = null;
		this.withSummary = false;
		new FeatureRelay(this, CIVIL_WAR_FEATURE);
	}
	render() {
		const view = this.view;
		if (!view) return A;
		return b`${this.withSummary ? b`<mc-civil-summary .view=${view} .pictures=${this.pictures}></mc-civil-summary>` : A}
      <mc-press-card
        class="pre"
        .stop=${"civil:preconstructed"}
        ?dim=${!view.preconstructedEnabled}
        .action=${act("civil:preconstructed")}
        >${view.preconstructedLabel}</mc-press-card
      >
      <div class="row">
        ${c(view.difficultyChoices, (choice) => choice.action, (choice) => b`<mc-press-card .stop=${choice.action} ?selected=${choice.selected} .action=${act(choice.action)}>
              <div class="name">${choice.name}</div>
              <div class="note">${choice.description}</div>
            </mc-press-card>`)}
      </div>
      <div class="row pins">
        ${c(view.randomPins, (pin) => pin.action, (pin) => b`<mc-press-card .stop=${pin.action} ?selected=${pin.on} .action=${act(pin.action)}
              >${pin.label}</mc-press-card
            >`)}
      </div>
      <div class="row">
        ${c(view.modeOptions, (mode) => mode.id, (mode) => b`<mc-press-card
              .stop=${`civil:mode:${mode.id}`}
              ?selected=${mode.selected}
              ?dim=${!mode.enabled}
              .action=${act(`civil:mode:${mode.id}`)}
              >${mode.label} · ${mode.note}</mc-press-card
            >`)}
      </div>`;
	}
};
// src/components/civil-war/mc-civil-review/mc-civil-review.ts
if (!customElements.get("mc-civil-review")) customElements.define("mc-civil-review", McCivilReview);
// src/components/civil-war/mc-civil-sets/mc-civil-sets.styles.ts
var McCivilSetsStyles = i`
  :host {
    display: block;
    color: var(--mc-text-ink);
  }
  .counter {
    margin: 0 0 12px;
    font-weight: 800;
    font-size: var(--mc-small-13, 13px);
  }
  section {
    margin-bottom: 16px;
  }
  .label {
    margin: 0 0 6px;
    font-size: var(--mc-small-11, 11px);
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    opacity: 0.7;
  }
  .fold {
    display: block;
    margin-bottom: 8px;
    font-weight: 800;
    font-size: var(--mc-small-13, 13px);
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 290px), 1fr));
    gap: 10px;
  }
  mc-set-tile {
    --tile-height: 84px;
    /* The picture is 5:7 and 74px tall: the words clear it. */
    --pic-room: 64px;
  }
`;
// src/components/civil-war/mc-civil-sets/McCivilSets.ts
/**
* # Civil War modular sets
* Step 4: the counter line, then the candidate sets in sections (this side's, the others, and the other side's behind a
* fold). Each set is the shared `mc-set-tile` (the tile Set up the table draws too; this screen maps its neutral `mc-set-tile` event to its own; its stops are `civil:set:<id>`): a white tile with the set's
* most recognizable card, its name and a line of "Recommended", why it cannot be picked now or its card count, red-bordered
* when chosen, faded when it cannot be picked; a tap picks it and its picture or "Cards" tab opens the cards in the set. A
* blind scenario shows only how many are chosen.
*
* @element mc-civil-sets
* @prop modular - `ModularStepView`.
* @prop pictures - `CivilPictures`.
* @attr mode - wide | tablet | phone.
* @fires mc-civil-war - `act` for a tile or the fold, `sheet` to open its cards.
*/
var McCivilSets = class extends i$1 {
	static styles = [McCivilSetsStyles];
	static properties = {
		modular: { attribute: false },
		pictures: { attribute: false },
		mode: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.modular = null;
		this.pictures = null;
		this.mode = "wide";
		new FeatureRelay(this, CIVIL_WAR_FEATURE);
	}
	/** The neutral tile's event, as the builder's: a toggle is the tile's builder action, the cards open the sheet. */
	#tileSaid(tile, event) {
		event.stopPropagation();
		if (event.detail.type === "toggle") this.#say({
			type: "act",
			action: tile.action
		});
		else this.#say({
			type: "sheet",
			id: event.detail.id
		});
	}
	#say(detail) {
		this.dispatchEvent(new CustomEvent(CIVIL_WAR_EVENT, {
			detail,
			bubbles: true,
			composed: true
		}));
	}
	#tileOf(tile) {
		const face = tile.faces[0];
		const count = [tPlural("tableSetup.cardsN", tile.cardCount), tile.descriptor].filter((x) => Boolean(x)).join(" · ");
		const recommended = tile.recommended ? t("civilWar.recommended") : null;
		const label = [
			recommended,
			tile.capNote ?? null,
			tile.disabledReason ?? count
		].filter(Boolean).join(" · ");
		return {
			id: tile.id,
			name: tile.name,
			label: tile.enabled || tile.capNote ? [
				recommended,
				tile.capNote ?? null,
				count
			].filter(Boolean).join(" · ") : label,
			selected: tile.selected,
			barred: false,
			dim: !tile.enabled,
			picture: face && this.pictures ? {
				source: this.pictures.face(face),
				cardId: face.cardId,
				face: face.face
			} : null,
			fan: this.pictures ? tile.faces.slice(0, 3).map((f) => ({
				source: this.pictures.face(f),
				cardId: f.cardId,
				face: f.face,
				landscape: f.landscape
			})) : []
		};
	}
	render() {
		const modular = this.modular;
		if (!modular) return A;
		const counter = modular.hidden ? t("civilWar.setsHidden", { chosen: modular.chosen }) : `${modular.counterLine}${modular.hint ? ` ${modular.hint}.` : ""}`;
		const tileMode = this.mode === "phone" ? "phone" : "wide";
		return b`<p class="counter">${counter}</p>
      ${c(modular.sections, (section) => section.key, (section) => b`<section>
            ${section.key === "otherSide" ? b`<mc-press-card
                    class="fold"
                    .stop=${"civil:other-side"}
                    .action=${{
			type: "act",
			action: "civil:other-side"
		}}
                    >${section.expanded ? `▾ ${t("civilWar.otherSideOpen", { label: section.label })}` : `▸ ${section.collapsedLine ?? section.label}`}</mc-press-card
                  >` : b`<h3 class="label">${section.label}</h3>`}
            <div class="tiles">
              ${c(section.tiles, (tile) => tile.id, (tile) => b`<mc-set-tile
                    stop-prefix="civil:set:"
                    mode=${tileMode}
                    .tile=${this.#tileOf(tile)}
                    @mc-set-tile=${(event) => this.#tileSaid(tile, event)}
                  ></mc-set-tile>`)}
            </div>
          </section>`)}`;
	}
};
// src/components/civil-war/mc-civil-sets/mc-civil-sets.ts
if (!customElements.get("mc-civil-sets")) customElements.define("mc-civil-sets", McCivilSets);
// src/components/civil-war/mc-civil-sheet/mc-civil-sheet.styles.ts
var McCivilSheetStyles = i`
  :host {
    position: absolute;
    inset: 0;
    z-index: 5;
    --dialog-width: 900px;
  }
  .intro {
    margin: 0;
    font-size: var(--mc-small-12, 12px);
    opacity: 0.75;
  }
  .cells {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
    gap: 10px;
  }
  mc-card-art {
    display: block;
    width: 100%;
    aspect-ratio: 5 / 7;
    margin-bottom: 4px;
  }
  mc-card-art.landscape {
    aspect-ratio: 7 / 5;
  }
  .name {
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    line-height: 1.25;
  }
  .type {
    margin-top: 2px;
    font-size: var(--mc-small-10, 10px);
    letter-spacing: 0.08em;
    text-transform: uppercase;
    opacity: 0.7;
  }
  .footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 10px;
  }
  mc-hint-button {
    height: 46px;
    min-width: 140px;
  }
`;
// src/components/civil-war/mc-civil-sheet/McCivilSheet.ts
/**
* # Civil War set sheet
* "Cards in this set": an `mc-dialog` over the dimmed screen listing every distinct card in a modular set, a card per cell
* with its name and a caption (its copy count, "x2", and its type in words, both from `copy`). A tap reads the card in Inspect, a mouse over a picture opens the
* card hover. Add this set / Remove this set (primary; dimmed with the builder's reason when the set cannot be picked) and Close
* sit in the footer; a tap on the scrim closes it. The sheet owns the keys while it is open: its stops are
* `civil:sheet:card:<i>`, `civil:sheet:action` and `civil:sheet:close`.
*
* @element mc-civil-sheet
* @prop sheet - `SetSheetView`.
* @prop pictures - `CivilPictures`.
* @prop copy - `CivilSheetCopy`: the intro, the two button labels and the card captions, already translated.
* @attr set-id - The set's id.
* @attr enabled - The set can be picked or removed.
* @attr reason - Why it cannot, or empty.
* @fires mc-civil-war - `inspect` to read a card, `act` for `civil:set:<id>`, `sheet` with null to close.
*/
var McCivilSheet = class extends i$1 {
	static styles = [McCivilSheetStyles];
	static properties = {
		sheet: { attribute: false },
		pictures: { attribute: false },
		setId: {
			type: String,
			attribute: "set-id"
		},
		copy: { attribute: false },
		enabled: { type: Boolean },
		reason: { type: String }
	};
	constructor() {
		super();
		this.sheet = null;
		this.pictures = null;
		this.setId = "";
		this.copy = null;
		this.enabled = false;
		this.reason = "";
		new FeatureRelay(this, CIVIL_WAR_FEATURE);
	}
	/** The scrolling body (the stick and the Page keys move it). */
	get scroller() {
		return this.renderRoot.querySelector("mc-dialog")?.body ?? null;
	}
	#say(detail) {
		this.dispatchEvent(new CustomEvent(CIVIL_WAR_EVENT, {
			detail,
			bubbles: true,
			composed: true
		}));
	}
	render() {
		const { sheet, copy } = this;
		if (!sheet || !copy) return A;
		const close = (event) => {
			event.stopPropagation();
			this.#say({
				type: "sheet",
				id: null
			});
		};
		const dismiss = (event) => {
			if (ownedDialogDismiss(event)) this.#say({
				type: "sheet",
				id: null
			});
		};
		return b`<mc-dialog .heading=${sheet.name} tall @mc-dialog-dismiss=${dismiss}>
      <p slot="intro" class="intro">${copy.intro}</p>
      <div class="cells">
        ${c(sheet.cards, (card) => `${card.face.cardId}:${card.face.face}`, (card, index) => b`<div class="cell">
              <mc-press-card
                .stop=${`civil:sheet:card:${index}`}
                .action=${{
			type: "inspect",
			cardId: card.face.cardId,
			face: card.face.face
		}}
                .holdAction=${{
			type: "inspect",
			cardId: card.face.cardId,
			face: card.face.face
		}}
              >
                <mc-card-art
                  class=${card.face.landscape ? "landscape" : ""}
                  .picture=${this.pictures?.face(card.face) ?? null}
                  .cardId=${card.face.cardId}
                  .face=${card.face.face}
                ></mc-card-art>
                <div class="name">${card.face.name}</div>
                <div class="type">${copy.captions[index] ?? ""}</div>
              </mc-press-card>
            </div>`)}
      </div>
      <div slot="footer" class="footer">
        <mc-hint-button
          kind="primary"
          data-stop="civil:sheet:action"
          .label=${copy.action}
          ?disabled=${!this.enabled}
          .reason=${this.reason}
          @mc-press=${(event) => {
			event.stopPropagation();
			this.#say({
				type: "act",
				action: `civil:set:${this.setId}`
			});
		}}
        ></mc-hint-button>
        <mc-hint-button
          kind="secondary"
          data-stop="civil:sheet:close"
          .label=${copy.close}
          @mc-press=${close}
        ></mc-hint-button>
      </div>
    </mc-dialog>`;
	}
};
// src/components/civil-war/mc-civil-sheet/mc-civil-sheet.ts
if (!customElements.get("mc-civil-sheet")) customElements.define("mc-civil-sheet", McCivilSheet);
// src/components/civil-war/mc-civil-sides/mc-civil-sides.styles.ts
var McCivilSidesStyles = i`
  :host {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
    gap: 12px;
    color: var(--mc-text-ink);
  }
  .title {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 10px;
  }
  .name {
    font-family: var(--mc-font-display);
    font-size: 24px;
    letter-spacing: 0.03em;
  }
  .shape {
    flex: none;
    width: 22px;
    height: 22px;
    background: var(--mc-fill-ink);
  }
  .triangle {
    clip-path: polygon(50% 0, 100% 100%, 0 100%);
  }
  .leaders {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
    gap: 10px;
  }
  figure {
    margin: 0;
  }
  mc-picture-tile {
    display: block;
    aspect-ratio: 5 / 7;
    width: 100%;
  }
  figcaption {
    margin-top: 4px;
    font-weight: 800;
    font-size: var(--mc-small-13, 13px);
  }
`;
// src/components/civil-war/mc-civil-sides/McCivilSides.ts
/**
* # Civil War sides
* Step 1: the two sides as two cards, each a distinct shape (a square for one, a triangle for the other: never colour
* alone), the side's name and its leaders (a picture and a name each). The chosen side is the red-bordered card.
*
* @element mc-civil-sides
* @prop sides - `SideChoice[]`.
* @prop pictures - `CivilPictures`.
* @fires mc-civil-war - `{ type: "act", action }`.
*/
var McCivilSides = class extends i$1 {
	static styles = [McCivilSidesStyles];
	static properties = {
		sides: { attribute: false },
		pictures: { attribute: false }
	};
	constructor() {
		super();
		this.sides = [];
		this.pictures = null;
		new FeatureRelay(this, CIVIL_WAR_FEATURE);
	}
	render() {
		const pictures = this.pictures;
		return b`${c(this.sides, (side) => side.action, (side, index) => b`<mc-press-card
          .stop=${side.action}
          ?selected=${side.selected}
          .action=${{
			type: "act",
			action: side.action
		}}
        >
          <div class="title">
            <span class=${index === 0 ? "shape square" : "shape triangle"} aria-hidden="true"></span>
            <span class="name">${side.name}</span>
          </div>
          <div class="leaders">
            ${side.leaders.map((leader) => b`<figure>
                  <mc-picture-tile
                    .picture=${pictures?.leader(leader.scenarioId, leader.cardId) ?? null}
                    frame="1.5"
                    ground="parchment"
                  ></mc-picture-tile>
                  <figcaption>${leader.name}</figcaption>
                </figure>`)}
          </div>
        </mc-press-card>`)}`;
	}
};
// src/components/civil-war/mc-civil-sides/mc-civil-sides.ts
if (!customElements.get("mc-civil-sides")) customElements.define("mc-civil-sides", McCivilSides);
// src/components/civil-war/mc-civil-stages/mc-civil-stages.styles.ts
var McCivilStagesStyles = i`
  :host {
    display: block;
    color: var(--mc-text-ink);
  }
  section {
    margin-bottom: 14px;
  }
  .label {
    margin: 0 0 6px;
    font-size: var(--mc-small-11, 11px);
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    opacity: 0.7;
  }
  .options {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr));
    gap: 12px;
  }
  .option {
    position: relative;
  }
  .face mc-card-art {
    display: block;
    width: 100%;
    aspect-ratio: 7 / 5;
    margin-bottom: 6px;
  }
  .name {
    font-weight: 800;
    font-size: var(--mc-small-13, 13px);
  }
  .threat {
    margin-top: 2px;
    font-size: var(--mc-small-10, 10px);
    font-weight: 800;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    opacity: 0.75;
  }
  .gist {
    margin-top: 4px;
    font-size: var(--mc-small-11, 11px);
    line-height: 1.35;
    opacity: 0.8;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .read {
    display: block;
    margin-top: 8px;
    padding-top: 6px;
    border-top: 1px solid color-mix(in srgb, var(--mc-line-ink) 50%, transparent);
    font-weight: 800;
    font-size: var(--mc-small-12, 12px);
  }
  .strip {
    position: absolute;
    left: 8px;
    right: 8px;
    bottom: 6px;
    height: 28px;
  }
  .hidden {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .back {
    width: 70px;
    aspect-ratio: 5 / 7;
  }
  .summary {
    margin: 8px 0 0;
    font-weight: 800;
    font-size: var(--mc-small-13, 13px);
  }
`;
// src/components/civil-war/mc-civil-stages/McCivilStages.ts
/**
* # Civil War main scheme
* Step 3: a row per main scheme stage, each offering cards: the stage's printed card (a mouse over it opens the card
* hover), its name, target threat ("Recommended" in words), a gist and a "Read card ▸" strip. A blind scenario shows the
* encounter card back and "Stage 2: hidden", never the face. The chosen option is red-bordered. A hold or the strip reads
* the card in Inspect, with "Choose this stage" when it is not chosen.
*
* @element mc-civil-stages
* @prop rows - `StageRowView[]`.
* @prop pictures - `CivilPictures`.
* @attr summary - The sentence under the rows ("Public Outrage, then No Going Back.").
* @fires mc-civil-war - `act` for an option, `inspect` to read it.
*/
var McCivilStages = class extends i$1 {
	static styles = [McCivilStagesStyles];
	static properties = {
		rows: { attribute: false },
		pictures: { attribute: false },
		summary: { type: String },
		words: { attribute: false }
	};
	constructor() {
		super();
		this.rows = [];
		this.pictures = null;
		this.summary = "";
		this.words = null;
		new FeatureRelay(this, CIVIL_WAR_FEATURE);
	}
	#read(option) {
		const face = option.face;
		if (!face) return null;
		return {
			type: "inspect",
			cardId: face.cardId,
			face: face.face,
			...option.selected ? {} : { choice: {
				optionId: option.action,
				label: this.words?.chooseStage ?? ""
			} }
		};
	}
	render() {
		const pictures = this.pictures;
		return b`${c(this.rows, (row) => row.stageNumber, (row) => b`<section>
            <h3 class="label">${row.label}</h3>
            ${row.hidden ? b`<div class="hidden">
                    <mc-picture-tile
                      class="back"
                      .picture=${pictures?.back ?? null}
                      frame="1.5"
                      ground="parchment"
                    ></mc-picture-tile>
                    <span class="name">${this.words?.stageHidden ?? ""}</span>
                  </div>` : b`<div class="options">
                    ${c(row.options, (option) => option.action, (option) => b`<div class="option">
                          <mc-press-card
                            .stop=${option.action}
                            ?selected=${option.selected}
                            .action=${{
			type: "act",
			action: option.action
		}}
                            .holdAction=${this.#read(option)}
                          >
                            <div class="face">
                              <mc-card-art
                                .picture=${pictures?.face(option.face) ?? null}
                                .cardId=${option.face?.cardId ?? ""}
                                .face=${option.face?.face}
                              ></mc-card-art>
                            </div>
                            <div class="name">${option.name}</div>
                            <div class="threat">
                              ${option.targetThreat}${option.recommended ? ` · ${this.words?.recommended ?? ""}` : A}
                            </div>
                            <div class="gist">${option.gist}</div>
                            <span class="read">${this.words?.readCard ?? ""}</span>
                          </mc-press-card>
                          ${option.face ? b`<mc-hit-area class="strip" .action=${this.#read(option)}></mc-hit-area>` : A}
                        </div>`)}
                  </div>`}
          </section>`)}
      <p class="summary">${this.summary || (this.words?.stageHiddenSentence ?? "")}</p>`;
	}
};
// src/components/civil-war/mc-civil-stages/mc-civil-stages.ts
if (!customElements.get("mc-civil-stages")) customElements.define("mc-civil-stages", McCivilStages);
// src/views/civil-war/mc-civil-war-page/mc-civil-war-page.styles.ts
/** Paper under an ink bar: the rail, the scrolling step and (wide) the review column in a grid, the foot sticky under them. */
var McCivilWarPageStyles = i`
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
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
    --gutter: 20px;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  :host([mode="phone"]) {
    --gutter: 12px;
  }
  .bar {
    flex: none;
  }
  .main {
    flex: 1 1 0;
    min-height: 0;
    display: grid;
    grid-template-columns: 240px minmax(0, 1fr);
    gap: var(--gutter);
    padding: 12px var(--gutter) 0;
  }
  :host([mode="wide"]) .main {
    grid-template-columns: 240px minmax(0, 1fr) 320px;
  }
  :host([mode="phone"]) .main {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
    gap: 8px;
  }
  .rail {
    align-self: start;
  }
  .body {
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding-bottom: 16px;
  }
  .step {
    max-width: 980px;
  }
  .review {
    min-height: 0;
    overflow-y: auto;
  }
  .foot {
    flex: none;
    padding: 10px var(--gutter);
    background: var(--mc-fill-paper);
    border-top: 2px solid var(--mc-line-ink);
  }
  @media (prefers-reduced-motion: reduce) {
    * {
      transition: none !important;
      animation: none !important;
    }
  }
`;
// src/views/civil-war/mc-civil-war-page/McCivilWarPage.ts
/**
* # Civil War builder (page)
* The builder as one element that composes sections and holds no state: the ink `mc-top-bar` (the title, the status line as
* its subtitle, "Show me" at the end of a blind build), the step rail (a bar of numbers on a phone), the active step
* (sides, leaders, main scheme, modular sets or review) in one natively scrolling body, on a desktop the summary in a column
* beside it, and the sticky foot. The "cards in this set" sheet covers it while open. The scene mounts it, sets `model` and
* hears `mc-civil-war`.
*
* @element mc-civil-war-page
* @prop model - `CivilPageModel`.
* @attr mode - wide | tablet | phone, from the model.
* @fires mc-civil-war - Any section's `CivilWarEventDetail`; `{ type: "act", action: "civil:back" }` from the bar.
*/
var McCivilWarPage = class extends i$1 {
	static styles = [ThemeStyles, McCivilWarPageStyles];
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
		new FeatureRelay(this, CIVIL_WAR_FEATURE);
	}
	willUpdate() {
		this.mode = this.model?.mode ?? "wide";
	}
	/** The scrolling body: the sheet's while it is open, else the step's. */
	get scroller() {
		return this.renderRoot.querySelector("mc-civil-sheet")?.scroller ?? this.renderRoot.querySelector(".body");
	}
	#say(detail) {
		this.dispatchEvent(new CustomEvent(CIVIL_WAR_EVENT, {
			detail,
			bubbles: true,
			composed: true
		}));
	}
	#step(m) {
		const view = m.view;
		switch (view.step) {
			case 1: return b`<mc-civil-sides .sides=${view.sideChoices} .pictures=${m.pictures}></mc-civil-sides>`;
			case 2: return b`<mc-civil-leaders
          .leaders=${view.leaderChoices}
          .pictures=${m.pictures}
          expert-note=${view.expertNote ?? ""}
        ></mc-civil-leaders>`;
			case 3: return b`<mc-civil-stages
          .rows=${view.stageRows}
          .pictures=${m.pictures}
          summary=${view.stageSummary}
          .words=${view.words}
        ></mc-civil-stages>`;
			case 4: return b`<mc-civil-sets .modular=${view.modular} .pictures=${m.pictures} mode=${m.mode}></mc-civil-sets>`;
			default: return b`<mc-civil-review
          .view=${view}
          .pictures=${m.pictures}
          ?with-summary=${m.mode !== "wide"}
        ></mc-civil-review>`;
		}
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const view = m.view;
		const phone = m.mode === "phone";
		const title = view.seal ? t("comp.builder.title") : phone ? view.steps[view.step - 1].phoneTitle : view.title;
		return b`<mc-top-bar
        class="bar"
        .heading=${title}
        .subtitle=${m.status}
        back-stop="civil:back"
        .backLabel=${m.bar.backLabel}
        .backGlyph=${m.bar.backGlyph}
        ?compact=${phone}
        @mc-press=${() => this.#say({
			type: "act",
			action: "civil:back"
		})}
      >
        ${view.blind ? b`<mc-hint-button
                slot="end"
                kind="onInk"
                data-stop="civil:blind:show"
                hug
                .label=${view.words.showMe}
                @mc-press=${(event) => {
			event.stopPropagation();
			this.#say({
				type: "act",
				action: "civil:blind:show"
			});
		}}
              ></mc-hint-button>` : A}
      </mc-top-bar>
      <div class="main">
        <mc-civil-rail class="rail" .steps=${view.steps} mode=${m.mode}></mc-civil-rail>
        <div class="body" data-key="builder-body"><div class="step">${this.#step(m)}</div></div>
        ${m.mode === "wide" ? b`<aside class="review">
                <mc-civil-summary .view=${view} .pictures=${m.pictures}></mc-civil-summary>
              </aside>` : A}
      </div>
      <mc-civil-foot
        class="foot"
        start-label=${view.seal ? t("comp.builder.seal") : view.words.start}
        start-reason=${view.startProblem ?? ""}
        random-label=${view.words.random}
        random-blind-label=${view.words.randomBlind}
        ?can-start=${view.canStart}
      ></mc-civil-foot>
      ${m.sheet ? b`<mc-civil-sheet
              .sheet=${m.sheet.view}
              .pictures=${m.pictures}
              set-id=${m.sheet.view.setId}
              .copy=${m.sheet.copy}
              ?enabled=${m.sheet.enabled}
              reason=${m.sheet.reason ?? ""}
            ></mc-civil-sheet>` : A}`;
	}
};
// src/views/civil-war/mc-civil-war-page/mc-civil-war-page.ts
if (!customElements.get("mc-civil-war-page")) customElements.define("mc-civil-war-page", McCivilWarPage);
// src/view/civil-sheet-copy.ts
/** The words of the Civil War "cards in this set" sheet, in the player's language (the presenter's, not the element's). */
var TYPE_KEYS = {
	minion: "setSheet.type.minion",
	side_scheme: "setSheet.type.sideScheme",
	attachment: "setSheet.type.attachment",
	treachery: "setSheet.type.treachery",
	environment: "setSheet.type.environment",
	obligation: "setSheet.type.obligation",
	ally: "setSheet.type.ally"
};
/** A card type as the sheet words it; a type with no word of its own reads as its key, as the English sheet has. */
function setSheetTypeWord(type, lang = artLanguageNow()) {
	const key = TYPE_KEYS[type];
	return key ? t(key, void 0, lang) : type;
}
/** The sheet's translated copy, reusing Set up the table's "Add this set" / "Remove this set" and the shared Close. */
function civilSheetCopyOf(sheet, picked, lang = artLanguageNow()) {
	const different = sheet.cards.length;
	return {
		intro: sheet.totalCards === 1 && different === 1 ? t("setSheet.introOnly", void 0, lang) : t("setSheet.intro", {
			cards: tPlural("tableSetup.cardsN", sheet.totalCards, void 0, lang),
			different: tPlural("setSheet.different", different, void 0, lang)
		}, lang),
		action: t(picked ? "tableSetup.removeSet" : "tableSetup.addSet", void 0, lang),
		close: t("common.close", void 0, lang),
		captions: sheet.cards.map((card) => `${card.copies > 1 ? `x${card.copies} · ` : ""}${setSheetTypeWord(card.type, lang)}`)
	};
}
// src/scenes/civil-war-builder.ts
/**
* The Civil War scenario builder (docs/phase7-wave10-client.md section 2): five steps (side, leader, main scheme, modular
* sets, review and play) over one draft. A thin view: `view/civil-war-builder-model.ts` decides every row, tile, reason and
* action string, and `@mc/cards`' offer (through the model) every refusal. This scene hands the model's view to the page,
* sends the action string a tap or key names to `applyBuilderAction`, and carries out the navigation effects it returns. It
* counts nothing and checks no side or stage itself.
*
* **The screen is one custom element**, `mc-civil-war-page` (`views/civil-war/`), composing the sections in
* `components/civil-war/` (the step rail, sides, leaders, main scheme, modular sets, review, summary, foot and the
* cards-in-this-set sheet) under an `mc-top-bar`. Every card picture is an `mc-card-art`, so a mouse over it opens the card
* hover popover and a hold reads it in Inspect. Every control is a focus stop keyed by its action string.
*
* Start hands the draft to Take your seats (docs 2.10), the way Scenario select's "Choose heroes" does. While the Civil War
* scenarios are not in the client pool (`content/pool.ts`; task C10) the hand-off is `blocked` and says so on the status
* line rather than starting a game the seats screen cannot build (`view/civil-war-entry.ts#handoffOf`).
*/
var LEADER_FOCUS = {
	x: .5,
	y: .12
};
var CivilWarBuilderScene = class extends __webpack_exports__default.Scene {
	#draft;
	#seedDecks = [];
	#step = 5;
	#status = null;
	#otherSideExpanded = false;
	#pins = {};
	#view = null;
	#model = null;
	#handoff = null;
	#stops = /* @__PURE__ */ new Map();
	#route = null;
	/** The open "cards in this set" sheet, by set id; null when closed. */
	#sheet = null;
	#mounted = null;
	#glyphs;
	#cardUi = null;
	#leases = new PictureLeases();
	/** Every draw's settle: only a settled, current draw of an open scene is wired. */
	#turns = new SceneRender(() => this.#mounted !== null);
	#statusShown = "";
	constructor() {
		super(SCENES.civilWarBuilder);
	}
	init(data) {
		this.#draft = data.draft;
		this.#seedDecks = data.seedDecks ?? [];
		this.#step = data.step ?? 5;
		this.#status = null;
		this.#otherSideExpanded = false;
		this.#pins = {};
		const sealing = sealingFor();
		if (sealing) this.#status = t("comp.builder.note", { side: t(`comp.side.${sealing}`) });
		this.#handoff = null;
		this.#sheet = null;
	}
	create() {
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		this.#turns.reopen();
		const { width, height } = this.scale.gameSize;
		const mounted = mountElement(this, "mc-civil-war-page", {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#mounted = mounted;
		const { region, element } = mounted;
		element.addEventListener("mc-civil-war", (event) => this.#heard(event.detail));
		const unbind = bindStopFocus(element, (key) => this.#route?.focusKey(key), { visibleOnly: true });
		this.#leases.watch(element);
		this.#glyphs = new ControlGlyphs(this, () => this.#draw());
		this.#cardUi = bindRegionCards(this, region, { inspect: (cardId, face) => {
			const card = CARDS_BY_ID.get(cardId);
			if (card) this.#inspect({
				cardId,
				face: face ?? defaultFaceFor(card)
			});
		} });
		this.scale.on("resize", this.#draw, this);
		const offLanguage = onLanguageChange(() => this.#draw());
		const offArt = onArtChange(() => this.#draw());
		this.game.events.on("mc-choice-toggle", this.#onInspectChoose, this);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			unbind();
			offLanguage();
			offArt();
			this.scale.off("resize", this.#draw, this);
			this.game.events.off("mc-choice-toggle", this.#onInspectChoose, this);
			this.#turns.close();
			this.#cardUi?.destroy();
			this.#cardUi = null;
			this.#glyphs.dispose();
			this.#leases.dispose();
			this.#mounted = null;
		});
		this.#route = new FocusRoute(this, {
			ring: domFocusRing,
			blocked: () => this.scene.isActive(SCENES.inspect),
			onCancel: () => this.#sheet !== null ? this.#setSheet(null) : this.#act("civil:back"),
			onScroll: (_dx, dy) => this.#mounted?.element.scroller?.scrollBy({ top: dy }),
			onFocusChange: (key) => {
				const reason = key && this.#view ? refusalOf(this.#view, key) : null;
				if (reason !== null) this.#showNotice(reason);
			}
		});
		this.#publishDebug();
		this.#draw();
		fadeScreenIn(this);
	}
	#context() {
		return {
			cards: CARDS_BY_ID,
			scenarios: WAVE10_SCENARIOS,
			encounterSets: POOL_ENCOUNTER_SETS,
			offer: offerOf(this.#draft),
			step: this.#step,
			otherSideExpanded: this.#otherSideExpanded,
			status: this.#status,
			extraSets: 0,
			pins: sealingFor() ? {
				...this.#pins,
				side: true
			} : this.#pins,
			random: cardsRandomizer,
			...sealingFor() ? { sealSide: sealingFor() } : {}
		};
	}
	#heard(detail) {
		switch (detail.type) {
			case "act": return this.#act(detail.action);
			case "inspect": return this.#inspect(detail);
			case "sheet": return this.#setSheet(detail.id);
		}
	}
	/** Sends one action string through the model and carries out what it asks of the scene. */
	#act(action) {
		const ctx = this.#context();
		const refusal = this.#view ? refusalOf(this.#view, action) : null;
		const result = applyBuilderAction(this.#draft, action, ctx);
		this.#draft = result.draft;
		this.#status = result.status ?? refusal;
		const effect = result.effect;
		if (effect?.kind === "step") {
			this.#step = effect.step;
			this.#mounted?.element.scroller?.scrollTo({ top: 0 });
		} else if (effect?.kind === "toggleOtherSide") this.#otherSideExpanded = !this.#otherSideExpanded;
		else if (effect?.kind === "back") {
			this.#leave();
			return;
		} else if (effect?.kind === "start") {
			if (this.#start()) return;
		} else if (effect?.kind === "pins") this.#pins = effect.pins;
		else if (effect?.kind === "random" && !result.status) {
			this.#step = 5;
			this.#mounted?.element.scroller?.scrollTo({ top: 0 });
		}
		this.#draw();
	}
	/** True when the scene navigated away. */
	#start() {
		const view = builderViewOf(this.#draft, this.#context());
		if (!view?.canStart) {
			this.#status = view?.startProblem ?? null;
			return false;
		}
		if (sealingFor()) return this.#seal();
		rememberBuild(this.#draft);
		const handoff = handoffOf(this.#draft, new Set(POOL_SCENARIOS.map((s) => s.id)));
		this.#handoff = handoff;
		if (handoff.kind === "blocked") {
			this.#status = handoff.message;
			return false;
		}
		this.scale.off("resize", this.#draw, this);
		goToScreen(this, SCENES.seats, {
			draft: handoff.draft,
			backTo: "civil-war-builder",
			...this.#seedDecks.length > 0 ? { seedDecks: this.#seedDecks } : {}
		});
		return true;
	}
	/** Competitive: sends this side's scenario to the room, sealed, and goes back to the lobby. Never kept anywhere else. */
	#seal() {
		const team = sealingFor();
		const sealed = team ? sealedScenarioOf(this.#draft, offerOf(this.#draft)) : null;
		if (!team || !sealed) return false;
		const room = roomState();
		const mine = room.competitive?.teams[team].seats ?? [];
		const heroes = room.seats.filter((seat) => mine.includes(seat.id)).map((seat) => seat.deck?.hero ?? null);
		const leaderCard = builderViewOf(this.#draft, this.#context())?.summaryArt.leader.cardId ?? "";
		const leader = CARDS_BY_ID.get(leaderCard)?.name ?? "";
		const clash = heroSharingLeaderTitle(heroes, leader, CARDS_BY_ID);
		if (clash) {
			this.#status = t("comp.builder.clash", {
				hero: clash,
				leader
			});
			this.#draw();
			return false;
		}
		submitScenario(sealed, team);
		stopSealing();
		this.scale.off("resize", this.#draw, this);
		goToScreen(this, SCENES.roomLobby);
		return true;
	}
	#leave() {
		if (sealingFor()) {
			stopSealing();
			this.scale.off("resize", this.#draw, this);
			goToScreen(this, SCENES.roomLobby);
			return;
		}
		rememberBuild(this.#draft);
		this.scale.off("resize", this.#draw, this);
		if (lastBuilderOrigin() === "title") {
			goToScreen(this, SCENES.title);
			return;
		}
		goToScreen(this, SCENES.scenarioSelect, {
			draft: this.#draft,
			...this.#seedDecks.length > 0 ? { seedDecks: this.#seedDecks } : {}
		});
	}
	/** Says a refusal on the status line without drawing the page again (the ring just moved onto a disabled tile). */
	#showNotice(text) {
		this.#status = text;
		this.#statusShown = text;
		if (this.#mounted && this.#model) this.#mounted.element.model = {
			...this.#model,
			status: text
		};
	}
	#setSheet(id) {
		this.#sheet = id;
		this.#draw();
		if (id === null) return;
		this.#mounted?.element.scroller?.scrollTo({ top: 0 });
	}
	#inspect(card) {
		this.scene.launch(SCENES.inspect, {
			card: {
				cardId: card.cardId,
				face: card.face
			},
			...card.choice ? { choice: card.choice } : {}
		});
		this.scene.bringToTop(SCENES.inspect);
	}
	/** Inspect's "Choose this ..." button: the same action string a tap on the choice sends. */
	#onInspectChoose(optionId) {
		if (optionId.startsWith("civil:")) this.#act(optionId);
	}
	/** What a picture hands its tile: the leased URL, the words it says while it has none, and how it fills the box. */
	#picture(source, missing, cover) {
		const held = this.#leases.image(source);
		return {
			src: held.src,
			fill: "var(--mc-fill-parchment)",
			...missing ? { missing } : {},
			...cover ? { cover } : {},
			...held.retry !== void 0 ? { retry: held.retry } : {}
		};
	}
	#picturesOf() {
		return {
			leader: (scenarioId, cardId) => {
				const picture = villainArtFor(ART_CATALOG, scenarioId);
				const card = CARDS_BY_ID.get(cardId);
				const source = picture ? {
					key: picture.url,
					url: picture.url
				} : card ? artFor(card, {
					kind: "villainStage",
					sideIndex: 0,
					stageIndex: 0
				}) : null;
				return this.#picture(source, card?.name ?? "", LEADER_FOCUS);
			},
			face: (face) => this.#picture(face ? artFor(CARDS_BY_ID.get(face.cardId), face.face) : null, face?.name ?? ""),
			back: this.#picture(artFor(void 0, {
				kind: "back",
				back: "encounter"
			}), "")
		};
	}
	#draw() {
		const mounted = this.#mounted;
		if (!mounted) return;
		const { region, element } = mounted;
		const view = builderViewOf(this.#draft, this.#context());
		if (!view) {
			this.#leave();
			return;
		}
		this.#view = view;
		resetHoverCards(this);
		const { width, height } = this.scale.gameSize;
		const form = formFactorFor(width, height);
		const mode = form === "phone" || form === "phoneLandscape" ? "phone" : form === "desktop" ? "wide" : "tablet";
		this.#glyphs.reset();
		const backGlyph = this.#glyphs.glyph("back", ["cancel"], "ink", 44);
		this.#glyphs.settled();
		this.#leases.begin();
		this.#statusShown = view.statusLine ?? defaultStatusOf(view);
		const sheetId = this.#sheet;
		let sheet = null;
		if (sheetId !== null) {
			const tile = view.modular.sections.flatMap((s) => s.tiles).find((tileView) => tileView.id === sheetId);
			const sheetView = setSheetFor(this.#context(), sheetId);
			sheet = {
				view: sheetView,
				copy: civilSheetCopyOf(sheetView, tile?.selected ?? false),
				enabled: tile?.enabled ?? false,
				reason: tile && !tile.enabled ? tile.disabledReason ?? null : null
			};
		}
		this.#model = {
			mode,
			view,
			pictures: this.#picturesOf(),
			bar: {
				backLabel: mode === "phone" ? "◂" : "◂ " + t("guide.back"),
				backGlyph: hintGlyphOf(backGlyph)
			},
			status: this.#statusShown,
			sheet
		};
		region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		element.model = this.#model;
		this.#turns.render(element, () => {
			this.#leases.end();
			this.#syncStops(view);
			this.#cardUi?.hover.onDraw();
		});
	}
	/** The route's stops: the page's `data-stop` parts, in the model's own order, or the sheet's alone while it is open. */
	#syncStops(view) {
		const mounted = this.#mounted;
		if (!mounted || !this.#route) return;
		const { region, element } = mounted;
		this.#stops = focusStopsOf(element, (target) => region.rectOf(target));
		let order = view.focusOrder;
		if (this.#sheet !== null) order = [
			...[...this.#stops.keys()].filter((key) => key.startsWith("civil:sheet:card:")),
			"civil:sheet:action",
			"civil:sheet:close"
		];
		this.#route.set(order.filter((key) => this.#stops.has(key)), this.#stops);
	}
	/** Dev e2e hook (never referenced by product code): the view, the draft, and `act` to send an action string. */
	#publishDebug() {
		const pictures = (selector, within = "any") => {
			const found = [];
			const visit = (node) => {
				for (const child of node.querySelectorAll("*")) {
					const inSet = child.getRootNode().host?.tagName === "MC-SET-TILE";
					if (child.matches(selector) && (within === "any" || within === "set" === inSet)) found.push(child);
					if (child.shadowRoot) visit(child.shadowRoot);
				}
			};
			if (this.#mounted?.element.shadowRoot) visit(this.#mounted.element.shadowRoot);
			const drawn = found.filter((one) => (one.picture?.src ?? null) !== null).length;
			return {
				drawn,
				waiting: found.length - drawn
			};
		};
		window.__mcBuilderDebug = {
			view: () => this.#view,
			draft: () => this.#draft,
			act: (action) => this.#act(action),
			status: () => this.#statusShown,
			thumbs: () => ({
				leader: pictures("mc-picture-tile:not(.back):not(.set)", "other"),
				card: (() => {
					const faces = pictures("mc-card-art");
					const sets = pictures("mc-picture-tile:not(.back):not(.set)", "set");
					return {
						drawn: faces.drawn + sets.drawn,
						waiting: faces.waiting + sets.waiting
					};
				})(),
				back: pictures("mc-picture-tile.back, mc-picture-tile.set"),
				sheet: this.#sheet
			}),
			focused: () => this.#route?.focused ?? null,
			handoff: () => this.#handoff,
			cardSize: () => cardSizeFactor(appSession().settings.cardSize),
			stops: () => [...this.#stops].map(([key, stop]) => ({
				key,
				...typeof stop.rect === "function" ? stop.rect() : stop.rect
			}))
		};
	}
};
export { CivilWarBuilderScene };
