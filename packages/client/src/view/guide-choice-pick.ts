/**
 * The open question's option a lesson step recommends (`LessonChoicePick`), as the engine's own option id, which the
 * choice sheet stamps `GUIDE PICK` (`scenes/choice.ts#setGuidePick`). Null when the question on screen isn't the one
 * the step is about, so a stamp never lands on another question's option.
 */
import type { GameState } from "@mc/engine";
import { optionIsAbility, type LessonChoicePick } from "./lesson-model.js";

/** What the engine calls the answer that nobody defends (`declareDefender`). */
const NO_DEFENDER = "decline";

export function guideChoiceOptionId(game: GameState, pick: LessonChoicePick): string | null {
  const choice = game.pendingChoice;
  if (!choice) return null;
  const defending = choice.prompt.kind === "declareDefender";
  const option = choice.options.find(({ optionId, ref }) => {
    switch (pick.kind) {
      case "defender":
        return defending && ref.kind === "card" && game.instances[ref.instanceId]?.cardId === pick.code;
      case "noDefender":
        return defending && optionId === NO_DEFENDER;
      case "ability":
        return optionIsAbility(optionId, pick.abilityId);
      case "option":
        return choice.prompt.kind === "chooseOption" && optionId === pick.optionId;
    }
  });
  return option?.optionId ?? null;
}
