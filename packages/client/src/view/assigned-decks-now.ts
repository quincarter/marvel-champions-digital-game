/** The assignments as they stand on this device: the stored choices, resolved against the saved decks there are now. */
import { carriesOf, NO_LINKS, type RecordLinks } from "./deck-lineage.js";
import { liveDecksOf } from "./live-decks.js";
import type { AssignedDeckNames } from "./past-games-model.js";
import { readDeckAssignments, resolveDeckAssignments, type AssignedKeys } from "../platform/deck-assignments.js";

/** Whether any games were ever moved to a deck: with none, there is nothing to wait for. */
export const hasAssignedDecks = (): boolean => Object.values(readDeckAssignments()).some((entry) => entry.to !== null);

/** Which deck each record counts in, and what the copies carry on, from the decks there are; none when they can't be read. */
export async function recordLinksNow(): Promise<RecordLinks> {
  try {
    const [{ deckStorage }, { currentStarterDecks }] = await Promise.all([
      import("../session.js"),
      import("../content/pool.js"),
    ]);
    const decks = await deckStorage().list();
    const stored = readDeckAssignments();
    const isLive = liveDecksOf(
      decks,
      currentStarterDecks().map((deck) => deck.id as string),
    );
    return { assigned: resolveDeckAssignments(stored, isLive), carries: carriesOf(decks, stored, isLive) };
  } catch {
    return NO_LINKS;
  }
}

/** Null when nothing was ever assigned: the caller then has nothing to wait for. */
export function assignedDecksNow(): Promise<AssignedKeys> | null {
  if (!hasAssignedDecks()) return null;
  return recordLinksNow().then(({ assigned }) => assigned);
}

/** The names Past games shows for games moved to a deck, or undefined with none. */
export async function assignedDeckNamesNow(): Promise<AssignedDeckNames | undefined> {
  const pending = assignedDecksNow();
  if (!pending) return undefined;
  try {
    const [assigned, { deckStorage }, { assignedDeckNamesOf }, { currentStarterDecks }, { unnamedDeckTitle }] =
      await Promise.all([
        pending,
        import("../session.js"),
        import("./past-games-model.js"),
        import("../content/pool.js"),
        import("./unnamed-deck-title.js"),
      ]);
    const names = new Map<string, string>([
      ...currentStarterDecks().map((deck) => [`starter:${deck.id as string}`, deck.name] as const),
      ...(await deckStorage().list()).map(
        (deck) => [`custom:${deck.id as string}`, deck.name.trim() || unnamedDeckTitle(deck)] as const,
      ),
    ]);
    return assignedDeckNamesOf(assigned, (key) => names.get(key));
  } catch {
    return undefined;
  }
}
