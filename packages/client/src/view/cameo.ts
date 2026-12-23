/**
 * Cameo's planned ally (issue #1655). Cameo (58031, Wonder Man) searches the collection at setup for an
 * identity-specific ally of an identity not in the game; the player may note in the deck which one they mean to bring
 * (`Deck.cameoAlly`). The deck builder sets it, Deck check and the Showcase show it beside the deck, and the game's
 * search marks it as the suggested ally. It is only a plan: the engine's search still decides what can be found.
 */
import type { AnyCard, CardId, Deck } from "@mc/content";
import { identityAlliesToPlan } from "@mc/engine";

export const CAMEO_CARD_ID = "58031";

/** Whether the deck holds Cameo, so there is an ally to plan. */
export const deckHoldsCameo = (deck: Pick<Deck, "cards">): boolean =>
  deck.cards.some((line) => (line.cardId as string) === CAMEO_CARD_ID && line.quantity > 0);

/** The allies the deck's Cameo could bring, in title order; none when the identity is not in the pool. */
export function cameoAllyChoices(identityCardId: CardId, cardsById: ReadonlyMap<string, AnyCard>): readonly AnyCard[] {
  let byIdentity = CHOICES.get(cardsById);
  if (!byIdentity) CHOICES.set(cardsById, (byIdentity = new Map()));
  let choices = byIdentity.get(identityCardId as string);
  if (!choices) {
    const identity = cardsById.get(identityCardId as string);
    choices = identity ? identityAlliesToPlan([...cardsById.values()], identity) : [];
    byIdentity.set(identityCardId as string, choices);
  }
  return choices;
}
/** By pool, then identity: a pool is never changed in place, and the picker asks on every draw. */
const CHOICES = new WeakMap<ReadonlyMap<string, AnyCard>, Map<string, readonly AnyCard[]>>();

/**
 * The planned ally to show, or null: none noted, no Cameo in the deck any more, or an ally this identity's Cameo cannot
 * bring (a pack since removed). Every screen reads the plan through this, never `deck.cameoAlly` itself.
 */
export function plannedCameoAlly(
  deck: Pick<Deck, "cards" | "identityCardId" | "cameoAlly">,
  cardsById: ReadonlyMap<string, AnyCard>,
): AnyCard | null {
  if (deck.cameoAlly === undefined || !deckHoldsCameo(deck)) return null;
  const card = cardsById.get(deck.cameoAlly as string);
  const identity = cardsById.get(deck.identityCardId as string);
  return card && identity ? (identityAlliesToPlan([card], identity)[0] ?? null) : null;
}

/** The deck as its text copy writes it: the planned ally only while it is one the other screens show. */
export function cameoAllyForExport(deck: Deck, cards: readonly AnyCard[]): Deck {
  if (deck.cameoAlly === undefined) return deck;
  const planned = plannedCameoAlly(deck, new Map(cards.map((card) => [card.id as string, card])));
  return setCameoAlly(deck, planned?.id ?? null);
}

/** The deck with its planned ally set, or cleared by null (which omits the field); the same deck back when unchanged. */
export function setCameoAlly(deck: Deck, ally: CardId | null): Deck {
  if ((deck.cameoAlly ?? null) === ally) return deck;
  const { cameoAlly: _old, ...rest } = deck;
  return ally === null ? rest : { ...rest, cameoAlly: ally };
}
