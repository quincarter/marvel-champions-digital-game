/**
 * Issue #1135 (play notes, section 7): log lines that say why something happened.
 */

import { activeVillain } from "@mc/engine";
import { shownLine } from "./log-words.js";
import { beforeAll, describe, expect, test } from "vitest";
import type { GameEvent, GameState, InstanceId, PlayerId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { appendEvents, emptyLog } from "./log-lines.js";

let state: GameState;
let p1: PlayerId;
let villain: InstanceId;
let identity1: InstanceId;

beforeAll(async () => {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 3,
  });
  state = store.state.game!;
  p1 = state.players[0]!.playerId;
  villain = activeVillain(state).instanceId;
  identity1 = state.players[0]!.identity.instanceId;
}, 30_000);

const lines = (events: readonly GameEvent[]): string[] =>
  appendEvents(emptyLog(), events, state, p1, POOL_DEPS)
    .lines.map(shownLine)
    .map((line) => line.text);

const attack = (keyword?: "quickstrike"): GameEvent => ({
  type: "triggerEvent",
  phase: "initiated",
  event: {
    kind: "enemyAttack",
    enemyInstanceId: villain,
    attackedPlayerId: p1,
    targetPlayerId: p1,
    targetInstanceId: identity1,
    ...(keyword ? { keyword } : {}),
  },
});

describe("quickstrike", () => {
  test("a quickstrike attack says so", () => {
    const out = lines([attack("quickstrike")]);
    expect(out.filter((l) => / attacks /.test(l))).toEqual([expect.stringMatching(/ attacks you \(Quickstrike\)\.$/)]);
  });
  test("an effect's attack without the keyword reads as before", () => {
    const out = lines([attack()]);
    expect(out.filter((l) => / attacks /.test(l))).toEqual([expect.stringMatching(/ attacks you\.$/)]);
  });
});
