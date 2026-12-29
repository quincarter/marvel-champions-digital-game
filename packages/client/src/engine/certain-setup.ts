/**
 * What is certainly on the scenario's side once a game's setup is over: the setup is played to its end from several
 * seeds, answering its choices differently each time, and only what lies there every time is kept. So nothing a random
 * draw or a player's pick could change is ever told ahead, and the seed the game will be dealt from does not matter.
 */
import type { CardId } from "@mc/content";
import { applyCommand, type GameState, type InstanceId, type PendingChoice } from "@mc/engine";
import type { CardFace } from "../art/art-source.js";
import { faceOf } from "../view/board-model.js";
import { isSetupCardType } from "../view/setup-cards.js";
import type { SessionConfig } from "./host.js";
import { freshGame } from "./session-core.js";

/** A card as it lies when setup ends: a main scheme's stage, or a card's face. */
export interface SetupCard {
  readonly cardId: CardId;
  readonly face: CardFace;
}

export const setupCardKey = ({ cardId, face }: SetupCard): string => `${cardId} ${JSON.stringify(face)}`;

/** The seeds sampled: eight of them leave a one-in-two draw alike in all of them once in 128 setups or so. */
export const SAMPLED_SEEDS: readonly number[] = [11, 2027, 40961, 77003, 131071, 524287, 999983, 1618033];

/** A choice answered one way: the fewest options from the front, the fewest from the back, or as many as allowed. */
function answer(choice: PendingChoice, way: number): readonly string[] {
  const ids = choice.options.map((option) => option.optionId);
  if (way % 3 === 0) return ids.slice(0, choice.minSelections);
  if (way % 3 === 1) return ids.reverse().slice(0, choice.minSelections);
  return ids.reverse().slice(0, choice.maxSelections);
}

/** The game one seed and one way of answering leave at the end of setup, before the first turn. */
export function setUpGame(config: SessionConfig, seed: number, way: number): GameState {
  const { state: dealt, deps } = freshGame({ ...config, seed });
  let state = dealt;
  for (let step = 0; step < 200 && state.step.phase === "setup" && !state.outcome; step++) {
    const choice = state.pendingChoice;
    if (!choice) break;
    const resolve = (selectedOptionIds: readonly string[]) =>
      applyCommand(
        state,
        { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds },
        deps,
      );
    let result = resolve(answer(choice, way));
    // An answer the rules refuse (a set of picks that does not go together) falls back to the plainest one.
    if (!result.ok) result = resolve(choice.options.map((option) => option.optionId).slice(0, choice.minSelections));
    if (!result.ok) break;
    state = result.state;
  }
  if (state.step.phase === "setup") throw new Error(`setup did not finish (${state.step.kind})`);
  return state;
}

/** The main schemes, then the schemes and environments of the villain's area. */
export function setupCardsOf(state: GameState): readonly SetupCard[] {
  const mains = [state.mainScheme, ...(state.extraMainSchemes ?? [])].map((scheme) => scheme.instanceId);
  const others = state.villainArea.filter((id) => !mains.includes(id));
  const found = (id: InstanceId): SetupCard[] => {
    const cardId = state.instances[id]?.cardId;
    const type = cardId ? state.cardPool[cardId]?.type : undefined;
    return cardId && isSetupCardType(type) ? [{ cardId, face: faceOf(state, id) }] : [];
  };
  return [...mains, ...others].flatMap(found);
}

/** The cards in play at the end of setup in every sampled game, in the order the first game laid them. */
export function certainSetupCards(config: SessionConfig): readonly SetupCard[] {
  let certain: SetupCard[] | null = null;
  for (const [way, seed] of SAMPLED_SEEDS.entries()) {
    const here = setupCardsOf(setUpGame(config, seed, way));
    if (certain === null) certain = [...new Map(here.map((card) => [setupCardKey(card), card])).values()];
    else {
      const keys = new Set(here.map(setupCardKey));
      certain = certain.filter((card) => keys.has(setupCardKey(card)));
    }
    if (certain.length === 0) break;
  }
  return certain ?? [];
}
