import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { G as i$1, J as b, K as A, V as ThemeStyles, X as i } from "./dom-ring-DIjOu6gq.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import { a as wonStandardOf } from "./campaign-saga-model-3j_yfo16.js";
import { t as CampaignTextStyles } from "./mc-campaign-status-8eNFsZki.js";
import { f as campaignRecordOf, u as campaignDefinitionIn } from "./pad-family-D_HkGtTP.js";
import { t as campaignCardsById } from "./campaign-pool-Ddw6KGNO.js";
import { t as cardDisplayName } from "./hero-names-Ca-JpI-O.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { a as campaignFrame, f as villainPicture, i as campaignCoverPicture } from "./campaign-chrome-CWcGWpa0.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { a as requestScreenAsync, n as fadeScreenIn } from "./transitions-BhnwY3dE.js";
import { n as campaignService, vt as balancedTagOf } from "./session-DZB5jeGQ.js";
import { c as storyFor } from "./story-BYbBQe1z.js";
import { c as villainIn, i as issueWordIn, n as campaignNameIn, r as issueTitleIn, s as taglineIn, t as blurbIn } from "./campaign-text-CSEVGMT0.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { i as ladderFieldOf, o as walletFieldsOf } from "./campaign-dossier-model-B8zHFgg3.js";
import { i as issueNumberOfRecord, r as currentNodeIdOf } from "./campaign-issue-pick-CS2gvvwT.js";
import { o as lostAtLineOf, t as FIELD_SHORT_LABEL } from "./campaign-run-model-Y4qcSKAv.js";
import { i as isMarketPendingChoice } from "./campaign-market-model-HvHsZO6F.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as routeUnfoldedGame } from "./unfolded-game-route-FL3Rm0e7.js";
import { i as onLanguageChange } from "./language-change-FOdj55m0.js";
import { n as BriefingHints, t as CampaignHost } from "./campaign-host-mB1wiS-j.js";
import { t as campaignStartTarget } from "./start-route-Cnh-V6vY.js";
import { i as sourcePicture } from "./pictures-Bft3GQmN.js";
// src/components/cover/cover.types.ts
/**
* What every Cover element says to the scene: one `mc-cover` event whose `detail` is a `CoverEvent`. A feature's own events share
* one name (`packages/ui/ARCHITECTURE.md`), and that name is in `GUARDED_EVENTS` (`dom/dom-region.ts`) so the region holds them
* back while its scene is not taking input. `back` is the Saga button, `cta` the one big button, `dossier`, `market` and `issues`
* the second row, `expert` the Expert campaign button.
*/
var COVER_EVENT = "mc-cover";
// src/components/cover/cover.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against CoverEvent). */
var COVER_FEATURE = defineFeature(COVER_EVENT, {
	back: {},
	cta: {},
	retry: {},
	dossier: {},
	market: {},
	issues: {},
	expert: {}
});
// src/components/cover/mc-cover-actions/mc-cover-actions.styles.ts
var McCoverActionsStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
    color: var(--mc-text-paper);
  }
  .progress {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-bottom: 4px;
  }
  .line {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    min-width: 0;
  }
  .roster {
    min-width: 0;
    --campaign-body-size: 12px;
    font-weight: 800;
  }
  .issue {
    flex: none;
    opacity: 0.5;
  }
  .cta {
    height: 62px;
    margin-bottom: 4px;
    --mc-button-size: 18px;
  }
  .pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .pair mc-button {
    min-width: 0;
    height: 64px;
    --mc-button-size: 20px;
  }
  .expert {
    height: 52px;
    --mc-button-size: 15px;
  }
`;
// src/components/cover/mc-cover-actions/McCoverActions.ts
/**
* # Cover actions
* From the top: the pips, with the roster at the left and "ISSUE 3 OF 5" at the right (a run only); the one big red button
* (Sign the roster, Read issue #3, Read the finale, Campaign lost), with the villain and the issue's title under it; Dossier
* beside The Market (a box with a Market) or Issues; and Expert campaign, which says in words whether it is ready. Every button is
* a focus stop (`cta`, `dossier`, `market` / `issues`, `expert`); one that cannot be pressed stays in place, dimmed, and
* presses nothing.
*
* @element mc-cover-actions
* @prop model - `CoverActionsModel`.
* @fires mc-cover - `CoverEvent`.
*/
var McCoverActions = class extends i$1 {
	static styles = [
		ThemeStyles,
		CampaignTextStyles,
		McCoverActionsStyles
	];
	static properties = { model: { attribute: false } };
	#relay = new FeatureRelay(this, COVER_FEATURE);
	constructor() {
		super();
		this.model = null;
	}
	#press(type, button) {
		return (event) => {
			event.stopPropagation();
			if (button.enabled) this.#relay.say({ type });
		};
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const { progress, cta, second, expert } = m;
		return b`${progress ? b`<div class="progress">
              <mc-campaign-pips .pips=${progress.pips} .label=${progress.pipsLabel} .height=${8}></mc-campaign-pips>
              <div class="line">
                <span class="roster body">${progress.roster}</span>
                ${progress.issue ? b`<span class="issue label">${progress.issue.toLocaleUpperCase()}</span>` : A}
              </div>
            </div>` : A}
      <mc-hint-button
        class="cta"
        kind="primary"
        display
        row
        data-stop="cta"
        .label=${cta.label.toLocaleUpperCase()}
        .subtitle=${cta.subtitle ?? ""}
        ?chevron=${cta.enabled}
        ?disabled=${!cta.enabled}
        .glyph=${cta.enabled ? cta.glyph : null}
        @mc-press=${this.#press("cta", cta)}
      ></mc-hint-button>
      ${second ? b`<div class="pair">
              <mc-button
                kind="onInk"
                display
                row
                subtitle-label
                data-stop="dossier"
                .label=${second.dossier.label.toLocaleUpperCase()}
                .subtitle=${(second.dossier.subtitle ?? "").toLocaleUpperCase()}
                ?disabled=${!second.dossier.enabled}
                @mc-press=${this.#press("dossier", second.dossier)}
              ></mc-button>
              <mc-button
                kind="onInk"
                display
                row
                subtitle-label
                data-stop=${second.other.stop}
                .label=${second.other.label.toLocaleUpperCase()}
                .subtitle=${(second.other.subtitle ?? "").toLocaleUpperCase()}
                ?disabled=${!second.other.enabled}
                @mc-press=${this.#press(second.other.stop, second.other)}
              ></mc-button>
            </div>` : A}
      <mc-button
        class="expert"
        kind="secondary"
        display
        row
        data-stop="expert"
        .label=${expert.label.toLocaleUpperCase()}
        .subtitle=${expert.subtitle ?? ""}
        ?chevron=${expert.chevron}
        ?disabled=${!expert.enabled}
        @mc-press=${this.#press("expert", expert)}
      ></mc-button>`;
	}
};
// src/components/cover/mc-cover-actions/mc-cover-actions.ts
if (!customElements.get("mc-cover-actions")) customElements.define("mc-cover-actions", McCoverActions);
// src/view/campaign-cover-title.ts
/**
* A box name split into two roughly-balanced lines by word count ("The Rise of Red Skull" → "The Rise of" / "Red Skull"): tries
* every split point and keeps whichever leaves the two lines closest in length. A one-word name (or an empty one) returns an empty
* second line.
*/
function balancedTwoLines(name) {
	const words = name.trim().split(/\s+/).filter(Boolean);
	if (words.length <= 1) return [name, ""];
	let best = {
		at: 1,
		score: Number.POSITIVE_INFINITY
	};
	for (let at = 1; at < words.length; at++) {
		const a = words.slice(0, at).join(" ");
		const b = words.slice(at).join(" ");
		const score = Math.abs(a.length - b.length);
		if (score < best.score) best = {
			at,
			score
		};
	}
	return [words.slice(0, best.at).join(" "), words.slice(best.at).join(" ")];
}
/** The size the Cover's title starts from, in px: big enough to nearly fill `maxHeight`, never past 96. It then shrinks to fit its width. */
function coverTitleSize(maxHeight, twoLines) {
	return Math.min(96, maxHeight / (twoLines ? 1.72 : .86));
}
// src/components/cover/mc-cover-title/mc-cover-title.styles.ts
var McCoverTitleStyles = i`
  :host {
    display: block;
    min-width: 0;
    --size: 96px;
    color: var(--mc-text-paper);
  }
  h1 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: var(--size);
    line-height: 0.86;
  }
  .line {
    display: block;
    white-space: nowrap;
    width: max-content;
  }
`;
// src/components/cover/mc-cover-title/McCoverTitle.ts
/**
* # Cover title
* The box name as two balanced lines in Bangers (a small tag may be slotted above them, as the tag slot), capitalised here so a spec reads the capitals the player does. Both lines take
* one size: `size` (the most the room's height allows), shrunk until the wider line fits the width it has (a refit when the width
* changes or the display face arrives).
*
* @element mc-cover-title
* @attr name - The box's name.
* @attr size - The largest size in px.
* @slot tag - A small tag above the lines.
*/
var McCoverTitle = class extends i$1 {
	static styles = [ThemeStyles, McCoverTitleStyles];
	static properties = {
		name: { type: String },
		size: { type: Number }
	};
	#resize = null;
	constructor() {
		super();
		this.name = "";
		this.size = 96;
	}
	connectedCallback() {
		super.connectedCallback();
		if (typeof ResizeObserver !== "undefined") {
			this.#resize = new ResizeObserver(() => this.#fit());
			this.#resize.observe(this);
		}
		document.fonts?.ready.then(() => {
			if (this.isConnected) this.#fit();
		});
	}
	disconnectedCallback() {
		this.#resize?.disconnect();
		this.#resize = null;
		super.disconnectedCallback();
	}
	updated() {
		this.#fit();
	}
	/** Both lines at the largest size, then a step smaller until neither runs past the width. */
	#fit() {
		const lines = [...this.renderRoot.querySelectorAll(".line")];
		if (lines.length === 0 || this.clientWidth === 0) return;
		let size = this.size;
		this.style.setProperty("--size", `${size}px`);
		while (size > 12 && lines.some((line) => line.scrollWidth > this.clientWidth)) {
			size -= 1;
			this.style.setProperty("--size", `${size}px`);
		}
	}
	render() {
		const [first, second] = balancedTwoLines(this.name);
		if (!first) return A;
		return b`<slot name="tag"></slot>
      <h1 aria-label=${this.name}>
        <span class="line">${first.toLocaleUpperCase()}</span
        >${second ? b`<span class="line">${second.toLocaleUpperCase()}</span>` : A}
      </h1>`;
	}
};
// src/components/cover/mc-cover-title/mc-cover-title.ts
if (!customElements.get("mc-cover-title")) customElements.define("mc-cover-title", McCoverTitle);
// src/views/cover/mc-cover-page/mc-cover-page.styles.ts
/**
* The page is one grid with each part placed once. Wide: the picture across the left 53% (Back at its corner, the tagline tag at its
* foot) and the ink panel's parts (chip, title, blurb, buttons) down the right column, the buttons kept to the bottom edge. A phone:
* the picture over the top 42% with the title and its tag across its foot, the blurb and the buttons under it. Where the parts do not
* fit the height, the page scrolls.
*/
var McCoverPageStyles = i`
  :host {
    --pad: 36px;
    position: relative;
    display: grid;
    grid-template-columns: 53fr 47fr;
    grid-template-rows: auto auto auto 1fr;
    width: 100%;
    height: 100%;
    overflow-x: hidden;
    overflow-y: auto;
    overscroll-behavior: contain;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .art {
    grid-column: 1;
    grid-row: 1 / 5;
    position: relative;
    min-height: 0;
    overflow: hidden;
  }
  .art mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .back {
    position: absolute;
    left: 16px;
    top: 16px;
    z-index: 2;
    min-width: 84px;
    height: 38px;
    --mc-button-size: 14px;
  }
  .tag {
    position: absolute;
    left: 24px;
    bottom: 24px;
    z-index: 1;
    --stamp-height: 26px;
    --stamp-size: 12px;
    --stamp-pad: 10px;
    transform: rotate(-2.3deg);
  }
  .chip {
    grid-column: 2;
    grid-row: 1;
    justify-self: start;
    margin: var(--pad) var(--pad) 0;
    --stamp-height: 26px;
    --stamp-pad: 10px;
    --stamp-size: 9px;
  }
  .title {
    grid-column: 2;
    grid-row: 2;
    min-width: 0;
    padding: 28px var(--pad) 0;
  }
  .blurb {
    grid-column: 2;
    grid-row: 3;
    margin: 18px var(--pad) 0;
    font-weight: 700;
    font-size: 13px;
    line-height: 1.5;
    opacity: 0.75;
  }
  .actions {
    grid-column: 2;
    grid-row: 4;
    align-self: end;
    padding: 24px var(--pad) var(--pad);
  }
  /* Phone: the picture over the top, the title across its foot, the panel under it. */
  :host([phone]) {
    --pad: 16px;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(260px, 42cqh) auto 1fr;
    container-type: size;
  }
  :host([phone]) .art {
    grid-column: 1;
    grid-row: 1;
  }
  :host([phone]) .art::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 160px;
    background: color-mix(in srgb, var(--mc-fill-ink) 60%, transparent);
  }
  :host([phone]) .title {
    grid-column: 1;
    grid-row: 1;
    align-self: end;
    z-index: 1;
    padding: 0 16px 14px;
  }
  :host([phone]) .tag {
    position: static;
    display: inline-flex;
    margin-bottom: 8px;
  }
  :host([phone]) .chip {
    position: absolute;
    right: 16px;
    top: 16px;
    margin: 0;
    z-index: 2;
  }
  :host([phone]) .blurb {
    grid-column: 1;
    grid-row: 2;
    margin: 14px var(--pad) 0;
    font-size: 12px;
  }
  :host([phone]) .actions {
    grid-column: 1;
    grid-row: 3;
    padding: 14px var(--pad) var(--pad);
  }
`;
// src/views/cover/mc-cover-page/mc-cover-page.ts
/** The room the phone's chip leaves for the dark mode toggle that hangs at the top centre, beside Back. */
var TOGGLE_ROOM = 215;
/**
* # Campaign Cover (page)
* The box's own cover page as one element that only composes, each part once and placed by the page's grid: the picture (the box's key
* art), Back, the yellow tagline tag (slotted into the title, so a phone stacks it over the title), the box chip, the huge title, the
* blurb and the foot of buttons (`mc-cover-actions`). A phone's chip gives way to the box code alone where the whole would reach under the
* dark mode toggle. The scene mounts it in a `DomRegion`, sets `model`, and listens for `mc-cover` (a `CoverEvent`); every control is a
* `data-stop`.
*
* @element mc-cover-page
* @prop model - `CoverPageModel`.
* @attr phone - Set from the model: the phone arrangement.
* @fires mc-cover - `CoverEvent`.
*/
var McCoverPage = class extends i$1 {
	static styles = [ThemeStyles, McCoverPageStyles];
	static properties = {
		model: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		},
		short: { state: true }
	};
	#relay = new FeatureRelay(this, COVER_FEATURE);
	#measured = "";
	constructor() {
		super();
		this.model = null;
		this.phone = false;
		this.short = false;
	}
	/** The scroller the stick and the page keys move: the page itself. */
	get scroller() {
		return this;
	}
	willUpdate() {
		this.phone = this.model?.phone ?? false;
	}
	updated() {
		const m = this.model;
		const chip = this.renderRoot.querySelector(".chip");
		if (!m || !m.phone || !chip) {
			if (this.short) this.short = false;
			return;
		}
		const key = `${m.chip}|${this.clientWidth}`;
		if (key === this.#measured) return;
		this.#measured = key;
		const fitsWhole = () => chip.offsetWidth <= this.clientWidth - 16 - TOGGLE_ROOM;
		if (this.short) {
			this.short = false;
			this.updateComplete.then(() => {
				if (!fitsWhole()) this.short = true;
			});
		} else if (!fitsWhole()) this.short = true;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const chip = m.phone && this.short ? m.chipShort : m.chip;
		return b`<div class="art">
        ${m.art ? b`<mc-picture-tile .picture=${{
			...m.art,
			cover: {
				x: .5,
				y: .1
			},
			fill: "var(--mc-fill-ink)"
		}} .frame=${0}></mc-picture-tile>` : A}
      </div>
      <mc-hint-button
        class="back"
        kind="onInk"
        display
        hug
        data-stop="back"
        .label=${m.backLabel}
        .glyph=${m.backGlyph}
        @mc-press=${(event) => {
			event.stopPropagation();
			this.#relay.say({ type: "back" });
		}}
      ></mc-hint-button>
      <mc-stamp class="chip" tone="outline" label=${chip.toLocaleUpperCase()}></mc-stamp>
      <mc-cover-title class="title" .name=${m.name} .size=${m.titleSize}>
        <mc-stamp slot="tag" class="tag" tone="caution" label=${m.tagline}></mc-stamp>
      </mc-cover-title>
      <p class="blurb">${m.blurb}</p>
      ${m.actions ? b`<mc-cover-actions class="actions" .model=${m.actions}></mc-cover-actions>` : m.error ? b`<mc-campaign-status
                class="actions"
                kind="error"
                message=${m.error.message}
                retry-label=${m.error.retryLabel.toLocaleUpperCase()}
                @mc-campaign-retry=${(event) => {
			event.stopPropagation();
			this.#relay.say({ type: "retry" });
		}}
              ></mc-campaign-status>` : A}`;
	}
};
if (!customElements.get("mc-cover-page")) customElements.define("mc-cover-page", McCoverPage);
// src/view/campaign-cover-model.ts
var defaultIdentityNameOf = (id) => id;
function coverModelOf(input) {
	const story = storyFor(input.campaignId);
	const identityNameOf = input.identityNameOf ?? defaultIdentityNameOf;
	const record = input.record;
	const definition = input.definition;
	const linearNodes = definition?.graph.kind === "linear" ? definition.graph.nodes : null;
	const total = linearNodes?.length ?? definition?.graph.nodes.length ?? 5;
	const finalScenarioId = (linearNodes?.at(-1)?.scenario.kind === "fixed" ? linearNodes.at(-1).scenario.scenarioId : null) ?? story?.issues.at(-1)?.nodeId ?? input.campaignId;
	const rosterNames = record ? record.seats.map((seat) => identityNameOf(seat.identityCardId)) : [];
	let issueNumber = null;
	let pips = Array.from({ length: total }, () => "empty");
	let nextIssueTitle = null;
	let nextIssueVillain = null;
	let finished = null;
	if (record && linearNodes) {
		const nextNodeId = record.position.nextNodeId;
		pips = linearNodes.map((node) => {
			if (node.id === nextNodeId) return "current";
			if (record.position.resolved[node.id] === "completed") return "done";
			return "empty";
		});
		if (nextNodeId) {
			const index = linearNodes.findIndex((n) => n.id === nextNodeId);
			issueNumber = index >= 0 ? index + 1 : null;
			const issueStory = story?.issues.find((i) => i.nodeId === nextNodeId) ?? null;
			nextIssueTitle = issueStory ? issueTitleIn(input.campaignId, issueStory.nodeId, issueStory.title) : null;
			nextIssueVillain = issueStory ? villainIn(issueStory.villain) : null;
		} else {
			finished = record.status;
			if (record.status === "won") pips = linearNodes.map(() => "done");
		}
	} else if (record && definition?.graph.kind === "choice") {
		const settled = Object.keys(record.position.resolved).length;
		if (record.status === "active") {
			issueNumber = Math.min(issueNumberOfRecord(definition, record), total);
			const nodeId = currentNodeIdOf(record);
			const issueStory = nodeId ? story?.issues.find((i) => i.nodeId === nodeId) ?? null : null;
			nextIssueTitle = issueStory ? issueTitleIn(input.campaignId, issueStory.nodeId, issueStory.title) : null;
			nextIssueVillain = issueStory ? villainIn(issueStory.villain) : null;
			pips = Array.from({ length: total }, (_, i) => i < settled ? "done" : i === settled ? "current" : "empty");
		} else {
			finished = record.status;
			if (record.status === "won") pips = pips.map(() => "done");
		}
	} else if (record) finished = record.status === "active" ? null : record.status;
	const canReadIssue = record !== null && issueNumber !== null;
	const canOpenDossier = record !== null;
	const canOpenRun = record !== null;
	return {
		campaignId: input.campaignId,
		boxCode: input.boxCode,
		name: campaignNameIn(input.campaignId, input.name),
		blurb: story ? blurbIn(input.campaignId, story.blurb) : linearNodes ? t("campaign.fallback.blurbLinear", { Words: capitalize(issueWordIn(total)) }) : definition ? t("campaign.fallback.blurbChoice", { Words: capitalize(issueWordIn(total)) }) : "",
		tagline: story ? taglineIn(input.campaignId, story.tagline) : t("campaign.fallback.tagline", { words: issueWordIn(total) }),
		villainScenarioId: finalScenarioId,
		hasRun: record !== null,
		balancedTag: balancedTagOf(record?.modes),
		rosterNames,
		totalIssues: total,
		pips,
		issueNumber,
		nextIssueTitle,
		nextIssueVillain,
		finished,
		lostLine: record && linearNodes ? lostAtLineOf(record, linearNodes.map((node) => node.id)) : null,
		canReadIssue,
		canOpenDossier,
		canOpenRun,
		expertUnlocked: input.expertUnlocked,
		market: coverMarketOf(record, definition, identityNameOf),
		dossierSubtitle: dossierSubtitleOf(definition)
	};
}
var capitalize = (word) => word.slice(0, 1).toUpperCase() + word.slice(1);
/** "Wallets · Bounty ladder" for a box whose definition has both panels' shapes, else the default sentence — every
* word here is a panel the Dossier Overview actually shows (`campaign-dossier-model.ts`'s `dossierWallets`/
* `campaignDossierBountyLadder`), never invented copy. */
function dossierSubtitleOf(definition) {
	if (!definition) return t("cover.dossier.default");
	const parts = [];
	if (walletFieldsOf(definition)) parts.push(t("cover.dossier.wallets"));
	if (ladderFieldOf(definition)) parts.push(t("cover.dossier.ladder"));
	return parts.length > 0 ? parts.join(" · ") : t("cover.dossier.default");
}
/** THE MARKET's per-seat wallet summary, or null for a box with no Market at all (`walletFieldsOf`). */
function coverMarketOf(record, definition, identityNameOf) {
	if (!record || !definition) return null;
	const wallet = walletFieldsOf(definition);
	if (!wallet) return null;
	const unitLetter = (FIELD_SHORT_LABEL[wallet.currencyField] ?? wallet.currencyField).slice(0, 1).toUpperCase();
	return { seats: record.seats.map((seat) => {
		const balance = seat.fields[wallet.currencyField];
		const amount = balance?.kind === "number" ? balance.value : 0;
		return {
			heroName: identityNameOf(seat.identityCardId),
			balanceLabel: `${amount}${unitLetter}`
		};
	}) };
}
// src/scenes/campaign/cover/actions.ts
/**
* What the Cover's buttons say and where they go: the big button by the run's state, and the screen each of the others asks for. A
* press resolves to a screen (`CoverTarget`) and the scene asks for it through its host, which can refuse.
*/
/** The big button for the run's state: sign a fresh roster, read the next issue, read the finale, or the lost / over notes. */
function ctaOf(model) {
	if (!model.hasRun) return {
		title: t("cover.cta.sign"),
		enabled: true,
		go: () => campaignStartTarget(model.campaignId)
	};
	if (model.canReadIssue && model.issueNumber !== null) {
		const subtitle = model.nextIssueVillain && model.nextIssueTitle ? `${model.nextIssueVillain} · "${model.nextIssueTitle}"` : void 0;
		return {
			title: t("cover.cta.read", { number: model.issueNumber }),
			...subtitle !== void 0 ? { subtitle } : {},
			enabled: true,
			go: (runId) => ({
				key: SCENES.campaignOpener,
				data: { runId }
			})
		};
	}
	if (model.finished === "won") return {
		title: t("cover.cta.finale"),
		enabled: true,
		go: (runId) => ({
			key: SCENES.campaignFinale,
			data: { runId }
		})
	};
	if (model.finished === "lost") return {
		title: t("cover.cta.lost"),
		...model.lostLine ? { subtitle: model.lostLine } : {},
		enabled: true,
		go: (runId) => ({
			key: SCENES.campaignRun,
			data: { runId }
		})
	};
	return {
		title: t("cover.cta.over"),
		enabled: false
	};
}
/** The screen a press on the Cover means (null: nothing to hand over to). `marketOpenNow`: the runner's very next question is the Market's. */
function targetOf(event, model, runId, marketOpenNow) {
	switch (event.type) {
		case "back": return {
			key: SCENES.campaignSaga,
			data: {}
		};
		case "cta": return ctaOf(model).go?.(runId) ?? null;
		case "dossier": return {
			key: SCENES.campaignDossier,
			data: { runId }
		};
		case "market": return marketOpenNow ? {
			key: SCENES.campaignMarket,
			data: {
				runId,
				answers: []
			}
		} : {
			key: SCENES.campaignBriefing,
			data: { runId }
		};
		case "issues": return {
			key: SCENES.campaignRun,
			data: { runId }
		};
		case "expert": return campaignStartTarget(model.campaignId, true);
		case "retry": return null;
	}
}
// src/scenes/campaign/cover/load-state.ts
function coverLoadStateOf(runId, record, threw, finishedRefused = false) {
	if (threw) return "error";
	if (finishedRefused) return "finished";
	if (runId !== null && record === null) return "missing";
	return "ready";
}
// src/scenes/campaign/cover/page-model.ts
/** The box chip, with the run's "Balanced" marker when it was signed on the house rule (issue #609). */
var chipOf = (model) => model.balancedTag ? t("cover.chipBalanced", {
	box: model.boxCode,
	tag: model.balancedTag
}) : t("cover.chip", { box: model.boxCode });
function actionsModelOf(model, cta) {
	const button = ctaOf(model);
	const wallets = model.market?.seats.map((seat) => `${seat.heroName.split(" ")[0]} ${seat.balanceLabel}`).join(" · ");
	return {
		progress: model.hasRun && model.pips.length > 0 ? {
			pips: model.pips,
			pipsLabel: model.issueNumber !== null ? t("campaign.issueOf", {
				number: model.issueNumber,
				total: model.totalIssues
			}) : model.rosterNames.join(" · "),
			roster: model.rosterNames.join(" · "),
			issue: model.issueNumber !== null ? t("campaign.issueOf", {
				number: model.issueNumber,
				total: model.totalIssues
			}) : null
		} : null,
		cta: {
			label: button.title,
			subtitle: button.subtitle ?? null,
			enabled: button.enabled,
			glyph: cta
		},
		second: model.hasRun ? {
			dossier: {
				label: t("cover.dossier"),
				subtitle: model.dossierSubtitle,
				enabled: model.canOpenDossier
			},
			other: model.market ? {
				stop: "market",
				label: t("cover.market"),
				subtitle: wallets ?? null,
				enabled: model.canOpenDossier
			} : {
				stop: "issues",
				label: t("cover.issues"),
				subtitle: t("cover.issues.reread", { count: model.totalIssues }),
				enabled: model.canOpenRun
			}
		} : null,
		expert: {
			label: t("cover.expert.title"),
			subtitle: model.expertUnlocked ? t("cover.expert.ready") : t("cover.expert.locked"),
			enabled: model.expertUnlocked,
			chevron: model.expertUnlocked
		}
	};
}
function coverPageModelOf(model, frame, leases, glyphs, problem = null) {
	const picture = campaignCoverPicture(model.campaignId) ?? villainPicture(model.villainScenarioId);
	const twoLines = balancedTwoLines(model.name)[1] !== "";
	return {
		phone: frame.phone,
		art: sourcePicture(leases, picture, {
			x: .5,
			y: .1
		}),
		chip: chipOf(model),
		chipShort: model.boxCode,
		name: model.name,
		titleSize: coverTitleSize(frame.phone ? 100 : frame.height * .45, twoLines),
		tagline: model.tagline,
		blurb: model.blurb,
		backLabel: t("cover.back"),
		backGlyph: glyphs.back,
		actions: problem ? null : actionsModelOf(model, glyphs.cta),
		error: problem ? {
			message: t(problem === "missing" ? "cover.missing" : problem === "finished" ? "briefing.error.finishedGame" : "cover.loadFailed"),
			retryLabel: t("cover.retry")
		} : null
	};
}
// src/scenes/campaign/cover.ts
/**
* C01 — Campaign cover: the box's own cover page. Full-bleed villain art, the box's pitch, the roster and issue
* progress, and the one CTA that reads the next issue (or signs the roster, for a fresh volume).
*
* The whole screen is one page element over the canvas (`views/cover/mc-cover-page`): it composes the Cover's elements
* (`components/cover/`), takes one typed model and raises one typed event, `mc-cover` (`components/cover/cover.types.ts`). The scene
* is the thin owner: the shared campaign host (`shared/campaign-host.ts`: mount, render turns, art leases, focus route, visit
* lifetime), loading and navigation.
*
* All status/unlock/pips/labels come from `view/campaign-cover-model.ts`; this scene hands them over and wires presses.
*/
var cardOf = (id) => campaignCardsById().get(id);
var identityNameOf = (id) => {
	const card = campaignCardsById().get(id);
	return card ? cardDisplayName(card) : id;
};
/** The order the focus walks the page's stops. */
var ORDER = [
	"back",
	"cta",
	"dossier",
	"issues",
	"market",
	"expert",
	"retry"
];
var CampaignCoverScene = class extends __webpack_exports__default.Scene {
	#hints = null;
	#model = null;
	#runId = null;
	#campaignId = "";
	/** Whether the runner's very next question is Market-shaped: read without writing the run (`previewNextChoice`). */
	#marketOpenNow = false;
	/** The save would not open: the page offers a retry. */
	#problem = null;
	#host = new CampaignHost(this, {
		tag: "mc-cover-page",
		ready: () => this.#model !== null && this.#hints !== null,
		paint: (page, leases) => {
			page.model = coverPageModelOf(this.#model, campaignFrame(this), leases, {
				back: this.#hints.glyph("back"),
				cta: this.#hints.glyph("open")
			}, this.#problem);
		},
		arrange: (keys) => ORDER.filter((key) => keys.includes(key)),
		route: () => ({
			onCancel: () => this.#back(),
			primary: () => this.#problem ? "retry" : "cta",
			onScroll: (_dx, dy) => this.#host.element.scroller.scrollBy({ top: dy })
		})
	});
	constructor() {
		super(SCENES.campaignCover);
	}
	create(data) {
		this.cameras.main.setBackgroundColor(cssOf(surface.ink.hex));
		const host = this.#host;
		this.#campaignId = data.campaignId;
		this.#runId = data.runId ?? null;
		this.#model = null;
		this.#problem = null;
		this.#marketOpenNow = false;
		host.open();
		this.#hints = new BriefingHints(this, () => host.draw());
		host.own(() => {
			this.#hints?.dispose();
			this.#hints = null;
		});
		host.element.addEventListener(COVER_EVENT, (event) => this.#heard(event.detail));
		host.own(onLanguageChange(() => void this.#load()));
		this.#load();
		fadeScreenIn(this);
	}
	/**
	* Asks for another screen through the host: input and draws stop while the request is out, and only an accepted one ends the visit;
	* a refused one (a hand-over already under way, a chunk that would not load) gives the screen back.
	*/
	#go(target) {
		this.#host.navigate(() => requestScreenAsync(this, target.key, target.data));
	}
	#back() {
		this.#go({
			key: SCENES.campaignSaga,
			data: {}
		});
	}
	#heard(event) {
		if (event.type === "retry") return void this.#load();
		const model = this.#model;
		if (!model || this.#problem) return;
		const target = targetOf(event, model, this.#runId, this.#marketOpenNow);
		if (target) this.#go(target);
	}
	/**
	* Reads the run and the shelf under the host's visit-scoped load: a newer read of the cover (a language switch, a retry) wins and an
	* ended visit gets nothing, so the answer never builds a model for a later visit or navigates it. The campaign and run are the ones
	* it was asked about. Nothing here writes the run: the Market button's availability is a read-only preview.
	*/
	async #load() {
		const campaignId = this.#campaignId;
		const runId = this.#runId;
		const outcome = await this.#host.load("cover", async (signal) => {
			const [record, summaries] = await Promise.all([runId ? campaignService().load(runId) : Promise.resolve(null), campaignService().storage.list()]);
			if (signal.aborted) return null;
			let finishedRefused = false;
			if (record) {
				const routed = await routeUnfoldedGame(this, record, {
					alive: () => this.#host.alive && !signal.aborted,
					signal,
					navigate: (go) => this.#host.navigate(go)
				});
				if (routed.kind === "routed") return null;
				finishedRefused = routed.kind === "refused";
			}
			let marketOpenNow = false;
			const definition = campaignDefinitionIn(campaignId, record ?? void 0);
			if (record && definition && walletFieldsOf(definition)) try {
				const choice = record.attempt?.nodeId ?? record.position.nextNodeId ? await campaignService().previewNextChoice(record) : null;
				marketOpenNow = choice !== null && isMarketPendingChoice(choice, cardOf);
			} catch {
				marketOpenNow = false;
			}
			return {
				record,
				summaries,
				marketOpenNow,
				finishedRefused
			};
		});
		if (outcome.status === "stale" || outcome.status === "ok" && outcome.value === null) return;
		const read = outcome.status === "ok" ? outcome.value : null;
		const record = read?.record ?? null;
		const loadState = coverLoadStateOf(runId, record, outcome.status === "error", read?.finishedRefused ?? false);
		const content = campaignRecordOf(campaignId, record ?? void 0);
		const definition = campaignDefinitionIn(campaignId, record ?? void 0);
		this.#model = coverModelOf({
			campaignId,
			boxCode: content?.boxCode ?? "",
			name: content?.name ?? campaignId,
			record,
			definition,
			expertUnlocked: wonStandardOf(campaignId, read?.summaries ?? []),
			identityNameOf
		});
		this.#marketOpenNow = read?.marketOpenNow ?? false;
		this.#problem = loadState === "ready" ? null : loadState;
		this.#host.draw();
	}
};
export { CampaignCoverScene };
