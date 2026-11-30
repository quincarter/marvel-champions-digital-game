import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { t as campaignCardsById } from "./campaign-pool-Ddw6KGNO.js";
import { c as storyFor } from "./story-BYbBQe1z.js";
import { n as decodedBakedPicture } from "./picture-bake-client-DwJB9Jvy.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { n as campaignService, t as appSession } from "./session-DZB5jeGQ.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { a as requestScreenAsync, n as fadeScreenIn } from "./transitions-BhnwY3dE.js";
import { r as campaignRunModel } from "./campaign-run-model-Y4qcSKAv.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i } from "./dom-ring-DIjOu6gq.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import "./mc-campaign-page-DcZbl1R4.js";
import "./mc-campaign-status-8eNFsZki.js";
import "./mc-briefing-speech-bubble-Dzie7TKZ.js";
import "./mc-page-crop-CK3aZ4B6.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { n as BriefingHints, t as CampaignHost } from "./campaign-host-mB1wiS-j.js";
import { c as villainIn, n as campaignNameIn, r as issueTitleIn } from "./campaign-text-CSEVGMT0.js";
import { a as campaignFrame, f as villainPicture, o as campaignPagePicture } from "./campaign-chrome-CWcGWpa0.js";
import { i as sourcePicture } from "./pictures-Bft3GQmN.js";
import { t as pageArtOf } from "./page-art-DUEtZtnF.js";
import { t as LOADING } from "./status-CRCWrZrg.js";
import { t as routeUnfoldedGame } from "./unfolded-game-route-FL3Rm0e7.js";
// src/components/run/run.types.ts
/**
* What the Run page says to the scene: one `mc-run` event whose `detail` is a `RunEvent` (the feature's own events share one name,
* `packages/ui/ARCHITECTURE.md`; it is in `GUARDED_EVENTS`, `dom/dom-region.ts`). `open` opens a finished issue's detail, `read` opens it in
* the comic reader (a page-based box), `briefing` is the bar's big button, `finale` the won run's, `back` leaves for the Cover, `retry` tries a
* failed load again.
*/
var RUN_EVENT = "mc-run";
// src/dom/pixelated-crop.ts
/**
* A part of a picture as a tiny pixelated image a panel can show (`image-rendering: pixelated`), baked off the main thread
* (`art/picture-bake-client.ts`, `workers/picture-bake.worker.ts`): the sealed issues of The Run, where the real page must not read through.
* The answer is a data URL of a few dozen pixels; it is kept by what was asked, so a redraw asks again for nothing.
*/
var done = /* @__PURE__ */ new Map();
var waiting = /* @__PURE__ */ new Map();
var keyOf = (url, pixelate) => `${url}|${pixelate.crop.x},${pixelate.crop.y},${pixelate.crop.w},${pixelate.crop.h}|${pixelate.cells}`;
/** The pixelated picture asked for if it is ready, else undefined (and `pixelatedCrop` has been asked to make it). */
function pixelatedCropNow(url, pixelate) {
	return done.get(keyOf(url, pixelate));
}
/** Bakes `pixelate` of the picture at `url` and resolves to a data URL, or null when it cannot be made. */
function pixelatedCrop(url, pixelate) {
	const key = keyOf(url, pixelate);
	if (done.has(key)) return Promise.resolve(done.get(key) ?? null);
	let promise = waiting.get(key);
	if (!promise) {
		promise = decodedBakedPicture(url, {
			width: pixelate.cells,
			height: pixelate.cells
		}, false, pixelate).then((canvas) => canvas ? canvas.toDataURL("image/png") : null).catch(() => null).then((result) => {
			done.set(key, result);
			waiting.delete(key);
			return result;
		});
		waiting.set(key, promise);
	}
	return promise;
}
// src/components/run/run.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against RunEvent). */
var RUN_FEATURE = defineFeature(RUN_EVENT, {
	open: { nodeId: ["string"] },
	read: { nodeId: ["string"] },
	back: {},
	retry: {},
	briefing: {},
	finale: {}
});
// src/components/run/mc-run-issue/mc-run-issue.styles.ts
var McRunIssueStyles = i`
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    box-sizing: border-box;
    overflow: hidden;
    background: #1c1a17;
    color: var(--mc-text-paper);
  }
  :host([status="current"]) {
    background: var(--mc-fill-ink);
    border: 4px solid var(--mc-line-red);
  }
  :host([status="sealed"]) {
    background: #d9d2bd;
    color: var(--mc-text-ink);
    border: 2px solid color-mix(in srgb, var(--mc-line-ink) 30%, transparent);
  }
  :host([status="open"]) {
    background: var(--mc-fill-ink);
  }
  :host([status="finished"]) {
    background: #1c1a17;
  }
  .art {
    position: relative;
    flex: 1 1 0;
    min-height: 60px;
    overflow: hidden;
  }
  .pic {
    position: absolute;
    inset: 0;
  }
  .gray {
    filter: grayscale(1);
  }
  .mark {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-family: var(--mc-font-display);
    font-size: 48px;
    color: var(--mc-text-ink);
    opacity: 0.4;
  }
  .pixels {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    image-rendering: pixelated;
  }
  .sealed {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-family: var(--mc-font-display);
    font-size: 20px;
    color: var(--mc-text-paper);
    text-shadow: 0 0 6px #1c1a17;
  }
  .teaser {
    position: absolute;
    left: 10px;
    bottom: 10px;
    max-width: min(320px, calc(100% - 20px));
  }
  .chip {
    all: unset;
    position: absolute;
    z-index: 2;
    top: 10px;
    right: 10px;
    box-sizing: border-box;
    padding: 4px 8px;
    cursor: pointer;
    background: var(--mc-fill-heal);
    color: var(--mc-text-ink-on-hue);
    border: 2px solid var(--mc-line-ink-on-hue, #1c1a17);
    font-weight: 800;
    font-size: 13px;
    letter-spacing: 0.6px;
  }
  .chip:focus-visible,
  .hit:focus-visible {
    outline: 3px solid var(--mc-line-red);
    outline-offset: -3px;
  }
  .hit {
    all: unset;
    position: absolute;
    inset: 0;
    z-index: 1;
    cursor: pointer;
  }
  .foot {
    flex: none;
    padding: 8px 10px 10px;
    min-width: 0;
  }
  :host([status="finished"]) .foot {
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
  }
  .foot p {
    margin: 0;
  }
  .kicker {
    font-weight: 800;
    font-size: 11px;
    letter-spacing: 0.8px;
    text-transform: uppercase;
    opacity: 0.75;
  }
  :host([status="current"]) .kicker {
    opacity: 0.9;
  }
  :host([status="sealed"]) .kicker {
    opacity: 0.6;
  }
  .title {
    margin-top: 2px;
    font-family: var(--mc-font-display);
    font-size: 16px;
    line-height: 1.05;
    overflow-wrap: anywhere;
  }
  :host([status="current"]) .title {
    font-size: 22px;
  }
  .blurb {
    margin-top: 6px;
    font-size: 12px;
    line-height: 1.35;
    opacity: 0.85;
  }
  .result {
    margin-top: 4px;
    font-size: 11px;
    opacity: 0.7;
  }
  /* A phone's small row: the thumbnail beside the words. */
  :host([layout="row"]) {
    flex-direction: row;
    align-items: center;
    gap: 10px;
    padding: 8px;
  }
  :host([layout="row"]) .art {
    flex: none;
    width: 56px;
    height: 56px;
    min-height: 0;
  }
  :host([layout="row"]) .foot {
    flex: 1 1 0;
    padding: 0;
  }
  :host([layout="row"][status="finished"]) {
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    border: 2px solid color-mix(in srgb, var(--mc-line-ink) 25%, transparent);
  }
  :host([layout="row"][status="current"]) {
    flex-direction: column;
    align-items: stretch;
    padding: 10px;
    border-width: 3px;
  }
  :host([layout="row"][status="current"]) .art {
    width: auto;
    height: 110px;
  }
  /* A phone's page-based strip: the whole page crop above the footer. */
  :host([layout="stack"]) {
    border-width: 3px;
    padding: 10px;
  }
  :host([layout="stack"][status="finished"]) {
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    border: 2px solid color-mix(in srgb, var(--mc-line-ink) 25%, transparent);
  }
  :host([layout="stack"]) .foot {
    padding: 6px 0 0;
  }
`;
// src/components/run/mc-run-issue/McRunIssue.ts
/**
* # Run issue
* One issue of the run, in the state it is in. Finished: the villain in grey (or its comic page in colour) over a paper footer with the
* kicker, the title and the result, the whole card one press that opens the issue (`issue:<id>`) and, for a page-based box, a READ chip that
* opens the comic reader (`read:<id>`). Current: on the ink ground with the red frame, in colour, with the villain's teaser in a speech bubble
* (or the page bookmark) and the pitch. Sealed: parchment with a question mark, or for a page-based box the page as a few big pixels baked off
* the main thread, so nothing legible reads through, under the word SEALED. `layout` is `column` (a wide page), `stack` (a phone's page-based
* strip or current card) or `row` (a phone's small row).
*
* @element mc-run-issue
* @prop model - `RunIssueCardModel`.
* @attr layout - `column` | `stack` | `row`.
* @fires mc-run - `RunEvent`.
*/
var McRunIssue = class extends i$1 {
	static styles = [ThemeStyles, McRunIssueStyles];
	static properties = {
		model: { attribute: false },
		layout: {
			type: String,
			reflect: true
		},
		status: {
			type: String,
			reflect: true
		}
	};
	#relay = new FeatureRelay(this, RUN_FEATURE);
	constructor() {
		super();
		this.model = null;
		this.layout = "column";
		this.status = "";
	}
	willUpdate() {
		this.status = this.model?.status ?? "";
	}
	#art(m) {
		const art = m.art;
		if (art.kind === "mark") return b`<span class="mark" aria-hidden="true">?</span>`;
		if (art.kind === "villain") return art.picture ? b`<mc-picture-tile
            class=${art.gray ? "pic gray" : "pic"}
            .picture=${{
			...art.picture,
			cover: {
				x: .5,
				y: .12,
				centered: true
			}
		}}
            .frame=${0}
            ground="ink"
          ></mc-picture-tile>` : A;
		if (m.status === "sealed") return b`${art.pixelSrc ? b`<img class="pixels" alt="" aria-hidden="true" src=${art.pixelSrc} />` : A}
        <span class="sealed">${m.sealedWord.toLocaleUpperCase()}</span>`;
		return b`<mc-page-crop class="pic" .src=${art.src} .crop=${art.crop}></mc-page-crop>`;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const finished = m.status === "finished";
		const paged = m.art.kind === "page";
		return b`<div class="art">
        ${this.#art(m)}
        ${m.status === "current" && m.teaser ? b`<mc-briefing-speech-bubble class="teaser" text=${m.teaser}></mc-briefing-speech-bubble>` : A}
        ${finished && paged ? b`<button
                type="button"
                class="chip"
                data-stop=${`read:${m.nodeId}`}
                aria-label=${m.readName}
                @click=${(event) => {
			event.stopPropagation();
			this.#relay.say({
				type: "read",
				nodeId: m.nodeId
			});
		}}
              >
                ${m.readLabel.toLocaleUpperCase()}
              </button>` : A}
      </div>
      <div class="foot">
        <p class="kicker">${m.kicker}</p>
        ${m.title ? b`<p class="title">${m.title}</p>` : A}
        ${m.status === "current" && m.blurb ? b`<p class="blurb">${m.blurb}</p>` : A}
        ${m.status === "current" && m.progress ? b`<p class="blurb">${m.progress}</p>` : A}
        ${finished && m.result ? b`<p class="result">${m.result}</p>` : A}
      </div>
      ${finished ? b`<button
              type="button"
              class="hit"
              data-stop=${`issue:${m.nodeId}`}
              aria-label=${m.openName}
              @click=${(event) => {
			event.stopPropagation();
			this.#relay.say({
				type: "open",
				nodeId: m.nodeId
			});
		}}
            ></button>` : A}`;
	}
};
// src/components/run/mc-run-issue/mc-run-issue.ts
if (!customElements.get("mc-run-issue")) customElements.define("mc-run-issue", McRunIssue);
// src/views/run/mc-run-page/mc-run-page.styles.ts
/**
* The page: the frame draws the art and the bar. The list is a row of five columns wide (the current issue 1.6, the rest 0.85 of an even share)
* and a scrolling column on a phone; the action slot is the ink bar with the note and the one button.
*/
var McRunPageStyles = i`
  :host {
    --gutter: 24px;
    --action-height: 88px;
    display: block;
    width: 100%;
    height: 100%;
    color: var(--mc-text-ink);
  }
  :host([phone]) {
    --gutter: 16px;
    --action-height: 80px;
  }
  mc-campaign-page {
    height: 100%;
  }
  .list {
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    gap: 10px;
    padding: var(--gutter);
  }
  mc-run-issue {
    flex: 0.85 1 0;
    min-width: 0;
  }
  mc-run-issue.current {
    flex: 1.6 1 0;
  }
  :host([phone]) .list {
    flex-direction: column;
    gap: 12px;
    padding: 12px var(--gutter);
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  :host([phone]) mc-run-issue {
    flex: none;
  }
  .foot-note {
    margin: 4px 0 12px;
    font-size: 11px;
    opacity: 0.7;
  }
  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    box-sizing: border-box;
    height: var(--action-height);
    padding: 0 var(--gutter);
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  .note {
    margin: 0;
    flex: 1 1 0;
    min-width: 0;
    font-size: 12px;
    line-height: 1.35;
    opacity: 0.85;
  }
  .cta {
    flex: 0 0 200px;
    height: 62px;
    --mc-button-size: 17px;
  }
  :host([phone]) .cta {
    flex: 1 1 0;
    height: 52px;
  }
`;
// src/views/run/mc-run-page/mc-run-page.ts
/**
* # Campaign Run (page)
* Every issue of the campaign in printed order, composed in the shared campaign frame (`mc-campaign-page`: the faded box art, the ink bar with
* Back, the campaign's name and "Issue 3 of 5"): wide, a row of five columns with the current issue widest; on a phone, a scrolling list of
* rows (a page-based box's issues as wide strips). The action slot holds the ink bar: the note and the one big button (Briefing, Read issue,
* Finale), or a finished run's own message. While the run loads, or when it cannot be read, the shared status takes the list's place. The scene
* mounts it in a `DomRegion`, sets `model`, and listens for `mc-run` (a `RunEvent`); every control is a `data-stop`.
*
* @element mc-run-page
* @prop model - `RunPageModel`.
* @attr phone - Set from the model: a scrolling list, a full-width button.
* @fires mc-run - `RunEvent`.
*/
var McRunPage = class extends i$1 {
	static styles = [ThemeStyles, McRunPageStyles];
	static properties = {
		model: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		}
	};
	#relay = new FeatureRelay(this, RUN_FEATURE);
	constructor() {
		super();
		this.model = null;
		this.phone = false;
	}
	/** The scroller the stick and the page keys move: the phone's list. */
	get scroller() {
		return this.renderRoot.querySelector(".list");
	}
	willUpdate() {
		this.phone = this.model?.phone ?? false;
	}
	#say = (type) => (event) => {
		event.stopPropagation();
		this.#relay.say({ type });
	};
	/** A card's layout: a column wide; on a phone a strip for a page, a stacked card for the current issue, else a small row. */
	#layoutOf(card, phone) {
		if (!phone) return "column";
		return card.art.kind === "page" ? "stack" : "row";
	}
	#action(m) {
		const action = m.action;
		if (!action) return A;
		const note = m.note && !m.phone && action.kind === "briefing" ? b`<p class="note">${m.note}</p>` : A;
		if (action.kind === "over") return b`<div class="bar" slot="actions"><p class="note">${action.message}</p></div>`;
		return b`<div class="bar" slot="actions">
      ${action.kind === "finale" ? b`<p class="note">${action.message}</p>` : note}
      <mc-hint-button
        class="cta"
        kind="primary"
        display
        data-stop=${action.kind}
        .label=${action.label.toLocaleUpperCase()}
        .glyph=${action.glyph}
        @mc-press=${this.#say(action.kind)}
      ></mc-hint-button>
    </div>`;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-campaign-page
      .art=${m.art ? {
			...m.art,
			cover: {
				x: .5,
				y: .2
			}
		} : null}
      .heading=${m.bar.title}
      .right=${m.bar.right}
      .backLabel=${m.bar.backLabel}
      .backGlyph=${m.bar.backGlyph}
      ?compact=${m.phone}
      @mc-campaign-back=${this.#say("back")}
    >
      ${m.status ? b`<mc-campaign-status
              kind=${m.status.busy ? "loading" : "error"}
              .message=${m.status.message}
              .retryLabel=${m.status.retryLabel ?? ""}
              @mc-campaign-retry=${this.#say("retry")}
            ></mc-campaign-status>` : b`<div class="list">
              ${c(m.issues, (card) => card.nodeId, (card) => b`<mc-run-issue
                    class=${card.status}
                    layout=${this.#layoutOf(card, m.phone)}
                    .model=${card}
                  ></mc-run-issue>`)}
              ${m.phone && m.note ? b`<p class="foot-note">${m.note}</p>` : A}
            </div>`}
      ${m.status ? A : this.#action(m)}
    </mc-campaign-page>`;
	}
};
if (!customElements.get("mc-run-page")) customElements.define("mc-run-page", McRunPage);
// src/scenes/campaign/run/load.ts
function loadRun(scope, deps) {
	return scope.load("run", async (signal) => {
		const record = await deps.load(deps.runId);
		if (!record) return null;
		const folded = await deps.resume(record, {
			alive: () => !signal.aborted && deps.open(),
			signal,
			navigate: (go) => scope.navigate(go)
		});
		if (folded.kind === "routed") return "routed";
		if (folded.kind === "refused") return "refused";
		return {
			campaignId: record.campaignId,
			record,
			model: deps.build(record)
		};
	});
}
// src/scenes/campaign/run/page-model.ts
function kickerOf(issue) {
	const villain = villainIn(issue.villain ?? "").toLocaleUpperCase();
	if (issue.status === "sealed") return t("run.kicker.sealed", { number: issue.number });
	if (issue.status === "open") return t("run.kicker.open");
	return issue.status === "current" ? t("run.kicker.current", {
		number: issue.number,
		villain
	}) : t("run.kicker.plain", {
		number: issue.number,
		villain
	});
}
function artOf(input, issue) {
	const sealed = issue.status === "sealed";
	if (issue.pageCrop) {
		const crop = issue.pageCrop;
		const src = sourcePicture(input.leases, campaignPagePicture(input.campaignId, crop.file))?.src ?? "";
		return {
			kind: "page",
			src,
			crop,
			pixelSrc: sealed && src ? input.pixels(src, crop.rect) : null
		};
	}
	if (sealed) return { kind: "mark" };
	return {
		kind: "villain",
		picture: sourcePicture(input.leases, villainPicture(issue.nodeId), {
			x: .5,
			y: .12,
			centered: true
		}),
		gray: issue.status === "finished"
	};
}
function cardOf(input, issue) {
	const sealed = issue.status === "sealed";
	return {
		nodeId: issue.nodeId,
		status: issue.status,
		kicker: kickerOf(issue),
		title: sealed ? "" : issueTitleIn(input.campaignId, issue.nodeId, issue.title),
		blurb: issue.blurb,
		teaser: issue.teaser,
		progress: issue.pageProgressLine,
		result: issue.resultLine,
		art: artOf(input, issue),
		sealedWord: t("run.sealed"),
		readLabel: t("run.read"),
		readName: t("run.readName", { number: issue.number }),
		openName: t("run.openName", {
			number: issue.number,
			title: issueTitleIn(input.campaignId, issue.nodeId, issue.title)
		})
	};
}
function runPageModelOf(input) {
	const { scene, model, status } = input;
	const frame = campaignFrame(scene);
	const back = t("run.back");
	const bar = {
		title: model ? campaignNameIn(input.campaignId, model.campaignName) : t("run.title"),
		right: model ? t("campaign.issueOf", {
			number: model.issueNumber,
			total: model.totalIssues
		}) : "",
		backLabel: frame.phone ? "◂" : back,
		backGlyph: input.glyphs.back
	};
	const art = pageArtOf(input.leases, input.campaignId);
	if (status || !model) {
		const state = status ?? { kind: "loading" };
		return {
			phone: frame.phone,
			art,
			bar,
			status: {
				message: state.kind === "loading" ? t("campaignStatus.loading") : state.message,
				busy: state.kind === "loading",
				retryLabel: state.kind === "error" && state.retry ? t("campaignStatus.retry") : null
			},
			issues: [],
			note: null,
			action: null
		};
	}
	const current = model.issues.find((issue) => issue.status === "current");
	const note = current?.pageCrop ? t("run.note.pages") : t("run.note.plain");
	let action;
	if (model.won) action = {
		kind: "finale",
		message: t("run.won"),
		label: t("run.finale"),
		glyph: input.glyphs.cta
	};
	else if (model.lost || model.finished) action = {
		kind: "over",
		message: t("run.over")
	};
	else action = {
		kind: "briefing",
		label: current?.pageCrop ? t("run.cta.read", { number: current.number }) : t("run.cta.briefing"),
		glyph: input.glyphs.cta
	};
	return {
		phone: frame.phone,
		art,
		bar,
		status: null,
		issues: model.issues.map((issue) => cardOf(input, issue)),
		note: model.finished || model.lost ? null : note,
		action
	};
}
// src/scenes/campaign/run.ts
/**
* C07 — The Run: every issue of the campaign, in printed order.
*
* Wide (desktop/tablet, Campaign - Desktop #08): five columns — finished issues narrow with grayscale art and a
* result line, the current issue wide in full color with its story teaser in a speech bubble, sealed issues
* parchment question marks. Phone (#08 phone composition): the same three states stacked as rows, the current
* issue as a large card.
*
* A page-based box (`CampaignStory.pages` set, GMW today — `gmw-comic-reader.dc/*-the-run.png`) instead shows each
* issue as its own comic page (`RunIssueRow.pageCrop`, `view/campaign-run-model.ts`): finished full color with a
* green "READ ▸" chip that opens the comic reader as a reread, current the same crop highlighted with a
* page-and-panel bookmark line instead of the speech-bubble teaser, sealed as a few big pixels (baked off the main thread,
* `dom/pixelated-crop.ts`) so no panel reads through — detected from the model's own data, never `campaignId`, so a later page-based
* box picks this up for free. A box with no `pages` (MC10) keeps the plain villain-picture columns above untouched.
*
* The whole screen is one page element over the canvas (`views/run/mc-run-page`, mounted by the shared campaign host,
* `shared/campaign-host.ts`), taking one typed model (`run/page-model.ts`, from `campaignRunModel`, which owns every status) and raising one
* typed event, `mc-run`. This scene is the thin owner: the load (latest wins; a missing run or a failure shows a message with Try again and
* Back), the sealed pages' bakes, the focus route and navigation. Nothing here computes campaign state.
*/
var cardName = (id) => campaignCardsById().get(id)?.name ?? id;
var CampaignRunScene = class extends __webpack_exports__default.Scene {
	#data = null;
	#model = null;
	#campaignId = "";
	#status = LOADING;
	#hints = null;
	#host = new CampaignHost(this, {
		tag: "mc-run-page",
		paint: (page, leases) => {
			page.model = runPageModelOf({
				scene: this,
				leases,
				campaignId: this.#campaignId,
				model: this.#model,
				status: this.#status,
				glyphs: {
					back: this.#hints?.glyph("back") ?? null,
					cta: this.#hints?.glyph("confirm") ?? null
				},
				pixels: (src, crop) => this.#pixels(src, crop)
			});
		},
		route: () => ({
			onCancel: () => this.#back(),
			primary: () => this.#host.stops.has("briefing") ? "briefing" : this.#host.stops.has("finale") ? "finale" : this.#host.stops.has("retry") ? "retry" : "status-back",
			onScroll: (_dx, dy) => this.#scrollBy(dy),
			onPage: (direction) => this.#scrollBy(direction * 400)
		})
	});
	constructor() {
		super(SCENES.campaignRun);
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
		host.element.addEventListener(RUN_EVENT, (event) => this.#heard(event.detail));
		host.draw();
		this.#load(data);
		fadeScreenIn(this);
	}
	/** The sealed page as a few big pixels, if it is baked; else null, with the bake asked for and the page drawn again once it is ready. */
	#pixels(src, crop) {
		const pixelate = {
			crop,
			cells: 24
		};
		const ready = pixelatedCropNow(src, pixelate);
		if (ready !== void 0) return ready;
		pixelatedCrop(src, pixelate).then(() => {
			if (this.#host.alive) this.#host.draw();
		});
		return null;
	}
	#heard(detail) {
		const data = this.#data;
		if (!data) return;
		switch (detail.type) {
			case "open": return this.#go(SCENES.campaignIssue, {
				runId: data.runId,
				nodeId: detail.nodeId
			});
			case "read": return this.#go(SCENES.campaignOpener, {
				runId: data.runId,
				nodeId: detail.nodeId,
				returnTo: {
					key: SCENES.campaignRun,
					data: { runId: data.runId }
				}
			});
			case "briefing": return this.#go(SCENES.campaignBriefing, { runId: data.runId });
			case "finale": return this.#go(SCENES.campaignFinale, { runId: data.runId });
			case "back": return this.#back();
			case "retry":
				this.#status = LOADING;
				this.#host.draw();
				this.#load(data);
				return;
		}
	}
	#go(key, data) {
		this.#host.navigate(() => requestScreenAsync(this, key, data));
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
		const scope = this.#host.scope();
		const service = campaignService();
		const outcome = await loadRun(scope, {
			runId: data.runId,
			load: (runId) => service.load(runId),
			resume: (record, guard) => routeUnfoldedGame(this, record, guard),
			build: (record) => {
				const campaignId = record.campaignId;
				return campaignRunModel(record, service.definitionFor(record), storyFor(campaignId), cardName);
			},
			open: () => this.#host.alive
		});
		if (outcome.status === "stale") return;
		if (outcome.status === "error") return fail(t("run.failed"), true);
		if (outcome.value === null) return fail(t("run.notFound"), false);
		if (outcome.value === "routed") return;
		if (outcome.value === "refused") return fail(t("run.finishedGame"), true);
		appSession().music?.playInterlude(outcome.value.campaignId);
		this.#campaignId = outcome.value.campaignId;
		this.#model = outcome.value.model;
		this.#status = null;
		this.#host.draw();
	}
	#back() {
		const data = this.#data;
		if (!data) return;
		const campaignId = this.#campaignId;
		if (!campaignId) this.#go(SCENES.campaignSaga, {});
		else this.#go(SCENES.campaignCover, {
			campaignId,
			runId: data.runId
		});
	}
	#scrollBy(top) {
		if (this.#host.alive) this.#host.element.scroller?.scrollBy({ top });
	}
};
export { CampaignRunScene };
