/**
 * What the Briefing does, apart from how it looks: load the run, compose the issue (asking one choice at a time and
 * composing again on every answer, the service's own re-entry loop), open or continue the issue, edit a deck, and save a
 * mode or the easier start. The scene owns the panel and the route; this owns the state changes and the navigation.
 *
 * Composing (`campaignService().compose`) re-runs from the top on every answer (`campaign-service.ts`'s own doc comment),
 * so `state.answers` accumulates across re-entries and `compose` is called again until it comes back `"done"`. Nothing
 * half-answered is ever shown as settled: `state.pending` is only ever the current unanswered question.
 */
import type Phaser from "phaser";
import type { PlayerSetup } from "@mc/engine";
import { issueStoryFor } from "../../../campaign/story.js";
import { roomBoundRunId } from "../../../campaign/room-binding.js";
import { gameInProgressOf } from "../../../campaign/unfolded-game.js";
import { campaignCardsById, campaignPool } from "../../../content/campaign-pool.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { t } from "../../../i18n/translate.js";
import { campaignStartWords } from "../../../live/campaign-room-host.js";
import { packSettingsEpoch } from "../../../packs/pack-settings-store.js";
import { campaignSeatsHeldHere } from "../../../platform/campaign-seat-mine.js";
import { appSession, campaignService } from "../../../session.js";
import { requestScreenAsync } from "../../../ui/transitions.js";
import { switchedOffRuleCards } from "../../../packs/game-packs.js";
import { answersOfAttempt, deckProblemsOf, withSwitchedOffReason } from "../../../view/campaign-briefing-model.js";
import { easierStartIsOn } from "../../../view/campaign-easier-start-model.js";
import { setupVariantOn } from "../../../view/campaign-setup-variant-model.js";
import { awaitsIssuePick, currentNodeIdOf, issueNumberOfRecord } from "../../../view/campaign-issue-pick.js";
import { isMarketPendingChoice } from "../../../view/campaign-market-model.js";
import { applyIssueMode } from "../../../view/campaign-modes-model.js";
import { SCENES } from "../../keys.js";
import { routeUnfoldedGame } from "../unfolded-game-route.js";
import { storyTargetOf } from "../story-route.js";
import type { CampaignOpenerData } from "../routes.js";
import type { LoadOutcome } from "../shared/campaign-screen-host.js";
import type { SetupCard } from "../../../engine/certain-setup.js";
import type { BriefingState } from "./context.js";
import { inPlayKeyOf, InPlayReader } from "./in-play.js";

/** What the flow needs from the screen's host (`shared/campaign-screen-host.ts`). */
export interface BriefingFlowHost {
  /** The visit's lifetime: once it aborts nothing started in it may touch the scene or the state again. */
  readonly signal: AbortSignal;
  /** Draws the screen again. */
  draw(): void;
  /** A visit-scoped load: the latest request of a key wins, and it is stale once the visit ends. */
  load<T>(key: string, run: (signal: AbortSignal) => Promise<T>): Promise<LoadOutcome<T>>;
  /** A hand-over that can be refused: the screen is given back when the transition is not accepted. */
  navigate(go: () => boolean | void | Promise<boolean | void>): Promise<boolean>;
}

export class BriefingFlow {
  readonly #scene: Phaser.Scene;
  readonly #state: BriefingState;
  readonly #host: BriefingFlowHost;
  /** What a rejected compose puts back: the offer the answer cleared, and the answers before it. */
  #undo: { pending: BriefingState["pending"]; answers: BriefingState["answers"] } | null = null;

  readonly #inPlay = new InPlayReader();

  constructor(scene: Phaser.Scene, state: BriefingState, host: BriefingFlowHost) {
    this.#scene = scene;
    this.#state = state;
    this.#host = host;
    host.signal.addEventListener("abort", () => this.#inPlay.destroy(), { once: true });
  }

  #redraw(): void {
    this.#host.draw();
  }

  get #alive(): boolean {
    return !this.#host.signal.aborted && this.#scene.sys.isActive();
  }

  /** A hand-over to another screen: the host blocks the screen while it runs and gives it back when it is not accepted. */
  #go(key: string, data?: object): Promise<boolean> {
    return this.#host.navigate(() => requestScreenAsync(this.#scene, key, data));
  }

  /**
   * A redirect away from a run that is gone or finished. A hand-over that is not accepted (the next screen's chunk would not load)
   * leaves a recoverable error on the page, with Back and Try again, never a screen that loads forever.
   */
  async #redirect(key: string, data?: object): Promise<void> {
    if ((await this.#go(key, data)) || !this.#alive) return;
    this.#state.loadError = t("briefing.error.route");
    this.#redraw();
  }

  /** Loads the run; a failure is shown (with Try again and Back) instead of leaving a blank page. */
  async load(): Promise<void> {
    const state = this.#state;
    state.loadError = null;
    try {
      await this.#load();
    } catch (error) {
      if (!this.#alive) return;
      state.loadError = t("briefing.error.load", { reason: error instanceof Error ? error.message : String(error) });
      this.#redraw();
    }
  }

  async #load(): Promise<void> {
    const state = this.#state;
    const service = campaignService();
    const outcome = await this.#host.load("run", () => service.load(state.data.runId));
    if (outcome.status === "stale" || !this.#alive) return;
    if (outcome.status === "error") throw outcome.error;
    const loaded = outcome.value;
    // The same visit guards the replay of an unfolded game: it neither resumes nor navigates once the visit has ended.
    const guard = {
      alive: () => this.#alive,
      signal: this.#host.signal,
      navigate: (go: () => boolean | void | Promise<boolean | void>) => this.#host.navigate(go),
    };
    const route = loaded ? await routeUnfoldedGame(this.#scene, loaded, guard) : ({ kind: "none" } as const);
    if (route.kind === "routed") return;
    if (!this.#alive) return;
    if (route.kind === "refused") {
      // A finished game is waiting to be folded in and Aftermath would not open: never carry on to offer the mission again. Try again
      // re-asks the hand-over (`load` runs this route first, before anything is discarded); Back leaves.
      state.loadError = t("briefing.error.finishedGame");
      this.#redraw();
      return;
    }
    // An issue composed before removed cards left decks on their own is composed again, without them.
    const record = loaded ? await service.discardStaleAttempt(loaded) : null;
    if (!this.#alive) return;
    if (!record) {
      await this.#redirect(SCENES.campaignSaga);
      return;
    }
    const definition = service.definitionFor(record);
    // A `choice` graph (Fear No Evil) has no next node until the group has drawn and picked one, and that draw is
    // part of composing this briefing: only a finished run has nowhere left to go.
    if (!currentNodeIdOf(record) && !awaitsIssuePick(definition, record)) {
      await this.#redirect(SCENES.campaignDossier, { runId: record.id });
      return;
    }
    appSession().music?.playInterlude(record.campaignId as string);
    state.inProgress =
      state.data.replaySeed === undefined && gameInProgressOf(record, await appSession().store.listSaves()) !== null;
    if (!this.#alive) return;
    state.record = record;
    state.definition = definition;
    state.nodeAtLoad = currentNodeIdOf(record);
    state.nodeIds = definition.graph.nodes.map((node) => node.id);
    this.#syncIssue(record);
    // An issue already composed is ready to read: its story page comes first.
    if (record.attempt && !state.inProgress && (await this.#story(record))) return;
    if (!this.#alive) return;
    this.#redraw();
    void this.compose();
  }

  /** Leaves for the story page due before this briefing, coming back here. False when there is none to show. */
  async #story(record: CampaignRecord): Promise<boolean> {
    const nodeId = currentNodeIdOf(record);
    if (!nodeId) return false;
    const { replaySeed } = this.#state.data;
    const story = storyTargetOf(
      record,
      { kind: "briefing", nodeId },
      {
        key: SCENES.campaignBriefing,
        data: {
          runId: record.id,
          ...(replaySeed === undefined ? {} : { replaySeed }),
          ...(record.attempt ? { openerReadNodeId: record.attempt.nodeId } : {}),
        },
      },
    );
    return story !== null && (await this.#go(story.key, story.data));
  }

  /** The issue being briefed: its story and number, from the node the record has settled on (none yet, in a choice). */
  #syncIssue(record: CampaignRecord): void {
    const state = this.#state;
    const nodeId = currentNodeIdOf(record);
    state.story = nodeId ? issueStoryFor(record.campaignId, nodeId) : null;
    if (state.definition) state.issueNumber = issueNumberOfRecord(state.definition, record);
  }

  async compose(): Promise<void> {
    const state = this.#state;
    const record = state.record;
    if (!record || record.attempt || state.composing) {
      this.#redraw();
      return;
    }
    state.composing = true;
    state.composeFailed = false;
    this.#redraw();
    const outcome = await this.#host.load("compose", () => campaignService().compose(record, state.answers));
    if (outcome.status === "stale" || !this.#alive) return;
    if (outcome.status === "error") {
      const error = outcome.error;
      // Transactional: the offer the player just answered comes back, so they may answer again, and a compose with no
      // offer to restore (the first one, a mode change) offers Try again. The page never sticks on "composing".
      state.composing = false;
      if (this.#undo) {
        state.pending = this.#undo.pending;
        state.answers = this.#undo.answers;
        this.#undo = null;
      }
      state.composeFailed = state.pending === null;
      state.startError = t("briefing.error.compose", {
        reason: error instanceof Error ? error.message : String(error),
      });
      this.#redraw();
      return;
    }
    const result = outcome.value;
    this.#undo = null;
    state.composing = false;
    if (result.kind === "pending") {
      // A Market-shaped choice (`view/campaign-market-model.ts`) gets its own screen, never this generic panel —
      // detected by shape (every option prices in the campaign's currency field), never by `campaignId`.
      if (isMarketPendingChoice(result.choice, (id) => campaignCardsById().get(id))) {
        const data = {
          runId: record.id,
          answers: state.answers,
          ...(state.data.replaySeed === undefined ? {} : { replaySeed: state.data.replaySeed }),
        };
        const nodeId = currentNodeIdOf(record);
        const story = nodeId
          ? storyTargetOf(record, { kind: "market", nodeId }, { key: SCENES.campaignMarket, data })
          : null;
        if (story && (await this.#go(story.key, story.data))) return;
        if (!this.#alive) return;
        const went = await this.#go(SCENES.campaignMarket, data);
        // Not accepted: the question shows here, as any other, so the page is never left with nothing to answer.
        if (!went && this.#alive) {
          state.pending = result.choice;
          this.#redraw();
        }
        return;
      }
      state.pending = result.choice;
    } else {
      state.record = result.record;
      this.#syncIssue(result.record);
      state.pending = null;
      state.answers = [];
      // A choice graph's issue was only just picked, so its opener never played: play its comic now, then come back
      // here (the composed issue is saved, so this screen reopens on it). An issue with no comic needs no detour.
      const picked = currentNodeIdOf(result.record);
      const unread = state.nodeAtLoad === null && picked !== state.data.openerReadNodeId;
      if (unread && picked !== null && (state.story?.comicBeats?.length ?? 0) > 0) {
        const went = await this.#go(SCENES.campaignOpener, {
          runId: result.record.id,
          nodeId: picked,
          returnTo: {
            key: SCENES.campaignBriefing,
            data: {
              runId: result.record.id,
              ...(state.data.replaySeed === undefined ? {} : { replaySeed: state.data.replaySeed }),
            },
          },
        } satisfies CampaignOpenerData);
        if (went || !this.#alive) return;
      }
      if (!state.inProgress && (await this.#story(result.record))) return;
      if (!this.#alive) return;
    }
    this.#redraw();
  }

  /** Try again after a failed load, or a rejected compose with no offer to answer again. */
  retry(): void {
    const state = this.#state;
    state.startError = null;
    // The run itself never loaded: load it again. Otherwise the issue's compose is what failed.
    if (state.record === null) {
      void this.load();
      return;
    }
    state.composeFailed = false;
    void this.compose();
  }

  /** Submits one answer for the current pending choice and composes again. */
  answer(picked: readonly string[]): void {
    const state = this.#state;
    const pending = state.pending;
    if (!pending) return;
    this.#undo = { pending, answers: state.answers };
    state.startError = null;
    state.answers = [
      ...state.answers,
      { instructionId: pending.instructionId, slot: pending.slot, seatNumber: pending.seatNumber, picked },
    ];
    state.pending = null;
    void this.compose();
  }

  /**
   * The seats whose deck `createGame` would refuse for the composed issue, by the engine's own check
   * (`illegalDecksOf`), so the Briefing shows before the press what pressing Open issue would say. Empty before an
   * issue is composed. Memoized on the attempt: it validates every seat against the whole pool.
   */
  deckProblems(record: CampaignRecord): ReadonlyMap<number, string> {
    const state = this.#state;
    const attempt = record.attempt;
    if (!attempt) return new Map();
    const epoch = packSettingsEpoch();
    const held = heldSeatsOf(record);
    if (
      state.deckProblemsFor?.key === attempt &&
      state.deckProblemsFor.epoch === epoch &&
      state.deckProblemsFor.held === held
    )
      return state.deckProblemsFor.problems;
    let problems: ReadonlyMap<number, string> = new Map();
    try {
      const { players, campaign } = campaignService().launchConfig(record, campaignSeatsHeldHere(record.id as string));
      // A campaign issue always names its decks; a precon-by-id seat cannot occur here.
      const decked = players.filter((player): player is PlayerSetup => "deck" in player);
      problems = withSwitchedOffReason(
        record,
        deckProblemsOf(record, { players: decked, ...(campaign ? { campaign } : {}), cards: campaignPool() }),
        switchedOffRuleCards(),
      );
    } catch {
      // A composed issue this build cannot even configure is the setup screen's to report, as it always was.
    }
    state.deckProblemsFor = { key: attempt, epoch, held, problems };
    return problems;
  }

  /**
   * The cards certain to be on the table once the composed issue is set up (`in-play.ts`), empty while they are being
   * worked out: the page draws again when they arrive.
   */
  inPlay(record: CampaignRecord): readonly SetupCard[] {
    const attempt = record.attempt;
    if (!attempt) return [];
    return this.#inPlay.cards(
      attempt,
      inPlayKeyOf(record, packSettingsEpoch(), heldSeatsOf(record)),
      () => campaignService().launchConfig(record, campaignSeatsHeldHere(record.id as string)),
      () => {
        if (this.#alive) this.#redraw();
      },
    );
  }

  /**
   * Opens one seat's deck. The composed attempt is thrown away on the way (a deck edit makes it stale), but the calls
   * it already answered, and any answered so far, ride back with the Briefing so the issue composes again without
   * re-asking them (a role, a role-building pick), and its random draws replay from the restored RNG.
   */
  async editDecks(seatNumber?: number): Promise<void> {
    const state = this.#state;
    const record = state.record;
    // One edit at a time, and none while the issue opens, a mode is being saved or a question is being composed.
    if (!record || state.editing || state.starting || state.toggling || state.composing) return;
    const seats = record.seats.map((seat) => seat.seatNumber);
    const problemSeat = [...this.deckProblems(record).keys()][0];
    const target = seatNumber ?? problemSeat ?? (seats.length > 1 ? null : (seats[0] ?? 1));
    if (target === null) {
      state.seatPicker = true;
      this.#redraw();
      return;
    }
    const kept = [...state.answers, ...(record.attempt ? answersOfAttempt(record.attempt) : [])];
    state.editing = true;
    state.startError = null;
    this.#redraw();
    // The Briefing writes nothing here: the deck editor owns the preparation (it discards the composed attempt at its entry, and
    // decides what a read-only or refused hand-off does to it). The calls already answered ride along in the route payload.
    const went = await this.#go(SCENES.campaignDeckEdit, {
      runId: state.data.runId,
      seatNumber: target,
      returnTo: {
        key: SCENES.campaignBriefing,
        data: {
          runId: state.data.runId,
          ...(kept.length > 0 ? { answers: kept } : {}),
          ...(record.attempt ? { openerReadNodeId: record.attempt.nodeId } : {}),
        },
      },
    });
    // Not accepted: nothing was changed, so the page is simply given back.
    if (!went && this.#alive) {
      state.editing = false;
      this.#redraw();
    }
  }

  /**
   * Opens the issue, or picks up the game already on the table. Guarded: a rejection anywhere (the saves, the resume, the
   * launch config, the start) shows its message, gives the screen back (Open works again, which is the retry), and never leaves
   * `starting` set; the visit is checked after every await, before the next side effect on the shared store.
   */
  async openIssue(): Promise<void> {
    const state = this.#state;
    const record = state.record;
    if (!record?.attempt || state.starting || state.toggling || state.editing) return;
    state.starting = true;
    state.startError = null;
    this.#redraw();
    const fail = (message: string): void => {
      state.starting = false;
      state.startError = message;
      this.#redraw();
    };
    try {
      const { store } = appSession();
      // A room bound to this run starts the issue as the room's game, after the room's own checks. The room code is
      // loaded only then: single player and offline play never import it.
      if (roomBoundRunId() === record.id) {
        const { startCampaignIssue } = await import("../../../platform/campaign-room.js");
        if (!this.#alive) return;
        const replaySeed = state.data.replaySeed;
        const result = await startCampaignIssue(record, {
          ...(replaySeed === undefined ? {} : { replaySeed }),
          signal: this.#host.signal,
        });
        if (!this.#alive) return;
        if (!result.ok) {
          const { wordsText } = await import("../../../view/room-lobby-model.js");
          const words = campaignStartWords(result);
          // Superseded: a newer open took the session, so nothing failed. Open works again.
          return void (words === null ? this.#release() : fail(wordsText(words)));
        }
        const board = result.resumed && store.state.game?.step.phase !== "setup" ? SCENES.board : SCENES.setupDeal;
        if (!(await this.#go(board)) && this.#alive) fail(t("briefing.error.setup"));
        return;
      }
      // This issue is already on the table (left by a refresh or Back to title): pick that game up, never deal anew.
      // Not on Rewind's "Same hands", which deals the issue again on purpose.
      const saves = state.data.replaySeed === undefined ? await store.listSaves() : [];
      if (!this.#alive) return;
      const playing = state.data.replaySeed === undefined ? gameInProgressOf(record, saves) : null;
      if (playing) {
        const opened = await store.resume(playing.id, { signal: this.#host.signal });
        if (!this.#alive) return;
        // False: a newer open took the session first, so the game on it is not this issue's (#1106 review). Open works again.
        if (!opened) return void this.#release();
        if (store.state.status !== "failed") {
          const board = store.state.game?.step.phase === "setup" ? SCENES.setupDeal : SCENES.board;
          if (!(await this.#go(board)) && this.#alive) fail(t("briefing.error.setup"));
          return;
        }
      }
      const composed = campaignService().launchConfig(record);
      const replaySeed = state.data.replaySeed;
      const config = replaySeed === undefined ? composed : { ...composed, seed: replaySeed };
      const started = await store.start(state.watchable ? { ...config, watchable: true } : config, {
        signal: this.#host.signal,
      });
      if (!this.#alive) return;
      if (!started) return void this.#release();
      if (store.state.status === "failed") {
        fail(
          store.state.setupError?.illegalDecks[0]
            ? t("briefing.error.illegalDeck")
            : (store.state.error ?? t("briefing.error.setup")),
        );
        return;
      }
      if (!(await this.#go(SCENES.setupDeal)) && this.#alive) fail(t("briefing.error.setup"));
    } catch (error) {
      if (!this.#alive) return;
      fail(error instanceof Error ? error.message : t("briefing.error.setup"));
    }
  }

  /** Gives Open back after an open that opened nothing: no error, as nothing failed. */
  #release(): void {
    this.#state.starting = false;
    this.#redraw();
  }

  /**
   * One mode chip: stores the modes and composes the issue again under them. Transactional: the answers the attempt already
   * holds, and the opener's node, are committed only once the new modes are stored, so a rejection leaves the state as it was
   * and a retry never adds the same answers twice.
   */
  async setIssueMode(action: string): Promise<void> {
    const state = this.#state;
    const record = state.record;
    if (!record?.attempt || state.starting || state.toggling || state.editing) return;
    const { scenarioId, villainSetId } = campaignService().launchConfig(record);
    const attempt = record.attempt;
    state.toggling = true;
    state.startError = null;
    this.#redraw();
    const outcome = await this.#host.load("mode", () =>
      campaignService().setIssueModes(
        record,
        applyIssueMode(scenarioId, record.issueModes ?? {}, action, villainSetId),
      ),
    );
    if (outcome.status === "stale" || !this.#alive) return;
    if (outcome.status === "error") {
      state.toggling = false;
      state.startError = outcome.error instanceof Error ? outcome.error.message : t("briefing.error.mode");
      this.#redraw();
      return;
    }
    const saved = outcome.value;
    // The calls this issue already answered ride along, as they do through a deck edit (`editDecks`): composing again
    // never asks them twice, and an issue picked on this visit does not replay its comic.
    state.answers = [...state.answers, ...answersOfAttempt(attempt)];
    state.data = { ...state.data, openerReadNodeId: attempt.nodeId };
    state.record = saved;
    state.toggling = false;
    void this.compose();
  }

  /** Flips a pack scenario's setup variant (Doom Mode; stored on the run, off by default) and redraws; nothing is composed again. */
  async toggleSetupVariant(id: string): Promise<void> {
    const state = this.#state;
    const record = state.record;
    if (!record?.attempt || state.starting || state.toggling || state.editing) return;
    state.toggling = true;
    state.startError = null;
    this.#redraw();
    const outcome = await this.#host.load("variant", () =>
      campaignService().setSetupVariant(record, setupVariantOn(record) === id ? null : id),
    );
    if (outcome.status === "stale" || !this.#alive) return;
    if (outcome.status === "ok") state.record = outcome.value;
    else {
      // Refused (the run changed since this screen read it, or the variant is no longer offered): show the run as it is
      // now, so the next tap is judged on it, never on the stale copy.
      state.startError = t("briefing.error.variant");
      const current = await campaignService()
        .load(record.id)
        .catch(() => null);
      if (!this.#alive) return;
      if (current) state.record = current;
    }
    state.toggling = false;
    this.#redraw();
  }

  /** Flips the toggle (stored on the run, off by default) and redraws; nothing is composed again. */
  async toggleEasierStart(): Promise<void> {
    const state = this.#state;
    const record = state.record;
    if (!record?.attempt || state.starting || state.toggling || state.editing) return;
    state.toggling = true;
    state.startError = null;
    this.#redraw();
    const outcome = await this.#host.load("easier", () =>
      campaignService().setEasierStart(record, !easierStartIsOn(record)),
    );
    if (outcome.status === "stale" || !this.#alive) return;
    state.toggling = false;
    if (outcome.status === "ok") state.record = outcome.value;
    else state.startError = outcome.error instanceof Error ? outcome.error.message : t("briefing.error.easier");
    if (this.#alive) this.#redraw();
  }
}

/** Which of a run's seats this device holds, as one comparable word. */
function heldSeatsOf(record: CampaignRecord): string {
  const heldHere = campaignSeatsHeldHere(record.id as string);
  return record.seats.map((seat) => (heldHere(seat.seatNumber) ? seat.seatNumber : "-")).join(",");
}
