import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { t as CAMPAIGNS } from "./src-DScCXzM6.js";
import { n as campaignPool, t as campaignCardsById } from "./campaign-pool-Ddw6KGNO.js";
import { Ft as campaignDeckSizeSplit, Nt as campaignDeckEditModel, jt as campaignDeckContextOf, lt as CAMPAIGN_RECORDS, n as campaignService } from "./session-DZB5jeGQ.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { a as requestScreenAsync, n as fadeScreenIn } from "./transitions-BhnwY3dE.js";
import { i as issueNumberOf } from "./story-BYbBQe1z.js";
import { a as nodesWritingField, o as walletFieldsOf } from "./campaign-dossier-model-B8zHFgg3.js";
import { a as marketCatalogOf, i as isMarketPendingChoice } from "./campaign-market-model-HvHsZO6F.js";
import { c as deckStatsOf } from "./deck-stats-DrA9y1mD.js";
import { n as aspectLabelOf } from "./seat-slots-DE40-gl0.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i } from "./dom-ring-DIjOu6gq.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import "./mc-campaign-page-DcZbl1R4.js";
import "./mc-campaign-status-8eNFsZki.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { n as BriefingHints, t as CampaignHost } from "./campaign-host-mB1wiS-j.js";
import { a as campaignFrame } from "./campaign-chrome-CWcGWpa0.js";
import { t as pageArtOf } from "./page-art-DUEtZtnF.js";
import { n as viewWithoutAttempt, t as frozenCardsOf } from "./read-only-record-D-68xbWp.js";
import { t as LOADING } from "./status-CRCWrZrg.js";
// src/components/frozen-deck/frozen-deck.types.ts
/**
* What the Frozen deck page says to the scene: one `mc-frozen-deck` event whose `detail` is a `FrozenDeckEvent` (the feature's own
* events share one name, `packages/ui/ARCHITECTURE.md`; it is in `GUARDED_EVENTS`, `dom/dom-region.ts`). `back` is the bar's Back,
* `done` the big button (it leaves the same way), `market` THE MARKET button, `retry` the one button of a failed load.
*/
var FROZEN_DECK_EVENT = "mc-frozen-deck";
// src/view/campaign-frozen-deck-model.ts
/**
* The frozen-deck screen (design tile 20, `Campaign - *.dc.html` "Deck edit — Expert"): what a seat's deck-edit
* step becomes once MC16 p. 5's Expert Campaign freeze has locked in (`campaign-deck-edit-model.ts`'s
* `frozenNonCampaignCardsOf`/`DECK_FREEZE_POLICY`) — a read-only summary of what's locked and what's still open,
* in place of the ordinary deck builder (`scenes/deck-builder.ts`).
*
* **Nothing here re-derives legality.** The frozen/non-frozen split itself is `campaignDeckEditModel`'s own
* `locked` mark (a campaign grant); this module only groups those same rows for display and adds the two things
* the builder's row shape doesn't carry: which issue a campaign card was bought in (`CampaignGrant.grantedAtNodeId`,
* read back through the definition's own node order — never a hard-coded issue count) and whether The Market is
* reachable from here right now.
*
* **The Market's own next-opens issue is found the same way `campaign-dossier-model.ts`'s Wallets panel finds its
* currency/card-list field pair** (`walletFieldsOf`) — by the shape of the definition's own `betweenGames` ops, not
* by campaign id. A box with no such pairing (MC10) never freezes in the first place (`DECK_FREEZE_POLICY` has no
* entry for it), so this module is only ever asked about a box that has one.
*/
/** The banner's words and the caption, read in the language of the moment (they were constants before the screen was translated). */
var frozenBannerReason = () => t("frozen.bannerReason");
var frozenDeckCaption = () => t("frozen.caption");
/** The printed freeze rule's own citation, by box — MC16 p. 5 (mandatory) / MC27 p. 6 (optional); see `DECK_FREEZE_POLICY` in `campaign-deck-edit-model.ts`. */
var FREEZE_CITATION_BY_CAMPAIGN = {
	gmw: {
		box: "MC16",
		page: 5
	},
	sm: {
		box: "MC27",
		page: 6
	}
};
function freezeCitationOf(campaignId) {
	const cite = FREEZE_CITATION_BY_CAMPAIGN[campaignId];
	return cite ? t("frozen.citation", {
		box: cite.box,
		page: cite.page
	}) : t("frozen.citationFallback");
}
/** `deckStatsOf`'s per-aspect grouping, folded into the one non-basic/non-hero/non-pool aspect a frozen deck ever carries. */
function chosenAspectCountOf(counts) {
	return counts.aggression + counts.justice + counts.leadership + counts.protection + counts.pool;
}
function aspectNamesOf(counts) {
	const names = [];
	if (counts.aggression > 0) names.push("aggression");
	if (counts.justice > 0) names.push("justice");
	if (counts.leadership > 0) names.push("leadership");
	if (counts.protection > 0) names.push("protection");
	if (counts.pool > 0) names.push("pool");
	return names;
}
function cardNameOf(pool, cardId) {
	return pool.find((card) => card.id === cardId)?.name ?? cardId;
}
/**
* "On its Enhanced side" rather than "Flipped to Shock Knuckles": MC27 p. 22's flip target usually shares its
* front's printed name (`SHIELD_TECH` in `campaigns/sm.ts`), so naming the face by the card's own name reads as if
* nothing changed. Prefers the flip side's own `subtitle` when the data carries one, falling back to "Enhanced"
* (the only face name MC27's own flips use) rather than the stored `face` value, which is a name, not a face label.
*/
function faceNoteOf(pool, cardId, face) {
	if (!face) return "";
	const subtitle = pool.find((candidate) => candidate.id === cardId)?.flipSide?.subtitle;
	return t("frozen.faceNote", { face: subtitle ?? t("frozen.faceDefault") });
}
function marketStatusOf(input) {
	if (input.nextPending) return isMarketPendingChoice(input.nextPending, input.cardOf) ? { kind: "openNow" } : { kind: "answerBriefingFirst" };
	if (!input.nextNodeId) return { kind: "noneRemaining" };
	const wallet = walletFieldsOf(input.definition);
	if (!wallet) return { kind: "noneRemaining" };
	const nodeIds = input.definition.graph.nodes.map((node) => node.id);
	const marketNodes = nodesWritingField(input.definition, wallet.cardListField);
	const nextIndex = nodeIds.indexOf(input.nextNodeId);
	const upcoming = marketNodes.find((node) => nodeIds.indexOf(node.id) >= nextIndex);
	return upcoming ? {
		kind: "opensAtIssue",
		issueNumber: issueNumberOf(nodeIds, upcoming.id)
	} : { kind: "noneRemaining" };
}
function marketHintOf(input) {
	const wallet = walletFieldsOf(input.definition);
	if (!wallet) return null;
	const balance = input.seatFields[wallet.currencyField];
	const units = balance?.kind === "number" ? balance.value : 0;
	const affordable = marketCatalogOf(input.pool).filter((card) => !input.grantedCardIdsCampaignWide.has(card.id)).find((card) => (card.unitCost ?? Infinity) <= units);
	return {
		balanceLabel: units === 1 ? t("frozen.balanceOne") : t("frozen.balanceMany", { units }),
		affordableCardName: affordable?.name ?? null
	};
}
/** The frozen-deck screen's whole view: `campaign-deck-edit-model.ts`'s row-level verdicts, folded into the summary this screen shows in place of the deck builder. */
function frozenDeckModelOf(input) {
	const nodeIds = input.definition.graph.nodes.map((node) => node.id);
	const frozenSinceIssueNumber = issueNumberOf(nodeIds, input.frozenAtNodeId);
	const frozenStats = deckStatsOf({ cards: input.frozenCards }, input.pool);
	const split = campaignDeckSizeSplit(input.editModel);
	const aspectNames = aspectNamesOf(frozenStats.countsByAspect);
	const hasMarket = walletFieldsOf(input.definition) !== null;
	const rows = [
		{
			id: "heroSet",
			count: frozenStats.countsByAspect.hero,
			label: t("frozen.row.heroSet"),
			sublabel: t("frozen.row.heroSetSub"),
			locked: true
		},
		{
			id: "aspect",
			count: chosenAspectCountOf(frozenStats.countsByAspect),
			label: aspectNames.length > 0 ? aspectLabelOf(aspectNames) : t("frozen.row.aspect"),
			sublabel: t("frozen.row.aspectSub"),
			locked: true
		},
		{
			id: "basic",
			count: frozenStats.countsByAspect.basic,
			label: t("frozen.row.basic"),
			sublabel: t("frozen.row.basicSub"),
			locked: true
		},
		{
			id: "campaignCards",
			count: split.pinned,
			label: hasMarket ? t("frozen.row.market") : t("frozen.row.campaign"),
			sublabel: hasMarket ? t("frozen.row.marketSub") : t("frozen.row.campaignSub"),
			locked: false
		}
	];
	const citation = freezeCitationOf(input.definition.campaignId);
	const campaignCards = input.grants.map((grant) => {
		const boughtIssueNumber = nodeIds.includes(grant.grantedAtNodeId) ? issueNumberOf(nodeIds, grant.grantedAtNodeId) : null;
		const faceNote = faceNoteOf(input.pool, grant.cardId, grant.face);
		return {
			cardId: grant.cardId,
			name: cardNameOf(input.pool, grant.cardId),
			boughtIssueNumber,
			note: boughtIssueNumber !== null ? `${faceNote}${t("frozen.granted", { number: boughtIssueNumber })}` : `${faceNote}${t("frozen.grantedUnknown")}`,
			citation,
			face: grant.face ?? null
		};
	});
	return {
		frozenSinceIssueNumber,
		bannerReason: frozenBannerReason(),
		totalCards: split.counted + split.pinned,
		countedCards: split.counted,
		campaignCardCount: split.pinned,
		rows,
		campaignCards,
		hasMarket,
		market: marketStatusOf(input),
		marketHint: marketHintOf(input),
		caption: frozenDeckCaption()
	};
}
/** The action bar's own label/enabled state for THE MARKET, from `model.market` alone. */
function frozenDeckMarketCta(market) {
	switch (market.kind) {
		case "openNow": return {
			enabled: true,
			reason: null
		};
		case "answerBriefingFirst": return {
			enabled: false,
			reason: t("frozen.market.answerFirst")
		};
		case "opensAtIssue": return {
			enabled: false,
			reason: t("frozen.market.opensAt", { number: market.issueNumber })
		};
		case "noneRemaining": return {
			enabled: false,
			reason: t("frozen.market.none")
		};
	}
}
// src/components/frozen-deck/mc-frozen-breakdown/mc-frozen-breakdown.styles.ts
var McFrozenBreakdownStyles = i`
  :host {
    display: block;
    box-sizing: border-box;
    min-width: 0;
    border: 2px solid var(--mc-line-ink);
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
  }
  .head {
    margin: 0;
    padding: 9px 12px;
    background: var(--mc-fill-parchment);
    font-style: italic;
    font-weight: 800;
    font-size: var(--mc-small-12);
    letter-spacing: 0.5px;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 56px;
    padding: 6px 12px;
    box-sizing: border-box;
    border-bottom: 1px solid color-mix(in srgb, var(--mc-line-ink) 15%, transparent);
  }
  li:last-child {
    border-bottom: 0;
  }
  .count {
    flex: none;
    width: 24px;
    text-align: center;
    font-family: var(--mc-font-display);
    font-size: 24px;
  }
  .text {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .label {
    font-weight: 800;
    font-size: 13px;
  }
  .sub {
    font-size: var(--mc-small-11);
    opacity: 0.7;
  }
  .badge {
    flex: none;
    padding: 4px 8px;
    min-width: 54px;
    box-sizing: border-box;
    text-align: center;
    font-weight: 700;
    font-size: var(--mc-small-10);
    letter-spacing: 0.6px;
    background: var(--mc-fill-heal);
    color: var(--mc-text-ink-on-hue);
  }
  .badge[data-locked] {
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
`;
// src/components/frozen-deck/mc-frozen-breakdown/McFrozenBreakdown.ts
/**
* # Frozen deck breakdown
* The box that says what the frozen deck is made of: a parchment header with the card count ("40 CARDS · 38 + 2 CAMPAIGN") and one
* row for each part (the hero set, the aspect, the basic cards, the campaign cards) with its count, its label, what it means and a
* LOCKED or OPEN badge. The badge's word is the meaning; its fill is only the look.
*
* @element mc-frozen-breakdown
* @prop model - `FrozenBreakdownModel`.
*/
var McFrozenBreakdown = class extends i$1 {
	static styles = [ThemeStyles, McFrozenBreakdownStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<p class="head">${m.header}</p>
      <ul>
        ${c(m.rows, (row) => row.key, (row) => b`<li>
              <span class="count">${row.count}</span>
              <span class="text">
                <span class="label">${row.label}</span>
                <span class="sub">${row.sublabel}</span>
              </span>
              <span class="badge" ?data-locked=${row.locked}>${row.badge}</span>
            </li>`)}
      </ul>`;
	}
};
// src/components/frozen-deck/mc-frozen-breakdown/mc-frozen-breakdown.ts
if (!customElements.get("mc-frozen-breakdown")) customElements.define("mc-frozen-breakdown", McFrozenBreakdown);
// src/components/frozen-deck/mc-frozen-open/mc-frozen-open.styles.ts
var McFrozenOpenStyles = i`
  :host {
    display: block;
    min-width: 0;
    color: var(--mc-text-ink);
  }
  ul {
    margin: 8px 0 0;
    padding: 0;
    list-style: none;
    border: 2px solid var(--mc-line-ink);
    background: var(--mc-fill-paper);
  }
  li {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    min-height: 44px;
    padding: 6px 10px;
    box-sizing: border-box;
    border-bottom: 1px solid color-mix(in srgb, var(--mc-line-ink) 15%, transparent);
  }
  li:last-child {
    border-bottom: 0;
  }
  .mark {
    flex: none;
    width: 8px;
    height: 8px;
    margin-top: 6px;
    background: var(--mc-fill-cost);
  }
  .mark.open {
    background: var(--mc-fill-heal);
  }
  .mark.closed {
    background: var(--mc-fill-ink);
    opacity: 0.3;
  }
  .text {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .name {
    font-weight: 800;
    font-size: 13px;
  }
  .note {
    font-size: var(--mc-small-11);
    opacity: 0.7;
  }
  .cite {
    flex: none;
    max-width: 40%;
    text-align: right;
    font-weight: 700;
    font-size: var(--mc-small-9);
    letter-spacing: 0.5px;
    opacity: 0.55;
  }
  .caption {
    margin: 16px 0 0;
    font-size: var(--mc-small-11);
    opacity: 0.7;
  }
`;
// src/components/frozen-deck/mc-frozen-open/McFrozenOpen.ts
/**
* # Frozen deck: still yours to change
* The heading and the boxed list of what can still change under the freeze: each campaign card (its name, its note and the
* rulebook page that names the freeze), then THE MARKET as one more row of the same shape (open, or why it is not), and a
* caption under the box. A row marker is a square that is solid while the Market is open; the words say it too.
*
* @element mc-frozen-open
* @prop model - `FrozenOpenModel`.
*/
var McFrozenOpen = class extends i$1 {
	static styles = [ThemeStyles, McFrozenOpenStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const market = m.market;
		return b`<mc-section-header label=${m.heading} size="20"></mc-section-header>
      ${m.cards.length > 0 || market ? b`<ul>
              ${c(m.cards, (card) => card.key, (card) => b`<li>
                    <span class="mark cost"></span>
                    <span class="text">
                      <span class="name">${card.name}</span>
                      <span class="note">${card.note}</span>
                    </span>
                    <span class="cite">${card.citation}</span>
                  </li>`)}
              ${market ? b`<li class="market">
                      <span class="mark ${market.open ? "open" : "closed"}"></span>
                      <span class="text">
                        <span class="name">${market.title}</span>
                        ${market.hint ? b`<span class="note">${market.hint}</span>` : A}
                      </span>
                    </li>` : A}
            </ul>` : A}
      <p class="caption">${m.caption}</p>`;
	}
};
// src/components/frozen-deck/mc-frozen-open/mc-frozen-open.ts
if (!customElements.get("mc-frozen-open")) customElements.define("mc-frozen-open", McFrozenOpen);
// src/components/frozen-deck/frozen-deck.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against FrozenDeckEvent). */
var FROZEN_DECK_FEATURE = defineFeature(FROZEN_DECK_EVENT, {
	back: {},
	retry: {},
	market: {},
	done: {}
});
// src/views/frozen-deck/mc-frozen-deck-page/mc-frozen-deck-page.styles.ts
/**
* The page: the box art faded across it, the ink bar, the body (the banner over the breakdown, and the open list, side by side where
* wide and stacked otherwise; it scrolls where they do not fit) and the ink action bar.
*/
var McFrozenDeckPageStyles = i`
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
    gap: var(--gutter);
    padding: var(--gutter);
    overflow-y: auto;
    overflow-x: clip;
    overscroll-behavior: contain;
  }
  .body > * {
    flex: none;
  }
  :host([wide]) .body {
    display: grid;
    grid-template-columns: minmax(0, 0.55fr) minmax(0, 0.45fr);
    align-items: start;
  }
  .left {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
  }
  .banner {
    box-sizing: border-box;
    padding: 14px 16px 16px;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    border: 2px solid var(--mc-line-ink-on-hue, var(--mc-text-ink-on-hue));
  }
  .banner p {
    margin: 0;
  }
  .title {
    font-family: var(--mc-font-display);
    font-size: 20px;
  }
  .reason {
    margin-top: 8px;
    font-size: 13px;
    line-height: 1.3;
    opacity: 0.85;
  }
  .bar {
    position: relative;
    flex: none;
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 12px;
    box-sizing: border-box;
    height: var(--action-height);
    padding: 0 16px;
    background: var(--mc-fill-ink);
  }
  .market,
  .done {
    flex: 0 1 200px;
    min-width: 120px;
    height: 52px;
    --mc-button-size: 16px;
  }
  :host([phone]) .bar {
    padding: 0 12px;
  }
  :host([phone]) .market,
  :host([phone]) .done {
    flex: 1 1 0;
    min-width: 0;
  }
`;
// src/views/frozen-deck/mc-frozen-deck-page/mc-frozen-deck-page.ts
/**
* # Frozen deck (page)
* The read-only summary an Expert campaign shows in place of the deck builder once the freeze has locked a seat's deck, composed in the
* shared campaign frame (`mc-campaign-page`: the faded box art, the ink bar with Back, the hero's name and EXPERT CAMPAIGN): the yellow freeze
* banner, the breakdown of what is locked and what is open, the list of what is still yours to change and, in the frame's action slot, the
* ink bar (THE MARKET beside Done). While it loads, or when the run cannot be read, the shared status (`mc-campaign-status`) stands in for all
* of it. The scene mounts it in a `DomRegion`, sets `model`, and listens for `mc-frozen-deck` (a `FrozenDeckEvent`); every control is a
* `data-stop`.
*
* @element mc-frozen-deck-page
* @prop model - `FrozenDeckPageModel`.
* @attr phone - Set from the model: tighter gutters, two buttons across the bar.
* @attr wide - Set from the model: the breakdown and the open list side by side.
* @fires mc-frozen-deck - `FrozenDeckEvent`.
*/
var McFrozenDeckPage = class extends i$1 {
	static styles = [ThemeStyles, McFrozenDeckPageStyles];
	static properties = {
		model: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		},
		wide: {
			type: Boolean,
			reflect: true
		}
	};
	#relay = new FeatureRelay(this, FROZEN_DECK_FEATURE);
	constructor() {
		super();
		this.model = null;
		this.phone = false;
		this.wide = false;
	}
	/** The scroller the stick and the page keys move. */
	get scroller() {
		return this.renderRoot.querySelector(".body");
	}
	willUpdate() {
		this.phone = this.model?.phone ?? false;
		this.wide = this.model?.wide ?? false;
	}
	#say = (type) => (event) => {
		event.stopPropagation();
		this.#relay.say({ type });
	};
	#market(m) {
		const market = m.market;
		if (!market) return A;
		return b`<mc-button
      class="market"
      kind="onInk"
      display
      pressable
      data-stop="market"
      .label=${market.label.toLocaleUpperCase()}
      ?disabled=${!market.enabled}
      .reason=${market.reason ?? ""}
      @mc-press=${(event) => {
			event.stopPropagation();
			if (market.enabled) this.#relay.say({ type: "market" });
		}}
    ></mc-button>`;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const bar = m.bar;
		return b`<mc-campaign-page
      .art=${m.art ? {
			...m.art,
			cover: {
				x: .5,
				y: .2
			}
		} : null}
      .heading=${bar.title}
      .right=${bar.right}
      .backLabel=${bar.backLabel}
      .backGlyph=${bar.backGlyph}
      ?compact=${m.phone}
      @mc-campaign-back=${this.#say("back")}
    >
      ${m.status ? b`<mc-campaign-status
              kind=${m.status.busy ? "loading" : "error"}
              .message=${m.status.message}
              .retryLabel=${m.status.retryLabel ?? ""}
              @mc-campaign-retry=${this.#say("retry")}
            ></mc-campaign-status>` : b`<div class="body">
              <div class="left">
                ${m.banner ? b`<div class="banner">
                        <p class="title">${m.banner.title}</p>
                        <p class="reason">${m.banner.reason}</p>
                      </div>` : A}
                <mc-frozen-breakdown .model=${m.breakdown}></mc-frozen-breakdown>
              </div>
              <mc-frozen-open class="right" .model=${m.open}></mc-frozen-open>
            </div>`}
      ${m.done ? b`<div class="bar" slot="actions">
              ${this.#market(m)}
              <mc-hint-button
                class="done"
                kind="primary"
                display
                data-stop="done"
                .label=${m.done.label.toLocaleUpperCase()}
                .glyph=${m.done.glyph}
                @mc-press=${this.#say("done")}
              ></mc-hint-button>
            </div>` : A}
    </mc-campaign-page>`;
	}
};
if (!customElements.get("mc-frozen-deck-page")) customElements.define("mc-frozen-deck-page", McFrozenDeckPage);
// src/scenes/campaign/frozen-deck/page-model.ts
/** Below this the two columns do not have room and the page stacks: `scenes/deck-builder.ts`'s own wide minimum. */
var WIDE_MIN_WIDTH = 1e3;
function frozenDeckPageModelOf(input) {
	const { scene, status, model } = input;
	const frame = campaignFrame(scene);
	const back = t("campaignStatus.back");
	const bar = {
		backLabel: frame.phone ? "◂" : back,
		backName: back.replace(/^◂\s*/, ""),
		title: input.heroName ? t("frozen.title", { name: input.heroName }) : t("frozen.titleFallback"),
		right: t("frozen.right").toLocaleUpperCase(),
		backGlyph: input.glyphs.back
	};
	const base = {
		phone: frame.phone,
		wide: frame.width >= WIDE_MIN_WIDTH && !frame.phone,
		bar,
		art: pageArtOf(input.leases, input.campaignId)
	};
	if (status || !model) {
		const state = status ?? { kind: "loading" };
		return {
			...base,
			status: {
				message: state.kind === "loading" ? t("campaignStatus.loading") : state.message,
				busy: state.kind === "loading",
				retryLabel: state.kind === "error" && state.retry ? t("campaignStatus.retry") : null
			},
			banner: null,
			breakdown: null,
			open: null,
			market: null,
			done: null
		};
	}
	const market = frozenDeckMarketCta(model.market);
	const hint = model.marketHint;
	return {
		...base,
		status: null,
		banner: {
			title: t("frozen.bannerTitle", { number: model.frozenSinceIssueNumber }),
			reason: model.bannerReason
		},
		breakdown: {
			header: t("frozen.header", {
				total: model.totalCards,
				counted: model.countedCards,
				campaign: model.campaignCardCount
			}).toLocaleUpperCase(),
			rows: model.rows.map((row) => ({
				key: row.id,
				count: row.count,
				label: row.label,
				sublabel: row.sublabel,
				badge: (row.locked ? t("frozen.badge.locked") : t("frozen.badge.open")).toLocaleUpperCase(),
				locked: row.locked
			}))
		},
		open: {
			heading: t("frozen.stillYours"),
			cards: model.campaignCards.map((card, index) => ({
				key: `${card.cardId}:${index}`,
				name: card.name,
				note: card.note,
				citation: card.citation
			})),
			market: model.hasMarket ? {
				open: market.enabled,
				title: market.enabled ? t("frozen.market.open") : market.reason ?? t("frozen.market.name"),
				hint: hint ? hint.affordableCardName ? t("frozen.canAfford", {
					balance: hint.balanceLabel,
					card: hint.affordableCardName
				}) : t("frozen.balanceOnly", { balance: hint.balanceLabel }) : null
			} : null,
			caption: model.caption
		},
		market: model.hasMarket ? {
			label: t("frozen.market.name"),
			enabled: market.enabled,
			reason: market.reason
		} : null,
		done: {
			label: t("frozen.done"),
			glyph: input.glyphs.done
		}
	};
}
// src/scenes/campaign/frozen-deck.ts
/**
* The frozen-deck screen (design tile 20, "Deck edit — Expert"): what `scenes/campaign/deck-edit.ts` shows in
* place of the ordinary deck builder once MC16 p. 5's Expert Campaign freeze has locked a seat's deck. A read-only
* summary — what's locked, what's still open (campaign cards), and when The Market next opens — never a second
* legality engine: every verdict comes from `view/campaign-frozen-deck-model.ts`'s `frozenDeckModelOf`, itself
* built on `campaignDeckEditModel`/`validateDeck`, the same functions the ordinary builder reads.
*
* The whole screen is one page element over the canvas (`views/frozen-deck/mc-frozen-deck-page`, mounted by the shared campaign host,
* `shared/campaign-host.ts`): it composes the elements of `components/frozen-deck/`, takes one typed model (`frozen-deck/page-model.ts`)
* and raises one typed event, `mc-frozen-deck`. This scene is the thin owner: the load, the focus route and navigation. A load that
* fails, or a run that is gone, shows the message with Back (and Try again for a failure that could pass) instead of sticking.
*
* **A display screen writes nothing.** `deck-edit.ts` (which routes here) already discarded a composed attempt and folded the legacy
* freeze opt-in into the run; this screen only reads, looking past a composed attempt in memory and reading the legacy opt-in too.
* THE MARKET's own enabled state is `campaignService().previewNextChoice`: the next question, read-only, never stored.
*/
var cardOf = (id) => campaignCardsById().get(id);
var CampaignFrozenDeckScene = class extends __webpack_exports__default.Scene {
	#data = null;
	#model = null;
	#status = LOADING;
	#campaignId = "";
	#hints = null;
	#host = new CampaignHost(this, {
		tag: "mc-frozen-deck-page",
		paint: (page, leases) => {
			page.model = frozenDeckPageModelOf({
				scene: this,
				leases,
				campaignId: this.#campaignId,
				heroName: this.#data?.title ?? null,
				status: this.#status,
				model: this.#model,
				glyphs: {
					back: this.#hints?.glyph("back") ?? null,
					done: this.#hints?.glyph("confirm") ?? null
				}
			});
		},
		route: () => ({
			onCancel: () => this.#goBack(),
			onPage: (direction) => this.#scrollBy(direction * 400),
			onScroll: (_dx, dy) => this.#scrollBy(dy),
			primary: () => this.#host.stops.has("done") ? "done" : this.#host.stops.has("retry") ? "retry" : "status-back"
		})
	});
	constructor() {
		super(SCENES.campaignFrozenDeck);
	}
	create(data) {
		this.#data = data;
		this.#model = null;
		this.#campaignId = "";
		this.#status = LOADING;
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		const host = this.#host;
		host.open();
		this.#hints = new BriefingHints(this, () => host.draw());
		host.own(() => {
			this.#hints?.dispose();
			this.#hints = null;
		});
		host.element.addEventListener(FROZEN_DECK_EVENT, (event) => this.#heard(event.detail));
		host.draw();
		fadeScreenIn(this);
		this.#load(data);
	}
	#heard(detail) {
		switch (detail.type) {
			case "back":
			case "done": return this.#goBack();
			case "market": {
				const data = this.#data;
				if (!data) return;
				this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignBriefing, { runId: data.runId }));
				return;
			}
			case "retry": {
				const data = this.#data;
				if (!data) return;
				this.#status = LOADING;
				this.#host.draw();
				this.#load(data);
				return;
			}
		}
	}
	#goBack() {
		const data = this.#data;
		if (!data) return;
		this.#host.navigate(() => requestScreenAsync(this, data.returnTo.key, data.returnTo.data));
	}
	#scrollBy(top) {
		if (this.#host.alive) this.#host.element.scroller?.scrollBy({ top });
	}
	#fail(message, retry = false) {
		this.#status = {
			kind: "error",
			message,
			retry
		};
		this.#host.draw();
	}
	async #load(data) {
		const outcome = await this.#host.load("frozen-deck", () => this.#read(data));
		if (outcome.status === "stale") return;
		if (outcome.status === "error") return this.#fail(t("frozen.failed"), true);
		const result = outcome.value;
		if (result.kind === "failure") return this.#fail(result.message);
		if (result.kind === "unfrozen") {
			if (!await this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignDeckEdit, {
				runId: data.runId,
				seatNumber: data.seatNumber,
				returnTo: data.returnTo
			})) && this.#host.alive) this.#fail(t("frozen.failed"), true);
			return;
		}
		this.#campaignId = result.campaignId;
		this.#model = result.model;
		this.#status = null;
		this.#host.draw();
	}
	async #read(data) {
		const service = campaignService();
		const record = await service.load(data.runId);
		if (!record) return {
			kind: "failure",
			message: t("frozen.notFound")
		};
		const current = viewWithoutAttempt(record);
		const seat = current.seats.find((candidate) => candidate.seatNumber === data.seatNumber);
		if (!seat) return {
			kind: "failure",
			message: t("frozen.noSeat", { number: data.seatNumber })
		};
		const campaignId = current.campaignId;
		const content = CAMPAIGN_RECORDS[campaignId];
		const definition = CAMPAIGNS[campaignId];
		if (!content || !definition) return {
			kind: "failure",
			message: t("frozen.noContent", { box: campaignId })
		};
		const frozenNonCampaignCards = frozenCardsOf(service, current, data.seatNumber);
		if (!frozenNonCampaignCards) return { kind: "unfrozen" };
		const context = campaignDeckContextOf(content, current, data.seatNumber, { frozenNonCampaignCards });
		const editModel = campaignDeckEditModel(seat.deck, campaignPool(), context, seat.grants);
		const nextPending = current.attempt?.nodeId ?? current.position.nextNodeId ? await service.previewNextChoice(record) : null;
		const grantedCardIdsCampaignWide = new Set(current.seats.flatMap((candidate) => candidate.grants.map((grant) => grant.cardId)));
		return {
			kind: "model",
			campaignId,
			model: frozenDeckModelOf({
				frozenCards: frozenNonCampaignCards,
				editModel,
				pool: campaignPool(),
				grants: seat.grants,
				definition,
				frozenAtNodeId: definition.graph.kind === "linear" ? definition.graph.nodes[0]?.id ?? "" : "",
				nextNodeId: current.position.nextNodeId,
				nextPending,
				cardOf,
				seatFields: seat.fields,
				grantedCardIdsCampaignWide
			})
		};
	}
};
export { CampaignFrozenDeckScene };
