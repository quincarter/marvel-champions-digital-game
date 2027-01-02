/** After a reload the log is kept as it was at each command, as it is while playing: Undo and its buttons read it. */
import { describe, expect, it, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { MemoryGameStorage } from "../engine/game-storage.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { appendEvents, emptyLog, type LogState } from "./log-lines.js";
import { appendCardHistory, emptyCardHistoryLog } from "./card-history.js";
import { commandPoints, commandsMissed, takeHandOver, type TableRecords } from "./resumed-log.js";
import { NO_REFILL, trackRefill } from "./villain-end-of-turn.js";

/** Moves tried, on the way through the first villain phase to the second turn. */
const TRIES = 40;
/** Fewer lines than the game writes, so the oldest are let go on the way. */
const LIMIT = 8;

it("keeps the log a reload finds at each command as a game played on has it", async () => {
  const storage = new MemoryGameStorage();
  const host = new LocalEngineHost(storage);
  const store = new SessionStore(host);
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 2026,
  });
  const viewer = store.state.perspectiveId!;
  const live: LogState[] = [];
  const refills: unknown[] = [];
  let refill = NO_REFILL;
  const record = (): void => {
    const { lastEvents, game } = store.state;
    live.push(appendEvents(live.at(-1) ?? emptyLog(), lastEvents, game!, viewer, POOL_DEPS, LIMIT));
    refill = trackRefill(refill, lastEvents).tracker;
    refills.push(refill);
  };
  record();
  for (let step = 0; step < TRIES && store.state.legal; step++) {
    const { version, legal } = store.state;
    const { actions } = legal;
    if (actions.kind === "turn" && store.state.game!.round > 1) break;
    if (actions.kind === "choice") {
      const { choice } = actions;
      await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
    } else if (actions.kind === "turn") {
      const wanted = step % 5 === 4 ? ["endTurn"] : ["playCard", "changeForm", "endTurn"];
      const move = wanted.flatMap((kind) => actions.legal.filter((entry) => entry.action.kind === kind))[0]!;
      await store.dispatch(move.example);
    }
    if (store.state.version > version) record();
  }
  expect(store.state.game!.round).toBeGreaterThan(1);
  expect(store.state.game!.outcome).toBeFalsy();
  expect(live.at(-1)!.nextId).toBeGreaterThan(2 * LIMIT);

  await host.flushed();
  const reloaded = new SessionStore(new LocalEngineHost(storage));
  await reloaded.resume((await storage.list())[0]!.id);
  const { resumedHistory, lastEvents, commandTrail, game } = reloaded.state;
  expect(lastEvents).toEqual([]);
  const points = commandPoints(
    resumedHistory.length,
    commandTrail.map(({ events }) => events),
  );
  expect(points.map(({ version }) => version)).toEqual(live.slice(1).map((_, version) => version));
  const kept = new Map<number, LogState>();
  const whole = appendEvents(
    emptyLog(),
    resumedHistory,
    game!,
    viewer,
    POOL_DEPS,
    LIMIT,
    undefined,
    undefined,
    points.map(({ start }) => start),
    (log, at) => kept.set(at, log),
  );
  for (const { version, start } of points) {
    expect([version, kept.get(start)]).toEqual([version, live[version]]);
  }
  expect(whole).toEqual(live.at(-1));
  // The refill counts from the first command, as the setup's draws are none of it.
  expect(points.slice(1).map((point) => point.refill)).toEqual(refills.slice(1, -1));
});

describe("commandsMissed (#1827)", () => {
  const trail = [0, 1, 2, 3].map((n) => ({ events: [{ type: `e${n}` } as never] }));
  const types = (from: number | null, version: number) =>
    commandsMissed(trail, from, version).map((events) => events.map((event) => event.type as string));

  test("from the command that ended setup up to, not including, the latest", () => {
    expect(types(2, 4)).toEqual([["e1"], ["e2"]]);
    // A host's latest command joins the trail a beat late.
    expect(commandsMissed(trail.slice(0, 3), 2, 4)).toHaveLength(2);
  });
  test("nothing when the latest ended setup, after an Undo past it, or with no hand-over", () => {
    expect(types(4, 4)).toEqual([]);
    expect(types(4, 2)).toEqual([]);
    expect(types(null, 4)).toEqual([]);
  });
});

describe("takeHandOver (#1827)", () => {
  it("keeps the records as they stood before each command an Undo can take back, the latest among them", async () => {
    const store = new SessionStore(new LocalEngineHost(new MemoryGameStorage()));
    await store.start({
      scenarioId: "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "core-spider-man-justice" }],
      seed: 7,
    });
    await store.resolveChoice([]);
    const from = store.state.version;
    for (const kind of ["changeForm", "endTurn"]) {
      const { actions } = store.state.legal!;
      if (actions.kind !== "turn") throw new Error(`no turn: ${actions.kind}`);
      await store.dispatch(actions.legal.find((entry) => entry.action.kind === kind)!.example);
    }
    const { commandTrail: trail, version, game, perspectiveId } = store.state;
    expect(version).toBe(from + 2);
    const append = (log: LogState, events: Parameters<typeof appendEvents>[1]): LogState =>
      appendEvents(log, events, game!, perspectiveId, POOL_DEPS);
    // The command that ended setup first, as live play would have logged them.
    const logs = [emptyLog()];
    const histories = [emptyCardHistoryLog()];
    for (const { events } of trail.slice(from - 1)) {
      logs.push(append(logs.at(-1)!, events));
      histories.push(appendCardHistory(histories.at(-1)!, events));
    }
    const handOver = (from: number) => {
      const logAt = new Map<number, TableRecords>();
      const input = { trail, from, version, lastEvents: [], log: logs[0]!, cardHistory: histories[0]!, logAt, append };
      return { ...takeHandOver(input), logAt };
    };

    const { logAt, log, cardHistory } = handOver(from);
    expect([...logAt.keys()]).toEqual([from - 1, from, from + 1]);
    const kept = [...logAt.values()];
    expect(kept.map((records) => records.log)).toEqual(logs.slice(0, 3));
    expect(kept.map((records) => records.cardHistory)).toEqual(histories.slice(0, 3));
    expect([log, cardHistory]).toEqual([logs[2], histories[2]]);

    // Handed over at once, with nothing missed: the latest can still be taken back.
    expect([...handOver(version).logAt.keys()]).toEqual([version - 1]);
    // Undone past the command that ended setup.
    expect([...handOver(version + 1).logAt.keys()]).toEqual([]);
  });
});

describe("takeHandOver after an Undo during the wait (#1827)", () => {
  it("takes the newest command from the trail, as the Undo's update has no events", async () => {
    const store = new SessionStore(new LocalEngineHost(new MemoryGameStorage()));
    await store.start({
      scenarioId: "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "core-spider-man-justice" }],
      seed: 7,
    });
    await store.resolveChoice([]);
    const from = store.state.version;
    const { actions } = store.state.legal!;
    if (actions.kind !== "turn") throw new Error(`no turn: ${actions.kind}`);
    await store.dispatch(actions.legal.find((entry) => entry.action.kind === "changeForm")!.example);
    expect(await store.rewindTo(from)).toBe(true);
    const { commandTrail: trail, version, lastEvents, game, perspectiveId } = store.state;
    expect([version, lastEvents]).toEqual([from, []]);

    const append = (log: LogState, events: Parameters<typeof appendEvents>[1]): LogState =>
      appendEvents(log, events, game!, perspectiveId, POOL_DEPS);
    const logAt = new Map<number, TableRecords>();
    const input = { trail, from, version, lastEvents, logAt, append };
    const handed = takeHandOver({ ...input, log: emptyLog(), cardHistory: emptyCardHistoryLog() });
    // The command that ended setup, which nothing else would bring.
    expect(handed.latest).toEqual(trail[from - 1]!.events);
    expect(handed.latest.length).toBeGreaterThan(0);
    expect([...logAt.keys()]).toEqual([from - 1]);

    // A trail a beat late leaves the update's own events; so does an Undo past the command that ended setup.
    const own = [{ type: "roundStarted", round: 1 } as const];
    const late = { ...input, trail: trail.slice(0, -1), lastEvents: own, logAt: new Map<number, TableRecords>() };
    expect(takeHandOver({ ...late, log: emptyLog(), cardHistory: emptyCardHistoryLog() }).latest).toBe(own);
    const past = { ...input, from: version + 1, lastEvents: own, logAt: new Map<number, TableRecords>() };
    expect(takeHandOver({ ...past, log: emptyLog(), cardHistory: emptyCardHistoryLog() }).latest).toBe(own);
    expect(past.logAt.size).toBe(0);
  });
});
