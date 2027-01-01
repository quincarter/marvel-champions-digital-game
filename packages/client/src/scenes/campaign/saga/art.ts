/**
 * The pictures the Saga shows, as the `PictureSource`s its elements take. Every one goes through the screen leases
 * (`dom/picture-leases.ts`), so a custom pack picture stays held while it is mounted.
 */
import type { PictureSource } from "@mc/ui";
import type { ArtSource } from "../../../art/art-source.js";
import type { Picture } from "../../../art/pictures.js";
import { campaignBoxArt } from "../../../campaign/box-art.js";
import { packCampaignEntryOf } from "../../../campaign/pack-campaigns.js";
import { loadedPacks } from "../../../packs/pack-registry.js";
import type { SagaVolume } from "../../../campaign/story.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";

/**
 * A volume's art: the box's own picture (`campaignBoxArt`, null for a pack campaign with none: the tile then draws its
 * generated ink cover), or the store's picture of a box set the player has only part of.
 */
export const volumeArtOf = (volume: SagaVolume): Picture | ArtSource | null => {
  if (volume.custom?.partial) {
    // A box set the player has only part of: the store's thumbnail of the box (none offline: the ink cover).
    const url = volume.custom.partial.cover;
    return url === undefined ? null : { key: `box-set-cover:${volume.custom.packId}`, url };
  }
  // A run that outlived its pack keeps its letter here, whether or not it was opened since the game started.
  if (volume.custom && !packCampaignEntryOf(loadedPacks(), volume.campaignId)) return null;
  return campaignBoxArt(volume.campaignId);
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
