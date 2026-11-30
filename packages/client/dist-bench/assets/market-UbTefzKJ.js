import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i, _ as McPress } from "./dom-ring-DIjOu6gq.js";
import { t as scrollerHolding } from "./scroll-target-BJ7C7kYL.js";
import { t as ModalController } from "./modal-controller-Db1hou_Q.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import "./mc-campaign-page-DcZbl1R4.js";
import { t as CampaignTextStyles } from "./mc-campaign-status-8eNFsZki.js";
import { t as FeatureElement } from "./feature-element-Cv7aVlLH.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { a as requestScreenAsync, n as fadeScreenIn } from "./transitions-BhnwY3dE.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { n as BriefingHints, t as CampaignHost } from "./campaign-host-mB1wiS-j.js";
import { t as campaignCardsById } from "./campaign-pool-Ddw6KGNO.js";
import { a as tPlural, i as t } from "./translate-7QrPtBxA.js";
import { At as poolWithRunPacks, Ot as openRunPacksNow, lt as CAMPAIGN_RECORDS, n as campaignService, t as appSession } from "./session-DZB5jeGQ.js";
import { a as marketCatalogOf, i as isMarketPendingChoice, n as canAddToCart, o as marketTiersOf, r as cartTotalOf, s as marketViewOf, t as answerMarketAsk } from "./campaign-market-model-HvHsZO6F.js";
import { n as step, t as runTransaction } from "./transaction-_nlySm0b.js";
import { T as POOL_CARDS } from "./pool-H7vPnMc2.js";
import { c as storyFor } from "./story-BYbBQe1z.js";
import { t as cardDisplayName } from "./hero-names-Ca-JpI-O.js";
import { a as campaignFrame, f as villainPicture, i as campaignCoverPicture, n as artboardPicture } from "./campaign-chrome-CWcGWpa0.js";
import { i as sourcePicture, t as cardPicture } from "./pictures-Bft3GQmN.js";
// src/components/market/market.types.ts
/**
* What every Market element says to the scene: one `mc-market` event whose `detail` is a `MarketEvent`. A feature's own events share
* one name (`packages/ui/ARCHITECTURE.md`), and that name is in `GUARDED_EVENTS` (`dom/dom-region.ts`).
*
* - `back`, `retry`: the top bar's Back; Retry after a failed compose.
* - `toggle`: a shelf card, which adds it to the active seat's cart or takes it out (a card out of reach does nothing).
* - `jump`: a price chip, which scrolls the stall to that tier. `affordable`: the "only what I can afford" filter.
* - `receipt`: opens or closes the receipt sheet. `done`: "Done shopping", which checks the cart out.
* - `inspect`: a hold on a shelf card (or the route's Inspect), with why it cannot be bought when it cannot.
*/
var MARKET_EVENT = "mc-market";
// src/components/market/market.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against MarketEvent). */
var MARKET_FEATURE = defineFeature(MARKET_EVENT, {
	back: {},
	retry: {},
	toggle: {
		cardId: ["string"],
		price: ["number"]
	},
	jump: { price: ["number"] },
	affordable: {},
	receipt: { open: ["boolean"] },
	done: {},
	inspect: {
		cardId: ["string"],
		note: ["string"]
	}
});
// src/components/market/shared/MarketElement.ts
/**
* The base of every Market element that speaks to the scene (`emit` raises `mc-market`) or hears what the generic controls raise:
* the feature relay turns a press carrying a Market action into the one typed event, only when this feature authored the control
* and the payload fits the schema (`market.feature.ts`).
*/
var MarketElement = class extends FeatureElement {
	feature = MARKET_FEATURE;
	pressRelay = { keepUnknown: true };
};
// src/components/market/shared/market.styles.ts
/** The type every Market element shares, from the panel layer's design tokens: tracked capitals, the body face, the row title and Bangers. */
var MarketTextStyles = [CampaignTextStyles, i`
    :host {
      display: block;
      min-width: 0;
      box-sizing: border-box;
      font-family: var(--mc-font-body);
      color: var(--mc-text-ink);
      --campaign-label-size: var(--mc-small-10);
      --campaign-body-size: var(--mc-small-12);
      --campaign-body-opacity: 0.7;
      --campaign-row-size: 15px;
    }
    *,
    *::before,
    *::after {
      box-sizing: inherit;
    }
    .label {
      opacity: 0.7;
    }
  `];
/** A framed paper box: the 2px ink frame the design draws round a card, a prompt or a receipt. */
var MarketBoxStyles = i`
  .box {
    background: var(--mc-fill-card);
    border: 2px solid var(--mc-line-ink);
  }
`;
// src/components/market/mc-market-bar/mc-market-bar.styles.ts
var McMarketBarStyles = i`
  :host {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(240px, 440px);
    grid-template-areas: "cart done";
    align-items: center;
    column-gap: 24px;
    height: 88px;
    padding: 12px var(--gutter, 24px);
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .cart {
    grid-area: cart;
    display: flex;
    align-items: baseline;
    gap: 14px;
    min-width: 0;
  }
  .tag {
    flex: none;
    opacity: 0.7;
    color: var(--mc-text-paper);
  }
  .summary {
    font-size: 30px;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .done {
    grid-area: done;
    height: 100%;
    --mc-button-size: 16px;
  }
  .receipt {
    grid-area: receipt;
    height: 100%;
  }
  :host([layout="phone"]) {
    grid-template-columns: minmax(0, 1fr) 110px;
    grid-template-areas:
      "cart receipt"
      "done done";
    grid-template-rows: 48px minmax(0, 1fr);
    height: 136px;
    row-gap: 12px;
    column-gap: 20px;
    padding: 12px;
  }
  :host([layout="phone"]) .summary {
    font-size: 26px;
  }
  :host([layout="phoneLandscape"]) {
    grid-template-columns: minmax(0, 1fr) 110px minmax(0, 36%);
    grid-template-areas: "cart receipt done";
    height: 68px;
    column-gap: 14px;
    padding: 8px 12px;
  }
  :host([layout="phoneLandscape"]) .summary {
    font-size: 26px;
  }
  :host([layout="tabletPortrait"]) {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas:
      "cart"
      "done";
    grid-template-rows: 32px minmax(0, 1fr);
    height: 136px;
    row-gap: 12px;
    padding: 14px var(--gutter, 24px);
    justify-items: stretch;
  }
  :host([layout="tabletPortrait"]) .spelled {
    grid-area: cart;
    display: flex;
    align-items: baseline;
    gap: 16px;
    min-width: 0;
  }
  .lines {
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .kept-tag {
    color: var(--mc-text-paper);
  }
  .kept {
    font-size: 26px;
    color: var(--mc-text-caution);
  }
  :host([layout="tabletPortrait"]) .done {
    justify-self: end;
    width: min(440px, 100%);
  }
`;
// src/components/market/mc-market-bar/McMarketBar.ts
/**
* # Market bar
* The ink bar at the bottom: whose cart it is and what is in it ("2 CARDS · 5U", or EMPTY), Receipt on a phone (it opens the receipt
* sheet) and the one "Done shopping" button, which is dimmed while a checkout is under way. An upright tablet spells the cart out and
* what each seat keeps for later; a phone stacks the cart row over Done.
*
* @element mc-market-bar
* @prop model - `MarketBarModel`.
* @attr layout - `MarketLayout`.
* @fires mc-market - `{ type: "done" }`, and `{ type: "receipt", open: true }` from Receipt.
*/
var McMarketBar = class extends MarketElement {
	static styles = [MarketTextStyles, McMarketBarStyles];
	static properties = {
		model: { attribute: false },
		layout: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.layout = "wide";
	}
	/** Receipt, where focus returns when the sheet closes. */
	get receiptButton() {
		return this.renderRoot.querySelector(".receipt");
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const small = this.layout === "phone" || this.layout === "phoneLandscape";
		return b`${m.spelled ? b`<div class="spelled">
              <span class="label tag">${m.cartLabel}</span>
              <span class="row-title lines">${m.spelled.lines}</span>
              <span class="label kept-tag">${m.spelled.keptLabel}</span>
              <span class="display kept">${m.spelled.kept}</span>
            </div>` : b`<div class="cart">
              <span class="label tag">${m.cartLabel}</span>
              <span class="display summary">${m.summary}</span>
            </div>`}
      ${small ? b`<mc-button
              class="receipt"
              kind="onInk"
              data-stop="receipt"
              .label=${m.receipt}
              @mc-press=${(event) => {
			event.stopPropagation();
			this.emit({
				type: "receipt",
				open: true
			});
		}}
            ></mc-button>` : A}
      <mc-hint-button
        class="done"
        kind="primary"
        display
        data-stop="done"
        .label=${m.done.toLocaleUpperCase()}
        ?disabled=${m.busy}
        .glyph=${m.glyph}
        @mc-press=${(event) => {
			event.stopPropagation();
			if (!m.busy) this.emit({ type: "done" });
		}}
      ></mc-hint-button>`;
	}
};
// src/components/market/mc-market-bar/mc-market-bar.ts
if (!customElements.get("mc-market-bar")) customElements.define("mc-market-bar", McMarketBar);
// src/components/market/mc-market-chip/mc-market-chip.styles.ts
var McMarketChipStyles = i`
  :host {
    display: grid;
    place-items: center;
    min-width: 40px;
    min-height: 44px;
    background: var(--mc-fill-paper);
    border: 2px solid var(--mc-line-ink);
    outline: 1.5px solid var(--mc-fill-paper);
    outline-offset: -5px;
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
  :host([disabled]) {
    opacity: 0.35;
    cursor: default;
  }
  :host([active]) {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .display {
    font-size: 22px;
  }
  /* The press is the whole control: its words are never the pointer's target (a real pointer on them did not press). */
  .display {
    pointer-events: none;
  }
`;
// src/components/market/mc-market-chip/McMarketChip.ts
/**
* # Market price chip
* A "jump to price" chip ("2U"): a tap scrolls the stall to that tier. The chip of the tier at the top of the list is filled and says
* it is current (`aria-pressed`); a price with no card on the shelf is dimmed and takes no press.
*
* @element mc-market-chip
* @prop model - `MarketChipModel`.
* @attr jump-label - The chip's accessible name prefix ("Jump to price"), already translated.
* @fires mc-pressed - `PressDetail` whose `action` is `{ type: "jump", price }`.
*/
var McMarketChip = class extends McPress {
	static styles = [MarketTextStyles, McMarketChipStyles];
	static properties = {
		...McPress.properties,
		model: { attribute: false },
		active: {
			type: Boolean,
			reflect: true
		},
		jumpLabel: {
			type: String,
			attribute: "jump-label"
		}
	};
	constructor() {
		super();
		this.model = null;
		this.active = false;
		this.jumpLabel = "";
	}
	semantics() {
		return {
			role: "button",
			pressed: this.active
		};
	}
	willUpdate(changed) {
		if (!changed.has("model")) return;
		const m = this.model;
		this.stop = m?.enabled ? m.stop : "";
		this.disabled = !(m?.enabled ?? false);
		this.active = m?.active ?? false;
		this.action = m ? {
			type: "jump",
			price: m.price
		} : null;
	}
	updated() {
		const m = this.model;
		if (m) this.setAttribute("aria-label", `${this.jumpLabel} ${m.label}`.trim());
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<span class="display">${m.label}</span>`;
	}
};
// src/components/market/mc-market-chip/mc-market-chip.ts
if (!customElements.get("mc-market-chip")) customElements.define("mc-market-chip", McMarketChip);
// src/components/market/mc-market-wallet/mc-market-wallet.styles.ts
var McMarketWalletStyles = i`
  :host {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 2px 8px;
    min-height: 56px;
    padding: 8px 14px;
    background: var(--mc-fill-paper);
    border: 2px solid color-mix(in srgb, var(--mc-line-ink) 30%, transparent);
    opacity: 0.7;
  }
  :host([active]) {
    background: var(--mc-fill-card);
    border: 3px solid var(--mc-line-ink);
    padding: 7px 13px;
    opacity: 1;
  }
  .name {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .balance {
    flex: none;
    margin-left: auto;
    font-size: 28px;
  }
`;
// src/components/market/mc-market-wallet/McMarketWallet.ts
/**
* # Market wallet
* One seat's wallet: the hero's name and what its units go from and to ("6 → 4U"). The seat that is shopping has a heavy frame and a
* card ground and is marked as current (a word for assistive technology as well); the others are dim. A long name goes on its own
* line over the balance rather than being cut.
*
* @element mc-market-wallet
* @prop model - `MarketWalletModel`.
*/
var McMarketWallet = class extends i$1 {
	static styles = [MarketTextStyles, McMarketWalletStyles];
	static properties = {
		model: { attribute: false },
		active: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.active = false;
	}
	willUpdate() {
		this.active = this.model?.active ?? false;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<span class="row-title name">${m.name.toLocaleUpperCase()}</span>
      <span class="display balance">${m.balance}</span>`;
	}
};
// src/components/market/mc-market-wallet/mc-market-wallet.ts
if (!customElements.get("mc-market-wallet")) customElements.define("mc-market-wallet", McMarketWallet);
// src/components/market/mc-market-header/mc-market-header.styles.ts
var McMarketHeaderStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-bottom: 16px;
    border-bottom: 2px solid var(--mc-line-ink);
  }
  .wallets {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 10px 16px;
  }
  .chips-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 20px;
    margin-top: 6px;
  }
  .lead-big {
    font-size: 26px;
  }
  .hint {
    flex: 1 1 180px;
    min-width: 0;
    font-size: var(--mc-small-12);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-left: auto;
  }
  .afford {
    flex: 0 1 230px;
  }
  :host([layout="phone"]) {
    margin: 0 -16px;
    padding: 14px 16px 14px;
    background: var(--mc-fill-parchment);
    border-bottom: 3px solid var(--mc-line-ink);
  }
  :host([layout="phone"]) .wallets {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 12px;
  }
  :host([layout="phone"]) .chips-row {
    flex-wrap: nowrap;
    gap: 8px;
  }
  :host([layout="phone"]) .chips {
    flex: 1 1 0;
    margin: 0;
    gap: 8px;
  }
  :host([layout="phone"]) .chips {
    flex-wrap: nowrap;
  }
  :host([layout="phone"]) mc-market-chip {
    flex: 1 1 0;
    min-width: 0;
  }
  :host([layout="phoneLandscape"]) {
    height: 100%;
    overflow-y: auto;
    padding: 14px;
    background: var(--mc-fill-parchment);
    border-bottom: 0;
    border-right: 2px solid var(--mc-line-ink);
    gap: 10px;
  }
  :host([layout="phoneLandscape"]) .wallets {
    grid-template-columns: minmax(0, 1fr);
  }
  :host([layout="phoneLandscape"]) .chips-row {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }
  :host([layout="phoneLandscape"]) .chips {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    margin: 0;
    gap: 8px;
  }
  :host([layout="tabletPortrait"]) .chips,
  :host([layout="wide"]) .chips {
    margin-left: auto;
  }
`;
// src/components/market/mc-market-header/McMarketHeader.ts
/**
* # Market header
* What stays pinned over the scrolling list: every seat's wallet (two to a row on a phone), then the chip row ("PRICE" or "ON THE
* SHELF", then one "jump to price" chip per price the stall sells) and, off a phone, the "only what I can afford" filter, a checkbox
* whose tick and words say the state. A phone held sideways puts it all in a left pane with the chips in a grid.
*
* @element mc-market-header
* @prop model - `MarketHeaderModel`.
* @attr layout - `MarketLayout`.
* @fires mc-market - `{ type: "jump" | "affordable" }`, from the chips and the filter.
*/
var McMarketHeader = class extends MarketElement {
	static styles = [MarketTextStyles, McMarketHeaderStyles];
	static properties = {
		model: { attribute: false },
		layout: {
			type: String,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.layout = "wide";
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const phone = this.layout === "phone" || this.layout === "phoneLandscape";
		return b`<div class="wallets">
        ${c(m.wallets, (wallet) => wallet.name, (wallet) => b`<mc-market-wallet .model=${wallet}></mc-market-wallet>`)}
      </div>
      <div class="chips-row">
        ${this.layout === "phoneLandscape" ? b`<span class="label lead">${m.jumpLabel}</span>` : A}
        ${this.layout === "phoneLandscape" ? A : phone ? b`<span class="label lead">${m.lead}</span>` : b`<span class="display lead-big">${m.lead.toLocaleUpperCase()}</span>`}
        ${!phone && this.layout === "wide" ? b`<span class="body hint">${m.hint}</span>` : A}
        <div class="chips">
          ${c(m.chips, (chip) => chip.price, (chip) => b`<mc-market-chip .model=${chip} jump-label=${m.jumpLabel}></mc-market-chip>`)}
        </div>
        ${phone ? A : b`<mc-check-row
                class="afford"
                .stop=${"afford"}
                .name=${m.afford.label}
                ?checked=${m.afford.checked}
                .action=${{ type: "affordable" }}
              ></mc-check-row>`}
      </div>`;
	}
};
// src/components/market/mc-market-header/mc-market-header.ts
if (!customElements.get("mc-market-header")) customElements.define("mc-market-header", McMarketHeader);
// src/components/market/mc-market-notes/mc-market-notes.styles.ts
var McMarketNotesStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
  .note {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .head {
    display: flex;
    gap: 6px;
    align-items: baseline;
  }
  .icon[data-tone="heal"] {
    color: var(--mc-text-heal);
  }
  .icon[data-tone="cost"] {
    color: var(--mc-text-cost);
  }
  .detail {
    font-size: 13px;
    line-height: 1.45;
  }
`;
// src/components/market/mc-market-notes/McMarketNotes.ts
/**
* # Market notes
* The two notes under the receipt (units recorded, unspent units carry over): a mark, a title and a line each.
*
* @element mc-market-notes
* @prop model - `MarketNoteModel[]`.
*/
var McMarketNotes = class extends i$1 {
	static styles = [MarketTextStyles, McMarketNotesStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const notes = this.model;
		if (!notes) return A;
		return b`${notes.map((note) => b`<div class="note">
          <div class="head">
            <span class="row-title icon" data-tone=${note.tone} aria-hidden="true">${note.icon}</span
            ><span class="row-title">${note.title}</span>
          </div>
          <span class="body detail">${note.detail}</span>
        </div>`)}`;
	}
};
// src/components/market/mc-market-notes/mc-market-notes.ts
if (!customElements.get("mc-market-notes")) customElements.define("mc-market-notes", McMarketNotes);
// src/components/market/mc-market-prompt/mc-market-prompt.styles.ts
var McMarketPromptStyles = i`
  .box,
  .plain {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .box {
    padding: 18px;
  }
  .text {
    margin: 0;
    font-size: 14px;
    line-height: 1.4;
  }
`;
// src/components/market/mc-market-prompt/McMarketPrompt.ts
/**
* # Market printed line
* The rulebook's own sentence for the Market and the page it cites. By default a white box with the citation over the line; `intro`
* (a phone) is bare, with the citation under the line.
*
* @element mc-market-prompt
* @prop model - `MarketPromptModel`.
* @attr intro - Bare, the citation under the line.
*/
var McMarketPrompt = class extends i$1 {
	static styles = [
		MarketTextStyles,
		MarketBoxStyles,
		McMarketPromptStyles
	];
	static properties = {
		model: { attribute: false },
		intro: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.intro = false;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const cite = b`<span class="label cite">${m.citation}</span>`;
		return b`<div class="${this.intro ? "plain" : "box"}">
      ${this.intro ? A : cite}
      <p class="text">${m.text}</p>
      ${this.intro ? cite : A}
    </div>`;
	}
};
// src/components/market/mc-market-prompt/mc-market-prompt.ts
if (!customElements.get("mc-market-prompt")) customElements.define("mc-market-prompt", McMarketPrompt);
// src/components/market/mc-market-receipt/mc-market-receipt.styles.ts
var McMarketReceiptStyles = i`
  .head {
    padding-bottom: 8px;
    margin-bottom: 18px;
    border-bottom: 2px solid var(--mc-line-ink);
  }
  .heading {
    font-size: 26px;
  }
  .receipt {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 18px;
  }
  .title {
    font-size: 17px;
  }
  .line {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    font-size: 14px;
  }
  .what {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .meta {
    opacity: 0.55;
  }
  .amount {
    flex: none;
  }
  .kept {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 12px;
    margin-top: 4px;
    padding-top: 12px;
    border-top: 2px solid color-mix(in srgb, var(--mc-line-ink) 20%, transparent);
  }
  .kept-value {
    font-size: 24px;
  }
`;
// src/components/market/mc-market-receipt/McMarketReceipt.ts
/**
* # Market receipt
* "THIS VISIT": every line bought or in the cart (the hero, the card and the units it costs, with "(in cart)" on a line not yet bought),
* then what each seat keeps for later. With no `heading` it is the box alone (the phone's receipt sheet).
*
* @element mc-market-receipt
* @prop model - `MarketReceiptModel`.
*/
var McMarketReceipt = class extends i$1 {
	static styles = [
		MarketTextStyles,
		MarketBoxStyles,
		McMarketReceiptStyles
	];
	static properties = {
		model: { attribute: false },
		bare: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.bare = false;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`${this.bare ? A : b`<div class="head"><span class="display heading">${m.heading.toLocaleUpperCase()}</span></div>`}
      <div class="box receipt">
        <span class="row-title title">${m.title}</span>
        ${m.none ? b`<span class="body none">${m.none}</span>` : A}
        ${m.lines.map((line) => b`<div class="line">
              <span class="what"
                >${line.text}${line.inCart ? b` <span class="meta">${line.inCart}</span>` : A}</span
              >
              <span class="row-title amount">${line.amount}</span>
            </div>`)}
        <div class="kept">
          <span class="body">${m.keptLabel}</span>
          <span class="display kept-value">${m.kept}</span>
        </div>
      </div>`;
	}
};
// src/components/market/mc-market-receipt/mc-market-receipt.ts
if (!customElements.get("mc-market-receipt")) customElements.define("mc-market-receipt", McMarketReceipt);
// src/components/market/mc-market-sheet/mc-market-sheet.styles.ts
var McMarketSheetStyles = i`
  :host {
    position: absolute;
    inset: 0;
    z-index: 5;
  }
  .close {
    width: 100%;
    min-height: 52px;
  }
`;
// src/components/market/mc-market-sheet/McMarketSheet.ts
/**
* # Market receipt sheet
* The phone's receipt: a modal dialog over the screen with "This visit" and a Close button (`mc-dialog`: the box is a dialog named by
* its label, the page behind is inert while it is open, and a tap on the scrim or the Close button closes it).
*
* @element mc-market-sheet
* @prop model - `MarketSheetModel`.
* @fires mc-market - `{ type: "receipt", open: false }`.
*/
var McMarketSheet = class extends MarketElement {
	static styles = [MarketTextStyles, McMarketSheetStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	/** The dialog box, for the page's modal controller. */
	get dialog() {
		return this.renderRoot.querySelector("mc-dialog");
	}
	/** Close, the control focus goes to when the sheet opens. */
	get closeButton() {
		return this.renderRoot.querySelector(".close");
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-dialog
      .width=${460}
      .label=${m.label}
      @mc-dialog-dismiss=${(event) => {
			event.stopPropagation();
			this.emit({
				type: "receipt",
				open: false
			});
		}}
    >
      <mc-market-receipt bare .model=${m.receipt}></mc-market-receipt>
      <mc-button
        slot="footer"
        class="close"
        kind="secondary"
        data-stop="receipt-close"
        .label=${m.close}
        @mc-press=${(event) => {
			event.stopPropagation();
			this.emit({
				type: "receipt",
				open: false
			});
		}}
      ></mc-button>
    </mc-dialog>`;
	}
};
// src/components/market/mc-market-sheet/mc-market-sheet.ts
if (!customElements.get("mc-market-sheet")) customElements.define("mc-market-sheet", McMarketSheet);
// src/components/market/mc-market-cell/mc-market-cell.styles.ts
var McMarketCellStyles = i`
  :host {
    --thumb: 56px;
    position: relative;
    display: grid;
    grid-template-columns: var(--thumb) minmax(0, 1fr);
    grid-template-areas:
      "thumb head"
      "detail detail";
    column-gap: 12px;
    row-gap: 10px;
    align-items: start;
    padding: 14px;
    background: var(--mc-fill-card);
    border: 2px solid var(--mc-line-ink);
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
  :host([layout="phone"]) {
    --thumb: 60px;
    padding: 12px;
    grid-template-areas:
      "thumb head"
      "thumb detail";
    align-items: start;
  }
  :host([layout="phoneLandscape"]) {
    --thumb: 46px;
    padding: 10px;
    grid-template-areas:
      "thumb head"
      "thumb detail";
  }
  :host([layout="tabletPortrait"]) {
    --thumb: 60px;
  }
  :host([state="dim"]) {
    background: var(--mc-fill-paper);
    border-color: color-mix(in srgb, var(--mc-line-ink) 30%, transparent);
    cursor: default;
  }
  :host([state="dim"]) .head,
  :host([state="dim"]) .detail {
    opacity: 0.4;
  }
  :host([state="dim"]) mc-card-art {
    opacity: 0.45;
  }
  :host([state="inCart"]) {
    border: 4px solid var(--mc-line-caution);
    padding: 12px;
  }
  .thumb {
    grid-area: thumb;
    position: relative;
    width: var(--thumb);
    aspect-ratio: 63 / 88;
  }
  mc-card-art {
    width: 100%;
    height: 100%;
  }
  .price {
    position: absolute;
    left: -4px;
    bottom: -4px;
    min-width: calc(var(--thumb) / 2 + 8px);
    padding: 3px 4px;
    font-size: 18px;
    text-align: center;
    color: var(--mc-text-paper);
    background: var(--mc-fill-cost);
    border: 1px solid var(--mc-line-ink-on-hue);
  }
  :host([state="dim"]) .price {
    opacity: 0.55;
  }
  .head {
    grid-area: head;
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
    padding-right: 4px;
  }
  .kind {
    font-size: var(--mc-small-10);
  }
  .name {
    overflow-wrap: break-word;
  }
  .detail {
    grid-area: detail;
    margin: 0;
    white-space: pre-line;
  }
  .tag {
    position: absolute;
    top: -10px;
    right: 12px;
    padding: 3px 8px;
    font-weight: 800;
    font-size: var(--mc-small-10);
    letter-spacing: 1px;
    line-height: 1.3;
    color: var(--mc-text-paper);
    background: color-mix(in srgb, var(--mc-fill-ink) 60%, transparent);
  }
  :host([state="inCart"]) .tag {
    color: var(--mc-text-ink-on-hue);
    background: var(--mc-fill-caution);
    border: 1.5px solid var(--mc-line-ink-on-hue);
  }
  :host([layout="phone"]) .tag,
  :host([layout="phoneLandscape"]) .tag {
    top: 8px;
    right: 6px;
  }
  .legend {
    position: absolute;
    left: 8px;
    bottom: calc(100% + 4px);
    z-index: 2;
    display: flex;
    gap: 10px;
    padding: 4px 8px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    pointer-events: none;
  }
  .legend-item {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .legend .label {
    color: var(--mc-text-paper);
    opacity: 1;
  }
  /* The press is the whole control: its words are never the pointer's target (a real pointer on them did not press). */
  .head,
  .detail,
  .tag {
    pointer-events: none;
  }
`;
// src/components/market/mc-market-cell/McMarketCell.ts
/**
* # Market shelf card
* One card of the stall: its picture with the price stamped on its corner, its type, its name and its whole text, and a tag that says
* its state in words ("IN YOUR CART", "GROOT BOUGHT IT", "TIER FULL (4)", "NEED 2"). A tap adds it to the cart or takes it out; a card
* out of reach (too dear, taken, tier full) takes no tap but can still be read (a hold, or the route's Inspect). A card in the cart has
* a heavy yellow frame and says it is pressed (`aria-pressed`). The mouse over the picture opens the card hover popover.
*
* @element mc-market-cell
* @prop model - `MarketCellModel`.
* @attr layout - `MarketLayout`: a phone puts the text beside the picture, wider screens under it.
* @fires mc-pressed - `PressDetail` whose `action` is `{ type: "toggle", cardId, price }`, and for a hold `{ type: "inspect", cardId, note }`.
*/
var McMarketCell = class extends McPress {
	static styles = [MarketTextStyles, McMarketCellStyles];
	static properties = {
		...McPress.properties,
		model: { attribute: false },
		layout: {
			type: String,
			reflect: true
		},
		state: {
			type: String,
			reflect: true
		},
		legend: { attribute: false }
	};
	constructor() {
		super();
		this.model = null;
		this.layout = "wide";
		this.state = "live";
		this.legend = null;
		this.inspectWhenDisabled = true;
	}
	semantics() {
		return {
			role: "button",
			pressed: this.state === "inCart"
		};
	}
	willUpdate(changed) {
		if (!changed.has("model")) return;
		const m = this.model;
		const reach = m !== null && m.state !== "dim";
		this.stop = m?.stop ?? "";
		this.state = m?.state ?? "live";
		this.disabled = !reach;
		this.action = reach ? {
			type: "toggle",
			cardId: m.cardId,
			price: m.price
		} : null;
		this.holdAction = m ? {
			type: "inspect",
			cardId: m.cardId,
			note: m.tag ?? ""
		} : null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="thumb">
        <mc-card-art
          hover-only
          card-id=${m.cardId}
          .picture=${m.picture}
          ground="parchment"
          .frame=${1.5}
        ></mc-card-art>
        <span class="display price">${m.priceLabel}</span>
      </div>
      <div class="head">
        ${this.layout === "phoneLandscape" ? A : b`<span class="label kind">${m.kind}</span>`}
        <span class="row-title name">${m.name.toLocaleUpperCase()}</span>
      </div>
      ${m.detail ? b`<p class="body detail">${m.detail}</p>` : A}
      ${this.legend ? b`<div class="legend" aria-hidden="true">
              ${this.legend.items.map((item) => b`<span class="legend-item"
                    ><mc-glyph
                      .specs=${item.glyph.specs}
                      .height=${item.glyph.height}
                      .ground=${item.glyph.ground}
                      .openness=${1}
                      ?still=${item.glyph.still}
                    ></mc-glyph
                    ><span class="label">${item.text}</span></span
                  >`)}
            </div>` : A}
      ${m.tag ? b`<span class="tag">${m.tag.toLocaleUpperCase()}</span>` : A}`;
	}
};
// src/components/market/mc-market-cell/mc-market-cell.ts
if (!customElements.get("mc-market-cell")) customElements.define("mc-market-cell", McMarketCell);
// src/components/market/mc-market-stall/mc-market-stall.styles.ts
var McMarketStallStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 30px;
  }
  .tier {
    display: flex;
    flex-direction: column;
    gap: 22px;
  }
  .heading {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    padding-bottom: 6px;
    border-bottom: 3px solid var(--mc-line-ink);
    scroll-margin-top: 12px;
  }
  .units {
    font-size: 26px;
  }
  :host([layout="phoneLandscape"]) .units {
    font-size: 22px;
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(var(--columns, 2), minmax(0, 1fr));
    gap: 22px 16px;
    align-items: stretch;
  }
  :host([layout="phone"]) .tier,
  :host([layout="phoneLandscape"]) .tier {
    gap: 14px;
  }
  :host([layout="phone"]) .cards,
  :host([layout="phoneLandscape"]) .cards {
    gap: 12px;
  }
  .empty {
    margin: 0;
    font-size: 14px;
  }
  .end {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 18px;
    border: 3px dashed color-mix(in srgb, var(--mc-line-ink) 55%, transparent);
  }
  .end-title {
    font-size: 22px;
  }
  .end-note {
    font-size: 13px;
    opacity: 1;
  }
`;
// src/components/market/mc-market-stall/McMarketStall.ts
/**
* # Market stall
* The whole stall as one list of price tiers: each a "2 UNITS · 4 CARDS" heading over its rule and a grid of shelf cards (one column
* on a phone, two on a sideways phone or an upright tablet, two or three on a wide screen), then the dashed "END OF THE STALL" slot.
* Nothing is cut off: a cell is as tall as its card's whole text.
*
* @element mc-market-stall
* @prop model - `MarketStallModel`.
* @attr layout - `MarketLayout`.
* @attr columns - How many columns of cards.
*/
var McMarketStall = class extends MarketElement {
	static styles = [MarketTextStyles, McMarketStallStyles];
	static properties = {
		model: { attribute: false },
		layout: {
			type: String,
			reflect: true
		},
		columns: {
			type: Number,
			reflect: true
		},
		focusedStop: { type: String }
	};
	constructor() {
		super();
		this.model = null;
		this.layout = "wide";
		this.columns = 2;
		this.focusedStop = "";
	}
	/** The tier heading for `price`, to scroll to. */
	tierHeading(price) {
		return this.renderRoot.querySelector(`[data-tier="${price}"]`);
	}
	/** Where tier `price`'s last card ends (viewport pixels), or null: the jump keeps it above the action bar. */
	tierBottom(price) {
		const cards = this.tierHeading(price)?.parentElement?.querySelector(".cards");
		return cards ? cards.getBoundingClientRect().bottom : null;
	}
	/** The tiers' prices with the heading's offset from the top of this element, in order: what the chips light from. */
	tierOffsets() {
		const base = this.getBoundingClientRect().top;
		return [...this.renderRoot.querySelectorAll("[data-tier]")].map((heading) => ({
			price: Number(heading.dataset.tier),
			top: heading.getBoundingClientRect().top - base,
			first: heading.dataset.first ?? null
		}));
	}
	render() {
		const m = this.model;
		if (!m) return A;
		this.style.setProperty("--columns", String(this.columns));
		return b`${m.tiers.length === 0 ? b`<p class="body empty">${m.empty ?? ""}</p>` : c(m.tiers, (tier) => tier.price, (tier) => b`<section class="tier">
                  <div class="heading" data-tier=${tier.price} data-first=${tier.cards[0]?.cardId ?? ""}>
                    <span class="display units">${tier.heading}</span>
                    <span class="label count">${tier.count}</span>
                  </div>
                  <div class="cards">
                    ${c(tier.cards, (card) => card.cardId, (card) => b`<mc-market-cell
                          layout=${this.layout}
                          .legend=${card.stop === this.focusedStop ? m.legend : null}
                          .model=${card}
                        ></mc-market-cell>`)}
                  </div>
                </section>`)}
      <div class="end">
        <span class="display end-title">${m.end.title}</span>
        ${m.end.note ? b`<span class="body end-note">${m.end.note}</span>` : A}
      </div>`;
	}
};
// src/components/market/mc-market-stall/mc-market-stall.ts
if (!customElements.get("mc-market-stall")) customElements.define("mc-market-stall", McMarketStall);
// src/views/market/mc-market-page/tier-scroll.ts
/**
* Where a "jump to price" scrolls the stall to. The stall's scrollport ends at the action bar, so a tier's cards are on screen exactly
* when they end above the scrollport's bottom. The heading goes to the top (with a little air) when the whole tier fits; a tier taller
* than the scrollport cannot show its heading and its last card together, so its cards are brought up to end at the scrollport's
* bottom instead (the heading is above, and the chip says which tier it is).
*
* All positions are in the same space (the page's viewport pixels): `headingTop` and `tierBottom` of the tier, `portTop` and
* `portHeight` of the scrollport. Returns the scroll change to apply (positive scrolls down).
*/
function tierScrollDelta(input) {
	const air = input.air ?? 12;
	const toHeading = input.headingTop - input.portTop - air;
	const portBottom = input.portTop + input.portHeight;
	if (input.tierBottom - toHeading <= portBottom) return toHeading;
	return input.tierBottom - portBottom;
}
// src/views/market/mc-market-page/mc-market-page.styles.ts
/**
* The page. One tree, four arrangements by `layout`: wide (art | wallets, chips and the list | This visit), an upright tablet (art and
* the printed line across the top, then the pinned header over the list), a phone (the header pinned over one scrolling column that
* opens with the intro) and a phone held sideways (a left pane of wallets and chips beside the list). A part a layout does not use is
* `display: none`, so it is neither drawn nor a focus stop. Layout is flow and grid; the lists scroll natively.
*/
var McMarketPageStyles = i`
  :host {
    --gutter: 24px;
    display: block;
    width: 100%;
    height: 100%;
  }
  :host([layout="phone"]),
  :host([layout="phoneLandscape"]) {
    --gutter: 16px;
  }
  .main {
    flex: 1 1 0;
    min-height: 0;
    display: grid;
    grid-template-columns: 22% minmax(0, 1fr) 25%;
    gap: 32px;
    padding: 24px var(--gutter) 20px;
  }
  :host([layout="wide"]:not([desktop])) .main {
    grid-template-columns: 26% minmax(0, 1fr) 28%;
  }
  .left {
    display: grid;
    grid-template-rows: auto minmax(60px, 1fr) auto;
    gap: 16px;
    min-height: 0;
  }
  .stamp {
    justify-self: start;
  }
  .art {
    min-height: 0;
    position: relative;
    border: 2px solid var(--mc-line-ink);
    background: var(--mc-fill-parchment);
    overflow: hidden;
  }
  .art mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .art-note {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    padding: 12px;
    text-align: center;
    font-weight: 800;
    font-size: var(--mc-small-11);
    letter-spacing: 1px;
    opacity: 0.6;
  }
  .mid {
    flex: 1 1 0;
    display: flex;
    flex-direction: column;
    gap: 22px;
    min-width: 0;
    min-height: 0;
  }
  .shelf {
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    padding-right: 6px;
  }
  .right {
    min-width: 0;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    display: flex;
    flex-direction: column;
    gap: 24px;
  }
  .intro {
    display: none;
  }
  .notice {
    flex: none;
    margin: 0;
    padding: 8px var(--gutter);
    font-weight: 800;
    font-size: var(--mc-small-12);
    color: var(--mc-text-red);
    background: var(--mc-fill-paper);
  }
  /* An upright tablet: the art and the line across the top, then the header over the list. */
  :host([layout="tabletPortrait"]) .main {
    display: flex;
    flex-direction: column;
    gap: 22px;
  }
  :host([layout="tabletPortrait"]) .left {
    grid-template-columns: 27% minmax(0, 1fr);
    grid-template-rows: auto auto;
    grid-template-areas:
      "art stamp"
      "art prompt";
    column-gap: 20px;
    row-gap: 12px;
    flex: none;
  }
  :host([layout="tabletPortrait"]) .stamp {
    grid-area: stamp;
  }
  :host([layout="tabletPortrait"]) .art {
    grid-area: art;
  }
  :host([layout="tabletPortrait"]) .prompt {
    grid-area: prompt;
  }
  :host([layout="tabletPortrait"]) .right,
  :host([layout="phone"]) .left,
  :host([layout="phone"]) .right,
  :host([layout="phoneLandscape"]) .left,
  :host([layout="phoneLandscape"]) .right {
    display: none;
  }
  /* A phone: the header pinned over one scrolling column that opens with the intro. */
  :host([layout="phone"]) .main {
    display: flex;
    flex-direction: column;
    padding: 14px var(--gutter) 0;
    gap: 0;
  }
  :host([layout="phone"]) .mid {
    gap: 20px;
  }
  :host([layout="phone"]) .intro {
    display: flex;
    gap: 16px;
    margin-bottom: 28px;
  }
  :host([layout="phone"]) .intro .art.small {
    flex: none;
    width: 84px;
    min-height: 110px;
  }
  .intro-text {
    display: flex;
    flex-direction: column;
    gap: 10px;
    align-items: flex-start;
    min-width: 0;
  }
  /* A phone on its side: wallets and chips in a left pane, the tiers in two columns beside it. */
  :host([layout="phoneLandscape"]) .main {
    grid-template-columns: minmax(220px, 280px) minmax(0, 1fr);
    gap: 0;
    padding: 0;
  }
  :host([layout="phoneLandscape"]) .mid {
    display: contents;
  }
  :host([layout="phoneLandscape"]) mc-market-header {
    grid-column: 1;
  }
  :host([layout="phoneLandscape"]) .shelf {
    grid-column: 2;
    padding: 14px var(--gutter) 14px 16px;
  }
`;
// src/views/market/mc-market-page/mc-market-page.ts
/**
* # Campaign Market (page)
* The whole screen as one element that only composes: the faded box art, the ink top bar, then by layout either art | wallets, chips
* and the stall | This visit (wide), or the pinned wallets and chips over the one scrolling stall (a phone, an upright tablet), and the
* ink bar with the cart and Done. The tier at the top of the list lights its price chip (the page's own view state); a chip, the
* shoulder buttons and the page keys scroll the stall through `jumpTo`, `stepTier` and `scroller`. The receipt is a modal sheet.
*
* @element mc-market-page
* @prop model - `MarketPageModel`.
* @attr layout - Set from the model.
* @attr desktop - Set from the model.
* @fires mc-market - `MarketEvent`, from any part.
*/
var McMarketPage = class extends i$1 {
	static styles = [ThemeStyles, McMarketPageStyles];
	static properties = {
		model: { attribute: false },
		layout: {
			type: String,
			reflect: true
		},
		desktop: {
			type: Boolean,
			reflect: true
		},
		activePrice: { state: true },
		focusedStop: { type: String }
	};
	/** The tier the shoulder buttons last jumped to; cleared by a scroll of the player's own. */
	#stepped = null;
	#programmatic = false;
	#relay = new FeatureRelay(this, MARKET_FEATURE);
	/** The receipt sheet is a modal over the page: dialog semantics, the frame's parts inert behind it, focus in and back, Escape. */
	#modal = new ModalController(this, {
		open: () => this.model?.shelf?.sheet != null,
		dialog: () => this.renderRoot.querySelector("mc-market-sheet")?.dialog ?? null,
		label: () => this.model?.shelf?.sheet?.label ?? "",
		background: () => this.renderRoot.querySelector("mc-campaign-page")?.background ?? [],
		dismiss: () => this.#relay.say({
			type: "receipt",
			open: false
		}),
		returnFocus: () => this.renderRoot.querySelector("mc-market-bar")?.receiptButton ?? null,
		focusIn: () => this.renderRoot.querySelector("mc-market-sheet")?.closeButton ?? null
	});
	constructor() {
		super();
		this.model = null;
		this.layout = "wide";
		this.desktop = false;
		this.focusedStop = "";
		this.activePrice = null;
	}
	get scroller() {
		return this.renderRoot.querySelector(".shelf");
	}
	/** The scroller that holds `control`: the stall's, the receipt column's or the sideways phone's left pane. */
	scrollerFor(control) {
		const own = [
			"mc-market-header",
			".shelf",
			".right"
		].map((selector) => this.renderRoot.querySelector(selector)).filter((scroller) => scroller !== null && scroller.scrollHeight > scroller.clientHeight);
		return scrollerHolding(control, own) ?? this.scroller;
	}
	get #stall() {
		return this.renderRoot.querySelector("mc-market-stall");
	}
	/** Scrolls the stall to `price`'s tier: its heading at the top, or, for a tier taller than the list, its cards ending above the bar (`tier-scroll.ts`). Returns the tier's first card, or null. */
	jumpTo(price) {
		const stall = this.#stall;
		const shelf = this.scroller;
		const heading = stall?.tierHeading(price);
		if (!stall || !shelf || !heading) return null;
		this.#programmatic = true;
		const port = shelf.getBoundingClientRect();
		const headingTop = heading.getBoundingClientRect().top;
		shelf.scrollTop += tierScrollDelta({
			headingTop,
			tierBottom: stall.tierBottom(price) ?? headingTop,
			portTop: port.top,
			portHeight: port.height
		});
		this.activePrice = price;
		setTimeout(() => this.#programmatic = false, 80);
		return heading.dataset.first || null;
	}
	/** LB / RB: the previous or next price tier. Returns the focus key of its first card (`cart:<id>`), or null. */
	stepTier(direction, fresh) {
		const tiers = this.#stall?.tierOffsets() ?? [];
		if (tiers.length === 0) return null;
		const from = this.#stepped ?? this.activePrice ?? tiers[0].price;
		const at = Math.max(0, tiers.findIndex((tier) => tier.price === from));
		const next = fresh ? tiers[0] : tiers[Math.min(tiers.length - 1, Math.max(0, at + direction))];
		this.jumpTo(next.price);
		this.#stepped = next.price;
		return next.first ? `cart:${next.first}` : null;
	}
	updated() {
		if (this.model?.shelf?.sheet) {
			const frame = this.renderRoot.querySelector("mc-campaign-page");
			const sheet = this.renderRoot.querySelector("mc-market-sheet");
			Promise.all([frame?.updateComplete, sheet?.updateComplete]).then(() => this.#modal.sync());
		}
	}
	willUpdate(changed) {
		if (!changed.has("model")) return;
		this.layout = this.model?.layout ?? "wide";
		this.desktop = this.model?.desktop ?? false;
		const prices = this.model?.shelf?.header.chips.filter((chip) => chip.enabled).map((chip) => chip.price) ?? [];
		if (this.activePrice === null || !prices.includes(this.activePrice)) this.activePrice = prices[0] ?? null;
	}
	/** Lights the chip of the tier at the top of the list (the last heading at or above the list's top). */
	#onScroll = () => {
		if (!this.#programmatic) this.#stepped = null;
		const stall = this.#stall;
		const shelf = this.scroller;
		if (!stall || !shelf) return;
		const line = shelf.getBoundingClientRect().top + 40;
		const base = stall.getBoundingClientRect().top;
		let active = null;
		for (const tier of stall.tierOffsets()) if (base + tier.top <= line) active = tier.price;
		else break;
		active ??= stall.tierOffsets()[0]?.price ?? null;
		if (active !== this.activePrice) this.activePrice = active;
	};
	#art(model, note) {
		return model.stallArt ? b`<mc-picture-tile
          .picture=${{
			...model.stallArt,
			cover: {
				x: .5,
				y: .2,
				centered: true
			}
		}}
          .frame=${2}
        ></mc-picture-tile>` : note ? b`<div class="art-note">${model.stallArtNote}</div>` : A;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const bar = m.topBar;
		const shelf = m.shelf;
		const header = shelf ? {
			...shelf.header,
			chips: shelf.header.chips.map((chip) => ({
				...chip,
				active: chip.price === this.activePrice
			}))
		} : null;
		return b`<mc-campaign-page
      .art=${m.art}
      .heading=${bar.title}
      .right=${bar.right}
      .backLabel=${bar.backLabel}
      .backName=${bar.backName}
      .backGlyph=${bar.backGlyph}
      ?compact=${m.layout === "phone" || m.layout === "phoneLandscape"}
      @mc-campaign-back=${(event) => {
			event.stopPropagation();
			this.#relay.say({ type: "back" });
		}}
    >
      ${m.layout === "phoneLandscape" ? b`<mc-stamp slot="end" tone="heal" .label=${m.stamp.label}></mc-stamp>` : A}
      ${shelf && header ? b`<div class="main">
                <aside class="left">
                  <mc-stamp class="stamp" tone="heal" .label=${m.stamp.label}></mc-stamp>
                  <div class="art">${this.#art(m, true)}</div>
                  <mc-market-prompt class="prompt" .model=${shelf.prompt}></mc-market-prompt>
                </aside>
                <div class="mid">
                  <mc-market-header layout=${m.layout} .model=${header}></mc-market-header>
                  <div class="shelf" @scroll=${this.#onScroll}>
                    <div class="intro">
                      <div class="art small">${this.#art(m, false)}</div>
                      <div class="intro-text">
                        <mc-stamp tone="heal" .label=${m.stamp.label}></mc-stamp>
                        <mc-market-prompt intro .model=${shelf.prompt}></mc-market-prompt>
                      </div>
                    </div>
                    <mc-market-stall
                      layout=${m.layout}
                      .columns=${m.columns}
                      .focusedStop=${this.focusedStop}
                      .model=${shelf.stall}
                    ></mc-market-stall>
                  </div>
                </div>
                <aside class="right">
                  <mc-market-receipt .model=${shelf.receipt}></mc-market-receipt>
                  <mc-market-notes .model=${shelf.notes}></mc-market-notes>
                </aside>
              </div>
              ${shelf.notice ? b`<p class="notice" role="alert">${shelf.notice}</p>` : A}
              <mc-market-bar slot="actions" layout=${m.layout} .model=${shelf.bar}></mc-market-bar>
              ${shelf.sheet ? b`<mc-market-sheet slot="overlay" .model=${shelf.sheet}></mc-market-sheet>` : A}` : b`<mc-campaign-status
              kind=${m.retry ? "error" : "loading"}
              .message=${m.status ?? ""}
              .retryLabel=${m.retry ?? ""}
              @mc-campaign-retry=${(event) => {
			event.stopPropagation();
			this.#relay.say({ type: "retry" });
		}}
            ></mc-campaign-status>`}
    </mc-campaign-page>`;
	}
};
if (!customElements.get("mc-market-page")) customElements.define("mc-market-page", McMarketPage);
// src/scenes/campaign/market/catalog.ts
var cardOf = (id) => campaignCardsById().get(id);
/**
* The Market-priced catalog: the build's cards plus the open run's own copies of any custom pack it carries (#978), never an
* installed pack the run doesn't carry, so checkout only ever submits cards the campaign's choice draws from the run's pool
* (`CampaignService`'s `#depsFor`). Kept until another run's packs are open (`unitCost` never changes).
*/
var catalogOf = null;
function marketCatalog() {
	const runPacks = openRunPacksNow();
	if (catalogOf?.runPacks !== runPacks) {
		const cards = marketCatalogOf(poolWithRunPacks(POOL_CARDS, runPacks));
		catalogOf = {
			runPacks,
			cards,
			prices: [...new Set(cards.map((card) => card.unitCost ?? 0))].sort((a, b) => a - b)
		};
	}
	return catalogOf;
}
/** A campaign log's numeric field, read the same defensive way `campaign-market-model.ts`'s own `numberField` does. */
var numberField = (value) => value?.kind === "number" ? value.value : 0;
var layoutOf = (formFactor) => formFactor === "phone" || formFactor === "phoneLandscape" || formFactor === "tabletPortrait" ? formFactor : "wide";
// src/scenes/campaign/market/flow.ts
/** A checkout whose compose was superseded (a newer request, or the visit ended): not a failure to tell the player about. */
var StaleCheckout = class extends Error {};
var MarketFlow = class {
	state;
	draw;
	host;
	constructor(state, draw, host) {
		this.state = state;
		this.draw = draw;
		this.host = host;
	}
	/** Loads the run, then composes it. A failure shows Retry (and Back); it never leaves the screen blank. */
	async load() {
		const state = this.state;
		state.status = "loading";
		state.busy = false;
		this.draw();
		const outcome = await this.host.load("run", async () => {
			const service = campaignService();
			const record = await service.load(state.data.runId);
			return {
				record,
				nodeIds: record ? service.definitionFor(record).graph.nodes.map((node) => node.id) : []
			};
		});
		if (outcome.status === "stale") return;
		if (outcome.status === "error") return this.fail();
		const { record, nodeIds } = outcome.value;
		if (!record) {
			await this.host.leave("saga");
			return;
		}
		state.record = record;
		state.nodeIds = nodeIds;
		this.draw();
		await this.compose();
	}
	/** The hand-over to Briefing; a refusal says so and keeps what was composed. */
	async #handOver() {
		const state = this.state;
		state.busy = false;
		if (await this.host.leave("briefing")) return;
		state.status = "error";
		this.draw();
	}
	/** Retry after a failure: only the hand-over if the composition is committed, else where it stopped, the load or the compose. */
	retry() {
		if (this.state.composed) return this.#handOver();
		return this.state.record ? this.compose() : this.load();
	}
	fail() {
		this.state.status = "error";
		this.state.busy = false;
		this.draw();
	}
	/** The first compose of a visit, over the answers brought in. */
	async compose() {
		const state = this.state;
		state.busy = true;
		state.status = "loading";
		this.draw();
		const outcome = await this.#compose(state.answers);
		if (outcome.status === "stale") return;
		state.busy = false;
		if (outcome.status === "error") return this.fail();
		await this.#adopt(state.answers, outcome.value);
	}
	#compose(answers) {
		const record = this.state.record;
		return this.host.load("compose", () => campaignService().compose(record, answers));
	}
	/**
	* Makes a compose's answer the state: the next Market ask, or the hand-over to Briefing. `carry` is the cart left after the ask that
	* was just answered, and `seat` the seat that ask belonged to: the leftover belongs to that seat only, so a new seat's ask starts
	* from an empty basket and never inherits it. Answers "stays" (the next Market ask is up), "left" or "refused" (the hand-over was).
	*/
	async #adopt(answers, result, carry) {
		const state = this.state;
		state.answers = [...answers];
		if (result.kind === "done") {
			state.record = result.record;
			state.composed = true;
			state.pending = null;
			await this.#handOver();
			return "left";
		}
		if (!isMarketPendingChoice(result.choice, cardOf)) {
			state.pending = null;
			return await this.host.leave("briefing") ? "left" : "refused";
		}
		state.pending = result.choice;
		this.syncSeat();
		if (carry && result.choice.seatNumber === carry.seat) state.cart = [...carry.cart];
		state.status = "ready";
		this.draw();
		return "stays";
	}
	/** Adds or removes `cardId` from the active seat's cart: never talks to the runner. */
	toggleCart(cardId, price) {
		const state = this.state;
		if (state.busy || state.receiptOpen) return;
		state.notice = null;
		if (state.cart.some((item) => item.cardId === cardId)) state.cart = state.cart.filter((item) => item.cardId !== cardId);
		else {
			const seatNumber = state.pending?.seatNumber ?? null;
			const seat = state.record?.seats.find((candidate) => candidate.seatNumber === seatNumber);
			const remaining = numberField(seat?.fields.units) - this.spentThisVisit(seatNumber);
			if (!canAddToCart(price, state.cart, remaining)) return;
			state.cart = [...state.cart, {
				cardId,
				price
			}];
		}
		this.draw();
	}
	/** Units the active seat has already spent this visit via committed answers (not the cart). */
	spentThisVisit(seatNumber) {
		if (seatNumber === null) return 0;
		let spent = 0;
		for (const answer of this.state.answers) {
			if (answer.seatNumber !== seatNumber || !answer.slot.startsWith("market-") || answer.picked.length === 0) continue;
			const card = campaignCardsById().get(answer.picked[0]);
			if (card?.unitCost !== void 0) spent += card.unitCost;
		}
		return spent;
	}
	/**
	* Turns the active seat's cart into engine answers, one ask at a time: for each of the runner's own asks, a cart card of that price
	* if one remains (taken out of the cart), or a decline. Loops until the runner moves off this seat or the issue is done.
	*/
	async checkout() {
		const state = this.state;
		if (state.busy || state.receiptOpen) return;
		const seatNumber = state.pending?.seatNumber ?? null;
		state.notice = null;
		for (;;) {
			const pending = state.pending;
			if (!pending || pending.seatNumber !== seatNumber || !isMarketPendingChoice(pending, cardOf)) break;
			if (!await this.#askOnce(pending)) return;
		}
		this.syncSeat();
		this.draw();
	}
	/**
	* One ask as one transaction (`runTransaction`). The step stages its answer and composes with it; `proceed` makes the result the
	* state (the answers, the next ask and the cart move together; a hand-over to Briefing is awaited and may be refused); a refused
	* hand-over or a failed compose puts back what the ask found. Returns whether the checkout may go on.
	*/
	async #askOnce(pending) {
		const state = this.state;
		const before = {
			answers: state.answers,
			pending,
			cart: state.cart
		};
		const seat = pending.seatNumber;
		const step$1 = answerMarketAsk(pending, before.cart);
		const staged = [...before.answers, step$1.answer];
		state.busy = true;
		this.draw();
		let composed = null;
		const adopted = { value: "refused" };
		const result = await runTransaction({
			steps: [step({
				name: "compose",
				apply: async () => {
					const outcome = await this.#compose(staged);
					if (outcome.status === "stale") throw new StaleCheckout();
					if (outcome.status === "error") throw outcome.error;
					composed = outcome.value;
					return null;
				},
				compensate: () => void 0
			})],
			proceed: async () => {
				state.busy = false;
				adopted.value = await this.#adopt(staged, composed, {
					cart: step$1.remainingCart,
					seat
				});
				return adopted.value !== "refused";
			},
			visit: () => this.host.alive()
		});
		state.busy = false;
		if (result.status === "refused") {
			state.answers = before.answers;
			state.pending = before.pending;
			state.cart = before.cart;
			state.notice = t("market.checkoutFailed");
			this.draw();
			return false;
		}
		if (result.status === "failed") {
			if (!(result.error instanceof StaleCheckout)) {
				state.notice = t("market.checkoutFailed");
				this.draw();
			}
			return false;
		}
		return result.status === "committed" && adopted.value === "stays";
	}
	/** A new active seat always starts from an empty basket. */
	syncSeat() {
		const seat = this.state.pending?.seatNumber ?? null;
		if (seat === null || this.state.cartSeatNumber === seat) return;
		this.state.cart = [];
		this.state.cartSeatNumber = seat;
	}
};
// src/scenes/campaign/market/page-model.ts
/** The seat whose cart this is: the runner's own pending ask names it. */
var heroNameOf = (state, seatNumber) => {
	const seat = state.record?.seats.find((candidate) => candidate.seatNumber === seatNumber);
	const identity = seat ? campaignCardsById().get(seat.identityCardId) : void 0;
	return identity ? cardDisplayName(identity) : t("market.seatFallback", { number: seatNumber });
};
/** The shelf view for the inputs it is built from (not built again for a resize or a language change). */
function viewOf(state) {
	const { record, pending } = state;
	if (!record || !pending) return null;
	const key = [
		pending.seatNumber,
		pending.slot,
		state.answers.length,
		state.cart.map((item) => item.cardId).join(","),
		marketCatalog().cards.length
	].join("|");
	if (state.view?.key === key) return state.view.value;
	const value = marketViewOf(record.seats, pending, state.answers, state.cart, marketCatalog().cards, cardOf, (seatNumber) => heroNameOf(state, seatNumber), marketCatalog().cards.length);
	state.view = {
		key,
		value
	};
	return value;
}
/** The issue whose victory paid for this visit: the Market is composed as the *next* issue's first setup instruction, so it is one behind. */
function afterIssueOf(state) {
	const composing = state.nodeIds.indexOf(state.record?.position.nextNodeId ?? "");
	const number = Math.max(1, composing);
	return {
		number,
		previousNodeId: state.nodeIds[number - 1] ?? null
	};
}
function cellOf(card, leases, stop) {
	const { state } = card;
	const tag = state.kind === "inCart" ? t("market.tag.inCart") : state.kind === "taken" ? t("market.tag.taken", { hero: state.heroName }) : state.kind === "capped" ? t("market.tag.capped") : state.kind === "unaffordable" ? t("market.tag.need", { need: state.need }) : null;
	return {
		cardId: card.cardId,
		stop,
		picture: cardPicture(leases, card.cardId, t("inspect.noScan")),
		price: card.price,
		priceLabel: `${card.price}U`,
		kind: card.kindLabel,
		name: card.name,
		detail: card.detail,
		tag,
		state: state.kind === "live" ? "live" : state.kind === "inCart" ? "inCart" : "dim"
	};
}
function stallOf(view, state, leases, layout, legend) {
	const tiers = marketTiersOf(view.shelf, state.onlyAffordable);
	return {
		legend,
		tiers: tiers.map((tier) => ({
			price: tier.price,
			heading: tPlural("market.units", tier.price).toLocaleUpperCase(),
			count: tPlural("market.cards", tier.cards.length).toLocaleUpperCase(),
			cards: tier.cards.map((card) => cellOf(card, leases, `cart:${card.cardId}`))
		})),
		empty: tiers.length === 0 ? t("market.nothingAffordable") : null,
		end: {
			title: t("market.end", { count: view.shelf.length }).toLocaleUpperCase(),
			note: layout === "wide" ? null : t("market.carryOver")
		}
	};
}
function headerOf(view, state, layout) {
	const tiers = marketTiersOf(view.shelf, state.onlyAffordable);
	return {
		wallets: view.wallets.map((wallet) => ({
			name: wallet.heroName,
			balance: `${wallet.before} → ${wallet.after}U`,
			active: wallet.active
		})),
		chips: marketCatalog().prices.map((price) => ({
			price,
			label: `${price}U`,
			stop: `price:${price}`,
			enabled: tiers.some((tier) => tier.price === price),
			active: false
		})),
		afford: {
			label: t("market.afford"),
			checked: state.onlyAffordable
		},
		lead: layout === "phone" ? t("market.price") : t("market.onShelf"),
		hint: t("market.scrollHint"),
		jumpLabel: t("market.jump")
	};
}
function receiptOf(view) {
	return {
		heading: t("market.thisVisit"),
		title: t("market.receipt"),
		none: view.receipt.length === 0 ? t("market.nothingInCart") : null,
		lines: view.receipt.map((line) => ({
			text: `${line.heroName} · ${line.cardName}`,
			amount: `−${line.price}U`,
			inCart: line.inCart ? t("market.inCartParen") : null
		})),
		keptLabel: t("market.kept"),
		kept: view.leftoverBySeat.map((seat) => `${seat.units}U`).join(" · ")
	};
}
function barOf(view, state, layout, glyph) {
	const cart = state.cart;
	const total = cartTotalOf(cart);
	const small = layout === "phone" || layout === "phoneLandscape";
	const activeName = view.wallets.find((wallet) => wallet.active)?.heroName ?? "";
	const kept = view.leftoverBySeat.map((seat) => `${seat.units}U`).join(" · ");
	return {
		cartLabel: small ? t("market.cart") : t("market.cartOf", { hero: activeName }).toLocaleUpperCase(),
		summary: (cart.length === 0 ? t("market.empty") : tPlural("market.cartSummary", cart.length, { total })).toLocaleUpperCase(),
		spelled: layout === "tabletPortrait" ? {
			lines: cart.length === 0 ? t("market.nothingYet") : cart.map((item) => `${cardOf(item.cardId)?.name ?? item.cardId} −${item.price}U`).join(" · "),
			keptLabel: t("market.keptForLater"),
			kept
		} : null,
		done: t("market.done"),
		receipt: t("market.receiptButton"),
		busy: state.busy,
		glyph
	};
}
function shelfOf(state, view, leases, layout, glyph, legend) {
	return {
		header: headerOf(view, state, layout),
		stall: stallOf(view, state, leases, layout, legend),
		prompt: {
			citation: `${t("market.theMarket")} · ${view.citation}`,
			text: view.promptText
		},
		receipt: receiptOf(view),
		notes: [{
			icon: "✓",
			tone: "heal",
			title: t("market.note.recorded"),
			detail: t("market.note.recordedDetail")
		}, {
			icon: "→",
			tone: "cost",
			title: t("market.note.carry"),
			detail: t("market.note.carryDetail")
		}],
		bar: barOf(view, state, layout, glyph),
		notice: state.notice,
		sheet: state.receiptOpen ? {
			label: t("market.thisVisit"),
			receipt: receiptOf(view),
			close: t("market.close")
		} : null
	};
}
function marketPageModelOf(input) {
	const { scene, state, leases, glyphs } = input;
	const frame = campaignFrame(scene);
	const layout = layoutOf(frame.formFactor);
	const desktop = frame.formFactor === "desktop";
	const { number } = afterIssueOf(state);
	const record = state.record;
	const view = viewOf(state);
	const art = record ? storyFor(record.campaignId)?.marketArt : void 0;
	const finale = record ? CAMPAIGN_RECORDS[record.campaignId]?.scenarioIds.at(-1) : void 0;
	const inner = frame.width - frame.gutter * 2 - 64;
	const columns = layout === "phone" ? 1 : layout === "wide" && desktop && inner * .53 >= 640 ? 3 : 2;
	const error = state.status === "error";
	return {
		layout,
		desktop,
		columns,
		topBar: {
			backLabel: frame.phone ? "◂" : t("market.back", { number }),
			backName: t("market.back", { number }).replace(/^◂\s*/, ""),
			title: t("market.title"),
			right: layout === "phoneLandscape" ? "" : t("market.after", { number }),
			backGlyph: glyphs.back
		},
		art: record && appSession().settings.fadedCampaignArt ? sourcePicture(leases, campaignCoverPicture(record.campaignId) ?? (finale ? villainPicture(finale) : null), {
			x: .5,
			y: .2
		}) : null,
		stallArt: record && art ? sourcePicture(leases, artboardPicture(record.campaignId, art.name), {
			x: .5,
			y: .2,
			centered: true
		}) : null,
		stallArtNote: t("market.panelArt"),
		stamp: { label: t("market.won", { number }) },
		status: view && !error ? null : error ? t("market.error") : t("market.composing"),
		retry: error ? t("market.retry") : null,
		shelf: view && !error ? shelfOf(state, view, leases, layout, glyphs.done, legendOf(state, glyphs)) : null
	};
}
/** What A, Y and B do over a focused card, while a keyboard or pad is in use (no glyph: touch only, nothing is drawn). */
function legendOf(state, glyphs) {
	if (!glyphs.add || !glyphs.inspect || !glyphs.cancel) return null;
	return { items: [
		{
			glyph: glyphs.add,
			text: t("market.legend.add")
		},
		{
			glyph: glyphs.inspect,
			text: t("market.legend.inspect")
		},
		{
			glyph: glyphs.cancel,
			text: state.cart.length > 0 ? t("market.legend.clear") : t("market.legend.back")
		}
	] };
}
// src/scenes/campaign/market/state.ts
function newMarketState(data) {
	return {
		data,
		record: null,
		nodeIds: [],
		answers: data.answers ? [...data.answers] : [],
		pending: null,
		busy: false,
		cart: [],
		cartSeatNumber: null,
		onlyAffordable: false,
		receiptOpen: false,
		composed: false,
		notice: null,
		status: "loading",
		view: null
	};
}
// src/scenes/campaign/market.ts
/**
* The Market: reached from Briefing (`briefing.ts`) whenever the between-games composer hits a Market-shaped pending choice
* (`view/campaign-market-model.ts`'s `isMarketPendingChoice`): the "spend units to add a card from The Market" step MC16 p. 5 prints,
* wherever a later campaign's own currency-priced choice lands in its graph. Nothing here reads `campaignId`: the redirect out of
* Briefing and everything this screen draws is driven by the shape of the choice the engine actually asked.
*
* The whole screen is one page element over the canvas (`views/market/mc-market-page`): it composes the Market's elements
* (`components/market/`), takes one typed model and raises one typed event, `mc-market` (`components/market/market.types.ts`). This
* scene is the thin owner: the shared campaign host (`shared/campaign-host.ts`), Inspect, the model (`market/page-model.ts`), the
* conversation with the campaign service (`market/flow.ts`) and navigation. How the visit bounces between Briefing and this screen,
* and how a cart is checked out, is in `market/flow.ts`.
*
* Layouts (#175, the owner's mockups of 2026-10-16): phone (wallets and chips pinned, one scrolling column), phone held sideways
* (wallets and chips in a left pane, the tiers in two columns), an upright tablet (art and the printed line across the top, then
* the pinned header over a two-column list) and a tablet on its side or desktop (art | wallets, chips and the list | This visit).
*/
var CampaignMarketScene = class extends __webpack_exports__default.Scene {
	#state = newMarketState({
		runId: "",
		answers: []
	});
	#flow;
	#hints = null;
	#host = new CampaignHost(this, {
		tag: "mc-market-page",
		ready: () => this.#hints !== null,
		paint: (page, leases) => {
			page.model = marketPageModelOf({
				scene: this,
				state: this.#state,
				leases,
				glyphs: {
					back: this.#hints.glyph("back"),
					done: this.#hints.glyph("open"),
					add: this.#hints.glyph("activate"),
					inspect: this.#hints.glyph("inspect"),
					cancel: this.#hints.glyph("cancel")
				}
			});
		},
		arrange: (keys) => this.#state.receiptOpen ? keys.filter((key) => key === "receipt-close") : keys,
		hoverBlocked: () => this.#state.receiptOpen,
		route: () => ({
			onCancel: () => this.#cancel(),
			blocked: () => this.scene.isActive(SCENES.inspect),
			onPage: (direction) => this.#scrollBy(direction * (this.#scrollerNow()?.clientHeight ?? 0) * .85),
			onHomeEnd: (edge) => {
				const scroller = this.#scrollerNow();
				if (scroller) scroller.scrollTop = edge === "home" ? 0 : scroller.scrollHeight;
			},
			onTab: (direction) => this.#stepTier(direction),
			onToggle: () => this.#toggleAffordable(),
			onPause: () => this.#state.receiptOpen ? this.#setReceipt(false) : void this.#flow.checkout(),
			onScroll: (_dx, dy) => this.#scrollBy(dy),
			onFocusChange: (key) => {
				if (this.#host.alive) this.#host.element.focusedStop = key ?? "";
			}
		})
	});
	constructor() {
		super(SCENES.campaignMarket);
	}
	init(data) {
		this.#state = newMarketState(data);
	}
	create() {
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		const host = this.#host;
		host.open();
		this.#hints = new BriefingHints(this, () => host.draw());
		host.own(() => {
			this.#hints?.dispose();
			this.#hints = null;
		});
		host.element.addEventListener(MARKET_EVENT, (event) => this.#heard(event.detail));
		const scope = host.scope();
		this.#flow = new MarketFlow(this.#state, () => scope.draw(), {
			load: (key, run) => scope.load(key, run),
			leave: (to) => this.#leaveTo(to, scope),
			alive: () => !scope.signal.aborted
		});
		this.#flow.load();
		fadeScreenIn(this);
	}
	/** What the page said (a tap, or the focus route's click on a stop). */
	#heard(detail) {
		switch (detail.type) {
			case "back": return this.#back();
			case "retry":
				this.#flow.retry();
				return;
			case "toggle": return this.#flow.toggleCart(detail.cardId, detail.price);
			case "jump":
				if (this.#state.receiptOpen) return;
				this.#host.element.jumpTo(detail.price);
				return;
			case "affordable": return this.#toggleAffordable();
			case "receipt": return this.#setReceipt(detail.open);
			case "done":
				this.#flow.checkout();
				return;
			case "inspect": return this.#inspectCard(detail.cardId, detail.note);
		}
	}
	/**
	* Hands the flow back to Briefing with whatever this visit has decided so far (`market/flow.ts`), or to the shelf if the run is gone.
	* Answers whether the hand-over was accepted; a refused one gives the screen back with Retry, and only for the visit that asked.
	*/
	async #leaveTo(to, scope) {
		const state = this.#state;
		const { signal } = scope;
		const record = state.record;
		const { answers, data } = state;
		const went = await scope.navigate(() => to === "saga" || !record ? requestScreenAsync(this, SCENES.campaignSaga) : requestScreenAsync(this, SCENES.campaignBriefing, {
			runId: record.id,
			answers,
			...data.replaySeed === void 0 ? {} : { replaySeed: data.replaySeed }
		}));
		if (!went && !signal.aborted && state === this.#state) {
			state.status = "error";
			state.busy = false;
			this.#host.draw();
		}
		return went;
	}
	/** Back to the issue whose victory paid for this visit. Not while a compose or a checkout is under way. */
	#back() {
		const record = this.#state.record;
		if (!record) {
			this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignSaga));
			return;
		}
		if (this.#state.busy) return;
		const { previousNodeId } = afterIssueOf(this.#state);
		this.#host.navigate(() => previousNodeId ? requestScreenAsync(this, SCENES.campaignIssue, {
			runId: record.id,
			nodeId: previousNodeId
		}) : requestScreenAsync(this, SCENES.campaignRun, { runId: record.id }));
	}
	#cancel() {
		const state = this.#state;
		if (state.receiptOpen) this.#setReceipt(false);
		else if (state.cart.length > 0 && !state.busy) {
			state.cart = [];
			this.#host.draw();
		} else this.#back();
	}
	#setReceipt(open) {
		this.#state.receiptOpen = open;
		this.#host.draw();
	}
	#toggleAffordable() {
		if (this.#state.receiptOpen) return;
		this.#state.onlyAffordable = !this.#state.onlyAffordable;
		this.#host.draw();
		this.#host.after(() => {
			const shelf = this.#host.element.scroller;
			if (shelf) shelf.scrollTop = 0;
		});
	}
	/** LB / RB: the previous or next price tier, with focus on its first card. */
	#stepTier(direction) {
		if (this.#state.receiptOpen) return;
		const first = this.#host.element.stepTier(direction, this.#host.route.focused == null);
		if (first !== null) this.#host.route.focusKey(first);
	}
	/** The card's full sheet (Inspect), with why it cannot be bought when it cannot. */
	#inspectCard(cardId, note) {
		this.scene.launch(SCENES.inspect, {
			card: {
				cardId,
				face: { kind: "front" }
			},
			...note ? { note } : {}
		});
		this.scene.bringToTop(SCENES.inspect);
	}
	#scrollerNow() {
		return this.#host.alive ? this.#host.element.scrollerFor(this.#host.focusedElement()) : null;
	}
	#scrollBy(top) {
		this.#scrollerNow()?.scrollBy({ top });
	}
};
export { CampaignMarketScene };
