import { activeEncounterDeck, activeVillain, applyCommand } from "@mc/engine";
import { characterProfile, type EngineDeps, type GameEvent, type GameState, type InstanceId } from "@mc/engine";
import { CORE_DEPS } from "../index.js";
import { coreScenario } from "../setup.js";
import {
  applyOk,
  endTurn,
  firstLegal,
  identityOf,
  inst,
  mainThreat,
  P1,
  P2,
  patchInstance,
  playerOf,
  run,
  settle,
  stackEncounterDeck,
  startCoreGame,
  toHero,
} from "../../testing/harness.js";
import { driveEvents } from "../../testing/staging.js";

const vsUltron = () =>
  startCoreGame(coreScenario("ultron", { players: [{ starterDeckId: "core-iron-man-aggression" }], seed: 8 }));
const dronesOf = (state: GameState) => playerOf(state, P1).playArea.filter((id) => inst(state, id).facedownAs !== null);
const attack = (state: GameState, target: InstanceId) =>
  ({ type: "basicAttack", playerId: P1, attackerInstanceId: identityOf(state), targetInstanceId: target }) as const;

describe("coreScenario('ultron')", () => {
  it("setup: Ultron Drones enters play and 1B gives each player a facedown Drone with a base ATK/SCH/hit points of 1", () => {
    const state = vsUltron();
    expect(state.villainArea.some((id) => inst(state, id).cardId === "01140")).toBe(true);
    const drones = dronesOf(state);
    expect(drones).toHaveLength(1);
    const profile = characterProfile(state, drones[0] as InstanceId, CORE_DEPS);
    expect([profile?.atk, profile?.sch, profile?.maxHp]).toEqual([1, 1, 1]);
  });
});

describe("Ultron", () => {
  it("Ultron (III): Drones get +1 ATK/+1 hit point, and Ultron can't take damage while a Drone is in play", () => {
    const start = vsUltron();
    // Test surgery: jump to stage III (its When Revealed isn't under test here).
    const stageThree: GameState = {
      ...start,
      villains: start.villains.map((v) => ({ ...v, stageIndex: 2, lastStageIndex: 2 })),
    };
    const profile = characterProfile(stageThree, dronesOf(stageThree)[0] as InstanceId, CORE_DEPS);
    expect([profile?.atk, profile?.maxHp]).toEqual([2, 2]);
    // He cannot take damage, so a basic attack cannot target him (RRG 1.8 "Target", p. 43; ruling Mar 19, 2026 (2)).
    const attacked = applyCommand(
      settle(run(stageThree, toHero())),
      attack(stageThree, activeVillain(stageThree).instanceId),
      CORE_DEPS,
    );
    expect(attacked.ok).toBe(false);
    if (!attacked.ok) expect(attacked.error.code).toBe("no_valid_target");
  });

  it("Advanced Ultron Drone: when it's defeated, the engaged player puts the top card of their deck into play as a Drone", () => {
    const round2 = settle(run(stackEncounterDeck(vsUltron(), "01186", "01143"), endTurn()));
    const advanced = playerOf(round2, P1).playArea.find((id) => inst(round2, id).cardId === "01143") as InstanceId;
    const before = dronesOf(round2).length;
    const after = settle(run(patchInstance(round2, advanced, { damage: 3 }), toHero(), attack(round2, advanced)));
    expect(activeEncounterDeck(after).discard).toContain(advanced);
    expect(dronesOf(after)).toHaveLength(before + 1);
  });

  it("Android Efficiency's boost: declining to spend a [energy] resource gives the attacked player a Drone", () => {
    const hero = run(stackEncounterDeck(vsUltron(), "01144a", "01149"), toHero());
    const before = dronesOf(hero).length;
    const after = settle(run(hero, endTurn()));
    expect(dronesOf(after)).toHaveLength(before + 1);
  });
});

describe("Assault on NORAD (main scheme 2B)", () => {
  const atNorad = (): GameState => {
    const start = vsUltron();
    // Test surgery: the main scheme at stage 2B with no threat.
    const moved: GameState = { ...start, mainScheme: { ...start.mainScheme, stageIndex: 1 } };
    return stackEncounterDeck(patchInstance(moved, moved.mainScheme.instanceId, { threat: 0 }), "01186", "01149");
  };
  const playRound = (state: GameState, pick: "0" | "1") => {
    let prompts = 0;
    const after = settle(run(state, endTurn()), (s) => {
      if (s.pendingChoice?.options.some((o) => o.label === "Place 2 threat here")) {
        prompts++;
        return [pick];
      }
      return firstLegal(s);
    });
    return { after, prompts };
  };

  it("after step one places threat here, each player chooses once — its own 2 threat doesn't retrigger it", () => {
    const start = atNorad();
    const { after, prompts } = playRound(start, "0");
    expect(prompts).toBe(1);
    expect(mainThreat(after)).toBeGreaterThanOrEqual(mainThreat(start) + 1 + 2);
  });

  it("choosing the Drone puts the top card of your deck into play facedown", () => {
    const start = atNorad();
    const { after, prompts } = playRound(start, "1");
    expect(prompts).toBe(1);
    expect(dronesOf(after)).toHaveLength(dronesOf(start).length + 1);
  });

  it("the step-one threat that completes The Crimson Cowl does not trigger it: that threat was not placed here", () => {
    // Test surgery: stage 1B far past its target, so step one's placement completes it and the scheme advances to
    // Assault on NORAD (RRG 1.8 "Main Scheme", p. 27; FAQ "Mister Knife (#26)", p. 62). 2B starts with no threat, so
    // the advance itself places none that NORAD's own response could hear.
    const start = vsUltron();
    const stage1 = patchInstance(start, start.mainScheme.instanceId, { threat: 99 });
    const { after, prompts } = playRound(stackEncounterDeck(stage1, "01186", "01149"), "0");
    expect(after.mainScheme.stageIndex).toBe(1);
    expect(prompts).toBe(0);
  });
});

// FFG ruling December 4, 2026 - Ruling 3: "Damage dealt via overkill is still dealt simultaneously; if a Drone minion is
// defeated by an attack with overkill, Ultron III would not take any excess damage." Ultron (III) can't take damage while
// a Drone is in play, and the last Drone is still in play as the excess is dealt.
describe("Ultron (III) and overkill (FFG ruling December 4, 2026 - Ruling 3)", () => {
  /**
   * Test surgery: Ultron's constant also gives heroes' attacks overkill and 3 more damage against minions, so Iron
   * Man's basic attack defeats the Drone with excess to spare. `protect: false` drops Ultron's "can't take damage", for
   * the control.
   */
  const withOverkill = (protect: boolean): EngineDeps => {
    const id = "01136.ultron-constant";
    const ultron = CORE_DEPS.abilities[id]!;
    if (ultron.trigger.kind !== "constant") throw new Error("Ultron's ability is not a constant");
    const rules = (ultron.trigger.rules ?? []).filter((rule) => protect || rule.kind !== "cannotTakeDamage");
    return {
      ...CORE_DEPS,
      abilities: {
        ...CORE_DEPS.abilities,
        [id]: {
          ...ultron,
          trigger: {
            ...ultron.trigger,
            rules: [
              ...rules,
              { kind: "attackKeywords", keywords: ["overkill"], attacker: { categories: ["hero"] } },
              { kind: "attacksDealExtraDamage", amount: 3, target: { categories: ["minion"] } },
            ],
          },
        },
      },
    };
  };
  /** Stage III, Iron Man in hero form, his one Drone 1 damage from defeat; then his basic attack on it. */
  const overkillTheLastDrone = (deps: EngineDeps) => {
    const start = vsUltron();
    const stageThree: GameState = {
      ...start,
      villains: start.villains.map((v) => ({ ...v, stageIndex: 2, lastStageIndex: 2 })),
    };
    const hero = settle(applyOk(stageThree, toHero(), deps).state, undefined, undefined, deps);
    const [drone, ...others] = dronesOf(hero) as [InstanceId, ...InstanceId[]];
    expect(others).toEqual([]);
    const ready = patchInstance(hero, drone, { damage: 1 });
    const villain = activeVillain(ready).instanceId;
    const after = settle(applyOk(ready, attack(ready, drone), deps).state, undefined, undefined, deps);
    return { ready, after, drone, villain };
  };

  it("the attack defeats the last Drone, and Ultron III takes none of the excess", () => {
    const { ready, after, drone, villain } = overkillTheLastDrone(withOverkill(true));
    expect(playerOf(after, P1).playArea).not.toContain(drone);
    expect(inst(after, villain).damage).toBe(inst(ready, villain).damage);
  });

  it("control: without his protection, the same attack's excess reaches him", () => {
    const { ready, after, drone, villain } = overkillTheLastDrone(withOverkill(false));
    expect(playerOf(after, P1).playArea).not.toContain(drone);
    expect(inst(after, villain).damage).toBeGreaterThan(inst(ready, villain).damage);
  });
});

describe("Concussive Blast (01154)", () => {
  const ALLIES = ["01050", "01051"];
  /** Hulk and Tigra moved from the deck or hand into play, Iron Man in hero form. */
  const withAllies = () => {
    const start = run(vsUltron(), toHero());
    const player = playerOf(start, P1);
    const ids = ALLIES.map(
      (code) => [...player.deck, ...player.hand].find((id) => inst(start, id).cardId === code) as InstanceId,
    );
    const moved: GameState = {
      ...start,
      players: start.players.map((p) => ({
        ...p,
        deck: p.deck.filter((id) => !ids.includes(id)),
        hand: p.hand.filter((id) => !ids.includes(id)),
        playArea: [...p.playArea, ...ids],
      })),
    };
    return { ids, state: ids.reduce((s, id) => patchInstance(s, id, { faceup: true, controllerId: P1 }), moved) };
  };

  it.each([
    ["its Boost ability: 1 damage to each character you control", ["01154", "01186"]],
    ["its When Revealed: 1 damage to each friendly character", ["01186", "01154"]],
  ])("%s, the hero and every ally (#1712)", (_name, stack) => {
    const { ids, state } = withAllies();
    const { events } = driveEvents(CORE_DEPS, stackEncounterDeck(state, ...stack), endTurn());
    const hurt = events.flatMap((event: GameEvent) =>
      event.type === "damageDealt" &&
      event.sourceInstanceId !== null &&
      inst(state, event.sourceInstanceId).cardId === "01154"
        ? [[event.targetInstanceId, event.amount]]
        : [],
    );
    expect(hurt).toEqual([identityOf(state), ...ids].map((id) => [id, 1]));
  });

  it("its Boost ability hurts only the attacked player's characters, not another player's", () => {
    const players = [{ starterDeckId: "core-iron-man-aggression" }, { starterDeckId: "core-spider-man-justice" }];
    const start = startCoreGame(coreScenario("ultron", { players, seed: 8 }));
    // Only the first player is in hero form, so Ultron's one attack is on them; his boost card is on top.
    const { events } = driveEvents(
      CORE_DEPS,
      stackEncounterDeck(run(start, toHero()), "01154"),
      endTurn(),
      endTurn(P2),
    );
    const flips = events.findIndex(
      (e) => e.type === "boostCardFlipped" && inst(start, e.instanceId).cardId === "01154",
    );
    const resolved = events.findIndex((e, i) => i > flips && e.type === "attackResolved");
    const hurt = events.slice(flips, resolved).flatMap((e) => (e.type === "damageDealt" ? [e.targetInstanceId] : []));
    expect(hurt).toEqual([identityOf(start, P1)]);
  });
});

// Swarm Attack (01147) — "Each Drone minion engaged with your hero attacks. If no attacks were made this way, put the
// top card of your deck into play facedown, engaged with you as a Drone minion." RRG 1.8 "Form, Change Form" (p. 21):
// in alter-ego form you have no hero, so no Drone attacks and the fallback happens (#1088).
describe("Swarm Attack (01147) and your form", () => {
  const attacksBy = (events: readonly GameEvent[], enemy: InstanceId) =>
    events.filter((e) => e.type === "attackResolved" && e.enemyInstanceId === enemy).length;

  it("alter-ego: your stunned Drone does not attack and keeps its stun; the top card of your deck becomes a Drone", () => {
    const unstunned = vsUltron();
    expect(playerOf(unstunned, P1).identity.form).toBe("alterEgo");
    const [drone] = dronesOf(unstunned) as [InstanceId];
    const start = patchInstance(unstunned, drone, { statuses: { ...inst(unstunned, drone).statuses, stunned: 1 } });
    const { state: after, events } = driveEvents(CORE_DEPS, stackEncounterDeck(start, "01186", "01147"), endTurn());
    expect(attacksBy(events, drone)).toBe(0);
    expect(inst(after, drone).statuses.stunned).toBe(1);
    // A Drone entered play after Swarm Attack was revealed (the main scheme's advance gives one earlier, too).
    const revealedAt = events.findIndex(
      (e) => e.type === "encounterCardRevealed" && inst(after, e.instanceId).cardId === "01147",
    );
    const dronesAfter = events
      .slice(revealedAt)
      .flatMap((e) => (e.type === "cardMoved" && dronesOf(after).includes(e.instanceId) ? [e.instanceId] : []));
    expect(dronesAfter).toHaveLength(1);
  });

  it("hero form: your Drone attacks your hero a second time", () => {
    const start = vsUltron();
    const [drone] = dronesOf(start) as [InstanceId];
    const { events } = driveEvents(CORE_DEPS, stackEncounterDeck(start, "01186", "01147"), toHero(), endTurn());
    // Once as the villain phase activates it, once for Swarm Attack.
    expect(attacksBy(events, drone)).toBe(2);
  });
});
