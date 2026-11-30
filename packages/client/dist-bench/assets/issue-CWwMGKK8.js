import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { t as campaignCardsById } from "./campaign-pool-Ddw6KGNO.js";
import { a as issueStoryFor, c as storyFor, i as issueNumberOf } from "./story-BYbBQe1z.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { Dt as renderLogValue, n as campaignService } from "./session-DZB5jeGQ.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { a as requestScreenAsync, n as fadeScreenIn } from "./transitions-BhnwY3dE.js";
import { a as fieldIdWords, c as pluralizeFieldWord, i as deltaWords, t as FIELD_SHORT_LABEL } from "./campaign-run-model-Y4qcSKAv.js";
import { t as plainWriteRows } from "./campaign-write-words-CVaQIROA.js";
import { i as unlistedFieldIds, r as resolvedWritesOf } from "./campaign-log-deltas-B__wm1wm.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i } from "./dom-ring-DIjOu6gq.js";
import "./mc-campaign-page-DcZbl1R4.js";
import "./mc-campaign-status-8eNFsZki.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { n as BriefingHints, t as CampaignHost } from "./campaign-host-mB1wiS-j.js";
import { c as villainIn, r as issueTitleIn } from "./campaign-text-CSEVGMT0.js";
import { a as campaignFrame, f as villainPicture } from "./campaign-chrome-CWcGWpa0.js";
import { i as sourcePicture } from "./pictures-Bft3GQmN.js";
import { t as pageArtOf } from "./page-art-DUEtZtnF.js";
import { t as LOADING } from "./status-CRCWrZrg.js";
// src/components/issue/issue.types.ts
/**
* What the Issue detail page says to the scene: one `mc-issue` event whose `detail` is an `IssueEvent` (the feature's own events share one
* name, `packages/ui/ARCHITECTURE.md`; it is in `GUARDED_EVENTS`, `dom/dom-region.ts`). `back` leaves for the run, `reread` opens this
* issue's story again, `prev` and `next` walk the finished issues, `retry` tries a failed load again.
*/
var ISSUE_EVENT = "mc-issue";
// src/view/campaign-issue-model.ts
/**
* Issue detail (C07b, `scenes/campaign/issue.ts`): one finished node's every attempt and everything the winning
* attempt wrote to the log — the "ATTEMPTS" and "WROTE TO THE LOG" lists design §7 asks for.
*
* Round numbers are only shown when they can be read honestly. `CampaignHistoryEntry.gameId` names the `mc-saves`
* game (null once pruned); this module never invents a round from anything else, so a caller passing a
* `roundOf: (gameId) => number | null` decides how (or whether) a round is looked up, and a missing round is simply
* omitted from the detail line rather than guessed.
*/
/** A field's short word if one is known, else the printed sheet label, lowercased so it reads mid-sentence. */
/**
* A fuller word than `FIELD_SHORT_LABEL`'s Run-card brevity ("delay") — the "WROTE TO THE LOG" list has room for
* "delay counters", matching design tile 9's own "3 delay counters" line. Falls back to the Run screen's short
* word, then the sheet's own label, so an unmapped field still reads as *something* rather than its raw id.
*/
var WRITE_FIELD_LABEL = { delayCounters: "delay counters" };
function fieldLabelOf(definition) {
	const byId = new Map(definition.logFields.map((field) => [field.id, field.label]));
	return (fieldId) => WRITE_FIELD_LABEL[fieldId] ?? FIELD_SHORT_LABEL[fieldId] ?? byId.get(fieldId)?.toLowerCase() ?? fieldIdWords(fieldId);
}
function attemptDetail(entry) {
	if (entry.outcome === "won") {
		const writes = entry.steps.flatMap((step) => step.writes);
		const grants = entry.steps.flatMap((step) => step.grants);
		if (grants.length > 0) return grants.length === 1 ? t("issue.detail.grantedOne") : t("issue.detail.grantedMany", { count: grants.length });
		if (writes.length > 0) return t("issue.detail.wrote");
		return t("issue.detail.completed");
	}
	return t("issue.detail.restored");
}
/** Every write a step made, described the way design §7 asks for: a bold line, a short detail, a citation. */
function writeRowsOf(entry, fieldLabel, cardName, heroNameOfSeat, unlisted) {
	const rows = [];
	const seatOfCard = /* @__PURE__ */ new Map();
	for (const write of entry.steps.flatMap((step) => step.skipped ? [] : step.writes)) if (write.value.kind === "cardRef" && write.seatNumber !== null) seatOfCard.set(write.value.cardId, write.seatNumber);
	for (const group of resolvedWritesOf(entry, (fieldId) => !unlisted.has(fieldId))) {
		const { field, seatNumber, value, stepIndex, writeIndex, step } = group;
		if (value.kind === "cardRef") continue;
		if (value.kind === "flag" && !value.value) continue;
		if (value.kind === "cardList" && value.cardIds.length === 0) continue;
		if (value.kind === "number" && value.value === 0) continue;
		const hero = seatNumber !== null ? heroNameOfSeat(seatNumber) : null;
		const plain = plainWriteRows(field, value, hero, cardName);
		if (plain) {
			plain.forEach((row, rowIndex) => {
				rows.push({
					key: `write:${stepIndex}:${writeIndex}:${rowIndex}`,
					headline: row.headline,
					detail: row.detail,
					citation: step.citation,
					kind: "number"
				});
			});
			continue;
		}
		const base = value.kind === "flag" ? fieldLabel(field) : value.kind === "number" ? deltaWords(field, value.value, pluralizeFieldWord(fieldLabel(field), field, value.value)) : value.kind === "cardList" ? `+ ${value.cardIds.map((id) => cardName(id)).join(", ")}` : `${renderLogValue(value, cardName)} ${fieldLabel(field)}`;
		rows.push({
			key: `write:${stepIndex}:${writeIndex}`,
			headline: hero ? `${base} → ${hero}` : base,
			detail: step.text,
			citation: step.citation,
			kind: value.kind === "flag" ? "flag" : "number"
		});
	}
	entry.steps.forEach((step, stepIndex) => {
		if (step.skipped) return;
		const namedByListWrite = new Set(step.writes.flatMap((write) => write.value.kind === "cardList" ? write.value.cardIds : []));
		step.grants.forEach((grant, grantIndex) => {
			if (namedByListWrite.has(grant.cardId)) return;
			const hero = grantHeroName(seatOfCard, grant.cardId, heroNameOfSeat);
			const base = cardName(grant.cardId);
			const forRest = grant.permanence === "campaign" ? t("issue.forCampaign") : t("issue.forGame");
			rows.push({
				key: `grant:${stepIndex}:${grantIndex}`,
				headline: hero ? `${base} → ${hero}` : base,
				detail: hero ? t("issue.addedHero", {
					hero,
					when: forRest
				}) : t("issue.added", { when: forRest }),
				citation: step.citation,
				kind: "grant"
			});
		});
		step.removedFromCampaign.forEach((face, faceIndex) => {
			rows.push({
				key: `removed:${stepIndex}:${faceIndex}`,
				headline: t("issue.removed", { card: `${cardName(face.cardId)}${face.face ? ` (${face.face})` : ""}` }),
				detail: t("issue.removedDetail"),
				citation: step.citation,
				kind: "removed"
			});
		});
	});
	return rows;
}
function grantHeroName(seatOfCard, cardId, heroNameOfSeat) {
	const seatNumber = seatOfCard.get(cardId);
	return seatNumber === void 0 ? null : heroNameOfSeat(seatNumber);
}
/** Every seat's own printed name, resolved through the same `cardName` the rest of the row already uses. */
function heroNameOfSeatFrom(record, cardName) {
	return (seatNumber) => {
		const seat = record.seats.find((candidate) => candidate.seatNumber === seatNumber);
		return seat ? cardName(seat.identityCardId) : null;
	};
}
/** The finished node ids, in the definition's own printed order — the switcher and the "prev/next" walk it. */
function finishedNodeIds(record, definition) {
	return definition.graph.nodes.map((node) => node.id).filter((id) => record.position.resolved[id] !== void 0);
}
function campaignIssueModel(record, definition, _story, nodeId, cardName = (id) => id) {
	const node = definition.graph.nodes.find((candidate) => candidate.id === nodeId);
	if (!node) return null;
	const resolved = record.position.resolved[nodeId];
	const issueStory = issueStoryFor(definition.campaignId, nodeId);
	const attemptEntries = record.history.filter((entry) => entry.nodeId === nodeId);
	const attempts = attemptEntries.map((entry, index) => {
		const won = entry.outcome === "won";
		const headline = won ? t("issue.won") : t("issue.lost");
		return {
			index: index + 1,
			headline,
			detail: attemptDetail(entry),
			tag: won ? "KEPT" : "REWIND"
		};
	});
	const winning = attemptEntries.find((entry) => entry.outcome === "won") ?? null;
	const finished = finishedNodeIds(record, definition);
	const at = finished.indexOf(nodeId);
	const nodeIds = definition.graph.nodes.map((n) => n.id);
	return {
		nodeId,
		number: issueNumberOf(nodeIds, nodeId),
		totalIssues: nodeIds.length,
		villain: issueStory?.villain ?? node.label,
		title: issueStory?.title ?? node.label,
		won: resolved === "completed",
		recap: issueStory?.recap ?? "",
		attempts,
		writes: winning ? writeRowsOf(winning, fieldLabelOf(definition), cardName, heroNameOfSeatFrom(record, cardName), unlistedFieldIds(definition)) : [],
		prevNodeId: at > 0 ? finished[at - 1] ?? null : null,
		nextFinishedNodeId: at >= 0 && at < finished.length - 1 ? finished[at + 1] ?? null : null
	};
}
// src/components/issue/mc-issue-detail/mc-issue-detail.styles.ts
var McIssueDetailStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    color: var(--mc-text-ink);
  }
  .kicker {
    margin: 0;
    font-weight: 800;
    font-size: var(--mc-small-12);
    letter-spacing: 1px;
    opacity: 0.7;
  }
  .title {
    margin: 2px 0 12px;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 30px;
    line-height: 0.95;
  }
  .box {
    margin: 8px 0 18px;
    padding: 0;
    list-style: none;
    border: 2px solid var(--mc-line-ink);
    background: var(--mc-fill-paper);
  }
  .writes {
    flex: 1 1 auto;
    min-height: 60px;
    margin-bottom: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  li {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    min-height: 44px;
    padding: 8px 12px;
    box-sizing: border-box;
    border-bottom: 1px solid color-mix(in srgb, var(--mc-line-ink) 15%, transparent);
  }
  li:last-child {
    border-bottom: 0;
  }
  .index {
    flex: none;
    width: 20px;
    font-family: var(--mc-font-display);
    font-size: 18px;
    opacity: 0.5;
  }
  .text {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .headline {
    font-weight: 800;
    font-size: 13px;
  }
  .detail {
    font-size: var(--mc-small-11);
    opacity: 0.7;
  }
  .tag {
    flex: none;
    align-self: center;
    font-weight: 700;
    font-size: var(--mc-small-11);
    letter-spacing: 0.6px;
    text-transform: uppercase;
    color: var(--mc-text-red);
  }
  .tag[data-kept] {
    color: var(--mc-text-heal);
  }
  .mark {
    flex: none;
    width: 8px;
    height: 8px;
    margin-top: 6px;
    background: var(--mc-fill-cost);
  }
  .mark.grant {
    background: var(--mc-fill-heal);
  }
  .mark.removed {
    background: var(--mc-fill-red);
  }
  .mark.flag {
    background: var(--mc-fill-caution);
  }
  .cite {
    flex: none;
    max-width: 38%;
    text-align: right;
    font-weight: 700;
    font-size: var(--mc-small-10);
    opacity: 0.5;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;
// src/components/issue/mc-issue-detail/McIssueDetail.ts
/**
* # Issue detail
* The right panel of an issue: its kicker ("#3 · VILLAIN"), its title in Bangers, the ATTEMPTS list (each with its words and a KEPT or
* REWIND tag) and the WROTE TO THE LOG list, which scrolls inside its own box. A write's marker is a square (green for a grant, red for a
* removal, yellow for a flag, blue for a number) with the kind in hidden words beside it, so the colour is never the only signal.
*
* @element mc-issue-detail
* @prop model - `IssueDetailModel`.
*/
var McIssueDetail = class extends i$1 {
	static styles = [ThemeStyles, McIssueDetailStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	/** The writes list's scroller, for the stick and the page keys. */
	get scroller() {
		return this.renderRoot.querySelector(".writes");
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<p class="kicker">${m.kicker}</p>
      <h2 class="title">${m.title}</h2>
      <mc-section-header label=${m.attemptsHeading} size="20"></mc-section-header>
      ${m.attempts.length > 0 ? b`<ul class="box attempts">
              ${c(m.attempts, (attempt) => attempt.key, (attempt) => b`<li>
                    <span class="index">${attempt.index}</span>
                    <span class="text">
                      <span class="headline">${attempt.headline}</span>
                      <span class="detail">${attempt.detail}</span>
                    </span>
                    <span class="tag" ?data-kept=${attempt.kept}>${attempt.tag}</span>
                  </li>`)}
            </ul>` : A}
      <mc-section-header label=${m.writesHeading} size="20"></mc-section-header>
      ${m.writes.length > 0 ? b`<ul class="box writes" tabindex="0">
              ${c(m.writes, (write) => write.key, (write) => b`<li>
                    <span class="mark ${write.kind}"></span>
                    <span class="sr">${write.kindLabel}</span>
                    <span class="text">
                      <span class="headline">${write.headline}</span>
                      <span class="detail">${write.detail}</span>
                    </span>
                    <span class="cite">${write.citation}</span>
                  </li>`)}
            </ul>` : A}`;
	}
};
// src/components/issue/mc-issue-detail/mc-issue-detail.ts
if (!customElements.get("mc-issue-detail")) customElements.define("mc-issue-detail", McIssueDetail);
// src/components/issue/mc-issue-villain/mc-issue-villain.styles.ts
var McIssueVillainStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    background: #1c1a17;
  }
  .art {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
  }
  mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .stamp {
    position: absolute;
    top: 10px;
    left: 10px;
  }
  .recap {
    flex: none;
    margin: 0;
    padding: 10px 12px;
    box-sizing: border-box;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    border: 2px solid var(--mc-line-ink-on-hue, var(--mc-text-ink-on-hue));
    font-style: italic;
    font-weight: 800;
    font-size: 12px;
    line-height: 1.3;
  }
`;
// src/components/issue/mc-issue-villain/McIssueVillain.ts
/**
* # Issue villain
* The issue's villain in colour on ink, with a WON or LOST stamp at the corner (the word carries the meaning, the fill only the look)
* and, under the picture, the issue's recap in the yellow caption box.
*
* @element mc-issue-villain
* @prop model - `IssueVillainModel`.
*/
var McIssueVillain = class extends i$1 {
	static styles = [ThemeStyles, McIssueVillainStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<div class="art">
        ${m.picture ? b`<mc-picture-tile
                .picture=${{
			...m.picture,
			cover: {
				x: .5,
				y: .12,
				centered: true
			}
		}}
                .frame=${0}
                ground="ink"
              ></mc-picture-tile>` : A}
        <mc-stamp class="stamp" tone=${m.won ? "heal" : "red"} label=${m.stamp}></mc-stamp>
      </div>
      ${m.recap ? b`<p class="recap">${m.recap.toLocaleUpperCase()}</p>` : A}`;
	}
};
// src/components/issue/mc-issue-villain/mc-issue-villain.ts
if (!customElements.get("mc-issue-villain")) customElements.define("mc-issue-villain", McIssueVillain);
// src/components/issue/issue.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against IssueEvent). */
var ISSUE_FEATURE = defineFeature(ISSUE_EVENT, {
	back: {},
	retry: {},
	next: {},
	reread: {},
	prev: {}
});
// src/views/issue/mc-issue-page/mc-issue-page.styles.ts
/**
* The page: the box art faded across it, the ink bar, the body (the villain beside the detail panel, stacked on a phone, where the body
* scrolls) and the ink action bar with the switcher and the REREAD button.
*/
var McIssuePageStyles = i`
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
    display: grid;
    grid-template-columns: minmax(0, 0.46fr) minmax(0, 0.54fr);
    gap: 24px;
    padding: var(--gutter);
    overflow: hidden;
  }
  :host([phone]) .body {
    display: flex;
    flex-direction: column;
    gap: 12px;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .villain {
    min-height: 0;
  }
  :host([phone]) .villain {
    flex: none;
    height: 220px;
  }
  .detail {
    min-height: 0;
  }
  :host([phone]) .detail {
    flex: none;
  }
  .bar {
    position: relative;
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    box-sizing: border-box;
    height: var(--action-height);
    padding: 0 var(--gutter);
    background: var(--mc-fill-ink);
  }
  .switcher {
    flex: none;
    display: flex;
    width: 180px;
    height: 44px;
    box-sizing: border-box;
    background: var(--mc-fill-paper);
    border: 2px solid var(--mc-line-paper, var(--mc-line-ink));
  }
  :host([phone]) .switcher {
    width: 140px;
  }
  .switcher > * {
    flex: 1 1 0;
    min-width: 0;
    --mc-button-size: 14px;
  }
  .off {
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--mc-text-ink);
    opacity: 0.3;
    font-weight: 800;
    font-size: 14px;
  }
  .reread {
    flex: 0 1 260px;
    min-width: 0;
    height: 62px;
    --mc-button-size: 16px;
  }
  :host([phone]) .reread {
    flex: 1 1 0;
  }
`;
// src/views/issue/mc-issue-page/mc-issue-page.ts
/**
* # Campaign Issue (page)
* One finished issue as one element that only composes: the box art faded across the page, the ink bar (Back to the run, the issue's
* title, FINISHED), the villain with its WON or LOST stamp and recap, the detail panel (attempts, and what the winning attempt wrote to the
* log) and the ink action bar with the previous / next switcher and REREAD. Wide it is two columns; a phone stacks them. While the issue
* loads, or when it cannot be shown, one message with Back (and Try again) takes its place. The scene mounts it in a `DomRegion`, sets
* `model`, and listens for `mc-issue` (an `IssueEvent`); every control is a `data-stop`.
*
* @element mc-issue-page
* @prop model - `IssuePageModel`.
* @attr phone - Set from the model: stacked columns, tighter gutters.
* @fires mc-issue - `IssueEvent`.
*/
var McIssuePage = class extends i$1 {
	static styles = [ThemeStyles, McIssuePageStyles];
	static properties = {
		model: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		}
	};
	#relay = new FeatureRelay(this, ISSUE_FEATURE);
	constructor() {
		super();
		this.model = null;
		this.phone = false;
	}
	/** The scroller the stick and the page keys move: the writes list on a wide page, the body where it stacks. */
	get scroller() {
		const writes = this.renderRoot.querySelector("mc-issue-detail")?.scroller ?? null;
		const body = this.renderRoot.querySelector(".body");
		return this.phone ? body : writes ?? body;
	}
	willUpdate() {
		this.phone = this.model?.phone ?? false;
	}
	#say(type) {
		return (event) => {
			event.stopPropagation();
			this.#relay.say({ type });
		};
	}
	#side(type, side) {
		return side.enabled ? b`<mc-button
          kind="onInk"
          display
          data-stop=${type}
          accessible-label=${side.name}
          .label=${side.label}
          @mc-press=${this.#say(type)}
        ></mc-button>` : b`<span class="off" aria-hidden="true">${side.label}</span>`;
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
              <mc-issue-villain class="villain" .model=${m.villain}></mc-issue-villain>
              <mc-issue-detail class="detail" .model=${m.detail}></mc-issue-detail>
            </div>`}
      ${m.reread ? b`<div class="bar" slot="actions">
              ${m.switcher ? b`<div class="switcher">
                      ${this.#side("prev", m.switcher.prev)}${this.#side("next", m.switcher.next)}
                    </div>` : A}
              <mc-hint-button
                class="reread"
                kind="primary"
                display
                data-stop="reread"
                .label=${m.reread.label.toLocaleUpperCase()}
                .glyph=${m.reread.glyph}
                @mc-press=${this.#say("reread")}
              ></mc-hint-button>
            </div>` : A}
    </mc-campaign-page>`;
	}
};
if (!customElements.get("mc-issue-page")) customElements.define("mc-issue-page", McIssuePage);
// src/scenes/campaign/issue/page-model.ts
function issuePageModelOf(input) {
	const { scene, status, model } = input;
	const frame = campaignFrame(scene);
	const back = t("issue.back");
	const bar = {
		backLabel: frame.phone ? "◂" : back,
		backName: back.replace(/^◂\s*/, ""),
		title: model ? t("issue.title", { number: model.number }) : t("issue.titleBare"),
		right: model ? t("issue.right").toLocaleUpperCase() : "",
		backGlyph: input.glyphs.back
	};
	const base = {
		phone: frame.phone,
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
			villain: null,
			detail: null,
			switcher: null,
			reread: null
		};
	}
	return {
		...base,
		status: null,
		villain: {
			picture: sourcePicture(input.leases, villainPicture(model.nodeId), {
				x: .5,
				y: .12,
				centered: true
			}),
			stamp: (model.won ? t("issue.won") : t("issue.lost")).toLocaleUpperCase(),
			won: model.won,
			recap: model.recap
		},
		detail: {
			kicker: `#${model.number} · ${villainIn(model.villain).toLocaleUpperCase()}`,
			title: issueTitleIn(input.campaignId, model.nodeId, model.title),
			attemptsHeading: t("issue.attempts"),
			attempts: model.attempts.map((attempt) => ({
				key: `attempt:${attempt.index}`,
				index: attempt.index,
				headline: attempt.headline,
				detail: attempt.detail,
				tag: attempt.tag === "KEPT" ? t("issue.tag.kept") : t("issue.tag.rewind"),
				kept: attempt.tag === "KEPT"
			})),
			writesHeading: t("issue.writes"),
			writes: model.writes.map((write) => ({
				key: write.key,
				headline: write.headline,
				detail: write.detail,
				citation: write.citation,
				kind: write.kind,
				kindLabel: t(`issue.kind.${write.kind}`)
			}))
		},
		switcher: {
			prev: {
				label: model.prevNodeId ? t("issue.prev", { number: model.number - 1 }) : "◂",
				name: t("issue.prevLabel"),
				enabled: model.prevNodeId !== null
			},
			next: {
				label: model.nextFinishedNodeId ? t("issue.next", { number: model.number + 1 }) : "▸",
				name: t("issue.nextLabel"),
				enabled: model.nextFinishedNodeId !== null
			}
		},
		reread: {
			label: t("issue.reread", { number: model.number }),
			glyph: input.glyphs.reread
		}
	};
}
// src/scenes/campaign/issue.ts
/**
* C07b — Issue detail: one finished node's attempts and everything the winning attempt wrote to the log.
*
* Wide (Campaign - Desktop #09): the villain in color with a WON stamp and a recap caption on the left, a paper
* panel on the right with the ATTEMPTS and WROTE TO THE LOG lists, a prev/next switcher and REREAD at the bottom.
* Phone composition stacks the same pieces.
*
* The whole screen is one page element over the canvas (`views/issue/mc-issue-page`, mounted by the shared campaign host,
* `shared/campaign-host.ts`), taking one typed model (`issue/page-model.ts`, from `view/campaign-issue-model.ts`, which owns all the
* data) and raising one typed event, `mc-issue`. This scene is the thin owner: the load (latest wins; a failure shows an error with Try
* again and Back), the focus route and navigation.
*/
var cardName = (id) => campaignCardsById().get(id)?.name ?? id;
var CampaignIssueScene = class extends __webpack_exports__default.Scene {
	#data = null;
	#model = null;
	#campaignId = "";
	#status = LOADING;
	#hints = null;
	#host = new CampaignHost(this, {
		tag: "mc-issue-page",
		paint: (page, leases) => {
			page.model = issuePageModelOf({
				scene: this,
				leases,
				campaignId: this.#campaignId,
				status: this.#status,
				model: this.#model,
				glyphs: {
					back: this.#hints?.glyph("back") ?? null,
					reread: this.#hints?.glyph("confirm") ?? null
				}
			});
		},
		route: () => ({
			onCancel: () => this.#back(),
			onTab: (direction) => this.#host.stops.get(direction < 0 ? "prev" : "next")?.activate(),
			primary: () => this.#host.stops.has("reread") ? "reread" : this.#host.stops.has("retry") ? "retry" : "status-back",
			onScroll: (_dx, dy) => this.#scrollBy(dy),
			onPage: (direction) => this.#scrollBy(direction * 400)
		})
	});
	constructor() {
		super(SCENES.campaignIssue);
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
		host.element.addEventListener(ISSUE_EVENT, (event) => this.#heard(event.detail));
		host.draw();
		fadeScreenIn(this);
		this.#load(data);
	}
	#heard(detail) {
		const data = this.#data;
		const model = this.#model;
		if (!data) return;
		switch (detail.type) {
			case "back": return this.#back();
			case "retry":
				this.#status = LOADING;
				this.#host.draw();
				this.#load(data);
				return;
			case "prev": return model?.prevNodeId ? this.#openNode(model.prevNodeId) : void 0;
			case "next": return model?.nextFinishedNodeId ? this.#openNode(model.nextFinishedNodeId) : void 0;
			case "reread":
				if (!model) return;
				this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignOpener, {
					runId: data.runId,
					nodeId: model.nodeId,
					returnTo: {
						key: SCENES.campaignIssue,
						data: {
							runId: data.runId,
							nodeId: model.nodeId
						}
					}
				}));
				return;
		}
	}
	async #load(data) {
		const fail = (message, retry) => {
			this.#model = null;
			this.#status = {
				kind: "error",
				message,
				retry
			};
			this.#host.draw();
		};
		const outcome = await this.#host.load("issue", async () => {
			const service = campaignService();
			const record = await service.load(data.runId);
			if (!record) return { failure: t("issue.notFound") };
			const campaignId = record.campaignId;
			const model = campaignIssueModel(record, service.definitionFor(record), storyFor(campaignId), data.nodeId, cardName);
			return model ? {
				campaignId,
				model
			} : { failure: t("issue.notPlayed") };
		});
		if (outcome.status === "stale") return;
		if (outcome.status === "error") return fail(t("issue.failed"), true);
		if ("failure" in outcome.value) return fail(outcome.value.failure, false);
		this.#campaignId = outcome.value.campaignId;
		this.#model = outcome.value.model;
		this.#status = null;
		this.#host.draw();
	}
	#back() {
		const data = this.#data;
		if (!data) return;
		this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignRun, { runId: data.runId }));
	}
	#openNode(nodeId) {
		const data = this.#data;
		if (!data) return;
		this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignIssue, {
			runId: data.runId,
			nodeId
		}));
	}
	#scrollBy(top) {
		if (this.#host.alive) this.#host.element.scroller?.scrollBy({ top });
	}
};
export { CampaignIssueScene };
