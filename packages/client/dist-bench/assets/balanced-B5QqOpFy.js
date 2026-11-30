import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { t as inputDevice } from "./input-device-Dd1CTaHi.js";
import { i as openExternal } from "./platform-gHsC5gzk.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { a as requestScreenAsync, n as fadeScreenIn } from "./transitions-BhnwY3dE.js";
import { _t as balancedStopOrder, bt as withBalanced, ft as BALANCED_CREDIT, gt as balancedStartOf, ht as balancedScreenOf, mt as balancedPaneOf, pt as NORMAL_CHOICE, t as appSession, xt as withToggle } from "./session-DZB5jeGQ.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i } from "./dom-ring-DIjOu6gq.js";
import "./mc-campaign-page-DcZbl1R4.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { a as campaignFrame } from "./campaign-chrome-CWcGWpa0.js";
import { r as campaignFadeFillOf } from "./campaign-fade-color-CRhKLZyF.js";
import { t as pageArtOf } from "./page-art-DUEtZtnF.js";
import { n as BriefingHints, t as CampaignHost } from "./campaign-host-mB1wiS-j.js";
// src/components/balanced/balanced.types.ts
/**
* What the Balanced prompt says to the scene: one `mc-balanced` event whose `detail` is a `BalancedEvent` (the feature's own events
* share one name, `packages/ui/ARCHITECTURE.md`; it is in `GUARDED_EVENTS`, `dom/dom-region.ts`). `back` leaves for the Cover, `mode`
* picks Play as normal or Rebalance, `toggle` flips one extra-challenge toggle, `credit` opens the write-up, `continue` goes to the Roster.
*/
var BALANCED_EVENT = "mc-balanced";
// src/components/balanced/balanced.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against BalancedEvent). */
var BALANCED_FEATURE = defineFeature(BALANCED_EVENT, {
	back: {},
	continue: {},
	credit: {},
	mode: { balanced: ["boolean"] },
	toggle: { id: ["string"] }
});
// src/components/balanced/mc-balanced-option/mc-balanced-option.styles.ts
var McBalancedOptionStyles = i`
  :host {
    display: block;
    min-width: 0;
  }
  button {
    all: unset;
    box-sizing: border-box;
    display: flex;
    align-items: flex-start;
    gap: 12px;
    width: 100%;
    min-height: 64px;
    padding: 14px;
    cursor: pointer;
    background: var(--mc-fill-card);
    color: var(--mc-text-ink);
    border: 2px solid var(--mc-line-ink);
  }
  button[data-chosen] {
    border: 4px solid var(--mc-line-red);
    padding: 12px;
  }
  button:hover {
    filter: brightness(0.97);
  }
  button:focus-visible {
    outline: 3px solid var(--mc-line-red);
    outline-offset: 2px;
  }
  .mark {
    flex: none;
    position: relative;
    width: 20px;
    height: 20px;
    box-sizing: border-box;
    border: 2px solid var(--mc-line-ink);
  }
  .mark.radio {
    border-radius: 50%;
  }
  button[data-chosen] .mark.radio::after {
    content: "";
    position: absolute;
    inset: 3px;
    border-radius: 50%;
    background: var(--mc-fill-red);
  }
  button[data-chosen] .mark.check::after {
    content: "";
    position: absolute;
    left: 5px;
    top: 1px;
    width: 5px;
    height: 10px;
    border: solid var(--mc-line-red);
    border-width: 0 3px 3px 0;
    transform: rotate(40deg);
  }
  .text {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .title {
    font-family: var(--mc-font-display);
    font-size: 17px;
  }
  .detail {
    font-size: 13px;
    opacity: 0.75;
    line-height: 1.3;
  }
  .badge {
    flex: none;
    padding: 3px 8px;
    min-width: 36px;
    text-align: center;
    font-weight: 800;
    font-size: var(--mc-small-11);
    letter-spacing: 0.8px;
    border: 2px solid var(--mc-line-ink);
  }
  .badge[data-chosen] {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
`;
// src/components/balanced/mc-balanced-option/McBalancedOption.ts
/**
* # Balanced option
* One whole-row choice on the Balanced prompt: a radio ring (a mode) or a checkbox (a toggle), its name and one wrapped line, and a badge
* that says the state in words (SELECTED, ON, OFF), so the choice never rests on colour: the mark and the heavy red frame only echo it. The
* row is one native button (`role` radio or switch, `aria-checked`), the focus stop `model.stop`, and a press raises the `event` it was
* given.
*
* @element mc-balanced-option
* @prop model - `BalancedOptionModel`.
* @prop event - The `BalancedEvent` a press raises.
* @fires mc-balanced - `BalancedEvent`.
*/
var McBalancedOption = class extends i$1 {
	static styles = [ThemeStyles, McBalancedOptionStyles];
	static properties = {
		model: { attribute: false },
		event: { attribute: false }
	};
	#relay = new FeatureRelay(this, BALANCED_FEATURE);
	constructor() {
		super();
		this.model = null;
		this.event = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<button
      type="button"
      data-stop=${m.stop}
      role=${m.kind === "radio" ? "radio" : "switch"}
      aria-checked=${m.chosen ? "true" : "false"}
      ?data-chosen=${m.chosen}
      @click=${(event) => {
			event.stopPropagation();
			if (this.event) this.#relay.say(this.event);
		}}
    >
      <span class="mark ${m.kind}" aria-hidden="true"></span>
      <span class="text">
        <span class="title">${m.title.toLocaleUpperCase()}</span>
        <span class="detail">${m.detail}</span>
      </span>
      ${m.badge ? b`<span class="badge" ?data-chosen=${m.chosen}>${m.badge.toLocaleUpperCase()}</span>` : A}
    </button>`;
	}
};
// src/components/balanced/mc-balanced-option/mc-balanced-option.ts
if (!customElements.get("mc-balanced-option")) customElements.define("mc-balanced-option", McBalancedOption);
// src/components/balanced/mc-balanced-pane/mc-balanced-pane.styles.ts
var McBalancedPaneStyles = i`
  :host {
    display: block;
    min-width: 0;
    color: var(--mc-text-paper-on-ink, #f4efe4);
    --mc-text-ink: #f4efe4;
    --mc-line-ink: #f4efe4;
  }
  h2 {
    margin: 0 0 8px;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 25px;
    line-height: 1;
  }
  .intro,
  .note,
  .foot {
    margin: 0 0 10px;
    font-size: 14px;
    line-height: 1.35;
  }
  .foot {
    font-weight: 800;
  }
  h3 {
    margin: 8px 0 2px;
    font-size: var(--mc-small-11);
    letter-spacing: 1px;
  }
  ul {
    margin: 0 0 4px;
    padding: 0;
    list-style: none;
  }
  li {
    position: relative;
    padding-left: 16px;
    margin-bottom: 2px;
    font-size: 14px;
    line-height: 1.35;
  }
  li::before {
    content: "";
    position: absolute;
    left: 0;
    top: 0.5em;
    width: 5px;
    height: 5px;
    background: currentColor;
  }
  .toggles {
    display: flex;
    flex-direction: column;
    gap: 14px;
    margin-top: 6px;
  }
  mc-balanced-option {
    --mc-text-ink: #1c1a17;
    --mc-line-ink: #1c1a17;
  }
`;
// src/components/balanced/mc-balanced-pane/McBalancedPane.ts
/**
* # Balanced pane
* The text of the coloured side pane, in pale type: the heading of the option picked, its intro, "what changes" (or "the three that
* bite") as groups of square-bulleted lines, a footnote and, for Rebalance, the optional extra-challenge toggles as option rows. The pane's
* ground (the chosen colour, the box art over it, the veil) is the page's.
*
* @element mc-balanced-pane
* @prop model - `BalancedPaneModel`.
*/
var McBalancedPane = class extends i$1 {
	static styles = [ThemeStyles, McBalancedPaneStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<h2>${m.heading.toLocaleUpperCase()}</h2>
      <p class="intro">${m.intro}</p>
      <mc-section-header label=${m.groupsHeading} size="17"></mc-section-header>
      ${c(m.groups, (group) => group.heading, (group) => b`<section>
            <h3>${group.heading.toLocaleUpperCase()}</h3>
            <ul>
              ${group.lines.map((line) => b`<li>${line}</li>`)}
            </ul>
          </section>`)}
      <p class="foot">${m.footnote}</p>
      ${m.toggles ? b`<mc-section-header label=${m.toggles.heading} size="17"></mc-section-header>
              <p class="note">${m.toggles.note}</p>
              <div class="toggles">
                ${c(m.toggles.rows, (row) => row.stop, (row) => b`<mc-balanced-option
                      .model=${row}
                      .event=${{
			type: "toggle",
			id: row.stop.replace(/^toggle-/, "")
		}}
                    ></mc-balanced-option>`)}
              </div>` : A}`;
	}
};
// src/components/balanced/mc-balanced-pane/mc-balanced-pane.ts
if (!customElements.get("mc-balanced-pane")) customElements.define("mc-balanced-pane", McBalancedPane);
// src/views/balanced/mc-balanced-page/mc-balanced-page.styles.ts
/**
* The page: the box art faded across it, the ink bar, the body (the choice, and the coloured pane beside it flush to the right edge where
* it fits, else stacked below it; the body scrolls) and the ink action bar with Continue.
*/
var McBalancedPageStyles = i`
  :host {
    --gutter: 24px;
    --action-height: 88px;
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
  }
  :host([phone]) {
    --gutter: 16px;
    --action-height: 80px;
  }
  .body {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  :host([split]) .body {
    display: grid;
    /* The choice column and its two gutters (view/campaign-balanced-layout.ts): the pane starts where the old layout put it. */
    grid-template-columns: calc((100cqw - 72px) * 0.46 + 48px) minmax(0, 1fr);
    align-items: stretch;
  }
  :host([wide]) .body {
    grid-template-columns: calc(min(560px, max(400px, 40cqw)) + 48px) minmax(0, 1fr);
  }
  .choice {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    padding: var(--gutter);
  }
  h1 {
    margin: 0 0 2px;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 24px;
    line-height: 1;
  }
  .choice p {
    margin: 0;
    font-size: 14px;
    line-height: 1.4;
    opacity: 0.85;
  }
  .choice p.strong {
    font-weight: 800;
    opacity: 1;
    margin-bottom: 6px;
  }
  .modes {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-bottom: 6px;
  }
  .credit {
    height: 60px;
    --mc-button-size: 17px;
  }
  .pane {
    position: relative;
    isolation: isolate;
    box-sizing: border-box;
    padding: var(--gutter) 28px;
    background: var(--pane-ground);
  }
  :host([split]) .pane {
    min-height: 100%;
  }
  .pane-art {
    position: absolute;
    inset: 0;
    opacity: 0.34;
    z-index: -2;
    pointer-events: none;
  }
  .pane::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    background: color-mix(in srgb, var(--mc-fill-ink-on-hue) 34%, transparent);
    box-shadow: inset 0 0 0 3px color-mix(in srgb, var(--mc-fill-ink-on-hue) 34%, transparent);
    pointer-events: none;
  }
  :host([phone]) .pane {
    padding: 20px var(--gutter);
  }
  .bar {
    position: relative;
    flex: none;
    display: flex;
    justify-content: flex-end;
    align-items: center;
    box-sizing: border-box;
    height: var(--action-height);
    padding: 0 16px;
    background: var(--mc-fill-ink);
  }
  .cta {
    flex: 0 1 360px;
    min-width: 240px;
    height: 52px;
    --mc-button-size: 16px;
  }
  :host([phone]) .bar {
    padding: 0 12px;
  }
  :host([phone]) .cta {
    flex: 1 1 0;
    min-width: 0;
  }
`;
// src/views/balanced/mc-balanced-page/mc-balanced-page.ts
/**
* # Campaign Balanced (page)
* The prompt a Galaxy's Most Wanted run shows before the Roster, as one element that only composes: the box art faded across the page, the
* ink bar (Back to the Cover, "How to play"), the heading and why, the two mode cards (Play as normal, Rebalance), the credit button and
* the coloured pane (the option picked: its changes and, for Rebalance, the optional toggles), beside the choice where it fits and under
* it on a phone, and the ink action bar with the one Continue button. The body scrolls natively; Continue lives in the bar, outside it. The
* scene mounts it in a `DomRegion`, sets `model`, and listens for `mc-balanced` (a `BalancedEvent`); every control is a `data-stop`.
*
* @element mc-balanced-page
* @prop model - `BalancedPageModel`.
* @attr phone - Set from the model: tighter gutters.
* @attr split - Set from the model: the pane beside the choice.
* @fires mc-balanced - `BalancedEvent`.
*/
var McBalancedPage = class extends i$1 {
	static styles = [ThemeStyles, McBalancedPageStyles];
	static properties = {
		model: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		},
		split: {
			type: Boolean,
			reflect: true
		},
		wide: {
			type: Boolean,
			reflect: true
		}
	};
	#relay = new FeatureRelay(this, BALANCED_FEATURE);
	constructor() {
		super();
		this.model = null;
		this.phone = false;
		this.split = false;
		this.wide = false;
	}
	/** The scroller the stick and the page keys move. */
	get scroller() {
		return this.renderRoot.querySelector(".body");
	}
	willUpdate() {
		this.phone = this.model?.phone ?? false;
		this.split = this.model?.split ?? false;
		this.wide = this.model?.wide ?? false;
	}
	#say(event) {
		return (e) => {
			e.stopPropagation();
			this.#relay.say(event);
		};
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const bar = m.bar;
		const [normal, rebalance] = m.modes;
		return b`<mc-campaign-page
      .art=${m.art ? {
			...m.art,
			cover: {
				x: .5,
				y: .2
			}
		} : null}
      .heading=${bar.title}
      .backLabel=${bar.backLabel}
      .backGlyph=${bar.backGlyph}
      ?compact=${m.phone}
      @mc-campaign-back=${this.#say({ type: "back" })}
    >
      <div class="body" style=${`--pane-ground:${m.paneGround}`}>
        <div class="choice">
          <h1>${m.heading.toLocaleUpperCase()}</h1>
          <p>${m.paragraphs.why}</p>
          <p>${m.paragraphs.unofficial}</p>
          <p class="strong">${m.paragraphs.cost}</p>
          <div class="modes" role="radiogroup" aria-label=${m.heading}>
            <mc-balanced-option .model=${normal} .event=${{
			type: "mode",
			balanced: false
		}}></mc-balanced-option>
            <mc-balanced-option .model=${rebalance} .event=${{
			type: "mode",
			balanced: true
		}}></mc-balanced-option>
          </div>
          <mc-button
            class="credit"
            kind="secondary"
            display
            row
            subtitle-label
            data-stop="credit"
            .label=${m.credit.line}
            .subtitle=${`${m.credit.link} ↗`}
            @mc-press=${this.#say({ type: "credit" })}
          ></mc-button>
        </div>
        <div class="pane">
          ${m.art ? b`<mc-picture-tile
                  class="pane-art"
                  .picture=${{
			...m.art,
			cover: {
				x: .5,
				y: .2
			}
		}}
                  .frame=${0}
                ></mc-picture-tile>` : A}
          <mc-balanced-pane .model=${m.pane}></mc-balanced-pane>
        </div>
      </div>
      <div class="bar" slot="actions">
        <mc-hint-button
          class="cta"
          kind="primary"
          display
          row
          data-stop="cta"
          .label=${m.cta.label.toLocaleUpperCase()}
          chevron
          .glyph=${m.cta.glyph}
          @mc-press=${this.#say({ type: "continue" })}
        ></mc-hint-button>
      </div>
    </mc-campaign-page>`;
	}
};
if (!customElements.get("mc-balanced-page")) customElements.define("mc-balanced-page", McBalancedPage);
function balancedLayoutOf(width, gutter) {
	if (width < 700) {
		const primary = {
			x: gutter,
			width: width - gutter * 2
		};
		return {
			kind: "phone",
			primary,
			pane: null,
			paneInner: primary,
			textSize: 13,
			headingSize: 18,
			gap: 14
		};
	}
	if (width < 1e3) {
		const leftWidth = Math.floor((width - gutter * 3) * .46);
		const paneX = gutter * 2 + leftWidth;
		return {
			kind: "tablet",
			primary: {
				x: gutter,
				width: leftWidth
			},
			pane: {
				x: paneX,
				width: width - paneX
			},
			paneInner: {
				x: paneX + 28,
				width: width - paneX - 56
			},
			textSize: 14,
			headingSize: 19,
			gap: 16
		};
	}
	const leftWidth = Math.min(560, Math.max(400, Math.floor(width * .4)));
	const paneX = gutter * 2 + leftWidth;
	return {
		kind: "wide",
		primary: {
			x: gutter,
			width: leftWidth
		},
		pane: {
			x: paneX,
			width: width - paneX
		},
		paneInner: {
			x: paneX + 40,
			width: Math.min(680, width - paneX - 80)
		},
		textSize: width >= 1400 ? 15 : 14,
		headingSize: 20,
		gap: 18
	};
}
// src/scenes/campaign/balanced/page-model.ts
var modeOf = (stop, card) => ({
	stop,
	kind: "radio",
	title: card.title,
	detail: card.detail,
	chosen: card.selected,
	badge: card.selected ? t("balanced.selected") : ""
});
function balancedPageModelOf(input) {
	const { scene, choice } = input;
	const frame = campaignFrame(scene);
	const screen = balancedScreenOf(choice, input.expert);
	const pane = balancedPaneOf(choice);
	const back = t("balanced.back");
	return {
		phone: frame.phone,
		split: balancedLayoutOf(frame.width, frame.gutter).kind !== "phone",
		wide: balancedLayoutOf(frame.width, frame.gutter).kind === "wide",
		bar: {
			backLabel: frame.phone ? "◂" : back,
			backName: back.replace(/^◂\s*/, ""),
			title: screen.title,
			backGlyph: input.glyphs.back
		},
		art: pageArtOf(input.leases, input.campaignId),
		paneGround: cssOf(campaignFadeFillOf(appSession().settings.campaignFadeColor)),
		heading: screen.heading,
		paragraphs: {
			why: screen.why,
			unofficial: screen.unofficial,
			cost: screen.cost
		},
		modes: [modeOf("mode-normal", screen.normal), modeOf("mode-rebalance", screen.rebalance)],
		credit: {
			line: t("balanced.credit.line"),
			link: t("balanced.credit.link")
		},
		pane: {
			heading: pane.heading,
			intro: pane.intro,
			groupsHeading: pane.groupsHeading,
			groups: pane.groups,
			footnote: pane.footnote,
			toggles: pane.showToggles ? {
				heading: screen.togglesHeading,
				note: screen.togglesNote,
				rows: screen.toggles.map((row) => ({
					stop: `toggle-${row.id}`,
					kind: "check",
					title: row.label,
					detail: row.detail,
					chosen: row.on,
					badge: row.on ? t("balanced.on") : t("balanced.off")
				}))
			} : null
		},
		cta: {
			label: screen.cta,
			glyph: input.glyphs.cta
		}
	};
}
// src/scenes/campaign/balanced.ts
/**
* The Balanced prompt (issue #609): shown when a Galaxy's Most Wanted campaign is started, before the Roster. Play as
* normal (the default) or Rebalance the campaign, with the changes listed and optional toggles that put some
* challenge back. Everything it says and every verdict comes from `view/campaign-balanced-model.ts`.
*
* The whole screen is one page element over the canvas (`views/balanced/mc-balanced-page`, mounted by the shared campaign host,
* `shared/campaign-host.ts`), taking one typed model (`balanced/page-model.ts`) and raising one typed event, `mc-balanced`. This scene is
* the thin owner: the choice, the focus route and navigation. The body scrolls natively; Continue lives in the action bar, outside it.
*/
var CampaignBalancedScene = class extends __webpack_exports__default.Scene {
	#data = { campaignId: "" };
	#choice = NORMAL_CHOICE;
	#hints = null;
	#firstDraw = true;
	#host = new CampaignHost(this, {
		tag: "mc-balanced-page",
		paint: (page, leases) => {
			page.model = balancedPageModelOf({
				scene: this,
				leases,
				campaignId: this.#data.campaignId,
				choice: this.#choice,
				expert: this.#data.expertCampaign === true,
				glyphs: {
					back: this.#hints?.glyph("back") ?? null,
					cta: this.#hints?.glyph("confirm") ?? null
				}
			});
		},
		arrange: (keys) => balancedStopOrder(this.#choice).filter((key) => keys.includes(key)),
		route: () => ({
			onCancel: () => this.#back(),
			primary: () => "cta",
			onScroll: (_dx, dy) => this.#scrollBy(dy),
			onPage: (direction) => this.#scrollBy(direction * 400)
		})
	});
	constructor() {
		super(SCENES.campaignBalanced);
	}
	create(data) {
		this.#data = data;
		this.#choice = NORMAL_CHOICE;
		this.#firstDraw = true;
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		const host = this.#host;
		host.open();
		this.#hints = new BriefingHints(this, () => host.draw());
		host.own(() => {
			this.#hints?.dispose();
			this.#hints = null;
		});
		host.element.addEventListener(BALANCED_EVENT, (event) => this.#heard(event.detail));
		this.events.once(__webpack_exports__default.Scenes.Events.UPDATE, () => {
			host.draw();
			host.after(() => {
				if (!this.#firstDraw) return;
				this.#firstDraw = false;
				const mode = inputDevice().mode;
				if (mode === "pad" || mode === "keyboard") host.route.focusKey("mode-normal");
			});
		});
		fadeScreenIn(this);
	}
	#heard(detail) {
		switch (detail.type) {
			case "back": return this.#back();
			case "continue": return this.#continue();
			case "credit": return openExternal(BALANCED_CREDIT.url);
			case "mode":
				if (this.#choice.balanced === detail.balanced) return;
				this.#choice = withBalanced(this.#choice, detail.balanced);
				return this.#host.draw();
			case "toggle":
				this.#choice = withToggle(this.#choice, detail.id);
				return this.#host.draw();
		}
	}
	#back() {
		this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignCover, { campaignId: this.#data.campaignId }));
	}
	#continue() {
		const balanced = balancedStartOf(this.#choice);
		this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignRoster, {
			campaignId: this.#data.campaignId,
			...this.#data.expertCampaign ? { expertCampaign: true } : {},
			...balanced ? { balanced } : {}
		}));
	}
	#scrollBy(top) {
		if (this.#host.alive) this.#host.element.scroller?.scrollBy({ top });
	}
};
export { CampaignBalancedScene };
