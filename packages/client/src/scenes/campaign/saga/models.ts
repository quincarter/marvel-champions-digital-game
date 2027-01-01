/**
 * The Saga's elements' models, from the volume rows (`view/campaign-saga-model.ts`) and their words (`view/campaign-saga-copy.ts`).
 * Nothing is judged here: status, unlock, pips and roster names are the view model's; this only words and pictures them.
 */
import { campaignInitialOf } from "../../../view/campaign-cover-model.js";
import type { HintGlyph } from "@mc/ui";
import type {
  SagaArtModel,
  SagaChipTone,
  SagaFeaturedModel,
  SagaVolumeModel,
} from "../../../components/saga/saga.types.js";
import { volumeNameIn } from "../../../campaign/campaign-text.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { t } from "../../../i18n/translate.js";
import { altsOf, ctaOf, featuredCopyOf, gridChipOf, type SagaCta } from "../../../view/campaign-saga-copy.js";
import type { SagaVolumeRow, SagaVolumeStatus } from "../../../view/campaign-saga-model.js";
import { customBadge } from "../../../view/custom-content.js";
import { unlockCostOf } from "../../unlock-confirm.js";
import { pictureOf } from "./art.js";

const TONE: Readonly<Record<SagaVolumeStatus, SagaChipTone>> = {
  done: "heal",
  live: "red",
  fresh: "caution",
  sealed: "outline",
};

/** "VOL. 3" for a base box; a pack campaign says CUSTOM in words (never a number past the base game's). */
const tagOf = (row: SagaVolumeRow): string =>
  row.volume.custom ? customBadge() : t("saga.volume", { number: row.volume.number }).toLocaleUpperCase();

/** The big glyph of a box with no art: a pack campaign's first letter, `?` for a sealed box this build lacks, else the number. */
const glyphOf = (row: SagaVolumeRow): string =>
  row.volume.custom
    ? campaignInitialOf(row.volume.name)
    : row.status === "sealed" && !row.hasDefinition
      ? "?"
      : `${row.volume.number}`;

export function volumeModelOf(row: SagaVolumeRow, selected: boolean, leases: PictureLeases): SagaVolumeModel {
  const { volume } = row;
  const chip = gridChipOf(row).toLocaleUpperCase();
  const name = volumeNameIn(volume);
  return {
    number: volume.number,
    stop: `vol-${volume.number}`,
    tag: tagOf(row),
    rowTag: volume.custom ? [customBadge(), "▸"] : [t("saga.volumeShort").toLocaleUpperCase(), `${volume.number}`],
    code: volume.custom ? volume.custom.packName : volume.boxCode,
    name,
    chip,
    chipTone: TONE[row.status],
    adjusted: row.status === "done" && row.wonAdjustedOnly ? t("saga.adjusted").toLocaleUpperCase() : null,
    sealed: row.status === "sealed",
    selected,
    picture: pictureOf(leases, volume, true),
    glyph: glyphOf(row),
    label: `${tagOf(row)}, ${name}, ${chip}`,
  };
}

export function artModelOf(row: SagaVolumeRow, leases: PictureLeases): SagaArtModel {
  const done = row.status === "done";
  return {
    picture: pictureOf(leases, row.volume, false),
    glyph: glyphOf(row),
    tag: tagOf(row),
    complete: done ? t("saga.status.complete").toLocaleUpperCase() : null,
    // A volume complete only by adjusted runs (issue #869) gets a second stamp under the first.
    adjusted: done && row.wonAdjustedOnly ? t("saga.adjusted").toLocaleUpperCase() : null,
  };
}

/** The big button's words and state for a row (what a press does is `saga/actions.ts`). */
export function ctaOfRow(row: SagaVolumeRow): SagaCta {
  const target = { kind: "campaign", campaignId: row.volume.campaignId } as const;
  return ctaOf(row, row.status === "sealed" && row.hasDefinition ? unlockCostOf(target) : 0);
}

export function featuredModelOf(
  row: SagaVolumeRow,
  confirming: boolean,
  ctaGlyph: HintGlyph | null,
  leases: PictureLeases,
  /** The shelf is being reconciled: the run's buttons are off (they may point at a run that was just archived). */
  locked = false,
): SagaFeaturedModel {
  const copy = featuredCopyOf(row);
  const cta = ctaOfRow(row);
  const { volume } = row;
  const alts = altsOf(row, confirming);
  return {
    art: artModelOf(row, leases),
    head: {
      status: `${copy.status} · ${volume.custom ? `${customBadge()} · ${volume.custom.packName}` : volume.boxCode}`,
      right: copy.right,
      name: volumeNameIn(volume),
      pips: copy.hasPips ? row.pips : null,
      pipsLabel:
        row.issueNumber !== null
          ? t("campaign.issueOf", { number: row.issueNumber, total: row.totalIssues })
          : copy.status,
    },
    sub: copy.sub,
    foot: copy.foot,
    cta: { label: cta.label, enabled: cta.enabled && !locked, reason: cta.reason ?? null, glyph: ctaGlyph },
    alts: alts.map((alt) => ({ label: alt.label, enabled: alt.enabled && !locked, reason: null })),
  };
}
