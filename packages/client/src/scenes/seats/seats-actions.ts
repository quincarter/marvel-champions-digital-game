/**
 * What a press on Take your seats does: the `mc-seats` events its sections raise, as changes to the draft (`SeatsState`) and
 * the screen changes they cause. Nothing is decided here that the engine's seat options (`SeatsBook`) did not answer: a
 * pick is refused when the roster says the deck is blocked, a locked hero opens the unlock flow, and so on. The scene keeps
 * the parts that need the route, the focus and the leaving flag, and hands them over as `SeatsHost`; overlays open and the
 * screen leaves through its `ScreenHost`, which a routed page binds to its visit.
 */
import type { CardId, CoreAspect } from "@mc/content";
import { artLanguageNow } from "../../art/art-source.js";
import type { SeatsEvent, TinkererChoice } from "../../components/seats/seats.types.js";
import {
  sameAspects,
  tinkererDeck,
  tinkererRoll,
  type RandomSource,
  type TinkererAvoid,
} from "../../view/hero-random.js";
import { deckDisplayName } from "../../view/deck-names.js";
import { isCommunityDeckId } from "../../view/community-deck-id.js";
import { deckListGroupOf } from "../../view/deck-list-open.js";
import type { SeatOption } from "../../view/seats.js";
import type { DeckBuilderSceneData } from "../deck-builder.js";
import type { DecksSceneData } from "../decks/decks-state.js";
import type { SeatsData } from "../seats.js";
import { t } from "../../i18n/translate.js";
import { earnedPromoSets, unlocks } from "../../progression/progression.js";
import { appSession } from "../../session.js";
import { tableRulesOf } from "../../settings.js";
import { aspectTipContentOf } from "../../view/aspect-tip-model.js";
import { testedEntryOf } from "../../view/community-decks-model.js";
import { CHECKING_REASON, type DeckOption } from "../../view/deck-list-model.js";
import { reasonLabelOf } from "../../view/deck-status.js";
import { heroPromoShown, nextHeroArt } from "../../view/hero-art-choice.js";
import type { HeroDeckGroup } from "../../view/hero-deck-groups.js";
import type { ScreenHost } from "../../services/screen-host.js";
import { formFactorFor } from "../../view/layout.js";
import { recommendedStartsCollapsed, saveRecommendedCollapsed } from "../../view/seat-prefs.js";
import type { ActiveSeatRosterEntry } from "../../view/seat-slots.js";
import { seatToClear, steppedSeatIndex } from "../../view/seat-step.js";
import { testedCatalog } from "../../view/seatable-decks.js";
import { MAX_SEATS } from "../../view/seats-layout.js";
import {
  assignToActiveSeat,
  clearHeroFilter,
  clearSeat,
  setActiveSeat,
  setHeroFilter,
  usePreconstructedForAllSeats,
  type SetupDraft,
} from "../../view/setup-draft.js";
import { drillIntoPack, drillOut } from "../../view/shelf-drill.js";
import { saveShelfFolds, toggleShelfFold } from "../../view/shelf-folds.js";
import type { AspectLessonSceneData } from "../aspect-lesson.js";
import { SCENES } from "../keys.js";
import { openNameConflictSheet } from "../name-conflict.js";
import { unlockOrAsk } from "../unlock-confirm.js";
import { applyChip } from "./seats-filters-model.js";
import { deckLockOf, REC_SHELF_ID, tinkererAspectsInPool } from "./seats-book.js";
import { goToDeckCheckOrTableSetup, seatedDecksOf, unresolvedConflictsOf } from "./seats-flow.js";
import { shutTeam } from "./seats-cancel.js";
import { deckIdOfStop } from "./seats-order.js";
import type { SeatsState, TinkererSheetState } from "./seats-state.js";

/** What a pick did: seated the deck, opened its unlock, left it to the pool worker, or was refused and why. */
type PickOutcome =
  | { readonly kind: "seated" | "unlock" | "checking" }
  | { readonly kind: "blocked"; readonly option: DeckOption; readonly reason: string };

/** What the scene does that the presses need: redraw, leave, and the parts that hold the route. */
export interface SeatsHost {
  rebuild(): void;
  back(): void;
  goToTableSetup(): void;
  /** Marks the screen as leaving (later presses do nothing) and stops it redrawing on a resize. */
  leave(): void;
  toggleFilters(): void;
  focusSearchField(): void;
  /** The route's focused stop key, or null. */
  focusedKey(): string | null;
  /** The screen's size now, in CSS pixels. */
  size(): { readonly width: number; readonly height: number };
  /** What brings the player back to this screen as it is now (the draft, and where its own Back goes). */
  returnTrip(): SeatsData;
}

export class SeatsActions {
  constructor(
    private readonly screen: ScreenHost,
    private readonly st: SeatsState,
    private readonly host: SeatsHost,
  ) {}

  onSeats(detail: SeatsEvent): void {
    switch (detail.type) {
      case "seat":
        // Choosing the seat is what the open bubble was for: it shuts, and its avatar now wears the picking frame.
        shutTeam(this.st, this.host.focusedKey());
        this.set(setActiveSeat(this.st.draft, detail.index));
        return;
      case "clear":
        // The seat may have changed under a slow press: clear only the deck the ✕ named.
        if (this.st.draft.seats[detail.index] === detail.deckId) this.set(clearSeat(this.st.draft, detail.index));
        return;
      case "clear-seat":
        if (this.st.draft.seats.length > 1) this.set(clearSeat(this.st.draft, this.st.draft.activeSeatIndex));
        return;
      case "action":
        this.onAction(detail.action);
        return;
      case "search":
        this.set(setHeroFilter(this.st.draft, { ...this.st.draft.heroFilter, text: detail.text }), false);
        this.st.search.request(detail.text);
        return;
      case "toggle":
        if (detail.what === "search") this.#toggleSearch();
        else if (detail.what === "filters") this.host.toggleFilters();
        else if (detail.what === "team") this.toggleTeam();
        else {
          this.st.detailsOpen = !this.st.detailsOpen;
          this.host.rebuild();
        }
        return;
      case "chip":
        this.set(applyChip(this.st.draft, detail.id));
        return;
      case "chip-info": {
        const aspect = detail.id.startsWith("aspect:") ? (detail.id.slice("aspect:".length) as CoreAspect) : null;
        this.st.tipAspect = aspect === null || this.st.tipAspect === aspect ? null : aspect;
        this.host.rebuild();
        return;
      }
      case "tip-link":
        if (this.st.tipAspect && aspectTipContentOf(this.st.tipAspect))
          this.screen.launch(SCENES.aspectLesson, {
            aspect: this.st.tipAspect,
            backTo: "previous",
          } satisfies AspectLessonSceneData);
        return;
      case "shelf":
        if (detail.change === "all") {
          this.st.drill = drillIntoPack(detail.id);
          this.host.rebuild();
        } else if (detail.id === REC_SHELF_ID) this.#toggleRecommended();
        else {
          this.st.folded = toggleShelfFold(this.st.folded, detail.id);
          saveShelfFolds("seats", this.st.folded);
          this.host.rebuild();
        }
        return;
      case "hero":
        this.#onHero(detail.key, detail.via);
        return;
      case "deck": {
        this.st.decksKey = null;
        const options = this.st.book.deckOptions();
        const option = options.find((o) => (o.deck.id as string) === detail.deckId);
        if (option) this.#pickHero(option, this.st.book.activeRoster(options));
        else this.host.rebuild();
        return;
      }
      case "decks-close":
        this.st.decksKey = null;
        this.host.rebuild();
        return;
      case "tinkerer":
        this.onTinkerer(detail.choice);
        return;
    }
  }

  /**
   * The Tinkerer sheet (#1558): Create deck opens the builder on the rolled hero and aspects, Import deck the Decks screen's
   * import box; either comes back to this seat, the new deck seated once it is saved (`SeatsData.focusDeckId`). Use this
   * deck seats the player's deck the sheet named, Edit deck opens it in the builder (coming back the same way). Reroll
   * rolls again for the same seat, away from what the sheet showed.
   */
  onTinkerer(choice: TinkererChoice, random: RandomSource = Math.random): void {
    const sheet = this.st.tinkerer;
    this.st.tinkerer = null;
    if (choice === "close" || sheet === null) return this.host.rebuild();
    // Reroll moves away from what the sheet shows: the same hero and aspects come back only when nothing else is allowed.
    if (choice === "reroll") return this.#tinkererRoll(random, sheet);
    if (choice === "use") return this.seatArrived(sheet.deckId ?? "");
    const returnTo = { key: SCENES.seats, data: this.host.returnTrip() };
    if (choice === "edit") {
      const deck = this.st.book.deckOptions().find((o) => (o.deck.id as string) === sheet.deckId)?.deck;
      if (!deck) return this.host.rebuild();
      this.host.leave();
      return void this.screen.leave(SCENES.deckBuilder, { deck, returnTo } satisfies DeckBuilderSceneData);
    }
    this.host.leave();
    if (choice === "create")
      this.screen.leave(SCENES.deckBuilder, {
        start: { identityCardId: sheet.identityCardId, aspects: sheet.aspects },
        returnTo,
      } satisfies DeckBuilderSceneData);
    else this.screen.leave(SCENES.decks, { openImport: "marvelcdb", returnTo } satisfies DecksSceneData);
  }

  /**
   * A deck built or imported for this seat (the Tinkerer's way back), or the one its sheet offered: seated as a press on
   * it would seat it. One that can't take the seat raises the sheet with the reason, never a silent nothing.
   */
  seatArrived(deckId: string): void {
    const options = this.st.book.deckOptions();
    const option = options.find((o) => (o.deck.id as string) === deckId);
    if (!option) return this.host.rebuild();
    const outcome = this.#pickHero(option, this.st.book.activeRoster(options));
    if (outcome.kind !== "blocked") return;
    this.st.tinkerer = {
      kind: "arrived",
      identityCardId: outcome.option.deck.identityCardId as string,
      aspects: outcome.option.deck.aspects,
      deckId,
      deckName: deckDisplayName(outcome.option.deck),
      reason: reasonLabelOf(outcome.reason, artLanguageNow()),
      usable: outcome.option.seatable,
    };
    this.host.rebuild();
  }

  onAction(action: Extract<SeatsEvent, { type: "action" }>["action"]): void {
    switch (action) {
      case "back":
        this.host.back();
        return;
      case "play": {
        const options = this.st.book.deckOptions();
        if (this.st.book.tableLock(options) || this.st.draft.seats.length === 0) return;
        // A card that can't be played beside another seat's hero is answered first, in the sheet; Continue there plays.
        if (unresolvedConflictsOf(this.st.draft, options).length > 0) this.openConflictSheet();
        else this.host.goToTableSetup();
        return;
      }
      case "deck-check":
        if (this.st.draft.seats.length === 0) return;
        this.host.leave();
        goToDeckCheckOrTableSetup(this.screen, this.st.draft, this.st.book.deckOptions());
        return;
      case "random":
        this.#randomHero();
        return;
      case "game-art": {
        const { settings } = appSession();
        appSession().settings = {
          ...settings,
          heroArt: nextHeroArt(settings.heroArt, heroPromoShown(earnedPromoSets(), settings.promoArtOn)),
        };
        this.host.rebuild();
        return;
      }
      case "preconstructed":
        this.set(usePreconstructedForAllSeats(this.st.draft, this.st.book.deckOptions()));
        return;
      case "rec-toggle":
        this.#toggleRecommended();
        return;
      case "drill-back":
        this.drillOut();
        return;
      case "hero-clear":
        this.set(clearHeroFilter(this.st.draft));
        this.st.search.request("");
        return;
      case "conflict-notice":
        this.openConflictSheet();
        return;
    }
  }

  /** A hero tile: a press seats it (or opens its decks), a hold or the Inspect key inspects it. */
  #onHero(key: string, via: "press" | "inspect"): void {
    const deckId = deckIdOfStop(key);
    const options = this.st.book.deckOptions();
    const option = deckId === null ? undefined : options.find((o) => (o.deck.id as string) === deckId);
    if (!option) return;
    const active = this.st.book.activeRoster(options);
    if (via === "inspect") this.#inspectOption(option, active);
    else if (key.startsWith("hero-rec:")) this.#pickHero(option, active);
    else this.#onHeroTile(option, active);
  }

  /** A hero tile tapped: one matching deck seats as it always did; several open the deck submenu. */
  #onHeroTile(option: DeckOption, active: ReadonlyMap<string, ActiveSeatRosterEntry>): void {
    const group = this.st.book.groupOf(option);
    if (group && group.decks.length > 1) this.#openDeckSheet(group);
    else this.#pickHero(option, active);
  }

  #openDeckSheet(group: HeroDeckGroup<DeckOption>): void {
    this.st.decksKey = this.st.book.groupKeyOf(group.rep);
    this.host.rebuild();
  }

  /** Seats the deck, opens its unlock, or refuses it as the roster says; what happened, for a caller that explains it. */
  #pickHero(option: DeckOption, active: ReadonlyMap<string, ActiveSeatRosterEntry>): PickOutcome {
    // A deck the pool worker has not judged yet is judged now, so a quick tap seats it as it always did.
    if (option.checking) {
      this.st.book.judgeNow(option.deck);
      const options = this.st.book.deckOptions();
      const judged = options.find((o) => o.deck.id === option.deck.id);
      if (!judged || judged.checking) {
        this.host.rebuild();
        return { kind: "checking" };
      }
      return this.#pickHero(judged, this.st.book.activeRoster(options));
    }
    if (this.#offerUnlock(option)) return { kind: "unlock" };
    const blockedBy = active.get(option.deck.id as string)?.blockedBy;
    if (blockedBy) {
      this.host.rebuild();
      return { kind: "blocked", option, reason: blockedBy };
    }
    this.set(assignToActiveSeat(this.st.draft, option.deck.id as string));
    return { kind: "seated" };
  }

  /** A locked precon, tapped: offer to unlock it with champion points, and seat it once it is paid for. False when not locked. */
  #offerUnlock(option: DeckOption): boolean {
    if (!deckLockOf(option.deck)) return false;
    // A tested deck can also be shut by a card's wave, which champion points on its hero do not open: it stays blocked.
    if (testedEntryOf(option.deck, testedCatalog()) && !unlocks().heroLock(option.deck.identityCardId as string))
      return false;
    const deckId = option.deck.id as string;
    unlockOrAsk(this.screen, { kind: "hero", identityCardId: option.deck.identityCardId as string }, () => {
      if (this.screen.alive()) this.set(assignToActiveSeat(this.st.draft, deckId));
    });
    return true;
  }

  #inspectOption(option: DeckOption, active: ReadonlyMap<string, ActiveSeatRosterEntry>): void {
    const entry = active.get(option.deck.id as string);
    this.screen.launch(SCENES.inspect, {
      card: { cardId: option.deck.identityCardId as CardId, face: { kind: "hero" } },
      ...(entry?.blockedBy
        ? { note: reasonLabelOf(entry.blockedBy, artLanguageNow()) }
        : {
            choice: {
              optionId: option.deck.id as string,
              label: entry?.isActiveSeat
                ? t("seats.alreadyPick")
                : (this.st.book.groupOf(option)?.decks.length ?? 1) > 1
                  ? t("seats.pickDeck")
                  : t("seats.takeSeat"),
            },
          }),
    });
  }

  onInspectChoose(rowId: string): void {
    const options = this.st.book.deckOptions();
    const option = options.find((o) => (o.deck.id as string) === rowId);
    const group = option ? this.st.book.groupOf(option) : undefined;
    if (group && group.decks.length > 1) return this.#openDeckSheet(group);
    if (option && this.#offerUnlock(option)) return;
    if (option && !this.st.book.seating(options).get(rowId)?.blockedBy)
      this.set(assignToActiveSeat(this.st.draft, rowId));
  }

  /** A deck the pool worker is still judging counts as takeable for a draw (unless `skipped`); the one drawn is judged then. */
  #openWhileChecking(options: readonly DeckOption[], skipped: ReadonlySet<string>): ReadonlyMap<string, SeatOption> {
    return new Map(
      [...this.st.book.seating(options)].map(([id, seat]) => [
        id,
        seat.blockedBy === CHECKING_REASON && !skipped.has(id) ? { ...seat, blockedBy: null } : seat,
      ]),
    );
  }

  /**
   * Tinkerer (#1558): rolls a hero and a legal aspect combination for it, then seats one of the player's decks for exactly
   * that (a random one of several), or opens the sheet that says there is none and offers to build or import it.
   */
  #tinkererRoll(random: RandomSource, avoid: TinkererAvoid | null = null): void {
    const book = this.st.book;
    let options = book.deckOptions();
    const roll = tinkererRoll(
      book.tinkererCandidates(options, this.#openWhileChecking(options, new Set()), this.st.search.rankedFor),
      (id) => book.aspectCountOf(id),
      tinkererAspectsInPool(),
      this.st.draft.heroFilter.aspect ?? null,
      random,
      avoid,
    );
    if (roll === null) return this.host.rebuild();
    let matches = roll.deckIds;
    while (matches.length > 0) {
      const deckId = tinkererDeck(matches, random)!;
      const picked = options.find((o) => (o.deck.id as string) === deckId);
      if (picked?.checking) {
        book.judgeNow(picked.deck);
        options = book.deckOptions();
      }
      if (!book.seating(options).get(deckId)?.blockedBy) return this.set(assignToActiveSeat(this.st.draft, deckId));
      matches = matches.filter((id) => id !== deckId);
    }
    const rolled = { identityCardId: roll.identityCardId, aspects: roll.aspects, onlyRoll: roll.onlyChoice };
    this.st.tinkerer = this.#ownedFor(rolled) ?? { kind: "none", ...rolled };
    this.host.rebuild();
  }

  /**
   * The player's own deck for exactly this hero and these aspects that the roll could not seat (the roster's filters or
   * search hide it, it is locked, or it can't be played), so the sheet offers that deck rather than claim there is none
   * and let Create deck make a second copy. One that could take the seat is preferred. Null when there is none.
   */
  #ownedFor(rolled: {
    readonly identityCardId: string;
    readonly aspects: readonly CoreAspect[];
    readonly onlyRoll: boolean;
  }): TinkererSheetState | null {
    const book = this.st.book;
    // Only the player's own decks (built or imported, the Your decks list): a precon or a community deck the chips hide is
    // not "a deck you have", and Create deck / Import deck stay on offer.
    const mine = (options: readonly DeckOption[]): DeckOption[] =>
      options.filter(
        (o) =>
          deckListGroupOf(o.deck.source.kind === "precon", isCommunityDeckId(o.deck.id as string)) === "build" &&
          (o.deck.identityCardId as string) === rolled.identityCardId &&
          sameAspects(o.deck.aspects, rolled.aspects),
      );
    let options = book.deckOptions();
    const unjudged = mine(options).filter((o) => o.checking);
    for (const option of unjudged) book.judgeNow(option.deck);
    if (unjudged.length > 0) options = book.deckOptions();
    const owned = mine(options);
    const deck = owned.find((o) => o.seatable) ?? owned[0];
    if (!deck) return null;
    const blockedBy = book.seating(options).get(deck.deck.id as string)?.blockedBy ?? null;
    return {
      kind: "owned",
      ...rolled,
      deckId: deck.deck.id as string,
      deckName: deckDisplayName(deck.deck),
      reason: blockedBy === null ? null : reasonLabelOf(blockedBy, artLanguageNow()),
      usable: deck.seatable,
    };
  }

  /** Random (#911): seats a random hero in the active seat, from the heroes the roster lets the player take right now. */
  #randomHero(): void {
    if (appSession().settings.randomHeroFrom === "tinkerer") return this.#tinkererRoll(Math.random);
    const book = this.st.book;
    let options = book.deckOptions();
    // A deck the pool worker is still judging counts as takeable for the draw; the one drawn is judged now, and drawn
    // again if it turns out not to be.
    const skipped = new Set<string>();
    for (let tries = 0; tries < 8; tries += 1) {
      const open = this.#openWhileChecking(options, skipped);
      const pool = book.randomCandidates(options, open, this.st.search.rankedFor);
      const deckId = pool.length === 0 ? null : pool[Math.floor(Math.random() * pool.length)]!.deckId;
      if (deckId === null) return;
      const picked = options.find((o) => (o.deck.id as string) === deckId);
      if (!picked?.checking) return this.set(assignToActiveSeat(this.st.draft, deckId));
      book.judgeNow(picked.deck);
      options = book.deckOptions();
      if (!book.seating(options).get(deckId)?.blockedBy) return this.set(assignToActiveSeat(this.st.draft, deckId));
      skipped.add(deckId);
    }
    this.host.rebuild();
  }

  #toggleRecommended(): void {
    this.st.recCollapsed = !recommendedStartsCollapsed(this.st.recCollapsed, this.phone());
    saveRecommendedCollapsed(this.st.recCollapsed);
    this.host.rebuild();
  }

  phone(): boolean {
    const { width, height } = this.host.size();
    return formFactorFor(width, height) === "phone";
  }

  #toggleSearch(): void {
    this.st.searchOpen = !this.st.searchOpen;
    // Shutting the field also clears its text: a filter whose field you can no longer see must not keep hiding heroes.
    if (!this.st.searchOpen && this.st.draft.heroFilter.text) {
      this.st.draft = setHeroFilter(this.st.draft, { ...this.st.draft.heroFilter, text: "" });
      this.st.search.clear();
    }
    this.host.rebuild();
    if (this.st.searchOpen) void this.host.focusSearchField();
  }

  drillOut(): void {
    this.st.drill = drillOut();
    this.host.rebuild();
  }

  /** The wide team bubble opens to the seat cards or shuts back (#1096). */
  toggleTeam(): void {
    if (this.st.teamOpen) shutTeam(this.st, this.host.focusedKey());
    else this.st.teamOpen = true;
    this.host.rebuild();
  }

  set(draft: SetupDraft, rebuild = true): void {
    // The fourth hero seated leaves nothing to edit but the heroes themselves: the bubble shuts.
    if (draft.seats.length >= MAX_SEATS && this.st.draft.seats.length < MAX_SEATS)
      shutTeam(this.st, this.host.focusedKey());
    this.st.draft = draft;
    if (rebuild) this.host.rebuild();
  }

  openConflictSheet(): void {
    openNameConflictSheet(this.screen, {
      decks: seatedDecksOf(this.st.draft, this.st.book.deckOptions(), false),
      swaps: this.st.draft.deckSwaps,
      kept: this.st.draft.keptConflicts,
      tableRules: tableRulesOf(appSession().settings),
      continueLabel: t("seats.play"),
      onChange: (deckSwaps, keptConflicts) => this.set({ ...this.st.draft, deckSwaps, keptConflicts }),
      onContinue: () => this.host.goToTableSetup(),
    });
  }

  /** LB / RB: the seat being edited steps to the previous or next one; the hero list then fills that seat. */
  stepSeat(direction: 1 | -1): void {
    const next = steppedSeatIndex(this.st.draft, direction, MAX_SEATS);
    if (next !== this.st.draft.activeSeatIndex) this.set(setActiveSeat(this.st.draft, next));
  }

  /** X: clears the focused seat tile's seat (or the active seat), the same as its clear control; the last hero stays. */
  clearSeatByPad(focused: string | null): void {
    const index = seatToClear(this.st.draft, focused);
    if (index !== null) this.set(clearSeat(this.st.draft, index));
  }
}
