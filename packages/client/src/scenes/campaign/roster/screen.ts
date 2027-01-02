/**
 * The Roster screen of one visit (C02): the seats, the deck picker with its search worker and the saved decks, Inspect, the
 * name conflict sheet, signing the run, the focus rules and the navigation. The routed page (`mc-roster-route`) draws what
 * `paint` sets; the scene is only its identity.
 */
import type { CardId, Deck } from "@mc/content";
import { storyFor } from "../../../campaign/story.js";
import { ROSTER_EVENT, type RosterEvent } from "../../../components/roster/roster.types.js";
import { POOL_VERSION, currentCardsById, currentPool, currentPoolKey } from "../../../content/pool.js";
import { gatePanels } from "../../../dom/busy-gate.js";
import { t } from "../../../i18n/translate.js";
import { onLoadedPacksChange } from "../../../packs/pack-registry.js";
import { installedSetupHouseRules } from "../../../packs/game-packs.js";
import { appSession, campaignService, deckStorage } from "../../../session.js";
import { tableRulesOf } from "../../../settings.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import {
  ROSTER_SEAT_COUNT,
  pickerSearchDocumentsOf,
  preconRosterOf,
  rosterModelOf,
  type RosterDeckOption,
} from "../../../view/campaign-roster-model.js";
import { DeckSearchClient } from "../../../view/deck-search-client.js";
import {
  applyDeckSwaps,
  nameConflictsOf,
  replacedIn,
  unresolvedConflicts,
  type NameConflict,
} from "../../../view/name-conflicts.js";
import { seedHouseRules, toggledHouseRules } from "../../../view/house-rules.js";
import { rollSeed } from "../../../view/seed.js";
import "../../../views/roster/mc-roster-page/mc-roster-page.js";
import { SCENES } from "../../keys.js";
import { openNameConflictSheet } from "../../name-conflict.js";
import { archiveRunOf } from "../shared/archive-run.js";
import type { CampaignRouteStart, CampaignScreenView } from "../shared/campaign-screen-host.js";
import type { CampaignRosterData } from "../routes.js";
import { clearRosterDebug, publishRosterDebug } from "./debug.js";
import { rosterPageModelOf, type RosterPageBuild } from "./page-model.js";
import { PickerSearch } from "./picker-search.js";
import { SavedDecks } from "./saved-decks.js";
import { SigningGate, signRun } from "./signing.js";
import { searchKeyOf } from "./search-key.js";
import type { RosterState } from "./state.js";

/** The keys of the picker's own controls, in the order the focus walks them ahead of the deck rows. */
const PICKER_HEAD = ["pick-close", "pick-remove", "retry", "pick-search"];

/**
 * What outlives a visit while signing: the one-at-a-time queue and every run a clean-up could not archive. It lives as
 * long as the module, so a visit opened while an earlier one's signing is pending waits its turn.
 */
const signing = new SigningGate();

export function startRosterScreen(
  start: CampaignRouteStart<"mc-roster-page", CampaignRosterData>,
): CampaignScreenView<"mc-roster-page"> {
  const { scene, data, host, screen, hints } = start;
  let build: RosterPageBuild | null = null;
  let typing = false;
  /** Ranks the picker's decks for the query off the main thread. */
  const worker = new DeckSearchClient();
  const state: RosterState = {
    seats: preconRosterOf((storyFor(data.campaignId)?.castIdentityIds ?? []) as readonly CardId[], POOL_VERSION),
    saved: new SavedDecks(),
    model: null,
    balanced: data.balanced ?? null,
    campaignId: data.campaignId,
    expertCampaign: data.expertCampaign ?? false,
    // "House rules on by default" pre-selects the installed rules it names; the player can change them until they sign.
    houseRules: seedHouseRules(appSession().settings.houseRulesDefault, installedSetupHouseRules()),
    pickerSeat: null,
    search: new PickerSearch(worker, () => host.draw()),
    pickerRecs: null,
    signing: false,
    error: null,
    swaps: [],
    kept: [],
  };
  state.model = rosterModelOf(state.seats, currentPool());

  host.own(() => {
    state.search.close();
    worker.destroy();
    if (__MC_TEST_HOOKS__) clearRosterDebug();
    // The overlays this visit opened go with it.
    screen.stopOwn(SCENES.inspect);
    screen.stopOwn(SCENES.nameConflict);
  });

  const covered = (): boolean => screen.isActive(SCENES.nameConflict) || screen.isActive(SCENES.inspect);

  /** The scroller that holds the control the route is on (the picker's list, else the page's body). */
  const scrollerNow = (): HTMLElement | null => (host.alive ? host.element.scrollerFor(host.focusedElement()) : null);
  const scrollBy = (top: number): void => scrollerNow()?.scrollBy({ top });

  /**
   * Hands the worker the picker's decks when any word it ranks by changes (a language switch, a deck renamed under the same id, a pack):
   * `PickerSearch` drops the ranking it held, asks the open query of the new words, and ignores whatever answers an older epoch.
   */
  const syncSearchDocuments = (options: readonly RosterDeckOption[]): void => {
    const documents = pickerSearchDocumentsOf(options, currentCardsById());
    state.search.documents(documents, searchKeyOf(currentPoolKey(), documents));
  };

  /**
   * Reads the saved decks under the host's visit-scoped load (a newer read, or the visit ending, drops an older answer). The list was
   * reset for this visit and says it is being read; a failed read says so with Try again and keeps no stale decks.
   */
  const loadSavedDecks = async (): Promise<void> => {
    state.saved.reset();
    host.draw();
    const outcome = await host.load("saved-decks", () => deckStorage().list());
    if (outcome.status === "stale") return;
    if (outcome.status === "ok") state.saved.ready(outcome.value);
    else state.saved.fail();
    host.draw();
  };

  const resetPickerSearch = (): void => {
    state.search.reset();
    state.pickerRecs = null;
  };

  const openPicker = (seatNumber: number): void => {
    state.pickerSeat = seatNumber;
    resetPickerSearch();
    host.draw();
  };

  const closePicker = (): void => {
    state.pickerSeat = null;
    typing = false;
    resetPickerSearch();
    host.draw();
  };

  const pickDeck = (option: RosterDeckOption): void => {
    const seatNumber = state.pickerSeat;
    if (option.blocked || seatNumber === null) return;
    const before = state.seats.filter((deck): deck is Deck => deck !== null);
    state.seats[seatNumber - 1] = option.deck;
    // A replacement answered a hero who has now left the table: drop the answers (a hero only joining keeps them).
    const after = state.seats.filter((deck): deck is Deck => deck !== null);
    if (!before.every((deck) => after.some((other) => other.id === deck.id))) {
      state.swaps = [];
      state.kept = [];
    }
    closePicker();
  };

  /** B or Back: the open picker closes first (Back leaves), else the Cover. Nothing leaves while the run is being signed. */
  const onCancel = (fromBack = false): void => {
    if (state.signing) return;
    if (state.pickerSeat !== null && !fromBack) {
      closePicker();
      return;
    }
    void host.navigate(() => requestScreenAsync(scene, SCENES.campaignCover, { campaignId: state.campaignId }));
  };

  /** Y or a hold: the hero's identity card in full. */
  const inspectIdentity = (cardId: string): void => {
    screen.launch(SCENES.inspect, { card: { cardId: cardId as CardId, face: { kind: "front" } } });
  };

  /** The signed decks as the roster stands: each seat's deck with this run's replacements applied. */
  const effectiveDecks = (): readonly Deck[] => signedSeats().map(({ deck }) => deck);

  /** The same as the run is signed with them, each saying what was replaced in it. */
  const signedSeats = () =>
    state.seats
      .filter((deck): deck is Deck => deck !== null)
      .map((deck) => ({
        identityCardId: deck.identityCardId,
        deck: applyDeckSwaps(deck, state.swaps),
        replaced: replacedIn(deck, state.swaps),
      }));

  /** Cards that cannot be played beside another seat's hero and have not been answered. */
  const unresolved = (): readonly NameConflict[] => {
    const found = nameConflictsOf(
      effectiveDecks().map((deck) => ({ deck })),
      currentCardsById(),
      tableRulesOf(appSession().settings),
    );
    return unresolvedConflicts(found, state.kept);
  };

  /**
   * Signs the run (`roster/signing.ts`). While it is pending the page is held (nothing on it takes a press, a key or a touch, and the
   * route is blocked). The visit, its signal and its page are captured here and checked when the write finishes, so one that comes
   * back after a leave and reopen touches nothing in the new visit. A failed write lifts the hold and says why; a refused hand-over
   * archives the run just made, and if that archive fails the run is kept as an orphan, said on the screen, and no second run is
   * started until it is cleaned up (the next Sign tries that first).
   */
  const sign = (): void => {
    if (state.signing) return;
    const model = state.model;
    if (!model || !model.canSign) return;
    state.signing = true;
    state.error = null;
    const page = host.element;
    // This visit's scope: after a leave its navigate and draw do nothing, and `alive` says so.
    const visit = host.scope();
    const alive = (): boolean => !visit.signal.aborted;
    gatePanels([page], true);
    host.draw();
    // The run's own copy of each deck carries this run's replacements; the saved deck is never modified.
    const seats = signedSeats();
    const tableRules = tableRulesOf(appSession().settings);
    const { campaignId, expertCampaign, balanced } = state;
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
          visit.navigate(() => requestScreenAsync(scene, SCENES.campaignOpener, { runId: record.id })),
        alive,
        release: (message) => {
          state.signing = false;
          state.error = message;
          gatePanels([page], false);
          visit.draw();
        },
        messages: {
          fallback: t("roster.error.fallback"),
          orphaned: t("roster.error.orphaned"),
          failed: (error) => (error instanceof Error ? error.message : t("roster.error.fallback")),
        },
      },
      signing,
    );
  };

  const openConflictSheet = (): void => {
    openNameConflictSheet(screen, {
      decks: state.seats.filter((deck): deck is Deck => deck !== null),
      swaps: state.swaps,
      kept: state.kept,
      tableRules: tableRulesOf(appSession().settings),
      continueLabel: t("roster.sign.conflictContinue"),
      onChange: (swaps, kept) => {
        state.swaps = swaps;
        state.kept = kept;
        host.draw();
      },
      onContinue: () => sign(),
    });
  };

  /** "Sign" with a clash still open asks first (the sheet's Continue signs); otherwise signs. */
  const onSign = (): void => {
    if (state.pickerSeat !== null) return;
    if (state.model?.canSign && unresolved().length > 0) {
      openConflictSheet();
      return;
    }
    sign();
  };

  /** What the page said (a tap, or the focus route's click on a stop). */
  const heard = (detail: RosterEvent): void => {
    // Signing: nothing else may act (the page is held, and a leave or a second sign would run beside the write).
    if (state.signing) return;
    switch (detail.type) {
      case "back":
        return onCancel(true);
      case "cta":
        return onSign();
      case "seat":
        return openPicker(detail.number);
      case "close-picker":
        return closePicker();
      case "remove-seat": {
        const seat = state.pickerSeat;
        if (seat !== null) state.seats[seat - 1] = null;
        return closePicker();
      }
      case "pick": {
        const option = build?.picker?.options.find((candidate) => candidate.deck.id === detail.deckId);
        if (option) pickDeck(option);
        return;
      }
      case "search":
        state.search.setQuery(detail.value);
        return;
      case "retry-decks":
        return void loadSavedDecks();
      case "inspect":
        return inspectIdentity(detail.cardId);
      case "house-rule":
        state.houseRules = toggledHouseRules(state.houseRules, detail.id, installedSetupHouseRules());
        return host.draw();
    }
  };

  host.element.addEventListener(ROSTER_EVENT, (event) => heard(event.detail));
  // The caret in the picker's field: the route stands aside while someone types (the focus service takes the caret out on B / A / Start).
  host.element.addEventListener("mc-search-focus", (event) => {
    typing = event.detail.focused;
  });
  void loadSavedDecks();
  // Installed packs load a moment after boot, and again after an install or removal: a pack hero joins the picker (and
  // its seat's legality is checked again) when they do (#978).
  host.own(
    onLoadedPacksChange(() => {
      if (host.alive) host.draw();
    }),
  );

  return {
    paint: (page, leases, frame) => {
      state.model = rosterModelOf(state.seats, currentPool());
      build = rosterPageModelOf({
        frame,
        state,
        leases,
        glyphs: { back: hints.glyph("back"), sign: hints.glyph("open") },
        syncSearch: syncSearchDocuments,
      });
      page.model = build.model;
      if (__MC_TEST_HOOKS__)
        publishRosterDebug({
          alive: () => host.alive,
          page: () => host.element,
          build: () => build,
          open: () => state.pickerSeat !== null,
        });
    },
    // With the deck picker open it is the whole route: nothing behind it can be reached.
    arrange: (keys) =>
      state.pickerSeat !== null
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
    hoverBlocked: () => typing,
    focus: () => ({
      // Not while typing: a field with the caret already keeps the keys, and B / A / Start take the caret out (the focus
      // service's own rule), which a blocked route would never reach.
      blocked: () => covered() || state.signing,
      // Start and A with nothing focused: Sign & open issue #1 (never behind the open deck picker).
      primary: () => (state.pickerSeat === null ? "cta" : null),
      onCancel: () => onCancel(),
      onPage: (direction) => scrollBy(direction * (scrollerNow()?.clientHeight ?? 0) * 0.9),
      onScroll: (_dx, dy) => scrollBy(dy),
      onHomeEnd: (edge) => {
        const scroller = scrollerNow();
        if (scroller) scroller.scrollTop = edge === "home" ? 0 : scroller.scrollHeight;
      },
    }),
  };
}
