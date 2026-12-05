import type { GameState, PendingChoice } from "@mc/engine";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { POOL_DEPS } from "../content/pool.js";

/**
 * `attackTargetNoteOf`'s wording per cause (issue #1236), with the engine's answers stood in: which enemies the choice
 * left out (`choiceExclusions`) and which rule forbids the attack (`attackForbiddenBy`). The real engine path, Face the
 * Past against Rhino, is `store/dev-attack-barred-game.test.ts`.
 */
const engine = vi.hoisted(() => ({
  excluded: [] as { instanceId: string; reason: string }[],
  forbiddenBy: null as string | null,
  guardMinion: null as string | null,
}));

vi.mock("@mc/engine", async (original) => ({
  ...(await original<typeof import("@mc/engine")>()),
  choiceExclusions: () => engine.excluded,
  attackForbiddenBy: () => (engine.forbiddenBy ? { byInstanceId: engine.forbiddenBy, basicOnly: false } : null),
  cardsInPlay: () => ["villain", "minion", "guard"],
  isMinion: (_: GameState, id: string) => id !== "villain",
  isVillain: (_: GameState, id: string) => id === "villain",
  hasKeyword: (_: GameState, id: string) => id === engine.guardMinion,
  faceVisible: () => true,
}));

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
    engine.forbiddenBy = null;
    engine.guardMinion = null;
  });

  test("nothing left out: no note", () => {
    expect(attackTargetNoteOf(state, choice, POOL_DEPS)).toBeNull();
  });

  test("a rule's card is named", () => {
    engine.excluded = [{ instanceId: "villain", reason: "cannotBeAttacked" }];
    engine.forbiddenBy = "rule";
    expect(attackTargetNoteOf(state, choice, POOL_DEPS)).toBe("Rhino can't be attacked: Face the Past stops it.");
  });

  test("an engaged guard minion is named for the villain", () => {
    engine.excluded = [{ instanceId: "villain", reason: "cannotBeAttacked" }];
    engine.guardMinion = "guard";
    expect(attackTargetNoteOf(state, choice, POOL_DEPS)).toBe(
      "Rhino can't be attacked while Armored Guard (guard) is engaged with you.",
    );
  });

  test("guard is never the reason for a minion: the plain line", () => {
    engine.excluded = [{ instanceId: "minion", reason: "cannotBeAttacked" }];
    engine.guardMinion = "guard";
    expect(attackTargetNoteOf(state, choice, POOL_DEPS)).toBe("Hydra Mercenary can't be attacked right now.");
  });

  test("other exclusion reasons and other prompts say nothing", () => {
    engine.excluded = [{ instanceId: "minion", reason: "wrongCategory" }];
    expect(attackTargetNoteOf(state, choice, POOL_DEPS)).toBeNull();
    engine.excluded = [{ instanceId: "villain", reason: "cannotBeAttacked" }];
    const cards = { ...choice, prompt: { kind: "chooseCards", slot: "x" } } as PendingChoice;
    expect(attackTargetNoteOf(state, cards, POOL_DEPS)).toBeNull();
  });
});
