/**
 * `EffectSpec dealDamage.ifWouldDefeat` (#1221): "When Revealed: Deal 3 damage to your identity. If you would be
 * defeated this way, you may discard your hand and exhaust your identity instead." (Invisible Suckerpunch, community
 * pack `ff-super-skrull-dh`).
 *
 * Sources: RRG 1.8 "Damage" (p. 14: damage is placed at step 5, then "would be defeated" at step 6), "Defeat" (p. 15),
 * "Interrupt" (p. 25), "Replacement Effect" (p. 37), "Simultaneous Resolution" (p. 39), "'Would'" (p. 48). The
 * replacement is one of the defeat's "would be defeated" interrupts; taken, the identity is left at 1 hit point (engine
 * reading pending the owner's decision) and the replacement's effects resolve.
 *
 * Synthetic cards, one seat. The stub hero has 10 hit points; the villain's ATK and SCH are dashed, so it neither
 * attacks nor takes a boost card, only the treachery's damage lands in the villain phase, and the encounter deck's other
 * cards are blank.
 */

import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps, RuleSpec } from "./abilities.js";
import type { ChoiceOption } from "./choices.js";
import { replay, startSession, type GameSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import { DEFEAT_REPLACEMENT_LABELS } from "./resolve/damage-defeat-replacement.js";
import type { EffectSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubSupport, stubTreachery, stubVillain } from "./testing/fixtures.js";
import { defaultPick } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, onTopOfEncounterDeck, P1, playerCardIntoPlay } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const you = { kind: "controller" } as const;
const yourIdentity = { kind: "identityOf", player: you } as const;
const YOUR_IDENTITY = { categories: ["identity"], controller: "you" } as const;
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
/** Captain America's Helmet: "When [your hero] would be defeated, set his hit point dial to 1 instead. Then, discard this card." */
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
/** "Forced Interrupt: When you would be defeated, heal 5 damage from your identity." No "instead": not a replacement. */
const HEAL_FIVE = supportWith("heal-five", {
  trigger: { kind: "interrupt", forced: true, would: true, on: { on: "characterDefeated", targetIs: YOUR_IDENTITY } },
  effects: [{ kind: "heal", target: yourIdentity, amount: { kind: "const", value: 5 } }],
});
/** "Forced Interrupt: When you would be defeated, draw 1 card." Neither a replacement nor a heal. */
const DRAW_ON_DEFEAT = supportWith("draw-on-defeat", {
  trigger: { kind: "interrupt", forced: true, would: true, on: { on: "characterDefeated", targetIs: YOUR_IDENTITY } },
  effects: [{ kind: "draw", player: you, amount: { kind: "const", value: 1 } }],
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
  DRAW_ON_DEFEAT,
];

/** An ally with 3 hit points, and a treachery that deals 3 damage to an ally you choose, with the "may". */
const PAL = stubAlly({ id: "pal", cost: 0, atk: 1, thw: 1, hp: 3 });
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

const BLANK = stubTreachery({ id: "blank", boostIcons: 0 });
const QUIET = stubVillain({ id: "quiet", stages: [{ hp: flat(30), atk: 0, sch: 0, dashedStats: ["atk", "sch"] }] });

const deps: EngineDeps = depsOf(
  SUCKER_REVEAL,
  ALWAYS_REVEAL,
  PLAIN_REVEAL,
  ALLY_HIT_REVEAL,
  ...SUPPORTS.map((s) => s.ability),
);
const CARDS = [SUCKER, ALWAYS, PLAIN, ALLY_HIT, PAL, BLANK, QUIET, ...SUPPORTS.map((s) => s.card)];

interface Setup {
  readonly revealed: typeof SUCKER;
  /** Damage already on the identity (10 hit points). */
  readonly damage: number;
  readonly tough?: boolean;
  readonly form?: "hero" | "alterEgo";
  readonly supports?: readonly { readonly card: typeof PAL | typeof HELMET.card }[];
}

function start(setup: Setup): { state: GameState; hero: InstanceId; supports: readonly InstanceId[] } {
  const base = gameAtFirstTurn({
    cards: CARDS,
    deps,
    villain: QUIET,
    deck: (setup.supports ?? []).map((s) => s.card.id),
    encounter: [...copiesOf(BLANK.id, 20), setup.revealed.id],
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
  const supports: InstanceId[] = [];
  for (const support of setup.supports ?? []) {
    const put = playerCardIntoPlay(state, support.card.id);
    state = put.state;
    supports.push(put.id);
  }
  state = onTopOfEncounterDeck(state, setup.revealed.id);
  return { state, hero, supports };
}

/** How each choice is answered: by option label, or by taking the Helmet's interrupt; otherwise by default. */
interface Answers {
  readonly labels?: readonly string[];
  readonly helmet?: boolean;
}

function picker(answers: Answers, asked: string[]) {
  return (state: GameState): readonly string[] => {
    const options: readonly ChoiceOption[] = state.pendingChoice?.options ?? [];
    const labelled = options.find((o) => (answers.labels ?? []).includes(o.label));
    const ours = options.find((o) => (Object.values(DEFEAT_REPLACEMENT_LABELS) as string[]).includes(o.label));
    if (ours) asked.push(...options.map((o) => o.label));
    if (labelled) return [labelled.optionId];
    const helmet = options.find((o) => o.ref.kind === "ability" && o.ref.abilityId === HELMET.ability.ref.id);
    if (helmet) {
      asked.push("helmet offered");
      if (answers.helmet) return [helmet.optionId];
    }
    return defaultPick(state);
  };
}

/** Ends p1's turn and plays the villain phase: the treachery on top is revealed. */
function villainPhase(setup: Setup, answers: Answers = {}) {
  const s = start(setup);
  const asked: string[] = [];
  const driven = driveSession(startSession(s.state), deps, [{ type: "endTurn", playerId: P1 }], picker(answers, asked));
  const session: GameSession = driven.session;
  const state = session.state;
  return {
    session,
    state,
    asked,
    events: driven.events as readonly GameEvent[],
    hero: mustInstance(state, s.hero),
    supportsInPlay: s.supports.filter((id) => mustPlayer(state, P1).playArea.includes(id)),
    hand: mustPlayer(state, P1).hand.length,
    eliminated: mustPlayer(state, P1).eliminated,
  };
}
const REPLACE = { labels: [DEFEAT_REPLACEMENT_LABELS.replace] };
const DECLINE = { labels: [DEFEAT_REPLACEMENT_LABELS.decline] };

describe("dealDamage ifWouldDefeat (#1221: Invisible Suckerpunch)", () => {
  it("lethal damage is placed; the replacement chosen leaves the hero at 1 hit point, hand discarded, exhausted", () => {
    const run = villainPhase({ revealed: SUCKER, damage: 8 }, REPLACE);
    expect(run.asked).toEqual([DEFEAT_REPLACEMENT_LABELS.replace, DEFEAT_REPLACEMENT_LABELS.decline]);
    expect(run.events).toContainEqual(expect.objectContaining({ type: "damageDealt", amount: 3 }));
    expect(run.eliminated).toBe(false);
    expect(run.state.outcome).toBeNull();
    expect(run.hero.damage).toBe(9);
    expect(run.hero.exhausted).toBe(true);
    expect(run.hand).toBe(0);
  });

  it("exactly lethal (3 damage, 3 hit points left) is offered too", () => {
    const run = villainPhase({ revealed: SUCKER, damage: 7 }, REPLACE);
    expect(run.asked).toContain(DEFEAT_REPLACEMENT_LABELS.replace);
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
    expect(run.asked).toContain(DEFEAT_REPLACEMENT_LABELS.decline);
    expect(run.eliminated).toBe(true);
    expect(run.state.outcome).not.toBeNull();
  });

  it("an alter-ego is offered it too", () => {
    const run = villainPhase({ revealed: SUCKER, damage: 8, form: "alterEgo" }, REPLACE);
    expect(run.asked).toContain(DEFEAT_REPLACEMENT_LABELS.replace);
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

  it("with Captain America's Helmet in the same window: the Helmet taken, this one is never offered", () => {
    const run = villainPhase({ revealed: SUCKER, damage: 8, supports: [HELMET] }, { ...REPLACE, helmet: true });
    expect(run.asked).toEqual(["helmet offered"]);
    expect(run.supportsInPlay).toEqual([]);
    expect(run.hero.damage).toBe(9);
    expect(run.hero.exhausted).toBe(false);
    expect(run.hand).toBeGreaterThan(0);
    expect(run.eliminated).toBe(false);
  });

  it("with the Helmet passed, this one is offered, and taking it leaves the Helmet in play", () => {
    const run = villainPhase({ revealed: SUCKER, damage: 8, supports: [HELMET] }, REPLACE);
    expect(run.asked[0]).toBe("helmet offered");
    expect(run.asked).toContain(DEFEAT_REPLACEMENT_LABELS.replace);
    expect(run.supportsInPlay).toHaveLength(1);
    expect(run.hero.damage).toBe(9);
    expect(run.hand).toBe(0);
  });

  it("without the 'may' it resolves as a forced interrupt, without asking", () => {
    const run = villainPhase({ revealed: ALWAYS, damage: 8 }, DECLINE);
    expect(run.asked).toEqual([]);
    expect(run.hero.damage).toBe(9);
    expect(run.hero.exhausted).toBe(true);
    expect(run.hand).toBe(0);
    expect(run.eliminated).toBe(false);
  });

  it("forced, beside another forced replacement: the first player orders them, and the first one replaces the defeat", () => {
    const first = villainPhase(
      { revealed: ALWAYS, damage: 8, supports: [RESET] },
      { labels: [DEFEAT_REPLACEMENT_LABELS.first] },
    );
    expect(first.asked).toEqual([DEFEAT_REPLACEMENT_LABELS.first, DEFEAT_REPLACEMENT_LABELS.later]);
    expect(first.hero.damage).toBe(9);
    expect(first.hand).toBe(0);
    const later = villainPhase(
      { revealed: ALWAYS, damage: 8, supports: [RESET] },
      { labels: [DEFEAT_REPLACEMENT_LABELS.later] },
    );
    expect(later.hero.damage).toBe(5);
    expect(later.hand).toBeGreaterThan(0);
    expect(later.hero.exhausted).toBe(false);
  });

  it("an earlier 'would be defeated' interrupt that heals without replacing leaves nothing to replace", () => {
    const run = villainPhase({ revealed: SUCKER, damage: 8, supports: [HEAL_FIVE] }, REPLACE);
    expect(run.asked).toEqual([]);
    expect(run.hero.damage).toBe(6);
    expect(run.hand).toBeGreaterThan(0);
    expect(run.eliminated).toBe(false);
  });

  it("forced, beside an optional Helmet: the forced replacement resolves first and the Helmet is never offered", () => {
    const run = villainPhase({ revealed: ALWAYS, damage: 8, supports: [HELMET] }, { helmet: true });
    expect(run.asked).toEqual([]);
    expect(run.supportsInPlay).toHaveLength(1);
    expect(run.hero.damage).toBe(9);
    expect(run.hand).toBe(0);
  });

  it("forced, put after a forced interrupt that does not replace: it still resolves after it", () => {
    const run = villainPhase(
      { revealed: ALWAYS, damage: 8, supports: [DRAW_ON_DEFEAT] },
      { labels: [DEFEAT_REPLACEMENT_LABELS.later] },
    );
    expect(run.asked).toEqual([DEFEAT_REPLACEMENT_LABELS.first, DEFEAT_REPLACEMENT_LABELS.later]);
    expect(run.hero.damage).toBe(9);
    // The other interrupt drew first; then the hand, the drawn card with it, was discarded.
    expect(run.hand).toBe(0);
    expect(run.eliminated).toBe(false);
  });

  it("an ally target: its controller takes the replacement, and the ally stays in play at 1 hit point", () => {
    const run = villainPhase({ revealed: ALLY_HIT, damage: 0, supports: [{ card: PAL }] }, REPLACE);
    expect(run.asked).toContain(DEFEAT_REPLACEMENT_LABELS.replace);
    expect(run.supportsInPlay).toHaveLength(1);
    const pal = mustInstance(run.state, run.supportsInPlay[0]!);
    expect(pal.damage).toBe(2);
    expect(run.hand).toBe(0);
    const declined = villainPhase({ revealed: ALLY_HIT, damage: 0, supports: [{ card: PAL }] }, DECLINE);
    expect(declined.supportsInPlay).toEqual([]);
  });

  it("control: other lethal damage, with no replacement, still defeats the hero", () => {
    const run = villainPhase({ revealed: PLAIN, damage: 8 }, REPLACE);
    expect(run.asked).toEqual([]);
    expect(run.eliminated).toBe(true);
    expect(run.state.outcome).not.toBeNull();
  });

  it("replays to the same state", () => {
    for (const [setup, answers] of [
      [{ revealed: SUCKER, damage: 8 }, REPLACE],
      [{ revealed: SUCKER, damage: 8 }, DECLINE],
      [{ revealed: SUCKER, damage: 8, supports: [HELMET] }, REPLACE],
      [{ revealed: ALWAYS, damage: 8, supports: [RESET] }, { labels: [DEFEAT_REPLACEMENT_LABELS.later] }],
    ] as const) {
      const run = villainPhase(setup, answers);
      const replayed = replay(run.session.log, deps);
      if (!replayed.ok) throw new Error(replayed.error.message);
      expect(replayed.state).toEqual(run.state);
    }
  });
});
