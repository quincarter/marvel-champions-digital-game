import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { G as i$1, J as b, K as A, V as ThemeStyles, X as i, a as focusStopsOf, f as mountElement, r as bindStopFocus, t as domFocusRing } from "./dom-ring-DIjOu6gq.js";
import { t as FeatureElement } from "./feature-element-Cv7aVlLH.js";
import { i as oneOfAt, n as defineFeature } from "./feature-relay-DTyu1jQK.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { t as addPressShield } from "./press-shield-mFTWGQ8Y.js";
import { t as OverlayMotion } from "./transitions-BhnwY3dE.js";
import { C as unlockHint, _ as EXTRAS_ENTRIES, c as extras, r as applyEarnedItems } from "./progression-CQTdvYyC.js";
import { c as withPromoToggled } from "./earned-items-BY3HUmF8.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { i as onLanguageChange } from "./language-change-FOdj55m0.js";
import { n as PROMO_CHANGED } from "./extras-C3zrbvtU.js";
import { t as bindExtraInput } from "./extra-input-DVu6WJ6l.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/components/viewer/shared/viewer-events.types.ts
/**
* What the Extras viewer elements say to the scene: one `mc-viewer` event, bubbling and composed, whose `detail` is one of
* these (one name, in `GUARDED_EVENTS`, so the panel region holds it back while its scene is not taking input).
*/
var VIEWER_EVENT = "mc-viewer";
var viewerEvent = (detail) => new CustomEvent(VIEWER_EVENT, {
	detail,
	bubbles: true,
	composed: true
});
// src/components/viewer/shared/viewer-events.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against ViewerEventDetail). */
var VIEWER_FEATURE = defineFeature(VIEWER_EVENT, {
	close: {},
	step: { direction: oneOfAt()([1, -1]) },
	promo: {}
});
// src/components/viewer/shared/ViewerElement.ts
/** The base of the Extras viewer elements: one typed way to speak to the scene (`mc-viewer`). */
var ViewerElement = class extends FeatureElement {
	feature = VIEWER_FEATURE;
};
// src/components/viewer/mc-viewer-slide/mc-viewer-slide.styles.ts
var McViewerSlideStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    color: var(--mc-text-paper);
  }
  .frame {
    position: relative;
    flex: 1 1 0;
    min-height: 40px;
  }
  mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .none {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 12px;
    text-align: center;
    font-size: 13px;
    opacity: 0.6;
  }
  .arrow {
    position: absolute;
    top: 50%;
    width: 44px;
    height: 44px;
    margin-top: -22px;
    --mc-button-size: 18px;
  }
  .prev {
    left: 0;
  }
  .next {
    right: 0;
  }
  .caption {
    flex: none;
    height: 28px;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
`;
// src/components/viewer/mc-viewer-slide/McViewerSlide.ts
/**
* # Viewer slide
* The picture shown whole (fitted, never cropped) on the ink ground, with the arrows to the file's other pictures at its
* left and right edges and the caption ("Cover - 2 / 5") under it. With no picture it says so in a word. The arrows are
* the focus stops `prev` and `next`.
*
* @element mc-viewer-slide
* @fires mc-viewer - `{ type: "step", direction }`.
*/
var McViewerSlide = class extends ViewerElement {
	static styles = [ThemeStyles, McViewerSlideStyles];
	static properties = {
		picture: { attribute: false },
		caption: { type: String },
		empty: { type: String },
		arrows: { type: Boolean }
	};
	constructor() {
		super();
		this.picture = null;
		this.caption = "";
		this.empty = "";
		this.arrows = false;
	}
	#arrow(direction) {
		return b`<mc-button
      class=${direction < 0 ? "arrow prev" : "arrow next"}
      kind="onInk"
      data-stop=${direction < 0 ? "prev" : "next"}
      .label=${direction < 0 ? "◂" : "▸"}
      @mc-press=${() => this.emit({
			type: "step",
			direction
		})}
    ></mc-button>`;
	}
	render() {
		return b`<div class="frame">
        ${this.picture ? b`<mc-picture-tile .picture=${this.picture} .frame=${0} ground="ink"></mc-picture-tile>` : b`<span class="none">${this.empty}</span>`}
        ${this.arrows ? b`${this.#arrow(-1)}${this.#arrow(1)}` : A}
      </div>
      <div class="caption">${this.caption}</div>`;
	}
};
// src/components/viewer/mc-viewer-slide/mc-viewer-slide.ts
if (!customElements.get("mc-viewer-slide")) customElements.define("mc-viewer-slide", McViewerSlide);
// src/components/viewer/mc-viewer-text/mc-viewer-text.styles.ts
var McViewerTextStyles = i`
  :host {
    display: block;
    min-width: 0;
    min-height: 0;
    color: var(--mc-text-paper);
  }
  .scroller {
    height: 100%;
    padding-right: 6px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  p {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .subtitle {
    font-weight: 800;
    font-size: var(--mc-small-9, 9px);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.6;
  }
  .line {
    font-size: 12px;
    line-height: 1.4;
    opacity: 0.95;
  }
  :host([wide]) .line {
    font-size: 14px;
  }
  .quote {
    font-style: italic;
    opacity: 0.75;
  }
  .promo {
    flex: none;
    width: min(100%, 260px);
    height: 44px;
    --mc-button-size: 13px;
  }
  .alert {
    font-size: 12px;
    line-height: 1.4;
    color: var(--mc-text-red);
  }
`;
// src/components/viewer/mc-viewer-text/McViewerText.ts
/**
* # Viewer text
* The file's words beside the picture (below it on a narrow screen): the subtitle, the lines (a quote in italics), a promo
* card's use-this-art control (the focus stop `promo`) with what to do when promo art is off, and the note about what is
* still to earn. It scrolls on its own when the words are long.
*
* @element mc-viewer-text
* @fires mc-viewer - `{ type: "promo" }`.
*/
var McViewerText = class extends ViewerElement {
	static styles = [ThemeStyles, McViewerTextStyles];
	static properties = {
		subtitle: { type: String },
		lines: { attribute: false },
		promo: { attribute: false },
		note: { type: String },
		wide: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.subtitle = "";
		this.lines = [];
		this.promo = null;
		this.note = "";
		this.wide = false;
	}
	render() {
		return b`<div class="scroller">
      ${this.subtitle ? b`<p class="subtitle">${this.subtitle}</p>` : A}
      ${this.lines.map((line) => b`<p class=${line.quote ? "line quote" : "line"}>${line.text}</p>`)}
      ${this.promo ? b`<mc-button
                class="promo"
                kind="onInk"
                plain
                data-stop="promo"
                .label=${this.promo.label}
                @mc-press=${() => this.emit({ type: "promo" })}
              ></mc-button>
              ${this.promo.off ? b`<p class="alert">${this.promo.off}</p>` : A}` : A}
      ${this.note ? b`<p class="alert">${this.note}</p>` : A}
    </div>`;
	}
};
// src/components/viewer/mc-viewer-text/mc-viewer-text.ts
if (!customElements.get("mc-viewer-text")) customElements.define("mc-viewer-text", McViewerText);
// src/views/extras-viewer/mc-extras-viewer-page/mc-extras-viewer-page.styles.ts
/** The page: an ink sheet, the header over a body whose picture and words sit side by side (wide) or stacked. */
var McExtrasViewerPageStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    --pad: 24px;
  }
  :host([compact]) {
    --pad: 12px;
  }
  .bar {
    flex: none;
    border-bottom: 2px solid var(--mc-fill-red);
    --mc-top-bar-title-size: 32px;
  }
  :host([compact]) .bar {
    --mc-top-bar-title-size: 24px;
  }
  .close {
    width: 40px;
    height: 40px;
    --mc-button-size: 16px;
  }
  .body {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: var(--pad);
    padding: var(--pad);
  }
  mc-viewer-slide {
    flex: 1 1 0;
  }
  mc-viewer-text {
    flex: none;
    height: min(34%, 200px);
  }
  :host([wide]) .body {
    flex-direction: row;
  }
  :host([wide]) mc-viewer-text {
    width: min(360px, 34%);
    height: auto;
  }
`;
// src/views/extras-viewer/mc-extras-viewer-page/mc-extras-viewer-page.ts
/**
* # Extras viewer (page)
* One hero's or villain's file, or one piece of artwork, as one element that only composes: the header, the picture
* (`mc-viewer-slide`) and the file's words (`mc-viewer-text`), beside each other on a wide screen and stacked on a narrow
* one. The scene mounts it over its own scrim, sets `model` and listens for `mc-viewer`.
*
* @element mc-extras-viewer-page
* @prop model - `ViewerPageModel`.
* @fires mc-viewer - `ViewerEventDetail`, from any section.
*/
var McExtrasViewerPage = class extends i$1 {
	static styles = [ThemeStyles, McExtrasViewerPageStyles];
	static properties = {
		model: { attribute: false },
		wide: {
			type: Boolean,
			reflect: true
		},
		compact: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.wide = false;
		this.compact = false;
	}
	willUpdate() {
		this.wide = this.model?.wide ?? false;
		this.compact = this.model?.compact ?? false;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-top-bar class="bar" ?compact=${m.compact} .heading=${m.header.title}>
        <mc-button
          slot="end"
          class="close"
          kind="onInk"
          data-stop="close"
          .label=${"✕"}
          aria-label=${m.header.closeLabel}
          @mc-press=${(event) => {
			event.stopPropagation();
			this.dispatchEvent(viewerEvent({ type: "close" }));
		}}
        ></mc-button>
      </mc-top-bar>
      <div class="body">
        <mc-viewer-slide
          .picture=${m.slide.picture}
          .caption=${m.slide.caption}
          .arrows=${m.slide.arrows}
          .empty=${m.slide.empty}
        ></mc-viewer-slide>
        ${m.text ? b`<mc-viewer-text
                ?wide=${m.wide}
                .subtitle=${m.text.subtitle}
                .lines=${m.text.lines}
                .promo=${m.text.promo}
                .note=${m.text.note}
              ></mc-viewer-text>` : A}
      </div>`;
	}
};
if (!customElements.get("mc-extras-viewer-page")) customElements.define("mc-extras-viewer-page", McExtrasViewerPage);
// src/scenes/extras-viewer.ts
/**
* The Extras viewer: one hero's or villain's file, or one piece of artwork, over the Extras screen. The picture is shown
* whole (fitted, never cropped), with arrows between a file's pictures, and the file's lines beside it (below it on a
* narrow screen): both faces' names, traits and flavor for a hero, a villain's traits and scenario.
*
* Only the slides the player has opened are shown; the rest are counted, with what opens them ("1 more scene: Beat
* Rhino"), so a villain's file says there is more to earn. The close button or Escape closes it; the left and right arrow
* keys step through pictures.
*
* A promo card's file has one more control: use this art in place of the normal card, or stop using it. The choice is
* saved in `Settings.promoArt`.
*
* **The viewer is one page element**, `mc-extras-viewer-page` (`views/extras-viewer/`): the header, the picture and the
* words, composed from `components/viewer/`. This scene keeps the press shield, the scrim, the entrance and exit motion
* (the page rises and fades with it, `DomRegion.follow`), the focus route and the arrow keys; it builds the page's model from
* the entry and handles its `mc-viewer` events.
*/
/** Below this width the words go under the picture instead of beside it. */
var SIDE_BY_SIDE_MIN = 820;
var PHONE_WIDTH = 600;
var ExtrasViewerScene = class extends __webpack_exports__default.Scene {
	#render = new SceneRender(() => this.#alive);
	#entry = null;
	#slide = 0;
	#route = null;
	#motion = new OverlayMotion();
	/** Between `create` and shutdown. Not `sys.isActive()`, which is still false while `create` itself draws. */
	#alive = false;
	#page = null;
	#unbind = null;
	#drawn = 0;
	constructor() {
		super(SCENES.extrasViewer);
	}
	create(data) {
		this.#render.reopen();
		this.#entry = Object.values(EXTRAS_ENTRIES).flat().find((entry) => entry.id === data.entryId) ?? null;
		this.#slide = 0;
		this.#alive = true;
		this.#page = null;
		this.#motion = new OverlayMotion();
		const onResize = () => {
			this.#frame();
			this.#compose();
		};
		this.scale.on("resize", onResize, this);
		const offLanguage = onLanguageChange(() => this.#compose());
		this.#route = new FocusRoute(this, {
			ring: domFocusRing,
			onCancel: () => this.#close(),
			onTab: (direction) => this.#step(direction)
		});
		const onArrow = (event) => {
			if (event.key === "ArrowRight") this.#step(1);
			else if (event.key === "ArrowLeft") this.#step(-1);
		};
		this.input.keyboard?.on("keydown", onArrow);
		bindExtraInput(this, { intents: {
			right: () => {
				this.#step(1);
			},
			left: () => {
				this.#step(-1);
			}
		} });
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#render.close();
			this.#alive = false;
			this.scale.off("resize", onResize, this);
			offLanguage();
			this.input.keyboard?.off("keydown", onArrow);
			this.#unbind?.();
			this.#unbind = null;
			this.#page = null;
		});
		if (!this.#entry) {
			this.#close();
			return;
		}
		const { width, height } = this.scale.gameSize;
		const mounted = mountElement(this, "mc-extras-viewer-page", {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#page = mounted;
		mounted.element.addEventListener("mc-viewer", (event) => this.#heard(event.detail));
		this.#unbind = bindStopFocus(mounted.element, (key) => this.#route?.focusKey(key));
		this.#frame();
		this.#compose();
	}
	#heard(detail) {
		if (this.#motion.leaving) return;
		if (detail.type === "close") this.#close();
		else if (detail.type === "step") this.#step(detail.direction);
		else this.#togglePromo();
	}
	#close() {
		this.#motion.exit(this, () => this.scene.stop());
	}
	#step(direction) {
		const count = this.#slides().length;
		if (count <= 1 || this.#motion.leaving) return;
		this.#slide = (this.#slide + direction + count) % count;
		this.#compose();
	}
	#slides() {
		return this.#entry ? extras().openSlides(this.#entry.content) : [];
	}
	#togglePromo() {
		const content = this.#entry?.content;
		const setId = content?.kind === "gallery" ? content.promoSetId : void 0;
		if (!setId) return;
		const { promoArt } = appSession().settings;
		appSession().settings = {
			...appSession().settings,
			promoArt: withPromoToggled(promoArt, setId)
		};
		applyEarnedItems();
		this.scene.get(SCENES.extras).events.emit(PROMO_CHANGED);
		this.#compose();
	}
	/** The scrim, the press shield and the anchor the page rises with: drawn on open and again on a resize. */
	#frame() {
		if (this.#motion.leaving || !this.#alive) return;
		for (const child of [...this.children.list]) child.destroy();
		const { width, height } = this.scale.gameSize;
		addPressShield(this, {
			x: 0,
			y: 0,
			width,
			height
		});
		const scrim = this.add.graphics();
		scrim.fillStyle(surface.void.hex, .92).fillRect(0, 0, width, height);
		const panelsFrom = this.children.list.length;
		const anchor = this.add.graphics();
		this.#page?.region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		this.#motion.enter(this, {
			scrim: [scrim],
			panels: this.children.list.slice(panelsFrom)
		});
		this.#page?.region.follow(anchor);
	}
	/** "1 more picture to earn: Beat Rhino", or "" when the whole file is open. */
	#lockedNote(entry) {
		if (entry.content.kind !== "gallery") return "";
		const locked = entry.content.slides.filter((slide) => !extras().isOpen(slide.unlock));
		if (locked.length === 0) return "";
		const hints = [...new Set(locked.map((slide) => unlockHint(slide.unlock)))].join(" · ");
		return t(locked.length === 1 ? "extras.viewer.moreOne" : "extras.viewer.moreMany", {
			count: locked.length,
			hints
		});
	}
	#modelOf(entry) {
		const { width } = this.scale.gameSize;
		const content = entry.content;
		const lines = content.kind === "gallery" ? content.lines : [];
		const note = this.#lockedNote(entry);
		const promoSetId = content.kind === "gallery" ? content.promoSetId : void 0;
		const hasText = lines.length > 0 || note !== "";
		const slides = this.#slides();
		this.#slide = Math.min(this.#slide, Math.max(0, slides.length - 1));
		const slide = slides[this.#slide];
		const { promoArt, promoArtOn } = appSession().settings;
		return {
			compact: width < PHONE_WIDTH,
			wide: width >= SIDE_BY_SIDE_MIN && hasText,
			header: {
				title: entry.title.toUpperCase(),
				closeLabel: t("common.close")
			},
			slide: {
				picture: slide ? { src: slide.picture.url } : null,
				caption: slide ? slides.length > 1 ? `${slide.caption} · ${this.#slide + 1} / ${slides.length}` : slide.caption : "",
				arrows: slides.length > 1,
				empty: t("extras.viewer.noArt")
			},
			text: hasText ? {
				subtitle: entry.subtitle,
				lines: lines.map((text) => ({
					text,
					quote: text.startsWith("\"") || text.startsWith("“")
				})),
				promo: promoSetId ? {
					label: promoArt.includes(promoSetId) ? t("extras.viewer.promoStop") : t("extras.viewer.promoUse"),
					off: promoArtOn ? null : t("extras.viewer.promoOff")
				} : null,
				note
			} : null
		};
	}
	/** Sets the page from the entry and the slide, then, once it has rendered, hands the route its stops. */
	#compose() {
		const mounted = this.#page;
		const entry = this.#entry;
		if (this.#motion.leaving || !this.#alive || !mounted || !entry) return;
		mounted.element.model = this.#modelOf(entry);
		const draw = ++this.#drawn;
		this.#render.render(mounted.element, () => draw === this.#drawn && this.#alive && this.#wire(mounted, entry));
	}
	#wire({ element, region }, entry) {
		const stops = focusStopsOf(element, (target) => region.rectOf(target));
		const promo = entry.content.kind === "gallery" && entry.content.promoSetId !== void 0;
		this.#route?.set([
			...this.#slides().length > 1 ? ["prev", "next"] : [],
			...promo ? ["promo"] : [],
			"close"
		].filter((key) => stops.has(key)), stops);
	}
};
export { ExtrasViewerScene };
