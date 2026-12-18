/**
 * Import by paste and by MarvelCDB link. One import at a time, busy until the deck is saved and the list reloaded (the rule the
 * room deck picker `view/import-flight.ts` keeps): a second press during a slow write is refused, and a failed write shows its
 * error and frees the screen instead of leaving Import stuck on "Importing...".
 */
import { POOL_VERSION, currentPool } from "../../content/pool.js";
import { importedDeckNote, importMarvelCdbDeck } from "../../platform/marvelcdb-import.js";
import { deckStorage } from "../../session.js";
import { importFromPasteText, type ImportEnv, type ImportOutcome } from "../../view/deck-import-model.js";
import type { DecksState } from "./decks-state.js";
import { inDeckWriteOrder, readBack, withDeck } from "./decks-writes.js";

export class DecksImport {
  /** The deck the job under way imported, once it is saved, and how many of its lines were skipped. */
  #imported: { readonly deckId: string; readonly skipped: number } | null = null;

  /**
   * `imported` hears each deck saved, once the import is over, with how many lines it skipped (Decks opened by Take your
   * seats' Tinkerer goes back with it, #1558, once the player has seen what was skipped).
   */
  constructor(
    private readonly st: DecksState,
    private readonly rebuild: () => void,
    private readonly imported: (deckId: string, skipped: number) => void = () => undefined,
  ) {}

  /** The pasted decklist, imported as a new deck. */
  async paste(): Promise<void> {
    await this.#run(async () => this.#apply(importFromPasteText(this.st.pasteText, this.#env())));
  }

  /** The MarvelCDB link or id, fetched (the same flow the room deck picker uses) and imported. */
  async marvelcdb(): Promise<void> {
    await this.#run(async () => {
      const result = await importMarvelCdbDeck(this.st.marvelcdbText, this.#env());
      if (!result.ok) {
        this.st.status = { text: result.message, tone: "error" };
        return;
      }
      await this.#apply({ ok: true, deck: result.deck, warnings: result.warnings });
    });
  }

  async #run(job: () => Promise<void>): Promise<void> {
    const st = this.st;
    if (st.busy) return;
    st.busy = true;
    this.#imported = null;
    this.rebuild();
    try {
      await job();
    } catch (cause) {
      st.status = { text: cause instanceof Error ? cause.message : String(cause), tone: "error" };
    } finally {
      st.busy = false;
      this.rebuild();
    }
    const imported = this.#takeImported();
    if (imported !== null) this.imported(imported.deckId, imported.skipped);
  }

  /** The deck the job saved, if any, forgotten as it is read (the job set it across an await, out of the narrowing's sight). */
  #takeImported(): { readonly deckId: string; readonly skipped: number } | null {
    const imported = this.#imported;
    this.#imported = null;
    return imported;
  }

  #env(): ImportEnv {
    return {
      pool: currentPool(),
      poolVersion: POOL_VERSION,
      now: () => new Date().toISOString(),
      newId: () => crypto.randomUUID(),
      existingNames: this.st.savedDecks.map((deck) => deck.name),
    };
  }

  async #apply(outcome: ImportOutcome): Promise<void> {
    const st = this.st;
    if (!outcome.ok) {
      st.status = { text: outcome.problems.map((problem) => problem.message).join(" "), tone: "error" };
      return;
    }
    // In the visit's write order, so a delete pressed meanwhile cannot have its read-back overtaken by this one.
    await inDeckWriteOrder(st, async () => {
      // A failed put rejects (an import error, nothing kept). A failed read-back after the put went through takes the
      // known result instead, so the deck shows once, the input clears and a retry cannot save a second copy.
      await deckStorage().put(outcome.deck);
      st.savedDecks = await readBack(st.savedDecks, (decks) => withDeck(decks, outcome.deck));
    });
    st.pasteText = "";
    st.marvelcdbText = "";
    // Unreadable pasted lines are skipped but never silently: each is named by line number under the success line.
    st.status = { text: importedDeckNote(outcome.deck.name, outcome.warnings), tone: "success" };
    st.selectedDeckId = outcome.deck.id as string;
    st.scrollToDeckId = outcome.deck.id as string;
    this.#imported = { deckId: outcome.deck.id as string, skipped: outcome.warnings.length };
  }
}
