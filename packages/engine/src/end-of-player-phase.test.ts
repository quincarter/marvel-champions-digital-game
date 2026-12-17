/**
 * docs/phase7-wave11-hero-packs.md H3.9: "until the end of the player phase" (`LastingUntil endOfPlayerPhase`), the
 * duration of Take a Stand (62015: "After your hero defends, each ally you control gets +1 THW and +1 ATK until the
 * end of the player phase"), which mostly resolves in the villain phase. Synthetic cards only.
 *
 * Sources: RRG 1.8 "Lasting Effects" (p. 26): a lasting effect "expires as soon as the timing point specified by its
 * duration is reached"; "Player Phase" (p. 34) names the end of the player phase. Made in the player phase it ends with
 * that phase. Made outside one (the villain phase, or a "when the player phase ends" ability, whose step is already the
 * villain phase's) it lasts through the next player phase: FFG's answer on Take a Stand (Alex, FFG, December 2026,
 * issue #970), which calls p. 26's "can only be initiated during that time period" outdated. "Until the end of the
 * phase" is the control: made in the villain phase, it ends with the villain phase.
 */

import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay, startSession } from "./engine.js";
import { characterStat, mustPlayer } from "./query.js";
import { lastingPeriodClosed } from "./resolve/target-validity.js";
import type { EffectSpec, LastingUntil, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubEvent, stubSupport } from "./testing/fixtures.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay, playFree } from "./testing/wave3.js";
import { giveCard } from "./testing/scenario.js";
import { runCommandsPicking } from "./testing/drive.js";

const def = (definition: AbilityDefinition) => definition;
const yourHero: TargetRef = { kind: "identityOf", player: { kind: "controller" } };
const plusOne = (stat: "atk" | "thw", until: LastingUntil): EffectSpec => ({
  kind: "modifyStatUntil",
  stat,
  amount: { kind: "const", value: 1 },
  target: yourHero,
  until,
});

/** "Your hero gets +1 ATK until the end of the player phase" and "+1 THW until the end of the phase", in the player phase. */
const RALLY_ABILITY = stubAbility(
  "rally.action",
  def({ trigger: { kind: "action" }, effects: [plusOne("atk", "endOfPlayerPhase"), plusOne("thw", "endOfPhase")] }),
);
const RALLY = stubEvent({ id: "rally", cost: 0, abilities: [RALLY_ABILITY.ref] });
/** The same two, made as the villain phase begins (a forced interrupt, standing in for a response to a defense). */
const DAWN_ABILITY = stubAbility(
  "dawn.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: { on: "phaseBeginning", eventIs: { phase: "villain" } } },
    effects: [plusOne("atk", "endOfPlayerPhase"), plusOne("thw", "endOfPhase")],
  }),
);
const DAWN = stubSupport({ id: "dawn", cost: 0, abilities: [DAWN_ABILITY.ref] });
/** "The villain cannot take damage until the end of the player phase" (the `applyRuleUntil` route). */
const WARD_ABILITY = stubAbility(
  "ward.action",
  def({
    trigger: { kind: "action" },
    effects: [
      {
        kind: "applyRuleUntil",
        rule: { kind: "cannotTakeDamage", target: { categories: ["villain"] } },
        until: "endOfPlayerPhase",
      },
    ],
  }),
);
const WARD = stubEvent({ id: "ward", cost: 0, abilities: [WARD_ABILITY.ref] });

/** "+1 ATK until the end of the player phase", made as the player phase ends ("when the player phase ends"). */
const DUSK_ABILITY = stubAbility(
  "dusk.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: { on: "phaseEnding", eventIs: { phase: "player" } } },
    effects: [plusOne("atk", "endOfPlayerPhase")],
  }),
);
const DUSK = stubSupport({ id: "dusk", cost: 0, abilities: [DUSK_ABILITY.ref] });

/** A rule and a blanked text box "until the end of the player phase", made as the villain phase begins. */
const VIGIL_ABILITY = stubAbility(
  "vigil.interrupt",
  def({
    trigger: { kind: "interrupt", forced: true, on: { on: "phaseBeginning", eventIs: { phase: "villain" } } },
    effects: [
      {
        kind: "applyRuleUntil",
        rule: { kind: "cannotTakeDamage", target: { categories: ["villain"] } },
        until: "endOfPlayerPhase",
      },
      { kind: "blankTextBox", target: yourHero, until: "endOfPlayerPhase" },
    ],
  }),
);
const VIGIL = stubSupport({ id: "vigil", cost: 0, abilities: [VIGIL_ABILITY.ref] });

const deps = depsOf(RALLY_ABILITY, DAWN_ABILITY, WARD_ABILITY, DUSK_ABILITY, VIGIL_ABILITY);
const start = (): GameState =>
  gameAtFirstTurn({
    cards: [RALLY, DAWN, WARD, DUSK, VIGIL],
    deps,
    deck: [RALLY.id, DAWN.id, WARD.id, DUSK.id, VIGIL.id],
  });
/** The bonus on the identity's stat (the identity starts in alter-ego form, which reads its printed stats as 0). */
const BASE = { atk: 0, thw: 0 };
const heroStat = (state: GameState, stat: "atk" | "thw") =>
  (characterStat(state, mustPlayer(state, P1).identity.instanceId, stat, deps) ?? 0) - BASE[stat];
const endTurn: readonly Command[] = [{ type: "endTurn", playerId: P1 }];

/** Ends the turn and runs to the next player phase's first turn; the log replays to the same state. */
function endRound(state: GameState) {
  const driven = driveSession(startSession(state), deps, endTurn);
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  expect(driven.session.state.step).toMatchObject({ phase: "player", kind: "turn", activePlayerId: P1 });
  return { state: driven.session.state, events: driven.events };
}

describe("H3.9 'until the end of the player phase'", () => {
  it("made in the player phase, it ends as that phase ends, with 'until the end of the phase'", () => {
    const game = playFree(start(), deps, RALLY.id).state;
    expect([heroStat(game, "atk"), heroStat(game, "thw")]).toEqual([1, 1]);
    expect(game.lastingEffects.map((e) => e.duration.kind).sort()).toEqual(["endOfPhase", "endOfPlayerPhase"]);
    const { state, events } = endRound(game);
    expect([heroStat(state, "atk"), heroStat(state, "thw")]).toEqual([0, 0]);
    expect(state.lastingEffects).toEqual([]);
    // Both ended as the player phase ended: ahead of the villain phase's step one (its threat) in the log.
    const ended = events.findIndex((e) => e.type === "lastingEffectEnded");
    const villain = events.findIndex((e) => e.type === "threatPlaced");
    expect(ended).toBeGreaterThanOrEqual(0);
    expect(ended).toBeLessThan(villain);
  });

  it("made in the villain phase, it lasts through the next player phase (FFG, #970); 'until the end of the phase' ends with the villain phase", () => {
    const game = playerCardIntoPlay(start(), DAWN.id).state;
    expect(heroStat(game, "atk")).toBe(0);
    const { state: next, events } = endRound(game);
    // Only the phase-long THW bonus ended, with the villain phase; the ATK bonus is still on in the next player phase.
    expect(events.filter((e) => e.type === "lastingEffectEnded")).toHaveLength(1);
    expect([heroStat(next, "atk"), heroStat(next, "thw")]).toEqual([1, 0]);
    expect(next.lastingEffects.map((e) => e.duration.kind)).toEqual(["endOfPlayerPhase"]);
    // It ends as that player phase ends. The interrupt makes a new one as the next villain phase begins.
    const after = endRound(next);
    expect(after.events.filter((e) => e.type === "lastingEffectEnded")).toHaveLength(2);
    expect(after.state.lastingEffects).toHaveLength(1);
  });

  it("a rule with this duration ends with the player phase too", () => {
    const game = playFree(start(), deps, WARD.id).state;
    expect(game.lastingEffects).toHaveLength(1);
    expect(game.lastingEffects[0]).toMatchObject({ kind: "ruleGrant", duration: { kind: "endOfPlayerPhase" } });
    expect(endRound(game).state.lastingEffects).toEqual([]);
  });

  it("a rule and a blanked text box made in the villain phase last through the next player phase too", () => {
    const game = playerCardIntoPlay(start(), VIGIL.id).state;
    const next = endRound(game).state;
    expect(next.lastingEffects.map((e) => [e.kind, e.duration.kind])).toEqual([
      ["ruleGrant", "endOfPlayerPhase"],
      ["blankTextBox", "endOfPlayerPhase"],
    ]);
  });

  it("made by a 'when the player phase ends' ability, it lasts through the next player phase: that step is outside the phase", () => {
    const game = playerCardIntoPlay(start(), DUSK.id).state;
    const next = endRound(game).state;
    expect(heroStat(next, "atk")).toBe(1);
    expect(next.lastingEffects.map((e) => e.duration.kind)).toEqual(["endOfPlayerPhase"]);
  });
});

/**
 * #970: an optional ability a player initiates whose whole effect lasts "until the end of the player phase" is offered
 * outside a player phase too, since it lasts through the next one (FFG, December 2026). Only "until the end of the turn"
 * outside a turn still makes nothing, so an ability made only of that is not initiated; one with another part, and a
 * forced ability, are.
 */
describe("#970 an ability made only of lasting effects whose period is not in progress", () => {
  const response = (effects: readonly EffectSpec[], forced = false): AbilityDefinition => ({
    trigger: { kind: "response", forced, on: { on: "phaseBeginning", eventIs: { phase: "villain" } } },
    effects,
  });
  const villainStep = (state: GameState): GameState => ({
    ...state,
    step: { ...state.step, phase: "villain" } as never,
  });

  it("'until the end of the player phase' is open in both phases; 'until the end of the turn' only in a turn", () => {
    const game = start();
    const onlyPlayerPhase = response([plusOne("atk", "endOfPlayerPhase"), plusOne("thw", "endOfPlayerPhase")]);
    expect(lastingPeriodClosed(game, onlyPlayerPhase)).toBeNull();
    expect(lastingPeriodClosed(villainStep(game), onlyPlayerPhase)).toBeNull();
    expect(lastingPeriodClosed(game, response([plusOne("atk", "endOfTurn")]))).toBeNull();
    expect(lastingPeriodClosed(villainStep(game), response([plusOne("atk", "endOfTurn")]))).toBe("endOfTurn");
  });

  it("stays open with a part of its own, or when forced", () => {
    const villain = villainStep(start());
    const mixed = response([plusOne("atk", "endOfTurn"), plusOne("thw", "endOfPhase")]);
    expect(lastingPeriodClosed(villain, mixed)).toBeNull();
    expect(lastingPeriodClosed(villain, response([plusOne("atk", "endOfTurn")], true))).toBeNull();
  });
});

/**
 * #970: a hand event made only of an "until the end of the player phase" bonus is offered and played in the villain
 * phase (FFG, December 2026: Take a Stand "will be played during the villain phase"), and what answers an event being
 * played answers it. One made only of "until the end of the turn" is not, nor is anything answering it: RRG 1.8
 * "Initiating Abilities" (p. 24) step 2, "can the card be played, or the ability initiated, at this time?"; older FFG
 * rulings agree that an ability that cannot change the game state cannot be initiated (Flow Like Water).
 */
describe("#970 a hand event made only of a lasting effect, in the villain phase", () => {
  const atVillainPhase = (effects: readonly EffectSpec[]) =>
    def({
      trigger: { kind: "response", forced: false, on: { on: "phaseBeginning", eventIs: { phase: "villain" } } },
      effects,
    });
  const STAND = stubAbility("stand.response", atVillainPhase([plusOne("atk", "endOfPlayerPhase")]));
  const BRACE = stubAbility("brace.response", atVillainPhase([plusOne("atk", "endOfTurn")]));
  const WATCH = stubAbility(
    "watch.response",
    def({
      trigger: { kind: "response", forced: true, on: { on: "cardPlayed", playerIs: "controller" } },
      effects: [plusOne("thw", "endOfRound")],
    }),
  );
  const STAND_CARD = stubEvent({ id: "stand", cost: 0, abilities: [STAND.ref] });
  const BRACE_CARD = stubEvent({ id: "brace", cost: 0, abilities: [BRACE.ref] });
  const WATCHER = stubSupport({ id: "watcher", cost: 0, abilities: [WATCH.ref] });
  const handDeps = depsOf(STAND, BRACE, WATCH);

  /** Ends the turn with `card` in hand and the watcher in play; takes every optional ability offered. */
  function run(card: typeof STAND_CARD) {
    const cards = [STAND_CARD, BRACE_CARD, WATCHER];
    let state = gameAtFirstTurn({
      cards,
      deps: handDeps,
      deck: [...cards.map((c) => c.id), ...cards.map((c) => c.id)],
    });
    state = playerCardIntoPlay(state, WATCHER.id).state;
    const given = giveCard(state, P1, card.id);
    const offered: string[] = [];
    const pick = (s: GameState): readonly string[] => {
      const choice = s.pendingChoice!;
      const ids = choice.options.map((o) => o.optionId as string);
      if (choice.prompt.kind === "chooseTriggers") offered.push(...ids);
      const take = ids.find((i) => i.includes(".response"));
      return take ? [take] : ids.slice(0, Math.max(1, choice.minSelections));
    };
    const { events } = runCommandsPicking(given.state, handDeps, pick, { type: "endTurn", playerId: P1 });
    return { id: given.id, offered, events };
  }

  it("'until the end of the player phase': offered, played, and the watcher answers it", () => {
    const { offered, events } = run(STAND_CARD);
    expect(offered.some((o) => o.includes("stand.response"))).toBe(true);
    expect(events.some((e) => e.type === "cardPlayed")).toBe(true);
    expect(JSON.stringify(events)).toContain("watch.response");
  });

  it("'until the end of the turn': not offered, stays unplayed, and no 'after you play' response fires", () => {
    const { offered, events } = run(BRACE_CARD);
    expect(offered.some((o) => o.includes("brace.response"))).toBe(false);
    expect(events.some((e) => e.type === "cardPlayed")).toBe(false);
    expect(JSON.stringify(events)).not.toContain("watch.response");
  });
});
