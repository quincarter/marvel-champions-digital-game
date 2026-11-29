/**
 * Import from MarvelCDB in the room deck picker: whether its link row is open, what is typed in it, and the fetch under way.
 * Busy until the deck is saved and the list reloaded, not just until MarvelCDB answers: a second Enter during a slow write
 * would otherwise store the deck twice (`view/import-flight.ts`). An answer for an older import or visit is dropped.
 */
import { ImportFlight } from "../../view/import-flight.js";
import type { PickerDecks } from "./picker-decks.js";

export interface ImportHooks {
  /** The scene is still up. */
  readonly alive: () => boolean;
  /** Says in words what happened (the note above the list). */
  readonly say: (text: string) => void;
  /** Reads the decks again and opens `id`'s details. */
  readonly reload: (id: string) => Promise<void>;
  readonly redraw: () => void;
}

export class PickerImport {
  open = false;
  text = "";
  readonly flight = new ImportFlight();
  /** Bumped on every import and every visit. */
  #gen = 0;

  /** A new visit, or the scene leaving: an answer still on its way is dropped. */
  reset(): void {
    this.open = false;
    this.text = "";
    this.#gen += 1;
  }

  /** Fetches the deck typed in the link row, saves it on this device and opens its details. */
  async run(decks: PickerDecks, hooks: ImportHooks): Promise<void> {
    if (this.flight.busy) return;
    const gen = ++this.#gen;
    const current = (): boolean => hooks.alive() && gen === this.#gen;
    await this.flight.run(async () => {
      hooks.redraw();
      try {
        const result = await decks.importFrom(this.text);
        if (!current()) return;
        if (!result.ok) {
          hooks.say(result.message);
          return;
        }
        this.open = false;
        this.text = "";
        hooks.say(result.note);
        await hooks.reload(result.id);
      } catch (cause) {
        if (current()) hooks.say(cause instanceof Error ? cause.message : String(cause));
      }
    });
    if (current()) hooks.redraw();
  }
}
