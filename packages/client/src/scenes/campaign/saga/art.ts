/**
 * The pictures the Saga shows, as the `PictureSource`s its elements take. Every one goes through the screen leases
 * (`dom/picture-leases.ts`), so a custom pack picture stays held while it is mounted.
 */
import type { PictureSource } from "@mc/ui";
import { packFileArt } from "../../../art/pack-art.js";
import type { ArtSource } from "../../../art/art-source.js";
import type { Picture } from "../../../art/pictures.js";
import { CAMPAIGN_RECORDS } from "../../../campaign/campaign-service.js";
import { packCampaignEntryOf } from "../../../campaign/pack-campaigns.js";
import type { SagaVolume } from "../../../campaign/story.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { loadedPacks } from "../../../packs/pack-registry.js";
import { campaignCoverPicture, villainPicture } from "../../../ui/campaign-chrome.js";

/** A box's own final scenario (its `Campaign.scenarioIds`' last entry): the villain art `villainPicture` keys on. */
const finalScenarioIdOf = (campaignId: string): string =>
  (CAMPAIGN_RECORDS[campaignId]?.scenarioIds.at(-1) as string | undefined) ?? campaignId;

/**
 * A volume's art: the box's own cover (`art/campaigns/<id>/cover.*`) when it has one, as the Cover screen uses, else its
 * final villain. A pack campaign's is the cover file its pack lists (null when it lists none, or once the pack is gone:
 * the tile then draws its generated ink cover).
 */
export const volumeArtOf = (volume: SagaVolume): Picture | ArtSource | null => {
  if (volume.custom?.partial) {
    // A box set the player has only part of: the store's thumbnail of the box (none offline: the ink cover).
    const url = volume.custom.partial.cover;
    return url === undefined ? null : { key: `box-set-cover:${volume.custom.packId}`, url };
  }
  if (volume.custom) {
    const cover = packCampaignEntryOf(loadedPacks(), volume.campaignId)?.campaign.art?.cover;
    return cover === undefined ? null : packFileArt(volume.custom.packId, cover);
  }
  return campaignCoverPicture(volume.campaignId) ?? villainPicture(finalScenarioIdOf(volume.campaignId));
};

/** The picture a volume's tile or card shows: a small copy for a tile, the whole picture for the featured card. */
export function pictureOf(leases: PictureLeases, volume: SagaVolume, tile: boolean): PictureSource | null {
  const picture = volumeArtOf(volume);
  if (!picture) return null;
  const tileUrl = (picture as Picture).tileUrl;
  const held = leases.image(tile && tileUrl !== undefined ? { key: picture.key, url: tileUrl } : picture);
  if (held.src === null) return null;
  return { src: held.src, ...(held.retry !== undefined ? { retry: held.retry } : {}) };
}
