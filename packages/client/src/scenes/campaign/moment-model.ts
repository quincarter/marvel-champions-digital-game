/** The campaign moment (#1682) of a won scenario, from the run as the Aftermath and the Finale show it. */
import { artLanguageNow } from "../../art/art-source.js";
import { campaignCardsById } from "../../content/campaign-pool.js";
import type { PictureLeases } from "../../dom/picture-leases.js";
import type { CampaignRecord } from "../../engine/campaign-storage.js";
import { appSession, campaignService } from "../../session.js";
import { campaignMomentOf } from "../../view/campaign-moment/moment.js";
import type { CampaignMomentModel } from "../../view/campaign-moment/moment.types.js";
import { storyHeroName } from "../../view/story-page-model.js";
import { cardNameOf, heroNameOf } from "./briefing/names.js";
import { heroFace } from "./briefing/pictures.js";

export function runMomentOf(record: CampaignRecord, nodeId: string, leases: PictureLeases): CampaignMomentModel | null {
  // A headline says "Spider-Man", as the story pages do; the full name stands only where two of the team share the short one.
  const shortName = (id: string): string | undefined => storyHeroName(campaignCardsById().get(id), artLanguageNow());
  const shortNames = record.seats.map((seat) => shortName(seat.identityCardId));
  const nameOf = (id: Parameters<typeof heroNameOf>[0]): string => {
    const short = shortName(id);
    return short !== undefined && shortNames.filter((each) => each === short).length === 1 ? short : heroNameOf(id);
  };
  return campaignMomentOf({
    record,
    nodeId,
    definition: campaignService().definitionFor(record),
    heroes: [...record.seats]
      .sort((a, b) => a.seatNumber - b.seatNumber)
      .map((seat) => ({
        seatNumber: seat.seatNumber,
        cardId: seat.identityCardId,
        name: nameOf(seat.identityCardId),
        face: heroFace(leases, seat.identityCardId, seat.identityPrinting),
      })),
    reducedMotion: appSession().settings.reducedMotion,
    cardName: cardNameOf,
  });
}
