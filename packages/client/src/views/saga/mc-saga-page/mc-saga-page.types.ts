import type { HintGlyph } from "@mc/ui";
import type { SagaFeaturedModel, SagaVolumesModel } from "../../../components/saga/saga.types.js";

/** The ink bar across the top. */
export interface SagaTopBarModel {
  /** "◂ Title" (a phone: the bare arrow). */
  readonly backLabel: string;
  /** What a screen reader says for a bare arrow. */
  readonly backName: string;
  readonly title: string;
  /** "3 of 12 complete · 2 open". */
  readonly right: string;
  readonly backGlyph: HintGlyph | null;
}

/** The tiles / rows switch above the list. */
export interface SagaViewToggleModel {
  readonly label: string;
}

/**
 * Everything the Saga shows. `stacked` is a phone or an upright tablet: one scrolling page (the art collapses, the card's head and
 * buttons stay pinned, the big button sits in the action bar). Otherwise the featured card beside the shelf of tiles.
 */
export interface SagaPageModel {
  readonly stacked: boolean;
  /** A phone: tighter gutters and a smaller bar. */
  readonly phone: boolean;
  readonly topBar: SagaTopBarModel;
  readonly featured: SagaFeaturedModel;
  readonly volumes: SagaVolumesModel;
  /** The switch above the list; null where the screen offers one view only. */
  readonly toggle: SagaViewToggleModel | null;
  readonly allVolumes: string;
  /** The footnote under the wide shelf. */
  readonly note: string;
  /** What went wrong (Start over could not archive the run), said in red above the foot; null for none. */
  readonly error: string | null;
  /** The shelf could not be read at all: the page says so and offers Retry (and Back) instead of the shelf. */
  readonly failed: { readonly message: string; readonly retryLabel: string } | null;
}
