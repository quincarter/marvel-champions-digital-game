/**
 * Blackout (44053) and Tic-Tac-Toe (44057): "Spend 1 resource of any type". The type is picked first, so their payment
 * asks for that type alone, and the sheet offers only what can pay it (issue #1655).
 */
import {
  paymentOptionsPool,
  type ChoiceOption,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type PendingChoice,
} from "@mc/engine";
import { choiceSourceOf } from "./choice-source.js";
import { TIC_TAC_TOE } from "./grid-space-name.js";
import { spentHandCardOf } from "./spend-choice.js";

export type SpendType = "energy" | "mental" | "physical";
export const SPEND_TYPES: readonly SpendType[] = ["energy", "mental", "physical"];

const BLACKOUT = "44053";
const TYPED_SPENDERS: ReadonlySet<string> = new Set([BLACKOUT, TIC_TAC_TOE]);

/** The type one of these cards is asking to be paid, or null when this is not its payment. */
export function spendTypeOf(game: GameState, choice: PendingChoice): SpendType | null {
  // Covering what a resource ability's failed cost left owed (#1235) has the sheet's own words, which say why.
  return choice.prompt.kind === "spendResources" && choice.prompt.shortfall ? null : owedTypeOf(game, choice);
}

/** The card whose ability a cover is asked for: the asking frame settles the payment, and names the frame paid for. */
function shortOf(game: GameState, choice: PendingChoice): InstanceId | null {
  const asking = game.stack.find((frame) => frame.frameId === choice.frameId);
  if (asking?.kind !== "effects") return null;
  const settling = asking.effects.find((effect) => effect.kind === "settlePayment");
  const paidFor = game.stack.find((frame) => frame.frameId === settling?.coverage?.frameId);
  return paidFor?.kind === "effects" ? paidFor.selfInstanceId : null;
}

function owedTypeOf(game: GameState, choice: PendingChoice): SpendType | null {
  const { prompt } = choice;
  if (prompt.kind !== "spendResources" || prompt.formChangeCost) return null;
  const source = prompt.shortfall ? shortOf(game, choice) : choiceSourceOf(game, choice)?.instanceId;
  if (!source || !TYPED_SPENDERS.has(game.instances[source]?.cardId ?? "")) return null;
  return SPEND_TYPES.find((type) => (prompt.requirement[type] ?? 0) > 0) ?? null;
}

/**
 * Such a card's payment, with only the cards that can pay the type picked: that type, a wild, or an ability that
 * generates either. The engine offers every card, as a payment may hold more than it needs. Anything it will not price
 * alone stays, and so does the whole list if nothing would be left.
 */
export function payableForType(game: GameState, choice: PendingChoice, deps: EngineDeps): PendingChoice {
  const asked = owedTypeOf(game, choice);
  if (!asked) return choice;
  const pays = (option: ChoiceOption): boolean => {
    const pool = paymentOptionsPool(game, deps, choice.playerId, [option.optionId], null);
    return pool === null || pool.wild > 0 || pool[asked] > 0;
  };
  // A card with several ways to spend it (Organizational Support, 50014, by exhausting others) stays whole when any of
  // them pays: the sheet draws those ways under the card's plain option (`shownSpendChoice`).
  const cards = new Set(choice.options.filter(pays).map((option) => spentHandCardOf(option.optionId)));
  const options = choice.options.filter((option) => {
    const card = spentHandCardOf(option.optionId);
    return card === null ? pays(option) : cards.has(card);
  });
  if (options.length === 0 || options.length === choice.options.length) return choice;
  return {
    ...choice,
    options,
    minSelections: Math.min(choice.minSelections, options.length),
    maxSelections: Math.min(choice.maxSelections, options.length),
  };
}
