import type { PictureSource } from "@mc/ui";
import type {
  AftermathBarModel,
  AftermathColumnModel,
  AftermathComicModel,
  AftermathPickerModel,
  AftermathRoomModel,
  AftermathStampModel,
  AftermathStoryModel,
} from "../../../components/aftermath/aftermath.types.js";

export type AftermathContentModel =
  | { readonly kind: "columns"; readonly columns: readonly AftermathColumnModel[] }
  | { readonly kind: "picker"; readonly picker: AftermathPickerModel; readonly seat: number }
  | { readonly kind: "nothing"; readonly text: string };

/** Everything the Aftermath shows; the scene builds it from its state and sets it on the page. */
export interface AftermathPageModel {
  readonly phone: boolean;
  /** The box art faded across the page (unless the setting is off); null for none. */
  readonly art: PictureSource | null;
  /** "Logging the issue…" while the fold runs, or why it failed (with `retry`). */
  readonly status: string | null;
  readonly retry: { readonly label: string; readonly back: string } | null;
  readonly stamp: AftermathStampModel | null;
  readonly story: AftermathStoryModel | null;
  readonly content: AftermathContentModel | null;
  readonly bar: AftermathBarModel | null;
  /** The online host's seat strip over the columns; null offline and when every hero is the host's own. */
  readonly room: AftermathRoomModel | null;
  /** The guided comic read that replaces everything else on a page-based box's summary. */
  readonly comic: AftermathComicModel | null;
}
