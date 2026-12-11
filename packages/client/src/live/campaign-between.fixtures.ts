/** Test fixtures for the between-scenarios model: a run record and a pending choice, as plain data. */
import type { CampaignPendingChoice } from "@mc/engine";
import type { CampaignRecord } from "../engine/campaign-storage.js";

export const recordOf = (seatNumbers: number[], extra: Record<string, unknown> = {}): CampaignRecord =>
  ({
    id: "run1",
    campaignId: "trors",
    revision: 7,
    seats: seatNumbers.map((seatNumber) => ({
      seatNumber,
      identityCardId: `hero${seatNumber}`,
      deck: { identityCardId: `hero${seatNumber}`, aspects: [], cards: [] },
      grants: [],
      fields: {},
    })),
    attempt: null,
    ...extra,
  }) as unknown as CampaignRecord;

export const choiceOf = (extra: Partial<CampaignPendingChoice>): CampaignPendingChoice => ({
  instructionId: "i1",
  slot: "s1",
  seatNumber: 1,
  text: "Pick one.",
  citation: "MC10 p. 1",
  chooser: "eachSeat",
  options: ["a", "b"],
  count: 1,
  optional: false,
  minSelections: 1,
  maxSelections: 1,
  ...extra,
});
