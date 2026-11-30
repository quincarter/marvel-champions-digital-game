/**
 * `enemyAttack.heroOnly`: "X attacks your hero" / "each minion attacks the hero it is engaged with" (Masters of Mayhem,
 * Hail Hydra!, Swarm Attack, Titania's Fury, Tail Sweep; issue #1088). RRG 1.8 "Form, Change Form" (p. 21): "While a
 * player is in alter-ego form, card abilities that interact with their hero do not interact with their identity." So no
 * attack is made against a player in alter-ego form: nothing is spent (a stun stays), the player is not attacked, the
 * bind's `made` stays unset, and the enemy is not offered for ordering. Without `heroOnly` ("X attacks you"), an
 * alter-ego is attacked as before.
 */

import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay, startSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { mustPlayer } from "./query.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubEvent, stubMinion, stubTreachery } from "./testing/fixtures.js";
import { defaultPick, giveCard } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, minionEngagedWith, P1, P2 } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const notInSlot = (slot: string) =>
  ({
    kind: "where",
    predicate: {
      kind: "not",
      of: { kind: "refMatches", ref: { kind: "identityOf", player: { kind: "scoped" } }, query: { inSlot: slot } },
    },
  }) as const;
/**
 * "Action: Each minion engaged with a player attacks [that hero | that player]. Each player who was not attacked this
 * way draws 1 card. If no attacks were made this way, you draw 3 cards."
 */
const muster = (id: string, heroOnly: boolean) =>
  stubAbility(
    `${id}.action`,
    def({
      trigger: { kind: "action" },
      effects: [
        {
          kind: "enemyAttack",
          enemies: { kind: "each", query: { categories: ["minion"], engagedWith: "any" } },
          bind: "m",
          ...(heroOnly ? { heroOnly: true as const } : {}),
        },
        {
          kind: "forEachPlayer",
          players: notInSlot("m.attackedPlayers"),
          effects: [{ kind: "draw", player: { kind: "scoped" }, amount: { kind: "const", value: 1 } }],
        },
        {
          kind: "if",
          condition: { kind: "not", of: { kind: "varAtLeast", name: "m.made", amount: 1 } },
          then: [{ kind: "draw", player: { kind: "controller" }, amount: { kind: "const", value: 3 } }],
        },
      ],
    }),
  );
const HERO_ONLY = muster("heroOnly", true);
const ANY_FORM = muster("anyForm", false);
const HERO_ONLY_CARD = stubEvent({ id: "heroOnly", cost: 0, abilities: [HERO_ONLY.ref] });
const ANY_FORM_CARD = stubEvent({ id: "anyForm", cost: 0, abilities: [ANY_FORM.ref] });
const GRUNT = stubMinion({ id: "grunt", atk: 1, sch: 1, hp: 5, boostIcons: 0 });
const BLANK = stubTreachery({ id: "blank", boostIcons: 0 });
const deps = depsOf(HERO_ONLY, ANY_FORM);

type Form = "hero" | "alterEgo";
function start(forms: readonly [Form, Form]): GameState {
  const base = gameAtFirstTurn({
    cards: [HERO_ONLY_CARD, ANY_FORM_CARD, GRUNT, BLANK],
    deps,
    deck: [HERO_ONLY_CARD.id, ANY_FORM_CARD.id],
    players: 2,
    encounter: [...copiesOf(GRUNT.id, 3), ...copiesOf(BLANK.id, 20)],
  });
  return {
    ...base,
    players: base.players.map((p, i) => ({ ...p, identity: { ...p.identity, form: forms[i]! } })),
  };
}
/** A grunt engaged with each of `players`, in order. */
function engaged(state: GameState, ...players: readonly PlayerId[]): { state: GameState; grunts: InstanceId[] } {
  const grunts: InstanceId[] = [];
  let current = state;
  for (const player of players) {
    const next = minionEngagedWith(current, GRUNT.id, player);
    current = next.state;
    grunts.push(next.id);
  }
  return { state: current, grunts };
}
const handSize = (state: GameState, player: PlayerId) => mustPlayer(state, player).hand.length;
const attacksBy = (events: readonly GameEvent[], enemy: InstanceId) =>
  events.filter((e) => e.type === "attackResolved" && e.enemyInstanceId === enemy).length;

function play(state: GameState, card: string) {
  const given = giveCard(state, P1, card as never);
  const commands: Command[] = [
    { type: "playCard", playerId: P1, cardInstanceId: given.id, payment: [], attachToInstanceId: null },
  ];
  const prompts: string[][] = [];
  const pick = (s: GameState): readonly string[] => {
    if (s.pendingChoice?.prompt.kind === "orderEnemies") prompts.push(s.pendingChoice.options.map((o) => o.optionId));
    return defaultPick(s);
  };
  const driven = driveSession(startSession(given.state), deps, commands, pick);
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return { before: given.state, after: driven.session.state, events: driven.events, prompts };
}

describe("enemyAttack.heroOnly (RRG 1.8 'Form, Change Form', p. 21; #1088)", () => {
  it("without heroOnly ('attacks you'), a minion engaged with an alter-ego attacks it", () => {
    const { state, grunts } = engaged(start(["alterEgo", "hero"]), P1);
    const { events, before, after } = play(state, ANY_FORM_CARD.id);
    expect(attacksBy(events, grunts[0]!)).toBe(1);
    // P1 was attacked (no draw 1), an attack was made (no draw 3); P1's hand lost the played event.
    expect(handSize(after, P1)).toBe(handSize(before, P1) - 1);
  });

  it("heroOnly, alter-ego: no attack, P1 counts as not attacked, `made` stays unset, a stun is not spent", () => {
    const base = engaged(start(["alterEgo", "hero"]), P1);
    const grunt = base.grunts[0]!;
    const state: GameState = {
      ...base.state,
      instances: {
        ...base.state.instances,
        [grunt]: { ...base.state.instances[grunt]!, statuses: { stunned: 1, confused: 0, tough: 0 } },
      },
    };
    const { events, before, after } = play(state, HERO_ONLY_CARD.id);
    expect(attacksBy(events, grunt)).toBe(0);
    expect(after.instances[grunt]!.statuses.stunned).toBe(1);
    expect(events.some((e) => e.type === "statusRemoved")).toBe(false);
    // P1 draws 1 (not attacked) and 3 (no attack made); P2, with no minion, draws 1.
    expect(handSize(after, P1)).toBe(handSize(before, P1) - 1 + 1 + 3);
    expect(handSize(after, P2)).toBe(handSize(before, P2) + 1);
  });

  it("heroOnly, two minions on an alter-ego: no 'order the attacks' prompt for attacks that cannot happen", () => {
    const { state, grunts } = engaged(start(["alterEgo", "hero"]), P1, P1);
    const { events, prompts } = play(state, HERO_ONLY_CARD.id);
    expect(prompts).toEqual([]);
    expect(grunts.map((g) => attacksBy(events, g))).toEqual([0, 0]);
  });

  it("heroOnly, mixed forms: only the minions engaged with a hero are ordered and attack", () => {
    // P1 in alter-ego with one minion; P2 in hero form with two.
    const { state, grunts } = engaged(start(["alterEgo", "hero"]), P1, P2, P2);
    const [onAlterEgo, onHeroA, onHeroB] = grunts as [InstanceId, InstanceId, InstanceId];
    const { events, prompts, before, after } = play(state, HERO_ONLY_CARD.id);
    expect(prompts).toHaveLength(1);
    expect([...prompts[0]!].sort()).toEqual([onHeroA, onHeroB].sort());
    expect([onAlterEgo, onHeroA, onHeroB].map((g) => attacksBy(events, g))).toEqual([0, 1, 1]);
    // Attacks were made (no draw 3); P1 was not attacked (draw 1), P2 was (no draw).
    expect(handSize(after, P1)).toBe(handSize(before, P1) - 1 + 1);
    expect(handSize(after, P2)).toBe(handSize(before, P2));
  });

  it("heroOnly, mixed forms with one minion each: no prompt, one attack, against the hero", () => {
    const { state, grunts } = engaged(start(["alterEgo", "hero"]), P1, P2);
    const [onAlterEgo, onHero] = grunts as [InstanceId, InstanceId];
    const { events, prompts } = play(state, HERO_ONLY_CARD.id);
    expect(prompts).toEqual([]);
    expect(attacksBy(events, onAlterEgo)).toBe(0);
    expect(attacksBy(events, onHero)).toBe(1);
  });
});
