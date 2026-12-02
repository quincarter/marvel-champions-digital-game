/**
 * The prevention estimate on a damage group's member (#1135, PR #1136 review): indirect damage (and a divided attack's
 * shares) pops each member's interrupt frame before any damage is applied, the group dealing every member's damage once
 * the last window has closed (`engine/src/resolve/damage-group.ts`). The estimate follows the group through to the
 * damage; where another window or choice stops it first, the amount is unknown, never 0 and never the raw amount.
 * The board is built with the engine's own test builders, loaded with `import.meta.glob` as
 * `either-additional-play-cost.test.ts` loads its.
 */
import { beforeAll, describe, expect, test } from "vitest";
import { applyCommand, type EngineDeps, type GameState, type InstanceId } from "@mc/engine";
import { preventionAmountOf } from "./interrupt-prevention.js";

const TESTING = import.meta.glob("../../../engine/src/testing/{abilities,fixtures,scenario}.ts");
// The builders are loaded dynamically, so they are typed loosely here.
let t: Record<string, any>;

beforeAll(async () => {
  const loaded = await Promise.all(Object.values(TESTING).map((load) => load()));
  t = Object.assign({}, ...loaded);
});

/**
 * The hero and an ally in play, a support offering "prevent 2 of that damage" on any character's indirect damage, then 4
 * indirect damage.
 */
function board(
  options: {
    readonly tailHit?: boolean;
    readonly blocker?: boolean;
    readonly nested?: boolean;
    readonly echo?: boolean;
  } = {},
) {
  const four = t.stubAbility("indirect-4.action", {
    trigger: { kind: "action" },
    effects: [
      { kind: "dealIndirectDamage", to: { kind: "controller" }, amount: { kind: "const", value: 4 }, bind: "hit" },
      // "...then deal 1 damage to your hero": a later, unrelated hit on the same target.
      ...(options.tailHit
        ? [
            {
              kind: "dealDamage",
              target: { kind: "identityOf", player: { kind: "controller" } },
              amount: { kind: "const", value: 1 },
            },
          ]
        : []),
    ],
  });
  const fourCard = t.stubEvent({ id: "indirect-4", cost: 0, abilities: [four.ref] });
  const shieldAbility = t.stubAbility("shield.interrupt", {
    trigger: {
      kind: "interrupt",
      forced: false,
      on: { on: "dealDamage", indirect: true, targetIs: { categories: ["character"] } },
    },
    effects: [{ kind: "preventDamage", amount: { kind: "const", value: 2 } }],
  });
  const shieldCard = t.stubSupport({ id: "shield", cost: 0, abilities: [shieldAbility.ref] });
  // "Forced Interrupt: when a character would take damage, choose a character and put a counter on it": a choice of
  // its own, outside the damage group.
  const blockAbility = t.stubAbility("blocker.interrupt", {
    trigger: { kind: "interrupt", forced: true, on: { on: "dealDamage", targetIs: { categories: ["character"] } } },
    effects: [
      { kind: "chooseTarget", slot: "pick", chooser: { kind: "controller" }, query: { categories: ["character"] } },
      {
        kind: "addCounters",
        target: { kind: "slot", slot: "pick" },
        counterType: "marked",
        amount: { kind: "const", value: 1 },
      },
    ],
  });
  const blockCard = t.stubSupport({ id: "blocker", cost: 0, abilities: [blockAbility.ref] });
  // "Forced Interrupt: when an identity would take damage, deal 1 damage to your ally": a nested hit on another member's
  // target, before the group applies.
  const nestAbility = t.stubAbility("nest.interrupt", {
    trigger: { kind: "interrupt", forced: true, on: { on: "dealDamage", targetIs: { categories: ["identity"] } } },
    effects: [
      {
        kind: "dealDamage",
        target: { kind: "each", query: { categories: ["ally"], controller: "you" } },
        amount: { kind: "const", value: 1 },
      },
    ],
  });
  const nestCard = t.stubSupport({ id: "nest", cost: 0, abilities: [nestAbility.ref] });
  // "Forced Response: after an ally takes damage, deal 1 damage to your hero": runs in the group's responses stage,
  // with no choice, so the copy runs the group to its end.
  const echoAbility = t.stubAbility("echo.response", {
    trigger: { kind: "response", forced: true, on: { on: "dealDamage", targetIs: { categories: ["ally"] } } },
    effects: [
      {
        kind: "dealDamage",
        target: { kind: "identityOf", player: { kind: "controller" } },
        amount: { kind: "const", value: 1 },
      },
    ],
  });
  const echoCard = t.stubSupport({ id: "echo", cost: 0, abilities: [echoAbility.ref] });
  const deps: EngineDeps = t.depsOf(four, shieldAbility, blockAbility, nestAbility, echoAbility);
  const extra = [fourCard, shieldCard, blockCard, nestCard, echoCard];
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
  const ally = into(t.ALLY.id);
  const shield = into("shield");
  if (options.blocker) into("blocker");
  if (options.nested) into("nest");
  if (options.echo) into("echo");
  const hero = state.players[0]!.identity.instanceId;
  const given = t.giveCard(state, p1, "indirect-4");
  const played = applyCommand(
    given.state,
    { type: "playCard", playerId: p1, cardInstanceId: given.id, payment: [], attachToInstanceId: null },
    deps,
  );
  if (!played.ok) throw new Error(played.error.message);
  return {
    state: played.state,
    deps,
    hero,
    ally,
    option: { instanceId: shield, abilityId: shieldAbility.ref.id },
  };
}

const answer = (state: GameState, deps: EngineDeps, ids: readonly string[]): GameState => {
  const choice = state.pendingChoice!;
  const result = applyCommand(
    state,
    { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds: ids },
    deps,
  );
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
};

describe("prevention estimate on a damage group's member", () => {
  test("the last member's nonzero damage is measured through the group, not read as 0", () => {
    const b = board();
    // Ally 1, hero 3: members in assignment order, each with a window.
    const first = answer(b.state, b.deps, [`${b.ally}#1`, `${b.hero}#1`, `${b.hero}#2`, `${b.hero}#3`]);
    expect(first.pendingChoice?.prompt.kind).toBe("chooseTriggers");
    const last = answer(first, b.deps, []);
    expect(last.pendingChoice?.prompt.kind).toBe("chooseTriggers");
    // Nothing waits behind the last window, so its 3 is measured and the shield's 2 prevents "2 of 3".
    expect(preventionAmountOf(last, b.deps, b.option)).toEqual({ incoming: 3, prevented: 2 });
  });

  test("the last member's damage fully prevented is a full prevention, not unknown", () => {
    const b = board();
    const first = answer(b.state, b.deps, [`${b.hero}#1`, `${b.hero}#2`, `${b.hero}#3`, `${b.ally}#1`]);
    const last = answer(first, b.deps, []);
    expect(preventionAmountOf(last, b.deps, b.option)).toEqual({ incoming: 1, prevented: 1 });
  });

  test("an earlier member is measured too: the copy declines the group's later windows and reads its own result", () => {
    const b = board();
    const first = answer(b.state, b.deps, [`${b.ally}#1`, `${b.hero}#1`, `${b.hero}#2`, `${b.hero}#3`]);
    expect(first.pendingChoice?.prompt.kind).toBe("chooseTriggers");
    // The ally's 1 is first, the hero's window behind it: "prevents 1 of 1".
    expect(preventionAmountOf(first, b.deps, b.option)).toEqual({ incoming: 1, prevented: 1 });
  });

  test("a member that lands 0 is not credited with a later, unrelated hit on the same target", () => {
    const b = board({ tailHit: true });
    const asked = answer(b.state, b.deps, [`${b.ally}#1`, `${b.hero}#1`, `${b.hero}#2`, `${b.hero}#3`]);
    const last = answer(asked, b.deps, []);
    // The hero's (last) window is open, and a tough status card turns up on the hero: the group's apply stage has the
    // member take 0 (no `damageDealt`), and only the source's next hit, 1 damage, reaches the hero. That 1 is not the
    // member's: nothing is taken, so there is nothing to label (the old event scan read the 1).
    const instance = last.instances[b.hero]!;
    const tough = {
      ...last,
      instances: { ...last.instances, [b.hero]: { ...instance, statuses: { ...instance.statuses, tough: 1 } } },
    } as GameState;
    expect(preventionAmountOf(tough, b.deps, b.option)).toBeNull();
  });

  test("another choice of its own (not a window of the group) behind the member stops the copy: unknown", () => {
    const b = board({ blocker: true });
    let state = answer(b.state, b.deps, [`${b.ally}#1`, `${b.hero}#1`, `${b.hero}#2`, `${b.hero}#3`]);
    // Answer the forced interrupt's target picks until the shield is on offer on the ally's (first) window.
    for (let i = 0; i < 6 && state.pendingChoice?.prompt.kind !== "chooseTriggers"; i++) {
      state = answer(state, b.deps, [state.pendingChoice!.options[0]!.optionId]);
    }
    expect(state.pendingChoice?.prompt.kind).toBe("chooseTriggers");
    // Declining it reaches the hero member's forced pick, a choice outside the group: nothing can be said.
    expect(preventionAmountOf(state, b.deps, b.option)).toBeNull();
  });

  test("a member that lands 0 is not credited with a response's hit on its target before the group pops", () => {
    const b = board({ echo: true });
    const asked = answer(b.state, b.deps, [`${b.ally}#1`, `${b.hero}#1`, `${b.hero}#2`, `${b.hero}#3`]);
    const last = answer(asked, b.deps, []);
    // The hero's (last) window is open, and a tough status card turns up on the hero: its member takes 0 (no
    // `damageDealt`). The ally's damage then answers, in the group's responses stage and with no choice, by hitting the
    // hero for 1: the only `damageDealt` on the hero. The member took 0, so there is nothing to label; a scan of the
    // events by target would read that 1 as the member's damage.
    const instance = last.instances[b.hero]!;
    const tough = {
      ...last,
      instances: { ...last.instances, [b.hero]: { ...instance, statuses: { ...instance.statuses, tough: 1 } } },
    } as GameState;
    expect(preventionAmountOf(tough, b.deps, b.option)).toBeNull();
  });

  test("a nested hit on the member's own target, from a later member's interrupt, is not the member's damage", () => {
    // Members follow the table's order, the ally's before the hero's, so the nested hit has to come from the later
    // member: the hero's forced interrupt hits the ally for 1 while the group is still gathering windows.
    const b = board({ nested: true });
    const asked = answer(b.state, b.deps, [`${b.ally}#1`, `${b.ally}#2`, `${b.hero}#1`, `${b.hero}#2`]);
    expect(asked.pendingChoice?.prompt.kind).toBe("chooseTriggers");
    // Settled for real: the nested 1 and then the member's own 2 make the ally's 3 hit points, and it is defeated.
    expect(answer(answer(asked, b.deps, []), b.deps, []).players[0]!.playArea).not.toContain(b.ally);
    // Measured on the ally's window: its own 2 (all of it prevented), where a scan of the events by target would read
    // the nested 1 first.
    expect(preventionAmountOf(asked, b.deps, b.option)).toEqual({ incoming: 2, prevented: 2 });
  });
});
