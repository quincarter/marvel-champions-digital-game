import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i, _ as McPress } from "./dom-ring-DIjOu6gq.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import { t as scrollerHolding } from "./scroll-target-BJ7C7kYL.js";
import { i as openVolumeCount, n as defaultFeaturedVolume, r as doneVolumeCount, t as campaignSagaRows } from "./campaign-saga-model-3j_yfo16.js";
import { t as CampaignTextStyles } from "./mc-campaign-status-8eNFsZki.js";
import "./mc-campaign-page-DcZbl1R4.js";
import { g as packCampaignEntryOf, p as customSagaVolumes } from "./pad-family-D_HkGtTP.js";
import { t as loadedPacks } from "./pack-registry-v1TXLJl5.js";
import { t as rebuildOnPackChange } from "./pack-redraw-CxvlcjR_.js";
import { t as campaignCardsById } from "./campaign-pool-Ddw6KGNO.js";
import { t as cardDisplayName } from "./hero-names-Ca-JpI-O.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { a as campaignFrame, f as villainPicture, i as campaignCoverPicture } from "./campaign-chrome-CWcGWpa0.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { a as requestScreenAsync, n as fadeScreenIn } from "./transitions-BhnwY3dE.js";
import { lt as CAMPAIGN_RECORDS, n as campaignService } from "./session-DZB5jeGQ.js";
import { a as tPlural, i as t } from "./translate-7QrPtBxA.js";
import { t as campaignStartTarget } from "./start-route-Cnh-V6vY.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { d as refreshUnlocks, p as unlocks } from "./progression-CQTdvYyC.js";
import { i as onLanguageChange } from "./language-change-FOdj55m0.js";
import { n as gatePanels, t as archiveRunOf } from "./archive-run-B7Gai8Cl.js";
import { n as BriefingHints, t as CampaignHost } from "./campaign-host-mB1wiS-j.js";
import { i as unlockOrAsk, r as unlockCostOf } from "./unlock-confirm-CLftUP1f.js";
import { l as volumeNameIn } from "./campaign-text-CSEVGMT0.js";
import { r as customBadge } from "./custom-content-DgIElML9.js";
import { o as packFileArt } from "./pack-art-B4J1_eE9.js";
import { n as step, t as runTransaction } from "./transaction-_nlySm0b.js";
// src/components/saga/saga.types.ts
/**
* What every Saga element says to the scene: one `mc-saga` event whose `detail` is a `SagaEvent`. A feature's own events
* share one name (`packages/ui/ARCHITECTURE.md`), and that name is in `GUARDED_EVENTS` (`dom/dom-region.ts`) so the region
* holds them back while its scene is not taking input.
*
* - `back`: the top bar's Back.
* - `volume`: a tile or a row of the shelf, which features that volume.
* - `cta`: the featured volume's one big button; `alt`: one of the two smaller ones (`index` 0 or 1).
* - `toggle-view`: the tiles / rows switch above the list.
* - `retry`: the button of a shelf that could not be read.
*/
var SAGA_EVENT = "mc-saga";
// src/components/saga/saga.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against SagaEvent). */
var SAGA_FEATURE = defineFeature(SAGA_EVENT, {
	back: {},
	volume: { number: ["number"] },
	cta: {},
	alt: { index: ["number"] },
	"toggle-view": {},
	retry: {}
});
// src/components/saga/mc-saga-actions/mc-saga-actions.styles.ts
var McSagaActionsStyles = i`
  :host {
    display: flex;
    gap: 8px;
    min-width: 0;
    --mc-button-size: 19px;
  }
  mc-button {
    flex: 1 1 0;
    min-width: 0;
    height: 48px;
  }
  :host([compact]) {
    --mc-button-size: 15px;
  }
  :host([compact]) mc-button {
    height: 40px;
  }
`;
// src/components/saga/mc-saga-actions/McSagaActions.ts
/**
* # Saga actions
* The volume's two smaller buttons side by side. Each is a focus stop (`alt-0`, `alt-1`) while it can be pressed; one that
* cannot stays in place, dimmed, and presses nothing.
*
* @element mc-saga-actions
* @prop alts - `SagaButtonModel[]`.
* @attr compact - Smaller buttons.
* @fires mc-saga - `{ type: "alt", index }`.
*/
var McSagaActions = class extends i$1 {
	static styles = [ThemeStyles, McSagaActionsStyles];
	static properties = {
		alts: { attribute: false },
		compact: {
			type: Boolean,
			reflect: true
		}
	};
	#relay = new FeatureRelay(this, SAGA_FEATURE);
	constructor() {
		super();
		this.alts = [];
		this.compact = false;
	}
	render() {
		if (this.alts.length === 0) return A;
		return b`${c(this.alts.map((alt, index) => ({
			alt,
			index
		})), ({ index }) => index, ({ alt, index }) => b`<mc-button
          kind="onInk"
          display
          data-stop=${alt.enabled ? `alt-${index}` : A}
          .label=${alt.label.toLocaleUpperCase()}
          ?disabled=${!alt.enabled}
          @mc-press=${(event) => {
			event.stopPropagation();
			if (alt.enabled) this.#relay.say({
				type: "alt",
				index
			});
		}}
        ></mc-button>`)}`;
	}
};
// src/components/saga/mc-saga-actions/mc-saga-actions.ts
if (!customElements.get("mc-saga-actions")) customElements.define("mc-saga-actions", McSagaActions);
// src/components/saga/mc-saga-art/mc-saga-art.styles.ts
var McSagaArtStyles = i`
  :host {
    position: relative;
    display: block;
    overflow: hidden;
    background: var(--mc-fill-ink);
    container-type: size;
  }
  mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .glyph {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--mc-font-display);
    font-size: 50cqmin;
    line-height: 1;
    color: var(--mc-text-paper);
    opacity: 0.18;
  }
  .tag {
    position: absolute;
    left: 0;
    top: 0;
    padding: 6px 10px;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    font-family: var(--mc-font-display);
    font-size: 18px;
    letter-spacing: 1px;
    line-height: 1.2;
  }
  .stamps {
    position: absolute;
    right: 24px;
    top: 20px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
  }
  .stamp {
    padding: 4px 10px;
    font-family: var(--mc-font-display);
    letter-spacing: 1px;
    white-space: nowrap;
    transform: rotate(8deg);
  }
  .stamp.done {
    font-size: 26px;
    background: var(--mc-fill-heal);
    color: var(--mc-text-paper);
  }
  .stamp.adjusted {
    font-size: 21px;
    margin-left: 12px;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
  }
  :host([compact]) .stamp.done {
    font-size: 18px;
  }
  :host([compact]) .stamp.adjusted {
    font-size: 15px;
  }
`;
// src/components/saga/mc-saga-art/McSagaArt.ts
/**
* # Saga art
* The featured volume's picture, cropped toward the top: the box art, or a big faint glyph on the ink for a box with none (a pack
* campaign's first letter, `?` for a sealed box this build lacks, else the volume number). The yellow VOL. tab sits at its corner
* and a finished volume wears the tilted COMPLETE stamp, with the amber ADJUSTED one under it for a volume won only by adjusted
* runs. The words say the state; the colours only agree.
*
* @element mc-saga-art
* @prop model - `SagaArtModel`.
* @attr compact - Smaller stamps (the stacked layout).
*/
var McSagaArt = class extends i$1 {
	static styles = [ThemeStyles, McSagaArtStyles];
	static properties = {
		model: { attribute: false },
		compact: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.compact = false;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`${m.picture ? b`<mc-picture-tile
              .picture=${{
			...m.picture,
			cover: {
				x: .5,
				y: .15
			},
			fill: "var(--mc-fill-ink)"
		}}
              .frame=${0}
            ></mc-picture-tile>` : b`<span class="glyph" aria-hidden="true">${m.glyph}</span>`}
      <span class="tag">${m.tag}</span>
      ${m.complete ? b`<span class="stamps"
              ><span class="stamp done">${m.complete}</span
              >${m.adjusted ? b`<span class="stamp adjusted">${m.adjusted}</span>` : A}</span
            >` : A}`;
	}
};
// src/components/saga/mc-saga-art/mc-saga-art.ts
if (!customElements.get("mc-saga-art")) customElements.define("mc-saga-art", McSagaArt);
// src/components/saga/mc-saga-cta/mc-saga-cta.styles.ts
var McSagaCtaStyles = i`
  :host {
    display: block;
    height: var(--saga-cta-height, 58px);
    min-width: 0;
  }
  mc-hint-button {
    width: 100%;
    height: 100%;
  }
`;
// src/components/saga/mc-saga-cta/McSagaCta.ts
/**
* # Saga call to action
* The one big button of the featured volume (Continue, Start vol. 2, Reread the run, Unlock, Locked): a red row button in
* Bangers. Unavailable, it stays in place and says why as its tooltip, and it is no focus stop (Start and A must not press a
* disabled one). The `cta` stop.
*
* @element mc-saga-cta
* @prop model - `SagaCtaModel`.
* @attr size - The label size in px.
* @fires mc-saga - `{ type: "cta" }`.
*/
var McSagaCta = class extends i$1 {
	static styles = [ThemeStyles, McSagaCtaStyles];
	static properties = {
		model: { attribute: false },
		size: { type: Number }
	};
	#relay = new FeatureRelay(this, SAGA_FEATURE);
	constructor() {
		super();
		this.model = null;
		this.size = 21;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		this.style.setProperty("--mc-button-size", `${this.size}px`);
		return b`<mc-hint-button
      kind="primary"
      display
      row
      data-stop=${m.enabled ? "cta" : A}
      .label=${m.label.toLocaleUpperCase()}
      ?disabled=${!m.enabled}
      .reason=${m.reason ?? ""}
      .glyph=${m.enabled ? m.glyph : null}
      @mc-press=${(event) => {
			event.stopPropagation();
			if (m.enabled) this.#relay.say({ type: "cta" });
		}}
    ></mc-hint-button>`;
	}
};
// src/components/saga/mc-saga-cta/mc-saga-cta.ts
if (!customElements.get("mc-saga-cta")) customElements.define("mc-saga-cta", McSagaCta);
// src/components/saga/mc-saga-head/mc-saga-head.styles.ts
var McSagaHeadStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 9px;
    min-width: 0;
    color: var(--mc-text-paper);
  }
  .line {
    display: flex;
    justify-content: space-between;
    gap: 12px;
  }
  .status {
    color: var(--mc-text-caution);
    min-width: 0;
  }
  .right {
    opacity: 0.5;
    text-align: right;
  }
  .name {
    margin: 0;
    font-size: 44px;
    line-height: 0.92;
    text-transform: none;
    overflow-wrap: anywhere;
  }
  :host([compact]) .name {
    font-size: 28px;
  }
`;
// src/components/saga/mc-saga-head/McSagaHead.ts
/**
* # Saga head
* The featured volume's status line (the status and the box code in caution yellow, a note about where it stands at the right),
* its name in Bangers and, once the volume has issues to show, the issue pips. The words are capitalised here, so a spec reading
* the page sees the capitals the player does.
*
* @element mc-saga-head
* @prop model - `SagaHeadModel`.
* @attr compact - The smaller name of the stacked layout.
*/
var McSagaHead = class extends i$1 {
	static styles = [
		ThemeStyles,
		CampaignTextStyles,
		McSagaHeadStyles
	];
	static properties = {
		model: { attribute: false },
		compact: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.compact = false;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="line label">
        <span class="status">${m.status.toLocaleUpperCase()}</span>
        ${m.right ? b`<span class="right">${m.right.toLocaleUpperCase()}</span>` : A}
      </div>
      <h2 class="name display">${m.name.toLocaleUpperCase()}</h2>
      ${m.pips ? b`<mc-campaign-pips .pips=${m.pips} .label=${m.pipsLabel} .height=${this.compact ? 7 : 8}></mc-campaign-pips>` : A}`;
	}
};
// src/components/saga/mc-saga-head/mc-saga-head.ts
if (!customElements.get("mc-saga-head")) customElements.define("mc-saga-head", McSagaHead);
// src/components/saga/mc-saga-card/mc-saga-card.styles.ts
var McSagaCardStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    min-height: 0;
    min-width: 0;
    border: 6px solid var(--mc-fill-red);
    box-shadow: inset 0 0 0 3px var(--mc-fill-ink);
    background: var(--mc-fill-ink);
    container: card / size;
  }
  mc-saga-art {
    flex: 1 1 0;
    min-height: 60px;
    margin: 3px 3px 0;
  }
  .foot {
    flex: none;
    max-height: 62%;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 16px 18px 18px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .sub {
    margin: 0;
    font-weight: 800;
    font-size: 12px;
    line-height: 1.4;
    opacity: 0.75;
    white-space: pre-line;
  }
  .note {
    margin: 0;
    font-weight: 800;
    font-size: 10.5px;
    letter-spacing: 1.2px;
    line-height: 1.3;
    opacity: 0.5;
  }
  /* The footnote is the one optional line: a short card gives it up. */
  @container card (max-height: 560px) {
    .note {
      display: none;
    }
  }
`;
// src/components/saga/mc-saga-card/McSagaCard.ts
/**
* # Saga featured card
* Art on top, an ink footer under it: the head (status line, name, pips), the volume's sentence, the one big button, the two
* smaller buttons and a footnote that only shows where the card is tall enough for it (a short screen gives it up rather than
* letting it run through the frame). The card is a size container for that rule.
*
* @element mc-saga-card
* @prop model - `SagaFeaturedModel`.
* @fires mc-saga - From the buttons (`cta`, `alt`).
*/
var McSagaCard = class extends i$1 {
	static styles = [ThemeStyles, McSagaCardStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-saga-art .model=${m.art}></mc-saga-art>
      <div class="foot">
        <mc-saga-head .model=${m.head}></mc-saga-head>
        ${m.sub ? b`<p class="sub">${m.sub}</p>` : A}
        <mc-saga-cta .model=${m.cta} .size=${21}></mc-saga-cta>
        <mc-saga-actions .alts=${m.alts}></mc-saga-actions>
        ${m.alts.length > 0 && m.foot ? b`<p class="note">${m.foot.toLocaleUpperCase()}</p>` : A}
      </div>`;
	}
};
// src/components/saga/mc-saga-card/mc-saga-card.ts
if (!customElements.get("mc-saga-card")) customElements.define("mc-saga-card", McSagaCard);
// src/components/saga/shared/SagaVolumePress.ts
/**
* The one contract of a volume on the shelf, whichever way it is laid out (a tile or a row): the model gives its focus stop, its
* `volume` action and its accessible name; the featured volume is exposed as pressed (`aria-pressed`, not only a red ring), and a
* sealed one is marked for the stylesheets. With no model it is inert and says nothing (a reused element keeps no old state). A
* subclass draws it (`render`) and styles its own layout.
*
* @prop model - `SagaVolumeModel`.
* @fires mc-pressed - `PressDetail` whose `action` is `{ type: "volume", number }`.
*/
var SagaVolumePress = class extends McPress {
	static properties = {
		...McPress.properties,
		model: { attribute: false }
	};
	constructor() {
		super();
		this.model = null;
	}
	willUpdate(changed) {
		if (!changed.has("model")) return;
		const m = this.model;
		this.stop = m?.stop ?? "";
		this.action = m ? {
			type: "volume",
			number: m.number
		} : null;
		if (m) this.setAttribute("aria-label", m.label);
		else this.removeAttribute("aria-label");
		this.toggleAttribute("selected", m?.selected ?? false);
		this.toggleAttribute("sealed", m?.sealed ?? false);
	}
	semantics() {
		return {
			role: "button",
			...this.model ? { pressed: this.model.selected } : {}
		};
	}
};
// src/components/saga/mc-saga-row/mc-saga-row.styles.ts
var McSagaRowStyles = i`
  :host {
    position: relative;
    display: flex;
    align-items: stretch;
    box-sizing: border-box;
    min-width: 0;
    min-height: 52px;
    cursor: pointer;
    background: var(--mc-fill-parchment);
    border: 3px solid var(--mc-line-ink);
    color: var(--mc-text-ink);
  }
  .block {
    flex: none;
    width: 58px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-family: var(--mc-font-display);
    font-size: 15px;
    line-height: 1.1;
    letter-spacing: 1px;
  }
  .body {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 4px;
    padding: 6px 10px 6px 10px;
  }
  .name {
    font-family: var(--mc-font-display);
    font-size: 16px;
    line-height: 1.05;
    letter-spacing: 1px;
    overflow-wrap: anywhere;
  }
  .foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .code {
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1px;
    opacity: 0.5;
  }
  .chips {
    display: flex;
    gap: 6px;
    flex: none;
  }
  mc-stamp {
    --stamp-height: 20px;
    --stamp-pad: 6px;
  }
  :host([sealed]) {
    opacity: 0.55;
  }
  :host([selected])::after {
    content: "";
    position: absolute;
    inset: -3px;
    border: 3px solid var(--mc-fill-red);
    pointer-events: none;
  }
`;
// src/components/saga/mc-saga-row/McSagaRow.ts
/**
* # Saga row
* A volume in the list view (the phone's start): the number block, the name (two lines at most), the box code and the status
* chip on one line, an amber ADJUSTED flag before the chip for a volume won only by adjusted runs. A tap raises its `volume`
* action; the featured volume is ringed in red and a sealed one fades (the chip's word says it too).
*
* @element mc-saga-row
* @prop model - `SagaVolumeModel` (the shared press contract: `SagaVolumePress`).
* @fires mc-pressed - `PressDetail` whose `action` is `{ type: "volume", number }`.
*/
var McSagaRow = class extends SagaVolumePress {
	static styles = [ThemeStyles, McSagaRowStyles];
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<span class="block">${m.rowTag.map((line) => b`<span>${line}</span>`)}</span>
      <span class="body">
        <span class="name">${m.name.toLocaleUpperCase()}</span>
        <span class="foot">
          <span class="code">${m.code.toLocaleUpperCase()}</span>
          <span class="chips"
            >${m.adjusted ? b`<mc-stamp tone="caution" label=${m.adjusted}></mc-stamp>` : A}<mc-stamp
              tone=${m.chipTone === "outline" ? "parchment" : m.chipTone}
              label=${m.chip}
            ></mc-stamp
          ></span>
        </span>
      </span>`;
	}
};
// src/components/saga/mc-saga-row/mc-saga-row.ts
if (!customElements.get("mc-saga-row")) customElements.define("mc-saga-row", McSagaRow);
// src/components/saga/mc-saga-tile/mc-saga-tile.styles.ts
var McSagaTileStyles = i`
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    gap: 2px;
    box-sizing: border-box;
    min-width: 0;
    min-height: 100px;
    padding: 11px;
    overflow: hidden;
    cursor: pointer;
    container-type: size;
    /* The tile's own ground: a shade warmer than ink, as the design canvas has it. */
    background: #0b0906;
    color: var(--mc-text-paper);
    background-image: radial-gradient(color-mix(in srgb, var(--mc-text-paper) 10%, transparent) 1px, transparent 1.4px);
    background-size: 6px 6px;
  }
  .art {
    position: absolute;
    inset: 0;
  }
  .dim {
    position: absolute;
    inset: 0;
    background: #0b0906;
    opacity: 0.5;
  }
  :host > :not(.art):not(.dim) {
    position: relative;
  }
  .code {
    position: absolute;
    left: 11px;
    top: 9px;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1px;
    opacity: 0.5;
  }
  .title {
    font-family: var(--mc-font-display);
    font-size: min(46px, 24cqmin);
    line-height: 1;
    letter-spacing: 1px;
  }
  .name {
    font-family: var(--mc-font-display);
    font-size: min(20px, 10cqw);
    line-height: 1.05;
    letter-spacing: 1px;
    margin-bottom: 12px;
    overflow-wrap: anywhere;
  }
  .chips {
    display: flex;
    gap: 6px;
    align-items: center;
    min-width: 0;
  }
  .chip {
    --stamp-height: 19px;
    --stamp-pad: 7px;
    --stamp-size: 9px;
    white-space: normal;
    height: auto;
    min-height: 19px;
  }
  .chip.short {
    display: none;
  }
  /* A narrow tile (a phone's two-column grid): the chip gives way to its short form beside the ADJUSTED flag. */
  @container (max-width: 200px) {
    .chips[data-adjusted] .chip:not(.short) {
      display: none;
    }
    .chips[data-adjusted] .chip.short {
      display: inline-flex;
    }
  }
  .flag {
    --stamp-height: 19px;
    --stamp-pad: 7px;
    flex: none;
  }
  :host([sealed])::after {
    content: "";
    position: absolute;
    inset: 0;
    background: var(--mc-fill-ink);
    opacity: 0.4;
    pointer-events: none;
  }
  :host([selected])::before {
    content: "";
    position: absolute;
    inset: 2px;
    border: 4px solid var(--mc-fill-red);
    box-shadow: inset 0 0 0 2px var(--mc-text-paper);
    pointer-events: none;
    z-index: 1;
  }
`;
// src/components/saga/mc-saga-tile/McSagaTile.ts
/**
* # Saga tile
* A volume on the shelf's grid. The tile is a size container, so its type follows its own width and height: the title is the
* smaller of 24% of either, the name 10% of the width. Its status chip says the state in words (a sealed volume's is an
* outline, never colour alone); a volume won only by adjusted runs also wears an amber ADJUSTED flag, which a narrow tile gives
* up for a bare tick. A tap, or the focus route's Enter on its stop, raises its `volume` action.
*
* @element mc-saga-tile
* @prop model - `SagaVolumeModel` (the shared press contract: `SagaVolumePress`).
* @fires mc-pressed - `PressDetail` whose `action` is `{ type: "volume", number }`.
*/
var McSagaTile = class extends SagaVolumePress {
	static styles = [ThemeStyles, McSagaTileStyles];
	render() {
		const m = this.model;
		if (!m) return A;
		return b`${m.picture ? b`<mc-picture-tile class="art" .picture=${{
			...m.picture,
			cover: {
				x: .5,
				y: .15
			}
		}} .frame=${0}></mc-picture-tile><span class="dim"></span>` : A}
      <span class="code">${m.code.toLocaleUpperCase()}</span>
      <span class="title">${m.tag}</span>
      <span class="name">${m.name.toLocaleUpperCase()}</span>
      <span class="chips" ?data-adjusted=${m.adjusted !== null}
        ><mc-stamp class="chip" tone=${m.chipTone} label=${m.chip}></mc-stamp
        >${m.adjusted ? b`<mc-stamp class="chip short" tone=${m.chipTone} label="✓"></mc-stamp><mc-stamp class="flag" tone="caution" label=${m.adjusted}></mc-stamp>` : A}</span
      >`;
	}
};
// src/components/saga/mc-saga-tile/mc-saga-tile.ts
if (!customElements.get("mc-saga-tile")) customElements.define("mc-saga-tile", McSagaTile);
// src/components/saga/mc-saga-volumes/mc-saga-volumes.styles.ts
var McSagaVolumesStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .list {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
    flex: 1 1 0;
    min-height: 0;
    /* The scrollbar's room beside the tiles. */
    padding-right: 8px;
    container-type: size;
  }
  :host([inline]) .list {
    overflow: visible;
    padding-right: 0;
    container-type: normal;
    flex: none;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(var(--columns, 4), minmax(0, 1fr));
    gap: 12px;
    flex: none;
  }
  :host(:not([fit])) .grid mc-saga-tile {
    aspect-ratio: 4 / 5;
  }
  :host([fit]) .grid {
    /* Three rows of tiles fill the column; a box past those scrolls, so a new one needs no layout of its own. */
    grid-auto-rows: calc((100cqh - 24px) / 3);
  }
  .grid:has(mc-saga-row) {
    gap: 6px;
  }
  .custom {
    margin-top: 6px;
  }
  .more {
    margin: 6px 0 0;
    text-align: center;
    opacity: 0.5;
    flex: none;
  }
`;
// src/components/saga/mc-saga-volumes/McSagaVolumes.ts
/**
* # Saga volumes
* The shelf's tiles or rows, keyed by volume so a redraw keeps each one's place. A pack's own campaigns come last under a heading.
* Wide, the list is its own scroller (three rows of tiles fill it; the rest scroll) and a quiet "scroll for more" line shows while
* there is more below; `inline` leaves the scrolling to the page. A tap on a volume raises `mc-saga` `volume`.
*
* @element mc-saga-volumes
* @prop model - `SagaVolumesModel`.
* @attr inline - The page scrolls.
* @fires mc-saga - `{ type: "volume", number }`.
*/
var McSagaVolumes = class extends i$1 {
	static styles = [
		ThemeStyles,
		CampaignTextStyles,
		McSagaVolumesStyles
	];
	static properties = {
		model: { attribute: false },
		inline: {
			type: Boolean,
			reflect: true
		},
		more: { state: true }
	};
	#resize = null;
	constructor() {
		super();
		this.model = null;
		this.inline = false;
		this.more = false;
		new FeatureRelay(this, SAGA_FEATURE);
	}
	/** The list's own scroller (null when the page scrolls). */
	get scroller() {
		return this.renderRoot.querySelector(".list");
	}
	connectedCallback() {
		super.connectedCallback();
		if (typeof ResizeObserver !== "undefined") {
			this.#resize = new ResizeObserver(() => this.#measure());
			this.#resize.observe(this);
		}
	}
	disconnectedCallback() {
		this.#resize?.disconnect();
		this.#resize = null;
		super.disconnectedCallback();
	}
	updated() {
		this.#measure();
	}
	/** Whether there is more list below the view: what the "scroll for more" cue says. */
	#measure = () => {
		const list = this.scroller;
		this.more = !!list && !this.inline && list.scrollHeight > list.clientHeight + 1 && list.scrollTop + list.clientHeight < list.scrollHeight - 4;
	};
	#volume(volume, tiles) {
		return tiles ? b`<mc-saga-tile .model=${volume}></mc-saga-tile>` : b`<mc-saga-row .model=${volume}></mc-saga-row>`;
	}
	#group(volumes, tiles) {
		return b`<div class="grid">
      ${c(volumes, (volume) => volume.number, (volume) => this.#volume(volume, tiles))}
    </div>`;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		this.style.setProperty("--columns", String(m.view === "grid" ? m.columns : 1));
		this.toggleAttribute("fit", m.fit && m.view === "grid");
		const tiles = m.view === "grid";
		return b`<div class="list" @scroll=${this.#measure}>
        ${this.#group(m.volumes, tiles)}
        ${m.custom.length > 0 ? b`<mc-section-header class="custom" label=${m.customHeading} .size=${14}></mc-section-header
                >${this.#group(m.custom, tiles)}` : A}
      </div>
      ${this.more ? b`<p class="more label">${m.more.toLocaleUpperCase()}</p>` : A}`;
	}
};
// src/components/saga/mc-saga-volumes/mc-saga-volumes.ts
if (!customElements.get("mc-saga-volumes")) customElements.define("mc-saga-volumes", McSagaVolumes);
// src/views/saga/responsive.styles.ts
/**
* The two arrangements of the Saga. The scene says which (`phone` on the page: the game's own width after couch scaling, which a
* media query on the browser window would not see), and every part follows by attribute.
*/
var SagaResponsive = i`
  :host {
    --gutter: 24px;
    --bar-height: 60px;
    --action-height: 88px;
  }
  :host([phone]) {
    --gutter: 16px;
    --bar-height: 52px;
    --action-height: 80px;
  }
`;
// src/views/saga/mc-saga-page/mc-saga-page.styles.ts
/**
* The page: the ink bar, then the body (wide: the featured card beside the shelf; stacked: one scrolling page whose art collapses
* as it scrolls and whose card head stays pinned under the bar), and for the stacked layout the ink action bar with the one big
* button. Layout is flow, grid and native scrolling.
*/
var McSagaPageStyles = i`
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-paper);
  }
  .body {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    container-type: size;
  }
  .heading {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }
  .heading mc-section-header {
    flex: 1 1 0;
    min-width: 0;
  }
  .toggle {
    flex: none;
    width: 130px;
    height: 44px;
    --mc-button-size: 10px;
  }
  .note {
    margin: 8px 0 0;
    font-weight: 800;
    font-size: var(--mc-small-9);
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.5;
  }
  /* Wide: the card at the left, the shelf at the right (its three rows fill the column). */
  .wide {
    flex: 1 1 0;
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr);
    gap: var(--gutter);
    padding: var(--gutter);
  }
  .wide mc-saga-card {
    min-height: 0;
  }
  .shelf-col {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    gap: 12px;
  }
  .shelf-col mc-saga-volumes {
    flex: 1 1 0;
  }
  /* Stacked: one scroller from under the bar to the action bar. */
  .page {
    --art-h: min(300px, 40cqh);
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  .art-wrap {
    position: relative;
    z-index: 1;
    box-sizing: border-box;
    height: var(--art-h);
    margin: var(--gutter) var(--gutter) 0;
    padding: 3px;
    border: 6px solid var(--mc-fill-red);
    box-shadow: inset 0 0 0 3px var(--mc-fill-ink);
    background: var(--mc-fill-ink);
    transform-origin: 50% 0;
    /* Fade and shrink ease out; the move is linear at half the scroll's speed. */
    animation-name: saga-art-fade, saga-art-move;
    animation-timing-function: ease-out, linear;
    animation-fill-mode: both;
    animation-timeline: scroll(nearest block), scroll(nearest block);
    animation-range: 0 var(--art-h);
  }
  .art-wrap mc-saga-art {
    height: 100%;
  }
  @keyframes saga-art-fade {
    to {
      opacity: 0;
      scale: 0.9;
    }
  }
  @keyframes saga-art-move {
    to {
      translate: 0 calc(var(--art-h) * 0.5);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .art-wrap {
      animation-name: saga-art-fade-only;
      animation-timing-function: ease-out;
      animation-timeline: scroll(nearest block);
    }
    @keyframes saga-art-fade-only {
      to {
        opacity: 0;
      }
    }
  }
  /* Where animations are not linked to scroll (iOS and Linux WebKit) the page sets the same values from its scroll event. */
  :host([fallback]) .art-wrap {
    animation: none;
  }
  .pinned,
  .tail {
    position: relative;
    box-sizing: border-box;
    margin: 0 var(--gutter);
    padding: 10px 12px;
    border: 6px solid var(--mc-fill-red);
    box-shadow: inset 0 0 0 3px var(--mc-fill-ink);
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  /* The head and the two buttons stay under the top bar while the rest of the page scrolls past. */
  .pinned {
    position: sticky;
    top: 0;
    z-index: 2;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding-bottom: 12px;
  }
  .tail {
    border-top: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding-bottom: 16px;
  }
  .tail p {
    margin: 0;
    font-weight: 800;
    line-height: 1.4;
  }
  .tail .sub {
    font-size: 11px;
    opacity: 0.75;
    white-space: pre-line;
  }
  .tail .foot {
    font-size: 9.5px;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    opacity: 0.5;
  }
  /* Long enough that the art can scroll away completely, however few volumes there are. */
  .shelf {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-height: 100cqh;
    padding: 18px var(--gutter) var(--gutter);
  }
  .error {
    flex: none;
    margin: 0;
    padding: 6px var(--gutter);
    font-weight: 800;
    font-size: var(--mc-small-12);
    letter-spacing: 1.2px;
    color: var(--mc-text-red);
    background: var(--mc-fill-paper);
  }
  .failed {
    flex: 1 1 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
    padding: var(--gutter);
  }
  .failed p {
    margin: 0;
    font-weight: 800;
    font-size: 14px;
  }
  .failed mc-button {
    width: min(320px, 100%);
    height: 52px;
    --mc-button-size: 18px;
  }
  .error {
    flex: none;
    margin: 0;
    padding: 6px var(--gutter);
    font-weight: 800;
    font-size: var(--mc-small-12);
    letter-spacing: 1.2px;
    color: var(--mc-text-red);
    background: var(--mc-fill-paper);
  }
  .bar {
    flex: none;
    display: flex;
    align-items: center;
    box-sizing: border-box;
    height: var(--action-height);
    padding: 0 12px;
    background: var(--mc-fill-ink);
  }
  .bar mc-saga-cta {
    flex: 1 1 0;
    --saga-cta-height: 52px;
  }
`;
// src/views/saga/mc-saga-page/mc-saga-page.ts
/** Where the art has got to for a scroll of `top` over a range of `range`: ease-out fade and shrink, a linear half-speed move. */
function artFrameOf(top, range, reduced) {
	const p = range <= 0 ? 1 : Math.min(1, Math.max(0, top / range));
	const eased = 1 - (1 - p) * (1 - p);
	return {
		opacity: String(1 - eased),
		scale: reduced ? "" : String(1 - .1 * eased),
		translate: reduced ? "" : `0 ${p * range * .5}px`
	};
}
/**
* # Campaign Saga (page)
* The whole screen as one element that only composes sections: the ink top bar, then either the featured card beside the shelf of
* volumes (a wide screen) or, on a phone and an upright tablet, one page that scrolls as a whole: the featured art on top, which
* fades, shrinks and moves away at half the scroll's speed, the card's head and its two buttons pinned under the bar, the rest of the
* card, then ALL VOLUMES with its tiles / rows switch and every volume; the one big button stays in the ink action bar. Where the
* browser cannot link animations to scroll, the same values are set from the page's scroll; with reduced motion the art only fades.
* The scene mounts it in a `DomRegion`, sets `model`, and listens for `mc-saga` (a `SagaEvent`); every control is a `data-stop`.
*
* @element mc-saga-page
* @prop model - `SagaPageModel`.
* @attr phone - Set from the model: tighter gutters.
* @fires mc-saga - `SagaEvent`, from any section.
*/
var McSagaPage = class extends i$1 {
	static styles = [
		ThemeStyles,
		SagaResponsive,
		McSagaPageStyles
	];
	static properties = {
		model: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		},
		fallback: {
			type: Boolean,
			reflect: true
		}
	};
	#relay = new FeatureRelay(this, SAGA_FEATURE);
	#frame = 0;
	/** What the pinned-card observer watches now: it is rebuilt only when that part changes. */
	#pinned = null;
	#pinnedWatch = null;
	constructor() {
		super();
		this.model = null;
		this.phone = false;
		this.fallback = typeof CSS !== "undefined" && !CSS.supports("animation-timeline", "scroll()");
	}
	/** The scrolling parts: the stacked page, and the wide shelf's list. */
	get scrollers() {
		const root = this.renderRoot;
		return [root.querySelector(".page"), root.querySelector("mc-saga-volumes")?.scroller ?? null].filter((part) => part !== null);
	}
	/** The first scroller (what the stick moves with nothing focused). */
	get scroller() {
		return this.scrollers[0] ?? null;
	}
	/** The scroller that holds `target` (the control the focus route is on), else the first. */
	scrollerFor(target) {
		return scrollerHolding(target, this.scrollers);
	}
	disconnectedCallback() {
		this.#stopWatching();
		super.disconnectedCallback();
	}
	willUpdate() {
		this.phone = this.model?.phone ?? false;
	}
	updated(_changed) {
		const page = this.renderRoot.querySelector(".page");
		const pinned = this.renderRoot.querySelector(".pinned");
		if (!page || !pinned) {
			this.#stopWatching();
			return;
		}
		const place = () => void (page.style.scrollPaddingTop = `${pinned.offsetHeight}px`);
		place();
		if (pinned !== this.#pinned && typeof ResizeObserver !== "undefined") {
			this.#pinnedWatch?.disconnect();
			this.#pinnedWatch = new ResizeObserver(place);
			this.#pinnedWatch.observe(pinned);
			this.#pinned = pinned;
		}
		if (this.fallback) this.#paintArt(page);
	}
	/** Drops the observer and the frame still waiting: the page is gone, or this element left the document. */
	#stopWatching() {
		cancelAnimationFrame(this.#frame);
		this.#frame = 0;
		this.#pinnedWatch?.disconnect();
		this.#pinnedWatch = null;
		this.#pinned = null;
	}
	/** The scroll event of the stacked page, where animations are not linked to scroll: one paint a frame. */
	#onScroll = (event) => {
		if (!this.fallback) return;
		const page = event.currentTarget;
		cancelAnimationFrame(this.#frame);
		this.#frame = requestAnimationFrame(() => {
			if (page.isConnected && page === this.renderRoot.querySelector(".page")) this.#paintArt(page);
		});
	};
	#paintArt(page) {
		const art = this.renderRoot.querySelector(".art-wrap");
		if (!art) return;
		const reduced = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
		const frame = artFrameOf(page.scrollTop, art.offsetHeight, reduced);
		art.style.opacity = frame.opacity;
		art.style.scale = frame.scale;
		art.style.translate = frame.translate;
	}
	#toggle(m) {
		return m.toggle ? b`<mc-button
          class="toggle"
          kind="secondary"
          data-stop="volumes-view"
          .label=${m.toggle.label}
          @mc-press=${(event) => {
			event.stopPropagation();
			this.#relay.say({ type: "toggle-view" });
		}}
        ></mc-button>` : A;
	}
	#stacked(m) {
		const f = m.featured;
		return b`<div class="body">
        <div class="page" data-part="saga-volumes" @scroll=${this.#onScroll}>
          <div class="art-wrap" data-part="saga-art"><mc-saga-art compact .model=${f.art}></mc-saga-art></div>
          <div class="pinned" data-part="saga-pinned">
            <mc-saga-head compact .model=${f.head}></mc-saga-head>
            <mc-saga-actions compact .alts=${f.alts}></mc-saga-actions>
          </div>
          ${f.sub || f.alts.length > 0 && f.foot ? b`<div class="tail">
                  ${f.sub ? b`<p class="sub">${f.sub}</p>` : A}
                  ${f.alts.length > 0 && f.foot ? b`<p class="foot">${f.foot}</p>` : A}
                </div>` : A}
          <section class="shelf">
            <div class="heading">
              <mc-section-header label=${m.allVolumes} .size=${14}></mc-section-header>
              ${this.#toggle(m)}
            </div>
            <mc-saga-volumes inline .model=${m.volumes}></mc-saga-volumes>
          </section>
        </div>
      </div>
      ${m.error ? b`<p class="error" role="alert">${m.error}</p>` : A}`;
	}
	#wide(m) {
		return b`<div class="wide">
      <mc-saga-card .model=${m.featured}></mc-saga-card>
      <section class="shelf-col">
        <mc-section-header label=${m.allVolumes} .size=${18}></mc-section-header>
        <mc-saga-volumes .model=${m.volumes}></mc-saga-volumes>
        <p class="note">${m.note}</p>
      </section>
    </div>`;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const bar = m.topBar;
		return b`<mc-campaign-page
      .heading=${bar.title}
      .right=${bar.right}
      .backLabel=${bar.backLabel}
      .backName=${bar.backName}
      .backGlyph=${bar.backGlyph}
      ?compact=${m.phone}
      @mc-campaign-back=${(event) => {
			event.stopPropagation();
			this.#relay.say({ type: "back" });
		}}
      @mc-campaign-retry=${(event) => {
			event.stopPropagation();
			this.#relay.say({ type: "retry" });
		}}
    >
      ${m.failed ? b`<mc-campaign-status
              kind="error"
              message=${m.failed.message}
              retry-label=${m.failed.retryLabel.toLocaleUpperCase()}
            ></mc-campaign-status>` : m.stacked ? this.#stacked(m) : b`<div class="body">${this.#wide(m)}</div>
                ${m.error ? b`<p class="error" role="alert">${m.error}</p>` : A}`}
      ${!m.failed && m.stacked ? b`<div slot="actions" class="bar"><mc-saga-cta .model=${m.featured.cta} .size=${18}></mc-saga-cta></div>` : A}
    </mc-campaign-page>`;
	}
};
if (!customElements.get("mc-saga-page")) customElements.define("mc-saga-page", McSagaPage);
// src/view/campaign-saga-copy.ts
/**
* The words the Saga shelf (`scenes/campaign/saga.ts`) says for one volume: a tile's status chip, the featured card's
* status line, its sentence and footnote, its buttons' labels and what each one does. Pure over a `SagaVolumeRow`, in
* the player's language (`t`), so the scene only lays them out and wires a press to its action.
*/
/** The grid tile's own status chip: the honest "not in this build yet" only when it is what is true. */
function gridChipOf(row) {
	switch (row.status) {
		case "done": return t("saga.chip.complete");
		case "live": return row.issueNumber !== null ? t("campaign.issueOf", {
			number: row.issueNumber,
			total: row.totalIssues
		}) : t("saga.chip.inProgress");
		case "fresh": return row.lost ? t("saga.chip.lost", { number: row.lost.issueNumber }) : t("saga.chip.open");
		default: return row.unlocked && !row.hasDefinition ? row.lockReason ?? t("saga.chip.sealed") : t("saga.chip.sealed");
	}
}
/** The featured card's copy for one volume, by status. */
function featuredCopyOf(row) {
	const n = row.volume.number;
	switch (row.status) {
		case "done": return {
			status: t("saga.status.complete"),
			right: t("saga.right.standardExpert", {
				standard: row.wonStandard ? "✓" : "○",
				expert: row.wonExpert ? "✓" : "○"
			}),
			sub: tPlural("saga.sub.rosterIssues", row.totalIssues, { roster: row.rosterNames.join(" · ") }) + (row.adjustedWinKeepsNextSealed ? `\n${t("saga.sub.adjustedKeepsSealed", { next: n + 1 })}` : ""),
			hasPips: true,
			foot: `${row.packNote ? `${row.packNote} ` : ""}${t("saga.foot.done")}`
		};
		case "live": return {
			status: t("saga.status.inProgress"),
			right: row.issueNumber !== null ? t("campaign.issueOf", {
				number: row.issueNumber,
				total: row.totalIssues
			}) : "",
			sub: row.rosterNames.join(" · "),
			hasPips: true,
			foot: `${row.packNote ? `${row.packNote} ` : ""}${t("saga.foot.live")}`
		};
		case "fresh": return {
			status: row.lost ? t("saga.status.lost") : t("saga.status.open"),
			right: row.lost ? t("saga.right.lostAt", { number: row.lost.issueNumber }) : t("saga.right.notStarted"),
			sub: row.lost ? t("saga.sub.lost") : row.volume.custom ? t("saga.sub.openCustom") : t("saga.sub.open"),
			hasPips: false,
			foot: ""
		};
		default: return {
			status: t("saga.status.sealed"),
			right: "",
			sub: !row.hasDefinition ? row.unlocked ? t("saga.sub.sealed.notBuilt", { number: n }) : t("saga.sub.sealed.winPrevious", { previous: n - 1 }) : row.previousWonAdjustedOnly ? t("saga.sub.sealed.adjusted", { previous: n - 1 }) : row.lockReason ? t("saga.sub.sealed.reason", { reason: row.lockReason }) : t("saga.sub.sealed.default", { previous: n - 1 }),
			hasPips: false,
			foot: ""
		};
	}
}
/** The big button's label and state: `unlockPoints` is what unlocking a sealed, playable box costs now. */
function ctaOf(row, unlockPoints) {
	switch (row.status) {
		case "live": return {
			label: t("saga.cta.continue"),
			enabled: row.canResume,
			...row.incompatibleReason ? { reason: row.incompatibleReason } : {},
			action: "continue"
		};
		case "done": return {
			label: t("saga.cta.reread"),
			enabled: row.hasDefinition,
			action: "reread"
		};
		case "fresh": return {
			label: row.volume.custom ? t("saga.cta.startCampaign") : t("saga.cta.startVolume", { number: row.volume.number }),
			enabled: true,
			action: "start"
		};
		default:
			if (!row.hasDefinition) return {
				label: t("saga.cta.locked"),
				enabled: false,
				reason: row.lockReason ?? t("saga.chip.sealed"),
				action: "none"
			};
			return {
				label: t("saga.cta.unlock", { points: unlockPoints }),
				enabled: true,
				action: "unlock"
			};
	}
}
/** The two smaller buttons under the big one, by status. `confirming`: Start over is waiting for its second tap. */
function altsOf(row, confirming) {
	if (row.status === "fresh" && row.lost) return [{
		action: "dossier",
		label: t("saga.alt.dossier"),
		enabled: row.hasDefinition
	}, {
		action: "reread",
		label: t("saga.cta.reread"),
		enabled: row.hasDefinition
	}];
	if (row.status === "live") return [{
		action: "dossier",
		label: t("saga.alt.dossier"),
		enabled: row.hasDefinition
	}, {
		action: "startOver",
		label: confirming ? t("saga.alt.confirm") : t("saga.alt.startOver"),
		enabled: true
	}];
	if (row.status === "done") {
		const alts = [{
			action: "newRun",
			label: t("saga.alt.newRun"),
			enabled: true
		}];
		if (row.wonStandard) alts.push({
			action: "expertRun",
			label: t("saga.alt.expertRun"),
			enabled: true
		});
		return alts;
	}
	return [];
}
// src/platform/saga-view.ts
/**
* How the Saga lists its volumes between visits, on a phone or an upright tablet: box art tiles, or plain rows. Kept in
* `localStorage` (an `mc-*` entry, so a save file carries it), with the storage passed in so the rule is tested
* without a browser. Anything unreadable, or no choice yet, falls back to the screen's default.
*/
var SAGA_VIEW_KEY = "mc-saga-view";
var browserStorage = () => {
	try {
		return typeof localStorage === "undefined" ? null : localStorage;
	} catch {
		return null;
	}
};
function sagaVolumesView(fallback, storage = browserStorage()) {
	try {
		const kept = storage?.getItem(SAGA_VIEW_KEY);
		return kept === "grid" || kept === "list" ? kept : fallback;
	} catch {
		return fallback;
	}
}
function rememberSagaVolumesView(view, storage = browserStorage()) {
	try {
		storage?.setItem(SAGA_VIEW_KEY, view);
	} catch {}
}
// src/scenes/campaign/saga/actions.ts
function pressCta(scene, row, cta, go, reload) {
	switch (cta.action) {
		case "continue":
			go(SCENES.campaignCover, {
				campaignId: row.volume.campaignId,
				runId: row.runId
			});
			return;
		case "reread":
			go(SCENES.campaignRun, { runId: row.runId });
			return;
		case "start":
			go(SCENES.campaignCover, { campaignId: row.volume.campaignId });
			return;
		case "unlock":
			unlockOrAsk(scene, {
				kind: "campaign",
				campaignId: row.volume.campaignId
			}, reload);
			return;
		case "none": return;
	}
}
function pressAlt(row, alt, go, startOver) {
	const runId = row.runId ?? row.lost?.runId ?? null;
	switch (alt.action) {
		case "dossier":
			go(SCENES.campaignDossier, { runId: row.status === "fresh" ? row.lost?.runId : row.runId });
			return;
		case "reread":
			go(SCENES.campaignRun, { runId: row.lost?.runId ?? runId });
			return;
		case "startOver":
			startOver(row);
			return;
		case "newRun": {
			const target = campaignStartTarget(row.volume.campaignId);
			go(target.key, target.data);
			return;
		}
		case "expertRun": {
			const target = campaignStartTarget(row.volume.campaignId, true);
			go(target.key, target.data);
			return;
		}
	}
}
// src/scenes/campaign/saga/art.ts
/** A box's own final scenario (its `Campaign.scenarioIds`' last entry): the villain art `villainPicture` keys on. */
var finalScenarioIdOf = (campaignId) => CAMPAIGN_RECORDS[campaignId]?.scenarioIds.at(-1) ?? campaignId;
/**
* A volume's art: the box's own cover (`art/campaigns/<id>/cover.*`) when it has one, as the Cover screen uses, else its
* final villain. A pack campaign's is the cover file its pack lists (null when it lists none, or once the pack is gone:
* the tile then draws its generated ink cover).
*/
var volumeArtOf = (volume) => {
	if (volume.custom) {
		const cover = packCampaignEntryOf(loadedPacks(), volume.campaignId)?.campaign.art?.cover;
		return cover === void 0 ? null : packFileArt(volume.custom.packId, cover);
	}
	return campaignCoverPicture(volume.campaignId) ?? villainPicture(finalScenarioIdOf(volume.campaignId));
};
/** The picture a volume's tile or card shows: a small copy for a tile, the whole picture for the featured card. */
function pictureOf(leases, volume, tile) {
	const picture = volumeArtOf(volume);
	if (!picture) return null;
	const tileUrl = picture.tileUrl;
	const held = leases.image(tile && tileUrl !== void 0 ? {
		key: picture.key,
		url: tileUrl
	} : picture);
	if (held.src === null) return null;
	return {
		src: held.src,
		...held.retry !== void 0 ? { retry: held.retry } : {}
	};
}
// src/scenes/campaign/saga/models.ts
var TONE = {
	done: "heal",
	live: "red",
	fresh: "caution",
	sealed: "outline"
};
/** "VOL. 3" for a base box; a pack campaign says CUSTOM in words (never a number past the base game's). */
var tagOf = (row) => row.volume.custom ? customBadge() : t("saga.volume", { number: row.volume.number }).toLocaleUpperCase();
/** The big glyph of a box with no art: a pack campaign's first letter, `?` for a sealed box this build lacks, else the number. */
var glyphOf = (row) => row.volume.custom ? row.volume.name.slice(0, 1).toUpperCase() : row.status === "sealed" && !row.hasDefinition ? "?" : `${row.volume.number}`;
function volumeModelOf(row, selected, leases) {
	const { volume } = row;
	const chip = gridChipOf(row).toLocaleUpperCase();
	const name = volumeNameIn(volume);
	return {
		number: volume.number,
		stop: `vol-${volume.number}`,
		tag: tagOf(row),
		rowTag: volume.custom ? [customBadge(), "▸"] : [t("saga.volumeShort").toLocaleUpperCase(), `${volume.number}`],
		code: volume.custom ? volume.custom.packName : volume.boxCode,
		name,
		chip,
		chipTone: TONE[row.status],
		adjusted: row.status === "done" && row.wonAdjustedOnly ? t("saga.adjusted").toLocaleUpperCase() : null,
		sealed: row.status === "sealed",
		selected,
		picture: pictureOf(leases, volume, true),
		glyph: glyphOf(row),
		label: `${tagOf(row)}, ${name}, ${chip}`
	};
}
function artModelOf(row, leases) {
	const done = row.status === "done";
	return {
		picture: pictureOf(leases, row.volume, false),
		glyph: glyphOf(row),
		tag: tagOf(row),
		complete: done ? t("saga.status.complete").toLocaleUpperCase() : null,
		adjusted: done && row.wonAdjustedOnly ? t("saga.adjusted").toLocaleUpperCase() : null
	};
}
/** The big button's words and state for a row (what a press does is `saga/actions.ts`). */
function ctaOfRow(row) {
	const target = {
		kind: "campaign",
		campaignId: row.volume.campaignId
	};
	return ctaOf(row, row.status === "sealed" && row.hasDefinition ? unlockCostOf(target) : 0);
}
function featuredModelOf(row, confirming, ctaGlyph, leases, locked = false) {
	const copy = featuredCopyOf(row);
	const cta = ctaOfRow(row);
	const { volume } = row;
	const alts = altsOf(row, confirming);
	return {
		art: artModelOf(row, leases),
		head: {
			status: `${copy.status} · ${volume.custom ? `${customBadge()} · ${volume.custom.packName}` : volume.boxCode}`,
			right: copy.right,
			name: volumeNameIn(volume),
			pips: copy.hasPips ? row.pips : null,
			pipsLabel: row.issueNumber !== null ? t("campaign.issueOf", {
				number: row.issueNumber,
				total: row.totalIssues
			}) : copy.status
		},
		sub: copy.sub,
		foot: copy.foot,
		cta: {
			label: cta.label,
			enabled: cta.enabled && !locked,
			reason: cta.reason ?? null,
			glyph: ctaGlyph
		},
		alts: alts.map((alt) => ({
			label: alt.label,
			enabled: alt.enabled && !locked,
			reason: null
		}))
	};
}
// src/scenes/campaign/saga/loader.ts
/**
* What the Saga does with what a load came to (the ordering itself is the host's: `CampaignHost.load` gives a newer request of the
* same key the win, and an ended visit none). The featured volume is kept by its campaign (a pack change may reorder the numbers). A
* failed read leaves a shelf already shown as it was with a line saying so, or, with nothing to show yet, sets `loadFailed` so the
* page offers Try again.
*/
/**
* Takes `rows` into the state. Returns whether the screen must draw again: a second load (installed packs arriving a moment after
* boot, or a pack change) that finds the shelf as it is draws nothing, since rebuilding the whole screen under a player's finger
* dropped the tap it was in the middle of.
*/
function applyRows(state, rows, force) {
	state.loadFailed = false;
	const built = state.rows.length > 0;
	if (!force && built && !state.error && JSON.stringify(rows) === JSON.stringify(state.rows)) return false;
	const picked = (state.rows.find((row) => row.volume.number === state.featured) ?? state.rows[0])?.volume.campaignId;
	const kept = built ? rows.find((row) => row.volume.campaignId === picked) : void 0;
	state.rows = rows;
	state.error = null;
	state.featured = kept ? kept.volume.number : defaultFeaturedVolume(rows);
	return true;
}
/** A read that failed: with no shelf yet the page offers Try again; with one it stays and says so. */
function applyFailure(state, line) {
	if (state.rows.length === 0) state.loadFailed = true;
	else state.error = line;
}
/**
* Settles one read into the state. Returns whether the screen must draw again.
*
* The read after an archive (`reconciling`) is a BARRIER: while `state.refreshing` holds, no ordinary read (a pack change, a
* language switch, an unlock) may touch the rows or end the barrier, whatever it came to, because it may have started before the
* archive and carry the archived run; nor may one that STARTED before the barrier and answers after it ended (`fresh` false). Only the reconciliation's own read ends it: a successful one replaces the rows, a failed one
* clears the stale rows (the page then offers Try again) rather than leave the old run's buttons.
*/
function settleRead(state, outcome, options) {
	if (outcome.status === "stale") return false;
	if (!options.reconciling && (state.refreshing || options.fresh === false)) return false;
	if (outcome.status === "error") {
		if (options.reconciling) state.rows = [];
		applyFailure(state, options.failedLine);
		return true;
	}
	return applyRows(state, outcome.value, options.force) || options.reconciling;
}
// src/scenes/campaign/saga/page-model.ts
var WIDE_TILE_COLUMNS = 4;
var TILE_COLUMNS = 4;
var PHONE_TILE_COLUMNS = 2;
/** The view the stacked layout shows now: the player's choice, else the kept one, else rows on a phone and tiles on a tablet. */
function stackedViewOf(state, phone) {
	return state.volumesChosen ?? sagaVolumesView(phone ? "list" : "grid");
}
/** The page while the shelf could not be read: the bar (Back) and a message with Retry; nothing of the shelf. */
function failedModelOf(scene, glyphs) {
	const frame = campaignFrame(scene);
	return {
		stacked: frame.phone || frame.formFactor === "tabletPortrait",
		phone: frame.phone,
		topBar: {
			backLabel: frame.phone ? "◂" : t("saga.backTitle"),
			backName: t("saga.backTitle").replace(/^◂\s*/, ""),
			title: t("saga.title"),
			right: "",
			backGlyph: glyphs.back
		},
		featured: {
			art: {
				picture: null,
				glyph: "",
				tag: "",
				complete: null,
				adjusted: null
			},
			head: {
				status: "",
				right: "",
				name: "",
				pips: null,
				pipsLabel: ""
			},
			sub: "",
			foot: "",
			cta: {
				label: "",
				enabled: false,
				reason: null,
				glyph: null
			},
			alts: []
		},
		volumes: {
			view: "grid",
			columns: 4,
			fit: false,
			volumes: [],
			custom: [],
			customHeading: "",
			more: ""
		},
		toggle: null,
		allVolumes: "",
		note: "",
		error: null,
		failed: {
			message: t("saga.loadFailed"),
			retryLabel: t("saga.retry")
		}
	};
}
function sagaPageModelOf(input) {
	const { scene, state, leases, glyphs } = input;
	const row = state.rows.find((candidate) => candidate.volume.number === state.featured) ?? state.rows[0];
	if (!row) return state.loadFailed ? failedModelOf(scene, glyphs) : null;
	const frame = campaignFrame(scene);
	const stacked = frame.phone || frame.formFactor === "tabletPortrait";
	const chooses = frame.formFactor === "tabletPortrait" || frame.formFactor === "phone";
	const tiles = !stacked || chooses && stackedViewOf(state, frame.phone) === "grid";
	const baseRows = state.rows.filter((candidate) => !candidate.volume.custom);
	const customRows = state.rows.filter((candidate) => candidate.volume.custom);
	const model = (rows) => rows.map((candidate) => volumeModelOf(candidate, candidate.volume.number === state.featured, leases));
	const volumes = {
		view: tiles ? "grid" : "list",
		columns: !stacked ? WIDE_TILE_COLUMNS : frame.formFactor === "phone" ? PHONE_TILE_COLUMNS : TILE_COLUMNS,
		fit: !stacked,
		volumes: model(baseRows),
		custom: model(customRows),
		customHeading: t("saga.customCampaigns"),
		more: t("saga.moreVolumes")
	};
	return {
		stacked,
		phone: frame.phone,
		topBar: {
			backLabel: frame.phone ? "◂" : t("saga.backTitle"),
			backName: t("saga.backTitle").replace(/^◂\s*/, ""),
			title: t("saga.title"),
			right: t("saga.progress", {
				done: doneVolumeCount(baseRows),
				total: baseRows.length,
				open: openVolumeCount(baseRows)
			}),
			backGlyph: glyphs.back
		},
		featured: featuredModelOf(row, state.confirmAbandon, glyphs.cta, leases, state.refreshing),
		volumes,
		toggle: stacked && chooses ? { label: t(tiles ? "saga.viewList" : "saga.viewGrid") } : null,
		allVolumes: t("saga.allVolumes"),
		note: t("saga.note"),
		error: state.error,
		failed: null
	};
}
// src/scenes/campaign/saga/archive.ts
/**
* Start over as one transaction (`shared/transaction.ts`) that belongs to the visit that started it: archiving the run is a step, and
* the hand-over to a new roster is the `proceed`. The scene captures the visit's scope (`host.scope()`) when it starts, so an archive
* that finishes after the player left and reopened the Saga touches nothing in the new visit.
*
* An archive cannot be undone, so the step's compensation is the reconciliation: the shelf is read again (`reconcile`) and the page
* stays held, with the run's buttons off, until it agrees the run is gone. A failed reconcile leaves the page on its Try again state
* rather than the old active run's buttons. An archive that failed changed nothing: the page is given back with the line.
*/
async function archiveRun(deps) {
	if ((await runTransaction({
		steps: [step({
			name: "archive-run",
			apply: deps.abandon,
			compensate: () => deps.reconcile()
		})],
		proceed: () => deps.alive() ? deps.navigate() : Promise.resolve(false),
		visit: deps.alive,
		whenLeft: "keep"
	})).status === "failed" && deps.alive()) deps.failed();
}
// src/scenes/campaign/saga.ts
/**
* C00b — The Saga: the campaign shelf. One featured volume (art, status, its own CTA) plus an "ALL VOLUMES" grid of tiles
* (desktop and a sideways tablet) or, stacked under it, tiles or a list (phone and an upright tablet) of all the boxes in
* release order (`SAGA_VOLUMES`).
*
* The whole screen is one page element over the canvas (`views/saga/mc-saga-page`): it composes the Saga's elements
* (`components/saga/`), takes one typed model and raises one typed event, `mc-saga` (`components/saga/saga.types.ts`). This scene is
* the thin owner: the shared campaign host (`shared/campaign-host.ts`: mount, render turns, art leases, focus route, visit
* lifetime), loading, the two smaller buttons' navigation and Start over's second tap and its archive.
*
* All data — status, unlock, pips, roster names — comes from `view/campaign-saga-model.ts` and its words from
* `view/campaign-saga-copy.ts`; nothing here computes legality or unlock itself.
*/
/** A hero's name from the pool, else its id. A run's custom hero is named from its own summary (`campaign-saga-model`). */
var identityNameOf = (id) => {
	const card = campaignCardsById().get(id);
	return card ? cardDisplayName(card) : id;
};
/** The order the focus walks the page's stops: Back, the big button, the two smaller ones, the switch, then the volumes. */
var ORDER = [
	"back",
	"cta",
	"alt-0",
	"alt-1",
	"volumes-view",
	"retry"
];
var CampaignSagaScene = class extends __webpack_exports__default.Scene {
	#hints = null;
	#state = {
		rows: [],
		featured: 1,
		confirmAbandon: false,
		volumesChosen: null,
		error: null,
		loadFailed: false,
		refreshing: false
	};
	/** An archive is in flight: nothing on the page takes a press until it fails (it keeps its hold until the next screen commits). */
	#abandoning = false;
	/** Bumped when a reconciliation barrier begins and when it ends. */
	#epoch = 0;
	#host = new CampaignHost(this, {
		tag: "mc-saga-page",
		ready: () => (this.#state.rows.length > 0 || this.#state.loadFailed) && this.#hints !== null,
		paint: (page, leases) => {
			const model = sagaPageModelOf({
				scene: this,
				state: this.#state,
				leases,
				glyphs: {
					back: this.#hints.glyph("back"),
					cta: this.#hints.glyph("open")
				}
			});
			if (model) page.model = model;
		},
		arrange: (keys) => [...ORDER.filter((key) => keys.includes(key)), ...keys.filter((key) => !ORDER.includes(key))],
		route: () => ({
			primary: () => this.#host.stops.has("cta") ? "cta" : this.#host.stops.has("retry") ? "retry" : null,
			blocked: () => this.scene.isActive(SCENES.unlockConfirm) || this.#abandoning,
			onCancel: () => this.#go(SCENES.title, {}),
			onTab: () => this.#host.stops.get("volumes-view")?.activate(),
			onPage: (direction) => this.#scroller()?.scrollBy({ top: direction * (this.#scroller()?.clientHeight ?? 0) * .9 }),
			onScroll: (_dx, dy) => this.#scroller()?.scrollBy({ top: dy }),
			onHomeEnd: (edge) => {
				const scroller = this.#scroller();
				if (scroller) scroller.scrollTop = edge === "home" ? 0 : scroller.scrollHeight;
			}
		})
	});
	constructor() {
		super(SCENES.campaignSaga);
	}
	create(_data) {
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		const host = this.#host;
		this.#abandoning = false;
		this.#state.refreshing = false;
		this.#state.rows = [];
		this.#state.confirmAbandon = false;
		this.#state.volumesChosen = null;
		this.#state.error = null;
		this.#state.loadFailed = false;
		host.open();
		this.#hints = new BriefingHints(this, () => host.draw());
		host.own(() => {
			this.#hints?.dispose();
			this.#hints = null;
		});
		host.element.addEventListener(SAGA_EVENT, (event) => this.#heard(event.detail));
		host.own(onLanguageChange(() => void this.#load(true)));
		this.#load(false);
		rebuildOnPackChange(this, () => void this.#load(false));
		fadeScreenIn(this);
	}
	#scroller() {
		return this.#host.alive ? this.#host.element.scrollerFor(this.#host.focusedElement()) : null;
	}
	/**
	* Asks for another screen through the host: input and draws stop while the request is out, and only an accepted one ends the visit.
	* A refused one gives the screen back.
	*/
	#go = (key, data) => this.#host.navigate(() => requestScreenAsync(this, key, data));
	/** What the page said (a tap, or the focus route's click on a stop). */
	#heard(detail) {
		if (this.#abandoning) return;
		const row = this.#featuredRow();
		switch (detail.type) {
			case "back":
				this.#go(SCENES.title, {});
				return;
			case "volume": return this.#feature(detail.number);
			case "cta":
				if (row) {
					const cta = ctaOfRow(row);
					if (cta.enabled) pressCta(this, row, cta, (key, data) => void this.#go(key, data), () => void this.#load(true));
				}
				return;
			case "alt": {
				const alt = row ? altsOf(row, this.#state.confirmAbandon)[detail.index] : void 0;
				if (row && alt?.enabled) pressAlt(row, alt, (key, data) => void this.#go(key, data), (target) => this.#startOver(target));
				return;
			}
			case "retry":
				this.#load(true);
				return;
			case "toggle-view": {
				const frame = campaignFrame(this);
				const next = stackedViewOf(this.#state, frame.phone) === "grid" ? "list" : "grid";
				this.#state.volumesChosen = next;
				rememberSagaVolumesView(next);
				this.#host.draw();
				const scroller = this.#scroller();
				if (scroller) scroller.scrollTop = 0;
				return;
			}
		}
	}
	#featuredRow() {
		return this.#state.rows.find((row) => row.volume.number === this.#state.featured) ?? this.#state.rows[0];
	}
	/** Reads the saved runs and the unlocks into the rows (the words and all). */
	async #fetchRows() {
		const [summaries] = await Promise.all([campaignService().storage.list(), refreshUnlocks().catch(() => false)]);
		const unlocked = unlocks();
		return campaignSagaRows(summaries, {
			customVolumes: customSagaVolumes(loadedPacks(), summaries),
			identityNameOf,
			waveLockOf: (campaignId) => unlocked.campaignLock(campaignId),
			openedByHandOf: (campaignId) => unlocked.campaignManual(campaignId)
		});
	}
	/**
	* Reads the shelf under the host's visit-scoped load: of overlapping reads (a pack change, a language switch, an unlock) only the
	* newest of an open visit answers, so an older, slower one never overwrites newer state.
	*/
	async #load(force, reconciling = false) {
		const epoch = this.#epoch;
		const outcome = await this.#host.load(reconciling ? "reconcile" : "rows", () => this.#fetchRows());
		const fresh = epoch === this.#epoch;
		if (settleRead(this.#state, outcome, {
			force,
			reconciling,
			failedLine: t("saga.loadFailed"),
			fresh
		})) this.#host.draw();
	}
	#feature(number) {
		if (this.#state.featured === number) return;
		this.#state.featured = number;
		this.#state.confirmAbandon = false;
		this.#state.error = null;
		this.#host.draw();
	}
	/**
	* Start over asks twice; the second archives the run and opens a new roster. The archive is this visit's: a leave or a reopen while
	* it is pending drops its answer. It keeps the page's hold until the next screen takes over, and a failure lifts it and says so (a
	* second tap on Start over tries again).
	*/
	#startOver(row) {
		if (!this.#state.confirmAbandon) {
			this.#state.confirmAbandon = true;
			this.#host.draw();
			return;
		}
		this.#state.confirmAbandon = false;
		const runId = row.runId;
		if (!runId) return;
		this.#state.error = null;
		this.#abandoning = true;
		const page = this.#host.element;
		gatePanels([page], true);
		const target = campaignStartTarget(row.volume.campaignId);
		const scope = this.#host.scope();
		const alive = () => !scope.signal.aborted;
		archiveRun({
			abandon: () => archiveRunOf(campaignService(), runId),
			navigate: () => scope.navigate(() => requestScreenAsync(this, target.key, target.data)),
			alive,
			reconcile: async () => {
				if (!alive()) return;
				this.#epoch++;
				this.#state.refreshing = true;
				scope.draw();
				await this.#load(true, true);
				if (!alive()) return;
				this.#epoch++;
				this.#state.refreshing = false;
				this.#release(page);
				scope.draw();
			},
			failed: () => {
				this.#release(page);
				this.#state.error = t("saga.abandonFailed");
				scope.draw();
			}
		});
	}
	/** Gives the page back (the run's buttons are drawn from the model, which says whether they are on). */
	#release(page) {
		this.#abandoning = false;
		gatePanels([page], false);
	}
};
export { CampaignSagaScene };
