/**
 * What a screen reads of a run before it has decided to write anything: the record as a fresh Briefing visit would recompose from, looked at
 * in memory, and whether a seat's deck is frozen. Deck edit and Frozen deck share this derivation, so opening a frozen deck (or backing out,
 * or an invalid seat) never touches storage: only an actual editing path discards a composed attempt or folds the legacy opt-in into the run.
 */
import { CAMPAIGNS } from "@mc/cards";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { legacyDeckFreezeOptIn } from "../../../campaign/deck-freeze-choice.js";
import type { CampaignService } from "../../../campaign/campaign-service.js";
import { deckFreezePolicyOf, frozenNonCampaignCardsOf } from "../../../view/campaign-deck-edit-model.js";

/** `record` with a composed-but-unplayed attempt looked past (its snapshot's seats and position); nothing is written. */
export function viewWithoutAttempt(record: CampaignRecord): CampaignRecord {
  return record.attempt
    ? { ...record, seats: record.attempt.logBefore.seats, position: record.attempt.logBefore.position }
    : record;
}

/** Whether the seat has opted into the optional freeze, in the run or (for a save from before) in the legacy key. */
export function freezeOptedInOf(service: CampaignService, view: CampaignRecord, seatNumber: number): boolean {
  return (
    deckFreezePolicyOf(view.campaignId as string) === "optional" &&
    (service.isDeckFreezeOptedIn(view, seatNumber) || legacyDeckFreezeOptIn(view.id, seatNumber))
  );
}

/** The seat's frozen non-campaign cards (the deck is frozen), or null: read-only, from the in-memory view. */
export function frozenCardsOf(
  service: CampaignService,
  view: CampaignRecord,
  seatNumber: number,
): ReturnType<typeof frozenNonCampaignCardsOf> {
  const definition = CAMPAIGNS[view.campaignId as string];
  if (!definition) return null;
  return frozenNonCampaignCardsOf(definition, view, seatNumber, freezeOptedInOf(service, view, seatNumber));
}
