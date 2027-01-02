/** A deck's history as it stands on this device: the saves, the decks there are and the stored choices, folded in the worker. */
import type { Deck, DeckId } from "@mc/content";
import { readDeckAssignments } from "../platform/deck-assignments.js";
import { ancestorNameOf, carriedNameOf } from "./ancestor-name.js";
import { historyKeyOf, historyQueryOf, type DeckHistory } from "./deck-history.js";
import { lineageOf, withRecordKept } from "./deck-lineage.js";
import { liveDecksOf } from "./live-decks.js";
import { loadDeckHistory } from "./player-stats-client.js";

export interface DeckHistoryNow {
  readonly history: DeckHistory;
  /** The deck it was copied from, and who the games it carries were played with; null when it is no copy. */
  readonly parentName: string | null;
  readonly carriedName: string | null;
}

/** The history of the record `key`, whose deck is `deck` (saved or not; null once gone). Rejects when storage can't be read. */
export async function readDeckHistory(key: string, deck: Deck | null): Promise<DeckHistoryNow> {
  const [{ appSession, deckStorage }, { currentStarterDecks }] = await Promise.all([
    import("../session.js"),
    import("../content/pool.js"),
  ]);
  const [saves, decks] = await Promise.all([appSession().store.listSaves(), deckStorage().list()]);
  const isLive = liveDecksOf(
    decks,
    currentStarterDecks().map((starter) => starter.id as string),
  );
  const history = await loadDeckHistory(saves, historyQueryOf(key, deck, readDeckAssignments(), isLive));
  const line = deck && lineageOf(deck);
  if (!line) return { history, parentName: null, carriedName: null };
  const deckOf = (ancestor: string): Deck | undefined => decks.find((saved) => historyKeyOf(saved) === ancestor);
  const parent = line.from[0]!;
  return { history, parentName: ancestorNameOf(parent, deckOf(parent.key)), carriedName: carriedNameOf(line, deckOf) };
}

/** Stores the player's answer on the saved deck `id`, as it is now; null when it is gone. Rejects when it can't be saved. */
export async function saveRecordKept(id: string, keep: boolean): Promise<Deck | null> {
  const [{ deckStorage }, { touch }] = await Promise.all([import("../session.js"), import("./deck-builder-model.js")]);
  const stored = await deckStorage().get(id as DeckId);
  if (!stored) return null;
  const next = touch(withRecordKept(stored, keep), new Date().toISOString());
  await deckStorage().put(next);
  return next;
}
