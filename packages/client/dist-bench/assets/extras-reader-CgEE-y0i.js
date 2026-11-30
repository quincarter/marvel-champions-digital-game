import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i, a as focusStopsOf, f as mountElement, r as bindStopFocus, t as domFocusRing } from "./dom-ring-DIjOu6gq.js";
import { t as FeatureElement } from "./feature-element-Cv7aVlLH.js";
import { n as defineFeature } from "./feature-relay-DTyu1jQK.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { a as campaignFrame } from "./campaign-chrome-CWcGWpa0.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { a as searchBook, i as loadBook, n as REPO_FILE_URL, r as bookById } from "./books-B4olIkoi.js";
import { i as openExternal } from "./platform-gHsC5gzk.js";
import { t as inputDevice } from "./input-device-Dd1CTaHi.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { t as hintGlyphOf } from "./hint-glyph-H7a-DDLG.js";
import { i as onLanguageChange } from "./language-change-FOdj55m0.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as bindTextFieldEscape } from "./text-field-escape-DFcB3uix.js";
import { c as campaignRulebookPageFor, i as CAMPAIGN_ART } from "./hero-art-B0d4E6cL.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
// src/components/reader/shared/reader-events.types.ts
/**
* What the Extras reader elements say to the scene: one `mc-reader` event, bubbling and composed, whose `detail` is one of
* these. One name for all of them so the panel region can hold them back while its scene is not taking input
* (`GUARDED_EVENTS`).
*/
var READER_EVENT = "mc-reader";
/** The event for `detail`, ready to dispatch. */
var readerEvent = (detail) => new CustomEvent(READER_EVENT, {
	detail,
	bubbles: true,
	composed: true
});
// src/components/reader/shared/reader-events.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against ReaderEventDetail). */
var READER_FEATURE = defineFeature(READER_EVENT, {
	back: {},
	toc: { index: ["number"] },
	contents: {},
	prev: {},
	next: {},
	pdf: { index: ["number"] },
	search: { value: ["string"] },
	"search-focus": { focused: ["boolean"] }
});
// src/components/reader/shared/ReaderElement.ts
/** The base of the Extras reader elements: one typed way to speak to the scene (`mc-reader`). */
var ReaderElement = class extends FeatureElement {
	feature = READER_FEATURE;
};
// src/components/reader/mc-reader-pdfs/mc-reader-pdfs.styles.ts
var McReaderPdfsStyles = i`
  :host {
    display: flex;
    gap: 8px;
    min-width: 0;
  }
  mc-button {
    flex: 1 1 0;
    min-width: 0;
    max-width: 220px;
    height: 36px;
    --mc-button-size: 12px;
  }
`;
// src/components/reader/mc-reader-pdfs/McReaderPdfs.ts
/**
* # Reader PDFs
* One button per PDF of the book, side by side: each opens the repo's copy of the original. A focus stop per button,
* `pdf:<index>`.
*
* @element mc-reader-pdfs
* @fires mc-reader - `{ type: "pdf", index }`.
*/
var McReaderPdfs = class extends ReaderElement {
	static styles = [ThemeStyles, McReaderPdfsStyles];
	static properties = { labels: { attribute: false } };
	constructor() {
		super();
		this.labels = [];
	}
	render() {
		return b`${c(this.labels, (label) => label, (label, index) => b`<mc-button
          kind="secondary"
          data-stop=${`pdf:${index}`}
          .label=${`${label} ↗`}
          @mc-press=${() => this.emit({
			type: "pdf",
			index
		})}
        ></mc-button>`)}`;
	}
};
// src/components/reader/mc-reader-pdfs/mc-reader-pdfs.ts
if (!customElements.get("mc-reader-pdfs")) customElements.define("mc-reader-pdfs", McReaderPdfs);
// src/components/reader/mc-reader-contents/mc-reader-contents.styles.ts
var McReaderContentsStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  mc-search-hits {
    flex: 1 1 0;
    min-height: 0;
  }
`;
// src/components/reader/mc-reader-contents/McReaderContents.ts
/**
* # Reader contents
* The book's table of contents with its search: the field, a phone's PDF buttons under it, and the rows the search
* left (every section while the field is empty). Matching is the scene's (`searchBook`: accent-free, forgiving of a
* typo in a title); this says what was typed and which row was pressed.
*
* @element mc-reader-contents
* @fires mc-reader - `search`, `search-focus` and `toc`.
*/
var McReaderContents = class extends ReaderElement {
	static styles = [ThemeStyles, McReaderContentsStyles];
	static properties = {
		query: { type: String },
		padKeyboard: {
			type: Boolean,
			attribute: "pad-keyboard"
		},
		hits: { attribute: false },
		current: { type: String },
		pdfs: { attribute: false }
	};
	constructor() {
		super();
		this.query = "";
		this.padKeyboard = false;
		this.hits = [];
		this.current = "";
		this.pdfs = [];
	}
	/** The search field, for its caret (the scene's Escape and pad rules). */
	get searchField() {
		return this.renderRoot.querySelector("mc-search-hits")?.field ?? null;
	}
	/** The list's scroller. */
	get scroller() {
		return this.renderRoot.querySelector("mc-search-hits")?.toc?.scroller ?? null;
	}
	render() {
		return b`<mc-search-hits
      .query=${this.query}
      .placeholder=${t("reader.search")}
      .focusPlaceholder=${this.padKeyboard ? t("reader.steamKeyboard") : ""}
      .clearLabel=${t("reader.clear")}
      .rows=${this.hits}
      .selected=${this.current}
      .empty=${t("reader.noMatch")}
      @mc-search=${(event) => {
			event.stopPropagation();
			this.emit({
				type: "search",
				value: event.detail.value
			});
		}}
      @mc-search-focus=${(event) => {
			event.stopPropagation();
			this.emit({
				type: "search-focus",
				focused: event.detail.focused
			});
		}}
      @mc-activate=${(event) => {
			event.stopPropagation();
			const index = Number(event.detail.key.slice(4));
			if (Number.isInteger(index)) this.emit({
				type: "toc",
				index
			});
		}}
    >
      ${this.pdfs.length > 0 ? b`<mc-reader-pdfs slot="after" .labels=${this.pdfs}></mc-reader-pdfs>` : A}
    </mc-search-hits>`;
	}
};
// src/components/reader/mc-reader-contents/mc-reader-contents.ts
if (!customElements.get("mc-reader-contents")) customElements.define("mc-reader-contents", McReaderContents);
// src/components/reader/mc-reader-text/mc-reader-text.styles.ts
var McReaderTextStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .tools {
    flex: none;
    display: flex;
    justify-content: flex-end;
    padding: 10px 28px 8px;
  }
  :host(:not([wide])) .tools {
    justify-content: flex-start;
    padding: 8px 16px;
  }
  .contents {
    width: 150px;
    height: 36px;
    --mc-button-size: 12px;
  }
  mc-reader-pdfs {
    width: min(100%, 440px);
  }
  mc-article {
    flex: 1 1 0;
    min-height: 0;
  }
`;
// src/components/reader/mc-reader-text/McReaderText.ts
/**
* # Reader text
* The open section: a row of tools over a natively scrolling article. A wide screen puts the PDF buttons at the right of
* the row; a phone puts a CONTENTS button there instead, to go back to the list.
*
* @element mc-reader-text
* @fires mc-reader - `contents` (and `pdf` from the buttons in the tools row).
*/
var McReaderText = class extends ReaderElement {
	static styles = [ThemeStyles, McReaderTextStyles];
	static properties = {
		wide: {
			type: Boolean,
			reflect: true
		},
		article: { attribute: false },
		pictureMax: {
			type: Number,
			attribute: "picture-max"
		},
		pdfs: { attribute: false }
	};
	constructor() {
		super();
		this.wide = false;
		this.article = null;
		this.pictureMax = 480;
		this.pdfs = [];
	}
	/** The article's scrolling element: the stick and paging move it, and a new section starts from its top. */
	get scroller() {
		return this.renderRoot.querySelector("mc-article")?.scroller ?? null;
	}
	#tools() {
		if (!this.wide) return b`<div class="tools">
        <mc-button
          class="contents"
          kind="secondary"
          data-stop="contents"
          .label=${t("reader.contents")}
          @mc-press=${() => this.emit({ type: "contents" })}
        ></mc-button>
      </div>`;
		return this.pdfs.length > 0 ? b`<div class="tools"><mc-reader-pdfs .labels=${this.pdfs}></mc-reader-pdfs></div>` : A;
	}
	render() {
		return b`${this.#tools()}<mc-article
        .model=${this.article}
        .pictureMax=${this.pictureMax}
        .pad=${this.wide ? 28 : 16}
      ></mc-article>`;
	}
};
// src/components/reader/mc-reader-text/mc-reader-text.ts
if (!customElements.get("mc-reader-text")) customElements.define("mc-reader-text", McReaderText);
// src/components/reader/mc-reader-nav/mc-reader-nav.styles.ts
var McReaderNavStyles = i`
  :host {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    flex: none;
    height: 56px;
    padding: 8px 28px;
    background: var(--mc-fill-ink);
  }
  :host(:not([wide])) {
    padding: 8px 16px;
  }
  mc-button {
    width: min(180px, calc(50% - 6px));
    height: 100%;
    --mc-button-size: 12px;
  }
`;
// src/components/reader/mc-reader-nav/McReaderNav.ts
/**
* # Reader nav
* The ink foot of the text: PREV and NEXT through the whole book, whatever the search shows. Each is a focus stop
* (`prev`, `next`); at an end the button is dimmed and does nothing.
*
* @element mc-reader-nav
* @fires mc-reader - `prev` and `next`.
*/
var McReaderNav = class extends ReaderElement {
	static styles = [ThemeStyles, McReaderNavStyles];
	static properties = {
		wide: {
			type: Boolean,
			reflect: true
		},
		atStart: {
			type: Boolean,
			attribute: "at-start"
		},
		atEnd: {
			type: Boolean,
			attribute: "at-end"
		}
	};
	constructor() {
		super();
		this.wide = false;
		this.atStart = false;
		this.atEnd = false;
	}
	render() {
		return b`<mc-button
        kind="onInk"
        data-stop="prev"
        .label=${t("reader.prev")}
        ?disabled=${this.atStart}
        @mc-press=${() => this.emit({ type: "prev" })}
      ></mc-button>
      <mc-button
        kind="onInk"
        data-stop="next"
        .label=${t("reader.next")}
        ?disabled=${this.atEnd}
        @mc-press=${() => this.emit({ type: "next" })}
      ></mc-button>`;
	}
};
// src/components/reader/mc-reader-nav/mc-reader-nav.ts
if (!customElements.get("mc-reader-nav")) customElements.define("mc-reader-nav", McReaderNav);
// src/views/reader/mc-reader-page/mc-reader-page.styles.ts
/** The page: the shared reader frame over the whole screen. */
var McReaderPageStyles = i`
  :host {
    display: block;
    width: 100%;
    height: 100%;
    --reader-side: 300px;
  }
  mc-empty-state {
    padding: 24px 16px;
  }
`;
// src/views/reader/mc-reader-page/mc-reader-page.ts
/**
* # Reader (page)
* The whole Extras reader as one element that only composes: the ink bar, then the shared `mc-reader` frame holding the
* contents (`mc-reader-contents`) beside the open section (`mc-reader-text`) with its PREV / NEXT foot (`mc-reader-nav`).
* A phone shows one pane at a time. The scene mounts it in a `DomRegion`, sets `model` and listens for `mc-reader`.
*
* @element mc-reader-page
* @prop model - `ReaderPageModel`.
* @fires mc-reader - `ReaderEventDetail`, from any section.
*/
var McReaderPage = class extends i$1 {
	static styles = [ThemeStyles, McReaderPageStyles];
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
	willUpdate() {
		this.phone = this.model?.phone ?? false;
	}
	get #contents() {
		return this.renderRoot.querySelector("mc-reader-contents");
	}
	get #text() {
		return this.renderRoot.querySelector("mc-reader-text");
	}
	/** The contents search field, for its caret (the scene's Escape and pad rules). */
	get searchField() {
		return this.#contents?.searchField ?? null;
	}
	/** The open section's scrolling element: the stick and paging move it, and a new section starts from its top. */
	get textScroller() {
		return this.#text?.scroller ?? null;
	}
	/** The contents list's scrolling element. */
	get contentsScroller() {
		return this.#contents?.scroller ?? null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const ready = m.status === "ready";
		const showToc = ready && (m.wide || m.pane === "toc");
		const showText = ready && (m.wide || m.pane === "text");
		return b`<mc-reader ?wide=${m.wide} pane=${showToc ? "side" : "main"} ?no-side=${!ready}>
      <mc-top-bar
        slot="bar"
        .heading=${m.bar.title}
        .right=${m.bar.right}
        .backLabel=${m.bar.backLabel}
        .backGlyph=${m.bar.backGlyph}
        ?compact=${m.phone}
        @mc-press=${(event) => {
			event.stopPropagation();
			this.dispatchEvent(readerEvent({ type: "back" }));
		}}
      ></mc-top-bar>
      ${ready ? A : b`<mc-empty-state slot="main" message=${m.message} size="15"></mc-empty-state>`}
      ${showToc ? b`<mc-reader-contents
              slot="side"
              .query=${m.contents.query}
              .padKeyboard=${m.contents.padKeyboard}
              .hits=${m.contents.hits}
              .current=${m.contents.current}
              .pdfs=${m.contents.pdfs}
            ></mc-reader-contents>` : A}
      ${showText ? b`<mc-reader-text
                slot="main"
                ?wide=${m.wide}
                .article=${m.text.article}
                .pictureMax=${m.text.pictureMax}
                .pdfs=${m.text.pdfs}
              ></mc-reader-text>
              <mc-reader-nav
                slot="foot"
                ?wide=${m.wide}
                ?at-start=${m.nav.atStart}
                ?at-end=${m.nav.atEnd}
              ></mc-reader-nav>` : A}
    </mc-reader>`;
	}
};
if (!customElements.get("mc-reader-page")) customElements.define("mc-reader-page", McReaderPage);
// src/scenes/extras-reader/page-model.ts
/** A book block as the article draws it: an illustration becomes the page picture (or the conversion's note). */
function articleBlockOf(book, block) {
	if (block.kind !== "illustration") return block;
	return {
		kind: "picture",
		src: (book.pageArtId && block.page !== null ? campaignRulebookPageFor(CAMPAIGN_ART, book.pageArtId, block.page) : null)?.url ?? null,
		fallback: block.text
	};
}
/** Why there is no section to read, or "ready". */
function readerStatusOf(book, sections, failed) {
	return !book ? "none" : failed ? "failed" : !sections ? "loading" : "ready";
}
var MESSAGES = {
	none: () => t("reader.noBook"),
	failed: () => t("reader.failed"),
	loading: () => t("reader.loading")
};
function readerPageModelOf(input) {
	const { book, sections, current, wide, phone } = input;
	const status = readerStatusOf(book, sections, input.failed);
	const ready = status === "ready" && book !== null && sections !== null;
	const showText = ready && (wide || input.pane === "text");
	const section = ready ? sections[current] : void 0;
	const pdfs = book ? book.pdfs.map((pdf) => pdf.label) : [];
	const hits = ready ? searchBook(sections, input.query) : [];
	return {
		wide,
		phone,
		pane: input.pane,
		bar: {
			backLabel: wide ? t("reader.back") : "◂",
			title: book?.title ?? t("reader.rulebook"),
			right: ready && showText && sections.length > 0 ? `${current + 1} / ${sections.length}` : "",
			backGlyph: input.backGlyph
		},
		status,
		message: status === "ready" ? "" : MESSAGES[status](),
		contents: {
			query: input.query,
			padKeyboard: input.padKeyboard,
			hits: hits.map((index) => ({
				key: `toc:${index}`,
				title: sections[index].title
			})),
			current: wide && ready ? `toc:${current}` : "",
			pdfs: wide ? [] : pdfs
		},
		text: {
			article: section && book ? {
				title: section.title,
				blocks: section.blocks.map((block) => articleBlockOf(book, block))
			} : null,
			pictureMax: Math.max(240, input.height - 60 - 56 - 56 - 100),
			pdfs: wide ? pdfs : []
		},
		nav: {
			atStart: current <= 0,
			atEnd: !sections || current >= sections.length - 1
		}
	};
}
// src/scenes/extras-reader.ts
/**
* The Extras reader: one rulebook as plain text (`content/books.ts`, parsed by `view/book-model.ts`). A contents list with
* a search field, the open section's text, PREV / NEXT through the book, and a button per PDF that opens the repo's copy
* of the original. A page that is all art (a cover, a comic page) shows the box's own picture of it
* (`art/campaigns/<id>/rulebook/`), fitted to the reading area, fetched the first time it is opened.
*
* Wide screens show the contents beside the text; a phone shows one at a time (the contents first, a section once one is
* picked, "CONTENTS" to go back). Back returns to Extras' Rulebooks tab.
*
* **The whole screen is one page element**, `mc-reader-page` (`views/reader/`), made of the shared `mc-reader` frame
* (`@mc/ui`) and the section elements of `components/reader/`. This scene only mounts it, sets its model
* (`scenes/extras-reader/page-model.ts`; the matching stays `view/book-model.ts#searchBook`, accent-free and forgiving of a
* typo in a title) and handles its `mc-reader` events. It keeps the focus route (the page's `data-stop` parts, read by
* `dom/element-stops.ts`: A or Enter on the search stop puts the caret in the field, B or Esc takes it out, then backs
* out), navigation and loading the book.
*/
/** Contents beside the text from this width up. */
var SIDE_BY_SIDE_MIN = 820;
var BACK_HEIGHT = 44;
var ExtrasReaderScene = class extends __webpack_exports__default.Scene {
	#render = new SceneRender(() => this.#alive);
	#book = null;
	#sections = null;
	#failed = false;
	#current = 0;
	#query = "";
	/** A phone's single pane: the contents, or the open section. */
	#pane = "toc";
	#alive = false;
	#leaving = false;
	#route = null;
	#page = null;
	#glyphs;
	#unbind = null;
	/** True while the caret is in the search field (the route stands aside). */
	#searchFocused = false;
	/** The contents list or the text starts from its top on the next draw (a new query, a new section). */
	#tocFromTop = true;
	/** The text pane shown last, to tell a new section from a redraw. */
	#shownSection = -1;
	#drawn = 0;
	constructor() {
		super(SCENES.extrasReader);
	}
	create(data) {
		this.#render.reopen();
		this.#book = bookById(data.bookId) ?? null;
		this.#sections = null;
		this.#failed = false;
		this.#current = 0;
		this.#query = "";
		this.#pane = "toc";
		this.#alive = true;
		this.#leaving = false;
		this.#page = null;
		this.#searchFocused = false;
		this.#tocFromTop = true;
		this.#shownSection = -1;
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		this.scale.on("resize", this.#compose, this);
		const offLanguage = onLanguageChange(() => this.#compose());
		this.#glyphs = new ControlGlyphs(this, () => this.#compose());
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#render.close();
			this.#alive = false;
			this.scale.off("resize", this.#compose, this);
			offLanguage();
			this.#unbind?.();
			this.#unbind = null;
			this.#glyphs.dispose();
			this.#page = null;
		});
		this.#mount();
		bindTextFieldEscape(this, () => ({
			focused: this.#searchFocused,
			blur: () => this.#page?.element.searchField?.blurInput()
		}));
		this.#route = new FocusRoute(this, {
			ring: domFocusRing,
			blocked: () => this.#searchFocused,
			onCancel: () => this.#back(),
			onTab: (direction) => {
				const total = this.#sections?.length ?? 0;
				const showing = this.#sideBySide() || this.#pane === "text";
				if (total > 0 && showing && this.#current + direction >= 0 && this.#current + direction < total) this.#open(this.#current + direction);
			},
			onPage: (direction) => this.#page?.element.textScroller?.scrollBy({ top: direction * 320 }),
			onScroll: (_dx, dy) => this.#page?.element.textScroller?.scrollBy({ top: dy })
		});
		this.#compose();
		fadeScreenIn(this);
		const book = this.#book;
		if (!book) return;
		loadBook(book).then((sections) => {
			this.#sections = sections;
			this.#compose();
		}).catch(() => {
			this.#failed = true;
			this.#compose();
		});
	}
	/** Mounts the page once, so the search keeps its caret across a redraw, and wires what it says. */
	#mount() {
		const { width, height } = this.scale.gameSize;
		const mounted = mountElement(this, "mc-reader-page", {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#page = mounted;
		mounted.element.addEventListener("mc-reader", (event) => this.#heard(event.detail));
		this.#unbind = bindStopFocus(mounted.element, (key) => this.#route?.focusKey(key));
	}
	/** The page said something (a tap, or the focus route's click on a stop). */
	#heard(detail) {
		if (this.#leaving) return;
		switch (detail.type) {
			case "back": return this.#back();
			case "toc": return this.#open(detail.index);
			case "contents": return this.#back();
			case "prev": return this.#open(this.#current - 1);
			case "next": return this.#open(this.#current + 1);
			case "pdf": {
				const pdf = this.#book?.pdfs[detail.index];
				if (pdf) openExternal(REPO_FILE_URL(pdf.path));
				return;
			}
			case "search": return this.#onQuery(detail.value);
			case "search-focus":
				this.#searchFocused = detail.focused;
				return;
		}
	}
	#back() {
		if (this.#pane === "text" && !this.#sideBySide()) {
			this.#pane = "toc";
			this.#compose();
			return;
		}
		this.#leaving = true;
		this.scale.off("resize", this.#compose, this);
		goToScreen(this, SCENES.extras, { tab: "books" });
	}
	#sideBySide() {
		return this.scale.gameSize.width >= SIDE_BY_SIDE_MIN;
	}
	#open(index) {
		const total = this.#sections?.length ?? 0;
		if (total === 0) return;
		this.#current = Math.max(0, Math.min(total - 1, index));
		this.#pane = "text";
		this.#compose();
	}
	#onQuery(value) {
		if (value === this.#query) return;
		this.#query = value;
		this.#tocFromTop = true;
		this.#compose();
	}
	/** Sets the page from the book and the search, then, once it has rendered, hands the route its stops. */
	#compose() {
		const mounted = this.#page;
		if (!this.#alive || this.#leaving || !mounted) return;
		const { width, height, phone } = campaignFrame(this);
		const wide = this.#sideBySide();
		const input = inputDevice();
		this.#glyphs.reset();
		const backGlyph = hintGlyphOf(this.#glyphs.glyph("back", ["cancel"], "ink", BACK_HEIGHT));
		this.#glyphs.settled();
		mounted.region.setRect({
			x: 0,
			y: 0,
			width,
			height
		});
		mounted.element.model = readerPageModelOf({
			book: this.#book,
			sections: this.#sections,
			failed: this.#failed,
			current: this.#current,
			query: this.#query,
			pane: this.#pane,
			wide,
			phone,
			height,
			padKeyboard: input.mode === "pad" && input.pad?.steam === true,
			backGlyph
		});
		const draw = ++this.#drawn;
		this.#render.render(mounted.element, () => draw === this.#drawn && this.#alive && this.#wire(mounted));
	}
	/** After a render: scroll resets, then the route's stops. */
	#wire({ element, region }) {
		const showText = this.#sideBySide() || this.#pane === "text";
		if (this.#tocFromTop) {
			const toc = element.contentsScroller;
			if (toc) {
				toc.scrollTop = 0;
				this.#tocFromTop = false;
			}
		}
		const shown = showText && this.#sections ? this.#current : -1;
		if (shown !== this.#shownSection) {
			const text = element.textScroller;
			if (text) text.scrollTop = 0;
			this.#shownSection = shown;
		}
		const stops = new Map(focusStopsOf(element, (target) => region.rectOf(target)));
		const keys = [...stops.keys()];
		const pdfs = keys.filter((key) => key.startsWith("pdf:"));
		const toc = keys.filter((key) => key.startsWith("toc:"));
		const order = this.#sideBySide() ? [
			"back",
			"search",
			...toc,
			...pdfs,
			"prev",
			"next"
		] : this.#pane === "toc" ? [
			"back",
			"search",
			...pdfs,
			...toc
		] : [
			"back",
			"contents",
			"prev",
			"next"
		];
		this.#route?.set(order.filter((key) => stops.has(key)), stops);
	}
};
export { ExtrasReaderScene };
