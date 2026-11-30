import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { C as c, G as i$1, J as b, K as A, S as glyphLabelShift, X as i, _ as McPress, a as focusStopsOf, b as o, f as mountElement, g as PressBaseStyles, r as bindStopFocus, t as domFocusRing } from "./dom-ring-DIjOu6gq.js";
import { t as LearnElement } from "./LearnElement-DqgWMqT4.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { i as onLanguageChange } from "./language-change-FOdj55m0.js";
import { n as displayCopyOf, r as pickTitleArt, t as TITLE_ART } from "./title-art-BtbCBIWf.js";
import { t as TUTORIAL_LESSONS } from "./tutorial-lessons-DysqgprR.js";
import { d as formFactorFor } from "./layout-DGbpO-ga.js";
import { i as setGuidePrefs, t as guidePrefs } from "./guide-store-BNm0s3vv.js";
import { m as withLevel } from "./guide-prefs-CzNMKVzA.js";
import { n as newGameDraft } from "./title-Bm_T44S3.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/components/learn/mc-guide-art/mc-guide-art.styles.ts
var McGuideArtStyles = i`
  :host {
    position: relative;
    display: block;
    overflow: hidden;
    min-height: 0;
    background-color: var(--mc-fill-ink);
    background-image: radial-gradient(
      circle,
      color-mix(in srgb, var(--mc-text-paper) 13%, transparent) 1px,
      transparent 1.2px
    );
    background-size: 8px 8px;
  }
  .pic {
    position: absolute;
    inset: 0;
  }
  /* The scrim so the banner reads over any picture. */
  .scrim {
    position: absolute;
    inset: 0;
    background: var(--mc-fill-ink);
    opacity: 0.5;
  }
  :host([wide]) .scrim {
    opacity: 0.28;
  }
  .banner {
    position: absolute;
    left: 16px;
    bottom: 20px;
    width: min(240px, calc(100% - 32px));
    height: 56px;
    display: grid;
    place-items: center;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    border: 3px solid var(--mc-line-ink);
    box-shadow: 3px 3px 0 var(--mc-fill-ink);
  }
  :host([wide]) .banner {
    left: 20px;
    width: min(280px, calc(100% - 40px));
  }
  .words {
    padding: 0 8px;
    text-align: center;
    font-family: var(--mc-font-display);
    font-size: 22px;
    line-height: 1.05;
    text-transform: uppercase;
  }
`;
// src/components/learn/mc-guide-art/McGuideArt.ts
/**
* # Guide art
* The first-run chooser's picture: the title art cropped to fill its panel over an ink ground with the table's dot grid,
* an ink scrim so the yellow banner reads over any picture, and the banner ("NEW TO THE FIGHT?") at its foot. The picture
* is the panel-size copy the build makes, loaded lazily; with none the ink ground and banner stand alone. Decorative: no
* press, no focus.
*
* @element mc-guide-art
* @prop picture - The title art (`PictureSource`, its `cover` set to centre the crop), or none.
* @attr heading - The banner's words, already translated.
* @attr wide - The wide screen's left panel (a lighter scrim, a wider banner).
* @fires mc-image-error - The picture's URL failed to load.
*/
var McGuideArt = class extends i$1 {
	static styles = [McGuideArtStyles];
	static properties = {
		picture: { attribute: false },
		heading: { type: String },
		wide: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.picture = null;
		this.heading = "";
		this.wide = false;
	}
	render() {
		return b`${this.picture ? b`<mc-picture-tile class="pic" .picture=${this.picture} .frame=${0} ground="ink"></mc-picture-tile>` : A}
      <div class="scrim"></div>
      <div class="banner"><span class="words">${this.heading}</span></div>`;
	}
};
// src/components/learn/mc-guide-art/mc-guide-art.ts
if (!customElements.get("mc-guide-art")) customElements.define("mc-guide-art", McGuideArt);
// src/components/learn/mc-guide-options/mc-guide-options.styles.ts
var McGuideOptionsStyles = i`
  :host {
    display: block;
    min-width: 0;
    font-family: var(--mc-font-body);
    color: var(--mc-text-ink);
  }
  .subtitle {
    margin: 0 0 12px;
    font-size: 14px;
    line-height: 1.45;
  }
  .list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 6px;
    margin-top: 10px;
  }
  .chips mc-stamp {
    --stamp-pad: 8px;
  }
`;
// src/components/learn/mc-guide-options/McGuideOptions.ts
/**
* # Guide options
* The chooser's column: its one-line subtitle over the three guide levels as radio cards (`mc-guide-option`). On the wide
* screen the recommended card also holds the tutorial's five lessons as small chips, in their real order. A tap on a card
* is `{ type: "option", value }` as `mc-learn`; the chosen level is the scene's, passed in each card's model.
*
* @element mc-guide-options
* @attr subtitle - The line over the cards, already translated.
* @prop options - The cards (`GuideOptionModel`).
* @prop chips - The lesson chips shown in the recommended card (none on a narrow screen).
* @fires mc-learn - `{ type: "option", value }`.
*/
var McGuideOptions = class extends LearnElement {
	static styles = [McGuideOptionsStyles];
	static properties = {
		subtitle: { type: String },
		options: { attribute: false },
		chips: { attribute: false }
	};
	constructor() {
		super();
		this.subtitle = "";
		this.options = [];
		this.chips = [];
	}
	render() {
		return b`<p class="subtitle">${this.subtitle}</p>
      <div class="list" role="radiogroup">
        ${c(this.options, (option) => option.value, (option) => b`<mc-guide-option .model=${option}>
              ${option.recommended && this.chips.length > 0 ? b`<div class="chips">
                      ${this.chips.map((chip) => b`<mc-stamp label=${chip}></mc-stamp>`)}
                    </div>` : A}
            </mc-guide-option>`)}
      </div>`;
	}
};
// src/components/learn/mc-guide-option/mc-guide-option.styles.ts
var McGuideOptionStyles = [PressBaseStyles, i`
    :host {
      min-width: 0;
    }
    .frame {
      position: relative;
      display: flex;
      align-items: flex-start;
      gap: 12px;
      padding: 14px 20px;
      background: var(--mc-fill-card);
      border: 1.5px solid var(--mc-line-ink);
    }
    :host([selected]) .frame {
      border: 3px solid var(--mc-fill-red);
      /* The heavier border takes room: the padding gives it back so the words do not move. */
      padding: 12.5px 18.5px;
    }
    .radio {
      flex: none;
      width: 18px;
      height: 18px;
      margin-top: 1px;
      border: 2px solid var(--mc-line-ink);
      border-radius: 50%;
    }
    .radio[data-on] {
      background: radial-gradient(circle, var(--mc-fill-red) 0 4px, transparent 5px);
    }
    .text {
      flex: 1;
      min-width: 0;
    }
    .title {
      font-size: 17px;
      font-weight: 800;
      line-height: 1.2;
    }
    .body {
      margin-top: 4px;
      font-size: 13px;
      line-height: 1.4;
    }
    /* Stays clear of the stamp at the card's top right. */
    .tagged .text {
      padding-right: 96px;
    }
    .tag {
      position: absolute;
      top: 10px;
      right: 10px;
    }
  `];
// src/components/learn/mc-guide-option/McGuideOption.ts
/**
* # Guide option
* One guide level the first-run chooser offers (Learn as you play, Hints only, No guide) as a radio card: a radio dot, its
* name and one line, a RECOMMENDED stamp on the guide's pick, and a slot under the words (the lesson chips). The chosen
* card says so three ways: a filled dot, a heavy red outline and `aria-checked`, so it never rests on colour alone. The card
* is a focus stop `option:<value>`; a tap raises `{ type: "option", value }`.
*
* @element mc-guide-option
* @prop model - The card (`GuideOptionModel`).
* @slot - Under the words: the lesson chips.
* @fires mc-pressed - `PressDetail` whose action is `{ type: "option", value }`.
*/
var McGuideOption = class extends McPress {
	static styles = [McGuideOptionStyles];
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
	/** One of an exclusive set: a radio whose checked state is the one accessible state. */
	semantics() {
		return {
			role: "radio",
			checked: this.selected
		};
	}
	willUpdate() {
		const option = this.model;
		this.selected = option?.selected ?? false;
		if (option) {
			this.stop = `option:${option.value}`;
			this.action = {
				type: "option",
				value: option.value
			};
		}
	}
	render() {
		const option = this.model;
		if (!option) return A;
		return b`<div class=${option.recommended ? "frame tagged" : "frame"}>
      <span class="radio" ?data-on=${option.selected} aria-hidden="true"></span>
      <div class="text">
        <div class="title">${option.label}</div>
        <div class="body">${option.body}</div>
        <slot></slot>
      </div>
      ${option.recommended ? b`<mc-stamp class="tag" tone="red" label=${option.recommendedLabel}></mc-stamp>` : A}
    </div>`;
	}
};
// src/components/learn/mc-guide-option/mc-guide-option.ts
if (!customElements.get("mc-guide-option")) customElements.define("mc-guide-option", McGuideOption);
// src/components/learn/mc-guide-options/mc-guide-options.ts
if (!customElements.get("mc-guide-options")) customElements.define("mc-guide-options", McGuideOptions);
// src/components/learn/mc-guide-actions/mc-guide-actions.styles.ts
var McGuideActionsStyles = i`
  :host {
    display: flex;
    gap: 12px;
    align-items: stretch;
  }
  .suit {
    flex: 1;
    height: 52px;
  }
  /* Wide: Suit up takes 62% of the column and Back sits at its far end. */
  :host([show-back]) .suit {
    flex: 0 0 62%;
  }
  .ctl {
    position: relative;
    flex: none;
    margin-left: auto;
    width: 96px;
    height: 52px;
  }
  .back {
    --chip-height: 52px;
    --chip-size: 18px;
    --chip-fill: var(--mc-fill-parchment);
    width: 100%;
    height: 100%;
  }
`;
// src/components/learn/mc-guide-actions/McGuideActions.ts
/**
* # Guide actions
* The chooser's two ways on: "Suit up", the screen's one red action (it records the picked level and goes on), and, on the
* wide screen, a quiet "Back" (to Title with nothing saved) with the Cancel glyph on it while a keyboard or pad is in use.
* The focus stops are `suit-up` and `back`.
*
* @element mc-guide-actions
* @attr suit-label - Suit up, already translated.
* @attr back-label - Back, already translated.
* @attr show-back - The Back button is drawn (the wide screen only).
* @prop back-glyph - The Cancel glyph on Back, or none.
* @fires mc-learn - `{ type: "back" }` and `{ type: "suit-up" }`.
*/
var McGuideActions = class extends LearnElement {
	static styles = [McGuideActionsStyles];
	static properties = {
		suitLabel: {
			type: String,
			attribute: "suit-label"
		},
		backLabel: {
			type: String,
			attribute: "back-label"
		},
		showBack: {
			type: Boolean,
			attribute: "show-back",
			reflect: true
		},
		backGlyph: { attribute: false }
	};
	constructor() {
		super();
		this.suitLabel = "";
		this.backLabel = "";
		this.showBack = false;
		this.backGlyph = void 0;
	}
	render() {
		return b`<mc-button
        class="suit"
        kind="primary"
        display
        data-stop="suit-up"
        .label=${this.suitLabel}
        @mc-press=${(event) => {
			event.stopPropagation();
			this.emit({ type: "suit-up" });
		}}
      ></mc-button>
      ${this.showBack ? b`<div class="ctl" style=${o({ "--mc-label-shift": `${glyphLabelShift(this.backGlyph)}px` })}>
              <mc-chip class="back" .stop=${"back"} label=${this.backLabel} .action=${{ type: "back" }}></mc-chip>
              <mc-glyph-hint .glyph=${this.backGlyph}></mc-glyph-hint>
            </div>` : A}`;
	}
};
// src/components/learn/mc-guide-actions/mc-guide-actions.ts
if (!customElements.get("mc-guide-actions")) customElements.define("mc-guide-actions", McGuideActions);
// src/views/guide-chooser/mc-guide-chooser-page/mc-guide-chooser-page.styles.ts
var GuideChooserPageStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    font-family: var(--mc-font-body);
    color: var(--mc-text-ink);
    background-color: var(--mc-fill-paper);
    -webkit-font-smoothing: antialiased;
  }
  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }
  /* Narrow: the picture over the choices, 42% of the height, the banner at its foot. */
  mc-guide-art {
    flex: 0 0 42%;
  }
  .column {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 20px 16px 16px;
  }
  /* The choices scroll when a long translation needs the room; Suit up stays in reach under them. */
  .choices {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: thin;
    /* A 3px outline on a card is not clipped by the scroller. */
    padding: 3px;
    margin: -3px;
  }
  mc-guide-actions {
    flex: none;
  }
  /* A short phone gives the choices more of its height. */
  @media (max-height: 720px) {
    :host(:not([mode="wide"])) mc-guide-art {
      flex-basis: 30%;
    }
  }
  /* Wide: the picture is a left panel (42% of the width), the choices a column beside it. */
  :host([mode="wide"]) {
    flex-direction: row;
    background-image: radial-gradient(
      circle,
      color-mix(in srgb, var(--mc-fill-ink) 10%, transparent) 1px,
      transparent 1.2px
    );
    background-size: 6px 6px;
  }
  :host([mode="wide"]) mc-guide-art {
    flex: 0 0 42%;
  }
  /* The column opens under the dark mode tab, which hangs from the top centre of the screen. */
  :host([mode="wide"]) .column {
    padding: 48px 24px 24px;
  }
`;
// src/views/guide-chooser/mc-guide-chooser-page/mc-guide-chooser-page.ts
/**
* The first-run chooser, the page: only composes. The picture with its banner (a left panel on a wide screen, the top 42%
* of a narrow one), then the column of choices (the subtitle and the three guide levels as radio cards, the recommended
* one holding the tutorial's lesson chips on a wide screen) and, under them, Suit up (and Back, wide). Each part is its own
* element in `components/learn/`; this file registers them once (shared `@mc/ui` elements are defined by the ui entry) and
* holds only what crosses them: the `mode` the scene sets from the screen's shape.
*
* In: `mode` and the `model`. Out: `mc-learn` (`LearnEventDetail`) from the parts and `mc-image-error` from the picture.
*/
var McGuideChooserPage = class extends i$1 {
	static styles = [GuideChooserPageStyles];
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
	render() {
		const model = this.model;
		if (!model) return A;
		const wide = this.mode === "wide";
		return b`<mc-guide-art ?wide=${wide} heading=${model.art.heading} .picture=${model.art.picture}></mc-guide-art>
      <div class="column">
        <div class="choices">
          <mc-guide-options
            subtitle=${model.options.subtitle}
            .options=${model.options.options}
            .chips=${model.options.chips}
          ></mc-guide-options>
        </div>
        <mc-guide-actions
          suit-label=${model.actions.suitLabel}
          back-label=${model.actions.backLabel}
          ?show-back=${wide}
          .backGlyph=${model.actions.backGlyph}
        ></mc-guide-actions>
      </div>`;
	}
};
if (!customElements.get("mc-guide-chooser-page")) customElements.define("mc-guide-chooser-page", McGuideChooserPage);
// src/view/guide-chooser-model.ts
/**
* The first-run chooser (guided mode G6a, `docs/guided-mode.md` §3.9, §4): "New to the fight?" — three guide-level
* radio cards (Learn as you play / Hints only / No guide) and a single forward action, "Suit up". Pure data plus a
* pure layout, same split as every other screen in this codebase — `scenes/guide-chooser.ts` draws it, this module
* decides what to draw and where.
*
* Content is real, not the design tiles' placeholder Crossbones/Spider-Woman matchup (`docs/guided-mode.md` §1):
* the tutorial is Core Set Rhino with Spider-Man (§3.1), and the lesson chips shown on wide layouts come straight
* from `guide/tutorial-lessons.ts`'s own five lessons, in their real order — never a second, hand-copied list that
* could drift from what the tutorial actually teaches.
*/
/** The three radio cards, top to bottom — wording from `docs/guided-mode.md` §4 G6a's own brief. */
var GUIDE_CHOOSER_OPTIONS = [
	{
		value: "full",
		labelKey: "guide.full.label",
		bodyKey: "guide.full.body",
		recommended: true
	},
	{
		value: "hints",
		labelKey: "guide.hints.label",
		bodyKey: "guide.hints.body",
		recommended: false
	},
	{
		value: "off",
		labelKey: "guide.off.label",
		bodyKey: "guide.off.body",
		recommended: false
	}
];
/** "1 · HOW TO WIN", "2 · HERO & ALTER-EGO", … — the tutorial's real five lessons, in their real order (§3.4), for the "Learn as you play" card's chip row on wide layouts. */
function guideChooserLessonChips() {
	return TUTORIAL_LESSONS.map((lesson, index) => `${index + 1} · ${t(`howToPlay.lesson.${lesson.id}`)}`.toLocaleUpperCase());
}
/** Focus order: each radio card, then (wide only) Back, then Suit up. */
function guideChooserFocusOrder(wide) {
	return [
		...GUIDE_CHOOSER_OPTIONS.map((option) => `option:${option.value}`),
		...wide ? ["back"] : [],
		"suit-up"
	];
}
// src/scenes/guide-chooser.ts
/**
* The first-run chooser (guided mode G6a, `docs/guided-mode.md` §3.9, §4): "New to the fight?" — read
* `guide-chooser-model.ts`'s header for the content split this scene shows.
*
* Reached from Title's New game while `isFirstLaunch(guidePrefs())` is true (no `mc-guide`
* record yet). Every other path here is deliberate: `?screen=chooser` (dev jump), and later Settings' "Play the
* tutorial" / Title's "How to play" hub (G6c).
*
* Picking "Learn as you play" and pressing Suit up goes to G6b's "How to win" screen (`scenes/how-to-win.ts`) with
* `backTo: "chooser"`, so its own Back/×/Escape return here rather than to Title. How to win's own "Start the
* fight" is what actually starts the tutorial game, the same way the dev jump `?screen=board&tutorial=1` does
* (`scenes/boot.ts`'s own `startDevTutorialGame`) — both go through `guide/start-tutorial.ts`'s one shared
* `startTutorialGame`. Hints/No guide record the level and carry on into scenario select.
*
* Back or Escape returns to Title with nothing saved (§3.10: "nobody is locked in"); the chooser asks again at the next
* New game.
*
* The whole screen is one page element, `mc-guide-chooser-page` (`views/guide-chooser/`), made of section elements
* (`components/learn/`): the picture (the panel-size WebP copy of the title picture, `art/title-art.ts`
* `displayCopyOf`, a lazy `<img>`), the three guide levels as radio cards and Suit up. This scene only mounts it, sets
* its properties, and handles its one `mc-learn` event. It keeps the focus route (the page's `data-stop` parts, read by
* `dom/element-stops.ts`, its ring drawn in the DOM, `dom/dom-ring.ts`), the picked level, the Back glyph and navigation.
*/
/** The height Back is drawn for, which its Cancel glyph is sized from. */
var BACK_HEIGHT = 52;
var GuideChooserScene = class extends __webpack_exports__default.Scene {
	#render = new SceneRender(() => this.#alive);
	#glyphs;
	#route = null;
	#selected = "full";
	#art = null;
	#alive = false;
	#page = null;
	#unbind = null;
	#syncing = false;
	#wide = false;
	constructor() {
		super(SCENES.guideChooser);
	}
	create() {
		this.#render.reopen();
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		this.#alive = true;
		this.#page = null;
		this.#glyphs = new ControlGlyphs(this, () => this.#compose());
		this.scale.on("resize", this.#compose, this);
		const unsubscribeLanguage = onLanguageChange(() => {
			if (this.sys.isActive()) this.#compose();
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#render.close();
			this.#alive = false;
			this.scale.off("resize", this.#compose, this);
			unsubscribeLanguage();
			this.#unbind?.();
			this.#unbind = null;
			this.#glyphs.dispose();
			this.#page = null;
		});
		this.#selected = "full";
		this.#art = pickTitleArt(TITLE_ART, null);
		this.#mount();
		this.#route = new FocusRoute(this, {
			ring: domFocusRing,
			onCancel: () => this.#decline(),
			primary: () => "suit-up"
		});
		this.#compose();
		fadeScreenIn(this);
	}
	/** Mounts the page and wires what it says. */
	#mount() {
		const { width, height } = this.scale.gameSize;
		const mounted = mountElement(this, "mc-guide-chooser-page", {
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
		switch (detail.type) {
			case "option":
				this.#selected = detail.value;
				return this.#compose();
			case "back": return this.#decline();
			case "suit-up": return this.#chooseGuide();
			default: return;
		}
	}
	#model(wide) {
		return {
			art: {
				picture: this.#art ? {
					src: displayCopyOf(this.#art).url,
					cover: {
						x: .5,
						y: .5
					}
				} : null,
				heading: t("guide.title")
			},
			options: {
				subtitle: t("guide.subtitle"),
				options: GUIDE_CHOOSER_OPTIONS.map((option) => ({
					value: option.value,
					label: t(option.labelKey),
					body: t(option.bodyKey),
					selected: this.#selected === option.value,
					recommended: option.recommended,
					recommendedLabel: t("guide.recommended")
				})),
				chips: wide ? guideChooserLessonChips() : []
			},
			actions: {
				suitLabel: t("guide.suitUp"),
				backLabel: t("guide.back"),
				backGlyph: this.#glyphs.glyph("back", ["cancel"], "paper", BACK_HEIGHT)
			}
		};
	}
	/** Sets the page from the picked level and the screen's shape. */
	#compose() {
		if (!this.#alive || !this.#page) return;
		this.#glyphs.reset();
		const { width, height } = this.scale.gameSize;
		const form = formFactorFor(width, height);
		const wide = form === "desktop" || form === "tabletLandscape";
		this.#wide = wide;
		const { region, element } = this.#page;
		region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		element.mode = wide ? "wide" : "narrow";
		element.model = this.#model(wide);
		this.#glyphs.settled();
		this.#queueStops();
	}
	/** Reads the page's stops once it has drawn, its parts included (every card is a level down). */
	#queueStops() {
		if (this.#syncing || !this.#page) return;
		this.#syncing = true;
		const { element, region } = this.#page;
		this.#render.render(element, () => {
			this.#syncing = false;
			if (!this.#alive || !this.#route) return;
			this.#route.set(guideChooserFocusOrder(this.#wide), focusStopsOf(element, (target) => region.rectOf(target)));
		});
	}
	/** SUIT UP: writes the picked level (`withLevel` marks the chooser seen), then either goes to How to win (G6b) or
	* carries on with the New game the player started (scenario select). */
	#chooseGuide() {
		setGuidePrefs(withLevel(guidePrefs(), this.#selected));
		this.scale.off("resize", this.#compose, this);
		if (this.#selected === "full") {
			goToScreen(this, SCENES.howToWin, { backTo: "chooser" });
			return;
		}
		goToScreen(this, SCENES.scenarioSelect, { draft: newGameDraft() });
	}
	/** Back / Escape: back to Title with nothing saved (§3.10: never a trap). The chooser asks again at the next
	* New game, since no choice was made. */
	#decline() {
		this.scale.off("resize", this.#compose, this);
		goToScreen(this, SCENES.title);
	}
};
export { GuideChooserScene };
