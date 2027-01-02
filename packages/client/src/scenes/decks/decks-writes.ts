/**
 * The Decks presses that write to deck storage: delete, duplicate, and add a community deck. Each writes, reads the saved
 * decks again and redraws, one after another per visit. When a read-back fails after the write went through, the list
 * takes the write's known result instead. When storage refuses the write (an IndexedDB error), busy is cleared, the
 * screen says so, and the list stays as it was. A write that finishes after the player left touches nothing of the page,
 * and no promise rejects.
 */
import type { Deck, DeckId } from "@mc/content";
import { POOL_VERSION } from "../../content/pool.js";
import { artLanguageNow } from "../../art/art-source.js";
import { t, tPlural } from "../../i18n/translate.js";
import { deckStorage } from "../../session.js";
import type { ScreenHost } from "../../services/screen-host.js";
import { duplicateDeck } from "../../view/deck-builder-model.js";
import { historyKeyOf } from "../../view/deck-history.js";
import { redated } from "../../view/deck-lineage.js";
import { deckDisplayName } from "../../view/deck-names.js";
import { deckKeyToString, shownRecordOf, type DeckRecord } from "../../view/results-history.js";
import { unnamedDeckTitle } from "../../view/unnamed-deck-title.js";
import { addCommunityDeck, communityCredit, type CommunityOffer } from "../../view/community-decks-model.js";
import type { DecksBook } from "./decks-book.js";
import type { DecksState } from "./decks-state.js";

/** What a write needs of the Decks visit: its state and list, a redraw, and whether its screen is still up. */
export interface DecksWriter {
  readonly st: DecksState;
  readonly book: DecksBook;
  readonly screen: ScreenHost;
  rebuild(): void;
  /** Counts the games again: a deck that came or went changes whose record they are in (#1827). */
  recount(): void;
}

interface Write {
  /** Holds `st.busy` while it runs (a second press waits for this one); cleared however it ends. */
  readonly busy: boolean;
  /** What the screen says when the write is refused. */
  readonly failed: string;
  readonly put: () => Promise<void>;
  /** The saved decks as this write leaves them, used when the write is committed but the read-back fails. */
  readonly apply: (decks: readonly Deck[]) => readonly Deck[];
  /** After the decks were read again, on a screen still up. */
  readonly done: () => void;
}

/**
 * One chain of writes per Decks visit: each write, with its read-back, starts only after the one before it has finished,
 * so a later read-back can never be overtaken by an earlier one (a deleted deck coming back, a new copy missing).
 * Delete stays out of the busy gate (its own two-press confirm guards it); it queues like the rest.
 */
const queues = new WeakMap<DecksState, Promise<void>>();

function write(w: DecksWriter, op: Write): Promise<void> {
  if (op.busy) w.st.busy = true;
  return inDeckWriteOrder(w.st, () => exec(w, op));
}

/**
 * Runs `job` (a deck storage write and its read-back) in this visit's write order: at once with nothing ahead of it (in the
 * same turn as the press), otherwise after the last one. The import (`decks-import.ts`) goes through it too. Rejects as
 * `job` does; a rejection does not hold up the writes after it.
 */
export function inDeckWriteOrder(st: DecksState, job: () => Promise<void>): Promise<void> {
  const ahead = queues.get(st);
  const run = ahead ? ahead.then(job) : job();
  // One hop after the write, so the chain is clear again before whoever awaited the write carries on.
  const clear = (): void => {
    if (queues.get(st) === tail) queues.delete(st);
  };
  const tail: Promise<void> = run.then(clear, clear);
  queues.set(st, tail);
  return run;
}

/**
 * The saved decks read again after a committed write. When only the read fails, the write's known result (`apply` on the
 * list on screen) stands in, so the player cannot repeat a write that already went through; the next read reconciles.
 */
export async function readBack(
  current: readonly Deck[],
  apply: (decks: readonly Deck[]) => readonly Deck[],
): Promise<readonly Deck[]> {
  try {
    return await deckStorage().list();
  } catch (error) {
    console.error(error);
    return apply(current);
  }
}

/** `apply` for a deck added by id: the list with `deck` once (never twice). */
export function withDeck(decks: readonly Deck[], deck: Deck): readonly Deck[] {
  return decks.some((saved) => saved.id === deck.id) ? decks : [...decks, deck];
}

async function exec(w: DecksWriter, op: Write): Promise<void> {
  const { st, screen } = w;
  let decks: readonly Deck[];
  try {
    try {
      await op.put();
    } catch (error) {
      return refused(w, error, op.failed);
    }
    decks = await readBack(st.savedDecks, op.apply);
  } finally {
    if (op.busy) st.busy = false;
  }
  if (!screen.alive()) return;
  st.savedDecks = decks;
  w.recount();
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
    apply: (decks) => decks.filter((saved) => saved.id !== id),
    done: () => {},
  });
}

/** Saves the new deck `copy`, selects it and brings it into view, as an import does, on a list that holds it. */
function saveNew(w: DecksWriter, copy: Deck, failed: string, status: () => string): Promise<void> {
  return write(w, {
    busy: true,
    failed,
    put: () => deckStorage().put(copy),
    apply: (decks) => withDeck(decks, copy),
    done: () => {
      w.st.selectedDeckId = copy.id as string;
      w.st.scrollToDeckId = copy.id as string;
      w.book.setList(null);
      w.st.status = { text: status(), tone: "success" };
    },
  });
}

const recordOf = (st: DecksState, deck: Deck): DeckRecord | undefined =>
  st.history?.decks.find((record) => deckKeyToString(record.key) === historyKeyOf(deck));

/** `copy` of `deck`, dated after every game `deck` has here (#1827). */
const datedCopy = (st: DecksState, deck: Deck, copy: Deck): Deck =>
  redated(copy, recordOf(st, deck)?.newestStart ?? null);

/** Saves a copy of `deck` under a free name. */
export function duplicateSavedDeck(w: DecksWriter, deck: Deck): Promise<void> {
  const { st } = w;
  if (st.busy) return Promise.resolve();
  const names = st.savedDecks.map((saved) => saved.name);
  const copy = datedCopy(st, deck, duplicateDeck(deck, crypto.randomUUID(), new Date().toISOString(), names));
  const record = recordOf(st, deck);
  const shown = record && shownRecordOf(record);
  const games = shown ? shown.wins + shown.losses : 0;
  return saveNew(w, copy, t("decks.duplicateFailed"), () =>
    games > 0
      ? tPlural("decks.duplicatedKept", games, {
          name: copy.name,
          deck: deckDisplayName(deck, artLanguageNow()).trim() || unnamedDeckTitle(deck),
        })
      : t("decks.duplicated", { name: copy.name }),
  );
}

/** Adds the player's own editable copy of a community deck. */
export function addCommunityCopy(w: DecksWriter, offer: CommunityOffer): Promise<void> {
  const { st } = w;
  if (st.busy) return Promise.resolve();
  const added = addCommunityDeck(offer.entry, {
    poolVersion: POOL_VERSION,
    now: () => new Date().toISOString(),
    newId: () => crypto.randomUUID(),
    existingNames: st.savedDecks.map((deck) => deck.name),
  });
  const copy = datedCopy(st, offer.option.deck, added);
  return saveNew(w, copy, t("decks.addFailed"), () =>
    t("decks.community.added", { name: copy.name, credit: communityCredit(offer.entry) }),
  );
}
