import type { HintGlyph, PictureSource } from "@mc/ui";
import type { PipState } from "../campaign/mc-campaign-pips/mc-campaign-pips.types.js";

/**
 * What every Saga element says to the scene: one `mc-saga` event whose `detail` is a `SagaEvent`. A feature's own events
 * share one name (`packages/ui/ARCHITECTURE.md`), and that name is in `GUARDED_EVENTS` (`dom/dom-region.ts`) so the region
 * holds them back while its scene is not taking input.
 *
 * - `back`: the top bar's Back.
 * - `volume`: a tile or a row of the shelf, which features that volume.
 * - `cta`: the featured volume's one big button; `alt`: one of the two smaller ones (`index` 0 or 1).
 * - `toggle-view`: the tiles / rows switch above the list.
 * - `retry`: the button of a shelf that could not be read.
 * - `copy`: Open on an online copy (the read-only Dossier); `delete-copy`: its Delete (asks twice, the scene keeps the first tap).
 */
export const SAGA_EVENT = "mc-saga";

export type SagaEvent =
  | { readonly type: "back" }
  | { readonly type: "volume"; readonly number: number }
  | { readonly type: "cta" }
  | { readonly type: "alt"; readonly index: number }
  | { readonly type: "toggle-view" }
  | { readonly type: "retry" }
  | { readonly type: "copy"; readonly runId: string }
  | { readonly type: "delete-copy"; readonly runId: string };

declare global {
  interface FeatureEvents {
    [SAGA_EVENT]: SagaEvent;
  }
}

/** A status chip's look: a fill by status, or an outline for a sealed volume. */
export type SagaChipTone = "heal" | "red" | "caution" | "outline";

/** One volume on the shelf, as a tile or a row shows it. */
export interface SagaVolumeModel {
  readonly number: number;
  /** The focus stop's key (`vol-3`). */
  readonly stop: string;
  /** "VOL. 3", or CUSTOM for a pack campaign. */
  readonly tag: string;
  /** The short tag a row carries ("VOL." over the number, or CUSTOM). */
  readonly rowTag: readonly string[];
  /** The box code (`MC10`) or the pack's name. */
  readonly code: string;
  readonly name: string;
  readonly chip: string;
  readonly chipTone: SagaChipTone;
  /** The amber ADJUSTED flag beside the chip of a volume won only by adjusted runs; null for none. */
  readonly adjusted: string | null;
  readonly sealed: boolean;
  /** The featured volume: a red ring. */
  readonly selected: boolean;
  /** The box art (a small copy for a tile); null: a generated cover. */
  readonly picture: PictureSource | null;
  readonly glyph: string;
  /** What a screen reader says: the volume, its name and its status. */
  readonly label: string;
}

export interface SagaArtModel {
  readonly picture: PictureSource | null;
  readonly glyph: string;
  readonly tag: string;
  /** The COMPLETE stamp of a finished volume, and the amber ADJUSTED one under it; null for none. */
  readonly complete: string | null;
  readonly adjusted: string | null;
}

export interface SagaHeadModel {
  /** "IN PROGRESS · MC10". */
  readonly status: string;
  readonly right: string;
  readonly name: string;
  /** The issue pips; null: none for this status. */
  readonly pips: readonly PipState[] | null;
  readonly pipsLabel: string;
}

export interface SagaButtonModel {
  readonly label: string;
  readonly enabled: boolean;
  /** Why a disabled button is disabled (its tooltip). */
  readonly reason: string | null;
}

export interface SagaCtaModel extends SagaButtonModel {
  /** The key or pad glyph hung on the button; null for none. */
  readonly glyph: HintGlyph | null;
}

/** The featured volume's card. */
export interface SagaFeaturedModel {
  readonly art: SagaArtModel;
  readonly head: SagaHeadModel;
  /** The sentence under the name (a line break stays). */
  readonly sub: string;
  readonly foot: string;
  readonly cta: SagaCtaModel;
  readonly alts: readonly SagaButtonModel[];
}

/** One stored online copy, listed under the volumes (docs/online-campaigns.md 6.4). */
export interface SagaCopyModel {
  readonly runId: string;
  /** The Open button's focus stop (`copy:<runId>`); Delete's is `copy-delete:<runId>`. */
  readonly stop: string;
  readonly deleteStop: string;
  readonly name: string;
  /** The "Online copy" chip's words. */
  readonly chip: string;
  /** The box and where the run stands. */
  readonly detail: string;
  /** "Table of Olga · Your seat: #2". */
  readonly who: string;
  readonly openLabel: string;
  readonly deleteLabel: string;
  /** Delete was pressed once: it asks again. */
  readonly confirming: boolean;
  /** A screen reader's name for the row and for Delete. */
  readonly label: string;
  readonly deleteName: string;
}

/** The shelf of volumes. */
export interface SagaVolumesModel {
  readonly view: "grid" | "list";
  readonly columns: number;
  /** Rows of tiles fill the column (three), and a volume past those scrolls. */
  readonly fit: boolean;
  readonly volumes: readonly SagaVolumeModel[];
  readonly custom: readonly SagaVolumeModel[];
  readonly customHeading: string;
  readonly more: string;
  /** The stored online copies, after the volumes; absent or empty for none. */
  readonly copies?: readonly SagaCopyModel[];
  readonly copiesHeading?: string;
}
