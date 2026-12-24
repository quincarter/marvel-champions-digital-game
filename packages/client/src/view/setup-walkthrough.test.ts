import { afterEach, describe, expect, test } from "vitest";
import { shownLine } from "./log-words.js";
import { CORE_CARDS } from "@mc/content";
import { CORE_DEPS, coreScenario } from "@mc/cards";
import { gameCardsById, gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import {
  activeVillain,
  applyCommand,
  cardOf,
  createGame,
  playerId,
  type GameEvent,
  type GameState,
  type GameStep,
} from "@mc/engine";
import { choiceHeaderOf } from "./choice-source.js";
import { choiceSourcePanelOf } from "./choice-source-panel.js";
import { decideSoleTargetAnswer } from "./sole-target-answer.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import {
  advanceSetupWalkthroughLog,
  creationEventsOf,
  emptySetupWalkthroughLog,
  emptySetupWalkthroughTracker,
  mulliganedCountsOf,
  setupProgressOf,
  setupWalkthroughViewOf,
  staticSetupLines,
  trackSetupWalkthrough,
  withTrailMulligans,
  type SetupWalkthroughLog,
  type SetupWalkthroughTracker,
  type SetupWalkthroughUpdate,
} from "./setup-walkthrough.js";

const CARDS_BY_ID = new Map(CORE_CARDS.map((card) => [card.id as string, card]));

/** The active villain's card re-printed as a leader (the pool has no Civil War data yet). */
function asLeader(game: GameState): GameState {
  const card = cardOf(game, activeVillain(game).instanceId)!;
  return {
    ...game,
    cardPool: { ...game.cardPool, [card.id]: { ...card, printedType: "leader" } },
  } as unknown as GameState;
}

function fourSeatGame(): { state: GameState; log: SetupWalkthroughLog } {
  const config = coreScenario("rhino", {
    players: [
      { starterDeckId: "core-spider-man-justice" },
      { starterDeckId: "core-she-hulk-aggression" },
      { starterDeckId: "core-iron-man-aggression" },
      { starterDeckId: "core-black-panther-protection" },
    ],
    seed: 2026,
  });
  const result = createGame(config, CORE_DEPS);
  if (!result.ok) throw new Error(result.error.message);
  const log = advanceSetupWalkthroughLog(
    emptySetupWalkthroughLog(),
    result.events,
    result.state,
    result.state.pendingChoice?.playerId ?? null,
    CORE_DEPS,
  );
  return { state: result.state, log };
}

describe("setupWalkthroughViewOf: right after Deal it out (Rhino, 4 seats)", () => {
  const { state, log } = fourSeatGame();

  test("the placed chip says Villain, and Leader for a leader", () => {
    const label = (game: GameState) =>
      setupWalkthroughViewOf(game, log, CORE_DEPS, CARDS_BY_ID).checklist.find((item) => item.key === "placed")?.label;
    expect(label(state)).toBe("Villain & main scheme placed");
    expect(label(asLeader(state))).toBe("Leader & main scheme placed");
  });

  test("stops at the first seat's mulligan, not further", () => {
    expect(state.step).toEqual({
      phase: "setup",
      kind: "mulligan",
      remainingPlayerIds: [playerId("p1"), playerId("p2"), playerId("p3"), playerId("p4")],
    });
  });

  test("checklist: placed and starting threat are already done; mulligan is current; first player token is still ahead", () => {
    const view = setupWalkthroughViewOf(state, log, CORE_DEPS, CARDS_BY_ID);
    const byKey = new Map(view.checklist.map((item) => [item.key, item]));
    expect(byKey.get("placed")?.state).toBe("done");
    expect(byKey.get("threat")?.state).toBe("done");
    expect(byKey.get("mulligan")?.state).toBe("current");
    expect(byKey.get("firstPlayer")?.state).toBe("pending");
  });

  test("a seat whose hand is not this device's to read has no faces, only its size (#887)", () => {
    const shown = setupWalkthroughViewOf(state, log, CORE_DEPS, CARDS_BY_ID);
    expect(shown.seats.every((seat) => !seat.handHidden && seat.hand.length === seat.handSize)).toBe(true);
    const view = setupWalkthroughViewOf(state, log, CORE_DEPS, CARDS_BY_ID, (id) => id === playerId("p2"));
    for (const seat of view.seats) {
      const mine = seat.playerId === playerId("p2");
      expect(seat.handHidden).toBe(!mine);
      expect(seat.hand.length > 0).toBe(mine);
      expect(seat.handSize).toBe(shown.seats.find((s) => s.playerId === seat.playerId)!.handSize);
    }
  });

  test("all four seats are listed, in the engine's own order, none complete yet", () => {
    const view = setupWalkthroughViewOf(state, log, CORE_DEPS, CARDS_BY_ID);
    expect(view.seats.map((seat) => seat.playerId)).toEqual([
      playerId("p1"),
      playerId("p2"),
      playerId("p3"),
      playerId("p4"),
    ]);
    expect(view.seats[0]!.state).toBe("deciding");
    expect(view.seats[0]!.statusLabel).toBe("Deciding");
    for (const seat of view.seats.slice(1)) {
      expect(seat.state).toBe("waiting");
      expect(seat.statusLabel).toBe("Still deciding");
      expect(seat.mulliganedCount).toBeNull();
    }
  });

  test("every seat's hand is visible (one human plays every seat) and matches its live hand size", () => {
    const view = setupWalkthroughViewOf(state, log, CORE_DEPS, CARDS_BY_ID);
    for (const seat of view.seats) {
      expect(seat.hand).toHaveLength(seat.handSize);
      expect(seat.handSize).toBeGreaterThan(0);
    }
  });

  test("each seat's obligation is named from its own printed identity, never invented", () => {
    const view = setupWalkthroughViewOf(state, log, CORE_DEPS, CARDS_BY_ID);
    const spiderMan = view.seats[0]!;
    expect(spiderMan.subtitle).toContain("obligation Eviction Notice shuffled in");
  });

  test("decidingPlayerId names exactly who the pending choice names", () => {
    const view = setupWalkthroughViewOf(state, log, CORE_DEPS, CARDS_BY_ID);
    expect(view.decidingPlayerId).toBe(state.pendingChoice?.playerId);
  });

  test("not complete: still in the setup phase", () => {
    expect(setupWalkthroughViewOf(state, log, CORE_DEPS, CARDS_BY_ID).complete).toBe(false);
  });
});

describe("setupWalkthroughViewOf: before the scenario is set up (a campaign's rejoin or sit out question)", () => {
  const { state, log } = fourSeatGame();
  const before: GameState = { ...state, step: { phase: "setup", kind: "scenarioSetup" } };

  test("nothing reads as placed yet: the villain and threat chips are not ticked, no later step is done", () => {
    const view = setupWalkthroughViewOf(before, log, CORE_DEPS, CARDS_BY_ID);
    const byKey = new Map(view.checklist.map((item) => [item.key, item]));
    expect(byKey.get("placed")?.state).toBe("current");
    expect(byKey.get("threat")?.state).toBe("pending");
    expect(byKey.get("threat")?.label).toBe("Starting threat");
    expect(byKey.get("revealed")?.state).toBe("pending");
    expect(byKey.get("mulligan")?.state).toBe("pending");
    expect(byKey.get("firstPlayer")?.state).toBe("pending");
    expect(view.stepLabel).toMatch(/^Step 1 of 5/);
  });

  test("the setup log states no villain, threat or hands that are not there yet", () => {
    const lines = staticSetupLines(before, CORE_DEPS, CARDS_BY_ID, 7).map((line) => line.text);
    expect(lines).toEqual(["Seed 7 · waiting on a decision before the table is set up"]);
  });
});

describe("setupWalkthroughViewOf: after the first seat keeps its hand", () => {
  test("the first seat reads 'kept N', the second becomes the decider", () => {
    const { state, log } = fourSeatGame();
    const choiceId = state.pendingChoice!.choiceId;
    const result = applyCommand(
      state,
      { type: "resolveChoice", playerId: playerId("p1"), choiceId, selectedOptionIds: [] },
      CORE_DEPS,
    );
    if (!result.ok) throw new Error(result.error.message);
    const nextLog = advanceSetupWalkthroughLog(
      log,
      result.events,
      result.state,
      result.state.pendingChoice?.playerId ?? null,
      CORE_DEPS,
    );
    const view = setupWalkthroughViewOf(result.state, nextLog, CORE_DEPS, CARDS_BY_ID);

    const first = view.seats[0]!;
    expect(first.state).toBe("kept");
    expect(first.mulliganedCount).toBe(0);
    expect(first.statusLabel).toBe(`Kept ${first.handSize} · ready`);

    expect(view.decidingPlayerId).toBe(playerId("p2"));
    expect(view.seats[1]!.state).toBe("deciding");
  });
});

describe("setupWalkthroughViewOf: after the first seat mulligans some cards", () => {
  test("the seat reads 'mulliganed N · redrawing', with the real discard count", () => {
    const { state, log } = fourSeatGame();
    const choice = state.pendingChoice!;
    const toDiscard = choice.options.slice(0, 2).map((option) => option.optionId);
    const result = applyCommand(
      state,
      { type: "resolveChoice", playerId: playerId("p1"), choiceId: choice.choiceId, selectedOptionIds: toDiscard },
      CORE_DEPS,
    );
    if (!result.ok) throw new Error(result.error.message);
    const nextLog = advanceSetupWalkthroughLog(
      log,
      result.events,
      result.state,
      result.state.pendingChoice?.playerId ?? null,
      CORE_DEPS,
    );
    const view = setupWalkthroughViewOf(result.state, nextLog, CORE_DEPS, CARDS_BY_ID);

    const first = view.seats[0]!;
    expect(first.state).toBe("mulliganed");
    expect(first.mulliganedCount).toBe(2);
    expect(first.statusLabel).toBe("Mulliganed 2 · redrawing");
    // The hand is back up to its original size — mulligan discards, then draws back up (RRG 1.8 Appendix II step 15).
    expect(first.handSize).toBe(6);
  });
});

describe("setupWalkthroughViewOf: revealed setup cards", () => {
  test("null when nothing was revealed at setup (Rhino has no setup reveal)", () => {
    const { state, log } = fourSeatGame();
    expect(setupWalkthroughViewOf(state, log, CORE_DEPS, CARDS_BY_ID).revealedCard).toBeNull();
    expect(log.revealedInstanceIds).toHaveLength(0);
  });
});

describe("staticSetupLines (fidelity pass, 2026-09-18): the setup log's own prefix, built from state facts, not fabricated events", () => {
  test("names the seed, the villain's stage and HP, the main scheme's starting threat, the obligation count and every seat's opening hand size", () => {
    const { state, log } = fourSeatGame();
    const lines = staticSetupLines(state, CORE_DEPS, CARDS_BY_ID, log.seed);
    const texts = lines.map((line) => line.text);
    expect(texts.some((text) => text.startsWith("Seed ") && text.includes("encounter deck shuffled"))).toBe(true);
    expect(texts.some((text) => /^Rhino placed at stage 1 — \d+ HP$/.test(text))).toBe(true);
    expect(texts.some((text) => text.endsWith("starting threat"))).toBe(true);
    expect(texts.some((text) => text === "4 obligations shuffled into the encounter deck")).toBe(true);
    expect(texts.some((text) => /^Opening hands dealt: \d+ \/ \d+ \/ \d+ \/ \d+$/.test(text))).toBe(true);
  });

  test("the seed line is omitted when no seed has been seen yet (never happens in practice, but must not crash or invent one)", () => {
    const { state } = fourSeatGame();
    const lines = staticSetupLines(state, CORE_DEPS, CARDS_BY_ID, null);
    expect(lines.some((line) => line.text.startsWith("Seed "))).toBe(false);
  });

  test("advanceSetupWalkthroughLog captures the real gameCreated event's seed, once, and keeps it across later calls", () => {
    const { state, log } = fourSeatGame();
    expect(log.seed).not.toBeNull();
    const again = advanceSetupWalkthroughLog(log, [], state, null, CORE_DEPS);
    expect(again.seed).toBe(log.seed);
  });

  test("setupWalkthroughViewOf's setupLog leads with the static facts, then any real events folded in since", () => {
    const { state, log } = fourSeatGame();
    const view = setupWalkthroughViewOf(state, log, CORE_DEPS, CARDS_BY_ID);
    const staticCount = staticSetupLines(state, CORE_DEPS, CARDS_BY_ID, log.seed).length;
    expect(view.setupLog.slice(0, staticCount).map((line) => line.text)).toEqual(
      staticSetupLines(state, CORE_DEPS, CARDS_BY_ID, log.seed).map((line) => line.text),
    );
    // Rhino has no setup-time reveal, so nothing else has happened yet: the static prefix is the whole log.
    expect(view.setupLog).toHaveLength(staticCount);
  });

  test("the header's step caption names the current step in words, not just its number", () => {
    const { state, log } = fourSeatGame();
    const view = setupWalkthroughViewOf(state, log, CORE_DEPS, CARDS_BY_ID);
    expect(view.stepLabel).toBe("Step 4 of 5 · opening hands — mulligan");
  });
});

describe("advanceSetupWalkthroughLog", () => {
  test("folds events without losing round/beat threading across multiple calls (matches view/log-lines.ts's own accumulator)", () => {
    const { state, log } = fourSeatGame();
    const again = advanceSetupWalkthroughLog(log, [], state, null, CORE_DEPS);
    expect(again.log.lines).toEqual(log.log.lines);
    expect(again.revealedInstanceIds).toEqual(log.revealedInstanceIds);
    expect(again.mulliganedCounts).toEqual(log.mulliganedCounts);
  });
});

describe("withTrailMulligans (#1358): the counts come from every command run, not only the updates folded", () => {
  type Trail = { events: readonly GameEvent[] }[];

  /** Answers the pending mulligans in turn, each discarding `counts[i]` cards; the table after, and each command's events. */
  function mulligans(start: GameState, counts: readonly number[]): { game: GameState; trail: Trail } {
    let game = start;
    const trail: Trail = [];
    for (const count of counts) {
      const choice = game.pendingChoice!;
      expect(choice.prompt.kind).toBe("mulligan");
      const result = applyCommand(
        game,
        {
          type: "resolveChoice",
          playerId: choice.playerId,
          choiceId: choice.choiceId,
          selectedOptionIds: choice.options.slice(0, count).map((option) => option.optionId),
        },
        CORE_DEPS,
      );
      if (!result.ok) throw new Error(result.error.message);
      game = result.state;
      trail.push({ events: result.events });
    }
    return { game, trail };
  }

  const fold = (log: SetupWalkthroughLog, trail: Trail, game: GameState): SetupWalkthroughLog =>
    trail.reduce((acc, entry) => advanceSetupWalkthroughLog(acc, entry.events, game, null, CORE_DEPS), log);

  test("a host that folded only its own mulligan still shows the guests' (the reported table)", () => {
    const { state, log } = fourSeatGame();
    const { game, trail } = mulligans(state, [3, 5, 4]);
    // Only the first seat's command was folded; the guests' reached the screen without their events.
    const folded = fold(log, trail.slice(0, 1), game);
    expect(setupWalkthroughViewOf(game, folded, CORE_DEPS, CARDS_BY_ID).seats[1]!.statusLabel).toBe("Kept 6 · ready");

    const seats = setupWalkthroughViewOf(game, withTrailMulligans(folded, trail, 3, []), CORE_DEPS, CARDS_BY_ID).seats;
    expect(seats.slice(0, 3).map((seat) => seat.statusLabel)).toEqual([
      "Mulliganed 3 · redrawing",
      "Mulliganed 5 · redrawing",
      "Mulliganed 4 · redrawing",
    ]);
    expect(seats[1]!.mulliganedCount).toBe(5);
  });

  test("a screen opened after the seats answered (nothing folded) reads them off the trail", () => {
    const { state } = fourSeatGame();
    const { game, trail } = mulligans(state, [2, 0]);
    const view = setupWalkthroughViewOf(
      game,
      withTrailMulligans(emptySetupWalkthroughLog(), trail, 2, []),
      CORE_DEPS,
      CARDS_BY_ID,
    );
    expect(view.seats[0]!.statusLabel).toBe("Mulliganed 2 · redrawing");
    expect(view.seats[1]!.statusLabel).toBe("Kept 6 · ready");
  });

  test("a trail one command short adds that command's own events (the host's update lands before its trail entry)", () => {
    const { state, log } = fourSeatGame();
    const { game, trail } = mulligans(state, [2, 4]);
    const counts = withTrailMulligans(fold(log, trail, game), trail.slice(0, 1), 2, trail[1]!.events).mulliganedCounts;
    expect(counts).toEqual({ [playerId("p1")]: 2, [playerId("p2")]: 4 });
  });

  test("a trail further behind is not read: the folded counts stand", () => {
    const { state, log } = fourSeatGame();
    const { game, trail } = mulligans(state, [2, 4]);
    const folded = fold(log, trail, game);
    expect(withTrailMulligans(folded, [], 2, []).mulliganedCounts).toEqual(folded.mulliganedCounts);
  });

  test("a whole trail is the truth: a mulligan an Undo took off it no longer shows", () => {
    const { state, log } = fourSeatGame();
    const { game, trail } = mulligans(state, [2, 4]);
    expect(withTrailMulligans(fold(log, trail, game), trail.slice(0, 1), 1, []).mulliganedCounts).toEqual({
      [playerId("p1")]: 2,
    });
  });

  test("an additional mulligan adds to the seat's count, folded or read off the trail alike", () => {
    const { state, log } = fourSeatGame();
    // p1 may mulligan once more (docs/phase7-wave5.md §3.26): its second pass comes after every seat's first.
    const start = {
      ...state,
      players: state.players.map((p) => (p.playerId === playerId("p1") ? { ...p, extraMulligans: 1 } : p)),
    } as GameState;
    const { game, trail } = mulligans(start, [3, 0, 0, 0, 2]);
    const folded = fold(log, trail, game);
    expect(folded.mulliganedCounts[playerId("p1")]).toBe(5);
    expect(withTrailMulligans(folded, trail, 5, []).mulliganedCounts[playerId("p1")]).toBe(5);
    expect(withTrailMulligans(folded, trail.slice(0, 4), 5, trail[4]!.events).mulliganedCounts[playerId("p1")]).toBe(5);
  });

  test("mulliganedCountsOf counts only mulligan discards, per seat", () => {
    const { state } = fourSeatGame();
    const { trail } = mulligans(state, [1, 3]);
    expect(mulliganedCountsOf(trail.flatMap((entry) => entry.events))).toEqual({
      [playerId("p1")]: 1,
      [playerId("p2")]: 3,
    });
  });
});

describe("trackSetupWalkthrough (#1358): what the setup screen does with each store update", () => {
  type Trail = { events: readonly GameEvent[] }[];
  const discardLines = (tracker: SetupWalkthroughTracker): string[] =>
    tracker.log.log.lines
      .map(shownLine)
      .map((line) => line.text)
      .filter((text) => text.includes("in the mulligan"));

  function twoSeats() {
    const config = coreScenario("rhino", {
      players: [{ starterDeckId: "core-spider-man-justice" }, { starterDeckId: "core-she-hulk-aggression" }],
      seed: 2026,
    });
    const created = createGame(config, CORE_DEPS);
    if (!created.ok) throw new Error(created.error.message);
    return created;
  }

  /** Answers the pending mulligans in turn from `start`, each discarding `counts[i]` cards. */
  function answer(start: GameState, counts: readonly number[]): { game: GameState; trail: Trail } {
    let game = start;
    const trail: Trail = [];
    for (const count of counts) {
      const choice = game.pendingChoice!;
      const result = applyCommand(
        game,
        {
          type: "resolveChoice",
          playerId: choice.playerId,
          choiceId: choice.choiceId,
          selectedOptionIds: choice.options.slice(0, count).map((option) => option.optionId),
        },
        CORE_DEPS,
      );
      if (!result.ok) throw new Error(result.error.message);
      game = result.state;
      trail.push({ events: result.events });
    }
    return { game, trail };
  }

  const track = (tracker: SetupWalkthroughTracker, update: SetupWalkthroughUpdate, game: GameState) =>
    trackSetupWalkthrough(tracker, update, game, null, CORE_DEPS);
  const ordinary = (
    version: number,
    lastEvents: readonly GameEvent[],
    commandTrail: Trail,
  ): SetupWalkthroughUpdate => ({
    version,
    lastEvents,
    resumedHistory: [],
    commandTrail,
    creationEvents: null,
  });

  /** The screen as it was when the game started (version 0, the creation's events). */
  const started = (created: ReturnType<typeof twoSeats>) =>
    track(emptySetupWalkthroughTracker(), ordinary(0, created.events, []), created.state);

  test("a blind game's log never names the hidden stage 2 (Pause and a bug report read it)", () => {
    const { state, events } = twoSeats();
    const scheme = Object.values(state.instances).find(
      (instance) => state.cardPool[instance.cardId as string]?.type === "main_scheme",
    )!;
    const chosen = {
      type: "mainSchemeStagesChosen",
      schemeInstanceId: scheme.instanceId,
      order: [0, 0],
    } as unknown as GameEvent;
    const lines = (config: SetupWalkthroughUpdate["config"], update: SetupWalkthroughUpdate): number =>
      track(emptySetupWalkthroughTracker(), { ...update, config: config ?? null }, state).log.log.lines.length;
    const blind = { blind: true, modularSetIds: [], mainSchemeStageIds: [] };
    const started = ordinary(0, [...events, chosen], []);
    const resumed = { ...started, lastEvents: [], resumedHistory: [...events, chosen] };
    const folded = ordinary(1, [...events, chosen], []);
    for (const update of [started, resumed, folded]) expect(lines(null, update) - lines(blind, update)).toBe(1);
  });

  test("the reported table: the guests' moves reached the host's trail, so their mulligans show", () => {
    const created = twoSeats();
    const { game, trail } = answer(created.state, [3, 5]);
    let tracker = started(created);
    // The host's own move: its update lands first, then its trail entry.
    tracker = track(tracker, ordinary(1, trail[0]!.events, []), game);
    tracker = track(tracker, ordinary(1, trail[0]!.events, trail.slice(0, 1)), game);
    // The guest's move, as one with no events of its own reaching the screen (a catch-up without history).
    tracker = track(tracker, ordinary(2, [], trail), game);
    const seats = setupWalkthroughViewOf(game, tracker.log, CORE_DEPS, CARDS_BY_ID).seats;
    expect(seats.map((seat) => seat.statusLabel)).toEqual(["Mulliganed 3 · redrawing", "Mulliganed 5 · redrawing"]);
    expect(discardLines(tracker)).toHaveLength(8);
  });

  test("the host's own move counts once, before and after it joins the trail", () => {
    const created = twoSeats();
    const { game, trail } = answer(created.state, [2]);
    let tracker = track(started(created), ordinary(1, trail[0]!.events, []), game);
    expect(tracker.log.mulliganedCounts).toEqual({ [playerId("p1")]: 2 });
    expect(discardLines(tracker)).toHaveLength(2);
    tracker = track(tracker, ordinary(1, trail[0]!.events, trail), game);
    expect(tracker.log.mulliganedCounts).toEqual({ [playerId("p1")]: 2 });
    expect(discardLines(tracker)).toHaveLength(2);
  });

  test("a version-0 update without the game's creation leaves the creation events unknown (a seat taken)", () => {
    const created = twoSeats();
    const opened = track(
      emptySetupWalkthroughTracker(),
      { version: 0, lastEvents: [], resumedHistory: created.events, commandTrail: [], creationEvents: null },
      created.state,
    );
    const seed = opened.log.seed;
    expect(seed).not.toBeNull();
    // A fresh screen whose first update is the seat's republish: version 0, no events, no history.
    const late = track(emptySetupWalkthroughTracker(), ordinary(0, [], []), created.state);
    expect(late.base).toBeNull();
    // The screen that saw the open keeps its log and seed through the republish.
    const kept = track(opened, ordinary(0, [], []), created.state);
    expect(kept.log.seed).toBe(seed);
    expect(kept.log.log.lines).toEqual(opened.log.log.lines);
  });

  test("a screen opened mid-setup builds from the store's creation events and the trail, and an Undo agrees", () => {
    const created = twoSeats();
    const { game, trail } = answer(created.state, [2, 4]);
    // Opened on an ordinary update: it never saw the start, but the store kept the creation events.
    const update = (version: number, commandTrail: Trail, lastEvents: readonly GameEvent[] = []) => ({
      ...ordinary(version, lastEvents, commandTrail),
      creationEvents: created.events,
    });
    let tracker = track(emptySetupWalkthroughTracker(), update(2, trail, trail[1]!.events), game);
    expect(discardLines(tracker)).toHaveLength(6);
    expect(tracker.log.seed).not.toBeNull();
    expect(tracker.base).toBe(created.events);
    const back = answer(created.state, [2]).game;
    tracker = track(tracker, update(1, trail.slice(0, 1)), back);
    expect(tracker.log.mulliganedCounts).toEqual({ [playerId("p1")]: 2 });
    expect(discardLines(tracker)).toHaveLength(2);
  });

  test("without the creation events the trail alone is built on: an Undo still takes the lines away", () => {
    const created = twoSeats();
    const { game, trail } = answer(created.state, [2, 4]);
    const seeded = { ...emptySetupWalkthroughTracker(), log: { ...emptySetupWalkthroughLog(), seed: 7 } };
    let tracker = track(seeded, ordinary(2, [], trail), game);
    expect(discardLines(tracker)).toHaveLength(6);
    tracker = track(tracker, ordinary(1, [], trail.slice(0, 1)), answer(created.state, [2]).game);
    expect(discardLines(tracker)).toHaveLength(2);
    expect(tracker.log.mulliganedCounts).toEqual({ [playerId("p1")]: 2 });
    expect(tracker.log.seed).toBe(7);
  });

  test("creationEventsOf: the start's update, a catch-up's history less its trail, else what was known", () => {
    const created = twoSeats();
    const { trail } = answer(created.state, [2, 1]);
    const history = [...created.events, ...trail.flatMap((entry) => entry.events)];
    expect(creationEventsOf({ version: 0, events: created.events }, null)).toBe(created.events);
    expect(creationEventsOf({ version: 2, events: [], history, trail }, null)).toEqual(created.events);
    expect(creationEventsOf({ version: 1, events: trail[0]!.events }, created.events)).toBe(created.events);
    // A version-0 republish (a seat taken) is not the creation.
    expect(creationEventsOf({ version: 0, events: [] }, created.events)).toBe(created.events);
    expect(creationEventsOf({ version: 0, events: [] }, null)).toBeNull();
    // A history without the creation (a bare catch-up) keeps what was known.
    const bare = trail.flatMap((entry) => entry.events);
    expect(creationEventsOf({ version: 2, events: [], history: bare, trail }, created.events)).toBe(created.events);
  });

  test("a catch-up of commands only keeps the known creation's reveal and lines in front, through an Undo", () => {
    // Klaw reveals an encounter card at setup: the creation holds a reveal and its log lines.
    const config = coreScenario("klaw", {
      players: [{ starterDeckId: "core-spider-man-justice" }, { starterDeckId: "core-she-hulk-aggression" }],
      seed: 2026,
    });
    const created = createGame(config, CORE_DEPS);
    if (!created.ok) throw new Error(created.error.message);
    const { game, trail } = answer(created.state, [2, 4]);
    let tracker = track(emptySetupWalkthroughTracker(), ordinary(0, created.events, []), created.state);
    const reveals = tracker.log.revealedInstanceIds;
    const creationLines = tracker.log.log.lines.map(shownLine).map((line) => line.text);
    expect(reveals).toHaveLength(1);
    expect(creationLines.length).toBeGreaterThan(0);

    const commandsOnly = trail.flatMap((entry) => entry.events);
    tracker = track(
      tracker,
      { version: 2, lastEvents: [], resumedHistory: commandsOnly, commandTrail: trail, creationEvents: created.events },
      game,
    );
    expect(tracker.log.revealedInstanceIds).toEqual(reveals);
    expect(
      tracker.log.log.lines
        .map(shownLine)
        .map((line) => line.text)
        .slice(0, creationLines.length),
    ).toEqual(creationLines);
    expect(discardLines(tracker)).toHaveLength(6);
    expect(tracker.base).toBe(created.events);

    // Undo back to after the first move: the reveal and creation lines stay, the undone mulligan goes.
    tracker = track(
      tracker,
      { ...ordinary(1, [], trail.slice(0, 1)), creationEvents: created.events },
      answer(created.state, [2]).game,
    );
    expect(tracker.log.revealedInstanceIds).toEqual(reveals);
    expect(
      tracker.log.log.lines
        .map(shownLine)
        .map((line) => line.text)
        .slice(0, creationLines.length),
    ).toEqual(creationLines);
    expect(discardLines(tracker)).toHaveLength(2);
    expect(tracker.log.mulliganedCounts).toEqual({ [playerId("p1")]: 2 });
  });

  test("the same update notified again changes nothing", () => {
    const created = twoSeats();
    const { game, trail } = answer(created.state, [2]);
    const update = ordinary(1, trail[0]!.events, trail);
    const tracker = track(started(created), update, game);
    expect(track(tracker, update, game)).toBe(tracker);
  });

  test("a host Undo that cuts the trail takes the mulligan's lines and count with it", () => {
    const created = twoSeats();
    const { game, trail } = answer(created.state, [2, 4]);
    let tracker = started(created);
    tracker = track(tracker, ordinary(1, trail[0]!.events, trail.slice(0, 1)), game);
    tracker = track(tracker, ordinary(2, trail[1]!.events, trail), game);
    expect(discardLines(tracker)).toHaveLength(6);
    // Undo back to after the first move: the store absorbs the rewind with the trail cut to it.
    const back = answer(created.state, [2]).game;
    tracker = track(tracker, ordinary(1, [], trail.slice(0, 1)), back);
    expect(tracker.log.mulliganedCounts).toEqual({ [playerId("p1")]: 2 });
    expect(discardLines(tracker)).toHaveLength(2);
    expect(tracker.log.seed).not.toBeNull();
  });

  test("a catch-up rebuilds from its history: no line twice, none lost, the seed kept", () => {
    const created = twoSeats();
    const { game, trail } = answer(created.state, [2, 1]);
    let tracker = track(started(created), ordinary(1, trail[0]!.events, trail.slice(0, 1)), game);
    const seed = tracker.log.seed;
    const history = [...created.events, ...trail.flatMap((entry) => entry.events)];
    tracker = track(
      tracker,
      { version: 2, lastEvents: [], resumedHistory: history, commandTrail: trail, creationEvents: null },
      game,
    );
    expect(discardLines(tracker)).toHaveLength(3);
    expect(tracker.log.seed).toBe(seed);
    expect(tracker.log.mulliganedCounts).toEqual({ [playerId("p1")]: 2, [playerId("p2")]: 1 });
    // A history without the creation's events (a guest's catch-up) keeps the seed already seen.
    const bare = track(
      tracker,
      {
        version: 2,
        lastEvents: [],
        resumedHistory: trail.flatMap((entry) => entry.events),
        commandTrail: trail,
        creationEvents: null,
      },
      game,
    );
    expect(bare.log.seed).toBe(seed);
  });

  test("a reconnect to a log the host cut and played again, at the same count, replaces the lines and counts", () => {
    const created = twoSeats();
    const before = answer(created.state, [2]);
    let tracker = track(
      emptySetupWalkthroughTracker(),
      {
        version: 1,
        lastEvents: [],
        resumedHistory: [...created.events, ...before.trail[0]!.events],
        commandTrail: before.trail,
        creationEvents: null,
      },
      before.game,
    );
    expect(tracker.log.mulliganedCounts).toEqual({ [playerId("p1")]: 2 });
    // While this guest was away the host undid that mulligan and kept all instead: still one command.
    const after = answer(created.state, [0]);
    tracker = track(
      tracker,
      {
        version: 1,
        lastEvents: [],
        resumedHistory: [...created.events, ...after.trail[0]!.events],
        commandTrail: after.trail,
        creationEvents: null,
      },
      after.game,
    );
    expect(tracker.log.mulliganedCounts).toEqual({});
    expect(discardLines(tracker)).toHaveLength(0);
    expect(setupWalkthroughViewOf(after.game, tracker.log, CORE_DEPS, CARDS_BY_ID).seats[0]!.statusLabel).toBe(
      "Kept 6 · ready",
    );
  });
});

describe("setupProgressOf: every setup step kind has a place (#1677)", () => {
  const cases: readonly (readonly [GameStep, string])[] = [
    [{ phase: "setup", kind: "campaignWindow", window: "beforeScenarioSetup" }, "beforeScenario"],
    [{ phase: "setup", kind: "scenarioSetup" }, "beforeScenario"],
    [{ phase: "setup", kind: "campaignWindow", window: "afterScenarioSetup" }, "resolvingSetup"],
    [{ phase: "setup", kind: "campaignWindow", window: "beforeStartingHands" }, "resolvingSetup"],
    [{ phase: "setup", kind: "campaignWindow", window: "beforePlayerSetup" }, "resolvingSetup"],
    [{ phase: "setup", kind: "villainSetupAbilities" }, "resolvingSetup"],
    [{ phase: "setup", kind: "scenarioSetupInstructions" }, "resolvingSetup"],
    [{ phase: "setup", kind: "teamScenarioSetup", remainingTeamIds: [] }, "resolvingSetup"],
    [{ phase: "setup", kind: "drawStartingHands" }, "resolvingSetup"],
    [{ phase: "setup", kind: "mulligan", remainingPlayerIds: [] }, "mulligan"],
    [{ phase: "setup", kind: "campaignWindow", window: "afterMulligans" }, "playerSetup"],
    [{ phase: "setup", kind: "playerSetupAbilities" }, "playerSetup"],
  ];
  test.each(cases)("%j is %s", (step, progress) => {
    expect(setupProgressOf(step)).toBe(progress);
  });
});

describe("Tower Defense while The Armies of Thanos 2A searches for Besiegers (#1677)", async () => {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "tower-defense",
    difficulty: "standard",
    players: [{ starterDeckId: "spectrum-leadership" }],
    seed: 11,
  });
  const state = store.state.game!;
  const deps = gameDeps();
  const view = () => setupWalkthroughViewOf(state, emptySetupWalkthroughLog(), deps, gameCardsById());
  afterEach(() => useEnglish());

  test("the checklist is on the setup cards: hands and first player are still ahead", () => {
    expect(view().checklist.map((item) => item.state)).toEqual(["done", "done", "current", "pending", "pending"]);
    expect(view().stepLabel).toBe("Step 3 of 5 · resolving setup cards and abilities");
  });

  test("no seat has kept anything before the hands are dealt", () => {
    expect(view().handsDealt).toBe(false);
    expect(view().seats[0]).toMatchObject({ state: "waiting", statusLabel: "Waiting for a hand" });
    expect(view().setupLog.some((line) => line.text.startsWith("Opening hands dealt"))).toBe(false);
  });

  test("the copies are picked for the player, nobody is asked", () => {
    const choice = state.pendingChoice!;
    const decision = decideSoleTargetAnswer(choice, {
      leaving: false,
      replay: false,
      villainPhaseOpen: false,
      local: true,
      busy: false,
      remembered: false,
    });
    expect(decision).toEqual({ kind: "answer", optionId: choice.options[0]!.optionId });
  });

  test("were it asked, the sheet would name side 2A and quote its When Revealed", () => {
    const choice = state.pendingChoice!;
    expect(choiceHeaderOf(state, choice, deps, "Choose cards").subtitle).toContain("(2A)");
    const panel = choiceSourcePanelOf(state, choice, state.firstPlayerId, deps)!;
    expect(panel.name).toBe("The Armies of Thanos (2A)");
    // Its B side is the one on the table, so a tap on the card opens the sheet turned over.
    expect(panel.otherSide?.face).toMatchObject({ kind: "mainSchemeStage", side: "A" });
    expect(panel.rulesText).toContain("searches the encounter deck for a copy of Black Order Besieger");
  });

  test("Spanish: the caption, chips and seat status are translated", () => {
    useSpanish();
    expect(view().stepLabel).toBe("Paso 3 de 5 · resolviendo cartas y capacidades de preparación");
    expect(view().seats[0]!.statusLabel).toBe("Esperando la mano");
    expect(view().checklist[3]!.label).toBe("Manos iniciales — renovar la mano");
  });
});
