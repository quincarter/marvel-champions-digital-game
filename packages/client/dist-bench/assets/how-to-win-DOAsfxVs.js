import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { G as i$1, J as b, K as A, X as i, a as focusStopsOf, f as mountElement, r as bindStopFocus, t as domFocusRing, w as CardWatchController } from "./dom-ring-DIjOu6gq.js";
import { n as learnEvent, t as LearnElement } from "./LearnElement-DqgWMqT4.js";
import { t as LearnResponsiveStyles } from "./learn-responsive.styles-CJqrAAPM.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { l as resetHoverCards } from "./card-hover-preview-CFsrLbyE.js";
import { n as howToWinContent, t as EVERY_ROUND_STEP_KEYS } from "./how-to-win-model-BRUiQlFo.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { n as termTextModelOf, r as tooltipContentOf } from "./term-text-model-DQS9Vdfn.js";
import { t as CARDS_BY_ID } from "./pool-H7vPnMc2.js";
import { l as refreshPackArt, t as PackLeases } from "./pack-art-B4J1_eE9.js";
import { o as artFor, s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { n as loadCardNames, r as localizedNameOf, t as cardNamesReady } from "./card-names-BMYNKMU4.js";
import { i as setGuidePrefs, t as guidePrefs } from "./guide-store-BNm0s3vv.js";
import { o as markLessonDone } from "./guide-prefs-CzNMKVzA.js";
import { t as startTutorialGame } from "./start-tutorial-BTDlHklG.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { t as bindRegionCards } from "./region-card-interaction-BaZgYlRV.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { a as tPlural, i as t } from "./translate-7QrPtBxA.js";
import { i as onLanguageChange, r as onArtChange } from "./language-change-FOdj55m0.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/components/learn/mc-win-title/mc-win-title.styles.ts
var McWinTitleStyles = i`
  :host {
    display: block;
    font-family: var(--mc-font-display);
    color: var(--mc-text-ink);
  }
  .line {
    margin: 0;
    font-weight: 400;
    font-size: var(--title-size, 30px);
    line-height: 1;
    text-transform: uppercase;
  }
  .lose {
    color: var(--mc-text-red);
  }
`;
// src/components/learn/mc-win-title/McWinTitle.ts
/**
* # Win title
* How to win's two-line headline: the first line in ink ("ONE WAY TO WIN."), the second in Hero Red ("TWO WAYS TO LOSE.").
*
* @element mc-win-title
* @attr first - The first line, already translated.
* @attr second - The second line, already translated.
*/
var McWinTitle = class extends i$1 {
	static styles = [McWinTitleStyles];
	static properties = {
		first: { type: String },
		second: { type: String }
	};
	constructor() {
		super();
		this.first = "";
		this.second = "";
	}
	render() {
		return b`<h2 class="line">${this.first}</h2>
      <h2 class="line lose">${this.second}</h2>`;
	}
};
// src/components/learn/mc-win-title/mc-win-title.ts
if (!customElements.get("mc-win-title")) customElements.define("mc-win-title", McWinTitle);
// src/components/learn/mc-win-cards/mc-win-cards.styles.ts
var McWinCardsStyles = i`
  :host {
    display: grid;
    gap: 14px;
    min-height: 0;
  }
  /* Wide: the tall WIN card at the left, the two LOSE cards stacked at the right. */
  :host([mode="wide"]) {
    grid-template-columns: 46fr 54fr;
    grid-template-rows: minmax(0, 1fr) minmax(0, 1fr);
  }
  :host([mode="wide"]) .win {
    grid-row: 1 / span 2;
  }
  .win,
  .hero {
    --art-height: 100px;
  }
  .scheme {
    --art-height: 84px;
  }
  mc-win-card {
    min-height: 0;
  }
`;
// src/components/learn/mc-win-cards/McWinCards.ts
/**
* # Win cards
* The three cards of How to win: WIN (knock out the villain), LOSE (the main scheme finishes) and LOSE (you go down).
* Wide, the tall WIN card sits at the left and the two LOSE cards stack at the right; narrow, the three stack in a column.
* The scheme card's words carry the "threat" term (`mc-term-text`): its tip opens over the page, its glossary link and
* the tip opening are `mc-learn` events. The scans raise the card hover events, which pass through to the scene. Its
* `closeTip()` closes the open term tip and says whether one was open.
*
* @element mc-win-cards
* @prop input - What it shows (`WinCardsInput`).
* @attr mode - wide | narrow, set by the scene from the screen's shape.
* @fires mc-learn - `{ type: "glossary", heading }` and `{ type: "tip", open }`.
*/
var McWinCards = class extends LearnElement {
	static styles = [McWinCardsStyles];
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
		this.mode = "narrow";
	}
	/** Closes the open term tip; true when one was open (Escape then stays on the screen). */
	closeTip() {
		return this.renderRoot.querySelector("mc-term-text")?.closeTip() ?? false;
	}
	#card(model, className, layout, fill = false) {
		return b`<mc-win-card
      class=${className}
      tag=${model.tag}
      tone=${model.tone}
      heading=${model.heading}
      card-id=${model.cardId}
      art=${model.art}
      layout=${layout}
      ?fill=${fill}
      scan-key=${model.scanKey}
      .face=${model.face}
      .picture=${model.picture}
    >
      ${model.terms ? b`<mc-term-text .runs=${model.terms.runs} .tips=${model.terms.tips}></mc-term-text>` : b`<span>${model.body}</span>`}
    </mc-win-card>`;
	}
	render() {
		const input = this.input;
		if (!input) return A;
		return b`${this.#card(input.win, "win", this.mode === "wide" ? "column" : "row")}
    ${this.#card(input.scheme, "scheme", "row", this.mode === "wide")}
    ${this.#card(input.hero, "hero", "row", this.mode === "wide")}`;
	}
};
// src/components/learn/mc-win-card/mc-win-card.styles.ts
var McWinCardStyles = i`
  :host {
    display: block;
    min-width: 0;
    font-family: var(--mc-font-body);
    color: var(--mc-text-ink);
  }
  .card {
    box-sizing: border-box;
    height: 100%;
    display: flex;
    gap: 14px;
    padding: 12px;
    background: var(--mc-fill-card);
    border: 3px solid var(--mc-line-ink);
  }
  .art {
    flex: none;
    height: var(--art-height, 104px);
    aspect-ratio: 5 / 7;
    background: var(--mc-fill-parchment);
  }
  :host([art="landscape"]) .art {
    aspect-ratio: 7 / 5;
  }
  mc-picture-tile {
    width: 100%;
    height: 100%;
  }
  .copy {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }
  .heading {
    margin: 4px 0 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 18px;
    line-height: 1.05;
    letter-spacing: 0.5px;
    text-transform: uppercase;
  }
  .body {
    font-size: 14px;
    line-height: 1.45;
    width: 100%;
  }
  /* The wide screen's LOSE cards: the scan takes the card's whole height, the words fill the rest. */
  :host([fill]) .art {
    height: auto;
    min-height: 100px;
    align-self: stretch;
    max-width: 55%;
  }
  /* The wide screen's tall WIN card: the scan fills the top, the words go under it. */
  :host([layout="column"]) .card {
    flex-direction: column;
  }
  :host([layout="column"]) .art {
    flex: 1 1 0;
    min-height: 160px;
    height: auto;
    align-self: center;
    aspect-ratio: 5 / 7;
    max-width: 100%;
  }
  :host([layout="column"]) .copy {
    flex: none;
  }
`;
// src/components/learn/mc-win-card/McWinCard.ts
/**
* # Win card
* One way to win or lose, as a framed card: a WIN or LOSE stamp, a title, the card scan it is about and its words (the
* default slot). The scan is a card picture: a mouse over it raises the card hover popover (`watchCard`) and a hold
* raises Inspect. Beside the words (`row`) or over them (`column`, the wide screen's tall WIN card); a scan that is a
* landscape card (a main scheme) keeps its own shape.
*
* @element mc-win-card
* @attr tag - The stamp's word (WIN, LOSE), already translated.
* @attr tone - heal | red: the stamp's fill.
* @attr heading - The card's title, already translated.
* @prop picture - The scan (`PictureSource`), or none.
* @attr card-id - The card the scan is of, for hover and Inspect.
* @prop face - Which face of it (`CardRef.face`), when not the default.
* @attr art - portrait (a hero or villain scan) | landscape (a main scheme).
* @attr layout - row | column.
* @attr fill - The scan takes the card's whole height (the wide screen's LOSE cards).
* @attr scan-key - Names the scan in the page (`data-key`), for tests.
* @slot - The card's words.
* @fires mc-card-hover - From the scan (`@mc/ui` `watchCard`).
* @fires mc-card-hover-end - From the scan.
* @fires mc-card-inspect - A hold on the scan.
* @fires mc-image-error - The scan's URL failed to load.
*/
var McWinCard = class extends i$1 {
	static styles = [McWinCardStyles];
	static properties = {
		tag: { type: String },
		tone: { type: String },
		heading: { type: String },
		picture: { attribute: false },
		cardId: {
			type: String,
			attribute: "card-id"
		},
		face: { attribute: false },
		art: {
			type: String,
			reflect: true
		},
		layout: {
			type: String,
			reflect: true
		},
		fill: {
			type: Boolean,
			reflect: true
		},
		scanKey: {
			type: String,
			attribute: "scan-key"
		}
	};
	constructor() {
		super();
		new CardWatchController(this, ".art", () => this.cardId ? {
			cardId: this.cardId,
			...this.face !== void 0 ? { face: this.face } : {}
		} : null);
		this.tag = "";
		this.tone = "red";
		this.heading = "";
		this.picture = null;
		this.cardId = "";
		this.face = void 0;
		this.art = "portrait";
		this.layout = "row";
		this.fill = false;
		this.scanKey = "";
	}
	render() {
		return b`<div class="card">
      <div class="art" data-key=${this.scanKey || A}>
        ${this.picture ? b`<mc-picture-tile .picture=${this.picture} .frame=${0} ground="parchment"></mc-picture-tile>` : A}
      </div>
      <div class="copy">
        <mc-stamp tone=${this.tone} label=${this.tag}></mc-stamp>
        <h3 class="heading">${this.heading}</h3>
        <div class="body"><slot></slot></div>
      </div>
    </div>`;
	}
};
// src/components/learn/mc-win-card/mc-win-card.ts
if (!customElements.get("mc-win-card")) customElements.define("mc-win-card", McWinCard);
// src/components/learn/mc-win-cards/mc-win-cards.ts
if (!customElements.get("mc-win-cards")) customElements.define("mc-win-cards", McWinCards);
// src/components/learn/mc-round-strip/mc-round-strip.styles.ts
var McRoundStripStyles = i`
  :host {
    display: block;
    font-family: var(--mc-font-body);
    color: var(--mc-text-ink);
  }
  .strip {
    box-sizing: border-box;
    padding: 10px 14px 12px;
    background: var(--mc-fill-parchment);
    border: 2.5px solid var(--mc-line-ink);
  }
  .label {
    font-size: var(--mc-small-9, 9px);
    font-weight: 800;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.75;
  }
  .steps {
    display: flex;
    align-items: stretch;
    margin-top: 8px;
  }
  .pill {
    flex: 0 1 auto;
    min-width: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 34px;
    padding: 4px 12px;
    text-align: center;
    font-size: var(--mc-small-10, 10px);
    font-weight: 800;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    line-height: 1.2;
    color: var(--mc-text-paper);
  }
  .pill[data-step="ink"] {
    background: var(--mc-fill-ink);
  }
  .pill[data-step="red"] {
    background: var(--mc-fill-red);
  }
  .arrow {
    flex: none;
    display: grid;
    place-items: center;
    width: 26px;
    font-family: var(--mc-font-display);
    font-size: 24px;
  }
`;
// src/components/learn/mc-round-strip/McRoundStrip.ts
/**
* # Round strip
* How to win's EVERY ROUND strip: a small capitals label over the round's beats as pills, in order, with an arrow
* between each (you act and draw up, then the villain acts). The first pill is ink, the next Hero Red. A long
* translation wraps inside its pill, the longer taking what the shorter leaves.
*
* @element mc-round-strip
* @attr label - EVERY ROUND, already translated.
* @prop steps - The beats' words, in order, already translated.
*/
var McRoundStrip = class extends i$1 {
	static styles = [McRoundStripStyles];
	static properties = {
		label: { type: String },
		steps: { attribute: false }
	};
	constructor() {
		super();
		this.label = "";
		this.steps = [];
	}
	render() {
		const last = this.steps.length - 1;
		return b`<div class="strip">
      <div class="label">${this.label}</div>
      <div class="steps">
        ${this.steps.map((step, index) => b`<span class="pill" data-step=${index === 0 ? "ink" : "red"}>${step}</span>${index < last ? b`<span class="arrow" aria-hidden="true">▸</span>` : ""}`)}
      </div>
    </div>`;
	}
};
// src/components/learn/mc-round-strip/mc-round-strip.ts
if (!customElements.get("mc-round-strip")) customElements.define("mc-round-strip", McRoundStrip);
// src/components/learn/mc-win-actions/mc-win-actions.styles.ts
var McWinActionsStyles = i`
  :host {
    display: flex;
    gap: 14px;
  }
  mc-button {
    height: 60px;
  }
  .tell {
    flex: 0 0 28%;
  }
  .start {
    flex: 1;
  }
`;
// src/components/learn/mc-win-actions/McWinActions.ts
/**
* # Win actions
* The two ways on from How to win: a quiet "Tell me more" (the Rules reference at the glossary) and the red "Start the
* fight", the screen's one forward action. Start waits (dimmed, no press) while the tutorial game is being made and then
* says so in its words.
*
* @element mc-win-actions
* @attr tell-label - Tell me more, already translated.
* @attr start-label - Start the fight (or "Suiting up…" while it waits), already translated.
* @attr starting - The tutorial game is being made.
* @fires mc-learn - `{ type: "tell-more" }` and `{ type: "start" }`.
*/
var McWinActions = class extends LearnElement {
	static styles = [McWinActionsStyles];
	static properties = {
		tellLabel: {
			type: String,
			attribute: "tell-label"
		},
		startLabel: {
			type: String,
			attribute: "start-label"
		},
		starting: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.tellLabel = "";
		this.startLabel = "";
		this.starting = false;
	}
	#press(detail) {
		return (event) => {
			event.stopPropagation();
			this.emit(detail);
		};
	}
	render() {
		return b`<mc-button
        class="tell"
        kind="secondary"
        data-stop="tell-me-more"
        .label=${this.tellLabel}
        @mc-press=${this.#press({ type: "tell-more" })}
      ></mc-button>
      <mc-button
        class="start"
        kind="primary"
        display
        data-stop=${this.starting ? "" : "start-the-fight"}
        .label=${this.startLabel}
        ?disabled=${this.starting}
        @mc-press=${this.#press({ type: "start" })}
      ></mc-button>`;
	}
};
// src/components/learn/mc-win-actions/mc-win-actions.ts
if (!customElements.get("mc-win-actions")) customElements.define("mc-win-actions", McWinActions);
// src/views/how-to-win/mc-how-to-win-page/mc-how-to-win-page.styles.ts
var HowToWinPageStyles = [i`
    :host {
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
      font-family: var(--mc-font-body);
      color: var(--mc-text-ink);
      background-color: var(--mc-fill-paper);
      background-image: radial-gradient(
        circle,
        color-mix(in srgb, var(--mc-fill-ink) 10%, transparent) 1px,
        transparent 1.2px
      );
      background-size: 6px 6px;
      -webkit-font-smoothing: antialiased;
    }
    *,
    *::before,
    *::after {
      box-sizing: border-box;
    }
    .bar {
      flex: none;
      --mc-top-bar-height: 56px;
      --mc-top-bar-pad: 16px;
      --mc-top-bar-title-size: 18px;
    }
    :host([mode="wide"]) .bar {
      --mc-top-bar-pad: 24px;
    }
    /* The page's one scroller. A tip is placed over the page, so nothing between it and the page clips it. */
    .main {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      overflow-x: clip;
      overscroll-behavior: contain;
      -webkit-overflow-scrolling: touch;
      scrollbar-width: thin;
      padding: 14px var(--pad) 0;
    }
    /* The actions stay in reach however far the cards scroll. */
    .foot {
      flex: none;
      width: 100%;
      max-width: calc(1200px + 2 * var(--pad));
      margin: 0 auto;
      padding: 14px var(--pad) var(--pad);
    }
    .column {
      display: flex;
      flex-direction: column;
      gap: 14px;
      width: 100%;
      min-height: 100%;
      padding-bottom: 0;
      max-width: 1200px;
      margin: 0 auto;
    }
    .column > * {
      flex: none;
    }
    :host([mode="wide"]) mc-win-cards {
      flex: 1 1 auto;
      min-height: 360px;
    }
  `, LearnResponsiveStyles];
// src/views/how-to-win/mc-how-to-win-page/mc-how-to-win-page.ts
/**
* How to win, the page: only composes. The ink header (the close, "Lesson 1 of 5" and its progress ticks), the headline,
* the three cards, the EVERY ROUND strip, and the two actions pinned under them. Each part is its own element in `components/learn/`; this
* file registers them once (shared `@mc/ui` elements are defined by the ui entry) and holds only what crosses them: the
* `mode` the scene sets from the screen's shape.
*
* In: `mode` and the `model`. Out: `mc-learn` (`LearnEventDetail`) from the parts, `mc-image-error` and the card hover and
* Inspect events from the scans. `closeTip()` closes the open glossary tip.
*/
var McHowToWinPage = class extends i$1 {
	static styles = HowToWinPageStyles;
	static properties = {
		mode: {
			type: String,
			reflect: true
		},
		model: { attribute: false }
	};
	constructor() {
		super();
		this.mode = "narrow";
		this.model = null;
	}
	/** The page's native scroller. */
	get scroller() {
		return this.renderRoot.querySelector(".main");
	}
	/** Closes the open glossary tip; true when one was open (Escape then stays on the screen). */
	closeTip() {
		return this.renderRoot.querySelector("mc-win-cards")?.closeTip() ?? false;
	}
	render() {
		const model = this.model;
		if (!model) return A;
		const { header } = model;
		return b`<mc-top-bar
        class="bar"
        variant="close"
        .heading=${header.heading}
        .backLabel=${header.closeLabel}
        .backGlyph=${header.glyph ?? null}
        @mc-press=${(event) => {
			event.stopPropagation();
			this.dispatchEvent(learnEvent({ type: "close" }));
		}}
      >
        <mc-step-ticks
          slot="end"
          count=${header.ticks.count}
          filled=${header.ticks.filled}
          label=${header.ticks.label}
        ></mc-step-ticks>
      </mc-top-bar>
      <div class="main">
        <div class="column">
          <mc-win-title first=${model.title.first} second=${model.title.second}></mc-win-title>
          <mc-win-cards mode=${this.mode} .input=${model.cards}></mc-win-cards>
          <mc-round-strip label=${model.round.label} .steps=${model.round.steps}></mc-round-strip>
        </div>
      </div>
      <div class="foot">
        <mc-win-actions
          tell-label=${model.actions.tellLabel}
          start-label=${model.actions.startLabel}
          ?starting=${model.actions.starting}
        ></mc-win-actions>
      </div>`;
	}
};
if (!customElements.get("mc-how-to-win-page")) customElements.define("mc-how-to-win-page", McHowToWinPage);
// src/view/term-text-runs.ts
/**
* `source`'s runs and tips. `linkLabel` is the tip link's words ("RULES GLOSSARY ▸"), already translated; a tip's body is
* the definition with its source in brackets.
*/
function termTextRunsOf(source, linkLabel) {
	const runs = [];
	const tips = {};
	for (const run of termTextModelOf(source).runs) if (run.kind === "text") runs.push({
		kind: "text",
		text: run.text
	});
	else if (run.kind === "break") runs.push({
		kind: "break",
		paragraph: run.paragraph
	});
	else {
		runs.push({
			kind: "term",
			id: run.id,
			label: run.label
		});
		const content = tooltipContentOf(run);
		if (content) tips[run.id] = {
			heading: content.title,
			body: `${content.definition} (${content.citeLabel})`,
			linkLabel
		};
	}
	return {
		runs,
		tips
	};
}
// src/scenes/how-to-win.ts
/**
* "How to win" (guided mode G6b, `docs/guided-mode.md` §4, §5.1's lesson 1): P02 "One way to win, two ways to
* lose", between the chooser's "Learn as you play" and the tutorial board. `view/how-to-win-model.ts`'s own header
* has the content split this scene shows — every number here (Rhino's stage count, The Break-In!'s target
* threat, Spider-Man's HP) is real, read from the app's pool, never the design tile's placeholder matchup.
*
* There is no wide design tile for this screen (only P02, phone) — the tablet/desktop split is this screen's own
* best-judgement two-column build from P02's content, order and hierarchy (`docs/guided-mode.md` §1's "designs are
* intent, not pixels"): the WIN card in a left column, the two LOSE cards stacked in a right column, the EVERY
* ROUND strip full width below both.
*
* Reached from the chooser's "Learn as you play" (`scenes/guide-chooser.ts`), the "How to play" hub's own lesson 1
* row/"Continue learning" (`scenes/how-to-play.ts`, guided mode G6c), or `?screen=howtowin` (`scenes/boot.ts`).
* "Start the fight" is the tutorial's lesson 1 completion point: it marks `"how-to-win"` done
* (`guide/guide-prefs.ts#markLessonDone`) and starts the tutorial game through `guide/start-tutorial.ts`'s one
* shared call site. "Tell me more" opens the Rules reference at the glossary, launched over this screen the same
* way every other overlay in this app launches.
*
* Back/×/Escape (§3.10 "every tutorial screen has Back") return to the chooser or the hub if that's where the
* player came from (`HowToWinSceneData.backTo`), otherwise to Title — never a dead end.
*
* The whole screen is one page element, `mc-how-to-win-page` (`views/how-to-win/`), made of section elements
* (`components/learn/`). This scene only mounts it, sets its properties from the content above, and handles its one
* `mc-learn` event. It keeps the focus route (the page's `data-stop` parts, read by `dom/element-stops.ts`, its ring
* drawn in the DOM, `dom/dom-ring.ts`), the card hover popover (`dom/card-events.ts`) and navigation. The glossary term
* "threat" is a dotted word whose tip the scheme card's text element owns; Escape closes the tip before it leaves.
*/
/** The ink band behind the bar, for the fade (the bar itself is as tall as its rows). */
var BAR_HEIGHT = 56;
/** The height the close's Cancel glyph is drawn for. */
var CLOSE_HINT_HEIGHT = 30;
var HowToWinScene = class extends __webpack_exports__default.Scene {
	#render = new SceneRender(() => this.#alive);
	#backTo = "title";
	#route = null;
	#starting = false;
	#alive = false;
	#page = null;
	#hover = null;
	#cardUi = null;
	#unbind = null;
	#glyphs;
	/** The ink under the bar: the dark mode tab's hole in the panel shows it. */
	#band = null;
	/** The blob URLs of pack pictures the page shows, held while its lazy images may still load them. */
	#leases = new PackLeases();
	/** The page's focus stops as last read (the dev hook's rects, the route's keys). */
	#stops = /* @__PURE__ */ new Map();
	#syncing = false;
	constructor() {
		super(SCENES.howToWin);
	}
	create(data = {}) {
		this.#render.reopen();
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		this.#backTo = data.backTo === "chooser" || data.backTo === "howToPlay" ? data.backTo : "title";
		this.#starting = false;
		this.#alive = true;
		this.#page = null;
		this.#band = this.add.rectangle(0, 0, this.scale.gameSize.width, BAR_HEIGHT, surface.ink.hex).setOrigin(0, 0);
		this.#glyphs = new ControlGlyphs(this, () => this.#compose());
		this.scale.on("resize", this.#compose, this);
		const offArt = onArtChange(() => {
			if (this.sys.isActive()) this.#compose();
		});
		const offLanguage = onLanguageChange(() => {
			if (!this.sys.isActive()) return;
			this.#page?.element.closeTip();
			this.#compose();
		});
		resetHoverCards(this);
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#render.close();
			this.#alive = false;
			this.scale.off("resize", this.#compose, this);
			offArt();
			offLanguage();
			this.#cardUi?.destroy();
			this.#cardUi = null;
			this.#hover = null;
			this.#unbind?.();
			this.#unbind = null;
			this.#leases.dispose();
			this.#glyphs.dispose();
			this.#page = null;
			this.#band = null;
		});
		this.#mount();
		this.#route = new FocusRoute(this, {
			ring: domFocusRing,
			blocked: () => this.scene.isActive(SCENES.rules),
			onCancel: () => {
				if (!this.#page?.element.closeTip()) this.#leave();
			},
			primary: () => "start-the-fight"
		});
		const lang = artLanguageNow();
		if (!cardNamesReady(lang)) loadCardNames(lang).then(() => {
			if (this.#alive && this.sys.isActive()) this.#compose();
		});
		this.#compose();
		fadeScreenIn(this);
	}
	/** Mounts the page and wires what it says and what hovers over it. */
	#mount() {
		const { width, height } = this.scale.gameSize;
		const mounted = mountElement(this, "mc-how-to-win-page", {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#page = mounted;
		const { element, region } = mounted;
		element.addEventListener("mc-learn", (event) => this.#heard(event.detail));
		element.addEventListener("mc-image-error", (event) => {
			const { key, src } = event.detail;
			if (key) refreshPackArt(key, src ?? void 0);
		});
		this.#unbind = bindStopFocus(element, (key) => this.#route?.focusKey(key));
		this.#cardUi = bindRegionCards(this, region, { fallbackFace: { kind: "front" } });
		this.#hover = this.#cardUi.hover;
	}
	/** The page said something (a tap, or the focus route's click on a stop). */
	#heard(detail) {
		switch (detail.type) {
			case "close": return this.#leave();
			case "tell-more": return this.#openRules();
			case "start":
				this.#startTheFight();
				return;
			case "glossary":
				this.scene.launch(SCENES.rules, {
					initialTab: "glossary",
					initialQuery: detail.heading
				});
				this.#page?.element.closeTip();
				return;
			case "tip": return this.#queueStops();
			default: return;
		}
	}
	#nameOf(cardId, english) {
		return localizedNameOf(cardId, artLanguageNow()) ?? english;
	}
	/** A card's scan: its URL (held while shown), cropped to fill for a portrait card and fitted whole for a landscape one. */
	#pictureOf(cardId, face, cover) {
		const held = this.#leases.image(artFor(CARDS_BY_ID.get(cardId), face));
		return {
			src: held.src,
			missing: t("rules.noScan"),
			...cover ? { cover: {
				x: .5,
				y: .5
			} } : {},
			...held.retry !== void 0 ? { retry: held.retry } : {}
		};
	}
	#card(key, cardId, face, heading, body, terms) {
		const win = key === "win";
		const landscape = key === "scheme";
		return {
			tag: t(win ? "howToWin.tag.win" : "howToWin.tag.lose"),
			tone: win ? "heal" : "red",
			heading,
			cardId,
			face,
			picture: this.#pictureOf(cardId, face, !landscape),
			art: landscape ? "landscape" : "portrait",
			scanKey: `scan:${key}`,
			body,
			...terms ? { terms } : {}
		};
	}
	#model() {
		const content = howToWinContent();
		const title = t("howToWin.lesson");
		const scheme = termTextRunsOf(t("howToWin.scheme.body", {
			scheme: this.#nameOf(content.mainSchemeCardId, content.mainSchemeName),
			threat: content.threatTarget
		}), t("howToWin.tip.glossary"));
		return {
			header: {
				heading: title,
				closeLabel: t("scenario.back"),
				glyph: this.#glyphs.glyph("close", ["cancel"], "ink", CLOSE_HINT_HEIGHT),
				ticks: {
					count: 5,
					filled: 1,
					label: title
				}
			},
			title: {
				first: t("howToWin.title1"),
				second: t("howToWin.title2")
			},
			cards: {
				win: this.#card("win", content.villainCardId, {
					kind: "villainStage",
					sideIndex: 0,
					stageIndex: 0
				}, t("howToWin.win.title"), tPlural("howToWin.win.body", content.stageCount, {
					villain: this.#nameOf(content.villainCardId, content.villainName),
					stages: content.stageCount
				})),
				scheme: this.#card("scheme", content.mainSchemeCardId, {
					kind: "mainSchemeStage",
					stageIndex: 0,
					side: "B"
				}, t("howToWin.scheme.title"), "", scheme),
				hero: this.#card("hero", content.heroCardId, { kind: "hero" }, t("howToWin.hero.title"), t("howToWin.hero.body", { hero: this.#nameOf(content.heroCardId, content.heroName) }))
			},
			round: {
				label: t("howToWin.everyRound"),
				steps: EVERY_ROUND_STEP_KEYS.map((key) => t(key))
			},
			actions: {
				tellLabel: t("howToWin.tellMore"),
				startLabel: this.#starting ? t("howToPlay.suitingUp") : t("howToWin.start"),
				starting: this.#starting
			}
		};
	}
	/** Sets the page from the content and the screen's shape. */
	#compose() {
		if (!this.#alive || !this.#page) return;
		this.#leases.begin();
		this.#glyphs.reset();
		resetHoverCards(this);
		const { width, height } = this.scale.gameSize;
		const form = formFactorFor(width, height);
		const wide = form === "desktop" || form === "tabletLandscape";
		this.#band?.setSize(width, BAR_HEIGHT);
		const { region, element } = this.#page;
		region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		element.mode = wide ? "wide" : "narrow";
		element.model = this.#model();
		this.#glyphs.settled();
		this.#leases.end();
		this.#hover?.onDraw();
		this.#queueStops();
		this.#publishDebug();
	}
	/** Reads the page's stops once it has drawn, its parts included (the cards and their term text draw a level down). */
	#queueStops() {
		if (this.#syncing || !this.#page) return;
		this.#syncing = true;
		const { element } = this.#page;
		this.#render.render(element, () => {
			this.#syncing = false;
			if (this.#alive) this.#syncStops();
		});
	}
	#syncStops() {
		if (!this.#page || !this.#route) return;
		const { element, region } = this.#page;
		const stops = new Map(focusStopsOf(element, (target) => region.rectOf(target)));
		this.#stops = stops;
		const terms = [...stops.keys()].filter((key) => key.startsWith("term:"));
		this.#route.set([
			"close",
			...terms,
			"tell-me-more",
			"start-the-fight"
		], stops);
	}
	/** Headless click-through hook only (never referenced by product code): each term's screen rect and the tip's. */
	#publishDebug() {
		const rectOf = (key) => {
			const rect = this.#stops.get(key)?.rect;
			return typeof rect === "function" ? rect() : rect ?? null;
		};
		window.__mcHowToWinDebug = {
			termRects: () => [...this.#stops.keys()].filter((key) => key.startsWith("term:")).map((key) => ({
				id: key.slice(5),
				rect: rectOf(key)
			})),
			tipRect: () => rectOf("tip-link"),
			hoverKey: () => this.#hover?.shownKey ?? null
		};
	}
	#openRules() {
		this.scene.launch(SCENES.rules, { initialTab: "glossary" });
	}
	/** "Start the fight": marks lesson 1 done and starts the tutorial game through the one shared call site. */
	async #startTheFight() {
		if (this.#starting) return;
		this.#starting = true;
		setGuidePrefs(markLessonDone(guidePrefs(), "how-to-win"));
		this.#compose();
		await startTutorialGame();
		if (!this.sys.isActive()) return;
		this.scale.off("resize", this.#compose, this);
		goToScreen(this, SCENES.board);
	}
	#leave() {
		this.scale.off("resize", this.#compose, this);
		const target = this.#backTo === "chooser" ? SCENES.guideChooser : this.#backTo === "howToPlay" ? SCENES.howToPlay : SCENES.title;
		goToScreen(this, target);
	}
};
export { HowToWinScene };
