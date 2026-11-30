/**
 * The Saga page model: everything `views/saga/mc-saga-page` shows, built from the scene state and the volume rows. The page and its
 * elements render this and decide nothing.
 */
import type Phaser from "phaser";
import type { HintGlyph } from "@mc/ui";
import type { SagaVolumesModel } from "../../../components/saga/saga.types.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { t } from "../../../i18n/translate.js";
import { sagaVolumesView, type SagaVolumesView } from "../../../platform/saga-view.js";
import { campaignFrame } from "../../../ui/campaign-chrome.js";
import { doneVolumeCount, openVolumeCount, type SagaVolumeRow } from "../../../view/campaign-saga-model.js";
import type { SagaPageModel } from "../../../views/saga/mc-saga-page/mc-saga-page.types.js";
import { featuredModelOf, volumeModelOf } from "./models.js";

const WIDE_TILE_COLUMNS = 4;
const TILE_COLUMNS = 4;
const PHONE_TILE_COLUMNS = 2;

/** What the scene keeps between draws. */
export interface SagaState {
  rows: readonly SagaVolumeRow[];
  /** The featured volume's number. */
  featured: number;
  /** Start over is waiting for its second tap. */
  confirmAbandon: boolean;
  /** What the player chose on this visit; until then the kept choice, or the screen's own default. */
  volumesChosen: SagaVolumesView | null;
  /** What went wrong the last time (an archive that failed), in the player's words; null for none. */
  error: string | null;
  /** The first read of the shelf failed and there is nothing to show yet. */
  loadFailed: boolean;
  /** The shelf is being read again after a run was archived: the run's controls are off until it agrees. */
  refreshing: boolean;
}

export interface SagaPageInput {
  readonly scene: Phaser.Scene;
  readonly state: SagaState;
  readonly leases: PictureLeases;
  readonly glyphs: { readonly back: HintGlyph | null; readonly cta: HintGlyph | null };
}

/** The view the stacked layout shows now: the player's choice, else the kept one, else rows on a phone and tiles on a tablet. */
export function stackedViewOf(state: SagaState, phone: boolean): SagaVolumesView {
  return state.volumesChosen ?? sagaVolumesView(phone ? "list" : "grid");
}

/** The page while the shelf could not be read: the bar (Back) and a message with Retry; nothing of the shelf. */
function failedModelOf(scene: Phaser.Scene, glyphs: SagaPageInput["glyphs"]): SagaPageModel {
  const frame = campaignFrame(scene);
  return {
    stacked: frame.phone || frame.formFactor === "tabletPortrait",
    phone: frame.phone,
    topBar: {
      backLabel: frame.phone ? "◂" : t("saga.backTitle"),
      backName: t("saga.backTitle").replace(/^◂\s*/, ""),
      title: t("saga.title"),
      right: "",
      backGlyph: glyphs.back,
    },
    featured: {
      art: { picture: null, glyph: "", tag: "", complete: null, adjusted: null },
      head: { status: "", right: "", name: "", pips: null, pipsLabel: "" },
      sub: "",
      foot: "",
      cta: { label: "", enabled: false, reason: null, glyph: null },
      alts: [],
    },
    volumes: { view: "grid", columns: 4, fit: false, volumes: [], custom: [], customHeading: "", more: "" },
    toggle: null,
    allVolumes: "",
    note: "",
    error: null,
    failed: { message: t("saga.loadFailed"), retryLabel: t("saga.retry") },
  };
}

export function sagaPageModelOf(input: SagaPageInput): SagaPageModel | null {
  const { scene, state, leases, glyphs } = input;
  const row = state.rows.find((candidate) => candidate.volume.number === state.featured) ?? state.rows[0];
  if (!row) return state.loadFailed ? failedModelOf(scene, glyphs) : null;
  const frame = campaignFrame(scene);
  // An upright tablet stacks as a phone does: the wide layout's featured card is a tall sliver beside the grid.
  const stacked = frame.phone || frame.formFactor === "tabletPortrait";
  // A phone held sideways has no height for tiles, or for the switch.
  const chooses = frame.formFactor === "tabletPortrait" || frame.formFactor === "phone";
  const tiles = !stacked || (chooses && stackedViewOf(state, frame.phone) === "grid");
  const baseRows = state.rows.filter((candidate) => !candidate.volume.custom);
  const customRows = state.rows.filter((candidate) => candidate.volume.custom);
  const model = (rows: readonly SagaVolumeRow[]) =>
    rows.map((candidate) => volumeModelOf(candidate, candidate.volume.number === state.featured, leases));
  const volumes: SagaVolumesModel = {
    view: tiles ? "grid" : "list",
    columns: !stacked ? WIDE_TILE_COLUMNS : frame.formFactor === "phone" ? PHONE_TILE_COLUMNS : TILE_COLUMNS,
    fit: !stacked,
    volumes: model(baseRows),
    custom: model(customRows),
    customHeading: t("saga.customCampaigns"),
    more: t("saga.moreVolumes"),
  };
  return {
    stacked,
    phone: frame.phone,
    topBar: {
      backLabel: frame.phone ? "◂" : t("saga.backTitle"),
      backName: t("saga.backTitle").replace(/^◂\s*/, ""),
      title: t("saga.title"),
      right: t("saga.progress", {
        done: doneVolumeCount(baseRows),
        total: baseRows.length,
        open: openVolumeCount(baseRows),
      }),
      backGlyph: glyphs.back,
    },
    featured: featuredModelOf(row, state.confirmAbandon, glyphs.cta, leases, state.refreshing),
    volumes,
    toggle: stacked && chooses ? { label: t(tiles ? "saga.viewList" : "saga.viewGrid") } : null,
    allVolumes: t("saga.allVolumes"),
    note: t("saga.note"),
    error: state.error,
    failed: null,
  };
}
