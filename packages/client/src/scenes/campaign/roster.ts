/**
 * C02 — Sign the roster: the seats a fresh campaign run is signed with. Pre-filled with the box's own cast
 * (`story.castIdentityIds`' precons); any seat can be reassigned to any legal deck through this screen's own picker
 * (there is no separate tile for it — design tiles show only the filled state).
 *
 * `view/campaign-roster-model.ts` owns every rule this screen enforces (1-4 seats, unique identities, deck
 * legality); this scene only turns a tap into a seat edit or the sign action.
 *
 * The whole screen is one page element over the canvas (`views/roster/mc-roster-page`, mounted with `dom/element-region.ts`): it
 * composes the Roster's elements (`components/roster/`), takes one typed model and raises one typed event, `mc-roster`
 * (`components/roster/roster.types.ts`). This scene is the thin owner: the focus route, the key and pad glyphs, the search
 * worker, the card hover popover, Inspect, signing and navigation.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../../views/roster/mc-roster-page/mc-roster-page.js";
import type { McRosterPage } from "../../views/roster/mc-roster-page/mc-roster-page.js";
import { ROSTER_EVENT, type RosterEvent } from "../../components/roster/roster.types.js";
import type { CardId, Deck } from "@mc/content";
import { POOL_VERSION, currentCardsById, currentPool, currentPoolKey } from "../../content/pool.js";
import { surface } from "../../tokens.js";
import { campaignFrame } from "../../ui/campaign-chrome.js";
import { cssOf } from "../../ui/theme.js";
import { HoverPreview, resetHoverCards, screenHoverArea } from "../../ui/card-hover-preview.js";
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
import { FocusRoute, type FocusStop } from "../focus-route.js";
import { SCENES } from "../keys.js";
import { bindTextFieldEscape } from "../text-field-escape.js";
import { tableRulesOf } from "../../settings.js";
import { applyDeckSwaps, nameConflictsOf, unresolvedConflicts, type NameConflict } from "../../view/name-conflicts.js";
import { openNameConflictSheet } from "../name-conflict.js";
import { rebuildOnPackChange } from "../../ui/pack-redraw.js";
import { t } from "../../i18n/translate.js";
import { onArtChange, onLanguageChange } from "../../language-change.js";
import { CardEvents } from "../../dom/card-events.js";
import { domFocusRing } from "../../dom/dom-ring.js";
import { mountElement, type MountedElement } from "../../dom/element-region.js";
import { settleElements } from "../../dom/element-settle.js";
import { bindStopFocus, focusStopsOf } from "../../dom/element-stops.js";
import { PictureLeases } from "../../dom/picture-leases.js";
import type { Rect } from "../../view/layout.js";
import { BriefingHints } from "./briefing/hints.js";
import { rosterPageModelOf, type RosterPageBuild } from "./roster/page-model.js";
import type { RosterState } from "./roster/state.js";
import type { CampaignRosterData } from "./routes.js";

export class CampaignRosterScene extends Phaser.Scene {
  #route: FocusRoute | null = null;
  #hints: BriefingHints | null = null;
  #page: MountedElement<McRosterPage> | null = null;
  #cards: CardEvents | null = null;
  #hover: HoverPreview | null = null;
  #unbind: (() => void) | null = null;
  #leases = new PictureLeases();
  #stops = new Map<string, FocusStop>();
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
  #alive = false;
  /** Bumped on every compose: a page that finished rendering for an older one does not hand the route its stops. */
  #version = 0;

  constructor() {
    super(SCENES.campaignRoster);
  }

  create(data: CampaignRosterData): void {
    this.cameras.main.setBackgroundColor(cssOf(surface.paper.hex));
    this.#alive = true;
    this.#leases = new PictureLeases();
    this.#stops = new Map();
    this.#build = null;
    this.#typing = false;
    resetHoverCards(this);
    this.scale.on("resize", this.#compose, this);
    this.#hints = new BriefingHints(this, () => this.#compose());
    const offArt = onArtChange(() => {
      if (this.sys.isActive()) this.#compose();
    });
    const offLanguage = onLanguageChange(() => {
      if (this.sys.isActive()) this.#compose();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#alive = false;
      this.scale.off("resize", this.#compose, this);
      offArt();
      offLanguage();
      this.#search.destroy();
      this.#hover?.destroy();
      this.#hover = null;
      this.#cards?.destroy();
      this.#cards = null;
      this.#unbind?.();
      this.#unbind = null;
      this.#hints?.dispose();
      this.#hints = null;
      this.#leases.dispose();
      this.#page = null;
      this.#route = null;
      if (__MC_TEST_HOOKS__) delete (window as unknown as { __mcRosterPickerDebug?: unknown }).__mcRosterPickerDebug;
    });
    this.#mount();
    const covered = (): boolean => this.scene.isActive(SCENES.nameConflict) || this.scene.isActive(SCENES.inspect);
    // Before the route, so the press that puts the caret in the field is not also the one that takes it out.
    bindTextFieldEscape(
      this,
      () => {
        const field = this.#page?.element.picker?.field;
        return field ? { focused: field.focused ?? false, blur: () => field.blurInput?.() } : null;
      },
      covered,
    );
    this.#route = new FocusRoute(this, {
      ring: domFocusRing,
      blocked: () => covered() || this.#typing,
      // Start and A with nothing focused: Sign & open issue #1 (never behind the open deck picker).
      primary: () => (this.#state.pickerSeat === null ? "cta" : null),
      onCancel: () => this.#onCancel(),
      onPage: (direction) => this.#scrollBy(direction * (this.#page?.element.scroller?.clientHeight ?? 0) * 0.9),
      onScroll: (_dx, dy) => this.#scrollBy(dy),
      onHomeEnd: (edge) => {
        const scroller = this.#page?.element.scroller;
        if (scroller) scroller.scrollTop = edge === "home" ? 0 : scroller.scrollHeight;
      },
    });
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
    rebuildOnPackChange(this, () => this.#compose());
    this.#compose();
    fadeScreenIn(this);
  }

  /** Mounts the page and wires what it says and what hovers over it. */
  #mount(): void {
    const { width, height } = this.scale.gameSize;
    const mounted = mountElement(this, "mc-roster-page", { x: 0, y: 0, width, height });
    this.#page = mounted;
    const { element, region } = mounted;
    // A pack picture blob URL went stale before its lazy image loaded: the leases read it again, once (mc-image-error).
    this.#leases.watch(element);
    element.addEventListener(ROSTER_EVENT, (event) => this.#heard(event.detail));
    // The caret in the picker's field: the route stands aside while someone types.
    element.addEventListener("mc-search-focus", (event) => {
      this.#typing = event.detail.focused;
    });
    // A native button took focus (a screen reader, Tab): the route follows. A pointer press is the screen's own tap.
    let pressing = false;
    element.addEventListener(
      "pointerdown",
      () => {
        pressing = true;
        setTimeout(() => (pressing = false), 0);
      },
      true,
    );
    this.#unbind = bindStopFocus(element, (key) => {
      if (!pressing) this.#route?.focusKey(key);
    });
    // The hover popover is drawn in the canvas, so its box is left out of the page; a picture raises the events.
    this.#cards = new CardEvents(region);
    this.#hover = new HoverPreview(this, {
      cardIds: () => this.#cards?.hovered() ?? new Map(),
      area: (pointer) => screenHoverArea(this, pointer, { blocked: () => this.#typing }),
    });
    region.forwardMouseMoves(() => this.#hover?.suppress());
    region.setHoles(() => {
      const popover = this.#hover?.shownRect;
      return popover ? [popover] : [];
    });
  }

  #scrollBy(top: number): void {
    this.#page?.element.scroller?.scrollBy({ top });
  }

  /** What the page said (a tap, or the focus route's click on a stop). */
  #heard(detail: RosterEvent): void {
    // Signing: a second tap must not act.
    if (this.#state.signing && detail.type !== "inspect") return;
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

  /** Hands the worker the picker's decks when the list changes, and re-asks the open query of the new list. */
  #syncSearchDocuments(options: readonly RosterDeckOption[]): void {
    const key = currentPoolKey() + ":" + options.map((option) => option.deck.id as string).join("|");
    if (key === this.#searchDocsKey) return;
    this.#searchDocsKey = key;
    this.#search.setDocuments(pickerSearchDocumentsOf(options, currentCardsById()), key);
    const text = this.#state.pickerQuery;
    // After this draw, not inside it: the answer draws again.
    if (text.trim() !== "") queueMicrotask(() => this.sys.isActive() && this.#requestSearch(text));
  }

  /** Asks the worker to rank the decks for the text; the picker draws again when the newest answer arrives. An empty text clears at once. */
  #requestSearch(text: string): void {
    if (text.trim() === "") {
      this.#search.cancel();
      this.#state.pickerRanking = null;
      this.#compose();
      return;
    }
    this.#search.search(text, (ranked) => {
      if (!this.sys.isActive()) return;
      this.#state.pickerRanking = new Map(ranked.map((r) => [r.id, r.score]));
      this.#compose();
    });
  }

  async #loadSavedDecks(): Promise<void> {
    const decks = await deckStorage().list();
    if (!this.sys.isActive()) return;
    this.#state.savedDecks = decks;
    if (this.#state.pickerSeat !== null) this.#compose();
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
    this.#compose();
  }

  #closePicker(): void {
    this.#state.pickerSeat = null;
    this.#typing = false;
    this.#resetPickerSearch();
    this.#compose();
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

  /** B or Back: the open picker closes first (Back leaves), else the Cover. */
  #onCancel(fromBack = false): void {
    if (this.#state.pickerSeat !== null && !fromBack) {
      this.#closePicker();
      return;
    }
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
        this.#compose();
      },
      onContinue: () => void this.#sign(),
    });
  }

  /** "Sign" with a clash still open asks first (the sheet's Continue signs); otherwise signs. */
  #onSign(): void {
    if (this.#state.pickerSeat !== null) return;
    if (this.#state.model?.canSign && this.#unresolved().length > 0) {
      this.#openConflictSheet();
      return;
    }
    void this.#sign();
  }

  /** Builds the page model from the state and hands it to the page; then reads its stops once it has rendered. */
  #compose(): void {
    const page = this.#page;
    if (!this.#alive || !page || !this.#hints) return;
    const state = this.#state;
    state.model = rosterModelOf(state.seats, currentPool());
    const version = ++this.#version;
    this.#leases.begin();
    resetHoverCards(this);
    this.#build = rosterPageModelOf({
      scene: this,
      state,
      leases: this.#leases,
      glyphs: { back: this.#hints.glyph("back"), sign: this.#hints.glyph("open") },
      syncSearch: (options) => this.#syncSearchDocuments(options),
    });
    const { width, height } = campaignFrame(this);
    page.region.setRect({ x: 0, y: 0, width, height });
    page.element.model = this.#build.model;
    void settleElements(page.element).then(() => {
      this.#leases.end();
      if (this.#alive && version === this.#version) this.#syncStops();
    });
    this.#hover?.onDraw();
    if (__MC_TEST_HOOKS__) this.#publishDebug();
  }

  /** Hands the route the page's stops; with the deck picker open it is the whole route: nothing behind it can be reached. */
  #syncStops(): void {
    const page = this.#page;
    if (!page) return;
    const all = focusStopsOf(page.element, (target) => page.region.rectOf(target));
    const keys = [...all.keys()];
    const open = this.#state.pickerSeat !== null;
    const order = open
      ? [
          ...keys.filter((key) => key === "pick-close"),
          ...keys.filter((key) => key === "pick-remove"),
          ...keys.filter((key) => key === "pick-search"),
          ...keys.filter(
            (key) => key.startsWith("pick-") && !["pick-close", "pick-remove", "pick-search"].includes(key),
          ),
        ]
      : ["back", ...Array.from({ length: ROSTER_SEAT_COUNT }, (_, i) => `seat-${i + 1}`), "cta"].filter((key) =>
          all.has(key),
        );
    this.#stops = new Map(order.map((key) => [key, all.get(key)!]));
    this.#route?.set(order, this.#stops);
  }

  #rectOf(element: HTMLElement | null): Rect | null {
    return element && this.#page ? this.#page.region.rectOf(element) : null;
  }

  /** Dev e2e hook (never referenced by product code): the picker's rows and whether it is open, and where its panel sits. */
  #publishDebug(): void {
    const rows = () => {
      const picker = this.#page?.element.picker;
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
      panel: () => {
        return this.#rectOf(this.#page?.element.picker?.panel ?? null);
      },
    };
  }

  async #sign(): Promise<void> {
    const state = this.#state;
    if (state.signing) return;
    const model = state.model;
    if (!model || !model.canSign) return;
    state.signing = true;
    state.error = null;
    this.#compose();
    try {
      // The run's own copy of each deck carries this run's replacements; the saved deck is never modified.
      const seats = this.#effectiveDecks().map((deck) => ({ identityCardId: deck.identityCardId, deck }));
      const tableRules = tableRulesOf(appSession().settings);
      const record = await campaignService().start({
        campaignId: state.campaignId,
        seats,
        ...(state.expertCampaign ? { expertCampaign: true } : {}),
        ...(state.balanced ? { balanced: state.balanced } : {}),
        poolVersion: POOL_VERSION,
        seed: rollSeed(),
        ...(tableRules ? { tableRules } : {}),
      });
      if (!this.sys.isActive()) return;
      goToScreen(this, SCENES.campaignOpener, { runId: record.id });
    } catch (error) {
      state.signing = false;
      state.error = error instanceof Error ? error.message : t("roster.error.fallback");
      this.#compose();
    }
  }
}
