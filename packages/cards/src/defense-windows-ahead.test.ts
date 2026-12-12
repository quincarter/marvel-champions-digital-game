/**
 * The defend prompt's look-ahead (`defenseWindowsAhead`, `damagePreventionAhead`) against real cards: each answer has to
 * follow the attack's own outcome, which is what the prompt's damage ranges know before a boost card is turned up.
 */
import { describe, expect, it } from "vitest";
import {
  damagePreventionAhead,
  defendPreview,
  defenseWindowsAhead,
  type GameState,
  type InstanceId,
  type PlannedDefense,
} from "@mc/engine";
import {
  answer,
  endTurn,
  firstLegal,
  identityOf,
  P1,
  patchInstance,
  runWith,
  settle,
  settleUntil,
  stackEncounterDeck,
} from "./testing/harness.js";
import { accepting } from "./wave7/cross-hero-testing.js";
import { conjure, DEPS, intoPlay, rhino } from "./testing/qa-bench.js";

const BACKFLIP = "01003";
const UNFLAPPABLE = "09020"; // "After you defend against an attack and take no damage"
const REDIRECTION_MASTERY = "64018"; // "After you exactly defend an attack"
const NEVER_BACK_DOWN = "14014"; // "When you defend against an attack, you get +2 DEF"
const THE_BEST_DEFENSE = "25020"; // "When your hero defends against an attack, use its ATK instead of its DEF"
const COUNTER_PUNCH = "01077"; // "After your hero defends against an enemy attack"
const WARNING = "09021"; // "When a hero would take any amount of damage, reduce that amount by 1"
const JUDOKA_SKILL = "38014"; // "When you defend against an enemy attack, ... that enemy gets -2 ATK for that attack"
const RAPID_GROWTH = "13005"; // "When you use a basic power, change to your Giant hero form and get +2 to that power"
const MASS_FORM = "26002"; // Vision's: Intangible, or Dense flipped
const MASS_INCREASE = "26012"; // Dense only: "When Vision defends, prevent all damage from that attack"
const SHADOWCAT_FORM = "32031"; // Solid, or Phased flipped: "While Shadowcat is defending, she cannot take damage"
const MAGIC_BARRIER = "45040"; // (defense) "When an enemy attacks, prevent 3 of the damage"
const CROWD_CONTROL = "01108"; // 2 boost icons and no "Boost" ability
const RESOURCE = "01088"; // Energy, to pay with

/** Spider-Man (DEF 3) at the defend prompt of Rhino's attack with `atkBonus`, only what `stage` gives him in hand. */
const atDefendPrompt = (atkBonus: number, stage: (state: GameState) => GameState): GameState =>
  promptOf(rhino(), atkBonus, stage);

function promptOf(start: GameState, atkBonus: number, stage: (state: GameState) => GameState): GameState {
  const safe = patchInstance(start, start.mainScheme.instanceId, { threat: 0 });
  const prompt = settleUntil(runWith(DEPS, safe, endTurn(P1)), "declareDefender", firstLegal, DEPS);
  return stage({
    ...prompt,
    players: prompt.players.map((p) => ({ ...p, hand: [], deck: [...p.hand, ...p.deck] })),
    stack: prompt.stack.map((frame) =>
      frame.kind === "event" && frame.event.kind === "enemyAttack"
        ? { ...frame, vars: { ...frame.vars, atkBonus } }
        : frame,
    ),
  });
}

const option = (state: GameState, defender: InstanceId | null): PlannedDefense =>
  defendPreview(state, DEPS)!.find((one) => one.defenderInstanceId === defender)!;

const codes = (state: GameState, found: ReturnType<typeof defenseWindowsAhead>) =>
  found.map(({ instanceId }) => state.instances[instanceId]!.cardId as string);

const answersTo = (state: GameState, defender: InstanceId | null) =>
  codes(state, defenseWindowsAhead(state, DEPS, P1, state.villains[0]!.instanceId, option(state, defender)));
const answers = (state: GameState) => answersTo(state, identityOf(state));
const savers = (state: GameState) =>
  codes(state, damagePreventionAhead(state, DEPS, P1, state.villains[0]!.instanceId, option(state, null)));

const HUGE = 10;
const HARMLESS = -20;

describe("the responses a defense may open", () => {
  it.each([UNFLAPPABLE, REDIRECTION_MASTERY])(
    "%s is ahead when the attack can end that way, and not when it cannot",
    (code) => {
      const held = (state: GameState) => intoPlay(state, code).state;
      expect(answers(atDefendPrompt(0, held))).toContain(code);
      expect(answers(atDefendPrompt(HUGE, held))).not.toContain(code);
    },
  );

  it("a card that can still prevent the damage makes 'take no damage' possible again", () => {
    const held = (state: GameState) => conjure(intoPlay(state, UNFLAPPABLE).state, BACKFLIP).state;
    expect(answers(atDefendPrompt(HUGE, held))).toContain(UNFLAPPABLE);
  });

  it("a card that exhausts as its cost is not ahead once it is exhausted", () => {
    const held = (state: GameState) => {
      const placed = intoPlay(state, UNFLAPPABLE);
      return patchInstance(placed.state, placed.id, { exhausted: true });
    };
    expect(answers(atDefendPrompt(0, held))).not.toContain(UNFLAPPABLE);
  });
});

/** The codes of the cards the engine itself offers P1 from here until the attack is over, all declined but `used`. */
function offeredByTheEngine(state: GameState, optionId: string, used: readonly string[] = []): readonly string[] {
  const seen = new Set<string>();
  settle(
    answer(state, [optionId], DEPS),
    (current) => {
      const choice = current.pendingChoice!;
      const codeOf = ({ ref }: (typeof choice.options)[number]): string =>
        ref.kind === "ability" ? (current.instances[ref.instanceId]!.cardId as string) : "";
      if (choice.prompt.kind === "chooseTriggers") {
        for (const one of choice.options) if (codeOf(one)) seen.add(codeOf(one));
      }
      return accepting(used)(current);
    },
    (current) => !current.stack.some((frame) => frame.kind === "event" && frame.event.kind === "enemyAttack"),
    DEPS,
  );
  return [...seen].sort();
}

describe("the abilities that answer a hero's basic defense", () => {
  const fund = (state: GameState) => conjure(conjure(state, RESOURCE).state, RESOURCE).state;

  it("The Best Defense... is ahead as an interrupt to the basic defense", () => {
    const held = (state: GameState) => conjure(fund(state), THE_BEST_DEFENSE).state;
    const state = promptOf(rhino(1, "valkyrie-aggression"), 0, held);
    expect(answers(state)).toContain(THE_BEST_DEFENSE);
    expect(answersTo(state, null)).toEqual([]);
  });

  it("Super Speed is ahead as a response to it, and not for an ally defending, which uses no basic power", () => {
    const state = promptOf(intoPlay(rhino(1, "qsv-protection"), "01083").state, 0, (at) => at);
    const ally = Object.values(state.instances).find((one) => (one.cardId as string) === "01083")!.instanceId;
    expect(answers(state)).toContain("14001a");
    expect(offeredByTheEngine(state, identityOf(state))).toContain("14001a");
    expect(answersTo(state, ally)).toEqual([]);
  });
});

describe("a card that raises DEF", () => {
  const held = (code: string) => (state: GameState) =>
    conjure(conjure(conjure(intoPlay(state, code).state, RESOURCE).state, RESOURCE).state, NEVER_BACK_DOWN).state;
  // Rhino's 2 ATK and Spider-Man's 3 DEF: with the bonus the attack is at least 1, 2 or 3 more than his DEF.
  it.each([
    [UNFLAPPABLE, 2, true],
    [UNFLAPPABLE, 3, true],
    [UNFLAPPABLE, 4, false],
    [REDIRECTION_MASTERY, 3, true],
    [REDIRECTION_MASTERY, 4, false],
  ])("Never Back Down's +2 may make %s possible against +%i ATK: %s", (code, atkBonus, possible) => {
    expect(answers(atDefendPrompt(atkBonus, held(code))).includes(code)).toBe(possible);
    // Without the card in hand the attack always gets through.
    expect(answers(atDefendPrompt(atkBonus, (state) => intoPlay(state, code).state))).not.toContain(code);
  });
});

describe("a card that prevents only some of the damage", () => {
  const held =
    (...hand: readonly string[]) =>
    (state: GameState) =>
      hand.reduce((at, code) => conjure(at, code).state, intoPlay(state, UNFLAPPABLE).state);
  // Rhino's 2 ATK and Spider-Man's 3 DEF: with the bonus the attack gets through for at least 1 less than the bonus.
  it.each([
    ["Warning", [WARNING], 2, true],
    ["Warning", [WARNING], 3, false],
    ["Warning", [WARNING], HUGE, false],
    ["Warning with Never Back Down", [WARNING, NEVER_BACK_DOWN, RESOURCE, RESOURCE], 4, true],
    ["Warning with Never Back Down", [WARNING, NEVER_BACK_DOWN, RESOURCE, RESOURCE], 5, false],
  ] as const)("%s makes 'take no damage' possible only when it stops it all", (_, hand, atkBonus, possible) => {
    const state = atDefendPrompt(atkBonus, held(...hand));
    expect(answers(state).includes(UNFLAPPABLE)).toBe(possible);
    // It is still a card that stops some of the damage.
    expect(savers(state)).toEqual([WARNING]);
  });
});

describe("an interrupt to the defense that changes the attack another way", () => {
  /** `state` at each of a range of attacks, from one the hero shrugs off to one far past any card here. */
  const attacks = (start: () => GameState, stage: (state: GameState) => GameState) =>
    Array.from({ length: 14 }, (_, index) => promptOf(start(), index - 4, stage));
  /** Whatever the engine offers once `used` is used was ahead at the prompt, and `code` is offered for some attack. */
  const aheadWheneverOffered = (states: readonly GameState[], code: string, used: readonly string[]): void => {
    const offers = states.filter((state) => offeredByTheEngine(state, identityOf(state), used).includes(code));
    expect(offers.length).toBeGreaterThan(0);
    for (const state of offers) expect(answers(state)).toContain(code);
  };

  describe.each([UNFLAPPABLE, REDIRECTION_MASTERY])("Judoka Skill's -2 ATK, with %s in play", (code) => {
    const held = (state: GameState): GameState => {
      const skill = intoPlay(intoPlay(state, code).state, JUDOKA_SKILL);
      return patchInstance(skill.state, skill.id, { counters: { judo: 3 } });
    };
    it.each([
      [3, true],
      [4, false],
    ])("against +%i ATK: %s", (atkBonus, possible) => {
      const state = atDefendPrompt(atkBonus, held);
      expect(answers(state)).toContain(JUDOKA_SKILL);
      expect(answers(state).includes(code)).toBe(possible);
    });
    it("as the engine offers it", () =>
      aheadWheneverOffered(
        attacks(() => rhino(), held),
        code,
        [JUDOKA_SKILL],
      ));
  });

  it("Rapid Growth's Giant form has 1 more DEF than Tiny, on top of its +2, as the engine offers", () => {
    const held = (state: GameState): GameState =>
      [RAPID_GROWTH, RESOURCE, RESOURCE].reduce(
        (at, code) => conjure(at, code).state,
        intoPlay(state, UNFLAPPABLE).state,
      );
    const states = attacks(() => rhino(1, "wsp-aggression"), held);
    aheadWheneverOffered(states, UNFLAPPABLE, [RAPID_GROWTH]);
    // Rhino's 2 ATK and Tiny Wasp's 2 DEF: the bonus gets through for at least itself, and the card stops 3.
    const possible = (atkBonus: number) => answers(states[atkBonus + 4]!).includes(UNFLAPPABLE);
    expect([2, 3, 4].map(possible)).toEqual([true, true, false]);
  });

  it("Mass Increase prevents all of it, so Unflappable is ahead of any attack, as the engine offers", () => {
    const held = (state: GameState): GameState =>
      [MASS_INCREASE, RESOURCE, RESOURCE, RESOURCE].reduce(
        (at, code) => conjure(at, code).state,
        intoPlay(state, UNFLAPPABLE).state,
      );
    const vision = rhino(1, "vision-protection");
    const form = Object.values(vision.instances).find((one) => (one.cardId as string) === MASS_FORM)!;
    const state = promptOf(patchInstance(vision, form.instanceId, { flipped: true }), HUGE, held);
    expect(answers(state)).toEqual(expect.arrayContaining([MASS_INCREASE, UNFLAPPABLE]));
    expect(offeredByTheEngine(state, identityOf(state), [MASS_INCREASE])).toContain(UNFLAPPABLE);
  });
});

describe("a hero who cannot take damage while defending", () => {
  const prompt = (phased: boolean): GameState =>
    promptOf(rhino(1, "shadowcat-aggression"), HUGE, (state) => {
      const form = Object.values(state.instances).find((one) => (one.cardId as string).startsWith(SHADOWCAT_FORM))!;
      return patchInstance(intoPlay(state, UNFLAPPABLE).state, form.instanceId, { flipped: phased });
    });

  it.each([true, false])("Phased %s: the damage, and 'take no damage', as the engine has them", (phased) => {
    const state = prompt(phased);
    const hero = identityOf(state);
    expect(option(state, hero).bands.every((band) => band.damageDealt > 0)).toBe(true);
    expect(option(state, hero).bands.every((band) => band.damageTaken === 0 && !band.defeated)).toBe(phased);
    // Undefended, she is hit in either form.
    expect(option(state, null).bands.every((band) => band.damageTaken > 0)).toBe(true);
    expect(answers(state).includes(UNFLAPPABLE)).toBe(phased);
    if (phased) expect(offeredByTheEngine(state, hero)).toContain(UNFLAPPABLE);
  });
});

describe("a hero a '(defense)' ability already made the defender", () => {
  /** Magic Barrier played as Rhino attacks, then the defend prompt with a hand of answers to a defense. */
  const defending = (atkBonus: number): GameState => {
    const stocked = [MAGIC_BARRIER, RESOURCE, RESOURCE, RESOURCE].reduce(
      (at, code) => conjure(at, code).state,
      rhino(),
    );
    const start = stackEncounterDeck(
      patchInstance(stocked, stocked.mainScheme.instanceId, { threat: 0 }),
      CROWD_CONTROL,
    );
    const prompt = settleUntil(runWith(DEPS, start, endTurn(P1)), "declareDefender", accepting([MAGIC_BARRIER]), DEPS);
    const bare = {
      ...prompt,
      players: prompt.players.map((p) => ({ ...p, hand: [], deck: [...p.hand, ...p.deck] })),
      stack: prompt.stack.map((frame) =>
        frame.kind === "event" && frame.event.kind === "enemyAttack"
          ? { ...frame, vars: { ...frame.vars, atkBonus } }
          : frame,
      ),
    };
    return [RESOURCE, RESOURCE, RESOURCE, NEVER_BACK_DOWN, COUNTER_PUNCH].reduce(
      (at, code) => conjure(at, code).state,
      intoPlay(bare, UNFLAPPABLE).state,
    );
  };

  it.each([
    ["that deals no damage", HARMLESS, [COUNTER_PUNCH, UNFLAPPABLE]],
    ["that gets through", 5, [COUNTER_PUNCH]],
  ])(
    "against an attack %s, has its responses ahead whichever option is taken, and no 'when you defend' a second time, as the engine offers",
    (_, atkBonus, responses) => {
      const state = defending(atkBonus);
      const hero = identityOf(state);
      const procedure = state.stack.find((frame) => frame.kind === "enemyAttack");
      expect(procedure).toMatchObject({ defenderInstanceId: hero, basicDefense: false });
      for (const taken of [hero, null]) {
        expect([...answersTo(state, taken)].sort()).toEqual(responses);
        expect(offeredByTheEngine(state, taken ?? "decline")).toEqual(responses);
      }
    },
  );
});

describe("the events that may prevent an undefended attack's damage", () => {
  const held = (state: GameState) => conjure(state, BACKFLIP).state;

  it("Backflip is ahead of damage, and not of an attack that deals none", () => {
    expect(savers(atDefendPrompt(0, held))).toEqual([BACKFLIP]);
    expect(savers(atDefendPrompt(HARMLESS, held))).toEqual([]);
  });

  it("a tough status card stops the damage first (RRG 1.8 'Status Cards', p. 42), so Backflip is not offered", () => {
    const tough = (state: GameState) => {
      const hero = identityOf(state);
      return patchInstance(held(state), hero, { statuses: { ...state.instances[hero]!.statuses, tough: 1 } });
    };
    expect(savers(atDefendPrompt(0, tough))).toEqual([]);
  });

  it("piercing discards the tough status card first (RRG 1.8 'Piercing', p. 32), so Backflip is offered after all", () => {
    const tough = (state: GameState) => {
      const hero = identityOf(state);
      return patchInstance(held(state), hero, { statuses: { ...state.instances[hero]!.statuses, tough: 1 } });
    };
    const state = atDefendPrompt(0, tough);
    const pierced = {
      ...state,
      stack: state.stack.map((frame) =>
        frame.kind === "event" && frame.event.kind === "enemyAttack"
          ? { ...frame, vars: { ...frame.vars, piercing: 1 } }
          : frame,
      ),
    };
    expect(option(pierced, null).bands.every((band) => !band.toughSpent && band.damageTaken > 0)).toBe(true);
    expect(savers(pierced)).toEqual([BACKFLIP]);
    expect(offeredByTheEngine(pierced, "decline")).toContain(BACKFLIP);
  });

  it("the prompt's state is left as it was", () => {
    const state = atDefendPrompt(0, held);
    const before = JSON.stringify(state);
    savers(state);
    answers(state);
    expect(JSON.stringify(state)).toBe(before);
  });
});
