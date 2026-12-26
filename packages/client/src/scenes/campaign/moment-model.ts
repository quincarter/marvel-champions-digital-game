/** The campaign moment (#1682) of a won scenario, from the run as the Aftermath and the Finale show it. */
import type { PictureLeases } from "../../dom/picture-leases.js";
import type { CampaignRecord } from "../../engine/campaign-storage.js";
import { appSession, campaignService } from "../../session.js";
import { campaignMomentOf } from "../../view/campaign-moment/moment.js";
import type { CampaignMomentModel } from "../../view/campaign-moment/moment.types.js";
import { cardNameOf, heroNameOf } from "./briefing/names.js";
import { heroFace } from "./briefing/pictures.js";

export function runMomentOf(record: CampaignRecord, nodeId: string, leases: PictureLeases): CampaignMomentModel | null {
  return campaignMomentOf({
    record,
    nodeId,
    definition: campaignService().definitionFor(record),
    heroes: [...record.seats]
      .sort((a, b) => a.seatNumber - b.seatNumber)
      .map((seat) => ({
        seatNumber: seat.seatNumber,
        cardId: seat.identityCardId,
        name: heroNameOf(seat.identityCardId),
        face: heroFace(leases, seat.identityCardId, seat.identityPrinting),
      })),
    reducedMotion: appSession().settings.reducedMotion,
    cardName: cardNameOf,
  });
}
