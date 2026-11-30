import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { G as i$1, J as b, K as A, V as ThemeStyles, X as i, a as focusStopsOf, f as mountElement, r as bindStopFocus, t as domFocusRing } from "./dom-ring-DIjOu6gq.js";
import { t as FeatureElement } from "./feature-element-Cv7aVlLH.js";
import { n as defineFeature } from "./feature-relay-DTyu1jQK.js";
import { i as sideStoryPageArt, n as sideStoryFor, r as SIDE_STORY_ART } from "./side-stories-MX-wMtsK.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { a as campaignFrame } from "./campaign-chrome-CWcGWpa0.js";
import { a as resolveComicBeats, i as prevComicBeat, r as nextComicBeat, t as comicReaderViewOf, u as drawComicReaderPicture } from "./comic-reader-model-DZTuBWNC.js";
import { n as onTap } from "./tap-Dadqy6dX.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { t as hintGlyphOf } from "./hint-glyph-H7a-DDLG.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { i as onLanguageChange } from "./language-change-FOdj55m0.js";
import { t as bindExtraInput } from "./extra-input-DVu6WJ6l.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/components/side-story/shared/side-story-events.types.ts
/**
* What the side-story reader elements say to the scene: one `mc-side-story` event, bubbling and composed, whose `detail`
* is one of these (so the panel region can hold it back while its scene is not taking input, `GUARDED_EVENTS`). The
* comic picture itself is drawn in the canvas, so a tap on it is the scene's own zone, not an event of these.
*/
var SIDE_STORY_EVENT = "mc-side-story";
var sideStoryEvent = (detail) => new CustomEvent(SIDE_STORY_EVENT, {
	detail,
	bubbles: true,
	composed: true
});
// src/components/side-story/mc-side-story-stage/mc-side-story-stage.styles.ts
var McSideStoryStageStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    min-height: 0;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .reading {
    flex: 1 1 0;
    min-height: 0;
  }
  .where {
    flex: none;
    height: 22px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
`;
// src/components/side-story/mc-side-story-stage/McSideStoryStage.ts
/**
* # Side story stage
* The reading area and the line under it ("PAGE 2 · PANEL 3"). The comic picture is drawn in the canvas (its camera pans
* and masks animate every frame), so the reading area is an empty box the scene reads (`readingArea`) and leaves a hole
* at: the picture is seen through it, and a tap there reaches the scene's own zone.
*
* @element mc-side-story-stage
*/
var McSideStoryStage = class extends i$1 {
	static styles = [ThemeStyles, McSideStoryStageStyles];
	static properties = { where: { type: String } };
	constructor() {
		super();
		this.where = "";
	}
	/** The box the comic picture is shown in. */
	get readingArea() {
		return this.renderRoot.querySelector(".reading");
	}
	render() {
		return b`<div class="reading"></div>
      <div class="where" role="status">${this.where}</div>`;
	}
};
// src/components/side-story/mc-side-story-stage/mc-side-story-stage.ts
if (!customElements.get("mc-side-story-stage")) customElements.define("mc-side-story-stage", McSideStoryStage);
// src/components/side-story/shared/side-story-events.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against SideStoryEventDetail). */
var SIDE_STORY_FEATURE = defineFeature(SIDE_STORY_EVENT, {
	close: {},
	next: {},
	back: {}
});
// src/components/side-story/shared/SideStoryElement.ts
/** The base of the side-story elements: one typed way to speak to the scene (`mc-side-story`). */
var SideStoryElement = class extends FeatureElement {
	feature = SIDE_STORY_FEATURE;
};
// src/components/side-story/mc-side-story-actions/mc-side-story-actions.styles.ts
var McSideStoryActionsStyles = i`
  :host {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
    height: 88px;
    padding: 0 16px;
    background: var(--mc-fill-ink);
  }
  :host([compact]) {
    height: 68px;
    padding: 0 12px;
  }
  .back {
    flex: none;
    width: 110px;
    height: 62px;
    --mc-button-size: 13px;
  }
  :host([compact]) .back {
    width: 64px;
    height: 52px;
  }
  .next {
    flex: 1 1 0;
    max-width: 425px;
    height: 62px;
    --mc-button-size: 22px;
  }
  :host([compact]) .next {
    max-width: none;
    height: 52px;
  }
`;
// src/components/side-story/mc-side-story-actions/McSideStoryActions.ts
/**
* # Side story actions
* The ink action bar: BACK (from the second beat on) and the big primary NEXT, or DONE on the last beat, with the
* Activate glyph while a keyboard or pad is in use. Focus stops `back` and `next`.
*
* @element mc-side-story-actions
* @fires mc-side-story - `back` and `next`.
*/
var McSideStoryActions = class extends SideStoryElement {
	static styles = [ThemeStyles, McSideStoryActionsStyles];
	static properties = {
		hasBack: {
			type: Boolean,
			attribute: "has-back"
		},
		backLabel: {
			type: String,
			attribute: "back-label"
		},
		nextLabel: {
			type: String,
			attribute: "next-label"
		},
		nextGlyph: { attribute: false },
		compact: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.hasBack = false;
		this.backLabel = "";
		this.nextLabel = "";
		this.nextGlyph = null;
		this.compact = false;
	}
	render() {
		return b`${this.hasBack ? b`<mc-button
              class="back"
              kind="onInk"
              data-stop="back"
              .label=${this.backLabel}
              @mc-press=${() => this.emit({ type: "back" })}
            ></mc-button>` : A}<mc-hint-button
        class="next"
        kind="primary"
        display
        data-stop="next"
        .label=${this.nextLabel}
        .glyph=${this.nextGlyph}
        @mc-press=${(event) => {
			event.stopPropagation();
			this.emit({ type: "next" });
		}}
      ></mc-hint-button>`;
	}
};
// src/components/side-story/mc-side-story-actions/mc-side-story-actions.ts
if (!customElements.get("mc-side-story-actions")) customElements.define("mc-side-story-actions", McSideStoryActions);
// src/views/side-story/mc-side-story-page/mc-side-story-page.styles.ts
/** The page: the reader frame on the ink ground, its bar as tall as the header's words need. */
var McSideStoryPageStyles = i`
  :host {
    display: block;
    width: 100%;
    height: 100%;
  }
  mc-reader {
    background: var(--mc-fill-ink);
  }
  .close {
    width: 96px;
    height: 30px;
    --mc-button-size: 11px;
  }
  :host([compact]) .close {
    width: 78px;
  }
`;
// src/views/side-story/mc-side-story-page/mc-side-story-page.ts
/**
* # Side story (page)
* The side-story reader's chrome as one element that only composes: the shared `mc-reader` frame (`@mc/ui`) holding the
* header, the reading area with its page line, and the action bar. The comic picture is drawn in the canvas and shown
* through the reading area (`readingArea`). The scene mounts it in a `DomRegion`, sets `model` and listens for
* `mc-side-story`.
*
* @element mc-side-story-page
* @prop model - `SideStoryPageModel`.
* @fires mc-side-story - `SideStoryEventDetail`, from any section.
*/
var McSideStoryPage = class extends i$1 {
	static styles = [ThemeStyles, McSideStoryPageStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	/** The box the comic picture is shown in: the scene reads its rect and leaves a hole there. */
	get readingArea() {
		return this.renderRoot.querySelector("mc-side-story-stage")?.readingArea ?? null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-reader no-side pane="main">
      <mc-top-bar
        slot="bar"
        ?compact=${m.compact}
        .eyebrow=${m.header.label}
        .heading=${m.header.title}
        .subtitle=${m.header.credit}
      >
        <mc-hint-button
          slot="end"
          class="close"
          data-stop="close"
          kind="onInk"
          .label=${m.header.closeLabel}
          .glyph=${m.header.closeGlyph}
          @mc-press=${(event) => {
			event.stopPropagation();
			this.dispatchEvent(sideStoryEvent({ type: "close" }));
		}}
        ></mc-hint-button>
      </mc-top-bar>
      <mc-side-story-stage slot="main" .where=${m.where}></mc-side-story-stage>
      <mc-side-story-actions
        slot="foot"
        ?compact=${m.compact}
        ?has-back=${m.actions.hasBack}
        .backLabel=${m.actions.backLabel}
        .nextLabel=${m.actions.nextLabel}
        .nextGlyph=${m.actions.nextGlyph}
      ></mc-side-story-actions>
    </mc-reader>`;
	}
};
if (!customElements.get("mc-side-story-page")) customElements.define("mc-side-story-page", McSideStoryPage);
// src/scenes/side-story-reader.ts
/**
* The side-story reader: an earned side story (`content/side-stories.ts`) read beat by beat in the guided comic reader
* (`ui/comic-reader.ts`), the way a one-off scenario's intro reads its page (`scenes/scenario-intro.ts`). Every page is
* Marvel's own lettered page, so the camera frames one panel at a time, panning from one to the next across a page, and
* each page ends on the whole page before the next one cuts in.
*
* Reached from Extras > Side Stories; leaving (the last beat's "DONE", CLOSE, or Escape) goes back to that tab.
*
* **The chrome is one page element**, `mc-side-story-page` (`views/side-story/`): the header (SIDE STORY, the title and
* credit, CLOSE with its Start glyph), the "PAGE 2 · PANEL 3" line and the action bar (BACK, NEXT / DONE with its glyph).
* The comic picture itself stays Phaser (its animated camera pan, panel spotlight and masks) and shows through a hole at
* the page's reading area, redrawn on its own while the pan tweens so the page is not rebuilt every frame.
*/
/** As a one-off intro's camera: each move reads as one. */
var PAN_MS = 600;
/** The heights the glyphs hung on CLOSE and NEXT are drawn for. */
var CLOSE_HEIGHT = 30;
var SideStoryReaderScene = class extends __webpack_exports__default.Scene {
	#render = new SceneRender(() => this.#alive);
	#story = null;
	#steps = [];
	#current = 0;
	#panFrom = null;
	#panProgress = 1;
	#panTween = null;
	#route = null;
	#glyphs;
	#page = null;
	#unbind = null;
	/** The comic picture's Phaser objects, drawn again on their own while the camera pans. */
	#pictureObjects = [];
	#tapZone = null;
	#readingRect = {
		x: 0,
		y: 0,
		width: 0,
		height: 0
	};
	#view = null;
	#drawn = 0;
	#leaving = false;
	/** Between `create` and shutdown (not `sys.isActive()`, which is still false while `create` itself draws). */
	#alive = false;
	constructor() {
		super(SCENES.sideStoryReader);
	}
	init(data) {
		this.#story = sideStoryFor(data.storyId);
		const pages = this.#story?.pages ?? [];
		this.#steps = resolveComicBeats(pages, pages.flatMap((page) => page.beats.map((_, beatIndex) => ({
			page: page.file,
			beatIndex
		}))));
		this.#current = 0;
		this.#panFrom = null;
		this.#panProgress = 1;
		this.#panTween = null;
		this.#route = null;
		this.#page = null;
		this.#tapZone = null;
		this.#pictureObjects = [];
		this.#leaving = false;
	}
	create() {
		this.#render.reopen();
		this.#route = null;
		this.#alive = true;
		if (!this.#story || this.#steps.length === 0) {
			this.#leave();
			return;
		}
		this.cameras.main.setBackgroundColor(cssOf(surface.ink.hex));
		this.scale.on("resize", this.#compose, this);
		const offLanguage = onLanguageChange(() => this.#compose());
		this.#glyphs = new ControlGlyphs(this, () => this.#compose());
		const onArrow = (event) => {
			if (event.key === "ArrowRight") {
				event.preventDefault();
				this.#advance();
			} else if (event.key === "ArrowLeft") {
				event.preventDefault();
				this.#back();
			}
		};
		this.input.keyboard?.on("keydown", onArrow);
		bindExtraInput(this, { intents: {
			right: () => {
				this.#advance();
			},
			left: () => {
				this.#back();
			}
		} });
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#render.close();
			this.#alive = false;
			this.scale.off("resize", this.#compose, this);
			offLanguage();
			this.input.keyboard?.off("keydown", onArrow);
			this.#panTween?.stop();
			this.#unbind?.();
			this.#unbind = null;
			this.#glyphs.dispose();
			this.#page = null;
			this.#tapZone = null;
		});
		this.#mount();
		this.#route = new FocusRoute(this, {
			ring: domFocusRing,
			onCancel: () => this.#leave(),
			onPause: () => this.#leave(),
			onView: () => this.#leave(),
			primary: () => "next"
		});
		this.#compose();
		fadeScreenIn(this);
	}
	#mount() {
		const { width, height } = this.scale.gameSize;
		const mounted = mountElement(this, "mc-side-story-page", {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#page = mounted;
		mounted.element.addEventListener("mc-side-story", (event) => this.#heard(event.detail));
		this.#unbind = bindStopFocus(mounted.element, (key) => this.#route?.focusKey(key));
		mounted.region.setHoles(() => [this.#readingRect]);
	}
	#heard(detail) {
		if (this.#leaving) return;
		if (detail.type === "close") this.#leave();
		else if (detail.type === "next") this.#advance();
		else this.#back();
	}
	#leave() {
		if (this.#leaving) return;
		this.#leaving = true;
		this.scale.off("resize", this.#compose, this);
		goToScreen(this, SCENES.extras, { tab: "side" });
	}
	#advance() {
		if (this.#leaving) return;
		if (this.#current >= this.#steps.length - 1) {
			this.#leave();
			return;
		}
		this.#step(nextComicBeat(this.#current, this.#steps.length));
	}
	#back() {
		if (this.#current === 0) return;
		this.#step(prevComicBeat(this.#current));
	}
	/** Moves to beat `next`: a pan within a page, a cut when the page turns (a panel of one page means nothing on another). */
	#step(next) {
		const from = this.#steps[this.#current];
		this.#current = next;
		this.#panTween?.stop();
		this.#panTween = null;
		if (appSession().settings.reducedMotion || from.page.file !== this.#steps[next].page.file) {
			this.#panFrom = null;
			this.#panProgress = 1;
			this.#compose();
			return;
		}
		this.#panFrom = from.beat.panel;
		this.#panProgress = 0;
		const state = { t: 0 };
		this.#panTween = this.tweens.add({
			targets: state,
			t: 1,
			duration: PAN_MS,
			ease: "Sine.easeInOut",
			onUpdate: () => {
				this.#panProgress = state.t;
				this.#drawPicture();
			},
			onComplete: () => {
				this.#panFrom = null;
				this.#panTween = null;
				this.#drawPicture();
			}
		});
		this.#compose();
	}
	/** The comic picture in the reading area (Phaser, shown through the page's hole), over the ink ground. */
	#drawPicture() {
		const story = this.#story;
		const view = this.#view;
		if (!story || !view || !this.#alive || this.#readingRect.width === 0) return;
		for (const object of this.#pictureObjects) object.destroy();
		const before = new Set(this.children.list);
		const tween = this.#panFrom !== null && this.#panProgress < 1 ? {
			fromPanel: this.#panFrom,
			progress: this.#panProgress
		} : void 0;
		drawComicReaderPicture(this, this.#readingRect, sideStoryPageArt(SIDE_STORY_ART, story.id, view.step.page.file), view.step, () => this.#drawPicture(), tween);
		this.#pictureObjects = this.children.list.filter((object) => !before.has(object) && object !== this.#tapZone);
	}
	/** Sets the page from the beat, then, once it has rendered, places the picture and hands the route its stops. */
	#compose() {
		const mounted = this.#page;
		const story = this.#story;
		if (!this.#alive || this.#leaving || !mounted || !story) return;
		const { width, height, phone } = campaignFrame(this);
		const view = comicReaderViewOf(this.#steps, this.#current, []);
		this.#view = view;
		window.__mcSideStoryDebug = {
			beat: () => this.#current,
			beats: () => this.#steps.length,
			page: () => view.step.page.file
		};
		const { page, panel } = view.step;
		const wholePage = panel.x === 0 && panel.y === 0 && panel.w === page.width && panel.h === page.height;
		const label = /PAGE (\d+) · PANEL (\d+)/.exec(view.step.pageLabel);
		const where = label ? t(wholePage ? "sideStory.fullPage" : "sideStory.panel", {
			page: label[1],
			panel: label[2]
		}) : view.step.pageLabel;
		this.#glyphs.reset();
		const closeGlyph = hintGlyphOf(this.#glyphs.glyph("close", ["pause"], "ink", CLOSE_HEIGHT));
		const nextGlyph = hintGlyphOf(this.#glyphs.glyph("next", ["activate"], "ink", phone ? 52 : 62));
		this.#glyphs.settled();
		mounted.region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		mounted.element.model = {
			compact: phone,
			header: {
				label: t("sideStory.label"),
				title: story.title.toUpperCase(),
				credit: story.credit,
				closeLabel: t("sideStory.close"),
				closeGlyph
			},
			where,
			actions: {
				hasBack: !view.isFirst,
				backLabel: t("sideStory.back"),
				nextLabel: view.isLast ? t("sideStory.done") : t("sideStory.next"),
				nextGlyph
			}
		};
		const draw = ++this.#drawn;
		this.#render.render(mounted.element, () => draw === this.#drawn && this.#wire(mounted));
	}
	#wire({ element, region }) {
		if (!this.#alive || this.#leaving) return;
		const reading = element.readingArea;
		if (reading) {
			this.#readingRect = region.rectOf(reading);
			this.#placeTapZone();
		}
		this.#drawPicture();
		const stops = focusStopsOf(element, (target) => region.rectOf(target));
		this.#route?.set(this.#view?.isFirst ? ["next", "close"] : [
			"back",
			"next",
			"close"
		], stops);
	}
	/** A tap on the picture advances too (the page leaves a hole there, so the press reaches this zone). */
	#placeTapZone() {
		const { x, y, width, height } = this.#readingRect;
		if (!this.#tapZone) {
			this.#tapZone = this.add.zone(x, y, width, height).setOrigin(0, 0).setInteractive();
			onTap(this.#tapZone, () => this.#advance(), "side-story:picture");
			return;
		}
		this.#tapZone.setPosition(x, y).setSize(width, height);
	}
};
export { SideStoryReaderScene };
