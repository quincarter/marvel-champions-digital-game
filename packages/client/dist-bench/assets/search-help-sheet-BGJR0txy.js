import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { B as BlockStyles, C as c, J as b, K as A, V as ThemeStyles, W as BaseStyles, X as i, z as PressSurfaceStyles } from "./dom-ring-DIjOu6gq.js";
import { n as BuilderElement, t as BuilderTypeStyles } from "./builder-type.styles-Dz_uz8e4.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as OverlayScene } from "./overlay-scene-B39esnhS.js";
// src/components/deck-builder/mc-search-help/mc-search-help.styles.ts
var McSearchHelpStyles = [
	BaseStyles,
	BlockStyles,
	PressSurfaceStyles,
	BuilderTypeStyles,
	i`
    :host {
      display: block;
      position: absolute;
      inset: 0;
    }
    mc-dialog {
      --dialog-width: 720px;
    }
    h3 {
      margin: 14px 0 6px;
      font-family: var(--mc-font-display);
      font-weight: 400;
      font-size: 18px;
      letter-spacing: 1.5px;
      text-transform: uppercase;
    }
    p {
      margin: 0 0 6px;
      font-size: 13px;
      line-height: 1.4;
    }
    .row {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 6px;
      padding: 8px 8px 8px 10px;
      background: var(--mc-fill-parchment);
      border: 2px solid var(--mc-line-ink);
    }
    .words {
      flex: 1 1 auto;
      min-width: 0;
    }
    .query {
      font-family: var(--mc-font-mono);
      font-weight: 700;
      font-size: 13px;
      overflow-wrap: anywhere;
    }
    .meaning {
      margin-top: 2px;
      font-size: 12px;
      opacity: 0.75;
      line-height: 1.35;
    }
    .row mc-button {
      flex: none;
      height: 44px;
      --mc-button-size: 11px;
    }
    .use {
      width: 64px;
    }
    .copy {
      width: 76px;
    }
    @media (max-width: 600px) {
      .use {
        width: 52px;
      }
      .copy {
        width: 66px;
      }
    }
    .back {
      height: 52px;
    }
  `
];
// src/components/deck-builder/mc-search-help/McSearchHelp.ts
/**
* # Search help
* The deck builder's search cheat sheet (issue #531) as a dialog: every search term `pool-query.ts` reads, how they combine,
* and ready examples. Each example has Use, which puts it in the search box and closes the sheet, and Copy, since a canvas
* cannot be selected. The list scrolls natively and every button is a tap, so a swipe that lifts over Use or Copy presses
* nothing. A tap on the scrim, or Back, closes it.
*
* Focus stops: `use:<row>`, `copy:<row>`, `back`.
*
* @element mc-search-help
* @prop model - The sheet (`SearchHelpModel`).
* @fires mc-deck-builder - `help-use`, `help-copy`, `sheet-close`.
* @fires mc-dialog-dismiss - A tap on the scrim (bubbles from the dialog).
*/
var McSearchHelp = class extends BuilderElement {
	static styles = [ThemeStyles, McSearchHelpStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	/** The list's scroller, for the pad's stick and paging. */
	get scroller() {
		return this.renderRoot.querySelector("mc-dialog")?.scroller ?? null;
	}
	#row(model, row, index) {
		if (row.kind === "heading") return b`<h3>${row.text}</h3>`;
		if (row.kind === "note") return b`<p>${row.text}</p>`;
		const copied = model.copied?.index === index ? model.copied : null;
		return b`<div class="row">
      <div class="words">
        <div class="query">${row.query}</div>
        <div class="meaning">${row.meaning}</div>
      </div>
      <mc-button
        class="use"
        kind="secondary"
        data-stop=${`use:${index}`}
        .label=${model.useLabel}
        @mc-press=${this.send({
			type: "help-use",
			query: row.query
		})}
      ></mc-button>
      <mc-button
        class="copy"
        kind="secondary"
        data-stop=${`copy:${index}`}
        .label=${copied ? copied.ok ? model.copiedLabel : model.failedLabel : model.copyLabel}
        ?selected=${copied?.ok ?? false}
        @mc-press=${this.send({
			type: "help-copy",
			index,
			query: row.query
		})}
      ></mc-button>
    </div>`;
	}
	render() {
		const model = this.model;
		if (!model) return A;
		return b`<mc-dialog tall .heading=${model.title} .width=${720}>
      ${c(model.rows, (row) => row.kind === "query" ? row.query : `${row.kind}:${row.text}`, (row, index) => this.#row(model, row, index))}
      <mc-button
        slot="footer"
        class="back"
        kind="secondary"
        data-stop="back"
        .label=${model.backLabel}
        @mc-press=${this.send({ type: "sheet-close" })}
      ></mc-button>
    </mc-dialog>`;
	}
};
// src/components/deck-builder/mc-search-help/mc-search-help.ts
if (!customElements.get("mc-search-help")) customElements.define("mc-search-help", McSearchHelp);
// src/view/search-help.ts
var heading = (id) => ({
	kind: "heading",
	id
});
var note = (id) => ({
	kind: "note",
	id
});
var query = (text, id) => ({
	kind: "query",
	id,
	query: text
});
var SPECS = [
	heading("how"),
	note("looks"),
	note("words"),
	note("mix"),
	heading("every"),
	note("spelled"),
	query("o:2", "cost"),
	query("t:ally", "type"),
	query("rp:1", "rp"),
	query("rm:1", "rm"),
	query("re:1", "re"),
	query("rw:1", "rw"),
	query("k:spy", "trait"),
	query("kw:retaliate", "keyword"),
	query("x:draw", "rules"),
	query("v:spider", "flavor"),
	query("f:justice", "aspect"),
	query("e:core", "pack"),
	query("y:core", "wave"),
	query("u:1", "unique"),
	query("atk>=2", "atk"),
	query("thw>=2", "thw"),
	query("h>=3", "hp"),
	heading("try"),
	query("t:ally o<3", "t1"),
	query("t:event rp>=1", "t2"),
	query("t:support|upgrade o<=1", "t3"),
	query("t:ally thw>=2 o<4", "t4"),
	query("kw:uses o<3", "t5"),
	query("k:avenger t:ally", "t6"),
	query("k:shield t!ally", "t7"),
	query("f:justice t:event o:0", "t8"),
	query("x:ready t:event", "t9"),
	query("t:resource rw>=1", "t10"),
	query("spider t:ally", "t11"),
	heading("combine"),
	query("o:2", "c1"),
	query("o>1", "c2"),
	query("o>=4", "c3"),
	query("t!event", "c4"),
	query("t:ally|event", "c5"),
	query("x:\"draw 1 card\"", "c6"),
	query("t:ally o<3 k:avenger", "c7"),
	query("web t:event o<2", "c8")
];
/** The sheet's rows with their words in `lang` (the card language: the one the rest of the screen reads in). */
function searchHelpRows(lang) {
	return SPECS.map((spec) => {
		const text = t(`searchHelp.${spec.id}`, void 0, lang);
		return spec.kind === "query" ? {
			kind: "query",
			query: spec.query,
			meaning: text
		} : {
			kind: spec.kind,
			text
		};
	});
}
searchHelpRows("en");
// src/scenes/search-help-sheet.ts
/**
* The deck builder's search cheat sheet (issue #531): `view/search-help.ts`'s rows in a dialog. Each query has Use, which
* puts it in the search box and closes the sheet, and Copy, since a canvas can't be selected. Like the other sheets it
* switches off the launching screen's input while up.
*
* The sheet is one element, `mc-search-help` (`components/deck-builder/`), mounted as an overlay region: the list scrolls
* natively and every button is a tap, so a swipe that lifts over Use or Copy presses nothing. This scene sets its model and
* answers its `mc-deck-builder` events.
*/
var SearchHelpSheet = class extends OverlayScene {
	#data;
	/** The row whose Copy just ran, and whether it worked: its button says so. */
	#copied = null;
	constructor() {
		super(SCENES.searchHelp);
	}
	create(data) {
		this.#data = data;
		this.#copied = null;
		this.openOverlay({
			tag: "mc-search-help",
			silence: data.from,
			redraw: () => this.#draw()
		})?.element.addEventListener("mc-deck-builder", (event) => {
			if (!this.takePress()) return;
			const detail = event.detail;
			if (detail.type === "help-use") this.#use(detail.query);
			else if (detail.type === "help-copy") this.#copy(detail.index, detail.query);
			else if (detail.type === "sheet-close") this.close();
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, data.onClose);
		this.#draw();
	}
	#use(query) {
		const { onUse } = this.#data;
		this.close();
		onUse(query);
	}
	#copy(index, query) {
		const clipboard = typeof navigator !== "undefined" ? navigator.clipboard : void 0;
		const done = (ok) => {
			if (!this.sys.isActive()) return;
			this.#copied = {
				index,
				ok
			};
			this.#draw();
		};
		if (!clipboard?.writeText) {
			done(false);
			return;
		}
		clipboard.writeText(query).then(() => done(true), () => done(false));
	}
	#draw() {
		const model = {
			title: t("searchHelp.title"),
			backLabel: t("searchHelp.back"),
			useLabel: t("searchHelp.use"),
			copyLabel: t("searchHelp.copy"),
			copiedLabel: t("searchHelp.copied"),
			failedLabel: t("searchHelp.failed"),
			rows: searchHelpRows(),
			copied: this.#copied
		};
		this.present((element) => {
			element.model = model;
		});
	}
};
export { SearchHelpSheet };
