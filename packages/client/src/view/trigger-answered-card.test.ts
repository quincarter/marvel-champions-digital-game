/** Issue #1655 §4.4: three cards spent together offered "Mister Fantastic" three times (community pack Flexibility). */
import { describe, expect, test } from "vitest";
import { createGame, type ChoiceOption, type GameState, type InstanceId, type PendingChoice } from "@mc/engine";
import { coreScenario, WAVE11_DEPS } from "@mc/cards";
import { answeredCardNamesOf } from "./trigger-answered-card.js";
import { interruptActionLabel } from "./villain-walkthrough.js";

const ABILITY = "test.flexibility";

/** A game whose hero's one ability answers each of `spent` being spent, as the engine's window frame records it. */
function windowOver(codes: readonly string[]): { state: GameState; choice: PendingChoice } {
  const created = createGame(
    coreScenario("rhino", { players: [{ starterDeckId: "core-spider-man-justice" }], seed: 1 }),
    {
      ...WAVE11_DEPS,
    },
  );
  if (!created.ok) throw new Error(created.error.message);
  const player = created.state.players[0]!;
  const hero = player.identity.instanceId;
  const cards = [...player.hand, ...player.deck].slice(0, codes.length);
  const instances = { ...created.state.instances };
  cards.forEach((id, i) => (instances[id] = { ...instances[id]!, cardId: codes[i] as never, faceup: true }));
  const event = (instanceId: InstanceId) =>
    ({ kind: "cardSpentFromHand", instanceId, playerId: player.playerId }) as never;
  const last = codes.length - 1;
  const pending = cards.map((id, index) => ({
    instanceId: hero,
    abilityId: ABILITY,
    ...(index < last ? { sharedEvent: { index, event: event(id) } } : {}),
  }));
  const options = cards.map((_, index) => ({
    optionId: `${hero}:${ABILITY}${index < last ? `@${index}` : ""}`,
    label: "Spider-Man",
    ref: { kind: "ability", instanceId: hero, abilityId: ABILITY },
  })) as unknown as ChoiceOption[];
  const choice = {
    choiceId: "c",
    playerId: player.playerId,
    prompt: { kind: "chooseTriggers", timing: "response", event: event(cards[last]!) },
    options,
    frameId: "w",
    minSelections: 0,
    maxSelections: options.length,
  } as unknown as PendingChoice;
  const frame = { kind: "window", frameId: "w", event: event(cards[last]!), pending };
  return {
    state: { ...created.state, instances, stack: [frame as never], pendingChoice: choice },
    choice,
  };
}

describe("answeredCardNamesOf", () => {
  test("each option names the card it answers, the window's own condition included", () => {
    const { state, choice } = windowOver(["01088", "01089", "01090"]);
    expect([...answeredCardNamesOf(state, choice).values()]).toEqual(["Energy", "Genius", "Strength"]);
    expect(
      interruptActionLabel(state, {
        optionId: choice.options[1]!.optionId,
        instanceId: state.players[0]!.identity.instanceId,
        abilityId: ABILITY as never,
      }),
    ).toMatch(/ · Genius$/);
  });

  test("two copies of one card are numbered", () => {
    const { state, choice } = windowOver(["01088", "01088", "01090"]);
    expect([...answeredCardNamesOf(state, choice).values()]).toEqual(["Energy (1)", "Energy (2)", "Strength"]);
  });

  test("an option that stands alone, or a window the frame no longer holds, names nothing", () => {
    const alone = windowOver(["01088"]);
    expect(answeredCardNamesOf(alone.state, alone.choice).size).toBe(0);
    const { state, choice } = windowOver(["01088", "01089"]);
    expect(answeredCardNamesOf({ ...state, stack: [] }, choice).size).toBe(0);
  });
});
