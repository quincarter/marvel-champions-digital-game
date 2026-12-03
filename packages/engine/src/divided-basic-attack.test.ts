/**
 * A divided basic attack is divided from the ATK its first share deals (`resolve/divided-basic-attack.ts`; issue #1012
 * §5, owner decision A), with test cards shaped like Giant Wasp (13001c, "Damage you deal using your basic attack power
 * (ATK) can be divided among enemies as you choose") and Bombshell (29033, "as evenly as possible").
 *
 * Sources: RRG 1.8 FAQ "Wasp (#1C)" (p. 61): the targets are chosen when the power is used, each is attacked and each
 * retaliate damages her; ruling January 11, 2026 R4 (Bombshell: divided as evenly as possible among each enemy). The
 * readings for ATK below the number of targets and for an even split re-made are the engine's (authority step 5).
 * RRG 1.8 "Player Elimination" (p. 34): "If a player is eliminated in the middle of an attack, that attack ends".
 */
import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import { applyCommand } from "./engine.js";
import { playerId, type InstanceId } from "./ids.js";
import { mustInstance } from "./query.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubIdentity, stubMinion, stubVillain } from "./testing/fixtures.js";
import { defaultPick, newGame, settle } from "./testing/scenario.js";

const p1 = playerId("p1");
const def = (definition: AbilityDefinition) => definition;
const RETALIATOR = stubMinion({
  id: "retaliator",
  atk: 0,
  sch: 0,
  hp: 9,
  boostIcons: 0,
  keywords: [{ name: "retaliate", value: 1 }],
});
const PLAIN = stubMinion({ id: "plain-minion", atk: 0, sch: 0, hp: 9, boostIcons: 0 });
const RETALIATOR2 = stubMinion({
  id: "retaliator-two",
  atk: 0,
  sch: 0,
  hp: 9,
  boostIcons: 0,
  keywords: [{ name: "retaliate", value: 2 }],
});
/** "Forced Interrupt: When this minion is attacked, discard it." (It leaves play before the attack's damage.) */
const SLIP = stubAbility(
  "slip.forced-interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: { on: "attack", selfIs: "target" } },
    effects: [{ kind: "discardFromPlay", target: { kind: "self" } }],
  }),
);
/** "Forced Interrupt: When this minion is attacked, cancel that attack." */
const PARRY = stubAbility(
  "parry.forced-interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: { on: "attack", selfIs: "target" } },
    effects: [{ kind: "cancelTriggeringEvent" }],
  }),
);
/** "Forced Response: After a character attacks, deal 1 damage to the second player's hero." (Heard by any attack.) */
const WATCH = stubAbility(
  "watch.forced-response",
  def({
    trigger: { kind: "response", forced: true, on: { on: "attack" } },
    effects: [
      {
        kind: "dealDamage",
        target: { kind: "identityOf", player: { kind: "id", playerId: playerId("p2") } },
        amount: { kind: "const", value: 1 },
      },
    ],
  }),
);
const WATCHER = stubMinion({ id: "watcher", atk: 0, sch: 0, hp: 9, boostIcons: 0, abilities: [WATCH.ref] });
const SLIPPERY = stubMinion({ id: "slippery", atk: 0, sch: 0, hp: 9, boostIcons: 0, abilities: [SLIP.ref] });
const PARRYING = stubMinion({ id: "parrying", atk: 0, sch: 0, hp: 9, boostIcons: 0, abilities: [PARRY.ref] });
const GUARD = stubMinion({ id: "guard-minion", atk: 0, sch: 0, hp: 9, boostIcons: 0, keywords: [{ name: "guard" }] });
/** "Forced Interrupt: When this minion is attacked, deal 99 damage to the first player's hero." (Speed Demon's place.) */
const BACKLASH = stubAbility(
  "backlash.forced-interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: { on: "attack", selfIs: "target" } },
    effects: [
      {
        kind: "dealDamage",
        target: { kind: "identityOf", player: { kind: "id", playerId: p1 } },
        amount: { kind: "const", value: 99 },
      },
    ],
  }),
);
const DEMON = stubMinion({ id: "demon", atk: 0, sch: 0, hp: 9, boostIcons: 0, abilities: [BACKLASH.ref] });
const DIVIDE = stubAbility(
  "giant.constant",
  def({
    trigger: {
      kind: "constant",
      rules: [{ kind: "divideBasicPower", power: "attack", target: { categories: ["identity"], controller: "you" } }],
    },
    effects: [],
  }),
);
const EVENLY = stubAbility(
  "bombshell.constant",
  def({
    trigger: {
      kind: "constant",
      rules: [
        {
          kind: "divideBasicPower",
          power: "attack",
          target: { categories: ["identity"], controller: "you" },
          evenly: true,
        },
      ],
    },
    effects: [],
  }),
);
/** "Forced Interrupt: When this character attacks, it gets +X ATK for this attack." */
const bonus = (x: number) =>
  stubAbility(
    `bonus${x}.forced-interrupt`,
    def({
      trigger: { kind: "interrupt", forced: true, on: { on: "attack", selfIs: "source" } },
      effects: [{ kind: "modifyAttack", atkBonus: { kind: "const", value: x } }],
    }),
  );

/**
 * A hero-form identity with ATK 3 and `abilities`, both minions engaged with the first player (test surgery from the
 * encounter deck). `first` is the first minion's card (the retaliating one by default); `players` seats that many.
 */
function game(
  abilities: readonly ReturnType<typeof stubAbility>[],
  options: {
    readonly first?: typeof RETALIATOR;
    readonly second?: typeof PLAIN;
    readonly players?: 1 | 2;
    readonly villain?: typeof TWO_STAGES;
  } = {},
) {
  const first = options.first ?? RETALIATOR;
  const second = options.second ?? PLAIN;
  const refs = abilities.map((a) => a.ref);
  const identity = stubIdentity({
    id: "divider",
    hp: 20,
    atk: 3,
    thw: 1,
    def: 1,
    rec: 1,
    heroHandSize: 5,
    alterEgoHandSize: 5,
    heroAbilities: refs,
    alterEgoAbilities: refs,
  });
  const deps = depsOf(
    ...abilities,
    BACKLASH,
    SLIP,
    PARRY,
    WATCH,
    BOMB_WHEN_DEFEATED,
    SPITE_INTERRUPT,
    SPITE_OTHER_INTERRUPT,
  );
  const start = newGame({
    identity,
    deps,
    players: options.players ?? 1,
    ...(options.villain ? { villain: options.villain } : {}),
    extraCards: [
      RETALIATOR,
      PLAIN,
      DEMON,
      PUNISHED,
      RETALIATOR2,
      GUARD,
      SLIPPERY,
      PARRYING,
      WATCHER,
      BOMB,
      SPITE,
      SPITE_OTHER,
    ],
    encounterDeck: [first.id, second.id, ...Array.from({ length: 10 }, () => PLAIN.id)],
  });
  const hero = applyCommand(start, { type: "changeForm", playerId: p1 }, deps);
  if (!hero.ok) throw new Error(hero.error.message);
  const state = settle(hero.state, defaultPick, deps);
  const [deckId] = state.encounterDeckOrder;
  const piles = state.encounterDecks[deckId as string]!;
  const retaliator = piles.deck.find((id) => state.instances[id]?.cardId === first.id)!;
  const plain = piles.deck.find((id) => id !== retaliator && state.instances[id]?.cardId === second.id)!;
  const minions = [retaliator, plain];
  const staged: GameState = {
    ...state,
    encounterDecks: {
      ...state.encounterDecks,
      [deckId as string]: { ...piles, deck: piles.deck.filter((id) => !minions.includes(id)) },
    },
    players: state.players.map((p) => (p.playerId === p1 ? { ...p, playArea: [...p.playArea, ...minions] } : p)),
    instances: {
      ...state.instances,
      [retaliator]: { ...state.instances[retaliator]!, faceup: true, engagedWith: p1 },
      [plain]: { ...state.instances[plain]!, faceup: true, engagedWith: p1 },
    },
  };
  return { state: staged, deps, retaliator, plain, hero: state.players[0]!.identity.instanceId };
}

/** Makes the divided attack, answering a `divide` prompt with `shares`; returns the prompts asked and the end state. */
function attack(
  table: ReturnType<typeof game>,
  divide: readonly { readonly targetInstanceId: InstanceId; readonly amount: number }[],
  shares: ReadonlyMap<InstanceId, number> = new Map(),
) {
  const result = applyCommand(
    table.state,
    {
      type: "basicAttack",
      playerId: p1,
      attackerInstanceId: table.hero,
      targetInstanceId: divide[0]!.targetInstanceId,
      divide,
    },
    table.deps,
  );
  if (!result.ok) throw new Error(result.error.message);
  const asked: unknown[] = [];
  const pick = (state: GameState): readonly string[] => {
    const choice = state.pendingChoice;
    if (choice?.prompt.kind === "divide") {
      asked.push(choice.prompt);
      return [...shares].flatMap(([id, n]) => Array.from({ length: n }, (_, i) => `${id}#${i + 1}`));
    }
    return defaultPick(state);
  };
  return { asked, after: settle(result.state, pick, table.deps) };
}
const damageOf = (state: GameState, id: InstanceId) => mustInstance(state, id).damage;

describe("a divided basic attack is divided from the ATK its first share deals (#1012 §5)", () => {
  it("a first-share '+1 ATK for this attack' is divided too, and each retaliate still answers its share", () => {
    const table = game([DIVIDE, bonus(1)]);
    const { retaliator, plain, hero } = table;
    const { asked, after } = attack(
      table,
      [
        { targetInstanceId: retaliator, amount: 2 },
        { targetInstanceId: plain, amount: 1 },
      ],
      new Map([
        [retaliator, 1],
        [plain, 3],
      ]),
    );
    // ATK 3 + 1 for this attack: the command's 2 + 1 is divided again, at least 1 each.
    expect(asked).toEqual([{ kind: "divide", what: "damage", amount: 4, eachAtLeast: 1 }]);
    expect([damageOf(after, retaliator), damageOf(after, plain)]).toEqual([1, 3]);
    // Retaliate 1 from the retaliating minion its share attacked (FAQ "Wasp (#1C)", p. 61).
    expect(damageOf(after, hero)).toBe(1);
  });

  it("ATK below the number of targets divides with no minimum: a target given 0 is attacked for 0 and retaliates", () => {
    const table = game([DIVIDE, bonus(-2)]);
    const { retaliator, plain, hero } = table;
    const { asked, after } = attack(
      table,
      [
        { targetInstanceId: retaliator, amount: 2 },
        { targetInstanceId: plain, amount: 1 },
      ],
      new Map([[plain, 1]]),
    );
    expect(asked).toEqual([{ kind: "divide", what: "damage", amount: 1 }]);
    expect([damageOf(after, retaliator), damageOf(after, plain)]).toEqual([0, 1]);
    expect(damageOf(after, hero)).toBe(1);
  });

  it("with the same total the command's division stands and nothing is asked", () => {
    const table = game([DIVIDE]);
    const { retaliator, plain } = table;
    const { asked, after } = attack(table, [
      { targetInstanceId: retaliator, amount: 2 },
      { targetInstanceId: plain, amount: 1 },
    ]);
    expect(asked).toEqual([]);
    expect([damageOf(after, retaliator), damageOf(after, plain)]).toEqual([2, 1]);
  });

  it("a mandatory even split (Bombshell, ruling January 11, 2026 R4) is split evenly again, not asked", () => {
    const table = game([EVENLY, bonus(1)]);
    const { retaliator, plain } = table;
    const villain = table.state.villains[0]!.instanceId;
    const { asked, after } = attack(table, [
      { targetInstanceId: plain, amount: 1 },
      { targetInstanceId: retaliator, amount: 1 },
      { targetInstanceId: villain, amount: 1 },
    ]);
    expect(asked).toEqual([]);
    // 4 among 3: 2 / 1 / 1, the remainder to the first target chosen (the shares were tied).
    expect([damageOf(after, plain), damageOf(after, retaliator), damageOf(after, villain)]).toEqual([2, 1, 1]);
  });

  // Owner's repro on e6d44d336 (#1012): Giant Wasp at 1 HP divides 1 + 1 between Speed Demon and Shocker with Rapid
  // Growth's +2; Speed Demon's forced interrupt eliminates her, and the engine then asked the eliminated player to
  // divide 4 damage, leaving the table stuck. The attack ends with her elimination (RRG 1.8 p. 34): nobody is asked.
  it("a player eliminated in the first share's interrupt window is not asked to divide: the attack ends unmade", () => {
    const table = game([DIVIDE, bonus(2)], { first: DEMON, players: 2 });
    const { retaliator: demon, plain } = table;
    const { asked, after } = attack(
      table,
      [
        { targetInstanceId: demon, amount: 2 },
        { targetInstanceId: plain, amount: 1 },
      ],
      new Map([
        [demon, 3],
        [plain, 2],
      ]),
    );
    expect(after.players.find((p) => p.playerId === p1)?.eliminated).toBe(true);
    expect(asked).toEqual([]);
    expect(after.pendingChoice?.playerId ?? null).not.toBe(p1);
    expect([damageOf(after, demon), damageOf(after, plain)]).toEqual([0, 0]);
    expect(after.players.filter((p) => !p.eliminated)).toHaveLength(1);
    expect(after.outcome).toBeNull();
  });
});

/** "Forced Response: After you attack [shape], deal 1 damage to your hero." */
const hurtOnAttack = (id: string, on: Extract<AbilityDefinition["trigger"], { kind: "response" }>["on"]) =>
  stubAbility(
    `${id}.forced-response`,
    def({
      trigger: { kind: "response", forced: true, on },
      effects: [
        {
          kind: "dealDamage",
          target: { kind: "identityOf", player: { kind: "id", playerId: p1 } },
          amount: { kind: "const", value: 1 },
        },
      ],
    }),
  );

/** A minion with "Forced Response: After this minion is attacked, deal 1 damage to your hero." */
const PUN = hurtOnAttack("punished", { on: "attack", selfIs: "target" });
const PUNISHED = stubMinion({ id: "punished-minion", atk: 0, sch: 0, hp: 9, boostIcons: 0, abilities: [PUN.ref] });

describe("a divided basic attack is one occurrence for 'after you attack' (#1135, #1012 A)", () => {
  const split = (table: ReturnType<typeof game>) => [
    { targetInstanceId: table.retaliator, amount: 2 },
    { targetInstanceId: table.plain, amount: 1 },
  ];
  // The retaliating minion's retaliate 1 is in every run's hero damage.
  const heroDamage = (abilities: readonly ReturnType<typeof stubAbility>[]) => {
    const table = game([DIVIDE, ...abilities]);
    return damageOf(attack(table, split(table)).after, table.hero);
  };

  it("a pattern naming no enemy is heard once; one naming the attacked enemy is heard on both shares", () => {
    const base = heroDamage([]);
    const once = hurtOnAttack("once", { on: "attack", selfIs: "source" });
    const perEnemy = hurtOnAttack("per-enemy", {
      on: "attack",
      selfIs: "source",
      targetIs: { categories: ["minion"] },
    });
    const byResult = hurtOnAttack("by-result", { on: "attack", selfIs: "source", requireResults: { damage: 1 } });
    const inAnyOf = hurtOnAttack("any-of", {
      on: "attack",
      anyOf: [{ on: "attack", selfIs: "source", targetIs: { categories: ["minion"] } }],
    });
    expect(heroDamage([once]) - base).toBe(1);
    expect(heroDamage([perEnemy]) - base).toBe(2);
    expect(heroDamage([byResult]) - base).toBe(2);
    expect(heroDamage([inAnyOf]) - base).toBe(2);
    const atMost = hurtOnAttack("at-most", { on: "attack", selfIs: "source", resultsAtMost: { damage: 5 } });
    expect(heroDamage([atMost]) - base).toBe(2);
  });

  it("a response on the attacked minion itself (selfIs target) is heard when it is the second share's target", () => {
    const table = game([DIVIDE, PUN], { first: PUNISHED });
    // The punished minion is the second share (the first, the plain one, is the first share's target).
    const shares = [
      { targetInstanceId: table.plain, amount: 2 },
      { targetInstanceId: table.retaliator, amount: 1 },
    ];
    expect(damageOf(attack(table, shares).after, table.hero)).toBe(1);
  });
});

/** "[Forced] Response: After [shape], [effects]." */
const respond = (
  id: string,
  on: Extract<AbilityDefinition["trigger"], { kind: "response" }>["on"],
  effects: AbilityDefinition["effects"],
) => stubAbility(`${id}.response`, def({ trigger: { kind: "response", forced: false, on }, effects }));
const yourHero = { kind: "identityOf", player: { kind: "id", playerId: p1 } } as const;
const hurtYou: AbilityDefinition["effects"] = [
  { kind: "dealDamage", target: yourHero, amount: { kind: "const", value: 1 } },
];

/**
 * Makes the attack (divided when `divide` has several shares), using `watched` whenever it is offered and recording
 * the table as it is offered: both minions' damage, the hero's, and how many of the two minions are still in play.
 */
function attackWatching(
  table: ReturnType<typeof game>,
  divide: readonly { readonly targetInstanceId: InstanceId; readonly amount: number }[],
  watched: ReturnType<typeof stubAbility>,
) {
  const result = applyCommand(
    table.state,
    {
      type: "basicAttack",
      playerId: p1,
      attackerInstanceId: table.hero,
      targetInstanceId: divide[0]!.targetInstanceId,
      ...(divide.length > 1 ? { divide } : {}),
    },
    table.deps,
  );
  if (!result.ok) throw new Error(result.error.message);
  const offers: { readonly first: number; readonly second: number; readonly hero: number; readonly inPlay: number }[] =
    [];
  const after = settle(
    result.state,
    (state: GameState) => {
      const option = state.pendingChoice?.options.find((o) => o.optionId.includes(watched.ref.id));
      if (!option) return defaultPick(state);
      const inPlay = state.players[0]!.playArea.filter((id) => id === table.retaliator || id === table.plain).length;
      offers.push({
        first: damageOf(state, table.retaliator),
        second: damageOf(state, table.plain),
        hero: damageOf(state, table.hero),
        inPlay,
      });
      return [option.optionId];
    },
    table.deps,
  );
  return { after, offers };
}

const withDamage = (state: GameState, damage: Readonly<Record<string, number>>): GameState => ({
  ...state,
  instances: {
    ...state.instances,
    ...Object.fromEntries(
      Object.entries(damage).map(([id, n]) => [id, { ...state.instances[id as InstanceId]!, damage: n }]),
    ),
  },
});

// Codex review of #1136 (confirmed by the rules expert): each share was its own occurrence for what follows the damage,
// so an optional "after you attack" response (Compact Darts) resolved after the first share and could damage or defeat
// the second share's enemy before the attack reached it. RRG 1.8 FAQ "Wasp (#1C)" (p. 61): the damage is simultaneous;
// "Attack (Player Ability Type)" (p. 10) steps 7-8: retaliate, then the other "after … attacks" abilities, once the
// attack has resolved; Response (p. 38).
describe("a divided basic attack's after-attack triggers wait for the whole attack (#1135, Codex on #1136)", () => {
  it("an optional 'after you attack' response is offered once, after every share's damage and every retaliate", () => {
    const darts = respond("darts", { on: "attack", selfIs: "source" }, hurtYou);
    const table = game([DIVIDE, darts]);
    const { offers } = attackWatching(
      table,
      [
        { targetInstanceId: table.retaliator, amount: 2 },
        { targetInstanceId: table.plain, amount: 1 },
      ],
      darts,
    );
    // Old code: offered after the first share, with the second share's enemy undamaged and no retaliate yet.
    expect(offers).toEqual([{ first: 2, second: 1, hero: 1, inPlay: 2 }]);
  });

  it("'after you attack and defeat an enemy' answers each defeated enemy with its own excess, after all damage", () => {
    // Moment of Triumph's shape (12030): heal your hero 1 for each excess damage dealt to that enemy by that attack.
    const triumph = respond("triumph", { on: "attack", selfIs: "source", requireResults: { defeated: 1 } }, [
      { kind: "heal", target: yourHero, amount: { kind: "eventResult", key: "excessDealt" } },
    ]);
    const table = game([DIVIDE, triumph], { first: PLAIN });
    const staged = withDamage(table.state, { [table.hero]: 5, [table.retaliator]: 8, [table.plain]: 8 });
    // 1 to the first (no excess), 2 to the second (1 excess).
    const { after, offers } = attackWatching(
      { ...table, state: staged },
      [
        { targetInstanceId: table.retaliator, amount: 1 },
        { targetInstanceId: table.plain, amount: 2 },
      ],
      triumph,
    );
    // Offered once per defeated enemy, each time with both shares' damage dealt (both minions gone). Old code: the
    // first offer came with the second minion still in play.
    expect(offers.map((o) => o.inPlay)).toEqual([0, 0]);
    expect(damageOf(after, table.hero)).toBe(4);
  });

  it("each attacked enemy retaliates after the whole attack: share 2's damage is dealt before share 1's retaliate", () => {
    // Wasp at 1 hit point: the first enemy's retaliate ends the attack (RRG 1.8 p. 34) if it comes between shares.
    const table = game([DIVIDE], { second: RETALIATOR2, players: 2 });
    const staged = withDamage(table.state, { [table.hero]: 19 });
    const { after } = attack({ ...table, state: staged }, [
      { targetInstanceId: table.retaliator, amount: 2 },
      { targetInstanceId: table.plain, amount: 1 },
    ]);
    expect(after.players.find((p) => p.playerId === p1)?.eliminated).toBe(true);
    // Old code: the second share's enemy took nothing.
    expect([damageOf(after, table.retaliator), damageOf(after, table.plain)]).toEqual([2, 1]);
  });

  it("both attacked enemies retaliate (1 + 2); one its share defeated does not", () => {
    const table = game([DIVIDE], { second: RETALIATOR2 });
    const split = [
      { targetInstanceId: table.retaliator, amount: 2 },
      { targetInstanceId: table.plain, amount: 1 },
    ];
    expect(damageOf(attack(table, split).after, table.hero)).toBe(3);
    // The retaliate 2 minion at 8 of 9 damage: its share defeats it, so only the retaliate 1 is dealt.
    const after = attack({ ...table, state: withDamage(table.state, { [table.plain]: 8 }) }, split).after;
    expect(after.players[0]!.playArea).not.toContain(table.plain);
    expect(damageOf(after, table.hero)).toBe(1);
  });

  it("targets are fixed at declaration: the villain behind a guard minion is refused even with the guard a share", () => {
    const table = game([DIVIDE], { first: GUARD });
    const villain = table.state.villains[0]!.instanceId;
    const refused = applyCommand(
      table.state,
      {
        type: "basicAttack",
        playerId: p1,
        attackerInstanceId: table.hero,
        targetInstanceId: table.retaliator,
        divide: [
          { targetInstanceId: table.retaliator, amount: 2 },
          { targetInstanceId: villain, amount: 1 },
        ],
      },
      table.deps,
    );
    expect(refused.ok).toBe(false);
    // The guard minion defeated by its share: the attack still reaches only the enemies chosen, not the villain.
    const after = attack({ ...table, state: withDamage(table.state, { [table.retaliator]: 8 }) }, [
      { targetInstanceId: table.retaliator, amount: 2 },
      { targetInstanceId: table.plain, amount: 1 },
    ]).after;
    expect(after.players[0]!.playArea).not.toContain(table.retaliator);
    expect(damageOf(after, table.plain)).toBe(1);
    expect(damageOf(after, villain)).toBe(0);
  });

  // Code review of the fix: the last share's release of the held `characterAttacked` on each path it can end by.
  const darts = respond("darts", { on: "attack", selfIs: "source" }, hurtYou);
  const lastShareNotMade = (second: typeof PLAIN) => {
    const table = game([DIVIDE, darts], { second });
    return attackWatching(
      table,
      [
        { targetInstanceId: table.retaliator, amount: 2 },
        { targetInstanceId: table.plain, amount: 1 },
      ],
      darts,
    );
  };

  it("the last share's enemy left play first: share 1's enemy still retaliates, 'after you attack' once", () => {
    // The second share deals nothing (RRG 1.8 "Consequential Damage", p. 13); its enemy is gone, the first was attacked.
    expect(lastShareNotMade(SLIPPERY).offers).toEqual([{ first: 2, second: 0, hero: 1, inPlay: 1 }]);
  });

  it("the last share was cancelled: share 1's enemy still retaliates, 'after you attack' once", () => {
    expect(lastShareNotMade(PARRYING).offers).toEqual([{ first: 2, second: 0, hero: 1, inPlay: 2 }]);
  });

  it("the first share's enemy left play first: 'after you attack' is still heard once, on the share that was made", () => {
    const table = game([DIVIDE, darts], { first: SLIPPERY, second: RETALIATOR2 });
    const { offers } = attackWatching(
      table,
      [
        { targetInstanceId: table.retaliator, amount: 2 },
        { targetInstanceId: table.plain, amount: 1 },
      ],
      darts,
    );
    expect(offers).toEqual([{ first: 0, second: 1, hero: 2, inPlay: 1 }]);
  });

  it("a player eliminated as the last share is made ends the whole attack: no 'after … attacks' (RRG 1.8 p. 34)", () => {
    // Share 1 hits the watching minion, which answers any attack; share 2's minion eliminates Wasp's player as it is
    // attacked. The other player's hero would take the watcher's 1 if the attack's "after … attacks" window opened.
    const table = game([DIVIDE], { first: WATCHER, second: DEMON, players: 2 });
    const { after } = attack(table, [
      { targetInstanceId: table.retaliator, amount: 2 },
      { targetInstanceId: table.plain, amount: 1 },
    ]);
    expect(after.players.find((p) => p.playerId === p1)?.eliminated).toBe(true);
    // The damage is simultaneous, so none of it was dealt yet when the attack ended: share 1's 2 is not dealt either.
    expect(damageOf(after, table.retaliator)).toBe(0);
    expect(damageOf(after, after.players[1]!.identity.instanceId)).toBe(0);
  });

  it("an undivided basic attack is unchanged: retaliate, then 'after you attack' once, after its damage", () => {
    const darts = respond("darts", { on: "attack", selfIs: "source" }, hurtYou);
    const table = game([DIVIDE, darts]);
    const { after, offers } = attackWatching(table, [{ targetInstanceId: table.retaliator, amount: 3 }], darts);
    expect(offers).toEqual([{ first: 3, second: 0, hero: 1, inPlay: 2 }]);
    expect(damageOf(after, table.hero)).toBe(2);
  });
});

/** "Deal 1 damage to each minion." */
const hitEachMinion: AbilityDefinition["effects"] = [
  {
    kind: "dealDamage",
    target: { kind: "each", query: { categories: ["minion"] } },
    amount: { kind: "const", value: 1 },
  },
];
/** On the hero: "Forced Response: After a minion is defeated, deal 1 damage to each minion." */
const AFTER_MINION_DEFEATED = stubAbility(
  "after-minion-defeated.forced-response",
  def({
    trigger: { kind: "response", forced: true, on: { on: "characterDefeated", targetIs: { categories: ["minion"] } } },
    effects: hitEachMinion,
  }),
);
/** "When Defeated: Deal 1 damage to each minion." */
const BOMB_WHEN_DEFEATED = stubAbility(
  "bomb.when-defeated",
  def({ trigger: { kind: "whenDefeated" }, effects: hitEachMinion }),
);
const BOMB = stubMinion({ id: "bomb", atk: 0, sch: 0, hp: 9, boostIcons: 0, abilities: [BOMB_WHEN_DEFEATED.ref] });
/** "Forced Response: After you attack and defeat an enemy, deal 1 damage to your hero": counts the enemies attacks defeat. */
const DEFEATS_BY_ATTACK = hurtOnAttack("defeats-by-attack", {
  on: "attack",
  selfIs: "source",
  requireResults: { defeated: 1 },
});

// Rules expert (#1135), tier 1: the shares' damage is one simultaneous damage group. RRG 1.8 FAQ "Wasp (#1C)" (p. 61);
// "Damage" (p. 14) steps; rulings June 2, 2026 (2) #1, Oct 12, 2026 (5) #3, Aug 3, 2026 (2) #2; docs/phase7-wave2.md
// §3.7, wave 5 Q49 (one defeat sweep).
describe("a divided basic attack's damage is simultaneous: one damage group, one defeat sweep (#1135)", () => {
  const split = (table: ReturnType<typeof game>) => [
    { targetInstanceId: table.retaliator, amount: 2 },
    { targetInstanceId: table.plain, amount: 1 },
  ];

  it("an 'after a minion is defeated' response to share 1's enemy resolves after share 2's damage is placed", () => {
    const table = game([DIVIDE, AFTER_MINION_DEFEATED, DEFEATS_BY_ATTACK], { first: PLAIN });
    // Share 1 defeats the first minion (8 + 2); share 2 leaves the second at 8 of 9. The response's 1 then defeats it.
    const staged = withDamage(table.state, { [table.retaliator]: 8, [table.plain]: 7 });
    const after = attack({ ...table, state: staged }, split(table)).after;
    expect(after.players[0]!.playArea).not.toContain(table.plain);
    // Only share 1's attack defeated its enemy. Old code: the response hit the second minion (8) before share 2, whose
    // 1 then defeated it as the attack's, so two defeats by the attack (hero 2).
    expect(damageOf(after, table.hero)).toBe(1);
  });

  it("share 1's enemy's When Defeated sees share 2's damage already placed", () => {
    const table = game([DIVIDE, DEFEATS_BY_ATTACK], { first: BOMB });
    const staged = withDamage(table.state, { [table.retaliator]: 8, [table.plain]: 7 });
    const after = attack({ ...table, state: staged }, split(table)).after;
    // The second minion took share 2's 1 (8) before the When Defeated's 1 defeated it. Old code: the When Defeated came
    // first (8) and share 2's 1 defeated it as the attack's (hero 2).
    expect(after.players[0]!.playArea).not.toContain(table.plain);
    expect(damageOf(after, table.hero)).toBe(1);
  });

  it("both enemies brought to 0 are placed first and leave in one defeat sweep", () => {
    const table = game([DIVIDE], { first: PLAIN });
    const staged = withDamage(table.state, { [table.retaliator]: 8, [table.plain]: 8 });
    const result = applyCommand(
      staged,
      {
        type: "basicAttack",
        playerId: p1,
        attackerInstanceId: table.hero,
        targetInstanceId: table.retaliator,
        divide: split(table),
      },
      table.deps,
    );
    if (!result.ok) throw new Error(result.error.message);
    expect(result.state.pendingChoice).toBeNull();
    const minions = [table.retaliator, table.plain];
    const steps = result.events.flatMap((e) =>
      e.type === "damageDealt" && minions.includes(e.targetInstanceId)
        ? [`damage ${e.targetInstanceId}`]
        : e.type === "characterDefeated" && minions.includes(e.instanceId)
          ? [`defeated ${e.instanceId}`]
          : [],
    );
    // Old code: damage, defeat, damage, defeat.
    expect(steps.slice(0, 2).every((step) => step.startsWith("damage"))).toBe(true);
    expect(steps.slice(2).every((step) => step.startsWith("defeated"))).toBe(true);
    expect(steps).toHaveLength(4);
  });
});

/** A villain whose first stage has 5 hit points, so a share can make it fall to its second. */
const TWO_STAGES = stubVillain({
  id: "two-stages",
  stages: [
    { hp: flat(5), atk: 0, sch: 0 },
    { hp: flat(20), atk: 0, sch: 0 },
  ],
});
/** "Forced Interrupt: When you attack, the attack gains overkill." */
const GAINS_OVERKILL = stubAbility(
  "gains-overkill.forced-interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: { on: "attack", selfIs: "source" } },
    effects: [{ kind: "modifyAttack", overkill: true }],
  }),
);

// Code review: the shares' damage group spills overkill and reports a villain stage it made fall, as one attack's damage
// does (`damage-group.ts` `attackShares`; RRG 1.8 "Overkill", p. 31; "Attack (Player Ability Type)", p. 10).
describe("a divided basic attack's damage group defeats as an attack's damage does (#1135)", () => {
  it("a share with overkill spills its excess onto the villain, and that share answers 'after you attack the villain'", () => {
    const hitVillain = respond(
      "hit-villain",
      { on: "attack", selfIs: "source", targetIs: { categories: ["villain"] }, requireResults: { damage: 1 } },
      hurtYou,
    );
    const table = game([DIVIDE, GAINS_OVERKILL, hitVillain], { first: PLAIN });
    const villain = table.state.villains[0]!.instanceId;
    // Share 1 (2) defeats the first minion at 8 of 9 with 1 excess; share 2 (1) leaves the second at 1.
    const { after, offers } = attackWatching(
      { ...table, state: withDamage(table.state, { [table.retaliator]: 8 }) },
      [
        { targetInstanceId: table.retaliator, amount: 2 },
        { targetInstanceId: table.plain, amount: 1 },
      ],
      hitVillain,
    );
    // The spill is share 1's (the second minion's share has no excess): offered once, after all the damage.
    expect(damageOf(after, villain)).toBe(1);
    // The first minion is defeated (gone, its damage cleared); the second took its share.
    expect(offers).toEqual([{ first: 0, second: 1, hero: 0, inPlay: 1 }]);
  });

  it("a share that makes a villain stage fall answers 'after you attack and defeat', after both shares' damage", () => {
    const defeats = respond("defeats", { on: "attack", selfIs: "source", requireResults: { defeated: 1 } }, hurtYou);
    const table = game([DIVIDE, defeats], { first: PLAIN, villain: TWO_STAGES });
    const villain = table.state.villains[0]!.instanceId;
    // The villain at 4 of 5: share 1 (1) makes its stage fall; share 2 (2) hits a minion.
    const { after, offers } = attackWatching(
      { ...table, state: withDamage(table.state, { [villain]: 4 }) },
      [
        { targetInstanceId: villain, amount: 1 },
        { targetInstanceId: table.plain, amount: 2 },
      ],
      defeats,
    );
    expect(after.villains[0]!.stageIndex).toBe(1);
    expect(offers).toEqual([{ first: 0, second: 2, hero: 0, inPlay: 2 }]);
    expect(damageOf(after, table.hero)).toBe(1);
  });
});

/** "Forced Interrupt: When this minion would take damage from an attack, deal 99 damage to the first player's hero." */
const SPITE_INTERRUPT = stubAbility(
  "spite.forced-interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: { on: "dealDamage", selfIs: "target", fromAttack: true } },
    effects: [
      {
        kind: "dealDamage",
        target: { kind: "identityOf", player: { kind: "id", playerId: p1 } },
        amount: { kind: "const", value: 99 },
      },
    ],
  }),
);
const SPITE = stubMinion({ id: "spite", atk: 0, sch: 0, hp: 9, boostIcons: 0, abilities: [SPITE_INTERRUPT.ref] });
/** The same, against the second player's hero: a player other than the attacker's is eliminated. */
const SPITE_OTHER_INTERRUPT = stubAbility(
  "spite-other.forced-interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: { on: "dealDamage", selfIs: "target", fromAttack: true } },
    effects: [
      {
        kind: "dealDamage",
        target: { kind: "identityOf", player: { kind: "id", playerId: playerId("p2") } },
        amount: { kind: "const", value: 99 },
      },
    ],
  }),
);
const SPITE_OTHER = stubMinion({
  id: "spite-other",
  atk: 0,
  sch: 0,
  hp: 9,
  boostIcons: 0,
  abilities: [SPITE_OTHER_INTERRUPT.ref],
});

// PR review (P1): RRG 1.8 "Player Elimination" (p. 34), "If a player is eliminated in the middle of an attack, that
// attack ends", reaches the shares' damage group too. The damage is simultaneous (FAQ "Wasp (#1C)", p. 61), so a
// player eliminated in one share's damage interrupt has had none of it placed, and none is.
describe("a divided basic attack ended by its player's elimination during its damage interrupts deals nothing", () => {
  it("no share's damage is placed, nothing answers the attack, and the villain at 1 hit point does not fall", () => {
    const table = game([DIVIDE], { first: WATCHER, second: SPITE, players: 2 });
    const villain = table.state.villains[0]!.instanceId;
    const { after } = attack({ ...table, state: withDamage(table.state, { [villain]: 19 }) }, [
      { targetInstanceId: villain, amount: 1 },
      { targetInstanceId: table.retaliator, amount: 1 },
      { targetInstanceId: table.plain, amount: 1 },
    ]);
    expect(after.players.find((p) => p.playerId === p1)?.eliminated).toBe(true);
    expect(after.outcome).toBeNull();
    expect([damageOf(after, villain), damageOf(after, table.retaliator), damageOf(after, table.plain)]).toEqual([
      19, 0, 0,
    ]);
    // The watching minion's "after a character attacks" would hurt the other hero.
    expect(damageOf(after, after.players[1]!.identity.instanceId)).toBe(0);
  });

  it("eliminated in the first member's damage interrupt: no later member is dealt either", () => {
    const table = game([DIVIDE], { first: WATCHER, second: SPITE, players: 2 });
    const villain = table.state.villains[0]!.instanceId;
    const { after } = attack({ ...table, state: withDamage(table.state, { [villain]: 19 }) }, [
      { targetInstanceId: table.plain, amount: 1 },
      { targetInstanceId: villain, amount: 1 },
      { targetInstanceId: table.retaliator, amount: 1 },
    ]);
    expect(after.players.find((p) => p.playerId === p1)?.eliminated).toBe(true);
    expect(after.outcome).toBeNull();
    expect([damageOf(after, villain), damageOf(after, table.plain), damageOf(after, table.retaliator)]).toEqual([
      19, 0, 0,
    ]);
    expect(damageOf(after, after.players[1]!.identity.instanceId)).toBe(0);
    expect(after.stack).toEqual([]);
  });

  it("another player eliminated in a damage interrupt does not end the attack: every share is dealt", () => {
    const table = game([DIVIDE], { first: WATCHER, second: SPITE_OTHER, players: 2 });
    const villain = table.state.villains[0]!.instanceId;
    const { after } = attack({ ...table, state: withDamage(table.state, { [villain]: 18 }) }, [
      { targetInstanceId: villain, amount: 1 },
      { targetInstanceId: table.retaliator, amount: 1 },
      { targetInstanceId: table.plain, amount: 1 },
    ]);
    expect(after.players.find((p) => p.playerId === playerId("p2"))?.eliminated).toBe(true);
    expect(after.players.find((p) => p.playerId === p1)?.eliminated).toBe(false);
    expect([damageOf(after, villain), damageOf(after, table.retaliator), damageOf(after, table.plain)]).toEqual([
      19, 1, 1,
    ]);
    expect(after.stack).toEqual([]);
  });
});

// `damageGroupResolved` (#1135): each share's damage as placed, in share order, so a reader (the client's interrupt
// preview) need not match `damageDealt` lines to shares by target.
describe("a divided basic attack's damage group reports each share's damage taken", () => {
  const make = (table: ReturnType<typeof game>, state: GameState, divide: Parameters<typeof attack>[1]) => {
    const result = applyCommand(
      state,
      {
        type: "basicAttack",
        playerId: p1,
        attackerInstanceId: table.hero,
        targetInstanceId: divide[0]!.targetInstanceId,
        divide,
      },
      table.deps,
    );
    if (!result.ok) throw new Error(result.error.message);
    return result;
  };

  it("lists every share with the damage it placed, a tough share at 0", () => {
    const table = game([DIVIDE], { first: PLAIN });
    const tough: GameState = {
      ...table.state,
      instances: {
        ...table.state.instances,
        [table.plain]: { ...mustInstance(table.state, table.plain), statuses: { stunned: 0, confused: 0, tough: 1 } },
      },
    };
    const result = make(table, tough, [
      { targetInstanceId: table.retaliator, amount: 2 },
      { targetInstanceId: table.plain, amount: 1 },
    ]);
    expect(result.state.pendingChoice).toBeNull();
    const resolved = result.events.filter((e) => e.type === "damageGroupResolved");
    expect(resolved).toHaveLength(1);
    expect(resolved[0]).toMatchObject({
      members: [
        { targetInstanceId: table.retaliator, taken: 2, cancelled: false },
        { targetInstanceId: table.plain, taken: 0, cancelled: false },
      ],
    });
    expect(resolved[0]).not.toHaveProperty("aborted");
  });

  it("an attack ended by its player's elimination reports the group aborted, nothing taken", () => {
    const table = game([DIVIDE], { first: WATCHER, second: SPITE, players: 2 });
    const villain = table.state.villains[0]!.instanceId;
    const result = make(table, table.state, [
      { targetInstanceId: villain, amount: 1 },
      { targetInstanceId: table.retaliator, amount: 1 },
      { targetInstanceId: table.plain, amount: 1 },
    ]);
    const after = settle(result.state, defaultPick, table.deps);
    expect(after.players.find((p) => p.playerId === p1)?.eliminated).toBe(true);
    const resolved = result.events.filter((e) => e.type === "damageGroupResolved");
    expect(resolved).toEqual([
      {
        type: "damageGroupResolved",
        frameId: expect.anything(),
        members: [
          { targetInstanceId: villain, taken: 0, cancelled: false },
          { targetInstanceId: table.retaliator, taken: 0, cancelled: false },
          { targetInstanceId: table.plain, taken: 0, cancelled: false },
        ],
        aborted: true,
      },
    ]);
  });
});
