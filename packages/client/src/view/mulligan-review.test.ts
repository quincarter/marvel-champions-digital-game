import { WAVE1_DEPS, wave1Scenario } from "@mc/cards";
import { applyCommand, createGame, type GameEvent, type GameState, type InstanceId, type PlayerId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { CONTINUE_ARM_MS, continueArmed, mulliganReviewOf } from "./mulligan-review.js";

/** A solo game at its mulligan, and the events of answering it with the first `swapped` cards of the hand. */
function mulligan(deck: string, swapped: number) {
  const created = createGame(wave1Scenario("rhino", { players: [{ starterDeckId: deck }], seed: 11 }), WAVE1_DEPS);
  if (!created.ok) throw new Error(created.error.message);
  const choice = created.state.pendingChoice!;
  const selectedOptionIds = choice.options.slice(0, swapped).map((option) => option.optionId);
  const result = applyCommand(
    created.state,
    { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds },
    WAVE1_DEPS,
  );
  if (!result.ok) throw new Error(result.error.message);
  const handOf = (game: GameState): readonly InstanceId[] => game.players[0]!.hand;
  const answered = { choiceId: choice.choiceId, playerId: choice.playerId as PlayerId, version: 0 };
  return { answered, before: handOf(created.state), after: handOf(result.state), events: result.events };
}

describe("the wait after a mulligan (#1827)", () => {
  it("names the cards drawn in place of the ones let go of, one drawn straight back too", () => {
    const { answered, before, after, events } = mulligan("core-spider-man-justice", 2);
    const review = mulliganReviewOf(answered, after, [events]);
    expect(review?.drawn).toHaveLength(2);
    expect(review?.drawn).toEqual(after.filter((id) => !before.slice(2).includes(id)));
  });

  it("is skipped when the hand was kept, though a Setup ability then adds a card (Captain America)", () => {
    const { answered, before, after, events } = mulligan("cap-leadership", 0);
    expect(after.length, "the Shield came to hand").toBe(before.length + 1);
    expect(mulliganReviewOf(answered, after, [events])).toBeNull();
  });

  it("does not count the Setup ability's card among the new ones", () => {
    const { answered, before, after, events } = mulligan("cap-leadership", 1);
    expect(after.length).toBe(before.length + 1);
    expect(mulliganReviewOf(answered, after, [events])?.drawn).toHaveLength(1);
  });

  it("reads the mulligan's command among later ones, and asks for nothing where none holds it", () => {
    const { answered, after, events } = mulligan("core-spider-man-justice", 1);
    const other: readonly GameEvent[] = [];
    expect(mulliganReviewOf(answered, after, [events, other])?.drawn).toHaveLength(1);
    expect(mulliganReviewOf(answered, after, [other])).toBeNull();
  });

  it("takes no press until Continue has been up a moment", () => {
    expect(continueArmed(null, 10_000)).toBe(false);
    expect(continueArmed(1000, 1000 + CONTINUE_ARM_MS - 1)).toBe(false);
    expect(continueArmed(1000, 1000 + CONTINUE_ARM_MS)).toBe(true);
  });
});
