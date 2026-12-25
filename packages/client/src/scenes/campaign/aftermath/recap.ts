/**
 * What the fold just wrote, as the Aftermath lists it (#1681): read from the committed record by `view/campaign-recap-model.ts`,
 * then grouped so an instruction that logged several things says its reason once.
 */
import type { AftermathRecapGroupModel, AftermathRecapModel } from "../../../components/aftermath/aftermath.types.js";
import type { CampaignMarkTone } from "../../../components/campaign/mc-campaign-mark/mc-campaign-mark.types.js";
import { storyFor } from "../../../campaign/story.js";
import { campaignCardsById } from "../../../content/campaign-pool.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { t, type MessageKey } from "../../../i18n/translate.js";
import { campaignService } from "../../../session.js";
import { campaignRecapOf, type RecapRow } from "../../../view/campaign-recap-model.js";
import { cardTextDisplay } from "../../../view/card-text-display.js";
import { cardNameOf, cardTypeOf, heroNameOf } from "../briefing/names.js";

const MARK = {
  help: "campaign.mark.helps",
  harm: "campaign.mark.harms",
  plain: "campaign.mark.logged",
} as const satisfies Record<CampaignMarkTone, MessageKey>;

export function aftermathRecapOf(record: CampaignRecord, nodeId: string): readonly RecapRow[] {
  const first = record.seats.find((seat) => seat.seatNumber === 1) ?? record.seats[0];
  const poolCopy = storyFor(record.campaignId as string)?.poolCopy;
  return campaignRecapOf(record, campaignService().definitionFor(record), nodeId, {
    cardName: cardNameOf,
    heroName: (id) => heroNameOf(id as Parameters<typeof heroNameOf>[0]),
    cardType: (id) => campaignCardsById().get(id)?.type,
    cardTypeByName: cardTypeOf,
    ...(poolCopy ? { poolCopy } : {}),
    ...(first ? { firstPlayerName: heroNameOf(first.identityCardId) } : {}),
  });
}

export function recapModelOf(rows: readonly RecapRow[]): AftermathRecapModel | null {
  if (rows.length === 0) return null;
  const groups: (AftermathRecapGroupModel & { rows: AftermathRecapGroupModel["rows"][number][] })[] = [];
  for (const row of rows) {
    const why = cardTextDisplay(row.why);
    const open = groups.at(-1);
    const group =
      open?.why === why && open.citation === row.citation
        ? open
        : { key: row.key, why, citation: row.citation, rows: [] };
    if (group !== open) groups.push(group);
    // Two seats' rows often go on to do the same thing: it is said under the last of them.
    const next = row.next === null ? null : cardTextDisplay(row.next);
    const before = group.rows.at(-1);
    if (before && before.next === next) group.rows[group.rows.length - 1] = { ...before, next: null };
    group.rows.push({
      key: row.key,
      text: row.headline,
      count: row.count,
      mark: { label: t(MARK[row.tone]), tone: row.tone },
      next,
    });
  }
  return {
    heading: t("aftermath.recap.heading"),
    why: t("aftermath.recap.why"),
    next: t("aftermath.recap.next"),
    groups,
  };
}
