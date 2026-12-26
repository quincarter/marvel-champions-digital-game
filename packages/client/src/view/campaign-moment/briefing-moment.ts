/** Which campaign has a moment on the Briefing, and its builder. */
import type { CampaignLog } from "@mc/engine";
import type { PictureSource } from "@mc/ui";
import type { BriefingMomentModel } from "./briefing-moment.types.js";
import { mutGenMomentOf } from "./mut_gen.js";
import { nextEvolMomentOf } from "./next_evol.js";

export interface BriefingMomentInput {
  readonly record: CampaignLog & { readonly id: string };
  /** The mission about to be played. */
  readonly nodeId: string;
  /** The run's heroes, in seat order. */
  readonly heroes: readonly {
    readonly name: string;
    readonly cardId: string;
    /** The identity's printed English name, to tell a hero from a card of the same character. */
    readonly identity: string;
    readonly face: PictureSource | null;
  }[];
  readonly reducedMotion: boolean;
  /** A card's name in the player's card language. */
  readonly cardName: (cardId: string) => string;
  readonly cardPicture: (cardId: string) => PictureSource;
}

const BUILDERS: Readonly<Record<string, (input: BriefingMomentInput) => BriefingMomentModel | null>> = {
  mut_gen: mutGenMomentOf,
  next_evol: nextEvolMomentOf,
};

export const briefingMomentOf = (input: BriefingMomentInput): BriefingMomentModel | null =>
  BUILDERS[input.record.campaignId as string]?.(input) ?? null;
