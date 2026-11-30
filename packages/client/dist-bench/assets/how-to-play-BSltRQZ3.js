import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { C as c, G as i$1, J as b, K as A, X as i, a as focusStopsOf, f as mountElement, r as bindStopFocus, t as domFocusRing } from "./dom-ring-DIjOu6gq.js";
import { n as learnEvent, t as LearnElement } from "./LearnElement-DqgWMqT4.js";
import { t as LearnResponsiveStyles } from "./learn-responsive.styles-CJqrAAPM.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { D as howToPlayFocusOrder, E as continueLearningLesson, O as howToPlayModules } from "./progression-CQTdvYyC.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { n as onGuidePrefsChange, t as guidePrefs } from "./guide-store-BNm0s3vv.js";
import { t as startTutorialGame } from "./start-tutorial-BTDlHklG.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { t as settleElements } from "./element-settle-mwDfdOgy.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { i as onLanguageChange } from "./language-change-FOdj55m0.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { n as openBoxPages } from "./new-in-box-C5Yzb8NS.js";
// src/components/learn/shared/learn-list.styles.ts
/** The look the hub's lists share: a small capitals label over a stack of rows. */
var LearnListStyles = i`
  :host {
    display: block;
    min-width: 0;
    font-family: var(--mc-font-body);
    color: var(--mc-text-ink);
  }
  .label {
    margin-bottom: 8px;
    font-size: var(--mc-small-9, 9px);
    font-weight: 800;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.75;
  }
  .rows {
    display: grid;
    gap: 10px;
  }
`;
// src/components/learn/mc-lesson-list/McLessonList.ts
/**
* # Lesson list
* THE BASICS on the How to play hub: its label over the tutorial's five lessons (`mc-lesson-row`), one per line. A press on
* a row is `{ type: "lesson", id }` as `mc-learn`.
*
* @element mc-lesson-list
* @attr heading - THE BASICS, already translated.
* @prop lessons - The rows (`LessonRowModel`).
* @fires mc-learn - `{ type: "lesson", id }`.
*/
var McLessonList = class extends LearnElement {
	static styles = [LearnListStyles];
	static properties = {
		heading: { type: String },
		lessons: { attribute: false }
	};
	constructor() {
		super();
		this.heading = "";
		this.lessons = [];
	}
	render() {
		if (this.lessons.length === 0) return A;
		return b`<div class="label">${this.heading}</div>
      <div class="rows">${this.lessons.map((lesson) => b`<mc-lesson-row .model=${lesson}></mc-lesson-row>`)}</div>`;
	}
};
// src/components/learn/mc-lesson-row/mc-lesson-row.styles.ts
var McLessonRowStyles = i`
  :host {
    display: block;
    min-width: 0;
  }
  .badge {
    flex: none;
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border: 1.5px solid var(--mc-line-ink);
    border-radius: 50%;
    background: var(--mc-fill-parchment);
    color: var(--mc-text-ink);
    font-family: var(--mc-font-display);
    font-size: 16px;
    line-height: 1;
  }
  .badge[data-done] {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .done {
    font-size: 13px;
    opacity: 0.75;
    white-space: nowrap;
  }
`;
// src/components/learn/mc-lesson-row/McLessonRow.ts
/**
* # Lesson row
* One of the tutorial's five lessons on the How to play hub: an index badge (a ✓ once it is done), the lesson's title,
* and at the right a ✓ DONE, a yellow NEXT stamp on the one the guide steers to (its outline heavy and yellow too), or a
* quiet "▸". Every lesson is always pressable, whatever its own state (`docs/guided-mode.md` §4 G6c: "a recommended order
* the player can ignore"). The row is a focus stop `lesson:<id>`; a press raises `{ type: "lesson", id }` for the owner's
* section to turn into `mc-learn`.
*
* @element mc-lesson-row
* @prop model - The row (`LessonRowModel`).
* @fires mc-pressed - `PressDetail` whose action is `{ type: "lesson", id }`.
*/
var McLessonRow = class extends i$1 {
	static styles = [McLessonRowStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const lesson = this.model;
		if (!lesson) return A;
		return b`<mc-link-row
      heading=${lesson.title}
      ?emphasis=${lesson.recommended}
      .stop=${`lesson:${lesson.id}`}
      .action=${{
			type: "lesson",
			id: lesson.id
		}}
    >
      <span slot="lead" class="badge" ?data-done=${lesson.done}>${lesson.done ? "✓" : String(lesson.index)}</span>
      ${lesson.done ? b`<span slot="trail" class="done">${lesson.doneLabel}</span>` : lesson.recommended ? b`<mc-stamp slot="trail" tone="caution" label=${lesson.nextLabel}></mc-stamp>` : A}
    </mc-link-row>`;
	}
};
// src/components/learn/mc-lesson-row/mc-lesson-row.ts
if (!customElements.get("mc-lesson-row")) customElements.define("mc-lesson-row", McLessonRow);
// src/components/learn/mc-lesson-list/mc-lesson-list.ts
if (!customElements.get("mc-lesson-list")) customElements.define("mc-lesson-list", McLessonList);
// src/components/learn/mc-aspect-list/McAspectList.ts
/**
* # Aspect list
* ASPECTS on the How to play hub: its label over the four playable aspects (`mc-aspect-row`), one per line. A press on a
* row is `{ type: "aspect", aspect }` as `mc-learn`.
*
* @element mc-aspect-list
* @attr heading - ASPECTS, already translated.
* @prop aspects - The rows (`AspectRowModel`).
* @fires mc-learn - `{ type: "aspect", aspect }`.
*/
var McAspectList = class extends LearnElement {
	static styles = [LearnListStyles];
	static properties = {
		heading: { type: String },
		aspects: { attribute: false }
	};
	constructor() {
		super();
		this.heading = "";
		this.aspects = [];
	}
	render() {
		if (this.aspects.length === 0) return A;
		return b`<div class="label">${this.heading}</div>
      <div class="rows">${this.aspects.map((row) => b`<mc-aspect-row .model=${row}></mc-aspect-row>`)}</div>`;
	}
};
// src/components/learn/mc-aspect-row/mc-aspect-row.styles.ts
var McAspectRowStyles = i`
  :host {
    display: block;
    min-width: 0;
  }
  mc-link-row {
    --row-height: 76px;
  }
  .tagline {
    margin-top: 6px;
    font-size: 13px;
    line-height: 1.35;
    opacity: 0.75;
  }
  .done {
    font-size: 13px;
    opacity: 0.75;
    white-space: nowrap;
  }
`;
// src/components/learn/mc-aspect-row/McAspectRow.ts
/**
* # Aspect row
* One of the four playable aspects on the How to play hub: its chip (the aspect's frame colour with its name on it, never
* colour alone), its tagline, and at the right a ✓ DONE once its Try it is finished or a quiet "▸". The row is a focus stop
* `aspect:<aspect>`; a press raises `{ type: "aspect", aspect }` for the owner's section to turn into `mc-learn`.
*
* @element mc-aspect-row
* @prop model - The row (`AspectRowModel`).
* @fires mc-pressed - `PressDetail` whose action is `{ type: "aspect", aspect }`.
*/
var McAspectRow = class extends i$1 {
	static styles = [McAspectRowStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const row = this.model;
		if (!row) return A;
		return b`<mc-link-row .stop=${`aspect:${row.aspect}`} .action=${{
			type: "aspect",
			aspect: row.aspect
		}}>
      <mc-aspect-chip aspect=${row.aspect} label=${row.name} height="22" size="12"></mc-aspect-chip>
      <div class="tagline">${row.tagline}</div>
      ${row.done ? b`<span slot="trail" class="done">${row.doneLabel}</span>` : A}
    </mc-link-row>`;
	}
};
// src/components/learn/mc-aspect-row/mc-aspect-row.ts
if (!customElements.get("mc-aspect-row")) customElements.define("mc-aspect-row", McAspectRow);
// src/components/learn/mc-aspect-list/mc-aspect-list.ts
if (!customElements.get("mc-aspect-list")) customElements.define("mc-aspect-list", McAspectList);
// src/components/learn/mc-link-list/mc-link-list.styles.ts
var McLinkListStyles = [LearnListStyles, i`
    :host([columns="2"]) .rows {
      grid-template-columns: 1fr 1fr;
      column-gap: var(--column-gap, 24px);
    }
  `];
// src/components/learn/mc-link-list/McLinkList.ts
/**
* # Link list
* A labelled run of rows that lead somewhere (`mc-link-row`): REFERENCE (one row, Rules & glossary) and NEW IN EACH BOX (a
* row per box page the player has unlocked) on the How to play hub. Each row names its own focus stop and the `mc-learn`
* event a press raises. `columns` lays the rows out in that many equal columns.
*
* @element mc-link-list
* @attr heading - The label, already translated.
* @prop rows - The rows (`LinkListRow`).
* @attr columns - How many equal columns the rows fill (1).
* @fires mc-learn - Each row's own `LearnEventDetail`.
*/
var McLinkList = class extends LearnElement {
	static styles = [McLinkListStyles];
	static properties = {
		heading: { type: String },
		rows: { attribute: false },
		columns: {
			type: Number,
			reflect: true
		}
	};
	constructor() {
		super();
		this.heading = "";
		this.rows = [];
		this.columns = 1;
	}
	render() {
		if (this.rows.length === 0) return A;
		return b`<div class="label">${this.heading}</div>
      <div class="rows">
        ${c(this.rows, (row) => row.stop, (row) => b`<mc-link-row
              heading=${row.heading}
              detail=${row.detail}
              .stop=${row.stop}
              .action=${row.action}
            ></mc-link-row>`)}
      </div>`;
	}
};
// src/components/learn/mc-link-list/mc-link-list.ts
if (!customElements.get("mc-link-list")) customElements.define("mc-link-list", McLinkList);
// src/components/learn/mc-continue-bar/mc-continue-bar.styles.ts
var McContinueBarStyles = i`
  :host {
    display: block;
  }
  mc-button {
    height: 56px;
  }
`;
// src/components/learn/mc-continue-bar/McContinueBar.ts
/**
* # Continue bar
* The How to play hub's one red forward action, "Continue learning ▸" (or "Play it again ▸" once every lesson is done): it
* starts the first lesson not yet done. It waits (dimmed, no press) while the tutorial game is being made and says so in
* its words. The focus stop is `continue-learning`.
*
* @element mc-continue-bar
* @attr label - The button's words, already translated.
* @attr starting - The tutorial game is being made.
* @fires mc-learn - `{ type: "continue" }`.
*/
var McContinueBar = class extends LearnElement {
	static styles = [McContinueBarStyles];
	static properties = {
		label: { type: String },
		starting: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.label = "";
		this.starting = false;
	}
	render() {
		return b`<mc-button
      kind="primary"
      display
      data-stop="continue-learning"
      .label=${this.label}
      ?disabled=${this.starting}
      @mc-press=${(event) => {
			event.stopPropagation();
			this.emit({ type: "continue" });
		}}
    ></mc-button>`;
	}
};
// src/components/learn/mc-continue-bar/mc-continue-bar.ts
if (!customElements.get("mc-continue-bar")) customElements.define("mc-continue-bar", McContinueBar);
// src/views/how-to-play/mc-how-to-play-page/mc-how-to-play-page.styles.ts
var HowToPlayPageStyles = [i`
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
      --mc-top-bar-height: 64px;
      --mc-top-bar-pad: 16px;
      --mc-top-bar-title-size: 22px;
    }
    :host([mode="wide"]) .bar {
      --mc-top-bar-pad: 28px;
    }
    /* The page's one scroller: the rows scroll with it, so no control sits over a scrolling region. */
    .main {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      overflow-x: clip;
      overscroll-behavior: contain;
      -webkit-overflow-scrolling: touch;
      scrollbar-width: thin;
      padding: 28px var(--pad);
    }
    .column {
      display: flex;
      flex-direction: column;
      gap: 28px;
    }
    .top {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 28px;
    }
    .side {
      display: flex;
      flex-direction: column;
      gap: 28px;
      min-width: 0;
    }
    :host([mode="wide"]) .top {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      column-gap: 24px;
      align-items: start;
    }
  `, LearnResponsiveStyles];
// src/views/how-to-play/mc-how-to-play-page/mc-how-to-play-page.ts
/**
* How to play, the hub's page: only composes. The ink header (the close and the title), then one natively scrolling body:
* THE BASICS (the five lessons), ASPECTS and REFERENCE (side by side on a wide screen, stacked on a narrow one), NEW IN EACH
* BOX (the box pages the player has unlocked, in the same two columns) and the red Continue learning. Each part is its own
* element in `components/learn/`; this file registers them once (shared `@mc/ui` elements are defined by the ui entry) and
* holds only what crosses them: the `mode` the scene sets from the screen's shape.
*
* In: `mode` and the `model`. Out: `mc-learn` (`LearnEventDetail`) from the parts. `scroller` is the body's native scroll
* container, for the pad's stick and the scroll position kept across a visit to a lesson.
*/
var McHowToPlayPage = class extends i$1 {
	static styles = HowToPlayPageStyles;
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
	/** The body's native scroller. */
	get scroller() {
		return this.renderRoot.querySelector(".main");
	}
	render() {
		const model = this.model;
		if (!model) return A;
		const { header } = model;
		const wide = this.mode === "wide";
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
      ></mc-top-bar>
      <div class="main">
        <div class="column">
          <div class="top">
            <mc-lesson-list heading=${model.lessons.heading} .lessons=${model.lessons.rows}></mc-lesson-list>
            <div class="side">
              <mc-aspect-list heading=${model.aspects.heading} .aspects=${model.aspects.rows}></mc-aspect-list>
              <mc-link-list heading=${model.reference.heading} .rows=${model.reference.rows}></mc-link-list>
            </div>
          </div>
          <mc-link-list heading=${model.boxes.heading} columns=${wide ? 2 : 1} .rows=${model.boxes.rows}></mc-link-list>
          <mc-continue-bar label=${model.continue.label} ?starting=${model.continue.starting}></mc-continue-bar>
        </div>
      </div>`;
	}
};
if (!customElements.get("mc-how-to-play-page")) customElements.define("mc-how-to-play-page", McHowToPlayPage);
// src/scenes/how-to-play.ts
/**
* "How to play" (guided mode G6c part 1, `docs/guided-mode.md` §4): the learning hub Title's menu, Settings' "Play
* the tutorial", the round debrief's "Replay a lesson", and the aspect chips' own "Aspects ▸" all open.
* `view/how-to-play-model.ts`'s own header has the content split this scene shows.
*
* **THE BASICS**: the tutorial's real five lessons, each showing ✓ done or a yellow "NEXT" stamp on the first one
* not done. Lesson 1 ("How to win") opens `scenes/how-to-win.ts` with `backTo: "howToPlay"` — that screen already
* starts the tutorial game. Lessons 2–5 start the tutorial game directly, the same shared `guide/start-
* tutorial.ts#startTutorialGame` call, passing that lesson's own id as `startAtLesson` (G6c part 2,
* `guide/tutorial-checkpoints.ts`) so it replays straight to that lesson's start point instead of the top, and go
* straight to the Board.
*
* **ASPECTS**: the four playable aspect rows (`guide/aspects.ts`, Basic and 'Pool skipped per §5.4), each live and
* tappable to `scenes/aspect-lesson.ts` (G10c) with `backTo: "howToPlay"`, showing a ✓ once
* `prefs.aspectLessonsDone` includes it.
*
* **REFERENCE**: one row, "Rules & glossary", opens `SCENES.rules`.
*
* **NEW IN EACH BOX** (guided mode §3.14): a band of rows, one per box page the player has unlocked
* (`scenes/new-in-box.ts#openBoxPages`), each opening `scenes/new-in-box.ts`. No band at all while no box has a page.
*
* A red "Continue learning ▸" primary starts the first lesson not yet done (`continueLearningLesson`), the hub's
* own forward action — everything else here is optional, in whatever order the player wants to click it.
*
* **Modules always run at Full for that run only** (§3 G6c): every path this screen has into a live tutorial game
* goes through `startTutorialGame`, which sets `guide/guide-store.ts`'s run-only level override before starting —
* the saved level in `mc-guide` is never touched.
*
* Back/×/Escape (§3.10 "every tutorial screen has Back") always return to Title — this hub itself never carries a
* `backTo`, since it is always where a "How to play"-style flow starts from.
*
* The whole screen is one page element, `mc-how-to-play-page` (`views/how-to-play/`), made of section elements
* (`components/learn/`). This scene only mounts it, sets its properties from the modules above, and handles its one
* `mc-learn` event. It keeps the focus route (the page's `data-stop` parts, read by `dom/element-stops.ts`, its ring
* drawn in the DOM, `dom/dom-ring.ts`), navigation and the guide-prefs subscription.
*/
/** The ink band behind the bar, for the fade (the bar itself is as tall as its rows). */
var BAR_HEIGHT = 64;
/** The height the close's Cancel glyph is drawn for. */
var CLOSE_HINT_HEIGHT = 30;
var HowToPlayScene = class extends __webpack_exports__default.Scene {
	#route = null;
	#starting = false;
	#alive = false;
	#unsubscribePrefs = null;
	#page = null;
	#unbind = null;
	#glyphs;
	/** The ink under the bar: the dark mode tab's hole in the panel shows it. */
	#band = null;
	/** The modules the page shows now, for what a press on a row opens. */
	#modules = null;
	/** Where the body was scrolled to, kept across a restart of the screen (coming back from a lesson page). */
	#scrollTop = 0;
	/** The page's focus stops as last read (the dev hook's rects). */
	#stops = /* @__PURE__ */ new Map();
	#syncing = false;
	constructor() {
		super(SCENES.howToPlay);
	}
	create() {
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		this.#starting = false;
		this.#alive = true;
		this.#page = null;
		this.#band = this.add.rectangle(0, 0, this.scale.gameSize.width, BAR_HEIGHT, surface.ink.hex).setOrigin(0, 0);
		this.#glyphs = new ControlGlyphs(this, () => this.#compose());
		this.scale.on("resize", this.#compose, this);
		this.#unsubscribePrefs = onGuidePrefsChange(() => this.#compose());
		const offLanguage = onLanguageChange(() => this.#compose());
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#alive = false;
			this.scale.off("resize", this.#compose, this);
			this.#unsubscribePrefs?.();
			this.#unsubscribePrefs = null;
			offLanguage();
			this.#scrollTop = this.#scroller()?.scrollTop ?? this.#scrollTop;
			this.#unbind?.();
			this.#unbind = null;
			this.#glyphs.dispose();
			this.#page = null;
			this.#band = null;
		});
		this.#mount();
		this.#route = new FocusRoute(this, {
			ring: domFocusRing,
			blocked: () => this.scene.isActive(SCENES.rules),
			onCancel: () => this.#leave(),
			primary: () => "continue-learning",
			onScroll: (_dx, dy) => this.#scroller()?.scrollBy({ top: dy }),
			onPage: (direction) => this.#scroller()?.scrollBy({ top: direction * this.scale.gameSize.height * .7 })
		});
		this.#compose();
		this.#settled().then(() => {
			const scroller = this.#scroller();
			if (scroller) scroller.scrollTop = this.#scrollTop;
		});
		fadeScreenIn(this);
	}
	#scroller() {
		return this.#page?.element.scroller ?? null;
	}
	/** Mounts the page and wires what it says. */
	#mount() {
		const { width, height } = this.scale.gameSize;
		const mounted = mountElement(this, "mc-how-to-play-page", {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#page = mounted;
		mounted.element.addEventListener("mc-learn", (event) => this.#heard(event.detail));
		this.#unbind = bindStopFocus(mounted.element, (key) => this.#route?.focusKey(key));
	}
	/** The page said something (a tap, or the focus route's click on a stop). */
	#heard(detail) {
		const modules = this.#modules;
		switch (detail.type) {
			case "close": return this.#leave();
			case "lesson": {
				const lesson = modules?.lessons.find((l) => l.id === detail.id);
				if (lesson) this.#openLesson(lesson);
				return;
			}
			case "aspect": {
				const aspect = modules?.aspects.find((a) => a.aspect === detail.aspect);
				if (aspect) this.#openAspectLesson(aspect);
				return;
			}
			case "reference": return this.#openReference();
			case "box": {
				const box = modules?.boxes.find((b) => b.id === detail.id);
				if (box) this.#openBoxPage(box);
				return;
			}
			case "continue":
				if (modules) this.#continueLearning(modules);
				return;
			default: return;
		}
	}
	#model(modules) {
		const title = t("title.howToPlay");
		const done = t("howToPlay.done");
		return {
			header: {
				heading: title,
				closeLabel: t("scenario.back"),
				glyph: this.#glyphs.glyph("close", ["cancel"], "ink", CLOSE_HINT_HEIGHT)
			},
			lessons: {
				heading: t("howToPlay.basics"),
				rows: modules.lessons.map((lesson) => ({
					id: lesson.id,
					index: lesson.index,
					title: lesson.title,
					done: lesson.done,
					recommended: lesson.recommended,
					doneLabel: done,
					nextLabel: t("howToPlay.next")
				}))
			},
			aspects: {
				heading: t("howToPlay.aspects"),
				rows: modules.aspects.map((aspect) => ({
					aspect: aspect.aspect,
					name: aspect.name,
					tagline: aspect.tagline,
					done: aspect.done,
					doneLabel: done
				}))
			},
			reference: {
				heading: t("howToPlay.reference"),
				rows: [{
					stop: "reference",
					heading: modules.reference.title,
					detail: modules.reference.detail,
					action: { type: "reference" }
				}]
			},
			boxes: {
				heading: t("howToPlay.newInBox"),
				rows: modules.boxes.map((box) => ({
					stop: `box:${box.id}`,
					heading: box.title,
					detail: box.summary,
					action: {
						type: "box",
						id: box.id
					}
				}))
			},
			continue: {
				label: this.#starting ? t("howToPlay.suitingUp") : modules.recommendedLessonIndex === null ? t("howToPlay.playAgain") : t("howToPlay.continue"),
				starting: this.#starting
			}
		};
	}
	/** Sets the page from the modules and the screen's shape. */
	#compose() {
		if (!this.#alive || !this.#page) return;
		this.#glyphs.reset();
		const { width, height } = this.scale.gameSize;
		const form = formFactorFor(width, height);
		const wide = form === "desktop" || form === "tabletLandscape";
		const modules = howToPlayModules(guidePrefs(), openBoxPages());
		this.#modules = modules;
		this.#band?.setSize(width, BAR_HEIGHT);
		const { region, element } = this.#page;
		region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		element.mode = wide ? "wide" : "narrow";
		element.model = this.#model(modules);
		this.#glyphs.settled();
		this.#queueStops();
		this.#publishDebug(modules);
	}
	/** Resolves once the page and its parts have drawn. */
	async #settled() {
		if (this.#page) await settleElements(this.#page.element);
	}
	/** Reads the page's stops once it has drawn, its parts included (every row is a level down). */
	#queueStops() {
		if (this.#syncing) return;
		this.#syncing = true;
		this.#settled().then(() => {
			this.#syncing = false;
			if (this.#alive) this.#syncStops();
		});
	}
	#syncStops() {
		if (!this.#page || !this.#route || !this.#modules) return;
		const { element, region } = this.#page;
		this.#stops = new Map(focusStopsOf(element, (target) => region.rectOf(target)));
		this.#route.set(howToPlayFocusOrder(this.#modules), this.#stops);
	}
	/** Dev e2e hook (never referenced by product code): each row's rect on screen right now (scroll applied), so a script can click a row that is in view. */
	#publishDebug(modules) {
		const rectOf = (key) => {
			const rect = this.#stops.get(key)?.rect;
			return (typeof rect === "function" ? rect() : rect) ?? {
				x: 0,
				y: 0,
				width: 0,
				height: 0
			};
		};
		const { width, height } = this.scale.gameSize;
		window.__mcHowToPlayDebug = {
			viewport: () => {
				const scroller = this.#scroller();
				return scroller && this.#page ? this.#page.region.rectOf(scroller) : {
					x: 0,
					y: 0,
					width,
					height
				};
			},
			lessons: () => modules.lessons.map((l) => ({
				id: l.id,
				...rectOf(`lesson:${l.id}`)
			})),
			aspects: () => modules.aspects.map((a) => ({
				id: a.aspect,
				...rectOf(`aspect:${a.aspect}`)
			})),
			reference: () => rectOf("reference"),
			boxes: () => modules.boxes.map((bx) => ({
				id: bx.id,
				title: bx.title,
				...rectOf(`box:${bx.id}`)
			}))
		};
	}
	#openBoxPage(box) {
		this.scale.off("resize", this.#compose, this);
		goToScreen(this, SCENES.newInBox, { boxId: box.id });
	}
	async #continueLearning(modules) {
		if (this.#starting) return;
		await this.#openLesson(continueLearningLesson(modules));
	}
	/** Lesson 1 ("how-to-win") opens the pre-game screen; every other lesson starts the tutorial game directly,
	* replayed straight to that lesson's own checkpoint (G6c part 2, this file's header), and jumps to the Board. */
	async #openLesson(lesson) {
		if (this.#starting) return;
		if (lesson.id === "how-to-win") {
			this.scale.off("resize", this.#compose, this);
			goToScreen(this, SCENES.howToWin, { backTo: "howToPlay" });
			return;
		}
		this.#starting = true;
		this.#compose();
		await startTutorialGame({ startAtLesson: lesson.id });
		if (!this.sys.isActive()) return;
		this.scale.off("resize", this.#compose, this);
		goToScreen(this, SCENES.board);
	}
	/** Opens `aspect.aspect`'s lesson page (G10c), returning here on Back/×/Escape. */
	#openAspectLesson(aspect) {
		this.scale.off("resize", this.#compose, this);
		goToScreen(this, SCENES.aspectLesson, {
			aspect: aspect.aspect,
			backTo: "howToPlay"
		});
	}
	#openReference() {
		this.scene.launch(SCENES.rules, { initialTab: "glossary" });
	}
	#leave() {
		this.scale.off("resize", this.#compose, this);
		goToScreen(this, SCENES.title);
	}
};
export { HowToPlayScene };
