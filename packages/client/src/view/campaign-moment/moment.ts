/** Which campaign has a signature moment, and its builder. A box not listed has none. */
import type { CampaignDefinition, CampaignLog } from "@mc/engine";
import type { PictureSource } from "@mc/ui";
import type { CampaignMomentModel } from "./moment.types.js";
import { aoaMomentOf } from "./aoa.js";
import { aosMomentOf } from "./aos.js";
import { fneMomentOf } from "./fne.js";
import { smMomentOf } from "./sm.js";

export interface MomentHero {
  readonly seatNumber: number;
  /** The identity card, so its picture opens the card hover popover. */
  readonly cardId: string;
  readonly name: string;
  readonly face: PictureSource | null;
}

export interface MomentInput {
  readonly record: CampaignLog & { readonly id: string };
  readonly definition: CampaignDefinition;
  /** The scenario just won. */
  readonly nodeId: string;
  /** The run's heroes, in seat order. */
  readonly heroes: readonly MomentHero[];
  readonly reducedMotion: boolean;
  /** A card's name in the player's card language. */
  readonly cardName: (cardId: string) => string;
}

const BUILDERS: Readonly<Record<string, (input: MomentInput) => CampaignMomentModel | null>> = {
  sm: smMomentOf,
  fne: fneMomentOf,
  aos: aosMomentOf,
  aoa: aoaMomentOf,
};

export const campaignMomentOf = (input: MomentInput): CampaignMomentModel | null =>
  BUILDERS[input.record.campaignId as string]?.(input) ?? null;
