import type { AttackBar, EngineDeps, GameState, InstanceId, PlayerId } from "@mc/engine";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { IllegalReason } from "./highlights.js";

const bars = vi.hoisted(() => ({ value: null as readonly (AttackBar | null)[] | null }));
vi.mock("@mc/engine", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@mc/engine")>()),
  attackTargetBars: () => bars.value,
}));

// The name lookup is `cardName`'s own business (visibility, language): stood in for by the printed name.
vi.mock("./ability-refusal.js", () => ({
  cardName: (state: GameState, id: InstanceId) => state.cardPool[state.instances[id]!.cardId as string]!.name,
}));

const { attackBarTagOf } = await import("./attack-bar-tag.js");

const id = (value: string) => value as InstanceId;
const ARROW = id("arrow");
const FACE = id("face");
const OTHER = id("other");
const GUARD = id("guard");

/** One event in hand with one ability, and the cards a bar can name. */
const state = {
  instances: { [ARROW]: { cardId: "04009" }, [FACE]: { cardId: "49022" }, [OTHER]: { cardId: "x" } },
  cardPool: {
    "04009": { id: "04009", type: "event", name: "Vibranium Arrow", abilities: [{ id: "a" }] },
    "49022": { id: "49022", type: "treachery", name: "Face the Past", abilities: [] },
    x: { id: "x", type: "obligation", name: "Other Rule", abilities: [] },
    s: { type: "support", name: "A Support", abilities: [{ id: "a" }] },
  },
} as unknown as GameState;
const deps = { abilities: { a: { trigger: { kind: "action" } } } } as unknown as EngineDeps;
const P = "p0" as PlayerId;
const NO_TARGET: IllegalReason = {
  code: "no_valid_target",
  message: "this event has no valid target",
} as IllegalReason;

const tag = (reason: IllegalReason | undefined = NO_TARGET, instance: InstanceId = ARROW) =>
  attackBarTagOf(state, deps, P, instance, reason);

describe("attackBarTagOf (issue #1241)", () => {
  beforeEach(() => {
    bars.value = null;
  });

  test("names the card when every enemy the event may aim at is barred by it", () => {
    bars.value = [{ kind: "rule", byInstanceId: FACE }];
    expect(tag()).toBe("Face the Past");
  });

  test("no candidate at all (a minion-only attack with no minion) keeps the plain tag", () => {
    bars.value = [];
    expect(tag()).toBeNull();
  });

  test("an enemy that may be attacked keeps the plain tag", () => {
    bars.value = [{ kind: "rule", byInstanceId: FACE }, null];
    expect(tag()).toBeNull();
  });

  test("a cost bar beside a rule keeps the plain tag", () => {
    bars.value = [{ kind: "rule", byInstanceId: FACE }, { kind: "cost" }];
    expect(tag()).toBeNull();
  });

  test("a guard beside a rule names neither", () => {
    bars.value = [
      { kind: "rule", byInstanceId: FACE },
      { kind: "guard", byInstanceId: GUARD },
    ];
    expect(tag()).toBeNull();
  });

  test("two different rule cards name neither", () => {
    bars.value = [
      { kind: "rule", byInstanceId: FACE },
      { kind: "rule", byInstanceId: OTHER },
    ];
    expect(tag()).toBeNull();
  });

  test("a scenario rule with no card keeps the plain tag", () => {
    bars.value = [{ kind: "rule", byInstanceId: null }];
    expect(tag()).toBeNull();
  });

  test("a card that is not an attack event, or another refusal, keeps the plain tag", () => {
    bars.value = null;
    expect(tag()).toBeNull();
    bars.value = [{ kind: "rule", byInstanceId: FACE }];
    expect(tag({ code: "no_valid_target", message: "some other target" } as IllegalReason)).toBeNull();
    expect(
      tag({ code: "insufficient_resources", message: "this event has no valid target" } as IllegalReason),
    ).toBeNull();
    expect(attackBarTagOf(state, deps, P, ARROW, undefined)).toBeNull();
  });
});
