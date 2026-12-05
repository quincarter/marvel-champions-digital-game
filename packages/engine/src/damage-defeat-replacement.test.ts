/**
 * `EffectSpec dealDamage.ifWouldDefeat` (#1221): "When Revealed: Deal 3 damage to your identity. If you would be
 * defeated this way, you may discard your hand and exhaust your identity instead." (Invisible Suckerpunch, community
 * pack `ff-super-skrull-dh`).
 *
 * Sources: RRG 1.8 "Damage" (p. 14: damage is placed at step 5, then "would be defeated" at step 6), "Defeat" (p. 15),
 * "Interrupt" (p. 25), "Replacement Effect" (p. 37), "Simultaneous Resolution" (p. 39), "'Would'" (p. 48). The
 * replacement is one of the defeat's "would be defeated" interrupts (the engine's own candidate,
 * `DEFEAT_REPLACEMENT_ABILITY_ID`): forced without the "may", optional with it, in the defeat's window beside every
 * other one, a shared window of characters defeated together included. Taken, the character is left at 1 hit point
 * (the owner's decision, #1221 1B, 2026-12-05) and the replacement's effects resolve.
 *
 * Synthetic cards, one seat. The stub hero has 10 hit points; the villain's ATK and SCH are dashed, so it neither
 * attacks nor takes a boost card, only the treachery's damage lands in the villain phase, and the encounter deck's
 * other cards are blank.
 */

import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps, RuleSpec } from "./abilities.js";
import type { ChoiceOption } from "./choices.js";
import { replay, startSession, type GameSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import { DEFEAT_REPLACEMENT_ABILITY_ID } from "./resolve/damage-defeat-replacement.js";
import type { EffectSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubSupport, stubTreachery, stubVillain } from "./testing/fixtures.js";
import { defaultPick } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, onTopOfEncounterDeck, P1, P2, playerCardIntoPlay } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const you = { kind: "controller" } as const;
const yourIdentity = { kind: "identityOf", player: you } as const;
const YOUR_IDENTITY = { categories: ["identity"], controller: "you" } as const;
const AN_ALLY = { categories: ["ally"] } as const;
const discardYourHand: EffectSpec = {
  kind: "discardFromHand",
  player: you,
  amount: { kind: "handCount", player: you },
};
const exhaustYourIdentity: EffectSpec = { kind: "exhaust", target: yourIdentity };

const threeDamage = (ifWouldDefeat?: { optional?: true }): AbilityDefinition =>
  def({
    trigger: { kind: "whenRevealed" },
    effects: [
      {
        kind: "dealDamage",
        target: yourIdentity,
        amount: { kind: "const", value: 3 },
        ...(ifWouldDefeat
          ? { ifWouldDefeat: { effects: [discardYourHand, exhaustYourIdentity], ...ifWouldDefeat } }
          : {}),
      },
    ],
  });

const SUCKER_REVEAL = stubAbility("sucker.reveal", threeDamage({ optional: true }));
/** Invisible Suckerpunch: the "may". */
const SUCKER = stubTreachery({ id: "sucker", boostIcons: 0, abilities: [SUCKER_REVEAL.ref] });
const ALWAYS_REVEAL = stubAbility("always.reveal", threeDamage({}));
/** The same replacement without the "may": it acts as a forced interrupt. */
const ALWAYS = stubTreachery({ id: "always", boostIcons: 0, abilities: [ALWAYS_REVEAL.ref] });
const PLAIN_REVEAL = stubAbility("plain.reveal", threeDamage());
/** The control: 3 damage with no replacement. */
const PLAIN = stubTreachery({ id: "plain", boostIcons: 0, abilities: [PLAIN_REVEAL.ref] });

const supportWith = (id: string, definition: AbilityDefinition) => {
  const ability = stubAbility(`${id}.ability`, definition);
  return { ability, card: stubSupport({ id, cost: 0, abilities: [ability.ref] }) };
};
const ruleSupport = (id: string, rule: RuleSpec) =>
  supportWith(id, { trigger: { kind: "constant", rules: [rule] }, effects: [] });
/**
 * Captain America's Helmet: "When [your hero] would be defeated, set his hit point dial to 1 instead. Then, discard
 * this card."
 */
const HELMET = supportWith("helmet", {
  trigger: { kind: "interrupt", forced: false, would: true, on: { on: "characterDefeated", targetIs: YOUR_IDENTITY } },
  effects: [
    {
      kind: "replaceTriggeringEvent",
      with: [
        { kind: "setRemainingHitPoints", target: yourIdentity, amount: { kind: "const", value: 1 } },
        { kind: "discardFromPlay", target: { kind: "self" } },
      ],
    },
  ],
});
/** A forced "would be defeated" replacement of another card: "… set your hit points to 5 instead." */
const RESET = supportWith("reset", {
  trigger: { kind: "interrupt", forced: true, would: true, on: { on: "characterDefeated", targetIs: YOUR_IDENTITY } },
  effects: [
    {
      kind: "replaceTriggeringEvent",
      with: [{ kind: "setRemainingHitPoints", target: yourIdentity, amount: { kind: "const", value: 5 } }],
    },
  ],
});
/** "Forced Response: After your identity takes damage, draw 1 card." */
const DRAW_AFTER = supportWith("draw-after", {
  trigger: { kind: "response", forced: true, on: { on: "dealDamage", targetIs: YOUR_IDENTITY } },
  effects: [{ kind: "draw", player: you, amount: { kind: "const", value: 1 } }],
});
/** "Forced Interrupt: When your identity would take damage, prevent 1 of it." */
const PREVENT_ONE = supportWith("prevent-one", {
  trigger: { kind: "interrupt", forced: true, on: { on: "dealDamage", targetIs: YOUR_IDENTITY } },
  effects: [{ kind: "preventDamage", amount: { kind: "const", value: 1 } }],
});
const REDUCE_ONE = ruleSupport("reduce-one", {
  kind: "reduceDamageTaken",
  target: { categories: ["identity"] },
  amount: 1,
});
const CANNOT_BE_DEFEATED = ruleSupport("unbeatable", {
  kind: "cannotBeDefeated",
  target: { categories: ["identity"] },
});
const AT_LEAST_ONE = ruleSupport("at-least-one", {
  kind: "consideredRemainingHp",
  target: { categories: ["identity"] },
  atLeast: 1,
});
/** "Forced Interrupt: When you would be defeated, heal 5 damage from your identity." Not a replacement. */
const healFive = (id: string, forced: boolean) =>
  supportWith(id, {
    trigger: { kind: "interrupt", forced, would: true, on: { on: "characterDefeated", targetIs: YOUR_IDENTITY } },
    effects: [{ kind: "heal", target: yourIdentity, amount: { kind: "const", value: 5 } }],
  });
const HEAL_FIVE = healFive("heal-five", true);
/** The same as an optional "Interrupt". */
const HEAL_FIVE_MAY = healFive("heal-five-may", false);
/** "Forced Interrupt: When [a character] would be defeated, draw 1 card." Neither a replacement nor a heal. */
const drawOnDefeat = (id: string, targetIs: typeof YOUR_IDENTITY | typeof AN_ALLY) =>
  supportWith(id, {
    trigger: { kind: "interrupt", forced: true, would: true, on: { on: "characterDefeated", targetIs } },
    effects: [{ kind: "draw", player: you, amount: { kind: "const", value: 1 } }],
  });
const DRAW_ON_DEFEAT = drawOnDefeat("draw-on-defeat", YOUR_IDENTITY);
/** The same, on another card. */
const DRAW_ON_DEFEAT_2 = drawOnDefeat("draw-on-defeat-2", YOUR_IDENTITY);
/** "Forced Interrupt: When an ally would be defeated, draw 1 card." */
const ALLY_DRAW = drawOnDefeat("ally-draw", AN_ALLY);
/** "Forced Interrupt: When Pal would be defeated, heal 5 damage from it." Not a replacement. */
const PAL_HEAL = supportWith("pal-heal", {
  trigger: {
    kind: "interrupt",
    forced: true,
    would: true,
    on: { on: "characterDefeated", targetIs: { categories: ["ally"], name: "pal" } },
  },
  effects: [{ kind: "heal", target: { kind: "eventTarget" }, amount: { kind: "const", value: 5 } }],
});
/** The Helmet's shape for allies: "When an ally would be defeated, set its hit points to 1 instead." */
const ALLY_SAVE = supportWith("ally-save", {
  trigger: { kind: "interrupt", forced: false, would: true, on: { on: "characterDefeated", targetIs: AN_ALLY } },
  effects: [
    {
      kind: "replaceTriggeringEvent",
      with: [{ kind: "setRemainingHitPoints", target: { kind: "eventTarget" }, amount: { kind: "const", value: 1 } }],
    },
  ],
});
const SUPPORTS = [
  HELMET,
  RESET,
  DRAW_AFTER,
  PREVENT_ONE,
  REDUCE_ONE,
  CANNOT_BE_DEFEATED,
  AT_LEAST_ONE,
  HEAL_FIVE,
  HEAL_FIVE_MAY,
  DRAW_ON_DEFEAT,
  DRAW_ON_DEFEAT_2,
  ALLY_DRAW,
  ALLY_SAVE,
  PAL_HEAL,
];

/** An ally with 3 hit points, and a treachery that deals 3 damage to an ally you choose, with the "may". */
const PAL = stubAlly({ id: "pal", cost: 0, atk: 1, thw: 1, hp: 3 });
/** Another ally, put in play already at zero hit points so the same sweep defeats it with the first (`atZero`). */
const BUDDY = stubAlly({ id: "buddy", cost: 0, atk: 1, thw: 1, hp: 2 });
const ALLY_HIT_REVEAL = stubAbility(
  "ally-hit.reveal",
  def({
    trigger: { kind: "whenRevealed" },
    effects: [
      { kind: "chooseTarget", slot: "ally", query: { categories: ["ally"], controlledBy: you }, chooser: you },
      {
        kind: "dealDamage",
        target: { kind: "slot", slot: "ally" },
        amount: { kind: "const", value: 3 },
        ifWouldDefeat: { effects: [discardYourHand], optional: true },
      },
    ],
  }),
);
const ALLY_HIT = stubTreachery({ id: "ally-hit", boostIcons: 0, abilities: [ALLY_HIT_REVEAL.ref] });
/** "Deal 3 damage to each ally you control. If an ally would be defeated this way, [you may] draw 1 card instead." */
const eachAllyHit = (id: string, optional: boolean) => {
  const reveal = stubAbility(
    `${id}.reveal`,
    def({
      trigger: { kind: "whenRevealed" },
      effects: [
        {
          kind: "dealDamage",
          target: { kind: "each", query: { categories: ["ally"], controlledBy: you } },
          amount: { kind: "const", value: 3 },
          ifWouldDefeat: {
            effects: [{ kind: "draw", player: you, amount: { kind: "const", value: 1 } }],
            ...(optional ? { optional: true as const } : {}),
          },
        },
      ],
    }),
  );
  return { reveal, card: stubTreachery({ id, boostIcons: 0, abilities: [reveal.ref] }) };
};
const EACH_ALLY_MAY = eachAllyHit("each-ally-may", true);
const EACH_ALLY_ALWAYS = eachAllyHit("each-ally-always", false);
/** The defeated character's player, read off the defeat the replacement answers. */
const itsPlayer = { kind: "ownerOf", target: { kind: "eventTarget" } } as const;
/**
 * "Deal 3 damage to each hero. If a hero would be defeated this way, that hero's player may discard their hand
 * instead": the replacement names the defeated hero's player through the event target. Written with `you` it would
 * read the treachery's controller (`DamageDefeatReplacement`), which the `you` variant pins.
 */
const eachHeroHit = (id: string, player: typeof itsPlayer | typeof you) => {
  const reveal = stubAbility(
    `${id}.reveal`,
    def({
      trigger: { kind: "whenRevealed" },
      effects: [
        {
          kind: "dealDamage",
          target: { kind: "identityOf", player: { kind: "each" } },
          amount: { kind: "const", value: 3 },
          ifWouldDefeat: {
            effects: [{ kind: "discardFromHand", player, amount: { kind: "handCount", player } }],
            optional: true,
          },
        },
      ],
    }),
  );
  return { reveal, card: stubTreachery({ id, boostIcons: 0, abilities: [reveal.ref] }) };
};
const EACH_HERO = eachHeroHit("each-hero", itsPlayer);
const EACH_HERO_YOU = eachHeroHit("each-hero-you", you);

const BLANK = stubTreachery({ id: "blank", boostIcons: 0 });
const QUIET = stubVillain({ id: "quiet", stages: [{ hp: flat(30), atk: 0, sch: 0, dashedStats: ["atk", "sch"] }] });

const deps: EngineDeps = depsOf(
  SUCKER_REVEAL,
  ALWAYS_REVEAL,
  PLAIN_REVEAL,
  ALLY_HIT_REVEAL,
  EACH_ALLY_MAY.reveal,
  EACH_ALLY_ALWAYS.reveal,
  EACH_HERO.reveal,
  EACH_HERO_YOU.reveal,
  ...SUPPORTS.map((s) => s.ability),
);
const CARDS = [
  SUCKER,
  ALWAYS,
  PLAIN,
  ALLY_HIT,
  EACH_ALLY_MAY.card,
  EACH_ALLY_ALWAYS.card,
  EACH_HERO.card,
  EACH_HERO_YOU.card,
  PAL,
  BUDDY,
  BLANK,
  QUIET,
  ...SUPPORTS.map((s) => s.card),
];

/** Short names for the abilities a window offers, for the answers and the record of what was asked. */
const NAMES = new Map<string, string>([
  [DEFEAT_REPLACEMENT_ABILITY_ID, "ours"],
  [HELMET.ability.ref.id, "helmet"],
  [RESET.ability.ref.id, "reset"],
  [HEAL_FIVE.ability.ref.id, "heal-five"],
  [HEAL_FIVE_MAY.ability.ref.id, "heal-five-may"],
  [DRAW_ON_DEFEAT.ability.ref.id, "draw"],
  [DRAW_ON_DEFEAT_2.ability.ref.id, "draw2"],
  [ALLY_DRAW.ability.ref.id, "ally-draw"],
  [ALLY_SAVE.ability.ref.id, "ally-save"],
  [PAL_HEAL.ability.ref.id, "pal-heal"],
]);
const nameOf = (option: ChoiceOption): string =>
  option.ref.kind === "ability" ? (NAMES.get(option.ref.abilityId) ?? option.ref.abilityId) : option.label;

type Card = typeof PAL | typeof HELMET.card;

interface Setup {
  readonly revealed: typeof SUCKER;
  /** Damage already on the identity (10 hit points). */
  readonly damage: number;
  readonly tough?: boolean;
  readonly form?: "hero" | "alterEgo";
  readonly supports?: readonly { readonly card: Card }[];
  /** Allies put in play with damage equal to their hit points, after `supports`. */
  readonly atZero?: readonly (typeof PAL)[];
  /** A second seat, its hero with this much damage on it (10 hit points). */
  readonly p2Damage?: number;
}

function start(setup: Setup): { state: GameState; hero: InstanceId; supports: readonly InstanceId[] } {
  const base = gameAtFirstTurn({
    cards: CARDS,
    deps,
    villain: QUIET,
    deck: [...(setup.supports ?? []).map((s) => s.card.id), ...(setup.atZero ?? []).map((card) => card.id)],
    encounter: [...copiesOf(BLANK.id, 20), setup.revealed.id],
    ...(setup.p2Damage !== undefined ? { players: 2 } : {}),
  });
  const hero = mustPlayer(base, P1).identity.instanceId;
  const identity = mustInstance(base, hero);
  let state: GameState = {
    ...base,
    players: base.players.map((p) => ({ ...p, identity: { ...p.identity, form: setup.form ?? ("hero" as const) } })),
    instances: {
      ...base.instances,
      [hero]: { ...identity, damage: setup.damage, statuses: { ...identity.statuses, tough: setup.tough ? 1 : 0 } },
    },
  };
  if (setup.p2Damage !== undefined) {
    const p2Hero = mustPlayer(state, P2).identity.instanceId;
    state = {
      ...state,
      instances: { ...state.instances, [p2Hero]: { ...mustInstance(state, p2Hero), damage: setup.p2Damage } },
    };
  }
  const supports: InstanceId[] = [];
  for (const support of setup.supports ?? []) {
    const put = playerCardIntoPlay(state, support.card.id);
    state = put.state;
    supports.push(put.id);
  }
  for (const ally of setup.atZero ?? []) {
    const put = playerCardIntoPlay(state, ally.id);
    state = {
      ...put.state,
      instances: { ...put.state.instances, [put.id]: { ...mustInstance(put.state, put.id), damage: ally.hp } },
    };
    supports.push(put.id);
  }
  state = onTopOfEncounterDeck(state, setup.revealed.id);
  return { state, hero, supports };
}

/**
 * How each window prompt is answered: `take` names the optional interrupts to trigger (none by default, which passes);
 * `order` names the forced ones in the order to resolve them (the order offered by default). Other choices by default.
 */
interface Answers {
  readonly take?: readonly string[];
  readonly order?: readonly string[];
  /** At most this many optional picks over the whole run (`take` otherwise takes every match on every prompt). */
  readonly takeAtMost?: number;
}

function picker(answers: Answers, asked: string[], askedOf: string[]) {
  let taken = 0;
  return (state: GameState): readonly string[] => {
    const choice = state.pendingChoice;
    if (!choice) return [];
    const kind = choice.prompt.kind;
    if (kind !== "chooseTriggers" && kind !== "orderTriggers") return defaultPick(state);
    asked.push(`${kind === "chooseTriggers" ? "choose" : "order"}:${choice.options.map(nameOf).join(",")}`);
    askedOf.push(choice.playerId);
    if (kind === "chooseTriggers") {
      const take = answers.take ?? [];
      // In the order named: the window resolves picks in the order given.
      const picks = take.flatMap((name) => choice.options.filter((o) => nameOf(o) === name).map((o) => o.optionId));
      const room = answers.takeAtMost === undefined ? picks.length : Math.max(0, answers.takeAtMost - taken);
      taken += Math.min(room, picks.length);
      return picks.slice(0, room);
    }
    const order = answers.order ?? [];
    const rank = (o: ChoiceOption) => (order.includes(nameOf(o)) ? order.indexOf(nameOf(o)) : order.length);
    return [...choice.options].sort((a, b) => rank(a) - rank(b)).map((o) => o.optionId);
  };
}

/** Ends p1's turn and plays the villain phase: the treachery on top is revealed. */
function villainPhase(setup: Setup, answers: Answers = {}) {
  const s = start(setup);
  const asked: string[] = [];
  const askedOf: string[] = [];
  const ends = [P1, ...(setup.p2Damage !== undefined ? [P2] : [])].map((playerId) => ({
    type: "endTurn" as const,
    playerId,
  }));
  const driven = driveSession(startSession(s.state), deps, ends, picker(answers, asked, askedOf));
  const session: GameSession = driven.session;
  const state = session.state;
  const events = driven.events as readonly GameEvent[];
  return {
    session,
    state,
    asked,
    /** Who each window prompt in `asked` went to. */
    askedOf,
    events,
    /** The short names of the window abilities that resolved, in order. */
    resolved: events.flatMap((e) =>
      e.type === "abilityResolved" && NAMES.has(e.abilityId) ? [NAMES.get(e.abilityId)!] : [],
    ),
    hero: mustInstance(state, s.hero),
    supportsInPlay: s.supports.filter((id) => mustPlayer(state, P1).playArea.includes(id)),
    hand: mustPlayer(state, P1).hand.length,
    eliminated: mustPlayer(state, P1).eliminated,
  };
}
const REPLACE: Answers = { take: ["ours"] };
const DECLINE: Answers = { take: [] };

describe("dealDamage ifWouldDefeat (#1221: Invisible Suckerpunch)", () => {
  it("lethal damage is placed; the replacement chosen leaves the hero at 1 hit point, hand discarded, exhausted", () => {
    const run = villainPhase({ revealed: SUCKER, damage: 8 }, REPLACE);
    expect(run.asked).toEqual(["choose:ours"]);
    expect(run.resolved).toEqual(["ours"]);
    expect(run.events).toContainEqual(expect.objectContaining({ type: "damageDealt", amount: 3 }));
    expect(run.eliminated).toBe(false);
    expect(run.state.outcome).toBeNull();
    expect(run.hero.damage).toBe(9);
    expect(run.hero.exhausted).toBe(true);
    expect(run.hand).toBe(0);
  });

  it("exactly lethal (3 damage, 3 hit points left) is offered too", () => {
    const run = villainPhase({ revealed: SUCKER, damage: 7 }, REPLACE);
    expect(run.asked).toEqual(["choose:ours"]);
    expect(run.hero.damage).toBe(9);
    expect(run.eliminated).toBe(false);
  });

  it("'after takes damage' responses answer the placed damage, after the replaced defeat", () => {
    const run = villainPhase({ revealed: SUCKER, damage: 8, supports: [DRAW_AFTER] }, REPLACE);
    expect(run.hero.damage).toBe(9);
    // The hand was discarded by the replacement, then the response drew 1.
    expect(run.hand).toBe(1);
  });

  it("declined: the hero is defeated", () => {
    const run = villainPhase({ revealed: SUCKER, damage: 8 }, DECLINE);
    expect(run.asked).toEqual(["choose:ours"]);
    expect(run.resolved).toEqual([]);
    expect(run.eliminated).toBe(true);
    expect(run.state.outcome).not.toBeNull();
  });

  it("an alter-ego is offered it too", () => {
    const run = villainPhase({ revealed: SUCKER, damage: 8, form: "alterEgo" }, REPLACE);
    expect(run.asked).toEqual(["choose:ours"]);
    expect(run.hero.damage).toBe(9);
    expect(run.hero.exhausted).toBe(true);
    expect(run.eliminated).toBe(false);
  });

  it("damage that does not defeat is dealt as normal, with nothing offered", () => {
    const run = villainPhase({ revealed: SUCKER, damage: 6 }, REPLACE);
    expect(run.asked).toEqual([]);
    expect(run.hero.damage).toBe(9);
    expect(run.hand).toBeGreaterThan(0);
  });

  it("nothing is offered when the damage is kept below lethal: tough, a constant reduction, a would-take prevention", () => {
    const tough = villainPhase({ revealed: SUCKER, damage: 8, tough: true }, REPLACE);
    expect(tough.asked).toEqual([]);
    expect(tough.hero.damage).toBe(8);
    const reduced = villainPhase({ revealed: SUCKER, damage: 7, supports: [REDUCE_ONE] }, REPLACE);
    expect(reduced.asked).toEqual([]);
    expect(reduced.hero.damage).toBe(9);
    const prevented = villainPhase({ revealed: SUCKER, damage: 7, supports: [PREVENT_ONE] }, REPLACE);
    expect(prevented.asked).toEqual([]);
    expect(prevented.hero.damage).toBe(9);
    for (const run of [tough, reduced, prevented]) expect(run.hand).toBeGreaterThan(0);
  });

  it("nothing is offered to a hero that cannot be defeated or is considered to have at least 1 hit point", () => {
    for (const support of [CANNOT_BE_DEFEATED, AT_LEAST_ONE]) {
      const run = villainPhase({ revealed: SUCKER, damage: 8, supports: [support] }, REPLACE);
      expect(run.asked).toEqual([]);
      expect(run.hero.damage).toBeGreaterThanOrEqual(10);
      expect(run.eliminated).toBe(false);
      expect(run.hand).toBeGreaterThan(0);
    }
  });

  it("one prompt offers both Captain America's Helmet and the 'may'; the Helmet taken, this one does not resolve", () => {
    const run = villainPhase({ revealed: SUCKER, damage: 8, supports: [HELMET] }, { take: ["helmet"] });
    expect(run.asked).toEqual(["choose:helmet,ours"]);
    expect(run.resolved).toEqual(["helmet"]);
    expect(run.supportsInPlay).toEqual([]);
    expect(run.hero.damage).toBe(9);
    expect(run.hero.exhausted).toBe(false);
    expect(run.hand).toBeGreaterThan(0);
    expect(run.eliminated).toBe(false);
  });

  it("the same prompt, this one taken: the defeat is replaced and the Helmet stays in play", () => {
    const run = villainPhase({ revealed: SUCKER, damage: 8, supports: [HELMET] }, REPLACE);
    expect(run.asked).toEqual(["choose:helmet,ours"]);
    expect(run.resolved).toEqual(["ours"]);
    expect(run.supportsInPlay).toHaveLength(1);
    expect(run.hero.damage).toBe(9);
    expect(run.hand).toBe(0);
  });

  it("both taken on the one prompt: the first picked replaces the defeat, and the other no longer resolves", () => {
    const run = villainPhase({ revealed: SUCKER, damage: 8, supports: [HELMET] }, { take: ["ours", "helmet"] });
    expect(run.resolved).toHaveLength(1);
    expect(run.eliminated).toBe(false);
    expect(run.hero.damage).toBe(9);
  });

  it("without the 'may' it resolves as a forced interrupt, without asking", () => {
    const run = villainPhase({ revealed: ALWAYS, damage: 8 }, DECLINE);
    expect(run.asked).toEqual([]);
    expect(run.resolved).toEqual(["ours"]);
    expect(run.hero.damage).toBe(9);
    expect(run.hero.exhausted).toBe(true);
    expect(run.hand).toBe(0);
    expect(run.eliminated).toBe(false);
  });

  it("forced, beside another forced replacement: the first player orders them, and the first one replaces the defeat", () => {
    const first = villainPhase({ revealed: ALWAYS, damage: 8, supports: [RESET] }, { order: ["ours", "reset"] });
    expect(first.asked).toEqual(["order:reset,ours"]);
    expect(first.resolved).toEqual(["ours"]);
    expect(first.hero.damage).toBe(9);
    expect(first.hand).toBe(0);
    const later = villainPhase({ revealed: ALWAYS, damage: 8, supports: [RESET] }, { order: ["reset", "ours"] });
    expect(later.resolved).toEqual(["reset"]);
    expect(later.hero.damage).toBe(5);
    expect(later.hand).toBeGreaterThan(0);
    expect(later.hero.exhausted).toBe(false);
  });

  it("forced, ordered between two other forced interrupts: the one before resolves, the one after does not", () => {
    const setup = { revealed: ALWAYS, damage: 8, supports: [DRAW_ON_DEFEAT, DRAW_ON_DEFEAT_2] };
    const middle = villainPhase(setup, { order: ["draw2", "ours", "draw"] });
    expect(middle.asked).toEqual(["order:draw,draw2,ours"]);
    expect(middle.resolved).toEqual(["draw2", "ours"]);
    // The one before drew; then the hand, the drawn card with it, was discarded.
    expect(middle.hand).toBe(0);
    expect(middle.hero.damage).toBe(9);
    expect(middle.eliminated).toBe(false);
    const last = villainPhase(setup, { order: ["draw", "draw2", "ours"] });
    expect(last.resolved).toEqual(["draw", "draw2", "ours"]);
    expect(last.hand).toBe(0);
  });

  it("an earlier 'would be defeated' interrupt that heals without replacing leaves nothing to replace", () => {
    const run = villainPhase({ revealed: SUCKER, damage: 8, supports: [HEAL_FIVE] }, REPLACE);
    expect(run.asked).toEqual([]);
    expect(run.hero.damage).toBe(6);
    expect(run.hand).toBeGreaterThan(0);
    expect(run.eliminated).toBe(false);
  });

  it("forced, ordered after a forced heal that keeps the hero alive: it is not initiated, and nothing is replaced", () => {
    const run = villainPhase({ revealed: ALWAYS, damage: 8, supports: [HEAL_FIVE] }, { order: ["heal-five", "ours"] });
    expect(run.asked).toEqual(["order:heal-five,ours"]);
    expect(run.resolved).toEqual(["heal-five"]);
    expect(run.hero.damage).toBe(6);
    expect(run.hero.exhausted).toBe(false);
    expect(run.hand).toBeGreaterThan(0);
    expect(run.eliminated).toBe(false);
  });

  it("the 'may' picked after an optional heal on the same prompt: the heal resolves, this one is not initiated", () => {
    const run = villainPhase(
      { revealed: SUCKER, damage: 8, supports: [HEAL_FIVE_MAY] },
      { take: ["heal-five-may", "ours"] },
    );
    expect(run.asked).toEqual(["choose:heal-five-may,ours"]);
    expect(run.resolved).toEqual(["heal-five-may"]);
    expect(run.hero.damage).toBe(6);
    expect(run.hero.exhausted).toBe(false);
    expect(run.hand).toBeGreaterThan(0);
  });

  // The owner's call on #1221 (2b), 2026-12-05: one shared window, with forced interrupt priority kept (RRG 1.8 p. 5
  // chart). Deadpool's survival ability is a Forced Interrupt, so it resolves before the optional "may" is offered.
  it("optional, beside another card's forced replacement (Deadpool): the forced one resolves first and the 'may' is never offered", () => {
    const run = villainPhase({ revealed: SUCKER, damage: 8, supports: [RESET] }, REPLACE);
    expect(run.asked).toEqual([]);
    expect(run.resolved).toEqual(["reset"]);
    expect(run.hero.damage).toBe(5);
    expect(run.hero.exhausted).toBe(false);
    expect(run.hand).toBeGreaterThan(0);
    expect(run.eliminated).toBe(false);
  });

  it("forced, beside an optional Helmet: the forced replacement resolves first and the Helmet is never offered", () => {
    const run = villainPhase({ revealed: ALWAYS, damage: 8, supports: [HELMET] }, { take: ["helmet"] });
    expect(run.asked).toEqual([]);
    expect(run.resolved).toEqual(["ours"]);
    expect(run.supportsInPlay).toHaveLength(1);
    expect(run.hero.damage).toBe(9);
    expect(run.hand).toBe(0);
  });

  it("an ally target: its controller takes the replacement, and the ally stays in play at 1 hit point", () => {
    const run = villainPhase({ revealed: ALLY_HIT, damage: 0, supports: [{ card: PAL }] }, REPLACE);
    expect(run.asked).toEqual(["choose:ours"]);
    expect(run.supportsInPlay).toHaveLength(1);
    const pal = mustInstance(run.state, run.supportsInPlay[0]!);
    expect(pal.damage).toBe(2);
    expect(run.hand).toBe(0);
    const declined = villainPhase({ revealed: ALLY_HIT, damage: 0, supports: [{ card: PAL }] }, DECLINE);
    expect(declined.supportsInPlay).toEqual([]);
  });

  it("allies defeated together: one shared window, forced interrupts first, then one prompt with the Helmet-style and the 'may'", () => {
    const setup = { revealed: ALLY_HIT, damage: 0, supports: [{ card: PAL }, ALLY_DRAW, ALLY_SAVE], atZero: [BUDDY] };
    const run = villainPhase(setup, REPLACE);
    // The forced draw answers each defeat; the optional tier is one prompt for both defeats (then, as in any window
    // after a pick, what is still open is offered again: Buddy's save, passed).
    expect(run.resolved.slice(0, 2)).toEqual(["ally-draw", "ally-draw"]);
    expect(run.asked.filter((a) => a.startsWith("choose:"))).toEqual([
      "choose:ally-save,ally-save,ours",
      "choose:ally-save",
    ]);
    expect(run.resolved.at(-1)).toBe("ours");
    // Pal (the damage's target) stays at 1 hit point; Buddy, not replaced, is defeated; the hand, the draws with it, is
    // discarded. In play: Pal and the two supports.
    const [pal, , , buddy] = start(setup).supports;
    expect(run.supportsInPlay).toEqual(start(setup).supports.filter((id) => id !== buddy));
    expect(mustInstance(run.state, pal!).damage).toBe(2);
    expect(run.hand).toBe(0);
    // The Helmet-style card taken for both, ours passed: both allies stay, the hand is kept.
    const saved = villainPhase(setup, { take: ["ally-save"] });
    expect(saved.resolved).toEqual(["ally-draw", "ally-draw", "ally-save", "ally-save"]);
    expect(saved.supportsInPlay).toHaveLength(4);
    expect(saved.hand).toBeGreaterThan(0);
  });

  it("one damage effect defeating two allies: each defeat has its own offer in the one shared window (optional)", () => {
    const setup = { revealed: EACH_ALLY_MAY.card, damage: 0, supports: [{ card: PAL }, { card: BUDDY }] };
    const allies = start(setup).supports;
    const declined = villainPhase(setup, DECLINE);
    // Both defeats answered on one prompt; declined, both allies are defeated.
    expect(declined.asked).toEqual(["choose:ours,ours"]);
    expect(declined.resolved).toEqual([]);
    expect(declined.supportsInPlay).toEqual([]);
    const both = villainPhase(setup, REPLACE);
    expect(both.asked).toEqual(["choose:ours,ours"]);
    expect(both.resolved).toEqual(["ours", "ours"]);
    expect(both.supportsInPlay).toEqual(allies);
    // Each left at 1 hit point, and each replacement drew a card.
    expect(allies.map((id) => mustInstance(both.state, id).damage)).toEqual([PAL.hp - 1, BUDDY.hp - 1]);
    expect(both.hand).toBe(declined.hand + 2);
  });

  it("one damage effect defeating two allies, forced: both defeats are replaced without asking", () => {
    const setup = { revealed: EACH_ALLY_ALWAYS.card, damage: 0, supports: [{ card: PAL }, { card: BUDDY }] };
    const allies = start(setup).supports;
    const run = villainPhase(setup, DECLINE);
    expect(run.asked.filter((a) => a.startsWith("choose:"))).toEqual([]);
    expect(run.resolved).toEqual(["ours", "ours"]);
    expect(run.supportsInPlay).toEqual(allies);
    expect(allies.map((id) => mustInstance(run.state, id).damage)).toEqual([PAL.hp - 1, BUDDY.hp - 1]);
    const control = villainPhase({ ...setup, revealed: EACH_ALLY_MAY.card }, DECLINE);
    expect(run.hand).toBe(control.hand + 2);
  });

  it("one damage effect defeating two allies: one offer taken, the other declined", () => {
    const setup = { revealed: EACH_ALLY_MAY.card, damage: 0, supports: [{ card: PAL }, { card: BUDDY }] };
    const declined = villainPhase(setup, DECLINE);
    const one = villainPhase(setup, { take: ["ours"], takeAtMost: 1 });
    expect(one.asked[0]).toBe("choose:ours,ours");
    expect(one.resolved).toEqual(["ours"]);
    // The declined ally is defeated; the other stays at 1 hit point; one card drawn.
    expect(one.supportsInPlay).toHaveLength(1);
    const kept = mustInstance(one.state, one.supportsInPlay[0]!);
    const hp = kept.cardId === PAL.id ? PAL.hp : BUDDY.hp;
    expect(kept.damage).toBe(hp - 1);
    expect(one.hand).toBe(declined.hand + 1);
  });

  it("one damage effect defeating two allies: an earlier interrupt heals one, and only that one's offer lapses", () => {
    const setup = { revealed: EACH_ALLY_MAY.card, damage: 0, supports: [{ card: PAL }, { card: BUDDY }, PAL_HEAL] };
    const [pal, buddy] = start(setup).supports;
    const run = villainPhase(setup, REPLACE);
    expect(run.resolved).toEqual(["pal-heal", "ours"]);
    expect(run.asked.filter((a) => a.startsWith("choose:"))).toEqual(["choose:ours"]);
    expect(mustInstance(run.state, pal!).damage).toBe(0);
    expect(mustInstance(run.state, buddy!).damage).toBe(BUDDY.hp - 1);
    expect(run.supportsInPlay).toHaveLength(3);
  });

  it("'each hero', two seats: the defeated hero's player is offered it, and their hand is the one discarded", () => {
    const run = villainPhase({ revealed: EACH_HERO.card, damage: 0, p2Damage: 8 }, REPLACE);
    expect(run.asked).toEqual(["choose:ours"]);
    expect(run.askedOf).toEqual([P2]);
    const p2 = mustPlayer(run.state, P2);
    expect(mustInstance(run.state, p2.identity.instanceId).damage).toBe(9);
    expect(p2.eliminated).toBe(false);
    expect(p2.hand).toHaveLength(0);
    expect(run.hand).toBeGreaterThan(0);
    // Written with `you`, the replacement's effects read the damage effect's controller (P1), not the defeated hero's
    // player.
    const yours = villainPhase({ revealed: EACH_HERO_YOU.card, damage: 0, p2Damage: 8 }, REPLACE);
    expect(yours.askedOf).toEqual([P2]);
    expect(yours.hand).toBe(0);
    expect(mustPlayer(yours.state, P2).hand.length).toBeGreaterThan(0);
  });

  it("control: other lethal damage, with no replacement, still defeats the hero", () => {
    const run = villainPhase({ revealed: PLAIN, damage: 8 }, REPLACE);
    expect(run.asked).toEqual([]);
    expect(run.resolved).toEqual([]);
    expect(run.eliminated).toBe(true);
    expect(run.state.outcome).not.toBeNull();
  });

  it("replays to the same state", () => {
    for (const [setup, answers] of [
      [{ revealed: SUCKER, damage: 8 }, REPLACE],
      [{ revealed: SUCKER, damage: 8 }, DECLINE],
      [{ revealed: SUCKER, damage: 8, supports: [HELMET] }, REPLACE],
      [{ revealed: ALWAYS, damage: 8, supports: [RESET] }, { order: ["reset", "ours"] }],
      [{ revealed: ALWAYS, damage: 8, supports: [HEAL_FIVE] }, { order: ["heal-five", "ours"] }],
      [{ revealed: SUCKER, damage: 8, supports: [HEAL_FIVE_MAY] }, { take: ["heal-five-may", "ours"] }],
      [{ revealed: ALWAYS, damage: 8, supports: [DRAW_ON_DEFEAT, DRAW_ON_DEFEAT_2] }, { order: ["draw2", "ours"] }],
      [{ revealed: ALLY_HIT, damage: 0, supports: [{ card: PAL }, ALLY_DRAW, ALLY_SAVE], atZero: [BUDDY] }, REPLACE],
      [{ revealed: EACH_ALLY_MAY.card, damage: 0, supports: [{ card: PAL }, { card: BUDDY }] }, REPLACE],
      [{ revealed: EACH_ALLY_ALWAYS.card, damage: 0, supports: [{ card: PAL }, { card: BUDDY }] }, DECLINE],
      [
        { revealed: EACH_ALLY_MAY.card, damage: 0, supports: [{ card: PAL }, { card: BUDDY }] },
        { take: ["ours"], takeAtMost: 1 },
      ],
      [{ revealed: EACH_HERO.card, damage: 0, p2Damage: 8 }, REPLACE],
    ] as const) {
      const run = villainPhase(setup, answers);
      const replayed = replay(run.session.log, deps);
      if (!replayed.ok) throw new Error(replayed.error.message);
      expect(replayed.state).toEqual(run.state);
    }
  });
});
