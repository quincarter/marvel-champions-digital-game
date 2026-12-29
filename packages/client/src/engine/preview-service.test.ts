import { describe, expect, test, vi } from "vitest";
import {
  applyCommands,
  playPayment,
  preview,
  type Command,
  type GameState,
  type OutcomePreview,
  type InstanceId,
  type PlayPayment,
  type PlayPaymentQuestion,
  type PlayerId,
} from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { headerOf } from "../live/live-publisher.js";
import { SeatCore } from "../live/seat-core.js";
import { loadedPacks } from "../packs/pack-registry.js";
import { ENCHANTRESS_CONFIG } from "../store/dev-enchantress-game.js";
import type { EngineHost, SessionConfig } from "./host.js";
import { LocalEngineHost } from "./local-host.js";
import { MemoryGameStorage } from "./game-storage.js";
import { PreviewService } from "./preview-service.js";
import { PREVIEW_UNAVAILABLE } from "../view/previews.js";
import { EngineSessionCore } from "./session-core.js";

// Watched, not replaced: the secrecy tests read the state each probe was run on.
vi.mock("@mc/engine", async (importOriginal) => {
  const engine = await importOriginal<typeof import("@mc/engine")>();
  return { ...engine, preview: vi.fn(engine.preview), playPayment: vi.fn(engine.playPayment) };
});

const ANSWER: OutcomePreview = { stop: { kind: "complete" }, events: [], counters: [], outcome: null };
const command = (n: number): Command => ({ type: "endTurn", playerId: `p${n}` as PlayerId });
const settled = () => new Promise<void>((resolve) => setTimeout(resolve, 5));

/** A host that holds each question until the test answers it, and a table the test can change. */
function fake() {
  const asked: {
    command: Command;
    version: number;
    answer: (result: OutcomePreview | null) => void;
    fail: (error: Error) => void;
  }[] = [];
  const host = {
    preview: (given: Command, version: number) =>
      new Promise<OutcomePreview | null>((answer, fail) => asked.push({ command: given, version, answer, fail })),
  } as unknown as EngineHost;
  const table = { host, state: {} as GameState | null, version: 1 };
  const service = new PreviewService(() => table);
  let told = 0;
  service.subscribe(() => (told += 1));
  const ask = (n: number) => service.ask(table.state!, command(n), POOL_DEPS);
  return { asked, table, ask, told: () => told, service };
}

describe("the preview service", () => {
  test("asks the host one question at a time and tells its listeners once for the batch", async () => {
    const { asked, ask, told } = fake();
    expect([ask(1), ask(2), ask(3)]).toEqual([null, null, null]);
    // A command sent now has one question ahead of it, never the queue.
    expect(asked).toHaveLength(1);
    asked[0]!.answer(ANSWER);
    await settled();
    expect(asked).toHaveLength(2);
    expect(told()).toBe(0);
    asked[1]!.answer(ANSWER);
    await settled();
    asked[2]!.answer(ANSWER);
    await settled();
    expect(told()).toBe(1);
    expect([ask(1), ask(2), ask(3)]).toEqual([ANSWER, ANSWER, ANSWER]);
    // Known answers ask nothing again.
    expect(asked).toHaveLength(3);
  });

  test("drops an answer for a state that has gone, and the questions queued for it", async () => {
    const { asked, table, ask, told } = fake();
    ask(1);
    ask(2);
    table.state = {} as GameState;
    table.version = 2;
    asked[0]!.answer(ANSWER);
    await settled();
    expect(asked).toHaveLength(1);
    expect(told()).toBe(0);
    expect(ask(1)).toBeNull();
    expect(asked[1]).toMatchObject({ version: 2 });
  });

  test("what a play may be paid with is asked once for the state and card, in the same queue", async () => {
    const asked: { version: number; answer: (read: PlayPayment) => void }[] = [];
    const host = {
      playPayment: (_question: PlayPaymentQuestion, version: number) =>
        new Promise<PlayPayment>((answer) => asked.push({ version, answer })),
    } as unknown as EngineHost;
    const state = {} as GameState;
    const service = new PreviewService(() => ({ host, state, version: 4 }));
    const question = { playerId: "p1" as PlayerId, cardInstanceId: "c1" as InstanceId };
    const read: PlayPayment = { sources: [], amountDependsOnPayment: false };
    expect(service.askPayment(state, question, POOL_DEPS)).toBeNull();
    expect(service.askPayment(state, question, POOL_DEPS)).toBeNull();
    expect(asked.map((each) => each.version)).toEqual([4]);
    asked[0]!.answer(read);
    await settled();
    expect(service.askPayment(state, question, POOL_DEPS)).toEqual(read);
    expect(service.askPayment({} as GameState, question, POOL_DEPS)).toBeNull();
    expect(asked).toHaveLength(1);
  });

  test("a question the host cannot answer, or fails on, is unavailable: said at once and not asked again", async () => {
    const { asked, ask, told } = fake();
    ask(1);
    ask(2);
    asked[0]!.answer(null);
    await settled();
    // Not held back for the question still out: a stalled host answers each only after its own deadline.
    expect(told()).toBe(1);
    asked[1]!.fail(new Error("no"));
    await settled();
    expect(told()).toBe(2);
    expect([ask(1), ask(2)]).toEqual([PREVIEW_UNAVAILABLE, PREVIEW_UNAVAILABLE]);
    expect(asked).toHaveLength(2);
  });

  test("the targets answered ahead go to the host with the command, and each is its own question", async () => {
    const answered: unknown[] = [];
    const host = {
      preview: (_command: Command, version: number, answers: unknown) => {
        answered.push([version, answers]);
        return Promise.resolve(ANSWER);
      },
    } as unknown as EngineHost;
    const table = { host, state: {} as GameState | null, version: 4 };
    const service = new PreviewService(() => table);
    const at = (target: string) => service.ask(table.state!, command(1), POOL_DEPS, [[target as never]]);
    expect([at("a"), at("b"), service.ask(table.state!, command(1), POOL_DEPS)]).toEqual([null, null, null]);
    await settled();
    await settled();
    expect(answered).toEqual([
      [4, [["a"]]],
      [4, [["b"]]],
      [4, undefined],
    ]);
    expect(at("a")).toEqual(ANSWER);
  });

  test("released, it forgets the state and its answers", async () => {
    const { asked, ask, service } = fake();
    ask(1);
    ask(2);
    service.release();
    asked[0]!.answer(ANSWER);
    await settled();
    // The queued question went with it, and nothing is remembered: the same question is asked afresh.
    expect(asked).toHaveLength(1);
    expect(ask(1)).toBeNull();
    expect(asked).toHaveLength(2);
  });

  test("a state that is not the one on the table is never asked about", () => {
    const { asked, table } = fake();
    const service = new PreviewService(() => table);
    expect(service.ask({} as GameState, command(1), POOL_DEPS)).toBeNull();
    expect(asked).toHaveLength(0);
  });
});

const CONFIG: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-spider-man-justice" }],
  seed: 7,
  watchable: true,
  room: "room00000001",
  roomPlayMode: "host",
};

/** Taking a mulligan draws from the deck: the one command of an opening table whose outcome is partly hidden. */
function mulligan(state: GameState): Command {
  const choice = state.pendingChoice!;
  return {
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.choiceId,
    selectedOptionIds: choice.options.slice(0, 2).map((option) => option.optionId),
  };
}

describe("a preview worked out by a host", () => {
  test("is what the table's own state would have said, and only at the version asked", async () => {
    const host = new LocalEngineHost();
    const update = await host.start(CONFIG);
    const asked = mulligan(update.state);
    const answer = await host.preview(asked, update.version);
    expect(answer).toEqual(preview(update.state, asked, POOL_DEPS));
    expect(answer!.stop.kind).toBe("hiddenInformation");
    expect(await host.preview(asked, update.version + 1)).toBeNull();
    expect(await host.preview(asked, update.version + 1, [[]])).toBeNull();

    const player = update.state.players[0]!;
    const question = { playerId: player.playerId, cardInstanceId: player.hand[0]! };
    expect(await host.playPayment(question, update.version)).toEqual(playPayment(update.state, POOL_DEPS, question));
    expect(await host.playPayment(question, update.version + 1)).toBeNull();
  });
});

/** A game with something to hide: what its authority holds that no table may. */
const SECRETS = [
  {
    name: "a hidden pile (Baron Zemo's envelopes)",
    config: { ...CONFIG, scenarioId: "baron-zemo" },
    held: (state: GameState) =>
      Object.values(state.hiddenPiles ?? {})
        .flat()
        .map(String),
    shown: (state: GameState) =>
      Object.values(state.hiddenPiles ?? {})
        .flat()
        .map(String),
  },
  {
    name: "a hidden reverse (Enchantress's Hypnotic Gazes)",
    config: { ...CONFIG, ...ENCHANTRESS_CONFIG },
    held: gazes,
    shown: gazes,
  },
];

function gazes(state: GameState): string[] {
  return [
    ...new Set(
      Object.values(state.instances)
        .filter((instance) => instance.reverseHidden)
        .map((instance) => String(instance.cardId)),
    ),
  ];
}

/** The answer to the opening mulligan with nothing sent back: a probe every one of these games has. */
const keep = (state: GameState): Command => ({
  type: "resolveChoice",
  playerId: state.pendingChoice!.playerId,
  choiceId: state.pendingChoice!.choiceId,
  selectedOptionIds: [],
});

describe.each(SECRETS)("what a host previews on, with $name", ({ config, held, shown }) => {
  /** The host's own game, replayed: the authority's state, secrets and all. */
  const authority = async () => {
    const core = new EngineSessionCore({ storage: new MemoryGameStorage() });
    const started = await core.start(config);
    const saved = core.save();
    const replayed = applyCommands(saved.initialState, saved.commands, POOL_DEPS);
    if (!replayed.ok) throw new Error(replayed.error.message);
    return { core, version: started.snapshot.version, full: replayed.state };
  };
  /** The state the engine was last probed with. */
  const probed = (): GameState => vi.mocked(preview).mock.lastCall![0];
  /** What only the authority knows is not in the probed state: no pile's cards, and no Gaze named but the stand-in. */
  const expectSealed = (full: GameState): void => {
    expect(held(full).length).toBeGreaterThan(1);
    const left = shown(probed());
    expect(left.length).toBeLessThan(held(full).length);
    expect(probed()).not.toHaveProperty("hiddenPiles");
  };

  test("the worker's session probes the sealed state", async () => {
    const { core, version, full } = await authority();
    vi.mocked(preview).mockClear();
    expect(core.preview(keep(full), version, [])).not.toBeNull();
    expect(preview).toHaveBeenCalledTimes(1);
    expect(vi.mocked(preview).mock.lastCall![3]).toEqual([]);
    expectSealed(full);
  }, 120_000);

  test("a guest's seat probes the sealed state", async () => {
    const { core, full } = await authority();
    const live = core.liveGame()!.game;
    const seat = new SeatCore();
    const { snapshot, cardPool } = seat.open(
      { header: headerOf(live), commands: live.commands, checksums: live.checksums ?? {}, packs: loadedPacks() },
      "open",
    );
    vi.mocked(preview).mockClear();
    const answer = seat.preview(keep(full), snapshot.version, []);
    expect(preview).toHaveBeenCalledTimes(1);
    expect(vi.mocked(preview).mock.lastCall![3]).toEqual([]);
    expectSealed(full);
    // And it is what the guest's own table would have said.
    expect(answer).toEqual(preview({ ...snapshot.state, cardPool } as GameState, keep(full), POOL_DEPS));
    expect(seat.preview(keep(full), snapshot.version + 1)).toBeNull();

    // What a play is paid with is read on the same state.
    const player = snapshot.state.players[0]!;
    const question = { playerId: player.playerId, cardInstanceId: player.hand[0]! };
    vi.mocked(playPayment).mockClear();
    expect(seat.playPayment(question, snapshot.version)).not.toBeNull();
    expect(vi.mocked(playPayment).mock.lastCall![0]).not.toHaveProperty("hiddenPiles");
    expect(seat.playPayment(question, snapshot.version + 1)).toBeNull();
  }, 120_000);
});
