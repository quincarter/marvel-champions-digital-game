/**
 * A campaign's pictures, by one rule for the base game's boxes and a pack's (Mod Store) campaign, so a pack campaign is
 * never blank on a screen that only asked for the base game's art. The box's own is the one every campaign screen
 * shows: whole on the Cover and the Saga, faded behind the Briefing, Roster, Dossier, Market and Aftermath. An issue's
 * villain is the other.
 */
import type { ArtSource } from "../art/art-source.js";
import { shownPicture } from "../art/art-url.js";
import { CAMPAIGN_ART, campaignCoverFor } from "../art/campaign-art.js";
import { packFileArt, packFileExpected, packHasPicture, packPictureFor } from "../art/pack-art.js";
import type { Picture } from "../art/pictures.js";
import { ART_CATALOG } from "../art/scenario-art.js";
import { currentScenarios } from "../content/pool.js";
import { loadedPacks } from "../packs/pack-registry.js";
import { packsOwningContent } from "../packs/pack-runtime.js";
import { hasRandomChosenVillain } from "../view/random-villain.js";
import { campaignRecordIn, issueScenarioIdOf, packCampaignEntryOf, shownPackCampaign } from "./pack-campaigns.js";

/**
 * The box's own cover: `art/campaigns/<id>/cover.*`, or the `art.cover` file a pack campaign lists. Null when there is
 * none, and while a pack's picture is still being read (an art change is announced when it lands).
 */
export function campaignCoverArt(campaignId: string): Picture | ArtSource | null {
  const own = campaignCoverFor(CAMPAIGN_ART, campaignId);
  if (own) return own;
  const cover = packCoverOf(campaignId);
  return cover ? packFileArt(cover.packId, cover.path) : null;
}

/**
 * The box's cover, else a villain: the one of the issue at `nodeId` on a screen about one issue (never another's, which
 * would give away who comes later), else the campaign's last. While a pack's cover is still being read this is null, so
 * no other picture flashes up before it.
 */
export function campaignBoxArt(campaignId: string, nodeId?: string): Picture | ArtSource | null {
  const cover = campaignCoverArt(campaignId);
  if (cover || campaignCoverComing(campaignId)) return cover;
  if (nodeId !== undefined) return campaignVillainArt(campaignId, nodeId);
  const campaign = shownPackCampaign(campaignId)?.record ?? campaignRecordIn([], campaignId);
  const finale = campaign?.scenarioIds.at(-1);
  return finale === undefined ? null : villainArt(finale as string);
}

/**
 * The villain of the issue at `nodeId`, whole: the base game's picture of its scenario, or the one the scenario's pack
 * gives its villain (`pictures.villain`). `nodeId` may be a scenario's own id (a story speaker's portrait).
 */
export function campaignVillainArt(campaignId: string, nodeId: string): Picture | ArtSource | null {
  const definition = shownPackCampaign(campaignId)?.definition ?? null;
  return villainArt(issueScenarioIdOf(definition, nodeId) ?? nodeId);
}

/** Whether a pack's cover for this campaign is still being read, so nothing should stand in for it yet. */
export function campaignCoverComing(campaignId: string): boolean {
  const listed = packCoverOf(campaignId);
  return listed !== null && packFileExpected(listed.packId, listed.path) && campaignCoverArt(campaignId) === null;
}

/** The cover file a loaded pack lists for its campaign, or null. */
function packCoverOf(campaignId: string): { readonly packId: string; readonly path: string } | null {
  const entry = packCampaignEntryOf(loadedPacks(), campaignId);
  const path = entry?.campaign.art?.cover;
  return entry && path !== undefined ? { packId: entry.pack.id, path } : null;
}

/**
 * A scenario's villain scene: the base game's, or the full-bleed one a pack gives the villain (`pictures.villain`): the
 * scenario's own pack first, then the villain's (a scenario may be built on the base game's or a required pack's
 * villain).
 * Null for a villain with none (never its card: these places are whole pictures), and for one drawn at random.
 */
function villainArt(scenarioId: string): Picture | ArtSource | null {
  const base = shownPicture(ART_CATALOG.scenarios.get(scenarioId)?.villain[0] ?? null);
  if (base) return base;
  const scenario = currentScenarios().find((candidate) => (candidate.id as string) === scenarioId);
  if (!scenario || hasRandomChosenVillain(scenario)) return null;
  const villain = scenario.villainCardId as string;
  const owner = packsOwningContent(scenarioId, [], loadedPacks())[0]?.id;
  for (const packId of [owner, undefined])
    if (packHasPicture("villain", villain, packId)) return packPictureFor("villain", villain, packId);
  return null;
}
