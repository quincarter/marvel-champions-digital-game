import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { B as BlockStyles, C as c, J as b, K as A, V as ThemeStyles, W as BaseStyles, X as i, z as PressSurfaceStyles } from "./dom-ring-DIjOu6gq.js";
import { t as FeatureElement } from "./feature-element-Cv7aVlLH.js";
import { n as defineFeature } from "./feature-relay-DTyu1jQK.js";
import { l as resetHoverCards } from "./card-hover-preview-CFsrLbyE.js";
import { t as bindRegionCards } from "./region-card-interaction-BaZgYlRV.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { r as reasonLabelOf } from "./deck-status-BaC-2uNd.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as OverlayScene } from "./overlay-scene-B39esnhS.js";
// src/components/decks/mc-deck-options/mc-deck-options.styles.ts
var McDeckOptionsStyles = [
	BaseStyles,
	BlockStyles,
	PressSurfaceStyles,
	i`
    :host {
      display: block;
      position: absolute;
      inset: 0;
    }
    .head {
      display: flex;
      gap: 12px;
      align-items: flex-start;
    }
    .thumb {
      flex: none;
      width: 72px;
      height: 80px;
    }
    mc-card-art {
      width: 100%;
      height: 100%;
    }
    .words {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .meta {
      font-size: 13px;
      line-height: 1.35;
      opacity: 0.75;
    }
    .status {
      font-size: var(--mc-small-11, 11px);
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
    }
    .status[data-problem] {
      color: var(--mc-fill-red);
    }
    mc-button {
      height: 52px;
      --mc-button-size: 14px;
    }
    .primary {
      margin-bottom: 8px;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
    .grid mc-button {
      height: 52px;
    }
    /* A last button alone in its row takes the row, so no hole is left beside it. */
    .grid mc-button:last-child:nth-child(odd) {
      grid-column: 1 / -1;
    }
    .note {
      margin: 10px 0 0;
      font-size: 13px;
      line-height: 1.4;
      color: var(--mc-fill-red);
    }
    .back {
      height: 52px;
    }
    /* A phone held sideways (about 375 high): the whole sheet, Back included, has to fit without scrolling, so the picture
       goes, the buttons keep the 44px touch height, the other actions sit three to a row and the pad and notes tighten. */
    @media (max-height: 480px) {
      mc-dialog {
        --dialog-inset: 6px;
        --dialog-pad: 8px;
      }
      .thumb {
        display: none;
      }
      mc-button,
      .grid mc-button,
      .back {
        height: 44px;
      }
      .primary {
        margin-bottom: 0;
      }
      .grid {
        grid-template-columns: repeat(3, 1fr);
        gap: 4px;
      }
      .grid mc-button:last-child:nth-child(odd) {
        grid-column: auto;
      }
      .note {
        margin: 6px 0 0;
        font-size: 12px;
        line-height: 1.3;
      }
    }
  `
];
// src/components/decks/mc-deck-options/mc-deck-options.types.ts
/** The one event the options sheet raises (composed, bubbling); it is in `GUARDED_EVENTS`. */
var DECK_OPTIONS_EVENT = "mc-deck-options";
// src/components/decks/mc-deck-options/mc-deck-options.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against DeckOptionsEventDetail). */
var DECK_OPTIONS_FEATURE = defineFeature(DECK_OPTIONS_EVENT, {
	action: { id: ["string"] },
	unavailable: { id: ["string"] },
	close: {}
});
// src/components/decks/mc-deck-options/McDeckOptions.ts
/**
* # Deck options
* What a tap on a deck in Decks & Collection opens on a phone or tablet (GitHub #958) as a dialog over the Decks page, which
* stays drawn and dimmed under it: the deck's picture, name and status, then Play (or Add) and a grid of the other actions,
* with Back in the footer. An action that is off stays in place, dimmed, and a press says why instead of acting.
*
* Focus stops: `action:<id>`, `back`.
*
* @element mc-deck-options
* @prop model - The options (`DeckOptionsModel`).
* @fires mc-deck-options - `action`, `unavailable`, `close`.
* @fires mc-dialog-dismiss - A tap on the scrim (bubbles from the dialog).
*/
var McDeckOptions = class extends FeatureElement {
	feature = DECK_OPTIONS_FEATURE;
	static styles = [ThemeStyles, McDeckOptionsStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	/** The dialog's scroller, for the pad's stick and paging. */
	get scroller() {
		return this.renderRoot.querySelector("mc-dialog")?.scroller ?? null;
	}
	#button(button) {
		return b`<mc-button
      class=${button.primary ? "primary" : "secondary"}
      kind=${button.primary ? "primary" : "secondary"}
      data-stop=${`action:${button.id}`}
      ?display=${button.primary}
      ?selected=${button.selected ?? false}
      ?disabled=${!button.enabled}
      ?pressable=${!button.enabled}
      .reason=${button.reason ?? ""}
      .label=${button.label}
      @mc-press=${() => this.emit(button.enabled ? {
			type: "action",
			id: button.id
		} : {
			type: "unavailable",
			id: button.id
		})}
    ></mc-button>`;
	}
	render() {
		const model = this.model;
		if (!model) return A;
		const primary = model.buttons.filter((button) => button.primary);
		const rest = model.buttons.filter((button) => !button.primary);
		return b`<mc-dialog .heading=${model.title} .width=${420}>
      <div class="head" slot="intro">
        <div class="thumb">
          <mc-card-art
            .picture=${model.picture}
            card-id=${model.identityCardId}
            .face=${{ kind: "hero" }}
            .frame=${2}
          ></mc-card-art>
        </div>
        <div class="words">
          <div class="meta">${model.meta}</div>
          <div class="status" ?data-problem=${model.status.problem}>
            ${model.status.problem ? "✕" : "✓"} ${model.status.text}
          </div>
        </div>
      </div>
      ${c(primary, (button) => button.id, (button) => this.#button(button))}
      <div class="grid">
        ${c(rest, (button) => button.id, (button) => this.#button(button))}
      </div>
      ${model.notes.map((note) => b`<p class="note" role="status">${note}</p>`)}
      <mc-button
        slot="footer"
        class="back"
        kind="secondary"
        data-stop="back"
        .label=${model.backLabel}
        @mc-press=${() => this.emit({ type: "close" })}
      ></mc-button>
    </mc-dialog>`;
	}
};
// src/components/decks/mc-deck-options/mc-deck-options.ts
if (!customElements.get("mc-deck-options")) customElements.define("mc-deck-options", McDeckOptions);
// src/view/deck-actions.ts
/**
* What a tap on a deck in Decks & Collection offers on a phone or tablet (GitHub #958): the deck's options sheet.
*
* Those layouts show one pane at a time behind a Decks / Cards / Stats tab strip, and a deck's actions sit on the
* Stats tab, so a tap that only selected the deck looked like it did nothing. The sheet lists the same actions the
* desktop's stats rail and community rail already offer, worded the same, with the two panes the tab strip hides.
* Desktop keeps a click as a plain select: every pane, and so every action, is already on screen there.
*
* Plain data, so the order and the wording are tested without Phaser (`scenes/deck-actions-sheet.ts` draws it).
*/
function deckActionsOf(input) {
	const { option, community } = input;
	const notLegal = t("decks.stats.notLegal");
	const whyNot = (reason) => reason ? reasonLabelOf(reason) : notLegal;
	const views = [
		{
			id: "cards",
			label: t("decks.options.viewCards"),
			primary: false,
			enabled: true
		},
		...community ? [] : [{
			id: "stats",
			label: t("decks.tab.stats"),
			primary: false,
			enabled: true
		}],
		{
			id: "check",
			label: t("decks.stats.check"),
			primary: false,
			enabled: true
		}
	];
	if (community) {
		const canAdd = community.lock === null && option.legal;
		return [{
			id: "add",
			label: community.added ? t("decks.community.addAnother") : t("decks.community.add"),
			primary: true,
			enabled: canAdd,
			...canAdd ? {} : { reason: community.lock ?? whyNot(option.blockedReason) }
		}, ...views];
	}
	const own = option.deck.source.kind !== "precon";
	return [
		{
			id: "play",
			label: t("decks.stats.play"),
			primary: true,
			enabled: option.seatable,
			...option.seatable ? {} : { reason: whyNot(option.blockedReason) }
		},
		{
			id: "edit",
			label: own ? t("decks.stats.edit") : t("decks.stats.editCopy"),
			primary: false,
			enabled: true
		},
		...views,
		{
			id: "duplicate",
			label: t("decks.stats.duplicate"),
			primary: false,
			enabled: true
		},
		...own ? [{
			id: "delete",
			label: input.deleteArmed ? t("decks.stats.confirmDelete") : t("decks.stats.delete"),
			primary: false,
			enabled: true
		}] : []
	];
}
// src/scenes/deck-actions-sheet.ts
/**
* A deck's options (GitHub #958): what a tap on a deck in Decks & Collection opens on a phone or tablet. The deck's
* picture, name and status, then one button per action (`view/deck-actions.ts`): Play (or Add, for a community deck),
* Edit, View cards, Stats, Check, Duplicate and Delete, and Back.
*
* It decides nothing and changes nothing itself: the Decks screen words the header and is asked again on every draw
* (`current`), and a press closes the sheet and hands the action back to the code the stats rail's own buttons run.
* The one thing kept here is Delete's second press, so a deck is never deleted by a single tap.
*
* The sheet is one element, `mc-deck-options` (`components/decks/`), mounted as an overlay region over the Decks page,
* which stays drawn and dimmed under it. This scene sets its model and answers its `mc-deck-options` events.
*/
var DeckActionsSheet = class extends OverlayScene {
	#data;
	#deleteArmed = false;
	/** Delete's "can't be undone" warning as last drawn, shown for as long as Delete is armed. */
	#warning = null;
	/** Why the last press on an unavailable button did nothing (a touch has no hover to say it). */
	#note = null;
	#cardUi = null;
	constructor() {
		super(SCENES.deckActions);
	}
	create(data) {
		this.#data = data;
		this.#deleteArmed = false;
		this.#warning = null;
		this.#note = null;
		const mounted = this.openOverlay({
			tag: "mc-deck-options",
			silence: data.from,
			redraw: () => this.#draw(),
			route: { blocked: () => this.scene.isActive(SCENES.inspect) }
		});
		mounted.element.addEventListener(DECK_OPTIONS_EVENT, (event) => {
			if (!this.takePress()) return;
			this.#handle(event.detail);
		});
		resetHoverCards(this);
		this.#cardUi = bindRegionCards(this, mounted.region, {
			fallbackFace: { kind: "front" },
			blocked: () => this.scene.isActive(SCENES.inspect)
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.#cardUi?.destroy();
			this.#cardUi = null;
		});
		window.__mcDeckActionsDebug = {
			warning: () => this.#warning,
			note: () => this.#note,
			armed: () => this.#deleteArmed,
			actions: () => {
				const now = this.#data.current();
				return now ? deckActionsOf({
					...now.actions,
					deleteArmed: this.#deleteArmed
				}) : [];
			}
		};
		this.#draw();
	}
	/** The Decks screen redrew (a status arrived, an unlock, a saved deck): show the deck as it is now. */
	refresh() {
		if (this.sys.isActive()) this.#draw();
	}
	#handle(detail) {
		if (detail.type === "close") return this.close();
		const id = detail.id;
		if (detail.type === "unavailable") {
			this.#note = deckActionsOf({
				...this.#data.current().actions,
				deleteArmed: this.#deleteArmed
			}).find((action) => action.id === id)?.reason ?? null;
			return this.#draw();
		}
		if (id === "delete" && !this.#deleteArmed) {
			this.#deleteArmed = true;
			this.#draw();
			this.route?.focusKey("action:delete");
			return;
		}
		this.close(() => this.#data.onAction(id));
	}
	#draw() {
		const now = this.#data.current();
		if (!now) return this.close();
		const actions = deckActionsOf({
			...now.actions,
			deleteArmed: this.#deleteArmed
		});
		const warning = this.#deleteArmed ? t("decks.stats.confirmMessage", { name: now.title }) : null;
		this.#warning = warning;
		const model = {
			title: now.title,
			meta: now.meta,
			status: now.status,
			identityCardId: this.#data.identityCardId,
			picture: this.#data.picture,
			buttons: actions.map((action) => ({
				id: action.id,
				label: action.label,
				primary: action.primary,
				enabled: action.enabled,
				...action.reason ? { reason: action.reason } : {},
				...action.id === "delete" && this.#deleteArmed ? { selected: true } : {}
			})),
			notes: [warning, this.#note].filter((text) => text !== null),
			backLabel: t("common.back")
		};
		this.present((element) => {
			element.model = model;
		});
	}
};
export { DeckActionsSheet };
