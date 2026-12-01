/**
 * Issue #1118: in the reporter's Ebony Maw game, Hercules revealed Channeling Trance and the log then showed his whole
 * deck "discarded from the top of their deck", which read as the treachery milling it. The engine was right: Channeling
 * Trance took Fireball's last invocation counter, Fireball dealt 4 damage and defeated Hercules, and his elimination put
 * every card he owns in his discard pile (RRG 1.8 "Player Elimination", p. 34, step 4). The cleanup now has no line per
 * card; the "out of the game" line says the hand and deck went with him. This replays the reporter's game.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, test } from "vitest";
import { applyCommands, type Command, type GameEvent, type GameState, type PlayerId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { MemoryGameStorage } from "../engine/game-storage.js";
import { EngineSessionCore } from "../engine/session-core.js";
import { appendEvents, emptyLog } from "./log-lines.js";

const replay = JSON.parse(readFileSync(new URL("./fixtures/issue-1118-replay.json", import.meta.url), "utf8")) as {
  readonly config: Parameters<EngineSessionCore["start"]>[0];
  readonly commands: readonly { readonly command: Command }[];
};

let end: GameState;
let p1: PlayerId;
let live: readonly string[];
let history: readonly GameEvent[];

beforeAll(async () => {
  const core = new EngineSessionCore({ storage: new MemoryGameStorage() });
  await core.start(replay.config);
  let state = core.save().initialState;
  p1 = state.players[0]!.playerId;
  let log = emptyLog();
  const events: GameEvent[] = [];
  for (const { command } of replay.commands) {
    const result = applyCommands(state, [command], POOL_DEPS);
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
    events.push(...result.events);
    log = appendEvents(log, result.events, state, p1, POOL_DEPS);
  }
  end = state;
  live = log.lines.map((line) => line.text);
  history = events;
}, 60_000);

const folded = (): string[] =>
  appendEvents(emptyLog(), history, end, p1, POOL_DEPS, Number.POSITIVE_INFINITY).lines.map((line) => line.text);

describe("issue #1118: the reporter's game", () => {
  test("Fireball's last counter defeats Hercules, and the game is lost", () => {
    const trance = live.indexOf("You revealed Channeling Trance.");
    expect(trance).toBeGreaterThan(0);
    expect(live.slice(trance + 1, trance + 6)).toEqual([
      "Manipulation loses 1 invocation counter.",
      "Fireball loses 1 invocation counter.",
      "Fireball left play.",
      "Hercules took 4 damage from Fireball.",
      "Hercules was defeated.",
    ]);
    expect(end.outcome).toMatchObject({ result: "loss", reason: "allPlayersDefeated" });
  });

  test("the elimination's cleanup has no mill line per card, live or folded", () => {
    for (const lines of [live, folded()]) {
      expect(lines.filter((line) => line.includes("from the top of your deck"))).toEqual([]);
      expect(lines).toContain("You are out of the game, with your hand, deck and discard pile.");
    }
  });
});
