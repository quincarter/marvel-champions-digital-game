/**
 * The pictures the loaded packs' campaigns give away (`PackCampaign.art.extras`, docs/custom-content-packs.md §11.10),
 * for Extras ▸ Artwork. They open with wins in that campaign alone: a custom game still earns nothing of the game's
 * own.
 */
import { packFileArt } from "../art/pack-art.js";
import type { Picture } from "../art/pictures.js";
import { artLanguageNow } from "../art/art-source.js";
import { packCampaignEntries } from "../campaign/pack-campaigns.js";
import { loadedPacks } from "../packs/pack-registry.js";
import type { PackRuntime } from "../packs/pack-runtime.js";
import type { ExtrasEntry, ExtrasUnlock } from "./extras.js";

/**
 * One entry per picture, in pack order. Its file is looked up only when a screen asks for the picture (null until
 * read): the "New extra" check lists these entries every second, and must not start a read each time.
 */
export function packArtEntriesOf(packs: readonly PackRuntime[] = loadedPacks()): ExtrasEntry[] {
  const lang = artLanguageNow();
  return packCampaignEntries(packs).flatMap(({ campaign, pack }) =>
    (campaign.art?.extras ?? []).flatMap((extra): ExtrasEntry[] => {
      const at = extra.at;
      const node = "after" in at ? campaign.definition.graph.nodes[at.after - 1] : undefined;
      if ("after" in at && !node) return [];
      const unlock: ExtrasUnlock =
        "after" in at
          ? {
              kind: "packIssueWon",
              packId: pack.id,
              campaignId: campaign.id,
              nodeId: node!.id as string,
              issue: at.after,
              campaign: campaign.name,
            }
          : { kind: "packCampaignWon", packId: pack.id, campaignId: campaign.id, campaign: campaign.name };
      const title = (lang === "en" ? undefined : extra.translations?.[lang]?.title) ?? extra.title;
      const picture = (): Picture | null => packFileArt(pack.id, extra.file);
      return [
        {
          id: `pack-art:${pack.id}:${campaign.id}:${extra.file}`,
          tab: "art",
          title,
          subtitle: campaign.name,
          get thumb() {
            return picture();
          },
          unlock,
          content: {
            kind: "gallery",
            slides: [
              {
                get picture() {
                  return picture();
                },
                caption: title,
                unlock,
              },
            ],
            lines: extra.credit ? [extra.credit] : [],
          },
        },
      ];
    }),
  );
}
