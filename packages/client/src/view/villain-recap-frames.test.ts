/** The recap and the live panel over what the engine nests: a new stage, a card's attack, one attack inside another. */
import { describe, expect, test } from "vitest";
import type { GameEvent, GameState, InstanceId, PlayerId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { activating, framed, parked, revealing } from "./engine-frames.test-support.js";
import { villainRecapOf } from "./villain-recap.js";
import { appendWalkthrough, emptyWalkthrough } from "./villain-walkthrough.js";

type Events = readonly object[];

async function table() {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }, { starterDeckId: "core-she-hulk-aggression" }],
    seed: 1,
  });
  const game: GameState = store.state.game!;
  const deck = Object.values(game.encounterDecks)[0]!.deck;
  const [mine, theirs] = game.players;
  const me = mine!.playerId;
  const hero = mine!.identity.instanceId;
  const villain = game.activeVillainId!;
  const scheme = game.mainScheme.instanceId;
  const recap = (step: string, ...commands: readonly Events[]) => {
    const begin = { type: "stepChanged", to: { phase: "villain", kind: step } };
    let walkthrough = emptyWalkthrough(1);
    for (const [n, command] of commands.entries()) {
      const events = (n === 0 ? [begin, ...command] : command) as unknown as readonly GameEvent[];
      walkthrough = appendWalkthrough(walkthrough, events, game, me, POOL_DEPS);
    }
    const at = walkthrough.steps.findIndex((each) => each.kind === step);
    return { walkthrough, entries: villainRecapOf(walkthrough, game, game, me, POOL_DEPS).columns[at]!.entries };
  };
  return {
    me,
    other: theirs!.playerId,
    villain,
    minion: deck[5]!,
    boost: deck[6]!,
    recap,
    hits: (enemy: InstanceId) => ({
      type: "attackResolved",
      enemyInstanceId: enemy,
      targetInstanceId: hero,
      baseAtk: 2,
      boostIcons: 0,
      defenseReduction: 0,
      damageDealt: 2,
    }),
    activated: (activation: "attack" | "scheme", playerId: PlayerId = me) => ({
      type: "enemyActivated",
      enemyInstanceId: villain,
      playerId,
      activation,
    }),
    revealed: (n: number) => ({
      type: "encounterCardRevealed",
      instanceId: deck[n]!,
      cardId: game.instances[deck[n]!]!.cardId,
      playerId: me,
    }),
    schemed: {
      type: "schemeResolved",
      enemyInstanceId: villain,
      schemeInstanceId: scheme,
      baseSch: 1,
      boostIcons: 2,
      threatBonus: 0,
      threatPlaced: 3,
    },
    dealt: (sourceInstanceId: InstanceId, amount: number, parentFrameId: string) => ({
      type: "triggerEvent",
      phase: "resolved",
      event: { kind: "dealDamage", targetInstanceId: hero, sourceInstanceId, amount, fromAttack: true, parentFrameId },
    }),
    threat: (amount: number) => ({ type: "threatPlaced", schemeInstanceId: scheme, amount }),
    stunned: { type: "statusGiven", instanceId: hero, status: "stunned" },
    hurt: (amount: number, sourceInstanceId: InstanceId = deck[7]!) => ({
      type: "damageDealt",
      targetInstanceId: hero,
      sourceInstanceId,
      amount,
    }),
  };
}

const advanced = [
  { type: "mainSchemeCompleted", stageIndex: 0, stageId: "a" },
  { type: "mainSchemeAdvanced", stageIndex: 1, stageId: "b" },
];

describe("a main scheme's new stage", () => {
  test("all it does is told under its advance, not under the scheme that completed it", async () => {
    const t = await table();
    const stage = [...advanced, ...framed("s", [t.stunned, t.revealed(1), t.threat(6), t.hurt(1)], "ability")];
    const { entries, walkthrough } = t.recap("enemyActivations", [
      t.activated("scheme"),
      ...activating({ frameId: "a", kind: "scheme", enemy: t.villain, player: t.me }, [
        t.schemed,
        ...framed("p", [t.threat(3), ...stage]),
      ]),
    ]);
    expect(walkthrough.activation).toMatchObject({ kind: "scheme", placed: 3 });
    expect(entries.map((entry) => entry.kind)).toEqual(["activation", "mainScheme"]);
    // The first threat is the scheme's own; the stage's starting threat is the stage's.
    expect(entries[0]).toMatchObject({ outcome: { kind: "scheme", threat: 3 }, told: [] });
    expect(entries[1]!.told).toHaveLength(4);
  });

  test("under a revealed card too, and the card goes on after it", async () => {
    const t = await table();
    const stage = [...advanced, ...framed("s", [t.stunned, t.hurt(1)], "ability")];
    const { entries } = t.recap(
      "revealEncounterCards",
      revealing("r", [t.revealed(0), ...framed("p", [t.threat(3), ...stage]), t.hurt(2)]),
    );
    expect(entries.map((entry) => entry.kind)).toEqual(["card", "mainScheme", "card"]);
    expect(entries.map((entry) => entry.told.length)).toEqual([1, 2, 0]);
    expect(entries[2]).toMatchObject({ change: { amount: 2 }, fromCard: entries[0]!.headline });
  });
});

describe("an attack a revealed card starts", () => {
  test("what the card does after it is told after it; what happened inside it is on its row", async () => {
    const t = await table();
    const attack = {
      frameId: "a",
      kind: "attack",
      enemy: t.villain,
      player: t.me,
      last: [t.hurt(1, t.villain)],
    } as const;
    const { entries } = t.recap(
      "revealEncounterCards",
      revealing("r", [t.revealed(0), t.stunned, ...activating(attack, [t.hits(t.villain)]), t.hurt(3), t.stunned]),
    );
    expect(entries.map((entry) => entry.kind)).toEqual(["card", "activation", "card"]);
    expect(entries.map((entry) => entry.told.length)).toEqual([1, 1, 1]);
    expect(entries[1]).toMatchObject({ fromCard: entries[0]!.headline, told: [{ change: { amount: 1 } }] });
    // Not the card's reveal again: its own words, and which card they are from.
    expect(entries[2]).toMatchObject({ change: { amount: 3 }, fromCard: entries[0]!.headline, seat: null });
  });

  test("that waited is from the card that started it, whichever was revealed since", async () => {
    const t = await table();
    const attack = parked({ frameId: "a", kind: "attack", enemy: t.minion, player: t.me }, "x", [t.hits(t.minion)]);
    const ability = framed(
      "x",
      [...revealing("r", [t.revealed(0), ...attack.initiated]), ...revealing("q", [t.revealed(1)])],
      "ability",
    );
    const { entries } = t.recap("revealEncounterCards", [...ability, ...attack.steps]);
    expect(entries.map((entry) => entry.kind)).toEqual(["card", "card", "activation"]);
    expect(entries[2]!.fromCard).toBe(entries[0]!.headline);
  });
});

describe("a result that comes after another row", () => {
  // An interrupt to the threat, or to the damage, has a minion attack first.
  const setup = async () => {
    const t = await table();
    const attack = { frameId: "m", kind: "attack", enemy: t.minion, player: t.other } as const;
    const minions = framed("w", activating(attack, [t.hits(t.minion)]), "window");
    return { t, minions };
  };

  test("a scheme's own threat is still its result", async () => {
    const { t, minions } = await setup();
    const { entries } = t.recap("enemyActivations", [
      t.activated("scheme"),
      ...activating({ frameId: "a", kind: "scheme", enemy: t.villain, player: t.me }, [
        t.schemed,
        ...framed("p", [...minions, t.threat(3)]),
      ]),
    ]);
    expect(entries.map((entry) => entry.cardInstanceId)).toEqual([t.villain, t.minion]);
    expect(entries[0]).toMatchObject({ outcome: { kind: "scheme", threat: 3 }, told: [] });
  });

  test("an attack's own damage is still its result", async () => {
    const { t, minions } = await setup();
    const { entries } = t.recap("enemyActivations", [
      t.activated("attack"),
      ...activating({ frameId: "a", kind: "attack", enemy: t.villain, player: t.me }, [
        t.hits(t.villain),
        ...framed("p", [...minions, { ...t.hurt(2, t.villain), frameId: "p" }, t.dealt(t.villain, 2, "a")]),
      ]),
    ]);
    expect(entries.map((entry) => entry.cardInstanceId)).toEqual([t.villain, t.minion]);
    expect(entries[0]).toMatchObject({ outcome: { kind: "attack", taken: 2 }, told: [] });
  });
});

describe("which activation the live panel shows", () => {
  test("a waiting attack is up before anyone is asked to defend it", async () => {
    const t = await table();
    const attack = parked({ frameId: "a", kind: "attack", enemy: t.minion, player: t.me }, "r", []);
    const prompt = { kind: "declareDefender", attack: { enemyInstanceId: t.minion, targetPlayerId: t.me } };
    const { walkthrough } = t.recap("revealEncounterCards", [
      ...revealing("r", [t.revealed(0), ...attack.initiated, t.stunned]),
      attack.steps[0]!,
      { type: "choiceRequested", choice: { choiceId: "c", playerId: t.me, prompt, options: [] } },
    ]);
    const beats = walkthrough.steps[3]!.beats;
    expect(beats.find((beat) => beat.eventType === "statusGiven")!.activation).toBeNull();
    expect(beats.at(-1)!.pause).not.toBeNull();
    expect(beats.at(-1)!.activation).toMatchObject({ enemyInstanceId: t.minion });
  });

  test("none, once the scenario did something in its place or a status card was discarded for it", async () => {
    const t = await table();
    const event = { kind: "enemyActivating", enemyInstanceId: t.villain, activation: "attack", playerId: t.me };
    const replaced = framed("a", [
      { type: "triggerEvent", phase: "initiated", event },
      { type: "triggerEvent", phase: "cancelled", event },
    ]);
    const lost = { type: "statusRemoved", instanceId: t.villain, status: "stunned", reason: "cancelledAttack" };
    for (const instead of [replaced, [lost]]) {
      const { entries } = t.recap("enemyActivations", [t.activated("attack"), ...instead, t.stunned]);
      expect(entries.map((entry) => entry.kind)).toEqual(["activation", "card"]);
    }
  });

  test("one a revealed card starts that a status card stops says so on its row", async () => {
    const t = await table();
    const lost = { type: "statusRemoved", instanceId: t.villain, status: "stunned", reason: "cancelledAttack" };
    const { entries } = t.recap(
      "revealEncounterCards",
      revealing("r", [t.revealed(0), t.activated("attack"), lost, t.stunned]),
    );
    expect(entries.map((entry) => entry.kind)).toEqual(["card", "activation", "card"]);
    expect(entries[1]!.outcome).toMatchObject({ kind: "cancelled", status: "stunned" });
  });

  test("an attack goes on when a status card stops another the same enemy would have made", async () => {
    const t = await table();
    const lost = { type: "statusRemoved", instanceId: t.villain, status: "stunned", reason: "cancelledAttack" };
    const { entries } = t.recap("enemyActivations", [
      t.activated("attack"),
      ...activating({ frameId: "a", kind: "attack", enemy: t.villain, player: t.me }, [lost, t.hits(t.villain)]),
    ]);
    expect(entries).toHaveLength(1);
    expect(entries[0]!.outcome).toMatchObject({ kind: "attack" });
    // The card is news of its own, told in the row: this attack was not the one it stopped.
    expect(entries[0]!.told).toHaveLength(1);
    // Nor is it the reason when the attack ends with no result, its enemy gone.
    const unresolved = t.recap("enemyActivations", [
      t.activated("attack"),
      ...activating({ frameId: "a", kind: "attack", enemy: t.villain, player: t.me }, [lost]),
    ]);
    expect(unresolved.entries).toHaveLength(1);
    expect(unresolved.entries[0]!.outcome?.kind).not.toBe("cancelled");
  });

  test("a resolved attack is not shown again after a card revealed in the responses to it", async () => {
    const t = await table();
    const last = [...revealing("q", [t.revealed(1), t.stunned]), t.hurt(1)];
    const attack = { frameId: "a", kind: "attack", enemy: t.villain, player: t.me, last } as const;
    const { walkthrough } = t.recap(
      "revealEncounterCards",
      revealing("r", [t.revealed(0), ...activating(attack, [t.hits(t.villain)])]),
    );
    expect(walkthrough.steps[3]!.beats.at(-1)!.activation).toBeNull();
  });

  test("a second activation of an attacking enemy, cancelled as it starts, leaves the attack going", async () => {
    const t = await table();
    const again = (phase: string) => ({
      type: "triggerEvent",
      phase,
      event: { kind: "enemyActivating", enemyInstanceId: t.villain, activation: "attack", playerId: t.other },
    });
    const { entries } = t.recap("enemyActivations", [
      t.activated("attack"),
      ...activating({ frameId: "a", kind: "attack", enemy: t.villain, player: t.me }, [
        ...framed("b", [again("initiated"), again("cancelled")]),
        t.stunned,
        t.hits(t.villain),
      ]),
    ]);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ outcome: { kind: "attack", attackedPlayerId: t.me } });
    expect(entries[0]!.told).toHaveLength(1);
  });

  test("an attack cancelled over two commands ends that one, not the enemy's next", async () => {
    const t = await table();
    const cancelled = {
      type: "activationCancelled",
      enemyInstanceId: t.villain,
      activation: "attack",
      byInstanceId: t.boost,
      discardedBoostCards: [],
    };
    const attack = { kind: "attack", enemy: t.villain } as const;
    const next = parked({ ...attack, frameId: "b", player: t.other }, "x", [t.hits(t.villain)]);
    const first = activating({ ...attack, frameId: "a", player: t.me, ends: "cancelled" }, [cancelled]);
    const cut = first.indexOf(cancelled) + 1;
    const { entries } = t.recap(
      "enemyActivations",
      [{ type: "framePushed", frameId: "x", frame: "ability" }, ...next.initiated, ...first.slice(0, cut)],
      [...first.slice(cut), { type: "framePopped", frameId: "x", frame: "ability" }, ...next.steps],
    );
    expect(entries).toMatchObject([{ told: [{ subject: null }] }, { outcome: { attackedPlayerId: t.other } }]);
  });
});

describe("an activation that did not happen", () => {
  // The player's form is read again once the interrupts to the activation are done, and the status that stops it too.
  test.each([
    ["scheme", "attack", "stunned", "cancelledAttack"],
    ["attack", "scheme", "confused", "cancelledSchemeOrThwart"],
  ] as const)("a %s that would be an %s by then is stopped as that", async (kind, to, status, reason) => {
    const t = await table();
    const event = { kind: "enemyActivating", enemyInstanceId: t.villain, activation: kind, playerId: t.me };
    const { entries } = t.recap("enemyActivations", [
      t.activated(kind),
      ...framed("a", [
        { type: "triggerEvent", phase: "initiated", event },
        t.stunned,
        { type: "statusRemoved", instanceId: t.villain, status, reason },
        { type: "triggerEvent", phase: "resolved", event },
      ]),
    ]);
    expect(entries).toHaveLength(1);
    expect(entries[0]!.outcome).toMatchObject({ kind: "cancelled", status, activation: to, playerId: t.me });
  });

  test("says so where a card stopped it, but not where its player was eliminated", async () => {
    const t = await table();
    const gone = {
      type: "activationSkipped",
      enemyInstanceId: t.villain,
      activation: "attack",
      reason: "playerEliminated",
    };
    const attack = { frameId: "a", kind: "attack", enemy: t.villain, player: t.me, ends: "cancelled" } as const;
    const [stopped, ended] = [[], [gone]].map(
      (inner) => t.recap("enemyActivations", [t.activated("attack"), ...activating(attack, inner)]).entries[0]!.outcome,
    );
    expect(stopped).toMatchObject({ kind: "cancelled", status: "stopped", activation: "attack" });
    expect(ended).toBeUndefined();
  });

  // Where a card can answer the enemy activating, the engine puts the attack on a frame of that.
  test.each([
    ["attack", "cancelled"],
    ["attack", "dashedStat"],
    ["attack", "leftPlay"],
    ["scheme", "cancelled"],
  ] as const)("says so inside the enemy activating too: %s %s", async (kind, why) => {
    const t = await table();
    const event = { kind: "enemyActivating", enemyInstanceId: t.villain, activation: kind, playerId: t.me };
    const skip = { type: "activationSkipped", enemyInstanceId: t.villain, activation: kind, reason: why };
    const attack = { frameId: "a", kind, enemy: t.villain, player: t.me, ends: "cancelled" } as const;
    const { entries } = t.recap("enemyActivations", [
      t.activated(kind),
      ...framed("outer", [
        { type: "triggerEvent", phase: "initiated", event },
        ...activating(attack, why === "cancelled" ? [] : [skip]),
        { type: "triggerEvent", phase: "resolved", event },
      ]),
    ]);
    expect(entries).toHaveLength(1);
    expect(entries[0]!.outcome).toMatchObject({ kind: "cancelled", status: "stopped", activation: kind });
  });

  test("another enemy's attack stopped inside this one leaves this one as it was", async () => {
    const t = await table();
    const other = { frameId: "b", kind: "attack", enemy: t.minion, player: t.me, ends: "cancelled" } as const;
    const { entries } = t.recap("enemyActivations", [
      t.activated("attack"),
      ...activating({ frameId: "a", kind: "attack", enemy: t.villain, player: t.me }, [
        ...activating(other, []),
        t.hits(t.villain),
      ]),
    ]);
    const outcomes = entries.map((entry) => [entry.cardInstanceId, entry.outcome?.kind]);
    expect(outcomes).toContainEqual([t.villain, "attack"]);
    expect(outcomes).toContainEqual([t.minion, "cancelled"]);
  });

  test("of two enemies waiting, each has its own steps, whichever goes first", async () => {
    const t = await table();
    const waiting = (frameId: string, enemy: InstanceId) =>
      parked({ frameId, kind: "attack", enemy, player: t.me }, "p", [t.hits(enemy)]);
    const [first, second] = [waiting("a", t.minion), waiting("b", t.boost)];
    const { entries } = t.recap("revealEncounterCards", [
      ...revealing("r", [t.revealed(0), ...framed("p", [...first.initiated, ...second.initiated], "ability")]),
      ...second.steps,
      ...first.steps,
    ]);
    const attacks = entries.filter((entry) => entry.outcome?.kind === "attack");
    expect(attacks.map((entry) => entry.cardInstanceId)).toEqual([t.boost, t.minion]);
  });
});

describe("a line of no activation", () => {
  test("an enemy that can't scheme has a row of its own, not a line of the activation before it", async () => {
    const t = await table();
    const { entries } = t.recap("enemyActivations", [
      t.activated("scheme"),
      ...activating({ frameId: "a", kind: "scheme", enemy: t.villain, player: t.me }, [t.schemed, t.threat(3)]),
      { type: "activationBlocked", enemyInstanceId: t.minion, activation: "scheme", playerId: t.me },
    ]);
    expect(entries.map((entry) => entry.kind)).toEqual(["activation", "card"]);
    expect(entries[0]!.told).toEqual([]);
    expect(entries[1]!.cardInstanceId).toBe(t.minion);
  });

  test("a card revealed outside step 4 that heads a row says its type", async () => {
    const t = await table();
    const { entries } = t.recap("placeThreat", [
      ...framed("p", [t.threat(1), ...advanced]),
      ...activating({ frameId: "a", kind: "attack", enemy: t.minion, player: t.me }, [t.hits(t.minion)]),
      t.revealed(0),
    ]);
    expect(entries.at(-1)!.headline).toMatch(/^You revealed /);
    expect(entries.at(-1)!.detail).toMatch(/^[a-z -]+$/);
  });
});
