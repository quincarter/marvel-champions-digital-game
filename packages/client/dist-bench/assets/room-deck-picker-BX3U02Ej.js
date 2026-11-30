import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { A as cancelPressesWithin } from "./input-DMPENlYx.js";
import { G as i$1, J as b, K as A, V as ThemeStyles, X as i, a as focusStopsOf, f as mountElement, i as collectStops, r as bindStopFocus, t as domFocusRing } from "./dom-ring-DIjOu6gq.js";
import { i as oneOfAt, n as defineFeature, t as FeatureRelay } from "./feature-relay-DTyu1jQK.js";
import { t as PictureLeases } from "./picture-leases-DYgvZ6sq.js";
import { f as currentCardsById, g as currentPool, l as POOL_VERSION, p as currentDeps } from "./pool-H7vPnMc2.js";
import { t as bindRegionCards } from "./region-card-interaction-BaZgYlRV.js";
import { t as ControlGlyphs } from "./control-glyphs-DdiC6V3A.js";
import { t as SceneRender } from "./scene-render-h3VhiOX0.js";
import { n as importedDeckNote, r as ActiveCaret, t as importMarvelCdbDeck } from "./marvelcdb-import-C-fi3lH3.js";
import { i as onLanguageChange, r as onArtChange } from "./language-change-FOdj55m0.js";
import { $ as warmDeckWorker, N as roomState, s as chooseDeck, x as presetDeck, y as onRoomState } from "./room-Dz31bzXh.js";
import { b as surface } from "./tokens-73oS1jOt.js";
import { a as campaignFrame } from "./campaign-chrome-CWcGWpa0.js";
import { l as resetHoverCards } from "./card-hover-preview-CFsrLbyE.js";
import { n as cssOf } from "./theme-Cwdm7LOU.js";
import { n as fadeScreenIn, r as goToScreen } from "./transitions-BhnwY3dE.js";
import { s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { a as tPlural, i as t } from "./translate-7QrPtBxA.js";
import { a as deckCountText, c as deckStatsOf, i as costCurveBars, o as deckListGroupsOf, r as compositionTilesOf } from "./deck-stats-DrA9y1mD.js";
import { d as isCommunityDeckId } from "./roster-filter-f09bs0Cg.js";
import { n as oneDecimal } from "./number-format-xQjwX8ve.js";
import { a as FocusRoute } from "./focus-route-BXQuLvGr.js";
import { n as SCENES } from "./keys-cAzz-xfx.js";
import { r as deckStorage, t as appSession } from "./session-DZB5jeGQ.js";
import { d as primeDeckOption, i as cachedDeckOption } from "./deck-list-model-JTT_Ej7y.js";
import { t as DeckSearchClient } from "./deck-search-client-CaGQXRr_.js";
import { i as poolSpecOf, r as poolSourceOf, t as PoolClient } from "./pool-client-BSe8fsrq.js";
import { n as seatableDecksOf, r as seatableOptionsNow } from "./seatable-decks-BZHiajJ1.js";
import { t as hintGlyphOf } from "./hint-glyph-H7a-DDLG.js";
import { t as deckReasonText } from "./deck-reason-O4YuvoWU.js";
import { r as aspectStampsOf, t as aspectName } from "./aspect-stamp-CfxuPBrd.js";
import { i as localHeroName, t as deckDisplayName } from "./deck-names-D_XtwO2N.js";
import { c as queryScoreOf } from "./deck-search-BIRMHXTh.js";
import { v as seatNameOf } from "./room-lobby-model-DSnFThL2.js";
import { t as heroPictureOf } from "./hero-picture-CEFXGkZa.js";
import { t as bindCaretEscape } from "./text-field-escape-DFcB3uix.js";
// src/components/room-deck-picker/room-deck-picker.types.ts
/** The event the picker's elements raise (composed, bubbling); it is in `GUARDED_EVENTS`. */
var ROOM_PICKER_EVENT = "mc-room-picker";
// src/components/room-deck-picker/room-deck-picker.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against RoomPickerEvent). */
var ROOM_PICKER_FEATURE = defineFeature(ROOM_PICKER_EVENT, {
	back: {},
	view: { mode: oneOfAt()(["grid", "list"]) },
	build: {},
	"import-toggle": {},
	"import-go": {},
	open: { id: ["string"] },
	pick: {
		id: ["string"],
		disabled: ["boolean"]
	},
	panel: { action: oneOfAt()([
		"close",
		"edit",
		"use"
	]) }
});
// src/components/room-deck-picker/mc-picker-controls/mc-picker-controls.styles.ts
var McPickerControlsStyles = i`
  :host {
    display: block;
  }
  mc-search-bar {
    --search-bar-height: 52px;
  }
  .row {
    display: flex;
    gap: 6px;
  }
  mc-chip {
    --chip-size: 13px;
    --chip-pad: 6px;
    flex: 1 1 0;
  }
  .toggle {
    flex: 0 0 70px;
  }
  .go {
    flex: 0 0 104px;
  }
  .makers mc-chip {
    min-height: 44px;
  }
  @media (max-width: 600px) {
    .toggle {
      flex-basis: 58px;
    }
  }
`;
// src/components/room-deck-picker/mc-picker-controls/McPickerControls.ts
/**
* # Picker controls
* The rows above the room deck picker's list, drawn with one `mc-search-bar` (`@mc/ui`): the search field with the Grid / List toggle; under them Build a deck and
* Import from MarvelCDB side by side, always there (a player with no deck needs them most); and, while Import is open,
* the link field with its own Import button. Every control is a tap (`mc-chip`), so a swipe's lift presses nothing.
* The two fields raise their own `mc-search` / `mc-submit` (the region keeps a covered field at the text the picker took),
* and show the text the picker has taken, never a live draft.
*
* Needs `@mc/ui` defined (`mc-chip`, `mc-search-bar`). Focus stops: `search`, `view:grid`, `view:list`, `build`,
* `import`, `import-field`, `import-go`.
*
* @element mc-picker-controls
* @prop model - The controls (`PickerControlsModel`).
* @fires mc-room-picker - `view`, `build`, `import-toggle`, `import-go`.
*/
var McPickerControls = class extends i$1 {
	static styles = [ThemeStyles, McPickerControlsStyles];
	static properties = { model: { attribute: false } };
	constructor() {
		super();
		this.model = null;
		new FeatureRelay(this, ROOM_PICKER_FEATURE);
	}
	#view(m, mode, label) {
		return b`<mc-chip
      class="toggle"
      data-stop=${`view:${mode}`}
      .label=${label}
      ?selected=${m.view === mode}
      .action=${{
			type: "view",
			mode
		}}
    ></mc-chip>`;
	}
	render() {
		const m = this.model;
		if (!m) return A;
		return b`<mc-search-bar
      value=${m.search}
      placeholder=${m.searchPlaceholder}
      clear-label=${m.clearLabel}
      search-stop="search"
      escape-clears
    >
      ${this.#view(m, "grid", m.gridLabel)} ${this.#view(m, "list", m.listLabel)}
      <div slot="below" class="row makers">
        <mc-chip data-stop="build" .label=${m.buildLabel} .action=${{ type: "build" }}></mc-chip>
        <mc-chip
          data-stop="import"
          .label=${m.importLabel}
          ?selected=${m.importOpen}
          .action=${{ type: "import-toggle" }}
        ></mc-chip>
      </div>
      ${m.importOpen ? b`<mc-search-bar
              slot="below"
              value=${m.importText}
              placeholder=${m.importPlaceholder}
              clear-label=${m.clearLabel}
              search-stop="import-field"
              max-length="200"
              debounce="0"
              keep-focus
              escape-clears
            >
              <mc-chip
                class="go"
                data-stop="import-go"
                .label=${m.importGoLabel}
                ?disabled=${m.importBusy}
                .action=${{ type: "import-go" }}
              ></mc-chip>
            </mc-search-bar>` : A}
    </mc-search-bar>`;
	}
};
// src/components/room-deck-picker/mc-picker-controls/mc-picker-controls.ts
if (!customElements.get("mc-picker-controls")) customElements.define("mc-picker-controls", McPickerControls);
// src/views/room-deck-picker/mc-room-deck-picker-page/mc-room-deck-picker-page.styles.ts
/**
* The ink bar across the top over a paper body. Wide: the controls and decks fill the width and the details slide in at the
* right, the decks narrowing to make room. Sheet (a phone, a portrait tablet): the details cover the body under the bar, and
* the controls and decks stay in place (their scroll kept) but hidden and inert while it is open.
*/
var McRoomDeckPickerPageStyles = i`
  :host {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    --gutter: 24px;
  }
  :host([compact]) {
    --gutter: 16px;
  }
  .content {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
  }
  .bar {
    flex: none;
  }
  .body {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    gap: 12px;
    padding: 12px var(--gutter) var(--gutter);
  }
  .main {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .main[data-covered] {
    visibility: hidden;
  }
  .decks {
    flex: 1 1 0;
    min-height: 0;
  }
  .details {
    flex: 0 0 clamp(360px, 30vw, 440px);
    min-width: 0;
    animation: slide-in 220ms ease-out;
  }
  :host([presentation="sheet"]) .details {
    position: absolute;
    inset: 0;
    z-index: 2;
    flex: none;
    animation-name: rise-in;
  }
  :host([presentation="sheet"]) .body {
    padding: 0;
  }
  :host([presentation="sheet"]) .main {
    padding: 12px var(--gutter) var(--gutter);
  }
  :host([still]) .details {
    animation: none;
  }
  mc-toast {
    --mc-toast-bottom: 24px;
  }
  @keyframes slide-in {
    from {
      transform: translateX(100%);
    }
  }
  @keyframes rise-in {
    from {
      transform: translateY(35%);
      opacity: 0;
    }
  }
`;
// src/views/room-deck-picker/mc-room-deck-picker-page/McRoomDeckPickerPage.ts
/**
* # Room deck picker (page)
* The whole screen as one element that only composes sections and holds no state: the ink top bar, the controls (search,
* Grid / List, Build, Import), the decks (`mc-deck-grid`) and, for the open deck, its details (`mc-deck-details`), which
* slide in beside the decks on a wide screen and are a sheet over the whole screen under the bar on a phone or a portrait
* tablet. A note (`mc-toast`) says why a press did nothing; while a deck is on its way a dialog stands over everything
* and the screen under it is inert (a second press does nothing). Layout is CSS.
*
* Needs `@mc/ui` defined. The scene mounts it in a `DomRegion`, sets `model` and listens for `mc-room-picker` (typed), the
* fields' own `mc-search` / `mc-submit` / `mc-search-focus`, and the card events its pictures raise.
*
* @element mc-room-deck-picker-page
* @prop model - `RoomDeckPickerPageModel`.
* @fires mc-room-picker - `RoomPickerEvent`: from the bar, the decks, the details and the controls.
*/
var McRoomDeckPickerPage = class extends i$1 {
	static styles = [ThemeStyles, McRoomDeckPickerPageStyles];
	static properties = {
		model: { attribute: false },
		compact: {
			type: Boolean,
			reflect: true
		},
		presentation: {
			type: String,
			reflect: true
		},
		still: {
			type: Boolean,
			reflect: true
		}
	};
	constructor() {
		super();
		this.model = null;
		this.compact = false;
		this.presentation = "slide";
		this.still = false;
	}
	willUpdate() {
		this.compact = this.model?.compact ?? false;
		this.presentation = this.model?.presentation ?? "slide";
		this.still = this.model?.still ?? false;
	}
	/** The decks' scrolling box, for the pad's stick and paging. */
	get decksScroller() {
		return this.renderRoot.querySelector("mc-deck-grid")?.scroller ?? null;
	}
	/** The open details' scrolling body. */
	get detailsScroller() {
		return this.renderRoot.querySelector("mc-deck-details")?.scroller ?? null;
	}
	#say(detail) {
		this.dispatchEvent(new CustomEvent(ROOM_PICKER_EVENT, {
			detail,
			bubbles: true,
			composed: true
		}));
	}
	#fromDecks = (event) => {
		event.stopPropagation();
		const { key, disabled } = event.detail;
		const [kind, ...rest] = key.split(":");
		const id = rest.join(":");
		if (kind === "open") this.#say({
			type: "open",
			id
		});
		else if (kind === "pick") this.#say({
			type: "pick",
			id,
			disabled: disabled === true
		});
	};
	#fromDetails = (event) => {
		event.stopPropagation();
		const action = event.detail.key.replace("panel:", "");
		if (action === "use" || action === "edit" || action === "close") this.#say({
			type: "panel",
			action
		});
	};
	render() {
		const m = this.model;
		if (!m) return A;
		const sheet = m.details !== null && m.presentation === "sheet";
		return b`<div class="content" ?inert=${m.busy !== null}>
        <mc-top-bar
          class="bar"
          .heading=${m.bar.title}
          .backLabel=${m.bar.backLabel}
          .backGlyph=${m.bar.backGlyph}
          .right=${m.bar.right}
          ?compact=${m.compact}
          @mc-press=${() => this.#say({ type: "back" })}
        ></mc-top-bar>
        <div class="body">
          <section class="main" ?data-covered=${sheet} ?inert=${sheet}>
            <mc-picker-controls .model=${m.controls}></mc-picker-controls>
            <mc-deck-grid class="decks" .model=${m.decks} @mc-activate=${this.#fromDecks}></mc-deck-grid>
          </section>
          ${m.details ? b`<mc-deck-details
                  class="details"
                  .model=${m.details}
                  @mc-activate=${this.#fromDetails}
                ></mc-deck-details>` : A}
        </div>
      </div>
      <mc-toast .text=${m.note}></mc-toast>
      ${m.busy === null ? A : b`<mc-dialog
              class="veil"
              .heading=${m.busy}
              .width=${340}
              @mc-dialog-grab=${(e) => e.preventDefault()}
            ></mc-dialog>`}`;
	}
};
// src/views/room-deck-picker/mc-room-deck-picker-page/mc-room-deck-picker-page.ts
if (!customElements.get("mc-room-deck-picker-page")) customElements.define("mc-room-deck-picker-page", McRoomDeckPickerPage);
// src/view/room-deck-details-model.ts
/** "Average cost 1.8" with the language's own decimal mark ("Coste medio 1,8"). */
function averageCostText(average, lang) {
	const avg = oneDecimal(average, lang);
	return t("deckPicker.averageCost", { avg }, lang);
}
function deckDetailsOf(row, pool) {
	const deck = row.option.deck;
	const stats = deckStatsOf(deck, pool);
	const copy = deck.source.kind === "precon";
	const lang = artLanguageNow();
	return {
		id: row.id,
		title: row.name,
		heroName: row.heroName,
		aspects: row.aspects,
		cardId: row.cardId,
		countText: deckCountText(stats, lang),
		averageCostText: stats.averageCost === null ? null : averageCostText(stats.averageCost, lang),
		curve: costCurveBars(stats),
		tiles: compositionTilesOf(stats, lang),
		groups: deckListGroupsOf(deck, pool, void 0, true, lang),
		missing: stats.missingCardIds.length,
		seatable: row.seatable,
		checking: row.checking,
		blockedReason: row.blockedReason,
		current: row.current,
		edit: isCommunityDeckId(row.id) ? null : {
			label: t(copy ? "room.picker.editCopy" : "room.picker.edit"),
			copy
		}
	};
}
// src/view/room-deck-picker-layout.ts
var PICKER_VIEW_MODES = ["grid", "list"];
var DEFAULT_PICKER_VIEW = "grid";
/** The view left open last, kept beside the deck list's own (`view/deck-list-open.ts`): it changes by a tap, not by a setting. */
var PICKER_VIEW_KEY = "mc-room-deck-view";
function browserStorage() {
	try {
		return globalThis.localStorage ?? null;
	} catch {
		return null;
	}
}
/** The stored view; anything unknown, or nothing, is the grid. */
function readPickerView(storage = browserStorage()) {
	try {
		const raw = storage?.getItem("mc-room-deck-view") ?? null;
		return PICKER_VIEW_MODES.find((mode) => mode === raw) ?? "grid";
	} catch {
		return DEFAULT_PICKER_VIEW;
	}
}
/** Remembers the view. Storage that refuses the write is no error: the choice holds for this visit. */
function writePickerView(mode, storage = browserStorage()) {
	try {
		storage?.setItem(PICKER_VIEW_KEY, mode);
	} catch {}
}
/** A desktop and a wide tablet in landscape have the room to keep the grid beside the panel; every other size gets a sheet. */
var detailsPresentationOf = (formFactor) => formFactor === "desktop" || formFactor === "tabletLandscape" ? "slide" : "sheet";
/**
* A deck's name for a tile: the aspect it already wears as a stripe and in the line under it ("Spider-Man (Justice) —
* Core Set starter deck" reads "Spider-Man — Core Set starter deck"), so a narrow tile spends its width on what tells decks apart.
* Only a parenthetical that is wholly aspect names is dropped; a name that is nothing but one keeps it.
*/
function tileTitleOf(name) {
	const aspect = "(?:Aggression|Justice|Leadership|Protection|Basic|'Pool|Pool)";
	const stripped = name.replace(new RegExp(String.raw`\s*\(${aspect}(?:\s*(?:&|\+|/|,)\s*${aspect})*\)`), "").replace(/\s+/g, " ").trim();
	return stripped === "" ? name : stripped;
}
// src/scenes/room-deck-picker/picker-decks.ts
var PickerDecks = class {
	/** null until the first read of storage. */
	options = null;
	#decks = [];
	#transport = new DeckSearchClient();
	#checker = new PoolClient(this.#transport, {
		spec: () => poolSpecOf(false),
		source: () => poolSourceOf(() => false)
	}, () => void 0);
	#alive;
	/** Called when the options changed (a read, or the worker's verdicts). */
	#changed;
	constructor(alive, changed) {
		this.#alive = alive;
		this.#changed = changed;
	}
	/** Reads the device's decks again; the caller redraws. */
	async reload() {
		const decks = await deckStorage().list();
		if (!this.#alive()) return;
		this.#decks = seatableDecksOf(decks, POOL_VERSION);
		this.options = seatableOptionsNow(this.#decks, currentPool(), POOL_VERSION, currentDeps());
	}
	has(id) {
		return this.options?.some((option) => option.deck.id === id) ?? false;
	}
	/** Judges the decks whose status is not known yet, and says `changed` once when the answers arrive. */
	askStatuses() {
		const pool = currentPool();
		const deps = currentDeps();
		const unchecked = this.#decks.filter((deck) => cachedDeckOption(deck, pool, POOL_VERSION, deps) === null);
		if (unchecked.length === 0) return;
		const base = unchecked;
		const done = () => {
			if (!this.#alive()) return;
			this.options = seatableOptionsNow(this.#decks, pool, POOL_VERSION, deps);
			this.#changed();
		};
		this.#checker.ask("verdicts", () => ({ decks: base }), (verdicts) => {
			base.forEach((deck, at) => primeDeckOption(deck, pool, POOL_VERSION, deps, verdicts[at]));
			done();
		});
	}
	/** Fetches the MarvelCDB deck in `text` and saves it on this device. */
	async importFrom(text) {
		const stored = await deckStorage().list();
		const env = {
			pool: currentPool(),
			poolVersion: POOL_VERSION,
			now: () => (/* @__PURE__ */ new Date()).toISOString(),
			newId: () => crypto.randomUUID(),
			existingNames: stored.map((deck) => deck.name)
		};
		const result = await importMarvelCdbDeck(text, env, void 0, false);
		if (!result.ok) return {
			ok: false,
			message: result.message
		};
		await deckStorage().put(result.deck);
		return {
			ok: true,
			id: result.deck.id,
			note: importedDeckNote(result.deck.name, result.warnings)
		};
	}
	destroy() {
		this.#checker.destroy();
		this.#transport.destroy();
	}
};
/** Whether the app plays with reduced motion (the details panel does not slide in). */
var reducedMotion = () => appSession().settings.reducedMotion;
// src/scenes/room-deck-picker/picker-data.ts
/** Dev e2e hook: the card the hover popover shows, how many cards it could show right now, and the focus stops. */
function installPickerDebug(hook) {
	window.__mcDeckPickerDebug = hook;
}
/** The seat cannot take a deck from this device now (taken back, released, or the room ended). */
function seatGone(state, seatId, preset) {
	if (state.role === "none" || state.connection === "ended") return true;
	const seat = state.seats.find((s) => s.id === seatId);
	if (!seat) return true;
	return preset ? state.role !== "host" : !seat.mine;
}
/** Why Pick does nothing for a deck: still being checked (try again), or the deck's own reason. */
var notUsableNote = (row) => row.checking ? t("room.picker.stillChecking") : t("room.picker.notReady", { reason: row.blockedReason ?? "" });
// src/scenes/room-deck-picker/picker-fields.ts
/**
* The room deck picker's two text fields (the search and the MarvelCDB link), heard on the page: each hands over the text
* the picker takes, never the field's live draft (the region puts a covered field back to the last accepted text).
*/
var SEARCH_FIELD = "search";
var IMPORT_FIELD = "import-field";
function bindPickerFields(element, hooks) {
	const keyOf = (event) => event.composedPath()[0]?.dataset?.stop ?? "";
	element.addEventListener("mc-search", (event) => {
		const key = keyOf(event);
		if (key === "search" || key === "import-field") hooks.text(key, event.detail.value);
	});
	element.addEventListener("mc-submit", (event) => {
		if (keyOf(event) === "import-field") hooks.submit(event.detail.value);
	});
}
// src/view/import-flight.ts
/**
* One import at a time (the room deck picker's MarvelCDB import): a run started while another is still going does
* nothing, and the flight is busy until the whole run has finished, its save included. A second Enter during a slow
* IndexedDB write once started a second import and stored the deck twice (review on #904, 2026-11-23). A screen
* left and opened again keeps the flight until that run settles; its own generation guard drops its result.
*/
var ImportFlight = class {
	#busy = false;
	get busy() {
		return this.#busy;
	}
	/** Runs `job` unless one is already running; resolves false when it was refused. Busy until `job` settles. */
	async run(job) {
		if (this.#busy) return false;
		this.#busy = true;
		try {
			await job();
		} finally {
			this.#busy = false;
		}
		return true;
	}
};
// src/scenes/room-deck-picker/picker-import.ts
/**
* Import from MarvelCDB in the room deck picker: whether its link row is open, what is typed in it, and the fetch under way.
* Busy until the deck is saved and the list reloaded, not just until MarvelCDB answers: a second Enter during a slow write
* would otherwise store the deck twice (`view/import-flight.ts`). An answer for an older import or visit is dropped.
*/
var PickerImport = class {
	open = false;
	text = "";
	flight = new ImportFlight();
	/** Bumped on every import and every visit. */
	#gen = 0;
	/** A new visit, or the scene leaving: an answer still on its way is dropped. */
	reset() {
		this.open = false;
		this.text = "";
		this.#gen += 1;
	}
	/** Fetches the deck typed in the link row, saves it on this device and opens its details. */
	async run(decks, hooks) {
		if (this.flight.busy) return;
		const gen = ++this.#gen;
		const current = () => hooks.alive() && gen === this.#gen;
		await this.flight.run(async () => {
			hooks.redraw();
			try {
				const result = await decks.importFrom(this.text);
				if (!current()) return;
				if (!result.ok) {
					hooks.say(result.message);
					return;
				}
				this.open = false;
				this.text = "";
				hooks.say(result.note);
				await hooks.reload(result.id);
			} catch (cause) {
				if (current()) hooks.say(cause instanceof Error ? cause.message : String(cause));
			}
		});
		if (current()) hooks.redraw();
	}
};
// src/view/room-deck-picker-model.ts
/**
* The room's deck picker (Quin, 2026-11-20): the decks on THIS device (saved, imported and precon decks, plus the
* tested community decks: the same `DeckOption`s Table setup and Take your seats list) as rows a player taps to put in
* their seat, searched with the shared fuzzy match (`view/deck-search.ts`). Plain data: nothing here judges a deck; the
* engine's own verdict rides on each `DeckOption` and the host's engine judges it again at Start.
*/
var cardsOf = (option) => option.deck.cards.reduce((sum, line) => sum + line.quantity, 0);
function rowOf(option, current) {
	const heroId = option.deck.identityCardId;
	const heroName = option.identityName === null ? heroId : localHeroName(heroId, option.identityName);
	return {
		id: option.deck.id,
		option,
		name: deckDisplayName(option.deck),
		cardId: option.deck.identityCardId,
		heroName,
		aspects: option.deck.aspects.map((a) => aspectName(a, artLanguageNow())).join(" + "),
		cards: cardsOf(option),
		seatable: option.seatable,
		checking: option.checking === true,
		blockedReason: option.seatable ? null : deckReasonText(option.blockedReason ?? null),
		current: current !== null && current.hero === option.deck.identityCardId && current.name === option.deck.name
	};
}
/**
* The rows to show for `query`: every deck for an empty query (decks that can be seated first, then the others, each
* group in the order given), else only the decks the query matches, best match first. The hero's name, the deck's name
* and its aspects and source are all searched; accents, case and a typo or two never matter.
*/
function pickerRows(options, query, current = null) {
	const text = query.trim();
	if (text === "") {
		const rows = options.map((option) => rowOf(option, current));
		const ok = (row) => row.seatable || row.checking;
		return [...rows.filter(ok), ...rows.filter((row) => !ok(row))];
	}
	const scored = [];
	options.forEach((option, index) => {
		const row = rowOf(option, current);
		const score = queryScoreOf(text, {
			primary: [
				row.name,
				row.heroName,
				option.deck.name,
				option.identityName ?? ""
			],
			secondary: [row.aspects, option.deck.source.kind]
		});
		if (score !== null) scored.push({
			row,
			score,
			index
		});
	});
	const ok = (row) => Number(row.seatable || row.checking);
	scored.sort((a, b) => ok(b.row) - ok(a.row) || b.score - a.score || a.index - b.index);
	return scored.map((entry) => entry.row);
}
// src/scenes/room-deck-picker/room-picker-models.ts
var hex6 = (hex) => `#${hex.toString(16).padStart(6, "0")}`;
/** The narrowest a tile gets: a phone fits two to a row (375 wide: 2), a tablet or desktop packs more. */
var MIN_TILE = {
	narrow: 140,
	wide: 176
};
var CORE_ASPECTS = [
	"aggression",
	"justice",
	"leadership",
	"protection",
	"basic",
	"pool"
];
/** A hero's face as the picture the elements draw: the hero's own picture, or the identity's scan, on the plain ground. */
function heroPictureSource(cardId, leases) {
	const picture = heroPictureOf(currentCardsById().get(cardId), leases);
	return {
		src: picture.src,
		fill: "var(--mc-fill-spent)",
		cover: picture.cover,
		...picture.retry !== void 0 ? { retry: picture.retry } : {}
	};
}
/** The words under a deck's name: why it cannot be picked, that it is in the seat, or how many cards it has. Words, never a colour. */
function deckStatusOf(row, plain) {
	if (row.checking) return {
		text: t("room.picker.checking"),
		bold: false
	};
	if (!row.seatable) return {
		text: t("room.picker.notReady", { reason: row.blockedReason ?? "" }),
		bold: true
	};
	if (row.current) return {
		text: t("room.picker.current"),
		bold: true
	};
	return {
		text: plain,
		bold: false
	};
}
var line = (text, size, height, extra = {}) => ({
	text,
	size,
	height,
	...extra
});
var coreAspectsOf = (row) => row.option.deck.aspects.filter((a) => CORE_ASPECTS.includes(a));
/** One deck as a row of the list: the whole row opens it, and Pick (dimmed with the reason when it cannot be seated) chooses it. */
function listRowOf(row, picture) {
	const status = deckStatusOf(row, null);
	return {
		deckId: row.id,
		name: tileTitleOf(row.name),
		source: [row.heroName, tPlural("room.deck.cards", row.cards)].filter((p) => p !== "").join(" · "),
		stamps: aspectStampsOf(coreAspectsOf(row)).map((stamp) => ({
			label: stamp.label,
			fill: hex6(stamp.fill),
			ink: hex6(stamp.ink)
		})),
		verdict: status.text ?? "",
		legal: row.seatable,
		status: row.checking ? "warning" : row.seatable ? "ok" : "blocked",
		...row.checking ? { mark: "…" } : {},
		picture,
		cardId: row.cardId,
		...row.current ? { heavy: true } : {},
		seatLabel: t("room.picker.choose"),
		disabled: row.seatable ? null : row.blockedReason ?? t("room.picker.stillChecking"),
		pickWhenDisabled: true,
		openStop: `deck:${row.id}`,
		pickStop: `pick:${row.id}`
	};
}
/** One deck as a tile or a row. */
function itemOf(row, mode, selected, leases) {
	const picture = heroPictureSource(row.cardId, leases);
	const heavy = row.current || row.id === selected;
	const base = {
		id: row.id,
		cardId: row.cardId,
		picture,
		heavy
	};
	if (mode === "list") return {
		...base,
		lines: [],
		stripe: [],
		row: {
			...listRowOf(row, picture),
			heavy
		}
	};
	const status = deckStatusOf(row, tPlural("room.deck.cards", row.cards));
	const who = [row.heroName, row.aspects].filter((p) => p !== "").join(" · ");
	return {
		...base,
		stripe: aspectStampsOf(coreAspectsOf(row)).map((stamp) => hex6(stamp.fill)),
		lines: [
			line(tileTitleOf(row.name), 14, 19, {
				weight: 800,
				floor: 10
			}),
			line(who, 12, 16, {
				opacity: .85,
				floor: 10
			}),
			line(status.text ?? "", 12, 16, {
				opacity: status.bold ? 1 : .85,
				weight: status.bold ? 700 : 400,
				floor: 10
			})
		]
	};
}
/** The decks list: tiles or rows for `rows`, or the words that stand in for them. */
function deckGridModelOf(args) {
	const { rows, loading, none, mode, selected, narrow, leases } = args;
	const emptyText = loading ? t("room.state.connecting") : rows.length === 0 ? t(none ? "room.picker.noDecks" : "room.picker.empty") : null;
	return {
		mode,
		minTile: narrow ? MIN_TILE.narrow : MIN_TILE.wide,
		items: emptyText === null ? rows.map((row) => itemOf(row, mode, selected, leases)) : [],
		emptyText,
		loading
	};
}
/** A deck's details panel. */
function deckDetailsModelOf(details, leases) {
	const topCounts = new Set([...new Set(details.curve.map((bar) => bar.count))].filter((count) => count > 0).sort((a, b) => b - a).slice(0, 2));
	const bars = details.curve.map((bar) => ({
		label: bar.label,
		count: bar.count,
		highlight: topCounts.has(bar.count)
	}));
	const status = details.checking ? t("room.picker.checking") : !details.seatable ? t("room.picker.notReady", { reason: details.blockedReason ?? "" }) : details.current ? t("room.picker.current") : null;
	return {
		cardId: details.cardId,
		picture: heroPictureSource(details.cardId, leases),
		title: details.title,
		who: [details.heroName, details.aspects].filter((p) => p !== "").join(" · "),
		counts: [details.countText, details.averageCostText].filter((p) => p !== null).join(" · "),
		status,
		missing: details.missing > 0 ? tPlural("room.picker.missing", details.missing) : null,
		statsHeading: t("room.picker.statsHeading"),
		cardsHeading: t("room.picker.cardsHeading"),
		bars,
		tiles: details.tiles.map((tile) => ({
			id: tile.id,
			text: `${tile.label} ${tile.count}`
		})),
		groups: details.groups.filter((group) => group.entries.length > 0).map((group) => ({
			label: `${group.label} · ${group.count}`,
			entries: group.entries.map((entry) => ({
				name: entry.name,
				quantity: entry.quantity,
				hover: entry.cardId
			}))
		})),
		use: {
			label: t("room.picker.use"),
			look: details.seatable ? "primary" : "secondary",
			...details.seatable ? {} : { disabled: details.blockedReason ?? true }
		},
		edit: details.edit ? {
			label: t(details.edit.copy ? "room.picker.editCopy" : "room.picker.edit"),
			look: "secondary"
		} : null,
		close: {
			label: t("room.picker.close"),
			look: "secondary"
		}
	};
}
// src/scenes/room-deck-picker/picker-page-model.ts
function pickerPageModelOf(input) {
	const { state, phone, options } = input;
	const seats = state.seats;
	const index = seats.findIndex((s) => s.id === input.seat);
	const seatName = index >= 0 && seats[index] ? seatNameOf(seats[index], index) : input.seat;
	const seatDeck = seats[index]?.deck;
	const current = seatDeck ? {
		hero: seatDeck.hero,
		name: seatDeck.name
	} : null;
	const rows = options === null ? [] : pickerRows(options, input.query, current);
	const open = input.selected !== null && options !== null ? pickerRows(options, "", current).find((row) => row.id === input.selected) ?? null : null;
	const back = phone ? "◂" : `◂ ${t("room.picker.back").toUpperCase()}`;
	const title = input.preset ? t("room.picker.titleFor", { seat: seatName }) : t("room.picker.title");
	const right = input.preset ? t("room.deck.preset") : seatName;
	const backGlyph = phone ? void 0 : input.glyphs.glyph("back", ["cancel"], "ink", 44);
	return {
		open,
		rows,
		model: {
			bar: {
				title,
				backLabel: back,
				backGlyph: hintGlyphOf(backGlyph),
				right
			},
			controls: {
				search: input.query,
				searchPlaceholder: t("room.picker.search"),
				clearLabel: t("deckPicker.searchClear"),
				view: input.view,
				gridLabel: t("room.picker.viewGrid"),
				listLabel: t("room.picker.viewList"),
				buildLabel: t("room.picker.build"),
				importLabel: t("room.picker.importToggle"),
				importOpen: input.importOpen,
				importText: input.importText,
				importPlaceholder: t("room.picker.importPlaceholder"),
				importGoLabel: input.importBusy ? t("room.picker.importing") : t("room.picker.importGo"),
				importBusy: input.importBusy
			},
			note: input.note ?? "",
			decks: deckGridModelOf({
				rows,
				loading: options === null,
				none: options?.length === 0,
				mode: input.view,
				selected: input.selected,
				narrow: phone,
				leases: input.leases
			}),
			details: open ? deckDetailsModelOf(input.detailsFor(open), input.leases) : null,
			presentation: detailsPresentationOf(input.formFactor),
			compact: phone,
			still: input.reducedMotion,
			busy: input.picking ? t("room.picker.sending") : null
		}
	};
}
// src/scenes/room-deck-picker/picker-send.ts
async function sendDeck(args) {
	const { seat, preset, option, state } = args;
	if (args.preview) {
		const hold = globalThis.__mcPickHold;
		if (hold) {
			args.busy(true);
			await hold;
			if (!args.current()) return { kind: "stale" };
			args.busy(false);
		}
		(globalThis.__mcRoomCalls ??= []).push(`${preset ? "presetDeck" : "chooseDeck"}(${seat},${args.deckId})`);
		return { kind: "ok" };
	}
	args.busy(true);
	const result = await (preset ? presetDeck : chooseDeck)(seat, option);
	if (!args.current()) return { kind: "stale" };
	args.busy(false);
	if (result.ok) return { kind: "ok" };
	const held = state.seats.find((s) => s.id === seat);
	const heldDeck = preset && held?.holder != null && held.deck != null && held.deck.preset !== true;
	return {
		kind: "refused",
		note: t(result.reason === "too-large" ? "room.picker.tooLarge" : result.reason === "not-seatable" ? "room.picker.refused" : result.reason === "no-worker" ? "room.picker.noWorker" : result.reason === "not-allowed" && heldDeck ? "room.deck.takeBackFirst" : "room.picker.gone")
	};
}
// src/scenes/room-deck-picker.ts
/**
* The room's deck picker (issue #880): the decks on THIS device, saved, imported and precon, as tiles or rows with the hero's
* picture, searched with the shared fuzzy match. A seated player picks one for their seat; the host presets one for any
* seat. It only chooses: whether a deck may be seated is the engine's verdict on each `DeckOption`.
*
* **The screen is one custom element**, `mc-room-deck-picker-page` (`views/room-deck-picker`). This scene mounts it, sets its
* model (`room-deck-picker/picker-page-model.ts`), handles the typed `mc-room-picker` event and the fields' accepted text,
* and keeps what is a decision: the picks, the busy gate, the focus route, the card hover popover and navigation.
*/
/** How long a note about what the room refused stays above the list. */
var NOTE_MS = 6e3;
/** A page of the list, as a share of its height (PageUp / PageDown, the shoulder buttons). */
var PAGE = .85;
var SEARCH = SEARCH_FIELD;
var RoomDeckPickerScene = class extends __webpack_exports__default.Scene {
	#seat = "";
	#preset = false;
	#preview = false;
	#state = roomState();
	#query = "";
	#imp = new PickerImport();
	#mounted = null;
	#decks;
	#leases = new PictureLeases();
	#glyphs;
	#hover = null;
	#cards = null;
	#cardUi = null;
	#route = null;
	#stops = /* @__PURE__ */ new Map();
	#rows = [];
	#alive = false;
	#leaving = false;
	/** The field with the caret, kept from the focus events of the fields (`dom/active-caret.ts`). */
	#caret = null;
	#picking = false;
	/** Bumped on every visit and every pick: an answer that arrives for an older one is ignored. */
	#pickGen = 0;
	#off = null;
	#note = null;
	/** Grid (the default) or list, remembered between visits. */
	#view = "grid";
	/** The deck whose details are open, by deck id. */
	#selected = null;
	#focusDeckId = null;
	#details = null;
	/** Which deck the details last showed, so a new one reads from its top. */
	#shown = null;
	#listFromTop = false;
	/** Every render's settle: only a settled, current render is wired, and a closed scene finishes nothing. */
	#turns = new SceneRender(() => this.#alive);
	constructor() {
		super(SCENES.roomDeckPicker);
	}
	init(data) {
		this.#seat = data.seat;
		this.#preset = data.preset;
		this.#preview = data.preview !== void 0;
		this.#state = this.#preview ? data.preview : roomState();
		this.#query = "";
		this.#note = null;
		this.#imp.reset();
		this.#leaving = false;
		this.#caret?.dispose();
		this.#caret = null;
		this.#picking = false;
		this.#pickGen += 1;
		this.#view = readPickerView();
		this.#selected = null;
		this.#focusDeckId = data.focusDeckId ?? null;
		this.#details = null;
		this.#shown = null;
		this.#listFromTop = false;
		this.#rows = [];
	}
	create() {
		this.#alive = true;
		this.#turns.reopen();
		if (!this.#preview) warmDeckWorker();
		this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
		this.#decks = new PickerDecks(() => this.#alive, () => {
			this.#details = null;
			this.#compose();
		});
		const { width, height } = this.scale.gameSize;
		const mounted = mountElement(this, "mc-room-deck-picker-page", {
			x: 0,
			y: 0,
			width,
			height
		});
		this.#mounted = mounted;
		const { region, element } = mounted;
		this.#leases.watch(element);
		element.addEventListener(ROOM_PICKER_EVENT, (event) => this.#handle(event.detail));
		const caret = new ActiveCaret(element);
		this.#caret = caret;
		bindPickerFields(element, {
			text: (field, text) => {
				if (this.#picking) return;
				if (field === SEARCH) {
					this.#query = text;
					this.#listFromTop = true;
					this.#compose();
				} else this.#imp.text = text;
			},
			submit: (text) => {
				if (this.#picking) return;
				this.#imp.text = text;
				this.#import();
			}
		});
		resetHoverCards(this);
		this.#cardUi = bindRegionCards(this, region, {
			fallbackFace: { kind: "hero" },
			blocked: () => caret.active
		});
		this.#cards = this.#cardUi.cards;
		this.#hover = this.#cardUi.hover;
		this.#glyphs = new ControlGlyphs(this, () => this.#compose());
		bindCaretEscape(this, caret);
		this.#route = new FocusRoute(this, {
			ring: domFocusRing,
			blocked: () => caret.active || this.#picking,
			onCancel: () => this.#backOrClose(),
			primary: () => null,
			onScroll: (_dx, dy) => this.#scroller()?.scrollBy({ top: dy }),
			onPage: (direction) => {
				const scroller = this.#scroller();
				scroller?.scrollBy({ top: direction * scroller.clientHeight * PAGE });
			},
			onHomeEnd: (edge) => this.#scroller()?.scrollTo({ top: edge === "home" ? 0 : Number.MAX_SAFE_INTEGER })
		});
		bindStopFocus(element, (key) => this.#route?.focusKey(key));
		this.scale.on("resize", this.#compose, this);
		const offArt = onArtChange(() => this.sys.isActive() && this.#compose());
		const offLanguage = onLanguageChange(() => {
			this.#details = null;
			if (this.sys.isActive()) this.#compose();
		});
		this.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, () => {
			caret.dispose();
			this.#caret = null;
			this.#alive = false;
			this.#turns.close();
			this.#imp.reset();
			this.#picking = false;
			this.#pickGen += 1;
			this.#off?.();
			this.#off = null;
			offArt();
			offLanguage();
			this.#leases.dispose();
			this.#glyphs.dispose();
			this.scale.off("resize", this.#compose, this);
			this.#cardUi?.destroy();
			this.#cardUi = null;
			this.#cards = null;
			this.#hover = null;
			this.#decks.destroy();
			this.#mounted = null;
		});
		if (!this.#preview) this.#off = onRoomState((state) => {
			if (!this.#alive) return;
			this.#state = state;
			if (seatGone(state, this.#seat, this.#preset)) this.#back();
		});
		this.#compose();
		fadeScreenIn(this);
		const wanted = this.#focusDeckId;
		this.#focusDeckId = null;
		this.#reload(wanted);
	}
	/** A text field of the controls, found through the collected stops (never by a selector). */
	#field(key) {
		const page = this.#mounted?.element;
		return page ? collectStops(page).find((stop) => stop.key === key)?.element ?? null : null;
	}
	/** The element that scrolls under the focus: the details body or the decks. */
	#scroller() {
		const page = this.#mounted?.element;
		if (!page) return null;
		const focused = this.#route?.focused ?? null;
		return this.#selected !== null && page.model?.presentation === "sheet" || focused?.startsWith("panel:") ? page.detailsScroller : page.decksScroller;
	}
	/** Reads the device's decks again and, when `focus` is among them, opens its details. */
	async #reload(focus) {
		await this.#decks.reload();
		if (!this.#alive) return;
		if (focus !== null && this.#decks.has(focus)) {
			this.#selected = focus;
			this.#details = null;
		}
		this.#compose();
		this.#decks.askStatuses();
	}
	#back() {
		if (this.#leaving) return;
		this.#leaving = true;
		this.scale.off("resize", this.#compose, this);
		goToScreen(this, SCENES.roomLobby);
	}
	/** Back closes the open details first; with none open it leaves for the lobby. A deck on its way holds Back, like everything. */
	#backOrClose() {
		if (this.#picking) return;
		if (this.#selected !== null) this.#close();
		else this.#back();
	}
	#close() {
		this.#selected = null;
		this.#compose();
	}
	#handle(event) {
		if (this.#leaving || this.#picking) return;
		const row = (id) => this.#rows.find((r) => r.id === id);
		switch (event.type) {
			case "back": return this.#backOrClose();
			case "view": return this.#setView(event.mode);
			case "build": return this.#openBuilder(null);
			case "import-toggle":
				this.#imp.open = !this.#imp.open;
				this.#compose();
				if (this.#imp.open) this.#focusField(IMPORT_FIELD);
				return;
			case "import-go":
				this.#import();
				return;
			case "open": {
				const found = row(event.id);
				if (found) this.#select(found);
				return;
			}
			case "pick": {
				const found = row(event.id);
				if (found) this.#pick(found);
				return;
			}
			case "panel": {
				const found = this.#rows.find((r) => r.id === this.#selected);
				if (event.action === "close") this.#close();
				else if (found && event.action === "use") this.#pick(found);
				else if (found) this.#openBuilder(found);
			}
		}
	}
	/** Puts the caret in a field once the page has drawn it. */
	async #focusField(key) {
		const page = this.#mounted?.element;
		if (page) await this.#turns.after(page, () => this.#field(key)?.focusInput?.());
	}
	/** Opens the details of a deck; switching decks with one already open just swaps it. */
	#select(row) {
		this.#selected = row.id;
		this.#compose();
		if (this.#route?.focused != null) this.#focusAfterRender("panel:use");
	}
	async #focusAfterRender(key) {
		const page = this.#mounted?.element;
		if (page) await this.#turns.after(page, () => this.#route?.focusKey(key));
	}
	#setView(mode) {
		if (mode === this.#view) return;
		this.#view = mode;
		writePickerView(mode);
		this.#listFromTop = true;
		this.#compose();
	}
	#say(text) {
		this.#note = {
			text,
			until: this.time.now + NOTE_MS
		};
		this.time.delayedCall(6050, () => {
			if (this.#alive && this.#note && this.time.now >= this.#note.until) {
				this.#note = null;
				this.#compose();
			}
		});
	}
	async #pick(row) {
		if (!row.seatable) {
			this.#say(notUsableNote(row));
			this.#compose();
			return;
		}
		const gen = ++this.#pickGen;
		const result = await sendDeck({
			seat: this.#seat,
			preset: this.#preset,
			preview: this.#preview,
			deckId: row.id,
			option: row.option,
			state: this.#state,
			busy: (on) => this.#busy(on),
			current: () => this.#alive && gen === this.#pickGen
		});
		if (result.kind === "stale") return;
		if (result.kind === "ok") return this.#back();
		this.#say(result.note);
		this.#compose();
	}
	/** The veil: a deck is on its way, so every control under it is inert (armed presses dropped) until the answer. */
	#busy(on) {
		this.#picking = on;
		const page = this.#mounted?.element;
		if (on && page) {
			cancelPressesWithin(page);
			this.#caret?.release();
		}
		this.#compose();
	}
	/**
	* The deck builder, on a new deck or on `row`'s; Back (or a Save then Back) returns here, on the deck just built or edited.
	* A dev preview carries its made-up room through the builder and back; a live room needs nothing: it lives in a worker.
	*/
	#openBuilder(row) {
		if (row ? this.#preview : this.#imp.flight.busy) return;
		this.#leaving = true;
		this.scale.off("resize", this.#compose, this);
		const data = {
			seat: this.#seat,
			preset: this.#preset,
			...this.#preview ? { preview: this.#state } : {},
			...row ? { focusDeckId: row.id } : {}
		};
		goToScreen(this, SCENES.deckBuilder, {
			...row ? { deck: row.option.deck } : {},
			returnTo: {
				key: SCENES.roomDeckPicker,
				data
			}
		});
	}
	async #import() {
		if (this.#leaving || this.#picking) return;
		await this.#imp.run(this.#decks, {
			alive: () => this.#alive,
			say: (text) => this.#say(text),
			reload: (id) => this.#reload(id),
			redraw: () => this.#compose()
		});
	}
	/** The page model from the current state, set on the page; the route's stops are read once it has drawn. */
	#compose() {
		const mounted = this.#mounted;
		if (!this.#alive || !mounted) return;
		const { region, element } = mounted;
		const frame = campaignFrame(this);
		region.setRect({
			x: 0,
			y: 0,
			width: frame.width,
			height: frame.height
		});
		this.#leases.begin();
		this.#glyphs.reset();
		resetHoverCards(this);
		const { model, rows, open } = pickerPageModelOf({
			scene: this,
			width: frame.width,
			phone: frame.phone,
			formFactor: frame.formFactor,
			state: this.#state,
			seat: this.#seat,
			preset: this.#preset,
			options: this.#decks.options,
			query: this.#query,
			view: this.#view,
			selected: this.#selected,
			importOpen: this.#imp.open,
			importText: this.#imp.text,
			importBusy: this.#imp.flight.busy,
			note: this.#note && this.time.now < this.#note.until ? this.#note.text : null,
			picking: this.#picking,
			reducedMotion: reducedMotion(),
			leases: this.#leases,
			glyphs: this.#glyphs,
			detailsFor: (row) => {
				if (this.#details?.id !== row.id) this.#details = {
					id: row.id,
					details: deckDetailsOf(row, currentPool())
				};
				return this.#details.details;
			}
		});
		this.#rows = rows;
		element.model = model;
		this.#turns.render(element, () => {
			this.#leases.end();
			this.#glyphs.settled();
			this.#afterRender(open, model.presentation === "sheet");
		});
	}
	/** Scroll resets, the route's stops (read from the drawn page) and the hover popover. */
	#afterRender(open, sheet) {
		const mounted = this.#mounted;
		if (!mounted) return;
		const { region, element } = mounted;
		if (this.#listFromTop) {
			const scroller = element.decksScroller;
			if (scroller) scroller.scrollTop = 0;
			this.#listFromTop = false;
		}
		const shownId = open?.id ?? null;
		if (this.#shown !== shownId) {
			const scroller = element.detailsScroller;
			if (scroller) scroller.scrollTop = 0;
			this.#shown = shownId;
		}
		const stops = focusStopsOf(element, (target) => region.rectOf(target));
		if (open && sheet) {
			for (const key of [...stops.keys()]) if (key !== "back" && !key.startsWith("panel:")) stops.delete(key);
		}
		this.#stops = stops;
		this.#route?.set([...stops.keys()], stops);
		this.#hover?.onDraw();
		installPickerDebug({
			hoverKey: () => this.#hover?.shownKey ?? null,
			hoverCards: () => this.#cards?.hovered().size ?? 0,
			actions: () => [...this.#stops.keys()]
		});
	}
};
export { RoomDeckPickerScene };
