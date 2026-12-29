/** Which attack or scheme a log line is part of (#659), over the engine's own order of events. */
import type { GameEvent } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { followActivations, NO_ACTIVATIONS, type ActivationOutcome } from "./log-activations.js";

const event = (type: string, more: object): GameEvent => ({ type, ...more }) as unknown as GameEvent;
const trigger = (phase: string, kind: string, more: object = {}): GameEvent =>
  event("triggerEvent", { phase, event: { kind, enemyInstanceId: "rhino", ...more } });
const starts = trigger("initiated", "enemyAttack");
const ends = trigger("resolved", "enemyAttack");
const resolves = event("attackResolved", { enemyInstanceId: "rhino", targetInstanceId: "me" });
const damage = (more: object = {}): GameEvent =>
  event("damageDealt", { sourceInstanceId: "rhino", targetInstanceId: "me", amount: 1, ...more });
const attacked = trigger("initiated", "characterAttacked", { attackerInstanceId: "rhino" });
const dies = event("characterDefeated", { instanceId: "me" });

/** The activation each event is told in, and what each came to. */
function follow(...events: GameEvent[]) {
  let state = NO_ACTIVATIONS;
  const came: Record<string, ActivationOutcome> = {};
  const of = events.map((each) => {
    const step = followActivations(state, each);
    state = step.state;
    if (step.outcome) came[step.outcome.of] = step.outcome.came;
    return step.of;
  });
  return { of, came, open: state.open.length };
}

describe("following an attack", () => {
  it("takes in its damage and the defeat it causes, and ends", () => {
    const { of, came, open } = follow(starts, resolves, damage({ amount: 4 }), attacked, dies, ends);
    expect(of).toEqual(["act-0", "act-0", "act-0", undefined, "act-0", "act-0"]);
    expect(came["act-0"]).toEqual({ landed: 4, elsewhere: 0, prevented: 0 });
    expect(open).toBe(0);
  });

  it("leaves out damage the enemy deals once the attack's own has landed, and a defeat by it", () => {
    // A blocked attack, then the attacker's own ability.
    const { of, came } = follow(starts, resolves, attacked, damage(), dies, ends);
    expect(of.slice(3, 5)).toEqual([undefined, undefined]);
    expect(came["act-0"]!.landed).toBe(0);
  });

  it("leaves out everything after it ended", () => {
    const later = follow(starts, resolves, damage(), attacked, ends, damage({ retaliate: true }), dies);
    expect(later.of.slice(-2)).toEqual([undefined, undefined]);
  });

  it("counts what a divided attack dealt to others", () => {
    const { of, came } = follow(starts, resolves, damage({ targetInstanceId: "ally", amount: 3 }), attacked, ends);
    expect(of[2]).toBeUndefined();
    expect(came["act-0"]).toEqual({ landed: 0, elsewhere: 3, prevented: 0 });
  });

  it("goes back to the outer attack when one inside it ends, and forgets a cancelled one", () => {
    const { of } = follow(starts, starts, resolves, ends, resolves, trigger("cancelled", "enemyAttack"), dies);
    expect(of).toEqual(["act-0", "act-1", "act-1", "act-1", "act-0", "act-0", undefined]);
  });

  it.each([
    ["the villain's attack, and a quickstrike minion an interrupt to it put into play", "rhino", "minion"],
    ["two quickstrike minions of one ability", "first", "second"],
  ])("adds up attacks that began together and resolve one after the other: %s", (_what, first, second) => {
    const steps = (enemyInstanceId: string, amount: number): GameEvent[] => [
      event("defenderDeclared", { attackInstanceId: enemyInstanceId, defenderInstanceId: "me" }),
      event("attackResolved", { enemyInstanceId, targetInstanceId: "me" }),
      damage({ sourceInstanceId: enemyInstanceId, amount }),
      trigger("initiated", "characterAttacked", { attackerInstanceId: enemyInstanceId }),
      trigger("resolved", "enemyAttack", { enemyInstanceId }),
    ];
    const begins = (enemyInstanceId: string): GameEvent => trigger("initiated", "enemyAttack", { enemyInstanceId });
    const { of, came, open } = follow(begins(first), begins(second), ...steps(first, 3), ...steps(second, 2));
    expect(of.slice(2, 7)).toEqual(["act-0", "act-0", "act-0", undefined, "act-0"]);
    expect(of.slice(7)).toEqual(["act-1", "act-1", "act-1", undefined, "act-1"]);
    expect([came["act-0"]!.landed, came["act-1"]!.landed]).toEqual([3, 2]);
    expect(open).toBe(0);
  });

  const activates = (enemyInstanceId: string) => event("enemyActivated", { enemyInstanceId });
  const spends = (instanceId: string, reason: string) => event("statusRemoved", { instanceId, reason });

  it.each(["cancelledAttack", "cancelledSchemeOrThwart"])(
    "forgets an activation a status card replaced: %s",
    (reason) => {
      // Stunned on its own activation, then made to attack by a card.
      const { of, open } = follow(activates("rhino"), spends("rhino", reason), starts, resolves, ends);
      expect(of).toEqual(["act-0", undefined, "act-1", "act-1", "act-1"]);
      expect(open).toBe(0);
    },
  );

  it("forgets an activation an interrupt cancelled", () => {
    expect(follow(activates("rhino"), trigger("cancelled", "enemyActivating")).open).toBe(0);
  });

  it("goes on with an attack whose stunned minion never began its own", () => {
    const { of, open } = follow(starts, activates("minion"), resolves, damage(), ends);
    expect(of).toEqual(["act-0", "act-1", "act-0", "act-0", "act-0"]);
    expect(open).toBe(0);
  });

  it("starts once for an activation that then attacks", () => {
    const { of } = follow(activates("rhino"), starts, ends);
    expect(of).toEqual(["act-0", "act-0", "act-0"]);
  });
});

it("ends a scheme on the threat placed, and leaves the next placement out", () => {
  const placing = (phase: string) =>
    trigger(phase, "placeThreat", { sourceInstanceId: "rhino", schemeInstanceId: "main" });
  const placed = event("threatPlaced", { sourceInstanceId: "rhino", schemeInstanceId: "main", amount: 1 });
  const { of, came } = follow(
    trigger("initiated", "enemyScheme"),
    event("schemeResolved", { enemyInstanceId: "rhino", schemeInstanceId: "main" }),
    placing("initiated"),
    event("threatPrevented", { schemeInstanceId: "main", amount: 2 }),
    placed,
    placing("resolved"),
    placed,
  );
  expect(of.slice(4)).toEqual(["act-0", undefined, undefined]);
  expect(came["act-0"]).toEqual({ landed: 1, elsewhere: 0, prevented: 2 });
});
