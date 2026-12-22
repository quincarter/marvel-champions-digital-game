/**
 * The host's Start, the Competitive start, an Epic table's start and the guest's open-game flows. Each decides, calls the
 * room, and either says what stopped it (the footer, the start result in the seats panel) or leaves for the next screen.
 */
import { introPictureFor } from "../../art/intro-picture.js";
import { introArtFor, ART_CATALOG } from "../../art/scenario-art.js";
import { scenarioIntroFor } from "../../campaign/scenario-intros.js";
import { currentScenarios } from "../../content/pool.js";
import { t } from "../../i18n/translate.js";
import { EPIC_SCENARIO_ID, epicTableBase } from "../../view/epic-table-config.js";
import { expertOn } from "../../view/competitive-lobby-model.js";
import { epicRetryDelay, epicRetryNow, epicStartFailed, shouldAttemptEpicStart } from "../../view/epic-start-retry.js";
import { localHeroName } from "../../view/deck-names.js";
import { setSeatNote } from "../../view/room-seat-note.js";
import { deckKeyOf, seatNameOf, startResultText, startResultWords, wordsText } from "../../view/room-lobby-model.js";
import { roomDraft } from "../../view/room-table-setup.js";
import { lobbyOpensGame } from "../../view/room-game-over.js";
import {
  startEpicGame,
  startEpicTableRoomGame,
  startCompetitive,
  startRoomGame,
  watchTable,
} from "../../platform/room.js";
import {
  activeSeat,
  enterSeatGame,
  leaveSeatGame,
  playRoomGame,
  SeatEntryAbandoned,
} from "../../platform/seat-play.js";
import { tableRulesOf } from "../../settings.js";
import { appSession } from "../../session.js";
import type { ScreenHost } from "../../services/screen-host.js";
import { introReplay } from "../replay-entry.js";
import { SCENES } from "../keys.js";
import type { ScenarioIntroData } from "../scenario-intro.js";
import type { CampaignBriefingData, CampaignOpenerData } from "../campaign/routes.js";
import { packScenarioOpenerIn } from "../../campaign/pack-campaigns.js";
import { loadedPacks } from "../../packs/pack-registry.js";
import { recordCall } from "./lobby-api.js";
import { loadCampaignBinding } from "./lobby-campaign-binding.js";
import type { LobbyTable } from "./lobby-table.js";
import type { LobbyHost } from "./lobby-state.js";

/**
 * Epic starts this device acts on (a table host starts its table once per start), kept across lobby visits. A start id
 * is claimed while an attempt is in flight, by a token only that attempt holds, so a second visit never deals the same
 * table twice and a late result can release only its own claim. The id is marked done only after a start that dealt
 * the game; a failed attempt releases its claim whether or not its visit is still up, so a later visit can retry. The
 * lobby up now follows each release (`onSettle`): a visit that skipped a start another (gone) visit held tries it itself
 * once that attempt fails, with no other room change needed (#1106 review).
 */
export const epicStarts = {
  inFlight: new Map<string, symbol>(),
  done: new Set<string>(),
  listeners: new Set<(id: string, started: boolean) => void>(),
  /** A token for `id`, or null while another attempt holds it or the start is done. */
  claim(id: string): symbol | null {
    if (this.done.has(id) || this.inFlight.has(id)) return null;
    const token = Symbol(id);
    this.inFlight.set(id, token);
    return token;
  },
  /** Ends `token`'s claim on `id` (a stale token does nothing); `started` marks the start done. */
  settle(id: string, token: symbol, started: boolean): void {
    const held = this.inFlight.get(id) === token;
    if (held) this.inFlight.delete(id);
    if (started) this.done.add(id);
    if (!held) return;
    // Told after the settling attempt's own bookkeeping (a microtask later), so its visit's `starting` and retry wait are
    // already in place when a listener asks whether to try.
    for (const listener of [...this.listeners]) queueMicrotask(() => listener(id, started));
  },
  /** Calls `listener` after each claim is released; returns the unsubscribe. */
  onSettle(listener: (id: string, started: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  },
  reset(): void {
    this.inFlight.clear();
    this.done.clear();
  },
};

export interface LobbyFlowDeps extends LobbyHost {
  readonly host: ScreenHost;
  readonly table: LobbyTable;
}

export class LobbyFlows {
  readonly #d: LobbyFlowDeps;

  constructor(deps: LobbyFlowDeps) {
    this.#d = deps;
  }

  async start(): Promise<void> {
    const { st, table } = this.#d;
    if (st.starting) return;
    st.startResult = null;
    const block = table.startWords();
    if (block) {
      this.#d.say(wordsText(block));
      this.#d.redraw();
      return;
    }
    // A campaign room's Start is "Open the Briefing": the run's own screen composes the issue and starts it for the room.
    const campaign = st.room.settings?.campaign;
    if (campaign) {
      if (st.preview) recordCall(`openBriefing(${campaign.runId})`);
      else {
        // The Briefing reads the room binding from this module: a host who rejoined after a reload has not loaded it yet.
        try {
          await loadCampaignBinding();
        } catch {
          if (this.#d.alive()) {
            this.#d.say(t("room.campaign.fail.lobby"));
            this.#d.redraw();
          }
          return;
        }
        if (!this.#d.alive()) return;
        this.#d.host.leave(SCENES.campaignBriefing, { runId: campaign.runId } satisfies CampaignBriefingData);
      }
      return;
    }
    if (st.room.epic) {
      if (st.preview) recordCall("startEpicGame()");
      else startEpicGame();
      return;
    }
    if (st.room.competitive) return this.#startCompetitive();
    const base = table.base();
    if (!base) return;
    st.starting = true;
    this.#d.redraw();
    // The decks the seats hold are fetched, judged and dealt by `startRoomGame`; it says what stopped it, if anything.
    const keys = new Map(st.room.seats.map((seat) => [seat.id, deckKeyOf(seat.deck)] as const));
    const result = await startRoomGame(base);
    if (!this.#d.alive()) return;
    if (!result.ok) {
      st.starting = false;
      st.refused =
        result.reason === "decks"
          ? result.refused.map((r) => ({
              seat: r.seat,
              code: r.code,
              reason: r.reason,
              deckKey: keys.get(r.seat) ?? "",
            }))
          : [];
      st.startResult = startResultWords(result, st.room);
      if (st.startResult) st.tab = "seats";
      this.#d.redraw();
      return;
    }
    // As Table setup does: a scenario with a one-off intro and its artboard reads that first.
    const scenarioId = roomDraft()?.scenarioId;
    const intro = scenarioId ? scenarioIntroFor(scenarioId) : null;
    if (scenarioId && intro && introArtFor(ART_CATALOG, scenarioId) && introPictureFor(intro)) {
      this.#d.host.leave(SCENES.scenarioIntro, { scenarioId } satisfies ScenarioIntroData);
      return;
    }
    // And a pack scenario an installed pack campaign tells as an issue reads that issue's comic pages first (#1276).
    const opener = scenarioId ? packScenarioOpenerIn(loadedPacks(), scenarioId) : undefined;
    if (opener) {
      this.#d.host.leave(SCENES.campaignOpener, {
        ...opener,
        returnTo: { key: SCENES.setupDeal },
        installedStory: true,
      } satisfies CampaignOpenerData);
      return;
    }
    this.#d.host.leave(SCENES.setupDeal);
  }

  /**
   * Competitive: the host's device deals each seat's own deck through the same check as any room (a refusal is told to
   * that seat's holder alone), then builds the two-team game from both sealed scenarios (#883).
   */
  async #startCompetitive(): Promise<void> {
    const { st } = this.#d;
    if (st.preview) {
      recordCall("startCompetitive()");
      return;
    }
    st.starting = true;
    this.#d.redraw();
    const keys = new Map(st.room.seats.map((seat) => [seat.id, deckKeyOf(seat.deck)] as const));
    let failure: string | null = null;
    try {
      const result = await startCompetitive({ seed: Math.floor(Math.random() * 2 ** 31), expert: expertOn(st.room) });
      if (!result.ok) {
        if (result.reason === "room") {
          st.refused =
            result.result.reason === "decks"
              ? result.result.refused.map((r) => ({
                  seat: r.seat,
                  code: r.code,
                  reason: r.reason,
                  deckKey: keys.get(r.seat) ?? "",
                }))
              : [];
          st.startResult = startResultWords(result.result, st.room);
          if (st.startResult) st.tab = "seats";
          failure = "";
        } else failure = result.reason;
      }
    } catch (cause) {
      failure = cause instanceof Error ? cause.message : String(cause);
    }
    if (!this.#d.alive()) return;
    const { store } = appSession();
    if (failure === null && store.state.status === "failed") failure = store.state.error ?? t("room.refusal.generic");
    if (failure !== null) {
      st.starting = false;
      if (failure !== "") this.#d.say(t("comp.start.failed", { why: failure }));
      this.#d.redraw();
      return;
    }
    this.#d.host.leave(SCENES.setupDeal);
  }

  /** A guest's wait before the next try at opening the room's game. */
  #retryOpenLater(): void {
    const { st } = this.#d;
    st.openAfter = this.#d.now() + st.openBackoff;
    this.#d.later(st.openBackoff + 50, () => {
      if (this.#d.alive() && lobbyOpensGame(st.room) && !st.opening) void this.openGame();
    });
    st.openBackoff = Math.min(st.openBackoff * 2, 30_000);
  }

  /**
   * A guest, once the host has started: a seat that may act opens the real board and plays from this device (#881);
   * a guest with none (a watcher, or only mismatched or taken-over seats) opens the room's game as a watch, as before.
   */
  async openGame(): Promise<void> {
    const { st } = this.#d;
    st.opening = true;
    this.#d.say(t("room.opening"));
    this.#d.redraw();
    const result = await playRoomGame();
    if (!this.#d.alive()) {
      if (result.ok) result.host.dispose();
      return;
    }
    if (!result.ok) {
      st.opening = false;
      // Back off rather than ask again on every lobby update, and try once more when the wait is over.
      this.#retryOpenLater();
      this.#d.say(t(result.message));
      this.#d.redraw();
      return;
    }
    if (result.kind === "seat") {
      let store;
      try {
        // The entry is owned by this lobby: leaving it (the visit's signal, or `alive` read false once the store opens)
        // puts away the seat THIS attempt installed, never a newer attempt's, and nothing navigates.
        store = await enterSeatGame(result.host, undefined, undefined, {
          ...(this.#d.signal ? { signal: this.#d.signal } : {}),
          isCurrent: () => this.#d.alive(),
        });
        if (!this.#d.alive()) {
          if (activeSeat() === result.host) leaveSeatGame();
          return;
        }
      } catch (cause) {
        // Given up (the player left, or a later attempt replaced this seat): that one says what happens next.
        if (cause instanceof SeatEntryAbandoned || !this.#d.alive()) return;
        // enterSeatGame closed the seat; back off the way a failed watch does and try again when the wait is over.
        st.opening = false;
        this.#retryOpenLater();
        this.#d.say(t("watch.link.gone"));
        this.#d.redraw();
        return;
      }
      // The same rule as the host's Start, Title's Resume and the Briefing: a game still in setup opens on the Setup
      // deal scene (so a guest who joins or reconnects mid-mulligan sees "Setting up the table"), else the board.
      this.#d.host.leave(store.state.game?.step.phase === "setup" ? SCENES.setupDeal : SCENES.board, {});
      return;
    }
    const labels = st.room.mySeats.map((id) => {
      const index = st.room.seats.findIndex((seat) => seat.id === id);
      const seat = st.room.seats[index];
      return (
        (seat?.deck ? localHeroName(seat.deck.hero, seat.deck.heroName) : null) ?? (seat ? seatNameOf(seat, index) : id)
      );
    });
    setSeatNote(
      labels.length === 0
        ? null
        : t(labels.length === 1 ? "room.watch.yourHero" : "room.watch.yourHeroes", { names: labels.join(", ") }),
      result.host,
    );
    let accepted: boolean;
    try {
      accepted = await introReplay(this.#d.host, result.host, SCENES.title);
    } catch {
      st.opening = false;
      setSeatNote(null);
      this.#d.say(t("watch.link.gone"));
      this.#d.redraw();
      return;
    }
    // The hand-over was refused (a competing transition, or the lobby left): `introReplay` closed the replay. A lobby still
    // up stops saying it is opening and tries again once the wait is over, as a failed watch does.
    if (!accepted && this.#d.alive()) {
      st.opening = false;
      setSeatNote(null);
      this.#retryOpenLater();
      this.#d.say("");
      this.#d.redraw();
    }
  }

  /**
   * A table host, once the organizer has started: deals this table's game from its seats' decks (fetched from the room
   * and judged on this device, the same path as a standard room's Start) and starts it, once per start (`epicStarted`).
   */
  async maybeStartTable(): Promise<void> {
    const { st } = this.#d;
    // A retry that fires after the page is gone must never start a table from a dead screen.
    if (!this.#d.alive()) return;
    const epic = st.room.epic;
    if (st.preview || !epic?.start || !epic.hostsTable) return;
    const startId = epic.start.id;
    if (epicStarts.done.has(startId) || epicStarts.inFlight.has(startId) || st.starting) return;
    const table = epic.tables.find((x) => x.id === epic.hostsTable);
    if (!table) return;
    // After a failed try, ask again once the lobby's revision moves (any stored change, a deck swap included), or on
    // the bounded backoff for a transient failure (`view/epic-start-retry.ts`).
    const rev = st.room.rev;
    if (!shouldAttemptEpicStart(st.epicRetry, epic.start.id, rev, this.#d.now())) return;
    const rules = st.room.settings?.tableRules;
    const base = epicTableBase({
      seats: table.seats.length,
      difficulty: table.difficulty,
      scenario: currentScenarios().find((s) => (s.id as string) === EPIC_SCENARIO_ID),
      ...(rules?.sameNameHeroAllyConflict === true
        ? { tableRules: tableRulesOf({ sameNameHeroAllyConflict: true }) }
        : {}),
    });
    const token = epicStarts.claim(startId);
    if (!token) return;
    st.starting = true;
    this.#d.redraw();
    let result: Awaited<ReturnType<typeof startEpicTableRoomGame>>;
    try {
      result = await startEpicTableRoomGame(base, table.seats);
    } catch (cause) {
      epicStarts.settle(startId, token, false);
      st.starting = false;
      throw cause;
    }
    // Settled before the liveness check: a failure after the player left must not leave the id claimed for good, nor
    // the room's lobby state (`st` outlives the visit) marked as starting.
    epicStarts.settle(startId, token, result.ok);
    if (!this.#d.alive()) {
      if (!result.ok) st.starting = false;
      return;
    }
    if (!result.ok) {
      st.starting = false;
      // Decks turned down were told to their holders by the room; the table host reads them here. A table that could not
      // start because a deck is missing is tried again when the decks change (its claim was released above).
      st.epicRetry = epicStartFailed(st.epicRetry, startId, rev, result.reason, this.#d.now());
      const wait = epicRetryDelay(st.epicRetry, this.#d.now());
      if (wait !== null) this.#d.later(wait + 50, () => void this.maybeStartTable());
      const view = startResultWords(result, st.room);
      this.#d.say(t("epic.table.startFailed", { why: view ? startResultText(view) : t("room.refusal.generic") }));
      this.#d.redraw();
      return;
    }
    this.#d.host.leave(SCENES.setupDeal);
  }

  /**
   * Follows the device's Epic start claims for this lobby's visit: when an attempt this lobby skipped (another visit held
   * it) fails, this lobby asks again itself. A dealt start, or a lobby that is gone, does nothing. Returns the unsubscribe,
   * which the visit's teardown runs.
   */
  followEpicStarts(): () => void {
    return epicStarts.onSettle((id, started) => {
      if (started || !this.#d.alive() || this.#d.st.room.epic?.start?.id !== id) return;
      void this.maybeStartTable();
    });
  }

  /** The table host's Retry: asks again now. */
  retryTableStart(): void {
    const { st } = this.#d;
    if (st.epicRetry) st.epicRetry = epicRetryNow(st.epicRetry);
    void this.maybeStartTable();
  }

  async watchTableFromLobby(table: string): Promise<void> {
    const result = await watchTable(table);
    if (!this.#d.alive()) {
      if (result.ok) result.host.dispose();
      return;
    }
    if (!result.ok) {
      this.#d.say(t(result.message));
      this.#d.redraw();
      return;
    }
    try {
      await introReplay(this.#d.host, result.host, SCENES.roomLobby);
    } catch {
      this.#d.say(t("watch.link.gone"));
      this.#d.redraw();
    }
  }
}
