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
import { endTurn, firstLegal, identityOf, P1, patchInstance, runWith, settleUntil } from "./testing/harness.js";
import { conjure, DEPS, intoPlay, rhino } from "./testing/qa-bench.js";

const BACKFLIP = "01003";
const UNFLAPPABLE = "09020"; // "After you defend against an attack and take no damage"
const REDIRECTION_MASTERY = "64018"; // "After you exactly defend an attack"

/** Spider-Man (DEF 3) at the defend prompt of Rhino's attack with `atkBonus`, only what `stage` gives him in hand. */
function atDefendPrompt(atkBonus: number, stage: (state: GameState) => GameState): GameState {
  const start = rhino();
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

const answers = (state: GameState) =>
  codes(state, defenseWindowsAhead(state, DEPS, P1, state.villains[0]!.instanceId, option(state, identityOf(state))));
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

  it("the prompt's state is left as it was", () => {
    const state = atDefendPrompt(0, held);
    const before = JSON.stringify(state);
    savers(state);
    answers(state);
    expect(JSON.stringify(state)).toBe(before);
  });
});
