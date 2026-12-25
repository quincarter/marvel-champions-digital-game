import type { PictureSource } from "@mc/ui";
import type {
  MarketBarModel,
  MarketHeaderModel,
  MarketIssueStampModel,
  MarketLayout,
  MarketNoteModel,
  MarketPromptModel,
  MarketReceiptModel,
  MarketSheetModel,
  MarketStallModel,
} from "../../../components/market/market.types.js";
import type { HintGlyph } from "@mc/ui";
import type { MarketKeeperModel } from "../../../components/market/mc-market-keeper/mc-market-keeper.types.js";

export interface MarketTopBarModel {
  readonly backLabel: string;
  readonly backName: string;
  readonly title: string;
  /** "After issue #2"; empty on a phone held sideways, where the issue's stamp rides here instead. */
  readonly right: string;
  readonly backGlyph: HintGlyph | null;
}

/** What the shelf shows once the runner has asked its Market question; null while it composes. */
export interface MarketShelfModel {
  /** The stall keeper and their line (#1682); null for a box whose stall has none. */
  readonly keeper: MarketKeeperModel | null;
  readonly header: MarketHeaderModel;
  readonly stall: MarketStallModel;
  readonly prompt: MarketPromptModel;
  readonly receipt: MarketReceiptModel;
  readonly notes: readonly MarketNoteModel[];
  readonly bar: MarketBarModel;
  /** A failed checkout's words (nothing was spent; Done tries again); null otherwise. */
  readonly notice: string | null;
  readonly sheet: MarketSheetModel | null;
}

/** Everything the Market shows; the scene builds it from its state and sets it on the page. */
export interface MarketPageModel {
  readonly layout: MarketLayout;
  /** A desktop, which gets three columns of cards on a wide stall. */
  readonly desktop: boolean;
  readonly columns: number;
  /** The run and the issue this visit follows: its arrival plays once a session. Without it, once per page element. */
  readonly openingKey?: string;
  /** The app's Reduced motion setting: the arrival does not play. */
  readonly reducedMotion?: boolean;
  readonly topBar: MarketTopBarModel;
  readonly art: PictureSource | null;
  /** The box's own Market artboard (GMW's Knowhere stall); null for a box with none. */
  readonly stallArt: PictureSource | null;
  readonly stallArtNote: string;
  readonly stamp: MarketIssueStampModel;
  /** "Composing…" or why the Market could not open; with no shelf. */
  readonly status: string | null;
  readonly retry: string | null;
  readonly shelf: MarketShelfModel | null;
}
