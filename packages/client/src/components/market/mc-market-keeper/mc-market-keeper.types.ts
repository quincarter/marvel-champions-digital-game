import type { RunPageCrop } from "../../../view/campaign-run-model.js";

/** What the stall keeper shows: who speaks and the line, both translated. */
export interface MarketKeeperModel {
  /** "Stall keeper". */
  readonly name: string;
  /** Their face, cut from the stall's picture; null without that picture, when the keeper is drawn. */
  readonly face: { readonly src: string; readonly crop: RunPageCrop } | null;
  readonly text: string;
  /** The shopper's greeting, which the line goes back to: a phone keeps its room for it, so the shelf does not move. */
  readonly greeting?: string;
  /** Changes with the line, so a popping one pops again. */
  readonly seq: string;
  /** This line answers something the player just did (never with reduced motion). */
  readonly pop: boolean;
}
