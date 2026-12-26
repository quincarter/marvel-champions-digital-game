import type { HintGlyph, PictureSource } from "@mc/ui";
import type { RunPageCrop } from "../../view/campaign-run-model.js";
import type { RunMapModel, RunPlateModel } from "./run-map.types.js";

/**
 * What the Run page says to the scene: one `mc-run` event whose `detail` is a `RunEvent` (the feature's own events share one name,
 * `packages/ui/ARCHITECTURE.md`; it is in `GUARDED_EVENTS`, `dom/dom-region.ts`). `open` opens a finished issue's detail, `read` opens it in
 * the comic reader (a page-based box), `briefing` is the bar's big button, `finale` the won run's, `back` leaves for the Cover, `retry` tries a
 * failed load again. On a campaign's map, `place` selects a place, `inspect` reads a card bought on the way and `market` goes shopping.
 */
export const RUN_EVENT = "mc-run";

export type RunEvent =
  | { readonly type: "open" | "read"; readonly nodeId: string }
  | { readonly type: "place"; readonly placeId: string }
  | { readonly type: "inspect"; readonly cardId: string }
  | { readonly type: "market" | "briefing" | "finale" | "back" | "retry" };

declare global {
  interface FeatureEvents {
    [RUN_EVENT]: RunEvent;
  }
}

/** The picture of an issue's card: a villain, a page crop (a page-based box, a sealed one pixelated), or a plain mark for a sealed issue. */
export type RunArtModel =
  | { readonly kind: "villain"; readonly picture: PictureSource | null; readonly gray: boolean }
  | {
      readonly kind: "page";
      readonly src: string;
      readonly crop: RunPageCrop;
      /** The page of a sealed issue, as a few big cells baked off the main thread; null until it is ready (the card shows no art meanwhile). */
      readonly pixelSrc: string | null;
    }
  | { readonly kind: "mark" };

export interface RunIssueCardModel {
  readonly nodeId: string;
  readonly status: "finished" | "current" | "sealed" | "open";
  readonly kicker: string;
  /** Empty for a sealed issue: the kicker already says it. */
  readonly title: string;
  readonly blurb: string | null;
  readonly teaser: string | null;
  readonly progress: string | null;
  readonly result: string | null;
  readonly art: RunArtModel;
  /** "SEALED" over a sealed page. */
  readonly sealedWord: string;
  /** "READ ▸", and what it opens, for a finished page-based issue. */
  readonly readLabel: string;
  readonly readName: string;
  /** The accessible name of a finished issue's whole card. */
  readonly openName: string;
}

export type RunActionModel =
  | { readonly kind: "briefing"; readonly label: string; readonly glyph: HintGlyph | null }
  | { readonly kind: "finale"; readonly message: string; readonly label: string; readonly glyph: HintGlyph | null }
  | { readonly kind: "over"; readonly message: string };

export interface RunPageModel {
  readonly phone: boolean;
  readonly art: PictureSource | null;
  readonly bar: {
    readonly title: string;
    readonly right: string;
    readonly backLabel: string;
    readonly backGlyph: HintGlyph | null;
  };
  readonly status: { readonly message: string; readonly busy: boolean; readonly retryLabel: string | null } | null;
  readonly issues: readonly RunIssueCardModel[];
  /** The campaign's map and the plate under it, which stand in for the issue cards, the note and the action; null for a campaign with no map. */
  readonly map: { readonly stage: RunMapModel; readonly plate: RunPlateModel } | null;
  /** The note under the list (a phone) or beside the button (wider); null for none. */
  readonly note: string | null;
  readonly action: RunActionModel | null;
}
