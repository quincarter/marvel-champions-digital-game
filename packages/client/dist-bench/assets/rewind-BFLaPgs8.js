import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { a as issueStoryFor, c as storyFor, i as issueNumberOf } from "./story-BYbBQe1z.js";
import { t as campaignCardsById } from "./campaign-pool-Ddw6KGNO.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { n as campaignService, t as appSession } from "./session-DZB5jeGQ.js";
import { mc as matchesModes } from "./setup-DwgtlrGq.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { a as requestScreenAsync, n as fadeScreenIn } from "./transitions-BhnwY3dE.js";
import "./src-CjKF1qqL.js";
import { C as c, G as i$1, J as b, K as A, V as ThemeStyles, X as i } from "./dom-ring-DIjOu6gq.js";
import "./mc-campaign-status-8eNFsZki.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import "./mc-briefing-speech-bubble-Dzie7TKZ.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { n as BriefingHints, t as CampaignHost } from "./campaign-host-mB1wiS-j.js";
import { a as campaignFrame, f as villainPicture, o as campaignPagePicture } from "./campaign-chrome-CWcGWpa0.js";
import { i as sourcePicture } from "./pictures-Bft3GQmN.js";
import { t as pageArtOf } from "./page-art-DUEtZtnF.js";
import { t as LOADING } from "./status-CRCWrZrg.js";
// src/components/rewind/rewind.types.ts
/**
* What the Rewind page says to the scene: one `mc-rewind` event whose `detail` is a `RewindEvent` (the feature's own events share one
* name, `packages/ui/ARCHITECTURE.md`; it is in `GUARDED_EVENTS`, `dom/dom-region.ts`). `rewind` retries the issue with a new shuffle (or
* goes back to Campaign Setup), `same-hands` retries on the lost attempt's own deal, `edit-decks` opens the deck edit, `saga` and `back`
* leave for the Saga, `retry` tries a failed load again.
*/
var REWIND_EVENT = "mc-rewind";
// src/view/campaign-rewind-model.ts
/**
* C09 Rewind: what a lost issue actually cost, and what it didn't (docs/campaign-mode-design.md §6.2, §7).
*
* `applyCampaignResult`'s `LossPolicy.retryBaseline: "nodeStart"` restores the log to exactly how it stood before
* the lost attempt's instructions ran (`RewindKept`) — that's "no penalty" (MC10 p. 3) — *except* for RRG 1.8
* p. 29's removal, which survives a retry on purpose ("even if players retry the scenario wherein that card was
* removed"). This module never re-derives either rule: it only reads what the fold already did, by diffing the
* finished attempt's `logBefore.removedFromCampaign` (what had been removed *before* this attempt) against the
* record's current `removedFromCampaign` (what's removed *now*, after the fold) — the difference is exactly what
* this lost attempt struck, and nothing else.
*/
/**
* Short, on-brand names for a log field worth calling out by name in the KEPT line ("Units, Market cards, bounty
* marks from #1–2.") — read off whichever fields a box's own `CampaignDefinition.logFields` actually declares, so
* this is never hard-coded to one issue or one box (`docs/campaign-client-per-box.md` §2). A box with none of
* these ids (MC10's per-hero TECH/Condition picks, tracked as unique choices rather than a shared pool) keeps the
* plain "Everything from issues #1-N." line — that's not a worse answer for a box whose kept things don't reduce
* to a short shared-currency phrase, just a different one.
*/
var KEPT_FIELD_PHRASE = {
	units: () => t("rewind.kept.units"),
	marketCards: () => t("rewind.kept.marketCards"),
	headhunterDefeated: () => t("rewind.kept.bounty")
};
/** The `KEPT_FIELD_PHRASE` names this definition's own `logFields` actually carry, in the fields' declared order,
* skipping any field this run's modes don't track (`whenModes`, e.g. an expert-only field in a standard run). */
function keptFieldNames(definition, record) {
	const names = [];
	for (const field of definition.logFields) {
		const phrase = KEPT_FIELD_PHRASE[field.id];
		if (phrase && matchesModes(record.modes, field.whenModes)) names.push(phrase());
	}
	return names;
}
/** The shared, player-visible log marks that hold something (a set flag, a chosen option, a non-empty list, a count). */
function drawnMarksOf(definition, record) {
	const marks = [];
	for (const field of definition.logFields) {
		if (field.scope !== "shared" || field.hidden || field.working || !matchesModes(record.modes, field.whenModes)) continue;
		const value = record.shared[field.id];
		if (!value) continue;
		if (value.kind === "flag" ? value.value : value.kind === "number" ? value.value > 0 : value.kind === "cardList" ? value.cardIds.length > 0 : value.kind === "strikeList" ? value.struck.length > 0 : value.kind === "choice" || value.kind === "cardRef") marks.push(field.label);
	}
	return marks;
}
/** The action button's label: a `keepLog` loss goes back to Campaign Setup rather than rewinding. */
function rewindActionLabelOf(view) {
	return view.keepLog ? t("rewind.action.setup") : t("rewind.action.rewind");
}
/** The sheet's headline (two lines). */
function rewindHeadlineOf(view) {
	return view.keepLog ? t("rewind.headline.setup") : t("rewind.headline.rewind", { number: view.issueNumber });
}
/** The Rewind screen's intro line. A box told as comic pages reads "the page flips back"; a changed log says so in either. */
function rewindIntroOf(view, pageBased) {
	if (view.keepLog) return t("rewind.intro.keepLog");
	if (view.logChanged) return t("rewind.intro.changed");
	return pageBased ? t("rewind.intro.page") : t("rewind.intro.same");
}
var faceKey = (face) => `${face.cardId}\u0000${face.face ?? ""}`;
function cardNameOf(cardsById, face) {
	const card = cardsById.get(face.cardId);
	const name = (face.face && card && "flipSide" in card ? card.flipSide?.name : void 0) ?? card?.name ?? face.cardId;
	return {
		cardId: face.cardId,
		name,
		face: face.face ?? null
	};
}
/**
* `record` is the campaign *after* the loss has been folded (`campaignService().fold`'s `"done"` result) — the log
* is already back at the node's start, which is exactly the state a rewind resumes from.
*/
function rewindViewOf(record, nodeId, issueNumberOf, cardsById, definition) {
	const entry = record.history.filter((candidate) => candidate.nodeId === nodeId).at(-1);
	const before = new Set((entry?.logBefore.removedFromCampaign ?? []).map(faceKey));
	const gone = record.removedFromCampaign.filter((face) => !before.has(faceKey(face))).map((face) => cardNameOf(cardsById, face));
	const issueNumber = issueNumberOf(nodeId);
	const names = keptFieldNames(definition, record);
	const keptRange = issueNumber === 2 ? "#1" : `#1–${issueNumber - 1}`;
	const keptSummary = issueNumber <= 1 ? t("rewind.kept.nothing") : names.length > 0 ? t("rewind.kept.names", {
		names: names.join(", "),
		range: keptRange
	}) : issueNumber === 2 ? t("rewind.kept.everythingOne") : t("rewind.kept.everything", { range: keptRange });
	const logChanged = entry?.logBefore.shared !== void 0 && JSON.stringify([
		record.shared,
		record.hidden,
		(record.seats ?? []).map((seat) => seat.fields)
	]) !== JSON.stringify([
		entry.logBefore.shared,
		entry.logBefore.hidden,
		(entry.logBefore.seats ?? []).map((seat) => seat.fields)
	]);
	const keepLog = definition.loss.retryBaseline === "keepLog";
	if (keepLog) {
		const keptMarks = drawnMarksOf(definition, record);
		return {
			campaignLost: record.status === "lost",
			issueNumber,
			keptSummary: keptMarks.length > 0 ? `${keptMarks.join(", ")}.` : t("rewind.kept.noMarks"),
			gone,
			replaySeed: null,
			logChanged: false,
			keepLog,
			keptMarks
		};
	}
	return {
		campaignLost: record.status === "lost",
		issueNumber,
		keptSummary: logChanged && issueNumber > 1 ? `${keptSummary} ${t("rewind.kept.except")}` : keptSummary,
		gone,
		replaySeed: entry?.seed ?? null,
		logChanged,
		keepLog: false,
		keptMarks: []
	};
}
// src/components/rewind/mc-rewind-photo/mc-rewind-photo.styles.ts
var McRewindPhotoStyles = i`
  :host {
    position: relative;
    display: block;
    min-width: 0;
    min-height: 0;
  }
  .frame {
    position: absolute;
    inset: 0;
    background: var(--mc-fill-paper);
    transform: rotate(-3deg);
  }
  .window {
    position: absolute;
    inset: 10px 10px 10px 10px;
    overflow: hidden;
    background: var(--mc-fill-ink);
  }
  .fill {
    position: absolute;
    inset: 0;
    filter: grayscale(1);
  }
  .panel {
    position: absolute;
    max-width: none;
    filter: grayscale(1);
  }
  .taunt {
    position: absolute;
    right: 8px;
    bottom: 40px;
    max-width: min(260px, calc(100% - 24px));
  }
`;
// src/components/rewind/mc-rewind-photo/McRewindPhoto.ts
var TEETH = 6;
var DEPTH = 14;
/** A polygon with a jagged (sawtooth) bottom edge, `DEPTH` px deep, across `TEETH` teeth. */
var TORN = (() => {
	const points = [
		"0 0",
		"100% 0",
		"100% 100%"
	];
	for (let i = TEETH; i >= 0; i--) points.push(`${(i * 100 / TEETH).toFixed(3)}% ${i % 2 === 0 ? "100%" : `calc(100% - ${DEPTH}px)`}`);
	return `polygon(${points.join(", ")})`;
})();
/**
* # Rewind photo
* The photo torn from the log: a paper frame tilted three degrees with a jagged bottom edge, the villain in grey inside it (cut with the same
* tooth pattern), and the villain's taunt in a speech bubble that overlaps the torn edge. A page-based box with no villain picture shows its
* last-read comic panel instead, cropped to that panel's own window (the crop is in the page picture's own pixels, measured once the picture
* has loaded).
*
* @element mc-rewind-photo
* @prop model - `RewindPhotoModel`.
*/
var McRewindPhoto = class extends i$1 {
	static styles = [ThemeStyles, McRewindPhotoStyles];
	static properties = {
		model: { attribute: false },
		placed: { state: true }
	};
	constructor() {
		super();
		this.model = null;
		this.placed = null;
	}
	/** Fits the last panel into its window the way `coverFit` does: scale to cover, offset so the crop's own origin sits at the window's. */
	#place(image) {
		const panel = this.model?.panel;
		const window = this.renderRoot.querySelector(".window");
		if (!panel || !window || image.naturalWidth === 0) return;
		const scale = Math.max(window.clientWidth / panel.w, window.clientHeight / panel.h);
		const left = (window.clientWidth - panel.w * scale) / 2 - panel.x * scale;
		const top = (window.clientHeight - panel.h * scale) / 2 - panel.y * scale;
		this.placed = {
			width: image.naturalWidth * scale,
			left,
			top
		};
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const panel = m.picture ? null : m.panel;
		const placed = this.placed;
		return b`<div class="frame" style=${`clip-path:${TORN}`}>
        <div class="window" role="img" aria-label=${m.name} style=${`clip-path:${TORN}`}>
          ${m.picture ? b`<mc-picture-tile
                  class="fill"
                  .picture=${{
			...m.picture,
			cover: {
				x: .5,
				y: .2,
				centered: true
			}
		}}
                  .frame=${0}
                  ground="ink"
                ></mc-picture-tile>` : panel ? b`<img
                    class="panel"
                    alt=""
                    src=${panel.src}
                    style=${placed ? `width:${placed.width}px;left:${placed.left}px;top:${placed.top}px` : "visibility:hidden"}
                    @load=${(event) => this.#place(event.target)}
                  />` : A}
        </div>
      </div>
      ${m.taunt ? b`<mc-briefing-speech-bubble
              class="taunt"
              text=${m.taunt}
              speaker=${m.speaker}
            ></mc-briefing-speech-bubble>` : A}`;
	}
};
// src/components/rewind/mc-rewind-photo/mc-rewind-photo.ts
if (!customElements.get("mc-rewind-photo")) customElements.define("mc-rewind-photo", McRewindPhoto);
// src/components/rewind/rewind.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against RewindEvent). */
var REWIND_FEATURE = defineFeature(REWIND_EVENT, {
	back: {},
	retry: {},
	"edit-decks": {},
	rewind: {},
	"same-hands": {},
	saga: {}
});
// src/components/rewind/mc-rewind-sheet/mc-rewind-sheet.styles.ts
var McRewindSheetStyles = i`
  :host {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-width: 0;
    color: var(--mc-text-paper);
    --size: 60px;
  }
  .tag {
    margin: 0;
    align-self: flex-start;
    transform: rotate(-2deg);
    padding: 4px 8px;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    font-family: var(--mc-font-display);
    font-size: 16px;
  }
  h1 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: var(--size);
    line-height: 0.85;
    white-space: pre-line;
  }
  .body {
    margin: 0;
    font-size: 14px;
    line-height: 1.4;
    opacity: 0.85;
  }
  .box {
    margin: 0;
    padding: 14px 16px 4px;
    list-style: none;
    border: 2px solid color-mix(in srgb, var(--mc-text-paper) 35%, transparent);
  }
  li {
    display: flex;
    gap: 12px;
    margin-bottom: 10px;
    font-size: 13px;
    line-height: 1.35;
  }
  .label {
    flex: none;
    width: 52px;
    font-weight: 800;
    font-size: var(--mc-small-11);
    letter-spacing: 1px;
  }
  .label.heal {
    color: var(--mc-text-heal);
  }
  .label.cost {
    color: var(--mc-text-cost);
  }
  .label.caution {
    color: var(--mc-text-caution);
  }
  .text {
    flex: 1 1 0;
    min-width: 0;
    opacity: 0.85;
  }
  .primary {
    height: 56px;
    --mc-button-size: 17px;
  }
  .same {
    height: 48px;
    --mc-button-size: 15px;
  }
  .pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .pair mc-button {
    height: 48px;
    min-width: 0;
    --mc-button-size: 15px;
  }
  .shelve {
    opacity: 0.75;
  }
`;
// src/components/rewind/mc-rewind-sheet/McRewindSheet.ts
/**
* # Rewind sheet
* What the lost issue says and the ways forward: a yellow tag tilted two degrees ("No. That's not how it happened."), the headline in
* Bangers, the intro, the box of KEPT / REDO / GONE rows (each led by its word) and the buttons: the one big button (Rewind, Back to
* Campaign Setup, or for a lost campaign Back to the saga), Rewind with the same hands, and Edit decks beside Shelve. Every button is a
* focus stop (`rewind` or `saga`, `same-hands`, `edit-decks`, `shelve`).
*
* @element mc-rewind-sheet
* @prop model - `RewindSheetModel`.
* @fires mc-rewind - `RewindEvent`.
*/
var McRewindSheet = class extends i$1 {
	static styles = [ThemeStyles, McRewindSheetStyles];
	static properties = { model: { attribute: false } };
	#relay = new FeatureRelay(this, REWIND_FEATURE);
	constructor() {
		super();
		this.model = null;
	}
	#say(type) {
		return (event) => {
			event.stopPropagation();
			this.#relay.say({ type });
		};
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<p class="tag"><span>${m.tag.toLocaleUpperCase()}</span></p>
      <h1>${m.headline}</h1>
      <p class="body">${m.body}</p>
      ${m.rows.length > 0 ? b`<ul class="box">
              ${c(m.rows, (row) => row.key, (row) => b`<li>
                    <span class="label ${row.tone}">${row.label.toLocaleUpperCase()}</span>
                    <span class="text">${row.text}</span>
                  </li>`)}
            </ul>` : A}
      <mc-hint-button
        class="primary"
        kind="primary"
        display
        data-stop=${m.primary.stop}
        .label=${m.primary.label.toLocaleUpperCase()}
        .glyph=${m.primary.glyph}
        @mc-press=${this.#say(m.primary.stop)}
      ></mc-hint-button>
      ${m.same ? b`<mc-button
              class="same"
              kind="onInk"
              display
              data-stop="same-hands"
              .label=${m.same.label.toLocaleUpperCase()}
              @mc-press=${this.#say("same-hands")}
            ></mc-button>` : A}
      ${m.edit || m.shelve ? b`<div class="pair">
              ${m.edit ? b`<mc-button
                      kind="onInk"
                      display
                      data-stop="edit-decks"
                      .label=${m.edit.label.toLocaleUpperCase()}
                      @mc-press=${this.#say("edit-decks")}
                    ></mc-button>` : A}
              ${m.shelve ? b`<mc-button
                      class="shelve"
                      kind="onInk"
                      display
                      data-stop="shelve"
                      .label=${m.shelve.label.toLocaleUpperCase()}
                      @mc-press=${this.#say("saga")}
                    ></mc-button>` : A}
            </div>` : A}`;
	}
};
// src/components/rewind/mc-rewind-sheet/mc-rewind-sheet.ts
if (!customElements.get("mc-rewind-sheet")) customElements.define("mc-rewind-sheet", McRewindSheet);
// src/views/rewind/mc-rewind-page/mc-rewind-page.styles.ts
/**
* The page: the dark ground with a dot grid and the faded box art, and the body (the torn photo on the left, 42% of the width, and the
* sheet vertically centred beside it; stacked and scrolling on a phone).
*/
var McRewindPageStyles = i`
  :host {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background-color: var(--mc-fill-void);
    background-image: radial-gradient(color-mix(in srgb, var(--mc-text-paper) 14%, transparent) 1px, transparent 1.5px);
    background-size: 22px 22px;
    color: var(--mc-text-paper);
  }
  .page-art {
    position: absolute;
    inset: 0;
    opacity: 0.12;
    pointer-events: none;
  }
  .body {
    position: relative;
    box-sizing: border-box;
    height: 100%;
    display: grid;
    grid-template-columns: 42% minmax(0, 1fr);
    column-gap: 40px;
    align-items: center;
    padding: 46px 40px 40px 40px;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .photo {
    align-self: stretch;
    margin: 0 0 12px;
  }
  :host([phone]) .body {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 24px;
    padding: 16px;
  }
  :host([phone]) .photo {
    flex: none;
    height: 260px;
    margin: 0;
  }
  :host([phone]) .sheet {
    --size: 40px;
  }
`;
// src/views/rewind/mc-rewind-page/mc-rewind-page.ts
/**
* # Campaign Rewind (page)
* The villain's taunt after a lost issue and the ways forward, as one element that only composes: the dark ground with its dot grid and the
* box art faded across it, the photo torn from the log (`mc-rewind-photo`) and the sheet of words and buttons (`mc-rewind-sheet`), side by side
* wide and stacked on a phone (where the page scrolls). While the run loads, or when it cannot be read, one message with Try again and Back to
* the saga takes their place. The scene mounts it in a `DomRegion`, sets `model`, and listens for `mc-rewind` (a `RewindEvent`); every control is
* a `data-stop`.
*
* @element mc-rewind-page
* @prop model - `RewindPageModel`.
* @attr phone - Set from the model: stacked, tighter gutters.
* @fires mc-rewind - `RewindEvent`.
*/
var McRewindPage = class extends i$1 {
	static styles = [ThemeStyles, McRewindPageStyles];
	static properties = {
		model: { attribute: false },
		phone: {
			type: Boolean,
			reflect: true
		}
	};
	#relay = new FeatureRelay(this, REWIND_FEATURE);
	constructor() {
		super();
		this.model = null;
		this.phone = false;
	}
	/** The scroller the stick and the page keys move. */
	get scroller() {
		return this.renderRoot.querySelector(".body");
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
	render() {
		const m = this.model;
		if (!m) return A;
		return b`${m.art ? b`<mc-picture-tile
              class="page-art"
              .picture=${{
			...m.art,
			cover: {
				x: .5,
				y: .2
			}
		}}
              .frame=${0}
            ></mc-picture-tile>` : A}
      <div class="body">
        ${m.status ? b`<mc-campaign-status
                kind=${m.status.busy ? "loading" : "error"}
                .message=${m.status.message}
                .retryLabel=${m.status.retryLabel ?? ""}
                .backLabel=${m.status.backLabel}
                @mc-campaign-retry=${this.#say("retry")}
                @mc-campaign-back=${this.#say("back")}
              ></mc-campaign-status>` : b`<mc-rewind-photo class="photo" .model=${m.photo}></mc-rewind-photo>
                <mc-rewind-sheet class="sheet" .model=${m.sheet}></mc-rewind-sheet>`}
      </div>`;
	}
};
if (!customElements.get("mc-rewind-page")) customElements.define("mc-rewind-page", McRewindPage);
// src/scenes/campaign/rewind/page-model.ts
function lastPanelCropFor(pages, comicBeats) {
	if (!pages || !comicBeats || comicBeats.length === 0) return null;
	const ref = comicBeats[comicBeats.length - 1];
	const pageIndex = pages.findIndex((candidate) => candidate.file === ref.page);
	const page = pages[pageIndex];
	const beat = page?.beats[ref.beatIndex];
	if (!page || !beat) return null;
	return {
		file: page.file,
		rect: beat.panel,
		pageNumber: pageIndex + 1
	};
}
function rewindPageModelOf(input) {
	const { scene, record, view, status } = input;
	const frame = campaignFrame(scene);
	const campaignId = record?.campaignId ?? "";
	const art = pageArtOf(input.leases, campaignId);
	if (status || !record || !view) {
		const state = status ?? { kind: "loading" };
		return {
			phone: frame.phone,
			art,
			status: {
				message: state.kind === "loading" ? t("campaignStatus.loading") : state.message,
				busy: state.kind === "loading",
				retryLabel: state.kind === "error" && state.retry ? t("campaignStatus.retry") : null,
				backLabel: t("rewind.toSaga").replace(/\s*▸$/, "")
			},
			photo: null,
			sheet: null
		};
	}
	const story = issueStoryFor(campaignId, input.nodeId);
	const campaignStory = storyFor(campaignId);
	const panel = lastPanelCropFor(campaignStory?.pages, story?.rewindPanel ? [story.rewindPanel] : story?.comicBeats);
	const portrait = sourcePicture(input.leases, villainPicture(input.nodeId), {
		x: .5,
		y: .2,
		centered: true
	});
	const panelPicture = !portrait && panel ? campaignPagePicture(campaignId, panel.file) : null;
	const held = panelPicture ? sourcePicture(input.leases, panelPicture) : null;
	const photo = {
		picture: portrait,
		panel: panel && held?.src ? {
			src: held.src,
			...held.retry ? { retry: held.retry } : {},
			x: panel.rect.x,
			y: panel.rect.y,
			w: panel.rect.w,
			h: panel.rect.h
		} : null,
		taunt: story?.rewindTaunt ?? "",
		speaker: panel ? story?.villain ?? "" : "",
		name: t("rewind.photo")
	};
	if (view.campaignLost) {
		const lost = campaignStory?.campaignLost ?? {
			headline: t("rewind.lostHeadline"),
			line: t("rewind.lostLine")
		};
		return {
			phone: frame.phone,
			art,
			status: null,
			photo,
			sheet: {
				tag: t("rewind.tag.lost"),
				headline: lost.headline,
				body: lost.line,
				rows: [],
				primary: {
					stop: "saga",
					label: t("rewind.toSaga"),
					glyph: input.glyphs.primary
				},
				same: null,
				edit: null,
				shelve: null
			}
		};
	}
	const rows = [
		{
			key: "kept",
			label: t("rewind.kept"),
			tone: "heal",
			text: view.keptSummary
		},
		...panel ? [{
			key: "redo",
			label: t("rewind.redo"),
			tone: "cost",
			text: t("rewind.redoLine", { page: panel.pageNumber })
		}] : [],
		...view.gone.map((gone, index) => ({
			key: `gone:${index}`,
			label: t("rewind.gone"),
			tone: "caution",
			text: t("rewind.goneLine", { name: gone.name })
		}))
	];
	return {
		phone: frame.phone,
		art,
		status: null,
		photo,
		sheet: {
			tag: t("rewind.tag.notThat"),
			headline: rewindHeadlineOf(view),
			body: rewindIntroOf(view, !!panel),
			rows,
			primary: {
				stop: "rewind",
				label: rewindActionLabelOf(view),
				glyph: input.glyphs.primary
			},
			same: view.replaySeed === null ? null : {
				label: t("rewind.sameHands"),
				glyph: null
			},
			edit: {
				label: t("rewind.editDecks"),
				glyph: null
			},
			shelve: {
				label: t("rewind.shelve"),
				glyph: null
			}
		}
	};
}
// src/scenes/campaign/rewind.ts
/**
* C09 — Rewind: the villain's taunt after a lost issue, and the three ways forward (docs/campaign-mode-design.md
* §6.2). Everything here is read from the fold that already happened (`Aftermath`'s loss branch calls
* `campaignService().fold` before routing here) — this screen never folds anything itself, only reads
* `view/campaign-rewind-model.ts`'s summary of what the log kept and what it struck.
*
* MC10's expert-only Red Skull defeat can end the whole campaign on a loss (`record.status === "lost"`): that's
* shown as its own message, with no "REWIND ▸" — there is nothing left to retry.
*
* The whole screen is one page element over the canvas (`views/rewind/mc-rewind-page`, mounted by the shared campaign host,
* `shared/campaign-host.ts`), taking one typed model (`rewind/page-model.ts`) and raising one typed event, `mc-rewind`. This scene is the thin
* owner: the load (latest wins; a missing run or a failure shows a message with Back to the saga and Try again, never a blank screen), the
* focus route and navigation. It writes nothing to the run.
*/
var CampaignRewindScene = class extends __webpack_exports__default.Scene {
	#data;
	#record = null;
	#view = null;
	#status = LOADING;
	#hints = null;
	#host = new CampaignHost(this, {
		tag: "mc-rewind-page",
		paint: (page, leases) => {
			page.model = rewindPageModelOf({
				scene: this,
				leases,
				nodeId: this.#data.nodeId,
				record: this.#record,
				view: this.#view,
				status: this.#status,
				glyphs: { primary: this.#hints?.glyph("confirm") ?? null }
			});
		},
		route: () => ({
			onCancel: () => this.#saga(),
			onScroll: (_dx, dy) => this.#scrollBy(dy),
			onPage: (direction) => this.#scrollBy(direction * 400),
			primary: () => this.#host.stops.has("rewind") ? "rewind" : this.#host.stops.has("saga") ? "saga" : this.#host.stops.has("retry") ? "retry" : null
		})
	});
	constructor() {
		super(SCENES.campaignRewind);
	}
	init(data) {
		this.#data = data;
		this.#record = null;
		this.#view = null;
		this.#status = LOADING;
	}
	create() {
		this.cameras.main.setBackgroundColor(cssOf(surface.void.hex));
		const host = this.#host;
		host.open();
		this.#hints = new BriefingHints(this, () => host.draw());
		host.own(() => {
			this.#hints?.dispose();
			this.#hints = null;
		});
		host.element.addEventListener(REWIND_EVENT, (event) => this.#heard(event.detail));
		host.draw();
		this.#load();
		fadeScreenIn(this);
	}
	#heard(detail) {
		switch (detail.type) {
			case "rewind": return this.#rewind();
			case "same-hands": return this.#rewind(this.#view?.replaySeed ?? void 0);
			case "edit-decks": return this.#editDecks();
			case "saga":
			case "back": return this.#saga();
			case "retry":
				this.#status = LOADING;
				this.#host.draw();
				this.#load();
				return;
		}
	}
	async #load() {
		const fail = (message, retry) => {
			this.#status = {
				kind: "error",
				message,
				retry
			};
			this.#host.draw();
		};
		const outcome = await this.#host.load("rewind", async () => {
			const service = campaignService();
			const record = await service.load(this.#data.runId);
			if (!record) return null;
			const definition = service.definitionFor(record);
			const nodeIds = definition.graph.nodes.map((node) => node.id);
			return {
				record,
				view: rewindViewOf(record, this.#data.nodeId, (id) => issueNumberOf(nodeIds, id), campaignCardsById(), definition)
			};
		});
		if (outcome.status === "stale") return;
		if (outcome.status === "error") return fail(t("rewind.failed"), true);
		if (!outcome.value) return fail(t("rewind.notFound"), false);
		const { record, view } = outcome.value;
		appSession().music?.playInterlude(record.campaignId);
		this.#record = record;
		this.#view = view;
		this.#status = null;
		this.#host.draw();
	}
	#saga() {
		this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignSaga));
	}
	/** A plain rewind deals a fresh shuffle; `replaySeed` replays the lost attempt's own deal instead. */
	#rewind(replaySeed) {
		const record = this.#record;
		if (!record) return;
		this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignBriefing, {
			runId: record.id,
			...replaySeed === void 0 ? {} : { replaySeed }
		}));
	}
	#editDecks() {
		const record = this.#record;
		const seatNumber = record?.seats[0]?.seatNumber;
		if (!record || seatNumber === void 0) return;
		this.#host.navigate(() => requestScreenAsync(this, SCENES.campaignDeckEdit, {
			runId: record.id,
			seatNumber,
			returnTo: {
				key: SCENES.campaignRewind,
				data: this.#data
			}
		}));
	}
	#scrollBy(top) {
		if (this.#host.alive) this.#host.element.scroller?.scrollBy({ top });
	}
};
export { CampaignRewindScene };
