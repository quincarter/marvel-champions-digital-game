/**
 * Folding a finished campaign game back into the log (docs/campaign-mode-design.md §7), as the Aftermath screen drives it.
 *
 * Entered straight from Game over ("Continue the campaign ▸"): the store's current game is still the one that just ended, so `load`
 * reads its outcome and saves it, then drives `campaignService().fold` to completion. A **loss** folds with no questions and leaves
 * for Rewind. A **win** may ask one or more victory choices (`view/campaign-aftermath-model.ts`): the runner asks one seat at a time,
 * but the screen shows every seat's column at once, lets the player make every seat's pick locally, and only sends real answers to
 * the engine on commit, each one checked against what the engine actually offers before it is sent.
 *
 * **A known simplification.** The design's tile shows the "LOGGED · 3 DELAY COUNTERS" tag while a choice is pending, but that number
 * only exists once the whole victory list has resolved (`CampaignHistoryEntry.steps`), which the runner does not expose mid-fold.
 * Reading it early would mean re-deriving a `record` write from the finished game ourselves, the "client computes state" mistake. So
 * the tag appears only once the fold has nothing left to ask.
 *
 * **Visit-scoped.** Every step is a `host.load` (the newest of its key wins, a visit that ended reads nothing), and each side effect
 * (resuming the finished game into the shared store, saving it, folding it) is checked against the request's own signal first: a
 * visit that has ended changes nothing shared. A failure leaves an error with Retry, never a screen that waits for nothing.
 *
 * **A fold is committed once.** When a fold is done its record is adopted at once, and the hand-over that follows (Rewind, the
 * Finale) is awaited: if it is refused the screen says so and Retry only tries the hand-over again, never the fold.
 */
import type { CardId } from "@mc/content";
import type { CampaignChoiceAnswer, CampaignPendingChoice } from "@mc/engine";
import type { BetweenSession, BetweenSessionStep, BetweenSessionView } from "../../../campaign/between-session.js";
import { isAttemptGame, unfoldedGameOf } from "../../../campaign/unfolded-game.js";
import { issueStoryFor, storyFor } from "../../../campaign/story.js";
import { campaignCardsById } from "../../../content/campaign-pool.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { t } from "../../../i18n/translate.js";
import { appSession, campaignService } from "../../../session.js";
import {
  advanceAftermathGroup,
  answerFor,
  answerForPending,
  continuesGroup,
  decideForSeat,
  offersAnswer,
  postFoldDestination,
  readyToCommit,
  startAftermathGroup,
  aftermathOptionOf,
  type AftermathChoiceGroup,
} from "../../../view/campaign-aftermath-model.js";
import { resolveComicBeats } from "../../../view/comic-reader-model.js";
import { cardDisplayName } from "../../../view/hero-names.js";
import { SCENES } from "../../keys.js";
import type { CampaignScreenHost } from "../shared/campaign-screen-host.js";
import { aftermathRecapOf } from "./recap.js";
import type { AftermathState } from "./state.js";

const heroNameOfCard = (id: string): string | undefined => {
  const card = campaignCardsById().get(id);
  return card ? cardDisplayName(card) : undefined;
};

type ScreenKey = (typeof SCENES)[keyof typeof SCENES];

/** A request that was superseded or whose visit ended: it throws this at its next check and `host.load` reports it as stale. */
class Superseded extends Error {}

export interface AftermathFlowHost {
  readonly load: CampaignScreenHost<"mc-aftermath-page">["load"];
  /** The visit's hand-over to another screen: whether it was accepted. */
  readonly go: (key: ScreenKey, data?: object) => Promise<boolean>;
}

/** How a run of the fold ended: "ok" it advanced or committed, "error" it failed (the error screen is up), "stale" the visit moved on. */
export type RunOutcome = "ok" | "error" | "stale";

export class AftermathFlow {
  constructor(
    private readonly state: AftermathState,
    private readonly draw: () => void,
    private readonly host: AftermathFlowHost,
  ) {}

  // ----- The room seam (docs/online-campaigns.md section 5.6 task 3): a room-bound run's host driver watches the fold's open
  // question and feeds a guest's validated answer back in. Nothing here runs unless a driver subscribes.
  #pending: CampaignPendingChoice | null = null;
  #step: BetweenSessionStep = "aftermath";
  #listeners = new Set<(view: BetweenSessionView) => void>();
  #answering = false;
  #answerRefusal: string | null = null;

  #viewOf = (): BetweenSessionView => ({ step: this.#step, pending: this.#pending, record: this.state.record });

  /** Records what the fold is blocked on (null: nothing) and tells the room driver, if one is listening. */
  #setView(step: BetweenSessionStep, pending: CampaignPendingChoice | null): void {
    this.#step = step;
    this.#pending = pending;
    if (this.#listeners.size === 0) return;
    const view = this.#viewOf();
    for (const listener of [...this.#listeners]) listener(view);
  }

  /** The between-scenarios session a room's host driver attaches to. */
  betweenSession(): BetweenSession {
    return {
      runId: this.state.data.runId,
      view: this.#viewOf,
      onChange: (listener) => {
        this.#listeners.add(listener);
        return () => void this.#listeners.delete(listener);
      },
      adoptRecord: (record) => {
        const held = this.state.record;
        if (held && held.id === record.id && (record.revision ?? 0) >= (held.revision ?? 0)) this.state.record = record;
      },
      answer: (answer) => this.#answerFromRoom(answer),
      answerRefusal: () => this.#answerRefusal,
    };
  }

  /** The host is leaving the Aftermath (any exit): guests are told the between steps are done. */
  finishBetween(): void {
    this.#setView("done", null);
  }

  /**
   * A guest's answer, already checked by the host driver, goes in as if it were picked here: the seat's decision is shown on
   * the host's own columns and the fold is asked again with it. Refused (false) when it is not an answer to the question the
   * fold is blocked on or another call is running; the engine's own check (`offersAnswer`) is repeated first.
   */
  async #answerFromRoom(answer: CampaignChoiceAnswer): Promise<boolean> {
    const state = this.state;
    const pending = this.#pending;
    // Each answer starts with no reason held over from an earlier one: a later refusal for another cause never reports it.
    this.#answerRefusal = null;
    if (!pending || this.#answering || state.busy || state.exit || !state.record || !state.saved) return false;
    if (
      answer.instructionId !== pending.instructionId ||
      answer.slot !== pending.slot ||
      answer.seatNumber !== pending.seatNumber ||
      !offersAnswer(pending, answer)
    ) {
      return false;
    }
    this.#answering = true;
    // What the guest's answer replaces, kept so a fold that fails can put the question back for a retry.
    const before = { group: state.group, answers: state.answers, phase: state.phase };
    try {
      const { group } = state;
      if (group && continuesGroup(group, pending) && answer.seatNumber !== null) {
        const first = answer.picked[0];
        state.group = decideForSeat(
          group,
          answer.seatNumber,
          first === undefined ? { kind: "declined" } : { kind: "picked", cardId: first as CardId },
        );
      }
      state.answers = [...state.answers, answer];
      this.#pending = null;
      // The fold is in flight: the host's own Confirm waits, as it does for its own commit (never a second answer for the next seat).
      state.busy = true;
      this.draw();
      const outcome = await this.advance();
      if (outcome !== "error") return outcome === "ok";
      // The fold failed: the guest is told so (never "accepted"), and the question is back as it was, so the same answer
      // can be sent again. The host's own screen shows nothing of it (no error screen, no note): it goes on showing the open
      // question, which is still what the table is waiting on.
      state.group = before.group;
      state.answers = before.answers;
      state.phase = before.phase;
      state.error = null;
      state.busy = false;
      this.#answerRefusal = t("aftermath.room.foldFailed");
      this.#setView("aftermath", pending);
      this.draw();
      return false;
    } finally {
      this.#answering = false;
    }
  }

  /** The game being folded was adjusted by hand or undone past a reveal (issue #791): the run stops earning rewards. */
  #adjusted(): boolean {
    return appSession().store.state.adjusted === true;
  }

  #optionOf = (cardId: CardId) => aftermathOptionOf(cardId, campaignCardsById());

  /** Runs `work` as the newest request of `key`; `done` only for it while the visit is open; a failure shows Retry. */
  async #run<T>(
    key: string,
    work: (alive: () => void, signal: AbortSignal) => Promise<T>,
    done: (value: T) => void | Promise<void>,
  ): Promise<RunOutcome> {
    const outcome = await this.host.load(key, (signal) =>
      work(() => {
        if (signal.aborted) throw new Superseded();
      }, signal),
    );
    if (outcome.status === "stale") return "stale";
    if (outcome.status === "error") {
      this.state.busy = false;
      this.state.phase = "error";
      this.state.error = outcome.error instanceof Error ? outcome.error.message : String(outcome.error);
      this.draw();
      return "error";
    }
    await done(outcome.value);
    return "ok";
  }

  /** Loads the run and the finished game, folds a loss at once, and opens a win's first question. */
  async load(): Promise<void> {
    const state = this.state;
    state.phase = "loading";
    state.error = null;
    this.draw();
    await this.#run(
      "fold",
      async (check, signal) => {
        const service = campaignService();
        const record = await service.load(state.data.runId);
        check();
        if (!record) return { kind: "gone" as const };
        if (!record.attempt) return { kind: "unfolded" as const, record };
        const { store } = appSession();
        // Only the game this issue was dealt as is its result (#451). Anything else on the table (an earlier game of an issue being
        // retried, or none) is never scored: the issue's own finished game is picked up if there is one, else the Briefing opens it.
        if (!store.state.game?.outcome || !isAttemptGame(record, store.state.config)) {
          const saves = await store.listSaves();
          check();
          const own = unfoldedGameOf(record, saves);
          if (own) {
            // The store opens games one at a time and skips an open whose visit ended before it began: a late resume can never
            // replace a newer game (`SessionStore.#begin`).
            const opened = await store.resume(own.id, { signal });
            check();
            // False: a newer open took the session first, so the game on it is not this issue's to score (#1106 review). The
            // page shows Try again rather than reading or folding another request's game.
            if (!opened) throw new Error(t("aftermath.error"));
          }
          if (!store.state.game?.outcome || !isAttemptGame(record, store.state.config)) {
            return { kind: "briefing" as const, record };
          }
        }
        const won = store.state.game?.outcome?.result === "win";
        const saved = await store.save();
        check();
        // The finished game itself: `latestSave` names only an active game, never this one, which has its result.
        const gameId = unfoldedGameOf(record, await store.listSaves())?.id ?? null;
        check();
        if (!won) {
          // A loss folds with no question: the completed record is the result, committed once.
          const result = await service.fold(record, saved, [], gameId, this.#adjusted());
          check();
          if (result.kind !== "done") {
            // MC10 never asks a defeat question; another box that did would need its own screen, not a silent guess.
            throw new Error("This box's loss asks a question this screen doesn't know how to show yet.");
          }
          return { kind: "lost" as const, record: result.record, saved, gameId };
        }
        return { kind: "won" as const, record, saved, gameId };
      },
      async (loaded) => {
        if (loaded.kind === "gone") return void (await this.#exit(SCENES.campaignSaga));
        if (loaded.kind === "unfolded") {
          // Nothing to fold (a stale or repeated visit): land somewhere that still makes sense of the record.
          const { record } = loaded;
          return void (await (record.status === "won"
            ? this.#exit(SCENES.campaignFinale, { runId: record.id })
            : this.#exit(SCENES.campaignRun, { runId: record.id })));
        }
        if (loaded.kind === "briefing") {
          return void (await this.#exit(SCENES.campaignBriefing, { runId: loaded.record.id }));
        }
        const { record } = loaded;
        state.record = record;
        state.nodeId = loaded.kind === "lost" ? state.nodeId : record.attempt!.nodeId;
        if (loaded.kind === "won" || state.nodeId === null) state.nodeId = record.attempt?.nodeId ?? state.nodeId;
        state.seats = record.seats.map((seat) => ({
          seatNumber: seat.seatNumber,
          heroName: heroNameOfCard(seat.identityCardId as string) ?? `Seat ${seat.seatNumber}`,
        }));
        state.saved = loaded.saved;
        state.gameId = loaded.gameId;
        if (loaded.kind === "lost") {
          // The fold is committed: adopt the completed record, and only the hand-over can be retried.
          const nodeId = (loaded.record.history.at(-1)?.nodeId as string | undefined) ?? state.nodeId;
          state.record = loaded.record;
          return void (await this.#exit(SCENES.campaignRewind, { runId: loaded.record.id, nodeId, fresh: true }));
        }
        await this.advance();
      },
    );
  }

  /**
   * Hands over to another screen. A refused hand-over gives the screen back saying so; the destination is kept so that Retry only
   * asks the hand-over again, never the fold that is already committed.
   */
  async #exit(key: ScreenKey, data?: object): Promise<void> {
    const state = this.state;
    state.exit = { key, ...(data ? { data } : {}) };
    state.busy = false;
    const went = await this.host.go(key, data);
    if (went) return;
    state.phase = "error";
    state.error = "The hand-over to the next screen did not go through.";
    this.draw();
  }

  /** Retry after a failure: only the hand-over if the fold is already committed, else where the fold stopped. */
  retry(): Promise<void> {
    const exit = this.state.exit;
    if (exit) return this.#exit(exit.key as ScreenKey, exit.data);
    return (this.state.record && this.state.saved ? this.advance() : this.load()).then(() => undefined);
  }

  /** `startAftermathGroup`, plus resetting the picker's own search and filter: a fresh group starts with none carried over. */
  #startGroup(pending: Parameters<typeof startAftermathGroup>[0]): AftermathChoiceGroup {
    this.resetPicker();
    return startAftermathGroup(pending, this.state.seats, this.#optionOf);
  }

  resetPicker(): void {
    this.state.search.reset();
    this.state.pickerAspect = null;
  }

  /** Calls `fold` with the answers accumulated so far and updates the phase from what comes back. */
  advance(): Promise<RunOutcome> {
    const state = this.state;
    const { record, saved } = state;
    if (!record || !saved || state.exit) return Promise.resolve("stale");
    state.phase = state.group ? state.phase : "loading";
    state.error = null;
    return this.#run(
      "fold",
      async (check) => {
        check();
        const result = await campaignService().fold(record, saved, state.answers, state.gameId, this.#adjusted());
        check();
        return result;
      },
      async (result) => {
        state.busy = false;
        if (result.kind === "done") return this.#onFolded(result.record);
        const pending = result.choice;
        this.#setView("aftermath", pending);
        if (state.group && continuesGroup(state.group, pending)) {
          const lastConfirmed = state.answers.at(-1)?.seatNumber ?? state.group.currentSeatNumber;
          state.group = advanceAftermathGroup(state.group, lastConfirmed, pending, this.#optionOf) ?? state.group;
        } else {
          state.group = this.#startGroup(pending);
        }
        state.phase = "group";
        this.draw();
      },
    );
  }

  /** The fold is done: its record is the state at once; a Finale or lost-campaign hand-over is awaited and retried alone. */
  async #onFolded(record: CampaignRecord): Promise<void> {
    const state = this.state;
    state.record = record;
    this.#pending = null;
    const nodeId = state.nodeId;
    const pages = storyFor(record.campaignId as string)?.pages;
    const story = nodeId ? issueStoryFor(record.campaignId as string, nodeId) : null;
    const comicSteps = story?.aftermathBeats && pages ? resolveComicBeats(pages, story.aftermathBeats) : [];
    const destination = postFoldDestination(record.status, comicSteps.length > 0);
    if (destination === "finale") return this.#exit(SCENES.campaignFinale, { runId: record.id });
    if (destination === "campaignLost" && nodeId) {
      // A win that still loses the campaign (MC45 p. 20): the Rewind screen's campaign-lost variant, no retry offered.
      return this.#exit(SCENES.campaignRewind, { runId: record.id, nodeId, fresh: true });
    }
    // `group` is left as-is on purpose: by the time a commit loop reaches "done", every seat in it is already confirmed, which is
    // exactly what the summary shows (each hero's pick stays on screen). A win with no pending choice leaves it null.
    state.comicSteps = comicSteps;
    state.comicCurrent = 0;
    state.comicRead = false;
    state.recap = nodeId ? aftermathRecapOf(record, nodeId) : [];
    state.phase = "summary";
    this.#setView("edit", null);
    this.draw();
  }

  /** A hero takes a card, or keeps none: local until the commit. */
  pick(seatNumber: number, cardId: string | null): void {
    const state = this.state;
    if (!state.group || state.busy) return;
    state.group = decideForSeat(
      state.group,
      seatNumber,
      cardId === null ? { kind: "declined" } : { kind: "picked", cardId: cardId as CardId },
    );
    this.draw();
  }

  /** The right column's "EACH HERO TAKES ONE" ▸ commit loop: real fold calls, one confirmed seat at a time. */
  async commit(): Promise<void> {
    const state = this.state;
    const initial = state.group;
    const { record, saved } = state;
    if (!initial || !record || !saved || state.busy || state.exit || !readyToCommit(initial)) return Promise.resolve();
    state.busy = true;
    this.draw();
    await this.#run(
      "fold",
      async (check) => {
        let group: AftermathChoiceGroup = initial;
        const answers = [...state.answers];
        for (let guard = 0; guard < 8; guard++) {
          check();
          const peek = await campaignService().fold(record, saved, answers, state.gameId, this.#adjusted());
          check();
          if (peek.kind === "done") return { kind: "done" as const, record: peek.record, group, answers };
          const pending = peek.choice;
          if (!continuesGroup(group, pending)) return { kind: "next" as const, pending, group, answers };
          const seatNumber = pending.seatNumber ?? group.currentSeatNumber;
          const answer = answerForPending(group, pending);
          // Our local guess no longer matches what the engine actually offers this seat: reset to the real prompt, never send
          // something it did not present.
          if (!offersAnswer(pending, answer)) return { kind: "reset" as const, pending, group, answers };
          answers.push(answer);
          group = advanceAftermathGroup(group, seatNumber, pending, this.#optionOf) ?? group;
          if (!readyToCommit(group) || group.confirmedSeatNumbers.length === group.seatOrder.length) break;
        }
        return { kind: "again" as const, group, answers };
      },
      async (outcome) => {
        state.busy = false;
        state.answers = outcome.answers;
        if (outcome.kind === "done") return this.#onFolded(outcome.record);
        if (outcome.kind === "next" || outcome.kind === "reset") {
          // This group is fully resolved (the engine moved on to a different instruction), or the guess was wrong: the real prompt.
          this.#setView("aftermath", outcome.pending);
          state.group = this.#startGroup(outcome.pending);
          state.phase = "group";
          return this.draw();
        }
        state.group = outcome.group;
        await this.advance();
      },
    );
  }

  /**
   * `AftermathChoiceGroup.dealtPerSeat`'s own confirm: sends exactly the current seat's already-decided answer, one real `fold` call.
   * Never `commit`'s peek-ahead loop: a future seat's dealt cards don't exist until the engine reaches that seat, so pre-answering it
   * (even with an "empty, declined" guess) would send a real answer for a choice the player was never shown.
   */
  async confirmSeat(): Promise<void> {
    const state = this.state;
    const { group, record, saved } = state;
    if (!group || !record || !saved || state.busy || state.exit) return Promise.resolve();
    const seatNumber = group.currentSeatNumber;
    if (group.decisions[seatNumber]?.kind === "undecided") return Promise.resolve();
    const answer = answerFor(group, seatNumber);
    const answers = [...state.answers, answer];
    state.busy = true;
    this.draw();
    await this.#run(
      "fold",
      async (check) => {
        check();
        const result = await campaignService().fold(record, saved, answers, state.gameId, this.#adjusted());
        check();
        return result;
      },
      async (result) => {
        state.busy = false;
        state.answers = answers;
        if (result.kind === "done") return this.#onFolded(result.record);
        const pending = result.choice;
        this.#setView("aftermath", pending);
        if (continuesGroup(group, pending)) {
          state.group = advanceAftermathGroup(group, seatNumber, pending, this.#optionOf) ?? group;
          // A fresh turn (the next seat's own real prompt): the picker's filter shouldn't carry over from the last seat.
          this.resetPicker();
        } else {
          state.group = this.#startGroup(pending);
          state.phase = "group";
        }
        this.draw();
      },
    );
  }
}
