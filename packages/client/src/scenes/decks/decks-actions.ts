/**
 * What a press on Decks & Collection does: the `mc-decks` events its sections raise, as changes to the screen state
 * (`DecksState`) and the screen changes they cause (Check, the builder, Play, Inspect, import, duplicate, delete). Nothing
 * is decided here that the engine view did not answer: Play and Add do nothing for a deck the status says cannot be seated or
 * added. The scene keeps the parts that need the route and hands them over as `DecksHost`.
 */
import type { AnyCard, Deck, DeckId } from "@mc/content";
import { currentCardsById, currentPool } from "../../content/pool.js";
import type { DecksEvent } from "../../components/decks/decks.types.js";
import { t } from "../../i18n/translate.js";
import { openExternal } from "../../platform/platform.js";
import type { ScreenHost } from "../../services/screen-host.js";
import type { DeckActionId } from "../../view/deck-actions.js";
import { exportDecklistText } from "../../view/deck-import-model.js";
import { communityMetaCandidates, communityStatusText, type CommunityOffer } from "../../view/community-decks-model.js";
import { localizedWarningOf, type DeckOption } from "../../view/deck-list-model.js";
import { villainsFacedOf } from "../../view/deck-insights.js";
import { deckReasonText } from "../../view/deck-reason.js";
import { deckStatusOf } from "../../view/deck-status.js";
import { artLanguageNow } from "../../art/art-source.js";
import { cardTitleOf, deckMetaCandidates } from "../../view/deck-title.js";
import type { DecksTab } from "../../view/decks-layout.js";
import type { DeckBuilderSceneData } from "../deck-builder.js";
import type { DeckActionsSheetData, DeckActionsSheet } from "../deck-actions-sheet.js";
import type { DeckCheckSceneData } from "../deck-check.js";
import { SCENES } from "../keys.js";
import type { PlayerStatsData } from "../player-stats.js";
import type { TitleSceneData } from "../title.js";
import type { DecksBook } from "./decks-book.js";
import { DecksImport } from "./decks-import.js";
import { addCommunityCopy, deleteSavedDeck, duplicateSavedDeck, type DecksWriter } from "./decks-writes.js";
import { deckPicture, pressDeckChip } from "./decks-list-model.js";
import { pressPoolChip } from "./decks-pool-model.js";
import type { DecksSceneData, DecksState } from "./decks-state.js";

/** What the scene does that the presses need: redraw, focus, the tabs the layout shows. */
export interface DecksHost {
  rebuild(): void;
  /** Counts the games again (`DecksWriter.recount`). */
  recount(): void;
  focusKey(key: string): void;
  /** Whether the narrow layout shows its tabs now. */
  tabsShown(): boolean;
  /** The pad paging scrolls this list. */
  isActive(): boolean;
  /** Runs `fn` on a later tick, only while this visit is up: the visit owns the timer (`RouteVisit.setTimeout`). */
  later(fn: () => void): void;
}

export class DecksActions {
  readonly imports: DecksImport;
  /** The options sheet this visit opened last: a redraw refreshes that sheet only, never one another visit opened. */
  #sheet: DeckActionsSheetData | null = null;
  readonly #writer: DecksWriter;

  constructor(
    private readonly screen: ScreenHost,
    private readonly st: DecksState,
    private readonly book: DecksBook,
    private readonly host: DecksHost,
  ) {
    this.imports = new DecksImport(
      st,
      () => host.rebuild(),
      (deckId, skipped) => {
        // Opened by Take your seats' Tinkerer (#1558): the imported deck goes back to the seat that asked for it, at once
        // when every line was read; with lines skipped Decks stays so the player reads which, and Back takes it.
        if (!st.data.returnTo || !screen.alive()) return;
        st.data = { ...st.data, returnDeckId: deckId };
        if (skipped === 0) return this.#leaveToReturn();
        if (st.status) st.status = { ...st.status, text: `${st.status.text}\n${t("decks.import.backToSeat")}` };
        host.rebuild();
      },
    );
    this.#writer = { st, book, screen, rebuild: () => host.rebuild(), recount: () => host.recount() };
  }

  /** The listed deck with this id (an offer for a community deck), by id; null once it is gone. */
  deckFor(deckId: string): { readonly option: DeckOption; readonly offer?: CommunityOffer } | null {
    const offer = this.book.communityOffers().find((o) => (o.option.deck.id as string) === deckId);
    if (offer) return { option: offer.option, offer };
    const option = this.book.deckOptions().find((o) => (o.deck.id as string) === deckId);
    return option ? { option } : null;
  }

  /** The selected deck, with its offer when it is a community deck. */
  selected(): { readonly option: DeckOption; readonly offer?: CommunityOffer } | null {
    return this.st.selectedDeckId === null ? null : this.deckFor(this.st.selectedDeckId);
  }

  /** One event of the page. */
  handle(event: DecksEvent): void {
    const st = this.st;
    switch (event.type) {
      case "action":
        return this.#action(event.action);
      case "tab":
        return this.setTab(event.tab);
      case "deck":
        return event.via === "inspect" ? this.#inspectDeckId(event.deckId) : this.tapDeck(event.deckId);
      case "search":
        if (event.list === "pool") {
          if (event.text !== st.poolSearchText) {
            st.poolSearchText = event.text;
            st.poolSearch.request(event.text);
          }
        } else if (event.text !== st.filter.text) {
          st.filter = { ...st.filter, text: event.text };
          this.book.requestSearch(event.text);
        }
        return;
      case "chip":
        if (event.list === "deck") pressDeckChip(st, this.book, event.id);
        else pressPoolChip(st, event.id);
        return this.host.rebuild();
      case "input":
        if (event.field === "paste") st.pasteText = event.text;
        else st.marvelcdbText = event.text;
        return;
      case "card":
        return event.via === "inspect" ? this.#inspectCardId(event.cardId) : this.#showCardId(event.cardId, false);
    }
  }

  #action(action: Extract<DecksEvent, { type: "action" }>["action"]): void {
    const st = this.st;
    const now = this.selected();
    switch (action) {
      case "back":
        if (st.data.returnTo) return this.#leaveToReturn();
        return void this.screen.leave(SCENES.title);
      case "player-stats":
        return void this.screen.leave(SCENES.playerStats, {
          from: SCENES.decks,
          // Your stats' Back comes here still knowing the way back (#1558).
          ...(st.data.returnTo ? { backData: this.#tripBack() } : {}),
        } satisfies PlayerStatsData);
      case "new-deck":
        return this.#openBuilder({});
      case "filters-toggle":
        st.filtersExpanded = !st.filtersExpanded;
        return this.host.rebuild();
      case "ie-paste-toggle":
      case "ie-marvelcdb-toggle": {
        const which = action === "ie-paste-toggle" ? "paste" : "marvelcdb";
        st.importExportOpen = st.importExportOpen === which ? null : which;
        return this.host.rebuild();
      }
      case "ie-export":
        if (now) this.exportToClipboard(now.option.deck);
        return;
      case "paste-import":
        return void this.imports.paste();
      case "marvelcdb-import":
        return void this.imports.marvelcdb();
      case "pool-filters-toggle":
        st.poolFiltersOpen = !st.poolFiltersOpen;
        return this.host.rebuild();
      case "pane-deck":
      case "pane-games":
        return this.setPaneTab(action === "pane-deck" ? "deck" : "games");
      case "games-against":
        return this.#stepVillain();
      case "games-open":
        if (now) this.#openBuilder({ deck: now.option.deck, railTab: "games" });
        return;
      case "card-back":
        return this.closePaneCard(false);
      case "card-inspect":
        if (st.paneCard) this.#inspectCard(st.paneCard);
        return;
      case "stats-check":
        if (now) this.openDeckCheck(now.option.deck);
        return;
      case "stats-edit":
        if (now) this.#openBuilder({ deck: now.option.deck });
        return;
      case "stats-delete":
        return this.#confirmDelete(now?.option.deck ?? null);
      case "stats-duplicate":
        if (now) this.#duplicate(now.option.deck);
        return;
      case "stats-play":
        if (now?.option.seatable) this.#playDeck(now.option.deck);
        return;
      case "stats-add":
        if (now?.offer && now.offer.lock === null && now.offer.option.legal) this.#addCommunityDeck(now.offer);
        return;
      case "stats-preview":
        return this.setTab("cards");
      case "stats-copy-link":
        if (now?.offer) this.#copyLink(now.offer);
        return;
      case "stats-open-link":
        if (now?.offer) openExternal(now.offer.entry.url);
        return;
    }
  }

  /** A tap on a deck row selects it; the three-pane layout also opens its Check (#966), a narrow one its actions (#958). */
  tapDeck(deckId: string): void {
    const found = this.deckFor(deckId);
    if (!found) return;
    this.selectDeck(deckId);
    // The click a touch screen sends after the lift is the sheet to ignore (`ui/tap.ts`: a mouse press the touch made).
    if (this.host.tabsShown()) this.#openDeckActions(deckId);
    else if (!found.offer) this.openDeckCheck(found.option.deck);
  }

  /** A pad or the keyboard only selects (a narrow layout opens the actions), so walking the list never leaves. */
  keyDeck(deckId: string): void {
    this.selectDeck(deckId);
    if (this.host.tabsShown()) this.#openDeckActions(deckId);
  }

  selectDeck(deckId: string): void {
    this.st.selectedDeckId = deckId;
    this.st.paneCard = null;
    this.host.rebuild();
  }

  setTab(tab: DecksTab): void {
    const st = this.st;
    if (tab === st.activeTab) return;
    st.activeTab = tab;
    st.listTop += 1;
    st.poolTop += 1;
    this.host.rebuild();
  }

  setPaneTab(tab: "deck" | "games"): void {
    // Only while the tabs are on screen (not under a card, a community deck, or another narrow tab).
    if (this.st.paneTab === tab || this.st.paneCard !== null) return;
    this.st.paneTab = tab;
    this.host.rebuild();
    this.host.focusKey(`pane:${tab}`);
  }

  #stepVillain(): void {
    const faced = this.st.insights ? villainsFacedOf(this.st.insights) : [];
    if (faced.length < 2) return;
    const at = faced.indexOf(this.st.againstVillain ?? faced[0]!);
    this.st.againstVillain = faced[(at + 1) % faced.length]!;
    this.host.rebuild();
    this.host.focusKey("games-against");
  }

  /** Puts `card` in the stats pane (the narrow layout Stats tab). From a pad or the keyboard (`byFocus`) the focus goes to its way back. */
  showPaneCard(card: AnyCard, byFocus: boolean): void {
    const st = this.st;
    // A community deck pane has no card view: the card opens in Inspect.
    if (this.selected()?.offer) return this.#inspectCard(card);
    st.paneCard = card;
    st.paneCardDeckId = st.selectedDeckId;
    if (this.host.tabsShown() && st.activeTab !== "stats") st.activeTab = "stats";
    this.host.rebuild();
    if (byFocus) this.host.focusKey("card-back");
  }

  #showCardId(cardId: string, byFocus: boolean): void {
    const card = currentCardsById().get(cardId);
    if (card) this.showPaneCard(card, byFocus);
  }

  closePaneCard(byFocus: boolean): void {
    const st = this.st;
    const card = st.paneCard;
    st.paneCard = null;
    // On the narrow layout the card came from the Cards tab: back there, on it.
    if (this.host.tabsShown()) st.activeTab = "cards";
    this.host.rebuild();
    if (card && byFocus) this.host.focusKey(`pool-card:${card.id as string}`);
  }

  inspectCard(card: AnyCard): void {
    this.#inspectCard(card);
  }

  #inspectCard(card: AnyCard): void {
    this.screen.launch(SCENES.inspect, { card: { cardId: card.id, face: { kind: "front" } } });
  }

  #inspectCardId(cardId: string): void {
    const card = currentCardsById().get(cardId);
    if (card) this.#inspectCard(card);
  }

  #inspectDeckId(deckId: string): void {
    const found = this.deckFor(deckId);
    if (found) this.inspectDeck(found.option);
  }

  inspectDeck(option: DeckOption): void {
    const card = currentCardsById().get(option.deck.identityCardId as string);
    const face =
      card?.type === "villain"
        ? ({ kind: "villainStage", sideIndex: 0, stageIndex: 0 } as const)
        : option.deck.identityPrinting
          ? ({ kind: "hero", printing: option.deck.identityPrinting as string } as const)
          : ({ kind: "hero" } as const);
    const note =
      (option.checking ? t("room.picker.checking") : deckReasonText(option.blockedReason)) ??
      localizedWarningOf(option.warning, artLanguageNow());
    this.screen.launch(SCENES.inspect, {
      card: { cardId: option.deck.identityCardId, face },
      ...(note ? { note } : {}),
    });
  }

  /** Opens Deck check (W1) over this deck, returning here on Back. */
  openDeckCheck(deck: Deck): void {
    // Back lands on this deck again, selected, wherever it sits in the list.
    const trip = this.#tripBack();
    const data: DecksSceneData = { ...trip, focusDeckId: deck.id as string };
    this.screen.leave(SCENES.deckCheck, {
      deck,
      returnTo: { scene: SCENES.decks, data },
      // Its Edit deck opens the builder, whose Back then comes here still knowing the way back (#1558).
      ...(trip.returnTo ? { editReturnTo: { key: SCENES.decks, data: trip } } : {}),
    } satisfies DeckCheckSceneData);
  }

  /**
   * Where Decks itself goes back to, kept through a side trip (#1558): Decks opened by another screen still returns
   * there, with the deck imported for it, after a visit to Deck check or the builder.
   */
  #tripBack(): Pick<DecksSceneData, "returnTo" | "returnDeckId"> {
    const { returnTo, returnDeckId } = this.st.data;
    return { ...(returnTo ? { returnTo } : {}), ...(returnDeckId ? { returnDeckId } : {}) };
  }

  /** The builder, from Decks: its Back comes here again, still knowing where Decks itself goes back to. */
  #openBuilder(data: DeckBuilderSceneData): void {
    const trip = this.#tripBack();
    const returnTo = trip.returnTo ? { key: SCENES.decks, data: trip satisfies DecksSceneData } : null;
    this.screen.leave(SCENES.deckBuilder, {
      ...data,
      ...(returnTo ? { returnTo } : {}),
    } satisfies DeckBuilderSceneData);
  }

  /** Back to the screen that opened Decks, with the deck imported for it. */
  #leaveToReturn(): void {
    const { returnTo, returnDeckId } = this.st.data;
    if (!returnTo) return;
    this.screen.leave(returnTo.key, { ...returnTo.data, ...(returnDeckId ? { focusDeckId: returnDeckId } : {}) });
  }

  /**
   * "Play this deck" (W9): hands the deck to the existing setup flow with it preselected for seat 1. With Take your seats
   * waiting on a deck (the Tinkerer, #1558), the deck goes to that seat instead, as a press on it there would seat it.
   */
  #playDeck(deck: Deck): void {
    const back = this.st.data.returnTo;
    if (back?.key === SCENES.seats)
      return void this.screen.leave(back.key, { ...back.data, focusDeckId: deck.id as string });
    this.screen.leave(SCENES.title, {
      initialSeatDeckId: deck.id as string,
      initialSeatDeck: deck,
    } satisfies TitleSceneData);
  }

  #confirmDelete(deck: Deck | null): void {
    const st = this.st;
    if (!deck || deck.source.kind === "precon") return;
    if (st.deleteArmedId === (deck.id as string)) {
      st.deleteArmedId = null;
      return this.#delete(deck.id);
    }
    st.deleteArmedId = deck.id as string;
    st.status = { text: t("decks.stats.confirmMessage", { name: deck.name }), tone: "error" };
    this.host.rebuild();
  }

  #delete(id: DeckId): void {
    void deleteSavedDeck(this.#writer, id);
  }

  #duplicate(deck: Deck): void {
    void duplicateSavedDeck(this.#writer, deck);
  }

  /** Adds the player own editable copy of a community deck and selects it. */
  #addCommunityDeck(offer: CommunityOffer): void {
    void addCommunityCopy(this.#writer, offer);
  }
  #copyLink(offer: CommunityOffer): void {
    const clipboard = typeof navigator !== "undefined" ? navigator.clipboard : undefined;
    const done = (text: string, tone: "success" | "error"): void => {
      this.st.status = { text, tone };
      this.host.rebuild();
    };
    if (!clipboard?.writeText) return done(t("decks.community.noClipboard", { url: offer.entry.url }), "error");
    clipboard.writeText(offer.entry.url).then(
      () => done(t("decks.community.copied", { name: offer.entry.name }), "success"),
      () => done(t("decks.community.copyFailed", { url: offer.entry.url }), "error"),
    );
  }

  exportToClipboard(deck: Deck): void {
    const text = exportDecklistText(deck, currentPool());
    const clipboard = typeof navigator !== "undefined" ? navigator.clipboard : undefined;
    if (!clipboard?.writeText) {
      this.st.status = {
        text: "Clipboard access isn't available here — open this deck in the builder to read its cards instead.",
        tone: "error",
      };
      this.host.rebuild();
      return;
    }
    clipboard.writeText(text).then(
      () => {
        this.st.status = { text: `Copied "${deck.name}"'s decklist to the clipboard.`, tone: "success" };
        this.host.rebuild();
      },
      () => {
        this.st.status = { text: "Couldn't copy to the clipboard.", tone: "error" };
        this.host.rebuild();
      },
    );
  }

  /** A deck options sheet (#958), for the layouts that show one pane at a time: each press runs the code the rails buttons run. */
  #openDeckActions(deckId: string): void {
    const screen = this.screen;
    if (screen.isActive(SCENES.deckActions)) return;
    // Read after the select rebuild, which checked this deck at once: the row own option may still be "Checking...".
    const now = this.deckFor(deckId);
    if (!now) return;
    const deck = now.option.deck;
    const onAction = (id: DeckActionId): void => {
      if (!screen.alive()) return;
      switch (id) {
        case "play": {
          const latest = this.deckFor(deckId)?.option;
          if (latest?.seatable) this.#playDeck(latest.deck);
          return;
        }
        case "add": {
          const latest = this.deckFor(deckId)?.offer;
          if (latest && latest.lock === null && latest.option.legal) this.#addCommunityDeck(latest);
          return;
        }
        case "edit":
          return this.#openBuilder({ deck });
        case "cards":
          return this.setTab("cards");
        case "stats":
          return this.setTab("stats");
        case "check":
          return this.openDeckCheck(deck);
        case "duplicate":
          return this.#duplicate(deck);
        case "delete":
          return this.#delete(deck.id);
      }
    };
    const sheet: DeckActionsSheetData = {
      from: screen.key,
      identityCardId: deck.identityCardId as string,
      ...(deck.identityPrinting !== undefined ? { identityPrinting: deck.identityPrinting as string } : {}),
      picture: deckPicture(this.st, deck.identityCardId as string, deck.identityPrinting),
      // Read on every draw of the sheet: a status the worker sends, or an unlock, while it is up shows at once.
      current: () => {
        const latest = this.deckFor(deckId);
        if (!latest) return null;
        const status = deckStatusOf(latest.option, artLanguageNow());
        return {
          title: cardTitleOf(latest.option),
          meta:
            (latest.offer
              ? communityMetaCandidates(latest.offer)
              : deckMetaCandidates(latest.option, currentPool())
            )[0] ?? "",
          status: {
            text: latest.offer ? communityStatusText(latest.offer) : status.text,
            problem: latest.offer ? latest.offer.lock !== null || !latest.option.legal : status.tone === "illegal",
          },
          actions: {
            option: latest.option,
            ...(latest.offer ? { community: { lock: latest.offer.lock, added: latest.offer.added } } : {}),
          },
        };
      },
      onAction,
    };
    screen.launch(SCENES.deckActions, sheet);
    if (screen.alive()) this.#sheet = sheet;
  }

  /** The options sheet redraws with this draw statuses (#958 review), a tick later, on a timer this visit owns. */
  refreshSheet(): void {
    const sheet = this.#sheet;
    if (!sheet || !this.screen.isActive(SCENES.deckActions)) return;
    this.host.later(() => (this.screen.getScene(SCENES.deckActions) as DeckActionsSheet | null)?.refreshFor(sheet));
  }
}
