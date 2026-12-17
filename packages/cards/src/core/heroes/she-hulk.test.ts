import { cardId } from "@mc/content";
import {
  activeEncounterDeck,
  activeVillain,
  cardsInPlay,
  characterProfile,
  remainingHitPoints,
  type GameEvent,
  type GameState,
  type InstanceId,
} from "@mc/engine";
import { describe, expect, it } from "vitest";
import { CORE_DEPS } from "../index.js";
import { coreScenario } from "../setup.js";
import {
  endTurn,
  firstLegal,
  identityOf,
  inst,
  moveToHand,
  P1,
  patchInstance,
  payWith,
  play,
  playerOf,
  run,
  settle,
  stackEncounterDeck,
  startCoreGame,
  toHero,
} from "../../testing/harness.js";
import { driveEvents, driveEventsPicking, stageNemesisCardForReveal } from "../../testing/staging.js";

const vsRhino = () =>
  startCoreGame(coreScenario("rhino", { players: [{ starterDeckId: "core-she-hulk-aggression" }], seed: 21 }));

// RRG 1.8 Appendix IV FAQ, "SUPERHUMAN STRENGTH (#28)" (printed p. 57): "If She-Hulk attacks an enemy that cannot be
// stunned because it is already stunned or is stalwart, does Superhuman Strength's Forced Interrupt resolve? No. ...
// the effect cannot resolve and Superhuman Strength is not discarded."
describe("Superhuman Strength (01028) against an enemy that cannot be stunned (FAQ p. 57)", () => {
  it("an already stunned villain: the upgrade is not discarded", () => {
    const given = moveToHand(vsRhino(), P1, "01028");
    const [strength] = given.ids as [InstanceId];
    const hero = settle(run(given.state, toHero()));
    const villain = activeVillain(hero).instanceId;
    const stunned = patchInstance(hero, villain, { statuses: { ...inst(hero, villain).statuses, stunned: 1 } });
    const strong = run(stunned, play(P1, strength, payWith(stunned, P1, 2, given.ids)));
    const after = settle(
      run(strong, {
        type: "basicAttack",
        playerId: P1,
        attackerInstanceId: identityOf(strong),
        targetInstanceId: villain,
      }),
    );
    expect(inst(after, villain).damage).toBe(5);
    expect(playerOf(after, P1).discard).not.toContain(strength);
  });
});

// FFG rulings May 25, 2023 - Ruling 13 and May 30, 2023 - Ruling 14 (third bullet): an attacked enemy that leaves play
// leaves the Forced Response with no valid target.
describe("Superhuman Strength (01028) when the attacked enemy leaves play (FFG ruling May 25, 2023 - Ruling 13; May 30, 2023 - Ruling 14 third bullet)", () => {
  it("She-Hulk's attack defeats a minion: the Forced Response has no valid target, does not initiate, and the upgrade is not discarded", () => {
    // Hydra Mercenary (01101, 3 hit points) engages She-Hulk in the villain phase.
    const round2 = settle(run(stackEncounterDeck(vsRhino(), "01186", "01101"), endTurn()));
    const mercenary = playerOf(round2, P1).playArea.find((id) => inst(round2, id).cardId === "01101")!;
    expect(mercenary).toBeDefined();
    const given = moveToHand(round2, P1, "01028");
    const [strength] = given.ids as [InstanceId];
    const hero = settle(run(given.state, toHero()));
    const strong = run(hero, play(P1, strength, payWith(hero, P1, 2, given.ids)));
    const after = settle(
      run(strong, {
        type: "basicAttack",
        playerId: P1,
        attackerInstanceId: identityOf(strong),
        targetInstanceId: mercenary,
      }),
    );
    expect(activeEncounterDeck(after).discard).toContain(mercenary);
    expect(playerOf(after, P1).discard).not.toContain(strength);
    expect(cardsInPlay(after)).toContain(strength);
  });
});

// Issue #1547. RRG 1.8 "Villain Defeat" (p. 47): a next stage with the same title "is considered the same character as
// the defeated stage for purposes of card abilities", and status cards carry over to it. So a stage She-Hulk's attack
// defeats is still "the attacked enemy" once Rhino II is revealed: it has not left play, and the Forced Response stuns
// Rhino II. FFG ruling November 2024 (docs/rulings/post-rrg-1-6/05-november-2024.md, 34.2) reads Heroic Strike the
// same way: defeating Venom II still stuns Venom III, "A stage was defeated, but the character was not". The May 2023
// rulings above cover only an enemy that is itself defeated.
describe("Superhuman Strength (01028) when the attack defeats a villain stage (RRG 1.8 'Villain Defeat', p. 47; issue #1547)", () => {
  it("Rhino I falls to She-Hulk's attack: Superhuman Strength is discarded and Rhino II is stunned", () => {
    const given = moveToHand(vsRhino(), P1, "01028");
    const [strength] = given.ids as [InstanceId];
    const hero = settle(run(given.state, toHero()));
    const villainId = activeVillain(hero).instanceId;
    expect(activeVillain(hero).stageIndex).toBeLessThan(activeVillain(hero).lastStageIndex);
    // Leave the villain 1 hit point so She-Hulk's 5 ATK defeats this stage.
    const hp = remainingHitPoints(hero, villainId)!;
    const nearDead = patchInstance(hero, villainId, { damage: inst(hero, villainId).damage + hp - 1 });
    const stageBefore = activeVillain(nearDead).stageIndex;
    const strong = run(nearDead, play(P1, strength, payWith(nearDead, P1, 2, given.ids)));
    const after = settle(
      run(strong, {
        type: "basicAttack",
        playerId: P1,
        attackerInstanceId: identityOf(strong),
        targetInstanceId: villainId,
      }),
    );
    expect(after.outcome).toBeFalsy();
    expect(activeVillain(after).instanceId).toBe(villainId);
    expect(activeVillain(after).stageIndex).toBe(stageBefore + 1);
    expect(playerOf(after, P1).discard).toContain(strength);
    expect(inst(after, villainId).statuses.stunned).toBe(1);
  });

  it("control: the villain's last stage falls, the players win, and Superhuman Strength stays", () => {
    const given = moveToHand(vsRhino(), P1, "01028");
    const [strength] = given.ids as [InstanceId];
    const hero = settle(run(given.state, toHero()));
    const villainId = activeVillain(hero).instanceId;
    const lastStage: GameState = {
      ...hero,
      villains: hero.villains.map((v) => (v.instanceId === villainId ? { ...v, lastStageIndex: v.stageIndex } : v)),
    };
    const hp = remainingHitPoints(lastStage, villainId)!;
    const nearDead = patchInstance(lastStage, villainId, { damage: inst(lastStage, villainId).damage + hp - 1 });
    const strong = run(nearDead, play(P1, strength, payWith(nearDead, P1, 2, given.ids)));
    const after = run(strong, {
      type: "basicAttack",
      playerId: P1,
      attackerInstanceId: identityOf(strong),
      targetInstanceId: villainId,
    });
    expect(after.outcome?.result).toBe("win");
    expect(playerOf(after, P1).discard).not.toContain(strength);
  });
});

// Titania's Fury (01164) — "Titania attacks your hero. If Titania did not attack, heal all damage from Titania and this
// card gains surge." RRG 1.8 "Form, Change Form" (p. 21): a card ability that interacts with your hero does not
// interact with your identity while you are in alter-ego form, so Titania does not attack an alter-ego.
describe("Titania's Fury (01164) and your form", () => {
  const TITANIA = "01162";
  const attacksBy = (events: readonly GameEvent[], enemy: InstanceId) =>
    events.filter((e) => e.type === "attackResolved" && e.enemyInstanceId === enemy).length;
  /** Titania engaged with you (surgery: no reveal), 1 hit point left so her ATK (her remaining hit points) is 1. */
  function withTitania(): { state: GameState; titania: InstanceId } {
    const start = vsRhino();
    const titania = playerOf(start, P1).setAside.find((id) => inst(start, id).cardId === TITANIA) as InstanceId;
    const placed: GameState = {
      ...start,
      players: start.players.map((p) =>
        p.playerId === P1
          ? { ...p, setAside: p.setAside.filter((id) => id !== titania), playArea: [...p.playArea, titania] }
          : p,
      ),
    };
    const engaged = patchInstance(placed, titania, { faceup: true, engagedWith: P1, controllerId: null });
    const maxHp = characterProfile(engaged, titania, CORE_DEPS)!.maxHp;
    return { state: patchInstance(engaged, titania, { damage: maxHp - 1 }), titania };
  }

  it("alter-ego: Titania does not attack, so all damage is healed from her", () => {
    const { state, titania } = withTitania();
    const { state: after, events } = driveEvents(CORE_DEPS, stageNemesisCardForReveal(state, "01164"), endTurn());
    expect(attacksBy(events, titania)).toBe(0);
    expect(inst(after, titania).damage).toBe(0);
    // "This card gains surge": another encounter card is revealed after Titania's Fury.
    const revealed = events.flatMap((e) =>
      e.type === "encounterCardRevealed" ? [inst(after, e.instanceId).cardId] : [],
    );
    expect(revealed.indexOf(cardId("01164"))).toBeGreaterThanOrEqual(0);
    expect(revealed.length).toBeGreaterThan(revealed.indexOf(cardId("01164")) + 1);
  });

  it("hero form: Titania attacks your hero and keeps her damage", () => {
    const { state, titania } = withTitania();
    const before = inst(state, titania).damage;
    const { state: after, events } = driveEvents(
      CORE_DEPS,
      stageNemesisCardForReveal(state, "01164"),
      toHero(),
      endTurn(),
    );
    // Once as the villain phase activates her, once for Titania's Fury.
    expect(attacksBy(events, titania)).toBe(2);
    expect(inst(after, titania).damage).toBe(before);
  });
});

// RRG 1.8 "Initiating Abilities" (p. 24, step 2): a target is checked as each ability is initiated, before its cost.
describe("One-Two Punch (01024) with two copies in hand", () => {
  it("both picked after one basic attack: the first readies She-Hulk, the second stays in hand unpaid", () => {
    const given = moveToHand(vsRhino(), P1, "01024", "01024");
    expect(new Set(given.ids).size).toBe(2);
    const hero = settle(run(given.state, toHero()));
    const payers = payWith(hero, P1, 2, given.ids);
    const before = playerOf(hero, P1).hand.length;
    const { state } = driveEventsPicking(
      CORE_DEPS,
      hero,
      (current) => {
        const choice = current.pendingChoice!;
        const ids = choice.options.map((o) => String(o.optionId));
        if (choice.prompt.kind === "chooseTriggers") return ids.filter((id) => id.includes("01024.one-two-punch"));
        const payer = ids.find((id) => payers.some((card) => id.includes(card)));
        return payer ? [payer] : firstLegal(current);
      },
      {
        type: "basicAttack",
        playerId: P1,
        attackerInstanceId: identityOf(hero),
        targetInstanceId: activeVillain(hero).instanceId,
      },
    );
    expect(inst(state, identityOf(state)).exhausted).toBe(false);
    // One copy and the 1 card that paid for it have left the hand.
    expect(given.ids.map((id) => playerOf(state, P1).hand.includes(id)).sort()).toEqual([false, true]);
    expect(playerOf(state, P1).hand).toHaveLength(before - 2);
  });
});
