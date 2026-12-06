/**
 * The Saga's volumes for box sets the player has only part of: a box set in the store's catalog (`includes.packs`) that
 * is not installed, while at least one of the packs it brings is (one scenario of a campaign box, say). The campaign
 * itself ships only in the box pack, so the volume cannot be played; it says how much of the set is installed and its
 * button opens the box's Mod Store page.
 *
 * It reads only the catalog (saved for offline play) and which packs are installed: no pack names another, and once the
 * box is installed its own campaign volume takes this one's place. Pure.
 */
import type { PackIndex } from "@mc/content";
import type { SagaVolume } from "./story.js";
import { includedPacksOf, isBoxSet, requiredPacksOf } from "../view/mod-store-box-set.js";

/** The prefix of a partial volume's campaign id: it names a box pack, never a campaign a run could start. */
export const PARTIAL_BOX_PREFIX = "box-set:";

/**
 * One volume per box set with some of its packs installed and the box itself not, numbered from `firstNumber`, in the
 * catalog's order. `installed` is every installed pack id.
 */
export function partialBoxVolumes(
  index: PackIndex | undefined,
  installed: ReadonlySet<string>,
  firstNumber: number,
): readonly SagaVolume[] {
  const out: SagaVolume[] = [];
  for (const entry of index?.packs ?? []) {
    if (entry.withdrawn || !isBoxSet(entry) || installed.has(entry.id)) continue;
    const members = [...new Set([...requiredPacksOf(entry), ...includedPacksOf(entry)])];
    const have = members.filter((id) => installed.has(id)).length;
    if (have === 0) continue;
    out.push({
      number: firstNumber + out.length,
      campaignId: `${PARTIAL_BOX_PREFIX}${entry.id}`,
      boxCode: "",
      name: entry.name,
      // The box pack itself is one of the set's packs too.
      custom: {
        packId: entry.id,
        packName: entry.name,
        partial: {
          installed: have,
          total: members.length + 1,
          ...(entry.thumbnail ? { cover: entry.thumbnail } : {}),
        },
      },
    });
  }
  return out;
}
