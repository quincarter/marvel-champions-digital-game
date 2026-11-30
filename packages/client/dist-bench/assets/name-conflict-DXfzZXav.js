import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { G as i$1, J as b, K as A, V as ThemeStyles, X as i } from "./dom-ring-DIjOu6gq.js";
import { n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import { Pi as unscriptedCards } from "./setup-DwgtlrGq.js";
import { t as bindRegionCards } from "./region-card-interaction-BaZgYlRV.js";
import { t as PictureLeases } from "./picture-leases-DYgvZ6sq.js";
import { i as onLanguageChange, r as onArtChange } from "./language-change-FOdj55m0.js";
import { l as resetHoverCards, u as screenHoverArea } from "./card-hover-preview-CFsrLbyE.js";
import "./src-Bd5ah3Vu.js";
import { T as POOL_CARDS, r as POOL_DEPS, t as CARDS_BY_ID } from "./pool-H7vPnMc2.js";
import { p as unlocks } from "./progression-CQTdvYyC.js";
import { a as sheetSubtitle, i as ownCardMark, r as nameConflictsOf, t as applyDeckSwaps } from "./name-conflicts-B6nttorr.js";
import { n as replacementCandidatesOf, t as recommendedReplacementOf } from "./replacement-candidates-Csp4sbGH.js";
import { o as artFor, s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { t as hintGlyphOf } from "./hint-glyph-H7a-DDLG.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { n as aspectStampOf } from "./aspect-stamp-CfxuPBrd.js";
import { t as cardTypeWordOf } from "./card-type-word-CV2cGqh9.js";
import { r as glyphsForShortcut } from "./input-glyph-model-Bok7nXPn.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { t as OverlayScene } from "./overlay-scene-B39esnhS.js";
// src/components/name-conflict/conflict-answers.ts
/**
* The two answers of a clash as `mc-answer-row` chips: Replace (red; a hero's own card that cannot be swapped has none) and
* Keep as a resource (chosen once kept). Each carries the typed `mc-name-conflict` action the sheet relay raises.
*/
function conflictAnswers(row) {
	const keep = {
		stop: `keep:${row.index}`,
		label: row.keepLabel,
		action: {
			type: "keep",
			index: row.index
		},
		selected: row.status === "kept"
	};
	if (!row.canReplace) return [keep];
	return [{
		stop: `replace:${row.index}`,
		label: row.replaceLabel,
		action: {
			type: "replace",
			index: row.index
		},
		tone: "alert"
	}, keep];
}
// src/components/name-conflict/mc-replacement-row/mc-replacement-row.styles.ts
var McReplacementRowStyles = i`
  :host {
    display: block;
    height: 90px;
  }
  mc-press-card {
    height: 100%;
    --pad: 0;
  }
  .content {
    position: relative;
    height: 74px;
  }
  mc-media-row {
    height: 100%;
  }
  .start {
    position: absolute;
    top: 4px;
    right: 6px;
    display: inline-flex;
    align-items: center;
    min-height: 22px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    letter-spacing: 1px;
    text-transform: uppercase;
    pointer-events: none;
  }
  .word {
    padding: 2px 6px;
  }
`;
// src/components/name-conflict/mc-replacement-row/McReplacementRow.ts
/** The card's front, for the card popover. */
var FRONT = { kind: "front" };
/**
* # Replacement row
* One legal replacement card in the picker: the card's picture, its name, its type line (with Team-Up and Recommended),
* its cost and its aspect, as an `mc-media-row` inside an `mc-press-card`. A tap chooses it (a tap on the chosen one
* confirms it, as A does on a pad), a hold or the route's Inspect looks at the card, and a mouse over the picture opens the
* card popover (the media row's `card-id`). The chosen row has a heavy border and a tick on its name, never colour alone; on a pad it also
* says "Start Replace" (`mc-glyph-hint`), so the forward button is found without walking down the list.
*
* Needs `@mc/ui` defined (`mc-press-card`, `mc-media-row`, `mc-glyph-hint`). Focus stop: `pick:<card id>`.
*
* @element mc-replacement-row
* @prop model - The candidate (`ReplacementModel`).
*/
var McReplacementRow = class extends i$1 {
	static styles = [ThemeStyles, McReplacementRowStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
	}
	render() {
		const row = this.model;
		if (!row) return A;
		const start = row.start;
		return b`<mc-press-card
      data-stop=${`pick:${row.cardId}`}
      ?selected=${row.selected}
      .action=${row.selected ? { type: "confirm" } : {
			type: "select",
			cardId: row.cardId
		}}
      .holdAction=${{
			type: "inspect",
			cardId: row.cardId
		}}
    >
      <div class="content">
        <mc-media-row
          .heading=${row.name}
          .meta=${row.meta}
          .foot=${row.cost}
          .badge=${row.badge}
          .src=${row.src ?? ""}
          .retry=${row.retry ?? ""}
          .cardId=${row.cardId}
          .cardFace=${FRONT}
          fit="contain"
        ></mc-media-row>
        ${start ? b`<span class="start" style=${`padding-left:${(start.glyph?.width ?? 0) + (start.glyph ? 12 : 4)}px`}>
                ${start.glyph ? b`<mc-glyph-hint .glyph=${start.glyph}></mc-glyph-hint>` : A}
                <span class="word">${start.label}</span>
              </span>` : A}
      </div>
    </mc-press-card>`;
	}
};
// src/components/name-conflict/mc-replacement-row/mc-replacement-row.ts
if (!customElements.get("mc-replacement-row")) customElements.define("mc-replacement-row", McReplacementRow);
// src/components/name-conflict/name-conflict.types.ts
var NAME_CONFLICT_EVENT = "mc-name-conflict";
// src/components/name-conflict/name-conflict.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against NameConflictEvent). */
var NAME_CONFLICT_FEATURE = defineFeature(NAME_CONFLICT_EVENT, {
	replace: { index: ["number"] },
	keep: { index: ["number"] },
	select: { cardId: ["string"] },
	inspect: { cardId: ["string"] },
	confirm: {},
	cancel: {},
	back: {},
	continue: {}
});
// src/views/name-conflict/mc-name-conflict-sheet/mc-name-conflict-sheet.styles.ts
var McNameConflictSheetStyles = i`
  :host {
    display: block;
    position: absolute;
    inset: 0;
  }
  .subtitle {
    margin: 0;
    font-size: 13px;
    line-height: 1.35;
    opacity: 0.8;
  }
  .list {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding-right: 4px;
  }
  .none {
    margin: 0;
    font-size: 14px;
    opacity: 0.75;
  }
  .foot {
    display: flex;
    gap: 8px;
  }
  .foot mc-hint-button {
    flex: 1 1 0;
    min-width: 0;
    height: 52px;
  }
`;
// src/views/name-conflict/mc-name-conflict-sheet/McNameConflictSheet.ts
/**
* # Cards that can't be played (sheet)
* The overlay both seat screens open when Play or Sign finds a card that cannot enter play beside another seat's hero: an
* `mc-dialog` over a scrim with a short sheet of the clashes (`mc-answer-row` in its boxed look: Replace, or Keep as a resource) and, once
* Replace is chosen, the picker of legal replacements (`mc-replacement-row`, the recommended one chosen). The footer has Back
* and the forward button (Continue in the list, Replace in the picker; dimmed with its reason until it can be pressed), each
* with its pad glyph. The list scrolls natively. A tap on the scrim presses nothing: this is a decision, left by Back.
*
* Needs `@mc/ui` defined. Focus stops: `replace:<n>`, `keep:<n>`, `back`, `continue` in the list; `pick:<card id>`, `cancel`,
* `confirm` in the picker.
*
* @element mc-name-conflict-sheet
* @prop model - The sheet (`NameConflictSheetModel`); null draws nothing.
* @fires mc-name-conflict - `NameConflictEvent`.
*/
var McNameConflictSheet = class extends i$1 {
	static styles = [ThemeStyles, McNameConflictSheetStyles];
	static properties = { model: { attribute: false } };
	#relay = new FeatureRelay(this, NAME_CONFLICT_FEATURE);
	constructor() {
		super();
		this.model = null;
	}
	/** The list's scrolling box, for the pad's stick and paging. */
	get scroller() {
		return this.renderRoot.querySelector("mc-dialog")?.scroller ?? null;
	}
	#press(detail) {
		return (event) => {
			event.stopPropagation();
			this.#relay.say(detail);
		};
	}
	render() {
		const m = this.model;
		if (!m) return A;
		const picker = m.mode === "picker";
		return b`<mc-dialog
      .heading=${m.title}
      .width=${680}
      ?tall=${picker}
      @mc-dialog-dismiss=${(e) => e.stopPropagation()}
      @mc-dialog-grab=${(e) => e.preventDefault()}
    >
      <p class="subtitle" slot="intro">${m.subtitle}</p>
      <div class="list">
        ${picker ? m.noLegal !== null ? b`<p class="none">${m.noLegal}</p>` : m.candidates.map((card) => b`<mc-replacement-row .model=${card}></mc-replacement-row>`) : m.rows.map((row) => b`<mc-answer-row
                    look="boxed"
                    .heading=${row.line}
                    .detail=${row.statusText}
                    tone=${row.status === "pending" ? "pending" : "done"}
                    .answers=${conflictAnswers(row)}
                  ></mc-answer-row>`)}
      </div>
      <div slot="footer" class="foot">
        <mc-hint-button
          kind="secondary"
          data-stop=${picker ? "cancel" : "back"}
          .label=${m.back.label}
          .glyph=${m.back.glyph}
          @mc-press=${this.#press({ type: picker ? "cancel" : "back" })}
        ></mc-hint-button>
        <mc-hint-button
          kind="primary"
          data-stop=${picker ? "confirm" : "continue"}
          .label=${m.forward.label}
          .glyph=${m.forward.glyph}
          ?disabled=${!m.forward.enabled}
          .reason=${m.forward.reason}
          @mc-press=${this.#press({ type: picker ? "confirm" : "continue" })}
        ></mc-hint-button>
      </div>
    </mc-dialog>`;
	}
};
// src/views/name-conflict/mc-name-conflict-sheet/mc-name-conflict-sheet.ts
if (!customElements.get("mc-name-conflict-sheet")) customElements.define("mc-name-conflict-sheet", McNameConflictSheet);
// src/scenes/name-conflict/conflict-answers.ts
var ConflictAnswers = class {
	#data;
	#swaps;
	#kept;
	entries;
	picker = null;
	#cache = /* @__PURE__ */ new Map();
	constructor(data) {
		this.#data = data;
		this.#swaps = [...data.swaps];
		this.#kept = [...data.kept];
		this.entries = nameConflictsOf(this.#effectiveSeats(), CARDS_BY_ID, data.tableRules).map((conflict) => ({ conflict }));
	}
	get continueLabel() {
		return this.#data.continueLabel;
	}
	/** The seats with every replacement made so far applied. */
	#effectiveSeats() {
		return this.#data.decks.map((deck) => ({ deck: applyDeckSwaps(deck, this.#swaps) }));
	}
	statusOf(entry) {
		const { deckId, cardId } = entry.conflict;
		if (this.#swaps.some((s) => s.deckId === deckId && s.from === cardId)) return "replaced";
		if (this.#kept.some((k) => k.deckId === deckId && k.cardId === cardId)) return "kept";
		return "pending";
	}
	allAnswered() {
		return this.entries.every((entry) => this.statusOf(entry) !== "pending");
	}
	replacementNameOf(entry) {
		const swap = this.#swaps.find((s) => s.deckId === entry.conflict.deckId && s.from === entry.conflict.cardId);
		return swap ? CARDS_BY_ID.get(swap.to)?.name ?? swap.to : "";
	}
	#changed() {
		this.#cache.clear();
		this.#data.onChange([...this.#swaps], [...this.#kept]);
	}
	keep(entry) {
		const { deckId, cardId } = entry.conflict;
		this.#swaps = this.#swaps.filter((s) => !(s.deckId === deckId && s.from === cardId));
		if (!this.#kept.some((k) => k.deckId === deckId && k.cardId === cardId)) this.#kept.push({
			deckId,
			cardId
		});
		this.#changed();
	}
	/** A hero's own card is replaceable only when a Team-Up card qualifies (RRG 1.8 p. 50); any other card always is. */
	canReplace(entry) {
		return !entry.conflict.identitySpecific || this.#candidatesFor(entry).length > 0;
	}
	openPicker(entry) {
		if (!this.canReplace(entry)) return;
		const candidates = this.#candidatesFor(entry);
		this.picker = {
			entry,
			candidates,
			selected: recommendedReplacementOf(candidates)
		};
	}
	closePicker() {
		this.picker = null;
	}
	select(cardId) {
		if (!this.picker || this.picker.selected === cardId) return false;
		this.picker.selected = cardId;
		return true;
	}
	confirm() {
		const picker = this.picker;
		if (!picker?.selected) return;
		const { deckId, cardId } = picker.entry.conflict;
		this.#swaps = this.#swaps.filter((s) => !(s.deckId === deckId && s.from === cardId));
		this.#swaps.push({
			deckId,
			from: cardId,
			to: picker.selected
		});
		this.#kept = this.#kept.filter((k) => !(k.deckId === deckId && k.cardId === cardId));
		this.picker = null;
		this.#changed();
	}
	/** Who can replace this row's card, best first; computed once per answer. */
	#candidatesFor(entry) {
		const key = `${entry.conflict.deckId}|${entry.conflict.cardId}`;
		let found = this.#cache.get(key);
		if (!found) {
			found = this.#compute(entry);
			this.#cache.set(key, found);
		}
		return found;
	}
	#compute(entry) {
		const { conflict } = entry;
		const base = this.#data.decks.find((deck) => deck.id === conflict.deckId);
		if (!base) return [];
		const others = this.#swaps.filter((s) => !(s.deckId === conflict.deckId && s.from === conflict.cardId));
		const deck = applyDeckSwaps(base, others);
		const heroes = this.#effectiveSeats().map((seat) => seat.deck).map((d) => CARDS_BY_ID.get(d.identityCardId)).filter((card) => card?.type === "hero_identity");
		const identity = CARDS_BY_ID.get(deck.identityCardId);
		if (identity?.type !== "hero_identity") return [];
		const unscripted = /* @__PURE__ */ new Map();
		const playable = (card) => {
			let known = unscripted.get(card.id);
			if (known === void 0) {
				known = unscriptedCards({
					identityCardId: identity.id,
					aspects: deck.aspects,
					cards: [{
						cardId: card.id,
						quantity: 1
					}]
				}, POOL_CARDS, POOL_DEPS).includes(card.id);
				unscripted.set(card.id, known);
			}
			return !known;
		};
		return replacementCandidatesOf({
			deck,
			fromCardId: conflict.cardId,
			seatedHeroes: heroes,
			identity,
			pool: POOL_CARDS,
			...this.#data.tableRules ? { tableRules: this.#data.tableRules } : {},
			isUnlocked: (card) => unlocks().waveLock(card.cycleId) === null,
			isPlayable: playable
		});
	}
};
// src/scenes/name-conflict/conflict-sheet-model.ts
var ASPECTS = [
	"aggression",
	"justice",
	"protection",
	"leadership",
	"pool",
	"basic"
];
/** Start (the pause shortcut) presses the forward button on a pad, and only there. */
var startOnPad = (set, snapshot) => set === "pad" ? glyphsForShortcut("pause", snapshot.state, snapshot.settings, null) : null;
function rowOf(answers, entry, index) {
	const status = answers.statusOf(entry);
	const canReplace = answers.canReplace(entry);
	const statusText = status === "pending" && entry.conflict.identitySpecific ? ownCardMark(entry.conflict.heroName, canReplace) : status === "replaced" ? t("nameConflict.replacedWith", { card: answers.replacementNameOf(entry) }) : status === "kept" ? t("nameConflict.kept") : t("nameConflict.pending");
	return {
		index,
		line: entry.conflict.line,
		status,
		statusText,
		canReplace,
		replaceLabel: status === "replaced" ? t("nameConflict.change") : entry.conflict.identitySpecific ? t("nameConflict.replaceTeamUp") : t("nameConflict.replace"),
		keepLabel: t("nameConflict.keep")
	};
}
function candidatesOf(picker, leases, glyphs) {
	return picker.candidates.map((candidate, index) => {
		const { card } = candidate;
		const selected = picker.selected === card.id;
		const held = leases.image(artFor(card, { kind: "front" }));
		const aspect = "aspect" in card ? String(card.aspect) : "";
		const stamp = ASPECTS.includes(aspect) ? aspectStampOf(aspect, artLanguageNow()) : null;
		const cost = "cost" in card ? String(card.cost) : "—";
		return {
			cardId: card.id,
			name: `${selected ? "✓ " : ""}${card.name}`,
			selected,
			meta: [
				cardTypeWordOf(card.type),
				candidate.teamUp ? t("nameConflict.teamUp") : "",
				index === 0 ? t("nameConflict.recommended") : ""
			].filter(Boolean).join(" · "),
			cost: t("nameConflict.cost", { cost }),
			badge: (stamp?.label ?? t("aspect.hero")).toUpperCase(),
			src: held.src,
			...held.retry !== void 0 ? { retry: held.retry } : {},
			start: selected ? {
				label: t("nameConflict.replace"),
				glyph: glyphs.glyph("start-replace", [], "ink", 22, "inside", startOnPad)
			} : null
		};
	});
}
function conflictSheetModelOf(answers, leases, glyphs) {
	const picker = answers.picker;
	const base = {
		back: {
			label: t("common.back"),
			glyph: hintGlyphOf(glyphs.glyph("back", ["cancel"], "paper", 52))
		},
		rows: [],
		candidates: [],
		noLegal: null
	};
	if (picker) {
		const pick = picker.selected !== null;
		return {
			...base,
			mode: "picker",
			title: t("nameConflict.replaceTitle", { card: picker.entry.conflict.cardName }),
			subtitle: t("nameConflict.inDeck", { hero: picker.entry.conflict.heroName }),
			candidates: candidatesOf(picker, leases, glyphs),
			noLegal: picker.candidates.length === 0 ? t("nameConflict.noLegal") : null,
			forward: {
				label: t("nameConflict.replace"),
				glyph: pick ? hintGlyphOf(glyphs.glyph("confirm", [], "ink", 52, "inside", startOnPad)) : null,
				enabled: pick,
				reason: pick ? "" : t("nameConflict.chooseFirst")
			}
		};
	}
	const entries = answers.entries;
	const ready = answers.allAnswered();
	return {
		...base,
		mode: "list",
		title: t("nameConflict.title"),
		subtitle: sheetSubtitle(entries.map((entry) => entry.conflict.identitySpecific), entries.map((entry) => entry.conflict.identitySpecific && answers.canReplace(entry))),
		rows: entries.map((entry, index) => rowOf(answers, entry, index)),
		forward: {
			label: answers.continueLabel,
			glyph: ready ? hintGlyphOf(glyphs.glyph("continue", [], "ink", 52, "inside", startOnPad)) : null,
			enabled: ready,
			reason: ready ? "" : t("nameConflict.answerAll")
		}
	};
}
// src/scenes/name-conflict.ts
/**
* "Cards that can't be played" (owner, 2026-10-03): the sheet both seat screens open when the player presses Play (Take
* your seats) or Sign (Sign the roster) while a card in a seated deck cannot enter play beside another seat's hero
* (`view/name-conflicts.ts`). It lists each clash in one short line with two choices:
*
*  - **Replace**: opens a picker of legal replacements for that deck (`view/replacement-candidates.ts`), each with the
*    card's picture, name, cost and aspect badge, the recommended one preselected; Inspect by right-click or hold.
*  - **Keep as a resource**: acknowledges the card, which stays in the deck and can still be spent to pay.
*
* Once every card is answered, Continue carries on to what the player pressed. The sheet decides nothing about the
* deck itself: it hands each answer back (`onChange`) and the caller applies it as the game (or the campaign roster) is
* built; the player's saved deck is never modified.
*
* **The sheet is one custom element**, `mc-name-conflict-sheet` (`views/name-conflict`), mounted as an overlay over the
* screen under it. This scene keeps the answers (`name-conflict/conflict-answers.ts`), sets the element's model, handles
* the typed `mc-name-conflict` event, and owns the focus route, the card hover popover, Inspect and the input switch-off of
* the screen below.
*/
var NameConflictOverlay = class extends OverlayScene {
	#data;
	#answers;
	#hover = null;
	#cardUi = null;
	#leases = new PictureLeases();
	/** The list reads from its top when the picker opens or closes. */
	#fromTop = false;
	constructor() {
		super(SCENES.nameConflict);
	}
	create(data) {
		this.#data = data;
		this.#answers = new ConflictAnswers(data);
		const { region, element } = this.openOverlay({
			tag: "mc-name-conflict-sheet",
			silence: data.from,
			glyphs: true,
			redraw: () => this.#draw(),
			route: {
				blocked: () => this.scene.isActive(SCENES.inspect),
				onCancel: () => this.#answers.picker ? this.#closePicker() : this.#close(),
				primary: () => this.#answers.picker ? "confirm" : "continue"
			}
		});
		this.#leases.watch(element);
		element.addEventListener(NAME_CONFLICT_EVENT, (event) => this.#handle(event.detail));
		resetHoverCards(this);
		this.#cardUi = bindRegionCards(this, region, {
			inspect: (cardId) => this.#inspect(cardId),
			area: (pointer) => screenHoverArea(this, pointer, { blocked: () => this.scene.isActive(SCENES.inspect) })
		});
		this.#hover = this.#cardUi.hover;
		const languageOff = onLanguageChange(() => this.sys.isActive() && this.#draw());
		const artOff = onArtChange(() => this.sys.isActive() && this.#draw());
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			languageOff();
			artOff();
			this.#leases.dispose();
			this.#cardUi?.destroy();
			this.#cardUi = null;
			this.#hover = null;
		});
		this.#draw();
	}
	#close() {
		this.scene.stop();
	}
	#closePicker() {
		this.#answers.closePicker();
		this.#fromTop = true;
		this.#draw();
	}
	#handle(event) {
		const answers = this.#answers;
		switch (event.type) {
			case "back": return this.#close();
			case "cancel": return this.#closePicker();
			case "continue": {
				if (!answers.allAnswered()) return;
				const { onContinue } = this.#data;
				this.scene.stop();
				return onContinue();
			}
			case "keep":
				answers.keep(answers.entries[event.index]);
				return this.#draw();
			case "replace":
				answers.openPicker(answers.entries[event.index]);
				this.#fromTop = true;
				return this.#draw();
			case "select":
				if (answers.select(event.cardId)) this.#draw();
				return;
			case "confirm":
				answers.confirm();
				this.#fromTop = true;
				return this.#draw();
			case "inspect": return this.#inspect(event.cardId);
		}
	}
	#inspect(cardId) {
		if (this.scene.isActive(SCENES.inspect)) return;
		this.input.enabled = false;
		this.scene.launch(SCENES.inspect, { card: {
			cardId,
			face: { kind: "front" }
		} });
		this.scene.bringToTop(SCENES.inspect);
		this.scene.get(SCENES.inspect).events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			this.input.enabled = true;
		});
	}
	/** The model from the answers, set on the sheet; the route's stops are read once it has drawn. */
	#draw() {
		const glyphs = this.glyphs;
		if (!glyphs) return;
		this.#leases.begin();
		glyphs.reset();
		resetHoverCards(this);
		this.present((element) => {
			element.model = conflictSheetModelOf(this.#answers, this.#leases, glyphs);
		}, {
			before: () => {
				this.#leases.end();
				glyphs.settled();
				if (this.#fromTop) {
					const scroller = this.scroller;
					if (scroller) scroller.scrollTop = 0;
					this.#fromTop = false;
				}
			},
			then: () => {
				this.#hover?.onDraw();
				this.#publish();
			}
		});
	}
	/** Dev-only e2e hook: what the sheet shows right now. Never referenced by product code. */
	#publish() {
		const answers = this.#answers;
		const picker = answers.picker;
		window.__mcNameConflictDebug = {
			mode: picker ? "picker" : "sheet",
			entries: () => answers.entries.map((entry) => ({
				line: entry.conflict.line,
				deckId: entry.conflict.deckId,
				cardId: entry.conflict.cardId,
				status: answers.statusOf(entry)
			})),
			unresolved: () => answers.entries.filter((entry) => answers.statusOf(entry) === "pending").length,
			candidates: () => answers.picker?.candidates.map((c) => ({
				id: c.card.id,
				name: c.card.name,
				tier: c.tier
			})) ?? [],
			selected: () => answers.picker?.selected ?? null
		};
	}
};
/** Opens the sheet over `scene` for the seated `decks`; the caller keeps every answer (`onChange`). */
function openNameConflictSheet(scene, data) {
	if (scene.scene.isActive(SCENES.nameConflict)) return;
	scene.scene.launch(SCENES.nameConflict, {
		...data,
		from: scene.scene.key
	});
}
export { openNameConflictSheet as n, NameConflictOverlay as t };
