/**
 * The player's saved decks as the Roster's picker reads them: reset for every visit (the scene object is reused, so a previous visit's
 * list, or one that was deleted or renamed since, must not show), with the state said explicitly: reading, ready, or failed (the picker
 * says so and offers Try again). The reading itself is the host's visit-scoped load (`CampaignScreenHost.load`), which drops a late or
 * superseded answer; this only holds what the answer was.
 */
import type { Deck } from "@mc/content";

export type SavedDecksStatus = "loading" | "ready" | "failed";

export class SavedDecks {
  decks: readonly Deck[] = [];
  status: SavedDecksStatus = "loading";

  /** A read is about to start (a new visit, or Try again): nothing from before, and the state says reading. */
  reset(): void {
    this.decks = [];
    this.status = "loading";
  }

  ready(decks: readonly Deck[]): void {
    this.decks = decks;
    this.status = "ready";
  }

  fail(): void {
    this.decks = [];
    this.status = "failed";
  }
}
