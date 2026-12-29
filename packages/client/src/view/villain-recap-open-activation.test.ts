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

describe("an activation the recap keeps open until it is over", () => {
  test("a choice between a scheme resolving and its threat landing tells the threat once", async () => {
    const t = await table();
    const entries = entriesOf(t, "revealEncounterCards", [
      revealed(t, 0),
      boost(t, 1),
      schemed(t),
      { type: "optionChosen", playerId: t.me, optionId: "x", label: "0", reason: "onlyOne", unavailable: [] },
      placed(t, 3),
    ]);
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
    const entries = entriesOf(t, "revealEncounterCards", [
      revealed(t, 0),
      boost(t, 1),
      { type: "activeVillainChanged", from: t.villain, to: t.villain, reason: "effect" },
      revealed(t, 2),
      attacked(t, 1),
    ]);
    expect(activations(entries)).toHaveLength(1);
    expect(activations(entries)[0]!.outcome).toMatchObject({ kind: "attack" });
  });

  test("a second revealed card keeps its own beats once the attack before it is cancelled", async () => {
    const t = await table();
    const entries = entriesOf(t, "revealEncounterCards", [
      revealed(t, 0),
      attacks(t),
      boost(t, 1),
      {
        type: "activationCancelled",
        enemyInstanceId: t.villain,
        activation: "attack",
        byInstanceId: t.card(1),
        discardedBoostCards: [],
      },
      revealed(t, 2),
      { type: "statusGiven", instanceId: t.hero, status: "stunned" },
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
    const stun = { type: "statusGiven", instanceId: t.hero, status: "stunned" };
    const entries = entriesOf(t, "revealEncounterCards", [revealed(t, 0), stun, revealed(t, 0), stun]);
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
    const entries = entriesOf(t, "revealEncounterCards", [
      revealed(t, 0),
      boost(t, 1),
      schemed(t),
      placed(t, 3),
      schemed(t, { enemyInstanceId: minion, threatPlaced: 2 }),
      placed(t, 2),
    ]);
    expect(activations(entries).map((entry) => entry.outcome)).toMatchObject([{ threat: 3 }, { threat: 2 }]);
  });

  test("an attack that becomes a scheme stays the attacked player's, told as the scheme", async () => {
    const t = await table();
    const other = t.game.players[1]!.playerId;
    const entries = entriesOf(t, "enemyActivations", [
      { type: "enemyActivated", enemyInstanceId: t.villain, playerId: other, activation: "attack" },
      schemed(t),
      placed(t, 3),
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
    const card = t.card(0);
    const [entry] = entriesOf(t, "revealEncounterCards", [revealed(t, 0)]);
    const printed = getCard(t.game, t.game.instances[card]!.cardId)!.name;
    expect(entry!.headline).toBe(printed);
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
