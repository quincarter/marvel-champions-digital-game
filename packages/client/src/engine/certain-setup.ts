/**
 * What the Briefing tells is on the scenario's side once a game's setup is over. The setup is played to its end many
 * times, from different seeds with random legal answers, and a card is told only if it lay there every time and no
 * choice of any of those games ever offered it. That is a sample, not a proof: a card that only a rare line of answers
 * removes, without ever offering it, can still be told. And of same-named cards that vary (which Holding Cell lies on top)
 * none is told, though one is always there.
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

/** Numbers in [0, 1) that follow from the seed alone (mulberry32). */
function randomFrom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random number of random options, within what the choice allows. */
function answer(choice: PendingChoice, random: () => number): readonly string[] {
  const ids = choice.options.map((option) => option.optionId);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
  }
  const most = Math.min(choice.maxSelections, ids.length);
  return ids.slice(0, choice.minSelections + Math.floor(random() * (most - choice.minSelections + 1)));
}

/** A random answer the rules refuse (picks that do not go together) is drawn again this often. */
const REDRAWS = 8;

/**
 * The game one seed leaves at the end of setup, before the first turn. `offered` collects the cards any of its choices
 * held out as an option.
 */
export function setUpGame(config: SessionConfig, seed: number, offered?: Set<CardId>): GameState {
  const { state: dealt, deps } = freshGame({ ...config, seed });
  const random = randomFrom(seed);
  let state = dealt;
  for (let step = 0; step < 200 && state.step.phase === "setup" && !state.outcome; step++) {
    const choice = state.pendingChoice;
    if (!choice) break;
    for (const { ref } of choice.options) {
      const cardId = ref.kind === "card" ? state.instances[ref.instanceId]?.cardId : undefined;
      if (cardId) offered?.add(cardId);
    }
    const resolve = (selectedOptionIds: readonly string[]) =>
      applyCommand(
        state,
        { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds },
        deps,
      );
    let result = resolve(answer(choice, random));
    for (let again = 0; !result.ok && again < REDRAWS; again++) result = resolve(answer(choice, random));
    if (!result.ok) result = resolve(choice.options.map((option) => option.optionId).slice(0, choice.minSelections));
    if (!result.ok) break;
    state = result.state;
  }
  if (state.step.phase === "setup" && !state.outcome) throw new Error(`setup did not finish (${state.step.kind})`);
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

export interface SampleBudget {
  /** Games played however long they take. */
  readonly least: number;
  readonly most: number;
  /** No further game starts past this. */
  readonly milliseconds: number;
  readonly now: () => number;
}

/** The sample grows as far as the device allows in a second. A heavy issue's least can take a slow phone longer. */
const BUDGET: SampleBudget = { least: 8, most: 64, milliseconds: 900, now: () => performance.now() };

/**
 * The cards in play at the end of every sampled setup that no setup choice offered, in the order the first game laid
 * them. A main scheme is kept though offered: a choice can place threat on it, but it does not leave. A game lost during
 * setup is never played, so it says nothing about the start of play.
 */
export function certainSetupCards(config: SessionConfig, budget: SampleBudget = BUDGET): readonly SetupCard[] {
  const started = budget.now();
  const offered = new Set<CardId>();
  const mainSchemes = new Set<CardId>();
  let certain: SetupCard[] | null = null;
  for (let sample = 0; sample < budget.most; sample++) {
    if (sample >= budget.least && budget.now() - started >= budget.milliseconds) break;
    const state = setUpGame(config, 11 + sample * 104729, offered);
    if (state.outcome) continue;
    for (const scheme of [state.mainScheme, ...(state.extraMainSchemes ?? [])]) {
      const cardId = state.instances[scheme.instanceId]?.cardId;
      if (cardId) mainSchemes.add(cardId);
    }
    const here = setupCardsOf(state);
    const keys = new Set(here.map(setupCardKey));
    certain = (certain ?? [...new Map(here.map((card) => [setupCardKey(card), card])).values()]).filter(
      (card) => keys.has(setupCardKey(card)) && (mainSchemes.has(card.cardId) || !offered.has(card.cardId)),
    );
    if (certain.length === 0) break;
  }
  return certain ?? [];
}
