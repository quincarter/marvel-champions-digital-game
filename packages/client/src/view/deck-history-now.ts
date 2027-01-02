/** A deck's history as it stands on this device: the saves, the decks there are and the stored choices, folded in the worker. */
import type { Deck, DeckId } from "@mc/content";
import { artLanguageNow } from "../art/art-source.js";
import { readDeckAssignments } from "../platform/deck-assignments.js";
import { deckKeyToString } from "./deck-attribution.js";
import { historyQueryOf, type DeckHistory } from "./deck-history.js";
import { lineageOf, withRecordKept } from "./deck-lineage.js";
import { deckDisplayName } from "./deck-names.js";
import { liveDecksOf } from "./live-decks.js";
import { loadDeckHistory } from "./player-stats-client.js";

export interface DeckHistoryNow {
  readonly history: DeckHistory;
  /** The deck it was copied from, by the name it has now, or the one it had then; null when it is no copy. */
  readonly parentName: string | null;
}

/** The history of the record `key`, whose deck is `deck` (saved or not; null once gone). Rejects when storage can't be read. */
export async function readDeckHistory(key: string, deck: Deck | null): Promise<DeckHistoryNow> {
  const [{ appSession, deckStorage }, { currentStarterDecks }, { preconDecks }] = await Promise.all([
    import("../session.js"),
    import("../content/pool.js"),
    import("./deck-list-model.js"),
  ]);
  const [saves, decks] = await Promise.all([appSession().store.listSaves(), deckStorage().list()]);
  const isLive = liveDecksOf(
    decks,
    currentStarterDecks().map((starter) => starter.id as string),
  );
  const history = await loadDeckHistory(saves, historyQueryOf(key, deck, readDeckAssignments(), isLive));
  const parent = deck && lineageOf(deck)?.from[0];
  if (!parent) return { history, parentName: null };
  const now =
    decks.find((saved) => `custom:${saved.id as string}` === parent.key) ??
    preconDecks().find(
      ({ source }) =>
        source.kind === "precon" &&
        deckKeyToString({ kind: "starter", starterDeckId: source.starterDeckId as string }) === parent.key,
    );
  return { history, parentName: (now && deckDisplayName(now, artLanguageNow()).trim()) || parent.name };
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
