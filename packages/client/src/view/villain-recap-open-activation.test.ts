/**
 * The recap over event streams where an activation is interrupted before it is over: a choice before a scheme's threat
 * lands, a defender declared before the attack is on record, a card revealed and the villain changing mid-attack, an
 * attack that becomes a scheme, and a scheme that places less than its printed numbers.
 */
import { describe, expect, test } from "vitest";
import {
  cardsInPlay,
  faceVisible,
  getCard,
  type GameEvent,
  type GameState,
  type InstanceId,
  type PlayerId,
} from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { activating, framed, parked, revealing } from "./engine-frames.test-support.js";
import { recapListOf, recapListWordsOf } from "./villain-recap-list.js";
import { villainRecapOf, type RecapEntry } from "./villain-recap.js";
import { appendWalkthrough, emptyWalkthrough } from "./villain-walkthrough.js";

interface Table {
  readonly game: GameState;
  readonly me: PlayerId;
  readonly hero: InstanceId;
  readonly villain: InstanceId;
  readonly scheme: InstanceId;
  readonly card: (n: number) => InstanceId;
}

async function table(): Promise<Table> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }, { starterDeckId: "core-she-hulk-aggression" }],
    seed: 1,
  });
  const game = store.state.game!;
  const deck = Object.values(game.encounterDecks)[0]!.deck;
  return {
    game,
    me: game.players[0]!.playerId,
    hero: game.players[0]!.identity.instanceId,
    villain: game.activeVillainId!,
    scheme: game.mainScheme.instanceId,
    card: (n) => deck[n]!,
  };
}

function entriesOf(t: Table, step: "enemyActivations" | "revealEncounterCards", events: readonly object[]) {
  const all = [{ type: "stepChanged", to: { phase: "villain", kind: step } }, ...events] as unknown as GameEvent[];
  const walkthrough = appendWalkthrough(emptyWalkthrough(1), all, t.game, t.me, POOL_DEPS);
  const recap = villainRecapOf(walkthrough, t.game, t.game, t.me, POOL_DEPS);
  return recap.columns.find((column) => column.entries.length > 0 && column.number !== 5)!.entries;
}

type Step = "placeThreat" | "enemyActivations" | "revealEncounterCards";

/** The recap of a phase told over several steps, each step's events coming in one command or more. */
function recapOf(t: Table, steps: readonly (readonly [Step, ...(readonly object[])[]])[]) {
  let walkthrough = emptyWalkthrough(1);
  for (const [kind, ...commands] of steps) {
    const begin = { type: "stepChanged", to: { phase: "villain", kind } };
    for (const [n, command] of commands.entries()) {
      const events = (n === 0 ? [begin, ...command] : command) as unknown as GameEvent[];
      walkthrough = appendWalkthrough(walkthrough, events, t.game, t.me, POOL_DEPS);
    }
  }
  const recap = villainRecapOf(walkthrough, t.game, t.game, t.me, POOL_DEPS);
  const entries = (number: number) => recap.columns.find((column) => column.number === number)!.entries;
  return { walkthrough, entries, list: recapListOf(recap, recapListWordsOf(t.game, t.me)) };
}

const activations = (entries: readonly RecapEntry[]) => entries.filter((entry) => entry.kind === "activation");

const attacked = (t: Table, n: number) => ({
  type: "attackResolved",
  enemyInstanceId: t.villain,
  targetInstanceId: t.hero,
  baseAtk: 2,
  boostIcons: n,
  defenseReduction: 0,
  damageDealt: 2 + n,
});
const boost = (t: Table, n: number) => ({
  type: "boostCardFlipped",
  enemyInstanceId: t.villain,
  instanceId: t.card(n),
  boostIcons: 1,
});
const attacks = (t: Table, playerId: PlayerId = t.me) => ({
  type: "triggerEvent",
  phase: "initiated",
  event: { kind: "enemyAttack", enemyInstanceId: t.villain, attackedPlayerId: playerId },
});
const schemed = (t: Table, more: object = {}) => ({
  type: "schemeResolved",
  enemyInstanceId: t.villain,
  schemeInstanceId: t.scheme,
  baseSch: 1,
  boostIcons: 2,
  threatBonus: 0,
  threatPlaced: 3,
  ...more,
});
const placed = (t: Table, amount: number) => ({ type: "threatPlaced", schemeInstanceId: t.scheme, amount });
const revealed = (t: Table, n: number) => ({
  type: "encounterCardRevealed",
  instanceId: t.card(n),
  cardId: t.game.instances[t.card(n)]!.cardId,
  playerId: t.me,
});

/** A card's reveal, with what it does. */
const card = (t: Table, n: number, ...inner: readonly object[]) => revealing(`r${n}`, [revealed(t, n), ...inner]);
/** What an attack or a scheme is, the villain's against this player unless `more` says otherwise. */
const act = (t: Table, kind: "attack" | "scheme", more: { enemy?: InstanceId; player?: PlayerId } = {}) => {
  const of = { kind, enemy: t.villain, player: t.me, ...more };
  return { ...of, frameId: `${kind}-${of.enemy}-${of.player}` };
};
const advanced = { type: "mainSchemeAdvanced", stageIndex: 1, stageId: "x" };

describe("an activation the recap keeps open until it is over", () => {
  test("a choice between a scheme resolving and its threat landing tells the threat once", async () => {
    const t = await table();
    const chosen = {
      type: "optionChosen",
      playerId: t.me,
      optionId: "x",
      label: "0",
      reason: "onlyOne",
      unavailable: [],
    };
    const entries = entriesOf(
      t,
      "revealEncounterCards",
      card(t, 0, ...activating(act(t, "scheme"), [boost(t, 1), schemed(t), chosen, placed(t, 3)])),
    );
    const [scheme] = activations(entries);
    expect(scheme!.outcome).toMatchObject({ kind: "scheme", threat: 3 });
    expect(entries.flatMap((entry) => entry.effects).filter((line) => line.includes("threat placed"))).toEqual([]);
  });

  test("a defender declared before the attack's first boost card is credited", async () => {
    const t = await table();
    const entries = entriesOf(t, "revealEncounterCards", [
      revealed(t, 0),
      attacks(t),
      { type: "defenderDeclared", attackInstanceId: t.villain, defenderInstanceId: t.hero },
      boost(t, 1),
      attacked(t, 1),
    ]);
    expect(activations(entries)[0]!.outcome).toMatchObject({ defender: { instanceId: t.hero } });
  });

  test("a card revealed and the villain changing in the middle of an attack leave it one row", async () => {
    const t = await table();
    const changed = { type: "activeVillainChanged", from: t.villain, to: t.villain, reason: "effect" };
    const entries = entriesOf(
      t,
      "revealEncounterCards",
      card(t, 0, ...activating(act(t, "attack"), [boost(t, 1), changed, ...card(t, 2), attacked(t, 1)])),
    );
    expect(activations(entries)).toHaveLength(1);
    expect(activations(entries)[0]!.outcome).toMatchObject({ kind: "attack" });
  });

  test("a second revealed card keeps its own beats once the attack before it is cancelled", async () => {
    const t = await table();
    const cancelled = {
      type: "activationCancelled",
      enemyInstanceId: t.villain,
      activation: "attack",
      byInstanceId: t.card(1),
      discardedBoostCards: [],
    };
    const entries = entriesOf(t, "revealEncounterCards", [
      ...card(t, 0, ...activating({ ...act(t, "attack"), ends: "cancelled" }, [boost(t, 1), cancelled])),
      ...card(t, 2, stunned(t)),
    ]);
    const last = entries.at(-1)!;
    expect(last.kind).toBe("card");
    expect(last.effects).toHaveLength(1);
    expect(activations(entries)[0]!.effects.join(" ")).not.toContain("stunned");
  });

  test("a scheme whose threat is all prevented says none was placed", async () => {
    const t = await table();
    const entries = entriesOf(t, "enemyActivations", [
      { type: "enemyActivated", enemyInstanceId: t.villain, playerId: t.me, activation: "scheme" },
      schemed(t),
      { type: "threatPrevented", schemeInstanceId: t.scheme, amount: 3 },
      {
        type: "triggerEvent",
        phase: "resolved",
        event: { kind: "placeThreat", schemeInstanceId: t.scheme, amount: 0, sourceInstanceId: t.villain },
      },
    ]);
    expect(activations(entries)[0]!.outcome).toMatchObject({ kind: "scheme", threat: 0 });
  });

  test("indirect damage is not an attack that was blocked for nothing", async () => {
    const t = await table();
    const entries = entriesOf(t, "enemyActivations", [
      { type: "enemyActivated", enemyInstanceId: t.villain, playerId: t.me, activation: "attack" },
      attacked(t, 1),
      { type: "damageDealt", targetInstanceId: t.hero, sourceInstanceId: t.villain, amount: 3, frameId: "f9" },
      {
        type: "triggerEvent",
        phase: "resolved",
        event: {
          kind: "dealDamage",
          targetInstanceId: t.hero,
          sourceInstanceId: t.villain,
          amount: 3,
          fromAttack: true,
          indirect: true,
        },
      },
    ]);
    expect(activations(entries)[0]!.outcome).toMatchObject({ kind: "attack", shared: true, taken: null });
  });

  test("threat sent to another scheme settles nothing: the number is what reached its own", async () => {
    const t = await table();
    const other = t.card(3);
    const settled = (schemeInstanceId: InstanceId, amount: number) => ({
      type: "triggerEvent",
      phase: "resolved",
      event: { kind: "placeThreat", schemeInstanceId, amount, sourceInstanceId: t.villain },
    });
    const entries = entriesOf(t, "enemyActivations", [
      { type: "enemyActivated", enemyInstanceId: t.villain, playerId: t.me, activation: "scheme" },
      schemed(t),
      { type: "threatPlaced", schemeInstanceId: other, amount: 1 },
      settled(other, 1),
      placed(t, 2),
      settled(t.scheme, 2),
    ]);
    expect(activations(entries)[0]!.outcome).toMatchObject({ kind: "scheme", threat: 2 });
  });

  test("a card revealed twice in one phase keeps each reveal's beats with that reveal", async () => {
    const t = await table();
    const again = revealing("again", [revealed(t, 0), stunned(t)]);
    const entries = entriesOf(t, "revealEncounterCards", [...card(t, 0, stunned(t)), ...again]);
    expect(entries.map((entry) => entry.effects.length)).toEqual([1, 1]);
  });

  test("a scheme that becomes an attack before it begins is one row, against whom the attack says", async () => {
    const t = await table();
    const other = t.game.players[1]!.playerId;
    const entries = entriesOf(t, "enemyActivations", [
      { type: "enemyActivated", enemyInstanceId: t.villain, playerId: other, activation: "scheme" },
      attacks(t),
      attacked(t, 1),
    ]);
    expect(activations(entries)).toHaveLength(1);
    expect(activations(entries)[0]!.outcome).toMatchObject({ kind: "attack", attackedPlayerId: t.me });
  });

  test("two schemes a card starts, one after the other, are two rows", async () => {
    const t = await table();
    const minion = t.card(4);
    const theirs = schemed(t, { enemyInstanceId: minion, threatPlaced: 2 });
    const entries = entriesOf(
      t,
      "revealEncounterCards",
      card(
        t,
        0,
        ...activating(act(t, "scheme"), [boost(t, 1), schemed(t), placed(t, 3)]),
        ...activating(act(t, "scheme", { enemy: minion }), [theirs, placed(t, 2)]),
      ),
    );
    expect(activations(entries).map((entry) => entry.outcome)).toMatchObject([{ threat: 3 }, { threat: 2 }]);
  });

  test("an attack that becomes a scheme stays the attacked player's, told as the scheme", async () => {
    const t = await table();
    const player = t.game.players[1]!.playerId;
    const instead = activating(act(t, "scheme", { player }), [schemed(t), placed(t, 3)]);
    const entries = entriesOf(t, "enemyActivations", [
      activated(t, "attack", player),
      ...framed("a", [attacks(t, player), ...instead, trigger("cancelled", "enemyAttack", t.villain, player)]),
    ]);
    expect(activations(entries)).toHaveLength(1);
    expect(activations(entries)[0]).toMatchObject({ outcome: { kind: "scheme", threat: 3 }, seatIsViewer: false });
  });

  test("a scheme that places less than its numbers prints the minus", async () => {
    const t = await table();
    const entries = entriesOf(t, "enemyActivations", [
      { type: "enemyActivated", enemyInstanceId: t.villain, playerId: t.me, activation: "scheme" },
      boost(t, 1),
      schemed(t, { threatBonus: -1, threatPlaced: 2 }),
      placed(t, 2),
    ]);
    expect(activations(entries)[0]!.detail).toContain("boost 2 − 1 = 2");
  });

  test("a revealed card is named as printed, though it is facedown again after the phase", async () => {
    const t = await table();
    const [entry] = entriesOf(t, "revealEncounterCards", card(t, 0));
    const printed = getCard(t.game, t.game.instances[t.card(0)]!.cardId)!.name;
    expect(entry!.headline).toBe(printed);
  });

  test("a card revealed where it was in play has the name the log gives it, not its other side's", async () => {
    const t = await table();
    const flipped = { ...revealed(t, 0), instanceId: t.villain, inPlay: true };
    const [entry] = entriesOf(t, "revealEncounterCards", revealing("r", [flipped]));
    expect(entry!.headline).toBe("Rhino");
  });

  test("what happens before the first activation has a row of its own", async () => {
    const t = await table();
    const entries = entriesOf(t, "enemyActivations", [
      placed(t, 1),
      { type: "enemyActivated", enemyInstanceId: t.villain, playerId: t.me, activation: "scheme" },
      schemed(t),
      placed(t, 3),
    ]);
    expect(entries[0]).toMatchObject({ kind: "card", change: { kind: "threat", amount: 1 } });
  });
});

const activated = (t: Table, activation: "attack" | "scheme", playerId: PlayerId = t.me, enemy = t.villain) => ({
  type: "enemyActivated",
  enemyInstanceId: enemy,
  playerId,
  activation,
});
const trigger = (
  phase: "initiated" | "resolved" | "cancelled",
  kind: "enemyAttack" | "enemyScheme",
  enemyInstanceId: InstanceId,
  playerId: PlayerId,
) => ({
  type: "triggerEvent",
  phase,
  event: { kind, enemyInstanceId, ...(kind === "enemyAttack" ? { attackedPlayerId: playerId } : { playerId }) },
});
const stunned = (t: Table) => ({ type: "statusGiven", instanceId: t.hero, status: "stunned" });

describe("whom an activation is against, and which one a beat belongs to", () => {
  test("a scheme a card starts is against the player the engine names, not the one who revealed the card", async () => {
    const t = await table();
    const other = t.game.players[1]!.playerId;
    const minion = t.card(4);
    const { entries } = recapOf(t, [
      [
        "revealEncounterCards",
        [revealed(t, 0), trigger("initiated", "enemyScheme", t.villain, other)],
        // Its boost card in a later command, then two schemes with no boost card at all.
        [boost(t, 2), schemed(t), placed(t, 3), trigger("resolved", "enemyScheme", t.villain, other)],
        [
          trigger("initiated", "enemyScheme", minion, t.me),
          schemed(t, { enemyInstanceId: minion, threatPlaced: 0 }),
          trigger("resolved", "enemyScheme", minion, t.me),
        ],
        [trigger("initiated", "enemyScheme", t.villain, other), schemed(t, { threatPlaced: 0 })],
      ],
    ]);
    expect(activations(entries(4)).map((entry) => entry.seatIsViewer)).toEqual([false, true, false]);
  });

  test("schemes that wait on one another keep their own players", async () => {
    const t = await table();
    const other = t.game.players[1]!.playerId;
    const minion = t.card(4);
    const push = (frameId: string) => ({ type: "framePushed", frameId, frame: "event", description: "" });
    const first = activating(act(t, "scheme", { player: other }), [schemed(t), placed(t, 3)]);
    const theirs = schemed(t, { enemyInstanceId: minion, threatPlaced: 2 });
    const second = activating(act(t, "scheme", { enemy: minion }), [theirs, placed(t, 2)]);
    // The engine puts both on its stack at once, the first to act on top.
    const both = [first[0]!, push(act(t, "scheme", { enemy: minion }).frameId), ...first.slice(1), ...second.slice(1)];
    const whole = card(t, 0, ...both);
    const { entries } = recapOf(t, [["revealEncounterCards", whole.slice(0, -4), whole.slice(-4)]]);
    expect(activations(entries(4))).toMatchObject([
      { cardInstanceId: t.villain, seatIsViewer: false, outcome: { threat: 3 } },
      { cardInstanceId: minion, seatIsViewer: true, outcome: { threat: 2 } },
    ]);
  });

  test("enemies activated while another is resolving are one row each", async () => {
    const t = await table();
    const other = t.game.players[1]!.playerId;
    const [first, second] = [t.card(4), t.card(5)];
    const theirs = schemed(t, { enemyInstanceId: first, threatPlaced: 1 });
    const scheme = parked(act(t, "scheme", { enemy: first, player: other }), "x", [theirs, placed(t, 1)]);
    const hit = { ...attacked(t, 0), enemyInstanceId: second };
    const attack = parked(act(t, "attack", { enemy: second }), "x", [hit]);
    const ability = [
      activated(t, "scheme", other, first),
      ...scheme.initiated,
      activated(t, "attack", t.me, second),
      ...attack.initiated,
    ];
    const { entries } = recapOf(t, [
      [
        "enemyActivations",
        [
          activated(t, "scheme"),
          ...activating(act(t, "scheme"), [schemed(t), placed(t, 3), ...framed("x", ability, "ability")]),
        ],
        scheme.steps,
        attack.steps,
      ],
    ]);
    expect(activations(entries(2))).toMatchObject([
      { cardInstanceId: t.villain, outcome: { kind: "scheme", threat: 3 } },
      { cardInstanceId: first, seatIsViewer: false, outcome: { kind: "scheme", threat: 1 } },
      { cardInstanceId: second, seatIsViewer: true, outcome: { kind: "attack" } },
    ]);
  });

  test("a scheme whose new stage starts an attack is told in order: the stage, the responses to the scheme, the attack", async () => {
    const t = await table();
    const minion = t.card(4);
    const attack = parked(act(t, "attack", { enemy: minion }), "x", [{ ...attacked(t, 0), enemyInstanceId: minion }]);
    const ability = framed("x", attack.initiated, "ability");
    const stage = framed("p", [placed(t, 3), advanced, ...ability, attack.suspended]);
    const hurt = { type: "damageDealt", targetInstanceId: t.hero, sourceInstanceId: t.card(5), amount: 1 };
    const { entries } = recapOf(t, [
      [
        "enemyActivations",
        [activated(t, "scheme"), ...activating({ ...act(t, "scheme"), last: [hurt] }, [schemed(t), ...stage])],
        [attack.resumed, ...attack.steps],
      ],
    ]);
    const rows = entries(2);
    expect(rows.map((entry) => entry.kind)).toEqual(["activation", "mainScheme", "card", "activation"]);
    expect(rows[0]).toMatchObject({ outcome: { kind: "scheme", threat: 3 }, told: [] });
    expect(rows[2]!.change).toMatchObject({ kind: "damage", amount: 1 });
    expect(rows[3]!.cardInstanceId).toBe(minion);
  });

  test("what the new stage does while a minion's attack waits for it is not under that attack", async () => {
    const t = await table();
    const minion = t.card(4);
    const attack = parked(act(t, "attack", { enemy: minion }), "x", [{ ...attacked(t, 0), enemyInstanceId: minion }]);
    const ability = framed("x", attack.initiated, "ability");
    const stage = [placed(t, 1), advanced, ...ability, attack.suspended, placed(t, 6)];
    const { entries } = recapOf(t, [["placeThreat", [...framed("p", stage), attack.resumed, ...attack.steps]]]);
    expect(entries(1).map((entry) => entry.kind)).toEqual(["card", "mainScheme", "activation"]);
    expect(entries(1)[1]!.told).toMatchObject([{ change: { kind: "threat", amount: 6 } }]);
    expect(entries(1)[2]).toMatchObject({ outcome: { kind: "attack" }, told: [] });
  });

  test("a scheme that takes an attack's place is one row, and the next card revealed is not under it", async () => {
    const t = await table();
    const instead = [
      attacks(t),
      trigger("initiated", "enemyScheme", t.villain, t.me),
      schemed(t),
      placed(t, 3),
      trigger("resolved", "enemyScheme", t.villain, t.me),
      trigger("cancelled", "enemyAttack", t.villain, t.me),
    ];
    const { entries } = recapOf(t, [
      ["revealEncounterCards", [revealed(t, 0), ...instead, revealed(t, 2), ...instead]],
    ]);
    expect(entries(4).map((entry) => entry.kind)).toEqual(["card", "activation", "card", "activation"]);
    expect(entries(4).flatMap((entry) => entry.told)).toEqual([]);
  });

  test("the end of an enemy's first attack does not end the one it has waiting", async () => {
    const t = await table();
    const other = t.game.players[1]!.playerId;
    const defends = { type: "defenderDeclared", attackInstanceId: t.villain, defenderInstanceId: t.hero };
    const next = parked(act(t, "attack", { player: other }), "x", [defends, attacked(t, 1)]);
    const ability = framed("x", [...next.initiated, ...activating(act(t, "attack"), [attacked(t, 0)])], "ability");
    const { entries } = recapOf(t, [["revealEncounterCards", card(t, 0, ...ability, ...next.steps)]]);
    expect(activations(entries(4))).toMatchObject([
      { outcome: { attackedPlayerId: t.me, defender: null } },
      { outcome: { attackedPlayerId: other, defender: { instanceId: t.hero } } },
    ]);
  });

  test("an attack cancelled inside another takes no later beat, and its line stays where it was", async () => {
    const t = await table();
    const other = t.game.players[1]!.playerId;
    const minion = t.card(4);
    const cancelled = framed("m", [
      trigger("initiated", "enemyAttack", minion, other),
      trigger("cancelled", "enemyAttack", minion, other),
    ]);
    const { entries } = recapOf(t, [
      [
        "enemyActivations",
        [activated(t, "attack"), ...activating(act(t, "attack"), [...cancelled, stunned(t), attacked(t, 0)])],
        [activated(t, "scheme", other), schemed(t), placed(t, 3)],
      ],
    ]);
    const rows = entries(2);
    expect(rows.map((entry) => entry.cardInstanceId)).toEqual([t.villain, minion, t.villain]);
    expect(rows[0]!.effects.join(" ")).toContain("stunned");
    expect(rows[1]!.headline).toContain("did not attack");
    expect(rows[1]!.told).toEqual([]);
  });
});

describe("what a row says, once and in order", () => {
  test("another card's threat is told when the scheme's own was prevented", async () => {
    const t = await table();
    const prevented = {
      type: "triggerEvent",
      phase: "resolved",
      event: { kind: "placeThreat", schemeInstanceId: t.scheme, amount: 0, sourceInstanceId: t.villain },
    };
    const { entries } = recapOf(t, [
      ["enemyActivations", [activated(t, "scheme"), schemed(t), prevented, placed(t, 1)]],
    ]);
    const [row] = activations(entries(2));
    expect(row!.outcome).toMatchObject({ threat: 0 });
    expect(row!.told).toMatchObject([{ change: { kind: "threat", amount: 1 } }]);
  });

  test("an attack announced in a later command than its activation does not repeat its own row", async () => {
    const t = await table();
    const { entries, walkthrough } = recapOf(t, [
      ["enemyActivations", [activated(t, "attack")], [stunned(t)], [attacks(t)], [attacked(t, 0)]],
    ]);
    // The walkthrough has the line; the row already says it.
    expect(walkthrough.steps[1]!.beats.some((beat) => beat.eventType === "triggerEvent")).toBe(true);
    expect(entries(2)).toHaveLength(1);
    expect(entries(2)[0]!.effects).toHaveLength(1);
  });

  test("a scheme turned into an attack does not repeat the attack under its row", async () => {
    const t = await table();
    const other = t.game.players[1]!.playerId;
    const { entries } = recapOf(t, [
      [
        "enemyActivations",
        [
          activated(t, "scheme"),
          trigger("initiated", "enemyScheme", t.villain, t.me),
          attacks(t, other),
          attacked(t, 0),
          trigger("resolved", "enemyAttack", t.villain, other),
          trigger("cancelled", "enemyScheme", t.villain, t.me),
        ],
      ],
    ]);
    expect(entries(2)).toHaveLength(1);
    expect(entries(2)[0]).toMatchObject({ outcome: { kind: "attack", attackedPlayerId: other }, effects: [] });
  });

  test("step 1 is told in the order it happened, an attack in it as a row of its own", async () => {
    const t = await table();
    const minion = t.card(4);
    const { entries } = recapOf(t, [
      [
        "placeThreat",
        [
          ...framed("p", [placed(t, 1), advanced]),
          { type: "damageDealt", targetInstanceId: t.hero, sourceInstanceId: t.card(5), amount: 1 },
          activated(t, "attack", t.me, minion),
          { ...attacked(t, 0), enemyInstanceId: minion },
        ],
      ],
    ]);
    expect(entries(1).map((entry) => entry.kind)).toEqual(["card", "mainScheme", "card", "activation"]);
    expect(entries(1)[0]!.told).toEqual([]);
    expect(entries(1)[2]!.change).toMatchObject({ kind: "damage", amount: 1 });
  });
});

describe("a card revealed before the reveal step", () => {
  const inStepTwo = (t: Table) =>
    ["enemyActivations", [activated(t, "attack"), revealed(t, 0), attacked(t, 0)]] as const;

  test("is told where it was revealed, with its type, and not again in step 4", async () => {
    const t = await table();
    const { entries, list } = recapOf(t, [inStepTwo(t), ["revealEncounterCards", [stunned(t), ...card(t, 1)]]]);
    const name = getCard(t.game, t.game.instances[t.card(0)]!.cardId)!.name;
    // Once in the grid, name, player and type; the list has the type as small words, with the card's picture.
    const told = entries(2).flatMap((entry) => entry.effects.filter((line) => line.includes(name)));
    expect(told).toEqual([expect.stringMatching(/^You revealed .+ · [a-z -]+$/)]);
    const line = list.lines.find((each) => each.text === `You revealed ${name}.`)!;
    expect(line).toMatchObject({ under: true, picture: { kind: "card", instanceId: t.card(0) } });
    expect(line.detail).toHaveLength(1);
    // Step 4 has what happened before its first reveal, then that reveal.
    expect(entries(4).map((entry) => entry.cardInstanceId)).toEqual([null, t.card(1)]);
    expect(entries(4)[0]!.headline).toContain("stunned");
  });

  test("and revealed again in step 4 is there once", async () => {
    const t = await table();
    const { entries } = recapOf(t, [inStepTwo(t), ["revealEncounterCards", card(t, 0, stunned(t))]]);
    expect(entries(4)).toHaveLength(1);
    expect(entries(4)[0]!.effects.join(" ")).toContain("stunned");
  });
});

describe("a card facedown and still in play", () => {
  test("is not named for what it hides when an attack hits it", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await store.start({
      scenarioId: "ultron",
      difficulty: "standard",
      players: [{ starterDeckId: "core-spider-man-justice" }, { starterDeckId: "core-she-hulk-aggression" }],
      seed: 5,
    });
    let game = store.state.game!;
    const drones = () => cardsInPlay(game).filter((id) => !faceVisible(game, id));
    for (let i = 0; i < 200 && drones().length === 0; i++) {
      const actions = store.state.legal!.actions;
      if (actions.kind === "choice") {
        await store.resolveChoice(actions.choice.options.slice(0, actions.choice.minSelections).map((o) => o.optionId));
      } else await store.dispatch({ type: "endTurn", playerId: store.state.perspectiveId } as never);
      game = store.state.game!;
    }
    const drone = drones()[0]!;
    const events = [
      { type: "stepChanged", to: { phase: "villain", kind: "enemyActivations" } },
      {
        type: "enemyActivated",
        enemyInstanceId: game.activeVillainId,
        playerId: game.players[0]!.playerId,
        activation: "attack",
      },
      {
        type: "attackResolved",
        enemyInstanceId: game.activeVillainId,
        targetInstanceId: drone,
        baseAtk: 2,
        boostIcons: 0,
        defenseReduction: 0,
        damageDealt: 2,
      },
    ] as unknown as GameEvent[];
    const walkthrough = appendWalkthrough(emptyWalkthrough(1), events, game, game.players[0]!.playerId, POOL_DEPS);
    const hidden = getCard(game, game.instances[drone]!.cardId)!.name;
    const activation = walkthrough.activation;
    expect(activation?.kind === "attack" && activation.resolved?.targetName).toBeTruthy();
    expect(activation?.kind === "attack" && activation.resolved?.targetName).not.toBe(hidden);
  }, 60_000);
});
