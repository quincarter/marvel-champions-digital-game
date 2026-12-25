/** What a logged change does for the player: `plain` when it is neither, or both. */
export type CampaignMarkTone = "help" | "harm" | "plain";

/** A mark a row may carry; null for none. */
export interface CampaignMarkModel {
  readonly label: string;
  readonly tone: CampaignMarkTone;
}
