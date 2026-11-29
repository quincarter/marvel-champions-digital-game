/**
 * C02 — Sign the roster: the seats a fresh campaign run is signed with. Pre-filled with the box's own cast
 * (`story.castIdentityIds`' precons); any seat can be reassigned to any legal deck through this screen's own picker
 * (there is no separate tile for it — design tiles show only the filled state).
 *
 * `view/campaign-roster-model.ts` owns every rule this screen enforces (1-4 seats, unique identities, deck
 * legality); this scene only turns a tap into a seat edit or the sign action.
 *
 * The whole screen is one page element over the canvas (`views/roster/mc-roster-page`): it composes the Roster's elements
 * (`components/roster/`), takes one typed model and raises one typed event, `mc-roster` (`components/roster/roster.types.ts`). This
 * scene is the thin owner: the shared campaign host (`shared/campaign-host.ts`: mount, render turns, art leases, focus route, card
 * hover, visit lifetime), the search worker, Inspect, signing and navigation.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../../views/roster/mc-roster-page/mc-roster-page.js";
import { ROSTER_EVENT, type RosterEvent } from "../../components/roster/roster.types.js";
import type { CardId, Deck } from "@mc/content";
import { POOL_VERSION, currentCardsById, currentPool, currentPoolKey } from "../../content/pool.js";
import { surface } from "../../tokens.js";
import { cssOf } from "../../ui/theme.js";
import { DeckSearchClient } from "../../view/deck-search-client.js";
import { fadeScreenIn, goToScreen } from "../../ui/transitions.js";
import { campaignService, deckStorage, appSession } from "../../session.js";
import { rollSeed } from "../../view/seed.js";
import {
  ROSTER_SEAT_COUNT,
  pickerSearchDocumentsOf,
  preconRosterOf,
  rosterModelOf,
  type RosterDeckOption,
} from "../../view/campaign-roster-model.js";
import { storyFor } from "../../campaign/story.js";
import { SCENES } from "../keys.js";
import { bindTextFieldEscape } from "../text-field-escape.js";
import { tableRulesOf } from "../../settings.js";
import { applyDeckSwaps, nameConflictsOf, unresolvedConflicts, type NameConflict } from "../../view/name-conflicts.js";
import { openNameConflictSheet } from "../name-conflict.js";
import { rebuildOnPackChange } from "../../ui/pack-redraw.js";
import { gatePanels } from "../../dom/busy-gate.js";
import { t } from "../../i18n/translate.js";
import type { Rect } from "../../view/layout.js";
import { BriefingHints } from "./briefing/hints.js";
import { rosterPageModelOf, type RosterPageBuild } from "./roster/page-model.js";
import { searchKeyOf } from "./roster/search-key.js";
import type { RosterState } from "./roster/state.js";
import { CampaignHost } from "./shared/campaign-host.js";
import { guarded } from "./visit-guard.js";
import type { CampaignRosterData } from "./routes.js";

/** The keys of the picker's own controls, in the order the focus walks them ahead of the deck rows. */
const PICKER_HEAD = ["pick-close", "pick-remove", "pick-search"];

export class CampaignRosterScene extends Phaser.Scene {
  #hints: BriefingHints | null = null;
  #build: RosterPageBuild | null = null;
  #typing = false;
  readonly #state: RosterState = {
    seats: Array.from({ length: ROSTER_SEAT_COUNT }, () => null),
    savedDecks: [],
    model: null,
    balanced: null,
    campaignId: "",
    expertCampaign: false,
    pickerSeat: null,
    pickerQuery: "",
    pickerRanking: null,
    pickerRecs: null,
    signing: false,
    error: null,
    swaps: [],
    kept: [],
  };
  /** Ranks the picker's decks for the query off the main thread. */
  readonly #search = new DeckSearchClient();
  #searchDocsKey = "";
  readonly #host: CampaignHost<"mc-roster-page"> = new CampaignHost(this, {
    tag: "mc-roster-page",
    paint: (page, leases) => {
      const state = this.#state;
      state.model = rosterModelOf(state.seats, currentPool());
      this.#build = rosterPageModelOf({
        scene: this,
        state,
        leases,
        glyphs: { back: this.#hints!.glyph("back"), sign: this.#hints!.glyph("open") },
        syncSearch: (options) => this.#syncSearchDocuments(options),
      });
      page.model = this.#build.model;
      if (__MC_TEST_HOOKS__) this.#publishDebug();
    },
    ready: () => this.#hints !== null,
    // With the deck picker open it is the whole route: nothing behind it can be reached.
    arrange: (keys) =>
      this.#state.pickerSeat !== null
        ? [
            ...PICKER_HEAD.filter((key) => keys.includes(key)),
            ...keys.filter((key) => key.startsWith("pick-") && !PICKER_HEAD.includes(key)),
          ]
        : ["back", ...Array.from({ length: ROSTER_SEAT_COUNT }, (_, i) => `seat-${i + 1}`), "cta"].filter((key) =>
            keys.includes(key),
          ),
    hoverBlocked: () => this.#typing,
    route: () => ({
      blocked: () => this.#covered() || this.#typing || this.#state.signing,
      // Start and A with nothing focused: Sign & open issue #1 (never behind the open deck picker).
      primary: () => (this.#state.pickerSeat === null ? "cta" : null),
      onCancel: () => this.#onCancel(),
      onPage: (direction) => this.#scrollBy(direction * (this.#host.element.scroller?.clientHeight ?? 0) * 0.9),
      onScroll: (_dx, dy) => this.#scrollBy(dy),
      onHomeEnd: (edge) => {
        const scroller = this.#host.element.scroller;
        if (scroller) scroller.scrollTop = edge === "home" ? 0 : scroller.scrollHeight;
      },
    }),
  });

  constructor() {
    super(SCENES.campaignRoster);
  }

  #covered(): boolean {
    return this.scene.isActive(SCENES.nameConflict) || this.scene.isActive(SCENES.inspect);
  }

  create(data: CampaignRosterData): void {
    this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
    const host = this.#host;
    this.#build = null;
    this.#typing = false;
    this.#searchDocsKey = "";
    host.open();
    this.#hints = new BriefingHints(this, () => host.draw());
    host.own(() => {
      this.#hints?.dispose();
      this.#hints = null;
      this.#search.destroy();
      if (__MC_TEST_HOOKS__) delete (window as unknown as { __mcRosterPickerDebug?: unknown }).__mcRosterPickerDebug;
    });
    const element = host.element;
    element.addEventListener(ROSTER_EVENT, (event) => this.#heard(event.detail));
    // The caret in the picker's field: the route stands aside while someone types.
    element.addEventListener("mc-search-focus", (event) => {
      this.#typing = event.detail.focused;
    });
    // Before the route is used, so the press that puts the caret in the field is not also the one that takes it out.
    bindTextFieldEscape(
      this,
      () => {
        const field = host.element.picker?.field;
        return field ? { focused: field.focused ?? false, blur: () => field.blurInput?.() } : null;
      },
      () => this.#covered(),
    );
    // Inspect: a hold on a seat or a row opens the hero's identity card in full.
    const state = this.#state;
    state.campaignId = data.campaignId;
    state.expertCampaign = data.expertCampaign ?? false;
    state.balanced = data.balanced ?? null;
    state.seats = preconRosterOf(
      (storyFor(state.campaignId)?.castIdentityIds ?? []) as readonly CardId[],
      POOL_VERSION,
    );
    state.pickerSeat = null;
    state.pickerQuery = "";
    state.pickerRanking = null;
    state.pickerRecs = null;
    this.#search.cancel();
    state.signing = false;
    state.error = null;
    state.swaps = [];
    state.kept = [];
    state.model = rosterModelOf(state.seats, currentPool());
    void this.#loadSavedDecks();
    // Installed packs load a moment after boot, and again after an install or removal: a pack hero joins the picker (and
    // its seat's legality is checked again) when they do (#978).
    rebuildOnPackChange(this, () => host.draw());
    // The scene is not running until `create` returns, and the host draws only for a running scene: draw as soon as it is.
    queueMicrotask(() => host.draw());
    fadeScreenIn(this);
  }

  #scrollBy(top: number): void {
    if (this.#host.alive) this.#host.element.scroller?.scrollBy({ top });
  }

  /** What the page said (a tap, or the focus route's click on a stop). */
  #heard(detail: RosterEvent): void {
    // Signing: nothing else may act (the page is held, and a leave or a second sign would run beside the write).
    if (this.#state.signing) return;
    switch (detail.type) {
      case "back":
        return this.#onCancel(true);
      case "cta":
        return this.#onSign();
      case "seat":
        return this.#openPicker(detail.number);
      case "close-picker":
        return this.#closePicker();
      case "remove-seat": {
        const seat = this.#state.pickerSeat;
        if (seat !== null) this.#state.seats[seat - 1] = null;
        return this.#closePicker();
      }
      case "pick": {
        const option = this.#build?.picker?.options.find((candidate) => candidate.deck.id === detail.deckId);
        if (option) this.#pickDeck(option);
        return;
      }
      case "search":
        if (detail.value === this.#state.pickerQuery) return;
        this.#state.pickerQuery = detail.value;
        this.#requestSearch(detail.value);
        return;
      case "inspect":
        return this.#inspectIdentity(detail.cardId);
    }
  }

  /**
   * Hands the worker the picker's decks when any word it ranks by changes (a language switch, a deck renamed under the same id, a pack),
   * and asks the open query of the new words: the ranking it held is dropped, so a stale one never filters the list.
   */
  #syncSearchDocuments(options: readonly RosterDeckOption[]): void {
    const documents = pickerSearchDocumentsOf(options, currentCardsById());
    const key = searchKeyOf(currentPoolKey(), documents);
    if (key === this.#searchDocsKey) return;
    this.#searchDocsKey = key;
    this.#search.setDocuments(documents, key);
    const text = this.#state.pickerQuery;
    if (text.trim() === "") return;
    this.#state.pickerRanking = null;
    // After this draw, not inside it: the answer draws again.
    queueMicrotask(() => this.#host.alive && this.#requestSearch(text));
  }

  /** Asks the worker to rank the decks for the text; the picker draws again when the newest answer arrives. An empty text clears at once. */
  #requestSearch(text: string): void {
    if (text.trim() === "") {
      this.#search.cancel();
      this.#state.pickerRanking = null;
      this.#host.draw();
      return;
    }
    const signal = this.#host.signal;
    this.#search.search(text, (ranked) => {
      if (signal.aborted || !this.#host.alive) return;
      this.#state.pickerRanking = new Map(ranked.map((r) => [r.id, r.score]));
      this.#host.draw();
    });
  }

  async #loadSavedDecks(): Promise<void> {
    const signal = this.#host.signal;
    let decks: readonly Deck[];
    try {
      decks = await deckStorage().list();
    } catch {
      return;
    }
    if (signal.aborted || !this.#host.alive) return;
    this.#state.savedDecks = decks;
    if (this.#state.pickerSeat !== null) this.#host.draw();
  }

  #resetPickerSearch(): void {
    const state = this.#state;
    state.pickerQuery = "";
    state.pickerRanking = null;
    this.#search.cancel();
    state.pickerRecs = null;
  }

  #openPicker(seatNumber: number): void {
    this.#state.pickerSeat = seatNumber;
    this.#resetPickerSearch();
    this.#host.draw();
  }

  #closePicker(): void {
    this.#state.pickerSeat = null;
    this.#typing = false;
    this.#resetPickerSearch();
    this.#host.draw();
  }

  #pickDeck(option: RosterDeckOption): void {
    const seatNumber = this.#state.pickerSeat;
    if (option.blocked || seatNumber === null) return;
    const state = this.#state;
    const before = state.seats.filter((deck): deck is Deck => deck !== null);
    state.seats[seatNumber - 1] = option.deck;
    // A replacement answered a hero who has now left the table: drop the answers (a hero only joining keeps them).
    const after = state.seats.filter((deck): deck is Deck => deck !== null);
    if (!before.every((deck) => after.some((other) => other.id === deck.id))) {
      state.swaps = [];
      state.kept = [];
    }
    this.#closePicker();
  }

  /** B or Back: the open picker closes first (Back leaves), else the Cover. Nothing leaves while the run is being signed. */
  #onCancel(fromBack = false): void {
    if (this.#state.signing) return;
    if (this.#state.pickerSeat !== null && !fromBack) {
      this.#closePicker();
      return;
    }
    this.#host.leave();
    goToScreen(this, SCENES.campaignCover, { campaignId: this.#state.campaignId });
  }

  /** Y or a hold: the hero's identity card in full. */
  #inspectIdentity(cardId: string): void {
    this.scene.launch(SCENES.inspect, { card: { cardId: cardId as CardId, face: { kind: "front" } } });
    this.scene.bringToTop(SCENES.inspect);
  }

  /** The signed decks as the roster stands: each seat's deck with this run's replacements applied. */
  #effectiveDecks(): readonly Deck[] {
    return this.#state.seats
      .filter((deck): deck is Deck => deck !== null)
      .map((deck) => applyDeckSwaps(deck, this.#state.swaps));
  }

  /** Cards that cannot be played beside another seat's hero and have not been answered. */
  #unresolved(): readonly NameConflict[] {
    const found = nameConflictsOf(
      this.#effectiveDecks().map((deck) => ({ deck })),
      currentCardsById(),
      tableRulesOf(appSession().settings),
    );
    return unresolvedConflicts(found, this.#state.kept);
  }

  #openConflictSheet(): void {
    openNameConflictSheet(this, {
      decks: this.#state.seats.filter((deck): deck is Deck => deck !== null),
      swaps: this.#state.swaps,
      kept: this.#state.kept,
      tableRules: tableRulesOf(appSession().settings),
      continueLabel: t("roster.sign.conflictContinue"),
      onChange: (swaps, kept) => {
        this.#state.swaps = swaps;
        this.#state.kept = kept;
        this.#host.draw();
      },
      onContinue: () => this.#sign(),
    });
  }

  /** "Sign" with a clash still open asks first (the sheet's Continue signs); otherwise signs. */
  #onSign(): void {
    if (this.#state.pickerSeat !== null) return;
    if (this.#state.model?.canSign && this.#unresolved().length > 0) {
      this.#openConflictSheet();
      return;
    }
    this.#sign();
  }

  #rectOf(element: HTMLElement | null): Rect | null {
    return element && this.#host.alive ? this.#host.region.rectOf(element) : null;
  }

  /** Dev e2e hook (never referenced by product code): the picker's rows and whether it is open, and where its panel sits. */
  #publishDebug(): void {
    const rows = () => {
      const picker = this.#host.alive ? this.#host.element.picker : null;
      const entries = this.#build?.model.picker?.entries ?? [];
      return entries.flatMap((entry) =>
        entry.kind === "row"
          ? [
              {
                name: entry.name,
                picture: entry.picture !== null,
                badges: entry.stamps.map((stamp) => ({ label: stamp.label, fill: stamp.fill })),
                rect: this.#rectOf(picker?.rowOf(entry.deckId) ?? null),
              },
            ]
          : [],
      );
    };
    (window as unknown as { __mcRosterPickerDebug?: unknown }).__mcRosterPickerDebug = {
      rows: () => rows().map(({ name, picture, badges }) => ({ name, picture, badges })),
      rowTexts: () => rows().flatMap(({ name, rect }) => (rect ? [{ name, rect }] : [])),
      open: () => this.#state.pickerSeat !== null,
      panel: () => this.#rectOf(this.#host.alive ? (this.#host.element.picker?.panel ?? null) : null),
    };
  }

  /**
   * Writes the run. While it is pending the page is held (nothing on it takes a press, a key or a touch, and the route is blocked), so
   * the screen cannot be left under the write; the answer belongs to this visit, and one that comes back after a leave or a reopen is
   * dropped. A failure lifts the hold and says why.
   */
  #sign(): void {
    const state = this.#state;
    if (state.signing) return;
    const model = state.model;
    if (!model || !model.canSign) return;
    state.signing = true;
    state.error = null;
    const page = this.#host.element;
    gatePanels([page], true);
    this.#host.draw();
    // The run's own copy of each deck carries this run's replacements; the saved deck is never modified.
    const seats = this.#effectiveDecks().map((deck) => ({ identityCardId: deck.identityCardId, deck }));
    const tableRules = tableRulesOf(appSession().settings);
    void guarded(
      this.#host.signal,
      () =>
        campaignService().start({
          campaignId: state.campaignId,
          seats,
          ...(state.expertCampaign ? { expertCampaign: true } : {}),
          ...(state.balanced ? { balanced: state.balanced } : {}),
          poolVersion: POOL_VERSION,
          seed: rollSeed(),
          ...(tableRules ? { tableRules } : {}),
        }),
      {
        onDone: (record) => {
          this.#host.leave();
          goToScreen(this, SCENES.campaignOpener, { runId: record.id });
        },
        onError: (error) => {
          state.signing = false;
          state.error = error instanceof Error ? error.message : t("roster.error.fallback");
          gatePanels([page], false);
          this.#host.draw();
        },
      },
    );
  }
}
