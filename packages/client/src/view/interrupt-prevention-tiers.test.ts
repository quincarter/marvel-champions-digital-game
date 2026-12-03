/**
 * The prevention estimate on a single damage event whose window has tiers (#1135, PR #1136 review): the optional "would
 * be dealt" prevention on offer is in the earlier tier (RRG 1.8 "Damage", p. 14, step 1), and declining it runs the
 * later tier, where a forced "would take damage" interrupt deals 1 damage of its own to the same character before the
 * original hit lands. The estimate reads the original event's damage by its frame, never the first hit on the target:
 * matching by target read that 1 on both branches and labelled it "prevents 0 of 1" instead of 2 of 3.
 * The board is built with the engine's own test builders, as `interrupt-prevention-group.test.ts` builds its.
 */
import { beforeAll, describe, expect, test } from "vitest";
import { applyCommand, type EngineDeps, type GameState, type InstanceId } from "@mc/engine";
import { preventedAmountLine, preventionAmountOf } from "./interrupt-prevention.js";

const TESTING = import.meta.glob("../../../engine/src/testing/{abilities,fixtures,scenario}.ts");
// The builders are loaded dynamically, so they are typed loosely here.
let t: Record<string, any>;

beforeAll(async () => {
  const loaded = await Promise.all(Object.values(TESTING).map((load) => load()));
  t = Object.assign({}, ...loaded);
});

/** Only damage from an event card: the nested hit (from a support) answers neither interrupt, so nothing recurses. */
const fromAnEvent = { on: "dealDamage", targetIs: { categories: ["identity"] }, sourceIs: { categories: ["event"] } };

/** The hero with a "prevent 2" shield and a forced "jolt" in play, then an event dealing 3 damage to the hero. */
function board() {
  const three = t.stubAbility("hit-3.action", {
    trigger: { kind: "action" },
    effects: [
      {
        kind: "dealDamage",
        target: { kind: "identityOf", player: { kind: "controller" } },
        amount: { kind: "const", value: 3 },
      },
    ],
  });
  const threeCard = t.stubEvent({ id: "hit-3", cost: 0, abilities: [three.ref] });
  // "Interrupt: when damage would be dealt to your hero, prevent 2 of it" (step 1, the window's earlier tier).
  const shieldAbility = t.stubAbility("shield.interrupt", {
    trigger: { kind: "interrupt", forced: false, wouldBeDealt: true, on: fromAnEvent },
    effects: [{ kind: "preventDamage", amount: { kind: "const", value: 2 } }],
  });
  const shieldCard = t.stubSupport({ id: "shield", cost: 0, abilities: [shieldAbility.ref] });
  // "Forced Interrupt: when your hero would take damage, deal 1 damage to your hero" (step 3, the later tier): a
  // separate hit on the same character, before the original one lands.
  const joltAbility = t.stubAbility("jolt.interrupt", {
    trigger: { kind: "interrupt", forced: true, on: fromAnEvent },
    effects: [
      {
        kind: "dealDamage",
        target: { kind: "identityOf", player: { kind: "controller" } },
        amount: { kind: "const", value: 1 },
      },
    ],
  });
  const joltCard = t.stubSupport({ id: "jolt", cost: 0, abilities: [joltAbility.ref] });
  const deps: EngineDeps = t.depsOf(three, shieldAbility, joltAbility);
  const extra = [threeCard, shieldCard, joltCard];
  const p1 = "p1" as never;
  let state: GameState = t.newGame({
    deps,
    extraCards: extra,
    deck: [...t.DEFAULT_DECK, ...extra.flatMap((card: { id: string }) => [card.id, card.id])],
  });
  const into = (card: string): InstanceId => {
    const given = t.giveCard(state, p1, card);
    const s: GameState = given.state;
    state = {
      ...s,
      players: s.players.map((p) =>
        p.playerId === p1
          ? { ...p, hand: p.hand.filter((x) => x !== given.id), playArea: [...p.playArea, given.id] }
          : p,
      ),
      instances: { ...s.instances, [given.id]: { ...s.instances[given.id]!, faceup: true, controllerId: p1 } },
    };
    return given.id;
  };
  const shield = into("shield");
  into("jolt");
  const hero = state.players[0]!.identity.instanceId;
  const given = t.giveCard(state, p1, "hit-3");
  const played = applyCommand(
    given.state,
    { type: "playCard", playerId: p1, cardInstanceId: given.id, payment: [], attachToInstanceId: null },
    deps,
  );
  if (!played.ok) throw new Error(played.error.message);
  return { state: played.state, deps, hero, option: { instanceId: shield, abilityId: shieldAbility.ref.id } };
}

describe("prevention estimate on a damage event with a later forced interrupt on the same target", () => {
  test("the original 3 is measured, not the forced interrupt's 1: prevents 2 of 3", () => {
    const b = board();
    expect(b.state.pendingChoice?.prompt.kind).toBe("chooseTriggers");
    // Settled for real by declining: the jolt's 1, then the original 3.
    const choice = b.state.pendingChoice!;
    const declined = applyCommand(
      b.state,
      { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds: [] },
      b.deps,
    );
    if (!declined.ok) throw new Error(declined.error.message);
    const hits = declined.events.flatMap((e) =>
      e.type === "damageDealt" && e.targetInstanceId === b.hero ? [e.amount] : [],
    );
    expect(hits).toEqual([1, 3]);
    const amount = preventionAmountOf(b.state, b.deps, b.option)!;
    expect(amount).toEqual({ incoming: 3, prevented: 2 });
    expect(preventedAmountLine(amount)).toBe("2 of 3 damage");
  });
});
