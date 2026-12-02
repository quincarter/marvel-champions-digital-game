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
import { fadeScreenIn, requestScreenAsync } from "../../ui/transitions.js";
import { campaignService, deckStorage, appSession } from "../../session.js";
import { installedSetupHouseRules } from "../../packs/game-packs.js";
import { seedHouseRules, toggledHouseRules } from "../../view/house-rules.js";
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
import { SigningGate, signRun } from "./roster/signing.js";
import { archiveRunOf } from "./shared/archive-run.js";
import { PickerSearch } from "./roster/picker-search.js";
import { SavedDecks } from "./roster/saved-decks.js";
import type { CampaignRosterData } from "./routes.js";

/** The keys of the picker's own controls, in the order the focus walks them ahead of the deck rows. */
const PICKER_HEAD = ["pick-close", "pick-remove", "retry", "pick-search"];

export class CampaignRosterScene extends Phaser.Scene {
  #hints: BriefingHints | null = null;
  #build: RosterPageBuild | null = null;
  #typing = false;
  /** What outlives a visit while signing: the one-at-a-time queue and every run a clean-up could not archive. */
  readonly #signing = new SigningGate();
  /** Ranks the picker's decks for the query off the main thread. */
  readonly #worker = new DeckSearchClient();
  readonly #state: RosterState = {
    seats: Array.from({ length: ROSTER_SEAT_COUNT }, () => null),
    saved: new SavedDecks(),
    model: null,
    balanced: null,
    campaignId: "",
    expertCampaign: false,
    houseRules: [],
    pickerSeat: null,
    search: new PickerSearch(this.#worker, () => this.#host.draw()),
    pickerRecs: null,
    signing: false,
    error: null,
    swaps: [],
    kept: [],
  };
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
        : [
            "back",
            ...Array.from({ length: ROSTER_SEAT_COUNT }, (_, i) => `seat-${i + 1}`),
            ...keys.filter((key) => key.startsWith("house-rule:")),
            "cta",
          ].filter((key) => keys.includes(key)),
    hoverBlocked: () => this.#typing,
    route: () => ({
      blocked: () => this.#covered() || this.#typing || this.#state.signing,
      // Start and A with nothing focused: Sign & open issue #1 (never behind the open deck picker).
      primary: () => (this.#state.pickerSeat === null ? "cta" : null),
      onCancel: () => this.#onCancel(),
      onPage: (direction) => this.#scrollBy(direction * (this.#scrollerNow()?.clientHeight ?? 0) * 0.9),
      onScroll: (_dx, dy) => this.#scrollBy(dy),
      onHomeEnd: (edge) => {
        const scroller = this.#scrollerNow();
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
    host.open();
    this.#hints = new BriefingHints(this, () => host.draw());
    host.own(() => {
      this.#hints?.dispose();
      this.#hints = null;
      this.#state.search.close();
      this.#worker.destroy();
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
    // "House rules on by default" pre-selects the installed rules it names; the player can change them until they sign.
    state.houseRules = seedHouseRules(appSession().settings.houseRulesDefault, installedSetupHouseRules());
    state.seats = preconRosterOf(
      (storyFor(state.campaignId)?.castIdentityIds ?? []) as readonly CardId[],
      POOL_VERSION,
    );
    state.pickerSeat = null;
    state.search.reset();
    state.pickerRecs = null;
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

  /** The scroller that holds the control the route is on (the picker's list, else the page's body). */
  #scrollerNow(): HTMLElement | null {
    return this.#host.alive ? this.#host.element.scrollerFor(this.#host.focusedElement()) : null;
  }

  #scrollBy(top: number): void {
    this.#scrollerNow()?.scrollBy({ top });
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
        this.#state.search.setQuery(detail.value);
        return;
      case "retry-decks":
        return void this.#loadSavedDecks();
      case "inspect":
        return this.#inspectIdentity(detail.cardId);
      case "house-rule":
        this.#state.houseRules = toggledHouseRules(this.#state.houseRules, detail.id, installedSetupHouseRules());
        return this.#host.draw();
    }
  }

  /**
   * Hands the worker the picker's decks when any word it ranks by changes (a language switch, a deck renamed under the same id, a pack):
   * `PickerSearch` drops the ranking it held, asks the open query of the new words, and ignores whatever answers an older epoch.
   */
  #syncSearchDocuments(options: readonly RosterDeckOption[]): void {
    const documents = pickerSearchDocumentsOf(options, currentCardsById());
    this.#state.search.documents(documents, searchKeyOf(currentPoolKey(), documents));
  }

  /**
   * Reads the saved decks under the host's visit-scoped load (a newer read, or the visit ending, drops an older answer). The list was
   * reset for this visit and says it is being read; a failed read says so with Try again and keeps no stale decks.
   */
  async #loadSavedDecks(): Promise<void> {
    const saved = this.#state.saved;
    saved.reset();
    this.#host.draw();
    const outcome = await this.#host.load("saved-decks", () => deckStorage().list());
    if (outcome.status === "stale") return;
    if (outcome.status === "ok") saved.ready(outcome.value);
    else saved.fail();
    this.#host.draw();
  }

  #resetPickerSearch(): void {
    this.#state.search.reset();
    this.#state.pickerRecs = null;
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
    void this.#host.navigate(() =>
      requestScreenAsync(this, SCENES.campaignCover, { campaignId: this.#state.campaignId }),
    );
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
   * Signs the run (`roster/signing.ts`). While it is pending the page is held (nothing on it takes a press, a key or a touch, and the
   * route is blocked). The visit, its signal and its page are captured here and checked when the write finishes, so one that comes
   * back after a leave and reopen touches nothing in the new visit. A failed write lifts the hold and says why; a refused hand-over
   * archives the run just made, and if that archive fails the run is kept as an orphan, said on the screen, and no second run is
   * started until it is cleaned up (the next Sign tries that first).
   */
  #sign(): void {
    const state = this.#state;
    if (state.signing) return;
    const model = state.model;
    if (!model || !model.canSign) return;
    state.signing = true;
    state.error = null;
    const page = this.#host.element;
    // This visit's scope: after a leave and reopen its navigate and draw do nothing, and `alive` says so.
    const scope = this.#host.scope();
    const alive = (): boolean => !scope.signal.aborted;
    gatePanels([page], true);
    this.#host.draw();
    // The run's own copy of each deck carries this run's replacements; the saved deck is never modified.
    const seats = this.#effectiveDecks().map((deck) => ({ identityCardId: deck.identityCardId, deck }));
    const tableRules = tableRulesOf(appSession().settings);
    const campaignId = state.campaignId;
    const expertCampaign = state.expertCampaign;
    const balanced = state.balanced;
    // Locked from here: only a rule still installed is signed in, and the run keeps its own copy.
    const houseRules = seedHouseRules(state.houseRules, installedSetupHouseRules());
    void signRun(
      {
        start: () =>
          campaignService().start({
            campaignId,
            seats,
            ...(expertCampaign ? { expertCampaign: true } : {}),
            ...(balanced ? { balanced } : {}),
            poolVersion: POOL_VERSION,
            seed: rollSeed(),
            ...(tableRules ? { tableRules } : {}),
            ...(houseRules.length > 0 ? { houseRules } : {}),
          }),
        abandon: (id) => archiveRunOf(campaignService(), id),
        navigate: (record) =>
          scope.navigate(() => requestScreenAsync(this, SCENES.campaignOpener, { runId: record.id })),
        alive,
        release: (message) => {
          state.signing = false;
          state.error = message;
          gatePanels([page], false);
          scope.draw();
        },
        messages: {
          fallback: t("roster.error.fallback"),
          orphaned: t("roster.error.orphaned"),
          failed: (error) => (error instanceof Error ? error.message : t("roster.error.fallback")),
        },
      },
      this.#signing,
    );
  }
}
