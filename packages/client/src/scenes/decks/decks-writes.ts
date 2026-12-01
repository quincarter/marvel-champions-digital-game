/**
 * The Decks presses that write to deck storage: delete, duplicate, and add a community deck. Each writes, reads the saved
 * decks again and redraws. When storage refuses (an IndexedDB error), busy is cleared, the screen says so, and the list
 * stays as it was. A write that finishes after the player left touches nothing of the page, and no promise rejects.
 */
import type { Deck, DeckId } from "@mc/content";
import { POOL_VERSION } from "../../content/pool.js";
import { t } from "../../i18n/translate.js";
import { deckStorage } from "../../session.js";
import type { ScreenHost } from "../../services/screen-host.js";
import { duplicateDeck } from "../../view/deck-builder-model.js";
import { addCommunityDeck, communityCredit, type CommunityOffer } from "../../view/community-decks-model.js";
import type { DecksBook } from "./decks-book.js";
import type { DecksState } from "./decks-state.js";

/** What a write needs of the Decks visit: its state and list, a redraw, and whether its screen is still up. */
export interface DecksWriter {
  readonly st: DecksState;
  readonly book: DecksBook;
  readonly screen: ScreenHost;
  rebuild(): void;
}

interface Write {
  /** Holds `st.busy` while it runs (a second press waits for this one); cleared however it ends. */
  readonly busy: boolean;
  /** What the screen says when the write is refused. */
  readonly failed: string;
  readonly put: () => Promise<void>;
  /** After the decks were read again, on a screen still up. */
  readonly done: () => void;
}

async function write(w: DecksWriter, op: Write): Promise<void> {
  const { st, screen } = w;
  if (op.busy) st.busy = true;
  let decks: readonly Deck[];
  try {
    try {
      await op.put();
    } catch (error) {
      return refused(w, error, op.failed);
    }
    try {
      decks = await deckStorage().list();
    } catch (error) {
      return refused(w, error, t("decks.listFailed"));
    }
  } finally {
    if (op.busy) st.busy = false;
  }
  if (!screen.alive()) return;
  st.savedDecks = decks;
  op.done();
  w.rebuild();
}

function refused(w: DecksWriter, error: unknown, text: string): void {
  console.error(error);
  if (!w.screen.alive()) return;
  w.st.status = { text, tone: "error" };
  w.rebuild();
}

/** Removes a saved deck (Delete already asked). */
export function deleteSavedDeck(w: DecksWriter, id: DeckId): Promise<void> {
  w.st.status = null;
  return write(w, {
    busy: false,
    failed: t("decks.deleteFailed"),
    put: () => deckStorage().remove(id),
    done: () => {},
  });
}

/** Saves the new deck `copy`, selects it and brings it into view, as an import does, on a list that holds it. */
function saveNew(w: DecksWriter, copy: Deck, failed: string, status: () => string): Promise<void> {
  return write(w, {
    busy: true,
    failed,
    put: () => deckStorage().put(copy),
    done: () => {
      w.st.selectedDeckId = copy.id as string;
      w.st.scrollToDeckId = copy.id as string;
      w.book.setList(null);
      w.st.status = { text: status(), tone: "success" };
    },
  });
}

/** Saves a copy of `deck` under a free name. */
export function duplicateSavedDeck(w: DecksWriter, deck: Deck): Promise<void> {
  const { st } = w;
  if (st.busy) return Promise.resolve();
  const names = st.savedDecks.map((saved) => saved.name);
  const copy = duplicateDeck(deck, crypto.randomUUID(), new Date().toISOString(), names);
  return saveNew(w, copy, t("decks.duplicateFailed"), () => `Duplicated as "${copy.name}".`);
}

/** Adds the player's own editable copy of a community deck. */
export function addCommunityCopy(w: DecksWriter, offer: CommunityOffer): Promise<void> {
  const { st } = w;
  if (st.busy) return Promise.resolve();
  const copy = addCommunityDeck(offer.entry, {
    poolVersion: POOL_VERSION,
    now: () => new Date().toISOString(),
    newId: () => crypto.randomUUID(),
    existingNames: st.savedDecks.map((deck) => deck.name),
  });
  return saveNew(w, copy, t("decks.addFailed"), () =>
    t("decks.community.added", { name: copy.name, credit: communityCredit(offer.entry) }),
  );
}
