import { activeEncounterDeck, activeEncounterDeckId, activeVillain, applyCommand } from "@mc/engine";
import { characterProfile, type GameEvent, type GameState, type InstanceId } from "@mc/engine";
import { CORE_DEPS } from "../index.js";
import { coreScenario } from "../setup.js";
import {
  answer,
  applyOk,
  endTurn,
  firstLegal,
  identityOf,
  inst,
  instancesOf,
  moveToHand,
  P1,
  patchInstance,
  playerOf,
  run,
  settle,
  settleUntil,
  stackEncounterDeck,
  startCoreGame,
  toHero,
} from "../../testing/harness.js";
import { driveEvents } from "../../testing/staging.js";

const vsKlaw = (difficulty: "standard" | "expert" = "standard", modularSetIds?: readonly string[]) =>
  startCoreGame(
    coreScenario("klaw", {
      difficulty,
      ...(modularSetIds ? { modularSetIds } : {}),
      players: [{ starterDeckId: "core-she-hulk-aggression" }],
      seed: 5,
    }),
  );
const typeOf = (state: GameState, id: InstanceId) => state.cardPool[inst(state, id).cardId]?.type;
const minionsOf = (state: GameState) => playerOf(state, P1).playArea.filter((id) => typeOf(state, id) === "minion");

describe("coreScenario('klaw')", () => {
  it("setup: Defense Network is revealed, then 1B puts the first minion discarded into play engaged with the first player", () => {
    const state = vsKlaw();
    const network = instancesOf(state, "01125")[0] as InstanceId;
    expect(state.villainArea).toContain(network);
    expect(inst(state, network).threat).toBe(3);
    expect(minionsOf(state)).toHaveLength(1);
  });

  it('expert: Klaw (II) reveals The "Immortal" Klaw, which gives him +10 hit points while it\'s in play', () => {
    const state = vsKlaw("expert");
    expect(state.villainArea).toContain(instancesOf(state, "01127")[0]);
    expect(characterProfile(state, activeVillain(state).instanceId, CORE_DEPS)?.maxHp).toBe(18 + 10);
  });
});

describe("Klaw encounter set", () => {
  it("Weapons Runner's boost puts it into play engaged with the attacked player instead of being discarded", () => {
    const stacked = stackEncounterDeck(vsKlaw(), "01121", "01186", "01186");
    const runner = activeEncounterDeck(stacked).deck[0] as InstanceId;
    const after = settle(run(settle(run(stacked, toHero())), endTurn()));
    expect(playerOf(after, P1).playArea).toContain(runner);
    expect(inst(after, runner).engagedWith).toBe(P1);
    expect(activeEncounterDeck(after).discard).not.toContain(runner);
  });

  it("Sonic Boom: declining to spend [E][M][P] exhausts each character you control", () => {
    const atPrompt = settleUntil(run(stackEncounterDeck(vsKlaw(), "01186", "01123"), endTurn()), "spendResources");
    expect(atPrompt.pendingChoice?.prompt).toEqual({
      kind: "spendResources",
      requirement: { generic: 0, physical: 1, mental: 1, energy: 1 },
    });
    const after = settle(answer(atPrompt, []));
    expect(inst(after, identityOf(after)).exhausted).toBe(true);
  });

  // Issue 136: a character an encounter card exhausts in the villain phase is still exhausted when the next player phase
  // begins, since cards ready at the end of the player phase (RRG 1.8 "End of Player Phase", p. 18, step 3). The exhaust
  // names Sonic Boom as its source, which is what the game log tells the player.
  it("Sonic Boom's exhaust names Sonic Boom, and the hero stays exhausted into the next player phase", () => {
    const atPrompt = settleUntil(run(stackEncounterDeck(vsKlaw(), "01186", "01123"), endTurn()), "spendResources");
    const choice = atPrompt.pendingChoice!;
    const declined = applyOk(atPrompt, {
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.choiceId,
      selectedOptionIds: [],
    });
    const exhausted = declined.events.find((e) => e.type === "cardExhausted");
    expect(exhausted).toMatchObject({ instanceId: identityOf(declined.state) });
    const source = exhausted?.type === "cardExhausted" ? exhausted.sourceInstanceId : undefined;
    expect(source && inst(declined.state, source).cardId).toBe("01123");
    const next = settle(declined.state);
    expect(next.round).toBe(atPrompt.round + 1);
    expect(next.step.phase).toBe("player");
    expect(inst(next, identityOf(next)).exhausted).toBe(true);
  });

  it("Sonic Boom: paying [E][M][P] spends them and exhausts nothing", () => {
    const given = moveToHand(vsKlaw(), P1, "01088", "01089", "01090"); // Energy, Genius, Strength
    const atPrompt = settleUntil(run(stackEncounterDeck(given.state, "01186", "01123"), endTurn()), "spendResources");
    const after = settle(
      answer(
        atPrompt,
        given.ids.map((id) => `hand:${id}`),
      ),
    );
    expect(inst(after, identityOf(after)).exhausted).toBe(false);
    expect(playerOf(after, P1).discard).toEqual(expect.arrayContaining([...given.ids]));
  });
});

describe("Legions of Hydra modular set", () => {
  it("Legions of Hydra fetches Madame Hydra; she can't take damage while it's in play; her scheming adds 2 threat to it", () => {
    const round2 = settle(
      run(stackEncounterDeck(vsKlaw("standard", ["legions_of_hydra"]), "01186", "01180"), endTurn()),
    );
    const madame = instancesOf(round2, "01181")[0] as InstanceId;
    const legions = instancesOf(round2, "01180").find((id) => round2.villainArea.includes(id)) as InstanceId;
    expect(inst(round2, madame).engagedWith).toBe(P1);
    // 3 + 2 for each Hydra enemy in play (Madame Hydra at least).
    expect(inst(round2, legions).threat).toBeGreaterThanOrEqual(5);
    // She cannot take damage, so a basic attack cannot target her (RRG 1.8 "Target", p. 43; ruling Mar 19, 2026 (2)).
    const attacked = applyCommand(
      settle(run(round2, toHero())),
      { type: "basicAttack", playerId: P1, attackerInstanceId: identityOf(round2), targetInstanceId: madame },
      CORE_DEPS,
    );
    expect(attacked.ok).toBe(false);
    if (!attacked.ok) expect(attacked.error.code).toBe("no_valid_target");
    // Alter-ego: Madame Hydra schemes in the villain phase (the hazard icon deals two cards; both harmless here).
    const round3 = settle(run(stackEncounterDeck(round2, "01186", "01120", "01120"), endTurn()));
    expect(inst(round3, legions).threat - inst(round2, legions).threat).toBe(2);
  });

  it("with both copies of Legions of Hydra in play, the first player picks which one Madame Hydra's 2 threat goes on", () => {
    const round2 = settle(
      run(stackEncounterDeck(vsKlaw("standard", ["legions_of_hydra"]), "01186", "01180"), endTurn()),
    );
    // Round 3: Klaw's scheme advances the main scheme, and stage 1B discards until a minion (Armored Guard); the
    // second copy is then dealt and revealed (Madame Hydra is already in play, so it fetches nothing).
    const round3 = settle(run(stackEncounterDeck(round2, "01186", "01120", "01180"), endTurn()));
    const copies = instancesOf(round3, "01180").filter((id) => round3.villainArea.includes(id));
    expect(copies).toHaveLength(2);
    const [first, second] = copies as [InstanceId, InstanceId];
    const legionsPrompts: (readonly string[])[] = [];
    const pickSecond = (state: GameState) => {
      const choice = state.pendingChoice;
      if (choice?.prompt.kind === "chooseTarget" && choice.prompt.slot === "legions") {
        legionsPrompts.push(choice.options.map((o) => o.optionId));
        return [second];
      }
      return firstLegal(state);
    };
    const round4 = settle(run(stackEncounterDeck(round3, "01186"), endTurn()), pickSecond);
    expect(legionsPrompts).toEqual([expect.arrayContaining([first, second])]);
    expect(inst(round4, second).threat - inst(round3, second).threat).toBe(2);
    expect(inst(round4, first).threat).toBe(inst(round3, first).threat);
  });
});

// Masters of Mayhem (01133) — "Each Masters of Evil minion attacks the hero it is engaged with. If no attacks were made
// this way, search …". RRG 1.8 "Form, Change Form" (p. 21): "While a player is in alter-ego form, card abilities that
// interact with their hero do not interact with their identity." A minion engaged with an alter-ego has no hero to
// attack, so the search happens instead (reported on Discord, Black Panther vs Klaw).
describe("Masters of Mayhem (01133) and the engaged player's form", () => {
  const MASTERS_OF_EVIL = ["01129", "01130", "01131", "01132"];
  const mastersInPlay = (state: GameState) =>
    MASTERS_OF_EVIL.flatMap((code) => instancesOf(state, code)).filter((id) =>
      playerOf(state, P1).playArea.includes(id),
    );
  const attacksBy = (events: readonly GameEvent[], enemy: InstanceId) =>
    events.filter((e) => e.type === "attackResolved" && e.enemyInstanceId === enemy).length;
  /** Klaw with Melter (01132) taken from the encounter deck and engaged with you (surgery: no reveal). */
  function withMelterEngaged(): { state: GameState; melter: InstanceId } {
    const start = vsKlaw();
    const deckId = activeEncounterDeckId(start);
    const piles = activeEncounterDeck(start);
    const melter = instancesOf(start, "01132").find((id) => piles.deck.includes(id)) as InstanceId;
    const placed: GameState = {
      ...start,
      encounterDecks: {
        ...start.encounterDecks,
        [deckId]: { ...piles, deck: piles.deck.filter((id) => id !== melter) },
      },
      players: start.players.map((p) => (p.playerId === P1 ? { ...p, playArea: [...p.playArea, melter] } : p)),
    };
    return { state: patchInstance(placed, melter, { faceup: true, engagedWith: P1, controllerId: null }), melter };
  }

  it("alter-ego: the engaged minion does not attack, so a Masters of Evil minion is searched out and engaged with you", () => {
    const { state: start, melter: engaged } = withMelterEngaged();
    expect(mastersInPlay(start)).toEqual([engaged]);
    expect(playerOf(start, P1).identity.form).toBe("alterEgo");
    const { state: after, events } = driveEvents(CORE_DEPS, stackEncounterDeck(start, "01186", "01133"), endTurn());
    expect(attacksBy(events, engaged)).toBe(0);
    expect(inst(after, identityOf(after)).damage).toBe(0);
    const masters = mastersInPlay(after);
    expect(masters).toHaveLength(2);
    expect(masters.every((id) => inst(after, id).engagedWith === P1)).toBe(true);
  });

  it("alter-ego: a stunned engaged minion keeps its stun (it never tries to attack) and the search still happens", () => {
    const { state: engaged, melter } = withMelterEngaged();
    const start = patchInstance(engaged, melter, { statuses: { ...inst(engaged, melter).statuses, stunned: 1 } });
    const { state: after, events } = driveEvents(CORE_DEPS, stackEncounterDeck(start, "01186", "01133"), endTurn());
    expect(events.some((e) => e.type === "statusRemoved" && e.instanceId === melter)).toBe(false);
    expect(inst(after, melter).statuses.stunned).toBe(1);
    expect(mastersInPlay(after)).toHaveLength(2);
  });

  it("hero form: the engaged minion attacks the hero a second time and nothing is searched out", () => {
    const { state: start, melter: engaged } = withMelterEngaged();
    const { state: after, events } = driveEvents(
      CORE_DEPS,
      // Klaw gives himself 1 additional boost card when he attacks, so two fillers before Masters of Mayhem is dealt.
      stackEncounterDeck(start, "01186", "01186", "01133"),
      toHero(),
      endTurn(),
    );
    // Once as the villain phase activates it, once for Masters of Mayhem.
    expect(attacksBy(events, engaged)).toBe(2);
    expect(mastersInPlay(after)).toEqual([engaged]);
  });
});
