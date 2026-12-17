/**
 * FFG ruling November 17, 2026 - Ruling 1 (docs/rulings/marvel-champions-rulings-post-rrg-1-7.md): an attack event's
 * target is not locked when it is played; it is determined as the ability initiates. "Assuming you completed up to step
 * 5 to play Gamma Blast, then before initiating its ability you could trigger Caught in the Crossfire on an attached
 * minion. If you do, that minion would be defeated and leave play, and would not be a valid target for Gamma Blast. At
 * this point you'd initiate Gamma Blast and determine its target, which has to be the villain if no other enemy is in
 * play, and which would trigger the villain's Retaliate."
 *
 * The engine asks Gamma Blast's enemy before its attack's "when … attacks" window, where Caught in the Crossfire is
 * heard, and asks it again once that window closes if the enemy left play (`rechooseDepartedOpeningTargets`,
 * `resolve/attack-ability.ts`). Spectrum (21007 Gamma Blast) against Core's Rhino, whose villain card is swapped for
 * Zola I (04109: Retaliate 1, no toughness, no abilities) by test surgery; Radioactive Man (01129, 7 hit points, no
 * guard) engaged with 6 damage, Caught in the Crossfire (58030) attached to it.
 */
import { cardId } from "@mc/content";
import {
  activeVillain,
  locateCard,
  type EngineDeps,
  type GameEvent,
  type GameState,
  type InstanceId,
} from "@mc/engine";
import { describe, expect, it } from "vitest";
import {
  P1,
  firstLegal,
  identityOf,
  inst,
  instancesOf,
  patchInstance,
  playerOf,
  runWith,
  settle,
  toHero,
  moveToHand,
  payWith,
  play,
  type Picker,
} from "../../testing/harness.js";
import { driveEventsPicking } from "../../testing/staging.js";
import { engageMinion } from "../../wave9/falcon/testing.js";
import { WONDER_MAN_OTHER_ASPECTS } from "../../wave10/wonder_man/other-aspects.js";
import { WAVE4_DEPS } from "../index.js";
import { startWave4Game } from "../testing.js";
import { spectrumScenario } from "./support.js";

const DEPS: EngineDeps = { ...WAVE4_DEPS, abilities: { ...WAVE4_DEPS.abilities, ...WONDER_MAN_OTHER_ASPECTS } };
const CROSSFIRE = "58030.caught-in-the-crossfire-interrupt";
const MINION = "crossfire-minion" as InstanceId;

/** Spectrum in hero form in Pulsar energy form (so Gamma Blast has no overkill), the minion armed, the villain Zola I. */
function table(): { readonly state: GameState; readonly villain: InstanceId; readonly upgrade: InstanceId } {
  const start = startWave4Game(spectrumScenario("rhino", { seed: 8 }));
  const pulsar = instancesOf(start, "21004")[0]!;
  const toPulsar: Picker = (s) =>
    s.pendingChoice?.options.some((o) => o.optionId === pulsar) ? [pulsar] : firstLegal(s);
  const hero = settle(runWith(DEPS, start, toHero()), toPulsar, undefined, DEPS);
  const villain = activeVillain(hero).instanceId;
  const asZola = patchInstance(hero, villain, { cardId: cardId("04109") });
  const zola: GameState = {
    ...asZola,
    villains: asZola.villains.map((v) =>
      v.instanceId === villain ? { ...v, cardId: cardId("04109"), side: "A", stageIndex: 0 } : v,
    ),
  };
  const engaged = patchInstance(engageMinion(zola, "01129", MINION, P1), MINION, { damage: 6 });
  // Test surgery: the last card of Spectrum's deck becomes Caught in the Crossfire, attached to the minion.
  const deck = playerOf(engaged, P1).deck;
  const upgrade = deck[deck.length - 1]!;
  const off: GameState = {
    ...engaged,
    players: engaged.players.map((p) => (p.playerId === P1 ? { ...p, deck: p.deck.slice(0, -1) } : p)),
  };
  const attached = patchInstance(
    patchInstance(off, upgrade, { cardId: cardId("58030"), faceup: true, controllerId: P1, attachedTo: MINION }),
    MINION,
    { attachments: [upgrade] },
  );
  return { state: attached, villain, upgrade };
}

/** Plays Gamma Blast (cost 3) from Spectrum's deck, returning the state and the events it logged. */
function gammaBlast(state: GameState, pick: Picker) {
  const given = moveToHand(state, P1, "21007");
  const id = given.ids[0]!;
  return driveEventsPicking(DEPS, given.state, pick, play(P1, id, payWith(given.state, P1, 3, [id])));
}
/** Every character attacked, in order (`characterAttacked`, initiated). */
const attackedCharacters = (events: readonly GameEvent[]): readonly InstanceId[] =>
  events.flatMap((e) =>
    e.type === "triggerEvent" && e.phase === "initiated" && e.event.kind === "characterAttacked"
      ? [e.event.targetInstanceId]
      : [],
  );

/** Gamma Blast's enemy: the minion while it is offered, else the first legal; Caught in the Crossfire when `crossfire`. */
const picking =
  (crossfire: boolean, targets: InstanceId[][]): Picker =>
  (s) => {
    const choice = s.pendingChoice;
    if (!choice) return [];
    if (choice.prompt.kind === "chooseTriggers") {
      const wanted = choice.options.filter(
        (o) => crossfire && o.ref.kind === "ability" && (o.ref.abilityId as string) === CROSSFIRE,
      );
      if (wanted.length > 0) return [wanted[0]!.optionId];
      return choice.minSelections > 0 ? [choice.options[0]!.optionId] : [];
    }
    if (choice.prompt.kind === "chooseTarget") {
      const offered = choice.options.map((o) => o.optionId as InstanceId);
      targets.push(offered);
      return offered.includes(MINION) ? [MINION] : firstLegal(s);
    }
    return firstLegal(s);
  };

describe("Gamma Blast's target is determined as it initiates (FFG ruling November 17, 2026 - Ruling 1)", () => {
  it("Caught in the Crossfire defeats the chosen minion: Gamma Blast's 7 damage goes to the villain, which retaliates", () => {
    const { state: before, villain } = table();
    const heroDamage = inst(before, identityOf(before, P1)).damage;
    const targets: InstanceId[][] = [];
    const { state, events } = gammaBlast(before, picking(true, targets));
    expect(locateCard(state, MINION)?.kind).not.toBe("playArea");
    // The choice is asked again once the minion is gone, among the enemies still in play: the villain only.
    expect(targets).toHaveLength(2);
    expect(targets[0]).toEqual(expect.arrayContaining([MINION, villain]));
    expect(targets[1]).toEqual([villain]);
    expect(inst(state, villain).damage).toBe(inst(before, villain).damage + 7);
    // The attack is against the villain alone: the departed minion was never attacked (ruling 197 aside, it is gone).
    expect(attackedCharacters(events)).toEqual([villain]);
    // Zola I's Retaliate 1 answers the attack on the villain (RRG 1.8 "Retaliate X", p. 38).
    expect(inst(state, identityOf(state, P1)).damage).toBe(heroDamage + 1);
  });

  it("control, Caught in the Crossfire declined: the minion is attacked and defeated, the villain is not", () => {
    const { state: before, villain } = table();
    const heroDamage = inst(before, identityOf(before, P1)).damage;
    const targets: InstanceId[][] = [];
    const { state, events } = gammaBlast(before, picking(false, targets));
    expect(targets).toHaveLength(1);
    expect(attackedCharacters(events)).toEqual([MINION]);
    expect(locateCard(state, MINION)?.kind).not.toBe("playArea");
    expect(inst(state, villain).damage).toBe(inst(before, villain).damage);
    expect(inst(state, identityOf(state, P1)).damage).toBe(heroDamage);
  });
});

/**
 * The same ruling for the common shape whose `attack` instruction follows the enemy choice directly (`attackAnEnemy`,
 * ~58 cards): Uppercut (21044, "Hero Action (attack): Deal 5 damage to an enemy"), a copy conjured into Spectrum's hand
 * by test surgery. Its attack event carries the chosen enemy into its "when … attacks" window, and the choice is asked
 * again at the attack's damage step if that enemy left play (`rechooseAttackEventTarget`, `resolve/attack-ability.ts`).
 */
describe("Uppercut (attackAnEnemy) also determines its target as it initiates (FFG ruling November 17, 2026 - Ruling 1)", () => {
  function uppercut(state: GameState, pick: Picker) {
    const deck = playerOf(state, P1).deck;
    const conjured = patchInstance(state, deck[0]!, { cardId: cardId("21044") });
    const given = moveToHand(conjured, P1, "21044");
    const id = given.ids[0]!;
    return driveEventsPicking(DEPS, given.state, pick, play(P1, id, payWith(given.state, P1, 3, [id])));
  }

  it("Caught in the Crossfire defeats the chosen minion: Uppercut's 5 damage goes to the villain, which retaliates", () => {
    const { state: before, villain } = table();
    const heroDamage = inst(before, identityOf(before, P1)).damage;
    const targets: InstanceId[][] = [];
    const { state, events } = uppercut(before, picking(true, targets));
    expect(locateCard(state, MINION)?.kind).not.toBe("playArea");
    expect(targets).toHaveLength(2);
    expect(targets[0]).toEqual(expect.arrayContaining([MINION, villain]));
    expect(targets[1]).toEqual([villain]);
    expect(inst(state, villain).damage).toBe(inst(before, villain).damage + 5);
    expect(attackedCharacters(events)).toEqual([villain]);
    expect(inst(state, identityOf(state, P1)).damage).toBe(heroDamage + 1);
  });

  it("control, Caught in the Crossfire declined: the minion is attacked and defeated, the villain is not", () => {
    const { state: before, villain } = table();
    const heroDamage = inst(before, identityOf(before, P1)).damage;
    const targets: InstanceId[][] = [];
    const { state, events } = uppercut(before, picking(false, targets));
    expect(targets).toHaveLength(1);
    expect(attackedCharacters(events)).toEqual([MINION]);
    expect(locateCard(state, MINION)?.kind).not.toBe("playArea");
    expect(inst(state, villain).damage).toBe(inst(before, villain).damage);
    expect(inst(state, identityOf(state, P1)).damage).toBe(heroDamage);
  });

  it("with a guard minion engaged, the choice asked again offers only that minion, not the villain it guards", () => {
    const GUARD = "guarding-mercenary" as InstanceId;
    const armed = table();
    // Hydra Mercenary (01101): 3 hit points, guard (RRG 1.8 "Guard", p. 21).
    const before = engageMinion(armed.state, "01101", GUARD, P1);
    const { villain } = armed;
    const heroDamage = inst(before, identityOf(before, P1)).damage;
    const targets: InstanceId[][] = [];
    const { state, events } = uppercut(before, picking(true, targets));
    expect(locateCard(state, MINION)?.kind).not.toBe("playArea");
    expect(targets).toHaveLength(2);
    expect([...targets[0]!].sort()).toEqual([GUARD, MINION].sort());
    expect(targets[1]).toEqual([GUARD]);
    expect(attackedCharacters(events)).toEqual([GUARD]);
    expect(locateCard(state, GUARD)?.kind).not.toBe("playArea");
    expect(inst(state, villain).damage).toBe(inst(before, villain).damage);
    expect(inst(state, identityOf(state, P1)).damage).toBe(heroDamage);
  });
});
