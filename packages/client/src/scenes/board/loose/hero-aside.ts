/**
 * The small whole cards over the name on a hero's side of the table (#659): the form cards and second decks the hero
 * brings, then the cards a campaign gave. `view/own-cards.ts` gives out the room.
 */
import type { PlayerId } from "@mc/engine";
import type { CharacterPanel } from "../../../view/board-model.js";
import { characterCardSpot } from "../../../view/character-card.js";
import type { TableSide } from "../../../view/layout.js";
import { heroAside, type OwnCard } from "../../../view/own-cards.js";
import type { BoardDrawContext } from "../context.js";
import { drawSmallCampaignCards } from "./campaign-cards.js";
import { drawOwnCards } from "./own-cards.js";

export interface AsideCards {
  readonly own: readonly OwnCard[];
  readonly campaign: readonly CharacterPanel[];
  readonly seat: PlayerId;
}

/**
 * What of `cards` lies on `side` over its words, or null where its own card or its face would lose its place to them.
 * What does not is left to the play area, a campaign card that holds another with it: it has no place so small.
 */
export function heroAsideOf(
  ctx: BoardDrawContext,
  side: TableSide,
  { own, campaign, seat }: AsideCards,
  room: { readonly stackTop: number; readonly tagFoot: number },
): { readonly top: number; readonly draw: () => void } | null {
  const bare = campaign.some((panel) => panel.attachments.length > 0) ? [] : campaign;
  const { card } = side;
  const lies = (stackTop: number) => card && characterCardSpot(side, card, { ...room, stackTop }).mode;
  for (const [mine, given] of [
    [own, bare],
    [own, []],
    [[], bare],
  ] as const) {
    const aside = heroAside(side, { own: mine.length, campaign: given.length }, room.stackTop);
    if (aside.top === room.stackTop || lies(aside.top) !== lies(room.stackTop)) continue;
    return {
      top: aside.top,
      draw: () => {
        const { laidAside } = ctx.frame;
        if (aside.own.length > 0) {
          for (const each of mine) laidAside.add(each.key);
          drawOwnCards(ctx, mine, aside.own, "card", seat);
        }
        if (aside.campaign.length > 0) {
          for (const panel of given) laidAside.add(panel.instanceId);
          drawSmallCampaignCards(ctx, aside.campaign, given);
        }
      },
    };
  }
  return null;
}
