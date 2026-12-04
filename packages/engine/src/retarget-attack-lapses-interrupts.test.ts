/**
 * An enemy attack moved off a character in its "when … attacks" interrupt window (`EffectSpec retargetAttack`, issue
 * #1179; reported scripting Alicia Masters, "Interrupt: When an enemy attacks Alicia Masters, …"). The attack's target
 * is part of the imminent triggering condition: once an interrupt has moved the attack off the ally, there is no
 * attack on that ally to interrupt, so the ally's own "when an enemy attacks [this card]" is not offered any more and,
 * already picked, is not initiated (RRG 1.8 "Interrupt", p. 25: "If an interrupt changes … an imminent triggering
 * condition, further interrupts to the original triggering condition cannot be triggered"; "Replacement Effect",
 * p. 37). The window names the attack as it now stands, against the character it was moved onto. Engine reading, the
 * same one the window already makes for damage an interrupt changed (`answered`, `resolve/window.ts`; owner decision
 * of 2026-10-12, question 29 = B).
 */

import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import type { Command } from "./commands.js";
import type { GameEvent } from "./events.js";
import { startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubEvent, stubMainScheme, stubMinion, stubSupport, stubVillain } from "./testing/fixtures.js";
import { defaultPick } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, minionEngagedWith, P1, playerCardIntoPlay } from "./testing/wave3.js";

const count = (counterType: string) =>
  ({
    kind: "addCounters",
    target: { kind: "self" },
    counterType,
    amount: { kind: "const", value: 1 },
  }) as const;

/** On a support: "Interrupt: When an enemy attacks an ally, it attacks your hero instead." */
const REDIRECT = stubAbility("redirect.interrupt", {
  trigger: { kind: "interrupt", forced: false, on: { on: "enemyAttack", targetIs: { categories: ["ally"] } } },
  effects: [
    {
      kind: "retargetAttack",
      character: { kind: "each", query: { categories: ["identity"], controller: "you" } },
    },
  ],
} satisfies AbilityDefinition);
/** On the ally: "Interrupt: When an enemy attacks this ally, …" (Alicia Masters' shape). */
const OWN = stubAbility("own.interrupt", {
  trigger: { kind: "interrupt", forced: false, on: { on: "enemyAttack", targetIs: { self: true } } },
  effects: [count("own")],
} satisfies AbilityDefinition);
/** On a support: "Interrupt: When an enemy attacks, …" — still met whoever the attack is against. */
const ANY = stubAbility("any.interrupt", {
  trigger: { kind: "interrupt", forced: false, on: { on: "enemyAttack" } },
  effects: [count("any")],
} satisfies AbilityDefinition);
const YOUR_IDENTITY = { categories: ["identity" as const], controller: "you" as const };
/** "Interrupt (defense): When an enemy attacks you, an ally you control defends instead" (Mutant Protectors' shape). */
const PROTECT = stubAbility("protect.interrupt", {
  trigger: { kind: "interrupt", forced: false, on: { on: "enemyAttack", targetIs: YOUR_IDENTITY } },
  label: ["defense"],
  effects: [{ kind: "declareDefender", character: { kind: "each", query: { categories: ["ally"] } } }],
} satisfies AbilityDefinition);
/** "Interrupt: When an enemy attacks your hero, …": keyed on the identity, which a declared defender does not change. */
const HERO_KEYED = stubAbility("hero-keyed.interrupt", {
  trigger: { kind: "interrupt", forced: false, on: { on: "enemyAttack", targetIs: YOUR_IDENTITY } },
  effects: [count("hero")],
} satisfies AbilityDefinition);
const VILLAIN_ATTACKS_HERO = stubAbility("villain-attacks-hero.action", {
  trigger: { kind: "action" },
  effects: [{ kind: "enemyAttack", enemies: { kind: "villain" }, against: { kind: "controller" } }],
} satisfies AbilityDefinition);
const VILLAIN_ATTACKS_ALLY = stubAbility("villain-attacks-ally.action", {
  trigger: { kind: "action" },
  effects: [
    {
      kind: "enemyAttack",
      enemies: { kind: "villain" },
      against: { kind: "controller" },
      targetCharacter: { kind: "each", query: { categories: ["ally"] } },
    },
  ],
} satisfies AbilityDefinition);

const BOSS = stubVillain({ id: "boss", stages: [{ hp: flat(40), atk: 2, sch: 1 }] });
const PLOT = stubMainScheme({
  id: "plot",
  stages: [{ startingThreat: flat(0), targetThreat: flat(90), acceleration: flat(0) }],
});
const ALICIA = stubAlly({ id: "alicia", cost: 0, atk: 1, thw: 1, hp: 9, abilities: [OWN.ref] });
const SHIELD = stubSupport({ id: "shield", cost: 0, abilities: [REDIRECT.ref] });
const WATCHER = stubSupport({ id: "watcher", cost: 0, abilities: [ANY.ref] });
const BUTTON = stubSupport({ id: "button", cost: 0, abilities: [VILLAIN_ATTACKS_ALLY.ref] });
const HERO_BUTTON = stubSupport({ id: "hero-button", cost: 0, abilities: [VILLAIN_ATTACKS_HERO.ref] });
const GUARDIAN = stubSupport({ id: "guardian", cost: 0, abilities: [PROTECT.ref, HERO_KEYED.ref] });
const BLANK = stubEvent({ id: "blank", cost: 0 });
const deps = depsOf(REDIRECT, OWN, ANY, PROTECT, HERO_KEYED, VILLAIN_ATTACKS_HERO, VILLAIN_ATTACKS_ALLY);

interface Ids {
  readonly shield: string;
  readonly own: string;
  readonly any: string;
  readonly protect: string;
  readonly heroKeyed: string;
}
type Pick = (offered: readonly string[], ids: Ids) => readonly string[];

/** `attackHero`: the villain attacks P1's hero, with the Guardian (PROTECT, HERO_KEYED) in play; else it attacks Alicia. */
function play(pick: Pick, withWatcher = false, attackHero = false) {
  const base = gameAtFirstTurn({
    cards: [BOSS, PLOT, ALICIA, SHIELD, WATCHER, BUTTON, HERO_BUTTON, GUARDIAN, BLANK],
    deps,
    players: 1,
    villain: BOSS,
    mainScheme: PLOT,
    deck: [BUTTON.id, HERO_BUTTON.id, ALICIA.id, SHIELD.id, WATCHER.id, GUARDIAN.id],
    encounter: copiesOf(BLANK.id, 20),
  });
  let state: GameState = {
    ...base,
    players: base.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" } })),
  };
  const alicia = playerCardIntoPlay(state, ALICIA.id, P1);
  state = alicia.state;
  const shield = playerCardIntoPlay(state, SHIELD.id, P1);
  state = shield.state;
  let watcher: InstanceId | null = null;
  if (withWatcher) {
    const placed = playerCardIntoPlay(state, WATCHER.id, P1);
    state = placed.state;
    watcher = placed.id;
  }
  let guardian: InstanceId | null = null;
  if (attackHero) {
    const placed = playerCardIntoPlay(state, GUARDIAN.id, P1);
    state = placed.state;
    guardian = placed.id;
  }
  const button = playerCardIntoPlay(state, (attackHero ? HERO_BUTTON : BUTTON).id, P1);
  const hero = mustPlayer(button.state, P1).identity.instanceId;
  const ids = {
    shield: `${shield.id}:${REDIRECT.ref.id}`,
    own: `${alicia.id}:${OWN.ref.id}`,
    any: `${watcher}:${ANY.ref.id}`,
    protect: `${guardian}:${PROTECT.ref.id}`,
    heroKeyed: `${guardian}:${HERO_KEYED.ref.id}`,
  };
  const command: Command = {
    type: "useAbility",
    playerId: P1,
    cardInstanceId: button.id,
    abilityId: (attackHero ? VILLAIN_ATTACKS_HERO : VILLAIN_ATTACKS_ALLY).ref.id as Extract<
      Command,
      { type: "useAbility" }
    >["abilityId"],
    payment: [],
  };
  /** Each `chooseTriggers` prompt: the options offered and the attack target the prompt's event names. */
  const prompts: { offered: readonly string[]; target: InstanceId | null }[] = [];
  const run = driveSession(startSession(button.state), deps, [command], (s) => {
    const choice = s.pendingChoice;
    if (choice?.prompt.kind === "chooseTriggers" && choice.prompt.event.kind === "enemyAttack") {
      const offered = choice.options.map((o) => o.optionId);
      prompts.push({ offered, target: choice.prompt.event.targetInstanceId });
      return pick(offered, ids);
    }
    if (choice?.prompt.kind === "declareDefender") return ["decline"];
    return defaultPick(s);
  });
  const end = run.session.state;
  const counter = (id: InstanceId | null, type: string) => (id ? (mustInstance(end, id).counters?.[type] ?? 0) : 0);
  return {
    events: run.events as readonly GameEvent[],
    prompts,
    ids,
    hero,
    alicia: alicia.id,
    own: counter(alicia.id, "own"),
    any: counter(watcher, "any"),
    heroKeyed: counter(guardian, "hero"),
    damageOf: (id: InstanceId) => mustInstance(end, id).damage,
  };
}

describe("retargetAttack: interrupts to the attack's old target lapse (RRG 1.8 'Interrupt', p. 25)", () => {
  it("both offered at first; once the attack is moved off the ally, the ally's own interrupt is not offered again", () => {
    // Pick only the redirect; the window then offers what is left.
    const r = play((offered, ids) => (offered.includes(ids.shield) ? [ids.shield] : offered));
    expect(r.prompts[0]).toEqual({ offered: expect.arrayContaining([r.ids.shield, r.ids.own]), target: r.alicia });
    expect(r.events.filter((e) => e.type === "attackRetargeted")).toEqual([
      expect.objectContaining({ targetInstanceId: r.hero }),
    ]);
    expect(r.prompts.slice(1).flatMap((p) => p.offered)).not.toContain(r.ids.own);
    expect(r.own).toBe(0);
    expect(r.damageOf(r.hero)).toBe(2);
    expect(r.damageOf(r.alicia)).toBe(0);
  });

  it("picked together, redirect first: the ally's interrupt lapses and is not resolved", () => {
    const r = play((offered, ids) => (offered.includes(ids.shield) ? [ids.shield, ids.own] : []));
    expect(r.own).toBe(0);
    expect(r.events).toContainEqual(
      expect.objectContaining({ type: "interruptConditionLapsed", instanceId: r.alicia }),
    );
    expect(r.damageOf(r.hero)).toBe(2);
  });

  it("picked together, the ally's own first: it resolves while the attack is still on the ally, then the redirect", () => {
    const r = play((offered, ids) => (offered.includes(ids.shield) ? [ids.own, ids.shield] : []));
    expect(r.own).toBe(1);
    expect(r.damageOf(r.hero)).toBe(2);
    expect(r.damageOf(r.alicia)).toBe(0);
  });

  it("an interrupt still met by the moved attack is offered again, and the prompt names the new target", () => {
    const r = play((offered, ids) => (offered.includes(ids.shield) ? [ids.shield] : offered), true);
    expect(r.prompts[0]?.offered).toEqual(expect.arrayContaining([r.ids.shield, r.ids.own, r.ids.any]));
    expect(r.prompts[1]).toEqual({ offered: [r.ids.any], target: r.hero });
    expect(r.any).toBe(1);
    expect(r.own).toBe(0);
  });

  it("a defender declared in the window is no move: an interrupt keyed on the attacked hero still resolves", () => {
    // Mutant Protectors' shape first: Alicia defends, which changes the attack's target but neither replaces nor
    // cancels it (RRG 1.8 "Interrupt", p. 25).
    const r = play((offered, ids) => (offered.includes(ids.protect) ? [ids.protect, ids.heroKeyed] : []), false, true);
    expect(r.prompts[0]?.offered).toEqual(expect.arrayContaining([r.ids.protect, r.ids.heroKeyed]));
    expect(r.events).toContainEqual(
      expect.objectContaining({ type: "defenderDeclared", defenderInstanceId: r.alicia }),
    );
    expect(r.events.filter((e) => e.type === "interruptConditionLapsed")).toEqual([]);
    expect(r.heroKeyed).toBe(1);
    expect(r.damageOf(r.hero)).toBe(0);
  });
});

/** "Forced Interrupt: When you attack an enemy, change the target of this attack to the Decoy." */
const MOVE_TO_DECOY = stubAbility("move-to-decoy.forced-interrupt", {
  trigger: {
    kind: "interrupt",
    forced: true,
    on: { on: "attack", playerIs: "controller", targetIs: { categories: ["enemy"] } },
  },
  effects: [{ kind: "retargetAttack", attack: "player", character: { kind: "named", name: "decoy" } }],
} satisfies AbilityDefinition);
/** On a minion: "Forced Interrupt: When this enemy is attacked, …" (Temporal Shield's shape). */
const WHEN_ATTACKED = stubAbility("when-attacked.forced-interrupt", {
  trigger: { kind: "interrupt", forced: true, on: { on: "attack", targetIs: { self: true } } },
  effects: [count("attacked")],
} satisfies AbilityDefinition);
const MARK = stubMinion({ id: "mark", atk: 1, sch: 0, hp: 9, boostIcons: 0, abilities: [WHEN_ATTACKED.ref] });
const DECOY = stubMinion({ id: "decoy", atk: 1, sch: 0, hp: 9, boostIcons: 0 });
const MOVER = stubSupport({ id: "mover", cost: 0, abilities: [MOVE_TO_DECOY.ref] });
const playerDeps = depsOf(MOVE_TO_DECOY, WHEN_ATTACKED);

/** P1's hero attacks the Mark; both forced interrupts answer, resolved in the order `moveFirst` says. */
function playerAttack(moveFirst: boolean) {
  const base = gameAtFirstTurn({
    cards: [BOSS, PLOT, MARK, DECOY, MOVER, BLANK],
    deps: playerDeps,
    players: 1,
    villain: BOSS,
    mainScheme: PLOT,
    deck: [MOVER.id],
    encounter: [MARK.id, DECOY.id, ...copiesOf(BLANK.id, 20)],
  });
  let state: GameState = {
    ...base,
    players: base.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" } })),
  };
  const mark = minionEngagedWith(state, MARK.id, P1);
  const decoy = minionEngagedWith(mark.state, DECOY.id, P1);
  const mover = playerCardIntoPlay(decoy.state, MOVER.id, P1);
  state = mover.state;
  const hero = mustPlayer(state, P1).identity.instanceId;
  const move = `${mover.id}:${MOVE_TO_DECOY.ref.id}`;
  const own = `${mark.id}:${WHEN_ATTACKED.ref.id}`;
  let ordered: readonly string[] = [];
  const run = driveSession(
    startSession(state),
    playerDeps,
    [{ type: "basicAttack", playerId: P1, attackerInstanceId: hero, targetInstanceId: mark.id }],
    (s) => {
      const choice = s.pendingChoice;
      if (choice?.prompt.kind === "orderTriggers" && choice.prompt.event.kind === "attack") {
        ordered = choice.options.map((o) => o.optionId);
        return moveFirst ? [move, own] : [own, move];
      }
      return defaultPick(s);
    },
  );
  const end = run.session.state;
  return {
    events: run.events as readonly GameEvent[],
    ordered,
    move,
    own,
    mark: mark.id,
    decoy: decoy.id,
    attacked: mustInstance(end, mark.id).counters?.["attacked"] ?? 0,
    damageOf: (id: InstanceId) => mustInstance(end, id).damage,
  };
}

describe("retargetAttack, a player's attack: 'when this enemy is attacked' lapses once the attack is moved off it", () => {
  it("moved first: the Mark's interrupt lapses and the Decoy takes the attack", () => {
    const r = playerAttack(true);
    expect(r.ordered).toEqual(expect.arrayContaining([r.move, r.own]));
    expect(r.events).toContainEqual(expect.objectContaining({ type: "interruptConditionLapsed", instanceId: r.mark }));
    expect(r.attacked).toBe(0);
    expect(r.damageOf(r.mark)).toBe(0);
    expect(r.damageOf(r.decoy)).toBeGreaterThan(0);
  });

  it("the Mark's first: it resolves while the attack is still on it, then the attack is moved", () => {
    const r = playerAttack(false);
    expect(r.attacked).toBe(1);
    expect(r.damageOf(r.mark)).toBe(0);
    expect(r.damageOf(r.decoy)).toBeGreaterThan(0);
  });
});
