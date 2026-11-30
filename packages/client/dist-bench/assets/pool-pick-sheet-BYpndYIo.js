import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { B as BlockStyles, C as c, J as b, K as A, V as ThemeStyles, W as BaseStyles, X as i, z as PressSurfaceStyles } from "./dom-ring-DIjOu6gq.js";
import { n as BuilderElement, t as BuilderTypeStyles } from "./builder-type.styles-Dz_uz8e4.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { tt as togglePick } from "./session-DZB5jeGQ.js";
import { n as poolPickRowsOf } from "./pool-pick-rows-DAz2QAUW.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as OverlayScene } from "./overlay-scene-B39esnhS.js";
// src/components/deck-builder/mc-pool-pick/mc-pool-pick.styles.ts
var McPoolPickStyles = [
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
    .subtitle {
      margin: 0 0 4px;
      font-size: 13px;
      line-height: 1.45;
      opacity: 0.75;
    }
    mc-button {
      height: 44px;
      --mc-button-size: 12px;
    }
    .all {
      margin-bottom: 8px;
    }
    .head {
      margin: 10px 0 4px 2px;
      font-size: var(--mc-small-10, 10px);
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.6;
    }
    .choice {
      margin-bottom: 6px;
    }
    .done {
      height: 52px;
    }
  `
];
// src/components/deck-builder/mc-pool-pick/McPoolPick.ts
/**
* # Pool pick
* The deck builder's pack and wave picker (issue #977, benpap24) as a dialog: every pack (under its wave) or every wave is a
* row that toggles, so several are chosen at once instead of stepping through them one at a time; a chosen row reads with a
* tick. "All" clears the choice. Each press applies at once (the pool behind updates); Done, B, Escape or a tap on the scrim
* closes it.
*
* Focus stops: `pick:all`, `pick:<id>`, `done`.
*
* @element mc-pool-pick
* @prop model - The picker (`PoolPickModel`).
* @fires mc-deck-builder - `pick-all`, `pick-toggle`, `sheet-close`.
* @fires mc-dialog-dismiss - A tap on the scrim (bubbles from the dialog).
*/
var McPoolPick = class extends BuilderElement {
	static styles = [ThemeStyles, McPoolPickStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	/** The list's scroller, for the pad's stick and paging. */
	get scroller() {
		return this.renderRoot.querySelector("mc-dialog")?.scroller ?? null;
	}
	render() {
		const model = this.model;
		if (!model) return A;
		return b`<mc-dialog .heading=${model.title} .width=${520}>
      <p class="subtitle" slot="intro">${model.subtitle}</p>
      <mc-button
        class="all"
        kind="secondary"
        data-stop="pick:all"
        .label=${`${model.allChosen ? "✓ " : ""}${model.allLabel}`}
        ?selected=${model.allChosen}
        @mc-press=${this.send({ type: "pick-all" })}
      ></mc-button>
      ${c(model.rows, (row) => row.kind === "heading" ? `heading:${row.text}` : row.id, (row) => row.kind === "heading" ? b`<div class="head">${row.text}</div>` : b`<mc-button
                class="choice"
                kind="secondary"
                data-stop=${`pick:${row.id}`}
                .label=${`${row.selected ? "✓ " : ""}${row.name}`}
                ?selected=${row.selected}
                @mc-press=${this.send({
			type: "pick-toggle",
			id: row.id
		})}
              ></mc-button>`)}
      <mc-button
        slot="footer"
        class="done"
        kind="primary"
        data-stop="done"
        .label=${model.doneLabel}
        @mc-press=${this.send({ type: "sheet-close" })}
      ></mc-button>
    </mc-dialog>`;
	}
};
// src/components/deck-builder/mc-pool-pick/mc-pool-pick.ts
if (!customElements.get("mc-pool-pick")) customElements.define("mc-pool-pick", McPoolPick);
// src/scenes/pool-pick-sheet.ts
/**
* The deck builder's pack and wave picker (issue #977, benpap24): a press on the pack or wave button opens it, and every
* pack (under its wave) or every wave is a row that toggles, so several are chosen at once instead of stepping through
* them one at a time. "All" clears the choice. Each press applies at once (the pool behind updates); Done, B or Escape
* closes it. Like the other sheets it switches off the launching screen's input while up.
*
* The sheet is one element, `mc-pool-pick` (`components/deck-builder/`), mounted as an overlay region: the list scrolls
* natively and every button is a tap, so a swipe that lifts over a row presses nothing. This scene sets its model and
* answers its `mc-deck-builder` events.
*/
var PoolPickSheet = class extends OverlayScene {
	#data;
	#chosen = [];
	constructor() {
		super(SCENES.poolPick);
	}
	create(data) {
		this.#data = data;
		this.#chosen = data.chosen;
		this.openOverlay({
			tag: "mc-pool-pick",
			silence: data.from,
			redraw: () => this.#draw()
		})?.element.addEventListener("mc-deck-builder", (event) => {
			if (!this.takePress()) return;
			const detail = event.detail;
			if (detail.type === "pick-all") this.#set([]);
			else if (detail.type === "pick-toggle") this.#set(togglePick(this.#chosen, detail.id));
			else if (detail.type === "sheet-close") this.close();
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, data.onClose);
		this.#draw();
	}
	#set(chosen) {
		this.#chosen = chosen;
		this.#data.onChange(chosen);
		this.#draw();
	}
	#draw() {
		this.present((element) => {
			element.model = {
				title: this.#data.title,
				subtitle: t("deckBuilder.pickSubtitle"),
				allLabel: t("deckBuilder.pickAll"),
				allChosen: this.#chosen.length === 0,
				rows: poolPickRowsOf(this.#data.choices, this.#chosen),
				doneLabel: t("deckBuilder.pickDone")
			};
		});
	}
};
export { PoolPickSheet };
