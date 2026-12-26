/** Which campaign has a signature moment, and its builder. A box not listed has none. */
import type { CampaignDefinition, CampaignLog } from "@mc/engine";
import type { PictureSource } from "@mc/ui";
import type { CampaignMomentModel } from "./moment.types.js";
import { smMomentOf } from "./sm.js";

export interface MomentInput {
  readonly record: CampaignLog & { readonly id: string };
  readonly definition: CampaignDefinition;
  /** The issue just won. */
  readonly nodeId: string;
  /** The run's first hero. */
  readonly hero: { readonly name: string; readonly face: PictureSource | null };
  readonly reducedMotion: boolean;
}

const BUILDERS: Readonly<Record<string, (input: MomentInput) => CampaignMomentModel | null>> = {
  sm: smMomentOf,
};

export const campaignMomentOf = (input: MomentInput): CampaignMomentModel | null =>
  BUILDERS[input.record.campaignId as string]?.(input) ?? null;
