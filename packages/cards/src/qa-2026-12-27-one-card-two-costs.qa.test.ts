/**
 * One card exhausted for two costs in one payment, on real cards at the Rhino table (`testing/qa-bench.ts`).
 *
 * Organizational Support (50014) exhausts allies and supports as it is spent. The card or character whose own cost is
 * being paid could be one of them, so one exhaust paid twice.
 *
 * Exhausting a card for one cost and discarding it for another are different things, so both are allowed: no source
 * settles it, and that is the owner's reading (2026-12-28, issue #1749).
 *
 * Sources:
 * - RRG 1.8 "Cost" (p. 13): the parts of a cost are paid simultaneously. "Exhausted" (p. 19): "An exhausted card cannot
 *   be exhausted again until it" is readied.
 * - FFG ruling April 8, 2025 (Clarity of Purpose with "You Got This!"): a character may be damaged for one cost and
 *   spent on another in the same step, even with 1 hit point left.
 * - RRG 1.8 "Cost" (p. 14): a "deal damage" cost asks for no minimum of remaining hit points, so one character may be
 *   dealt the damage of two costs, even past its last hit point. The older FFG ruling on the War Machine ally agrees (2
 *   damage as a cost with 1 hit point left; docs/rulings/rrg-1-0-to-1-4/01-core-set-questions.md).
 */
import { cardId } from "@mc/content";
import {
  activeEncounterDeck,
  activeVillain,
  applyCommand,
  legalActions,
  paymentFor,
  type GameState,
  type InstanceId,
  type Payment,
} from "@mc/engine";
import { describe, expect, it } from "vitest";
import {
  endTurn,
  firstLegal,
  identityOf,
  inst,
  P1,
  patchInstance,
  play,
  playerOf,
  settle,
  use,
} from "./testing/harness.js";
import { conjure, DEPS, drive, intoPlay, rhino, withTrait } from "./testing/qa-bench.js";
import { encounterCardInVillainArea } from "./testing/staging.js";

const CLOAK = "60020"; // DEFENDER ally printing [mental]: exhaust Cloak and spend [energy][energy]
const DAREDEVIL = "01058"; // Core ally, DEFENDER
const ORG_SUPPORT = "50014";
const MASS_ATTACK = "21016"; // exhaust 3 allies sharing a trait with your hero
const DIVIDED_LOYALTIES = "50173"; // an ally's attack costs 1 more resource
const BOMBS_AWAY = "42029"; // cost 2; exhaust an AERIAL character you control →
const FALCON = "03011"; // ally, AERIAL and AVENGER
const SIRYN = "42012"; // ally, AERIAL and X-FORCE
const CLARITY = "31029"; // exhaust this and deal 1 damage to attached character → [wild]
const QUICK_QUIP = "52034"; // cost 2; deal 1 damage to a Web-Warrior you control →

const STAND_TOGETHER = "23034"; // cost 4; exhaust an AVENGER character and a GUARDIAN character →
const SERVE_AND_PROTECT = "47029"; // cost 2; exhaust an X-FORCE character and an X-MEN character →
const CHILDREN = "49037"; // each X-FACTOR, X-FORCE or X-MEN character you control has all three traits
const GAMORA = "22002"; // ally, GUARDIAN

const HARD_CALL = "50006"; // cost 2; discard a S.H.I.E.L.D. support you control → deal its printed cost as damage
const SUPPORT_STAFF = "50008"; // S.H.I.E.L.D. support, cost 1: exhaust and remove 1 staff counter → [wild]

const spending = (org: InstanceId, exhausted: readonly InstanceId[]): Payment => ({
  fromHand: org,
  whenSpent: { abilityId: "50014.organizational-support-interrupt" as never, costChoices: { exhausted } },
});
const plain = (id: InstanceId): Payment => ({ fromHand: id });
const clarityUse = (id: InstanceId): Payment => ({
  ability: { instanceId: id, abilityId: "31029.clarity-of-purpose-resource" as never },
});
/** The engine's refusal of `command`, or "" when it takes it. */
const refusal = (state: GameState, command: Parameters<typeof applyCommand>[1]): string => {
  const result = applyCommand(state, command, DEPS);
  return result.ok ? "" : result.error.message;
};
/** P1's hand made exactly these codes. */
function handOf(state: GameState, ...codes: readonly string[]) {
  let s: GameState = {
    ...state,
    players: state.players.map((p) => (p.playerId === P1 ? { ...p, hand: [], deck: [...p.hand, ...p.deck] } : p)),
  };
  const ids: InstanceId[] = [];
  for (const code of codes) {
    const next = conjure(s, code);
    s = next.state;
    ids.push(next.id);
  }
  return { state: s, ids };
}
/** Clarity of Purpose in play, attached to `host`. */
function withClarity(state: GameState, host: InstanceId) {
  const put = intoPlay(state, CLARITY);
  const attached = patchInstance(put.state, put.id, { attachedTo: host });
  return {
    id: put.id,
    state: patchInstance(attached, host, { attachments: [...inst(attached, host).attachments, put.id] }),
  };
}
const legalFor = (state: GameState, id: InstanceId) => {
  const actions = legalActions(state, P1, DEPS);
  if (actions.kind !== "turn") throw new Error("not the player's turn");
  return actions.legal.find((a) => "instanceId" in a.action && a.action.instanceId === id);
};

const ENERGY = "01088"; // Energy: a resource card of 2 [energy]
const GENIUS = "01089"; // Genius: 2 [mental]

describe("Cloak's own Action paid with Organizational Support", () => {
  const ACTION = "60020.cloak-action";
  function stage(...hand: readonly string[]) {
    const cloak = intoPlay(withTrait(rhino(), "DEFENDER"), CLOAK);
    const daredevil = intoPlay(cloak.state, DAREDEVIL);
    const { state, ids } = handOf(daredevil.state, ...hand);
    return { state, cloak: cloak.id, daredevil: daredevil.id, ids };
  }

  it("cannot exhaust Cloak for the ability and for Organizational Support too", () => {
    const t = stage(ENERGY, ORG_SUPPORT);
    const [energy, org] = t.ids as [InstanceId, InstanceId];
    expect(refusal(t.state, use(P1, t.cloak, ACTION, [plain(energy), spending(org, [t.cloak])]))).toMatch(/two costs/);
    expect(refusal(t.state, use(P1, t.cloak, ACTION, [plain(energy), spending(org, [t.cloak, t.daredevil])]))).toMatch(
      /two costs/,
    );
  });

  it("can exhaust another ally for Organizational Support", () => {
    const t = stage(ENERGY, ORG_SUPPORT);
    const [energy, org] = t.ids as [InstanceId, InstanceId];
    const { state, accepted } = drive(t.state, use(P1, t.cloak, ACTION, [plain(energy), spending(org, [t.daredevil])]));
    expect(accepted).toBe(true);
    expect([inst(state, t.cloak).exhausted, inst(state, t.daredevil).exhausted]).toEqual([true, true]);
  });
});

describe("an ally's attack taxed by Divided Loyalties", () => {
  function stage() {
    const cloak = intoPlay(withTrait(rhino(), "DEFENDER"), CLOAK);
    const daredevil = intoPlay(cloak.state, DAREDEVIL);
    const top = activeEncounterDeck(daredevil.state).deck[0]!;
    const relabeled = patchInstance(daredevil.state, top, { cardId: cardId(DIVIDED_LOYALTIES) });
    const taxed = encounterCardInVillainArea(relabeled, DIVIDED_LOYALTIES, 3);
    const { state, ids } = handOf(taxed.state, ORG_SUPPORT);
    return { state, cloak: cloak.id, daredevil: daredevil.id, org: ids[0]! };
  }
  const attack = (t: ReturnType<typeof stage>, payment: readonly Payment[]) => ({
    type: "basicAttack" as const,
    playerId: P1,
    attackerInstanceId: t.cloak,
    targetInstanceId: t.state.activeVillainId!,
    payment,
  });

  it("cannot exhaust the attacker to attack and to pay the tax; another ally can", () => {
    const t = stage();
    expect(refusal(t.state, attack(t, [spending(t.org, [t.cloak])]))).toMatch(/two costs/);
    expect(refusal(t.state, attack(t, [spending(t.org, [t.daredevil])]))).toBe("");
  });
});

describe("Bombs Away exhausting an AERIAL character", () => {
  it("is offered with Siryn exhausted for it when Organizational Support needs Falcon, listed first", () => {
    const base = withTrait(rhino(), "AVENGER");
    // Spider-Man is exhausted, so Falcon is the one AVENGER left to exhaust; Siryn is AERIAL but shares no trait.
    const falcon = intoPlay(patchInstance(base, identityOf(base), { exhausted: true }), FALCON);
    const siryn = intoPlay(falcon.state, SIRYN);
    const { state, ids } = handOf(siryn.state, BOMBS_AWAY, ORG_SUPPORT);
    const listed = legalFor(state, ids[0]!);
    expect(refusal(state, listed!.example)).toBe("");
    const played = drive(state, listed!.example);
    expect([inst(played.state, siryn.id).exhausted, inst(played.state, falcon.id).exhausted]).toEqual([true, true]);
  });
});

describe("Mass Attack exhausting three allies", () => {
  it("cannot exhaust one of the three again for its resource cost, and is not listed when that is the only way", () => {
    let state = withTrait(rhino(), "DEFENDER");
    const allies: InstanceId[] = [];
    for (const code of [CLOAK, DAREDEVIL, "60021"]) {
      const put = intoPlay(state, code);
      state = put.state;
      allies.push(put.id);
    }
    const hand = handOf(state, MASS_ATTACK, ORG_SUPPORT, GENIUS);
    const [mass, org, genius] = hand.ids as [InstanceId, InstanceId, InstanceId];
    const payment = [spending(org, [allies[0]!]), plain(genius)];
    const command = play(P1, mass, [], { abilities: payment, costChoices: { allies } });
    expect(refusal(hand.state, command)).toMatch(/two costs/);
    // 1 [mental] + 2 [mental] pays 3 without it.
    expect(
      refusal(hand.state, play(P1, mass, [], { abilities: [plain(org), plain(genius)], costChoices: { allies } })),
    ).toBe("");
    const short = handOf(state, MASS_ATTACK, ORG_SUPPORT);
    expect(legalFor(short.state, short.ids[0]!)).toBeUndefined();
  });
});

describe("one character damaged for one cost and used for another", () => {
  it("Clarity of Purpose damages Daredevil while Organizational Support exhausts him, in either order", () => {
    const base = withTrait(rhino(), "DEFENDER");
    const daredevil = intoPlay(base, DAREDEVIL);
    const clarity = withClarity(daredevil.state, daredevil.id);
    // Cloak costs 3: 1 [wild] from Clarity, 1 [mental] from Organizational Support, 1 from Daredevil.
    const { state, ids } = handOf(clarity.state, CLOAK, ORG_SUPPORT);
    const [cloak, org] = ids as [InstanceId, InstanceId];
    const both = [clarityUse(clarity.id), spending(org, [daredevil.id])];
    for (const payment of [both, [...both].reverse()]) {
      const played = drive(state, play(P1, cloak, [], { abilities: payment }));
      expect(played.accepted).toBe(true);
      expect(playerOf(played.state, P1).playArea).toContain(cloak);
      expect(inst(played.state, daredevil.id)).toMatchObject({ exhausted: true, damage: 1 });
    }
  });

  it.each([
    ["full hit points", 0, 2],
    ["1 hit point left", 9, null],
  ])("Clarity of Purpose and Quick Quip both damage Spider-Man at %s", (_label, damage, after) => {
    const base = withTrait(rhino(), "WEB-WARRIOR");
    const hero = identityOf(base);
    const clarity = withClarity(patchInstance(base, hero, { damage }), hero);
    const { state, ids } = handOf(clarity.state, QUICK_QUIP, "01090");
    const [quip, strength] = ids as [InstanceId, InstanceId];
    const command = play(P1, quip, [], {
      abilities: [clarityUse(clarity.id), plain(strength)],
      costChoices: { damaged: [hero] },
    });
    expect(refusal(state, command)).toBe("");
    const query = paymentFor(state, P1, { kind: "playCard", instanceId: quip }, {}, DEPS);
    expect(query?.sources.some((s) => s.instanceId === clarity.id)).toBe(true);
    const played = drive(state, command);
    if (after === null) expect(played.state.outcome).toBeTruthy();
    else expect(inst(played.state, hero).damage).toBe(damage + after);
  });
});

describe("The Hard Call discarding the Support Staff that helps pay for it", () => {
  // With 1 staff counter left, paying removes the last one, which discards the support by itself.
  it.each([3, 1])("is listed, offered and played with %i staff counters", (staff) => {
    const put = intoPlay(withTrait(rhino(), "S.H.I.E.L.D."), SUPPORT_STAFF);
    const { state, ids } = handOf(patchInstance(put.state, put.id, { counters: { staff } }), HARD_CALL, CLOAK);
    const [call, other] = ids as [InstanceId, InstanceId];
    // Cloak alone is 1 of the 2 resources, so only Support Staff can pay the rest.
    expect(refusal(state, play(P1, call, [other]))).toMatch(/Needs 2/);
    const example = legalFor(state, call)?.example;
    expect(example && refusal(state, example)).toBe("");
    const query = paymentFor(state, P1, { kind: "playCard", instanceId: call }, {}, DEPS);
    expect(query?.sources.map((s) => s.instanceId).sort()).toEqual([other, put.id].sort());

    const pays: Payment = { ability: { instanceId: put.id, abilityId: "50008.support-staff-resource" as never } };
    const { state: after, accepted } = drive(state, play(P1, call, [other], { abilities: [pays] }));
    expect(accepted).toBe(true);
    expect(playerOf(after, P1).playArea).not.toContain(put.id);
    expect([...playerOf(after, P1).discard].sort()).toEqual([put.id, call, other].sort());
    expect(inst(after, activeVillain(after).instanceId).damage).toBe(1);
  });
});

describe("an event that exhausts a character of each of two traits, paid with Organizational Support (#1754)", () => {
  /** Whether `event` is offered in the villain phase to a hero with `traits`, with `inPlay` beside him. */
  const offered = (
    event: string,
    traits: readonly string[],
    inPlay: readonly string[],
    others: readonly string[],
  ): boolean => {
    let state = traits.reduce(withTrait, rhino());
    // Room on the main scheme, so the game reaches Rhino's activation.
    state = patchInstance(state, state.mainScheme.instanceId, { threat: 0 });
    for (const code of inPlay) state = intoPlay(state, code).state;
    const held = handOf(state, event, ORG_SUPPORT, ...others);
    // Nothing to draw at the end of the turn, so the hand stays as it is.
    const players = held.state.players.map((p) => ({ ...p, deck: [], discard: [] }));
    const ended = applyCommand({ ...held.state, players }, endTurn(), DEPS);
    if (!ended.ok) throw new Error(ended.error.message);
    let seen = false;
    settle(
      ended.state,
      (now) => {
        seen ||= now.pendingChoice!.options.some((o) => o.optionId.startsWith(`${held.ids[0]}:`));
        return firstLegal(now);
      },
      (now) => now.round > state.round,
      DEPS,
    );
    return seen;
  };

  /** Stand Together with a hero who is both an Avenger and a Guardian. */
  const standTogether = (...allies: readonly string[]): boolean =>
    offered(STAND_TOGETHER, ["AVENGER", "GUARDIAN"], allies, [CLOAK, DAREDEVIL]);

  it("Stand Together is not offered when Falcon must be the Avenger, so he cannot also be exhausted for the fourth resource", () => {
    expect(standTogether(FALCON)).toBe(false);
  });

  it("Stand Together is offered with Gamora too: she and the hero pay the cost, and Falcon the fourth resource", () => {
    expect(standTogether(FALCON, GAMORA)).toBe(true);
  });

  it("Serve and Protect is not offered when both characters fit both parts: both are exhausted either way", () => {
    // Organizational Support alone is 1 of the 2 resources; Siryn could only add the other by not being exhausted.
    expect(offered(SERVE_AND_PROTECT, ["X-MEN"], [SIRYN, CHILDREN], [])).toBe(false);
    expect(offered(SERVE_AND_PROTECT, ["X-MEN"], [SIRYN, CHILDREN], [CLOAK])).toBe(true);
  });
});
