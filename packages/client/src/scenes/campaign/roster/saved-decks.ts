/**
 * The player's saved decks as the Roster's picker reads them: reset for every visit (the scene object is reused, so a previous visit's
 * list, or one that was deleted or renamed since, must not show), with the state said explicitly: reading, ready, or failed (the picker
 * says so and offers Try again). A read belongs to the visit and the request that started it: a late or superseded answer does nothing.
 */
import type { Deck } from "@mc/content";

export type SavedDecksStatus = "loading" | "ready" | "failed";

export class SavedDecks {
  decks: readonly Deck[] = [];
  status: SavedDecksStatus = "loading";
  #request = 0;

  /** A new visit: nothing from the last one, and a read is about to start. */
  reset(): void {
    this.decks = [];
    this.status = "loading";
    this.#request++;
  }

  /** Reads the list. `alive` is the visit's check (asked after the await); only the newest read writes. */
  async load(read: () => Promise<readonly Deck[]>, alive: () => boolean, changed: () => void): Promise<void> {
    const request = ++this.#request;
    this.status = "loading";
    changed();
    let decks: readonly Deck[];
    try {
      decks = await read();
    } catch {
      if (!alive() || request !== this.#request) return;
      this.decks = [];
      this.status = "failed";
      changed();
      return;
    }
    if (!alive() || request !== this.#request) return;
    this.decks = decks;
    this.status = "ready";
    changed();
  }
}
