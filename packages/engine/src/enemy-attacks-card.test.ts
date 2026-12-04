/**
 * Issue #1201: an enemy attack on a card that is no character, which players may defend (`EffectSpec enemyAttack
 * .targetCard`). DesignHacker's Doom (Vibranium Heist): Vibranium Vault, "This environment can take damage and be
 * defeated ... the villain attacks Vibranium Vault. (This attack can be defended against.)"; Break In, "The villain
 * attacks the Vibranium Vault. If no attack was made this way, they activate instead."; the booklet's Q&A, "You can
 * defend against those attacks with allies, your hero, or even play event cards like Subdue". FFG ruling July 25, 2025,
 * answer 2 (docs/rulings/post-rrg-1-6/12-july-2025.md): an attack on a card no player controls "is still an enemy
 * attack activation, a player can still defend against this attack". The card has no controller, so the attacked
 * player is the first player (engine reading, RRG 1.8 "First Player", p. 19).
 *
 * Synthetic cards: the villain's ATK is 4; boost cards carry 0 icons unless `iconBoost` is set; heroes have DEF 2.
 */

import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import type { Command } from "./commands.js";
import { startSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import {
  stubAlly,
  stubEnvironment,
  stubEvent,
  stubMainScheme,
  stubSupport,
  stubTreachery,
  stubVillain,
} from "./testing/fixtures.js";
import { defaultPick, giveCards } from "./testing/scenario.js";
import { copiesOf, encounterCardInVillainArea, gameAtFirstTurn, P1, P2, playerCardIntoPlay } from "./testing/wave3.js";

const VAULT_REF = { kind: "named", name: "vault" } as const;
const ATTACK_VAULT: EffectSpec = {
  kind: "enemyAttack",
  enemies: { kind: "villain" },
  targetCard: VAULT_REF,
  bind: "hit",
};

/** "The villain attacks the Vibranium Vault. If no attack was made this way, they activate instead." */
const BREAK_IN = stubAbility("break-in.action", {
  trigger: { kind: "action" },
  effects: [
    ATTACK_VAULT,
    {
      kind: "if",
      condition: { kind: "not", of: { kind: "varAtLeast", name: "hit.made", amount: 1 } },
      then: [{ kind: "enemyActivation", enemies: { kind: "villain" }, against: { kind: "controller" } }],
    },
  ],
} satisfies AbilityDefinition);
/** "Hero Interrupt (defense): When an enemy attacks, prevent all damage from that attack." (a Subdue stand-in) */
const SUBDUE = stubAbility("subdue.interrupt", {
  trigger: { kind: "interrupt", forced: false, on: { on: "enemyAttack" } },
  label: ["defense"],
  effects: [{ kind: "modifyAttack", preventAllDamage: true }],
} satisfies AbilityDefinition);

const BOSS = stubVillain({ id: "boss", stages: [{ hp: flat(40), atk: 4, sch: 1 }] });
const PLOT = stubMainScheme({
  id: "plot",
  stages: [{ startingThreat: flat(0), targetThreat: flat(90), acceleration: flat(0) }],
});
const VAULT = stubEnvironment({ id: "vault" });
const BLANK = stubTreachery({ id: "blank", boostIcons: 0 });
const ICON = stubTreachery({ id: "icon", boostIcons: 1 });
const BUDDY = stubAlly({ id: "buddy", cost: 0, atk: 1, thw: 1, hp: 9 });
const SUBDUE_CARD = stubEvent({ id: "subdue", cost: 0, abilities: [SUBDUE.ref] });
const BUTTON = stubSupport({ id: "button", cost: 0, abilities: [BREAK_IN.ref] });
const deps = depsOf(BREAK_IN, SUBDUE);

interface Setup {
  readonly players?: 1 | 2;
  readonly vault?: boolean;
  readonly stunned?: boolean;
  readonly iconBoost?: boolean;
  readonly ally?: PlayerId;
  readonly subdue?: PlayerId;
  /** The Declare Defender answer, given the table. Default: no defense. */
  readonly defend?: (t: { hero: (p: PlayerId) => InstanceId; ally: InstanceId | null }) => string;
}

function play(setup: Setup) {
  const players = setup.players ?? 1;
  const base = gameAtFirstTurn({
    cards: [BOSS, PLOT, VAULT, BLANK, ICON, BUDDY, SUBDUE_CARD, BUTTON],
    deps,
    players,
    villain: BOSS,
    mainScheme: PLOT,
    deck: [BUTTON.id, BUDDY.id, SUBDUE_CARD.id],
    encounter: [VAULT.id, ...copiesOf(setup.iconBoost ? ICON.id : BLANK.id, 20)],
  });
  let state: GameState = {
    ...base,
    players: base.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" } })),
  };
  let vault: InstanceId | null = null;
  if (setup.vault !== false) {
    const placed = encounterCardInVillainArea(state, VAULT.id);
    state = placed.state;
    vault = placed.id;
  }
  const villain = state.villains[0]!.instanceId;
  if (setup.stunned) {
    const v = mustInstance(state, villain);
    state = {
      ...state,
      instances: { ...state.instances, [villain]: { ...v, statuses: { ...v.statuses, stunned: 1 } } },
    };
  }
  let ally: InstanceId | null = null;
  if (setup.ally) {
    const placed = playerCardIntoPlay(state, BUDDY.id, setup.ally);
    state = placed.state;
    ally = placed.id;
  }
  if (setup.subdue) {
    // The hand holds only the card under test.
    state = {
      ...state,
      players: state.players.map((p) =>
        p.playerId === setup.subdue ? { ...p, hand: [], deck: [...p.deck, ...p.hand] } : p,
      ),
    };
    state = giveCards(state, setup.subdue, SUBDUE_CARD.id).state;
  }
  const button = playerCardIntoPlay(state, BUTTON.id, P1);
  state = button.state;
  const hero = (p: PlayerId) => mustPlayer(state, p).identity.instanceId;
  const command: Command = {
    type: "useAbility",
    playerId: P1,
    cardInstanceId: button.id,
    abilityId: BREAK_IN.ref.id as Extract<Command, { type: "useAbility" }>["abilityId"],
    payment: [],
  };
  const defensePrompts: PlayerId[] = [];
  const run = driveSession(startSession(state), deps, [command], (s) => {
    const choice = s.pendingChoice!;
    if (choice.prompt.kind === "declareDefender") {
      defensePrompts.push(choice.playerId);
      return [setup.defend ? setup.defend({ hero, ally }) : "decline"];
    }
    // Plays the Subdue stand-in whenever it is offered, in the test that hands it out (opening hands may hold one).
    if (choice.prompt.kind === "chooseTriggers" && setup.subdue) {
      const subdue = choice.options.filter(
        (o) => "instanceId" in o.ref && s.instances[o.ref.instanceId]?.cardId === SUBDUE_CARD.id,
      );
      if (subdue.length > 0) return subdue.map((o) => o.optionId);
    }
    return defaultPick(s);
  });
  const end = run.session.state;
  const events = run.events as readonly GameEvent[];
  const damageOf = (id: InstanceId | null) => (id && end.instances[id] ? mustInstance(end, id).damage : null);
  return { end, events, vault, villain, hero, ally, defensePrompts, damageOf };
}

const attacks = (events: readonly GameEvent[]) =>
  events.flatMap((e) =>
    e.type === "triggerEvent" && e.phase === "initiated" && e.event.kind === "enemyAttack" ? [e.event] : [],
  );
const schemes = (events: readonly GameEvent[]) =>
  events.filter((e) => e.type === "triggerEvent" && e.phase === "initiated" && e.event.kind === "enemyScheme");

describe("enemyAttack.targetCard: an enemy attack on a card that is no character (issue #1201)", () => {
  it("undefended, the vault takes the attack's damage and the villain does not activate again", () => {
    const r = play({});
    expect(attacks(r.events)).toEqual([
      expect.objectContaining({ enemyInstanceId: r.villain, targetInstanceId: r.vault, attackedPlayerId: P1 }),
    ]);
    // A defense was offered (ruling July 25, 2025), to the first player.
    expect(r.defensePrompts).toEqual([P1]);
    expect(r.damageOf(r.vault)).toBe(4);
    expect(r.damageOf(r.hero(P1))).toBe(0);
  });

  it("its boost card is turned and adds its icons, as for any villain attack", () => {
    const r = play({ iconBoost: true });
    expect(r.events.some((e) => e.type === "attackResolved" && e.boostIcons === 1)).toBe(true);
    expect(r.damageOf(r.vault)).toBe(5);
  });

  it("the first player's hero defends: the hero takes the damage less its DEF, the vault none", () => {
    const r = play({ defend: (t) => t.hero(P1) });
    expect(r.damageOf(r.vault)).toBe(0);
    expect(r.damageOf(r.hero(P1))).toBe(2);
  });

  it("another player's ally defends: it takes the damage", () => {
    const r = play({ players: 2, ally: P2, defend: (t) => t.ally! });
    expect(r.damageOf(r.vault)).toBe(0);
    expect(r.damageOf(r.ally)).toBe(4);
    expect(r.damageOf(r.hero(P1))).toBe(0);
  });

  it("a '(defense)' event preventing all damage from the attack can be played: nobody takes any", () => {
    const r = play({ subdue: P1 });
    expect(r.events.some((e) => e.type === "abilityResolved" && e.abilityId === SUBDUE.ref.id)).toBe(true);
    expect(r.damageOf(r.vault)).toBe(0);
    expect(r.damageOf(r.hero(P1))).toBe(0);
  });

  it("a stunned villain makes no attack (its stun is discarded): <bind>.made is 0, so it activates instead", () => {
    const r = play({ stunned: true });
    expect(attacks(r.events).filter((a) => a.targetInstanceId === r.vault)).toEqual([]);
    // No longer stunned, it activates against the player in hero form: an attack on the hero.
    expect(attacks(r.events)).toEqual([expect.objectContaining({ targetInstanceId: r.hero(P1) })]);
    expect(r.damageOf(r.vault)).toBe(0);
    expect(r.damageOf(r.hero(P1))).toBe(4);
    expect(schemes(r.events)).toEqual([]);
  });

  it("no vault in play: no attack is made, and the villain activates instead", () => {
    const r = play({ vault: false });
    expect(attacks(r.events)).toEqual([expect.objectContaining({ targetInstanceId: r.hero(P1) })]);
    expect(r.damageOf(r.hero(P1))).toBe(4);
  });
});
