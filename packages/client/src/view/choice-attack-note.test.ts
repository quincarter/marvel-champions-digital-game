import type { GameState, PendingChoice } from "@mc/engine";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { POOL_DEPS } from "../content/pool.js";

/**
 * `attackTargetNoteOf`'s wording per cause (issue #1236), with the engine's answer stood in: which enemies the choice
 * left out and what bars the attacker the choice names (`choiceExclusions`, its `attack.bar`). The real engine path, Face the
 * Past against Rhino, is `store/dev-attack-barred-game.test.ts`.
 */
const engine = vi.hoisted(() => ({
  excluded: [] as { instanceId: string; reason: string; attack?: { attackerInstanceId: string; bar: unknown } }[],
}));

vi.mock("@mc/engine", async (original) => ({
  ...(await original<typeof import("@mc/engine")>()),
  choiceExclusions: () => engine.excluded,
  faceVisible: () => true,
}));

/** The villain left out, the engine naming `bar` as what keeps `attacker` from attacking it. */
const barredVillain = (bar: unknown, attacker = "hero") => ({
  instanceId: "villain",
  reason: "cannotBeAttacked",
  attack: { attackerInstanceId: attacker, bar },
});

const { attackTargetNoteOf } = await import("./choice-tile-notes.js");

const card = (instanceId: string, cardId: string, engagedWith: string | null = null) => ({
  instanceId,
  cardId,
  engagedWith,
  faceup: true,
  flipped: false,
  facedownAs: null,
});
const state = {
  players: [{ playerId: "p1", identity: { instanceId: "hero" } }],
  pendingChoice: { choiceId: "c1" },
  cardPool: {
    v: { id: "v", name: "Rhino", type: "villain" },
    m: { id: "m", name: "Hydra Mercenary", type: "minion" },
    g: { id: "g", name: "Armored Guard", type: "minion" },
    f: { id: "f", name: "Face the Past", type: "event" },
  },
  instances: {
    villain: card("villain", "v"),
    minion: card("minion", "m", "p1"),
    guard: card("guard", "g", "p1"),
    rule: card("rule", "f"),
  },
  villains: [],
  mainScheme: { instanceId: "scheme" },
  gameAreas: [],
  villainArea: [],
} as unknown as GameState;
const choice = { choiceId: "c1", playerId: "p1", prompt: { kind: "chooseTarget", slot: "enemy" } } as PendingChoice;

describe("why an enemy is missing from an attack's targets (issue #1236)", () => {
  beforeEach(() => {
    engine.excluded = [];
  });

  test("nothing left out: no note", () => {
    expect(attackTargetNoteOf(state, choice, POOL_DEPS)).toBeNull();
  });

  test("a rule's card is named", () => {
    engine.excluded = [barredVillain({ kind: "rule", byInstanceId: "rule" })];
    expect(attackTargetNoteOf(state, choice, POOL_DEPS)).toBe("Rhino can't be attacked: Face the Past stops it.");
  });

  test("an engaged guard minion is named for the villain", () => {
    engine.excluded = [barredVillain({ kind: "guard", byInstanceId: "guard" })];
    expect(attackTargetNoteOf(state, choice, POOL_DEPS)).toBe(
      "Rhino can't be attacked while Armored Guard (guard) is engaged with you.",
    );
  });

  test("no named cause (an attack cost): the plain line", () => {
    engine.excluded = [barredVillain({ kind: "cost" }, "ally")];
    expect(attackTargetNoteOf(state, choice, POOL_DEPS)).toBe("Rhino can't be attacked right now.");
  });

  test("other exclusion reasons and other prompts say nothing", () => {
    engine.excluded = [{ instanceId: "minion", reason: "wrongCategory" }];
    expect(attackTargetNoteOf(state, choice, POOL_DEPS)).toBeNull();
    // Can't take an attack in progress (a redirect): the engine names no attacker, so no "can't be attacked" line.
    engine.excluded = [{ instanceId: "minion", reason: "cannotBeAttacked" }];
    expect(attackTargetNoteOf(state, choice, POOL_DEPS)).toBeNull();
    engine.excluded = [barredVillain(null)];
    const cards = { ...choice, prompt: { kind: "chooseCards", slot: "x" } } as PendingChoice;
    expect(attackTargetNoteOf(state, cards, POOL_DEPS)).toBeNull();
  });
});
