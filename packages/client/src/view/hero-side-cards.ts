/** The small cards at a hero who is a side of the table: the hero's own (`own-cards.ts`), then the campaign's. */
import type { InstanceId, PlayerId } from "@mc/engine";
import type { BoardModel, CharacterPanel } from "./board-model.js";
import type { BoardLayout } from "./layout.js";
import { ownCards, type OwnCard } from "./own-cards.js";
import { playGroupFor } from "./play-sheet-cards.js";

export interface HeroSideCards {
  /** Those the side may lay over the name. A table of picture tiles keeps them all in its play area. */
  readonly own: readonly OwnCard[];
  readonly campaign: readonly CharacterPanel[];
  readonly seat: PlayerId;
}

/**
 * The player's identity without the form cards among what is attached to it, each with a place of its own at the hero,
 * and without those in `elsewhere`.
 */
export function withoutForms(
  { me, formCards }: Pick<BoardModel, "me" | "formCards">,
  elsewhere: ReadonlySet<InstanceId> = new Set(),
): CharacterPanel {
  const gone = new Set([...elsewhere, ...formCards.flatMap(({ cards }) => cards.map((card) => card.instanceId))]);
  return { ...me, attachments: me.attachments.filter((one) => !gone.has(one.instanceId)) };
}

/** `withoutForms`, less what the player put on the identity too, which lies with the cards in play. */
export const onIdentity = (
  model: Pick<BoardModel, "me" | "formCards" | "myPlayArea">,
  elsewhere?: ReadonlySet<InstanceId>,
): CharacterPanel =>
  withoutForms(model, new Set([...(elsewhere ?? []), ...model.myPlayArea.map((panel) => panel.instanceId)]));

export function heroSideCards(
  model: Pick<BoardModel, "formCards" | "separateDecks" | "myPlayArea" | "perspectiveId">,
  { pictureTiles }: Pick<BoardLayout, "pictureTiles">,
): HeroSideCards {
  const campaign = model.myPlayArea.filter((panel) => playGroupFor(panel) === "campaign");
  // One that holds another card has no place so small, and they lie together.
  const small = !pictureTiles && campaign.every((panel) => panel.attachments.length === 0);
  return {
    own: pictureTiles ? [] : ownCards(model),
    campaign: small ? campaign : [],
    seat: model.perspectiveId,
  };
}
