/**
 * `abilityTargets` says what an ability would be aimed at before its cost is paid. Every upgrade and support in the
 * pool is put into play and, where the query answers, used: the choice the engine then asks must offer those targets
 * and no others: on an open table, behind guard, behind a crisis icon, and behind patrol with Aerial.
 */
import { PLAYABLE_CARDS } from "@mc/content";
import { abilityTargets, applyCommand, legalActions, type GameState, type InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { identityOf, inst, patchInstance, P1 } from "./testing/harness.js";
import { DEPS, intoPlay, table, withPatrolMinion, withTrait } from "./testing/qa-bench.js";

/** The Actions this card's text gives, as scripted. */
const actionsOf = (card: (typeof PLAYABLE_CARDS)[number]) =>
  ("abilities" in card ? card.abilities : []).flatMap(({ id }) => {
    const definition = DEPS.abilities[id];
    return definition?.trigger.kind === "action" ? [{ id, definition }] : [];
  });
/** The counters its Actions spend. */
const countersOf = (card: (typeof PLAYABLE_CARDS)[number]): Record<string, number> =>
  Object.fromEntries(
    actionsOf(card).flatMap(({ definition: { cost } }) =>
      cost?.spendCounters ? [[cost.spendCounters.counterType, 3]] : [],
    ),
  );

const DRAGGED = PLAYABLE_CARDS.filter((card) => card.type === "upgrade" || card.type === "support");
const sorted = (ids: readonly string[]) => [...ids].sort();

interface Swept {
  readonly compared: ReadonlySet<string>;
  readonly differing: readonly string[];
}

function sweep(base: GameState): Swept {
  const compared = new Set<string>();
  const differing: string[] = [];
  for (const card of DRAGGED) {
    const { state, id } = intoPlay(base, card.id, countersOf(card));
    if (!actionsOf(card).some((action) => abilityTargets(state, DEPS, P1, id, action.id))) continue;
    const actions = legalActions(state, P1, DEPS);
    if (actions.kind !== "turn") continue;
    for (const entry of actions.legal) {
      if (entry.action.kind !== "useAbility" || entry.action.instanceId !== id || entry.costUnverified) continue;
      const said = abilityTargets(state, DEPS, P1, id, entry.action.abilityId);
      if (!said || said.each || said.replacedBy.length > 0) continue;
      const used = applyCommand(state, entry.example, DEPS);
      const choice = used.ok ? used.state.pendingChoice : null;
      const asking = used.ok ? used.state.stack.find((frame) => frame.frameId === choice?.frameId) : undefined;
      if (choice?.prompt.kind !== "chooseTarget" || asking?.kind !== "effects" || asking.selfInstanceId !== id) {
        differing.push(`${card.id} ${card.name}: nothing was asked`);
        continue;
      }
      compared.add(card.id);
      const offered = sorted(choice.options.flatMap(({ ref }) => (ref.kind === "card" ? [ref.instanceId] : [])));
      if (offered.join() !== sorted(said.targets).join())
        differing.push(`${card.id} ${card.name}: said ${sorted(said.targets).join()}, asked ${offered.join()}`);
    }
  }
  return { compared, differing };
}

describe("abilityTargets against the choice the engine asks", () => {
  for (const [name, base] of [
    ["an open table", () => table({ side: true }).state],
    ["a guard minion", () => withPatrolMinion(table({ side: true }).state, "guard")],
    ["a crisis icon", () => table({ side: true, crisis: true }).state],
    ["a patrol minion and Aerial", () => withTrait(table({ side: true, patrol: true }).state, "AERIAL")],
  ] as const)
    it(`${name}: every upgrade and support is offered what it was said to reach`, () => {
      const { compared, differing } = sweep(base());
      expect(differing).toEqual([]);
      expect(compared.size).toBeGreaterThan(35);
      for (const code of ["01038", "01056"]) expect(compared).toContain(code);
    });
});

describe("Mark V Helmet (01037)", () => {
  const said = (base: GameState) => {
    const { state, id } = intoPlay(base, "01037");
    return abilityTargets(state, DEPS, P1, id, "01037.mark-v-helmet-action" as never)!;
  };
  const confuse = (state: GameState, hero: InstanceId = identityOf(state)) =>
    patchInstance(state, hero, { statuses: { ...inst(state, hero).statuses, confused: 1 } });

  it("names the schemes a crisis icon keeps it from, one scheme or each", () => {
    const { state, crisis } = table({ crisis: true });
    const held = { instanceId: state.mainScheme.instanceId, block: { reason: "crisis", sources: [crisis] } };
    expect(said(state)).toMatchObject({ targets: [crisis], each: false, unremovable: [held] });
    expect(said(withTrait(state, "AERIAL"))).toMatchObject({ targets: [crisis], each: true, unremovable: [held] });
  });

  it("names the main scheme a patrol minion keeps it from", () => {
    const { state } = table({ patrol: true });
    const held = { instanceId: state.mainScheme.instanceId, block: { reason: "patrol" } };
    expect(said(state)).toMatchObject({ targets: [], unremovable: [held] });
  });

  it("confused, is kept from nothing: it may be used with no valid target (RRG 1.8 p. 13)", () => {
    const { state } = table({ patrol: true });
    const main = state.mainScheme.instanceId;
    expect(said(confuse(state))).toMatchObject({ targets: [main], unremovable: [], replacedBy: ["confused"] });
  });
});

describe("The Douglass (50019)", () => {
  it("ignores a crisis icon, so it is the scheme's own rule that is named, not the icon beside it", () => {
    const read = (game: GameState) => {
      const { state, id } = intoPlay(game, "50019");
      return abilityTargets(state, DEPS, P1, id, "50019.the-douglass-action" as never)!;
    };
    const { state } = table({ crisis: true });
    const main = state.mainScheme.instanceId;
    expect(read(state)).toMatchObject({ targets: expect.arrayContaining([main]), unremovable: [] });
    // Countdown to Oblivion 3B (01139b): "Threat cannot be removed from this scheme."
    const countdown = PLAYABLE_CARDS.find((card) => JSON.stringify(card).includes("countdown-to-oblivion-constant"))!;
    const last: GameState = {
      ...patchInstance(state, main, { cardId: countdown.id }),
      cardPool: { ...state.cardPool, [countdown.id]: countdown },
      mainScheme: { ...state.mainScheme, cardId: countdown.id, stageIndex: 2 },
    };
    expect(read(last).unremovable).toEqual([{ instanceId: main, block: { reason: "rule", sources: [main] } }]);
  });
});
