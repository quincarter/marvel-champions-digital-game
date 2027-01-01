/** The assignments as they stand on this device: the stored choices, resolved against the saved decks there are now. */
import { liveDecksOf } from "./live-decks.js";
import type { AssignedDeckNames } from "./past-games-model.js";
import { readDeckAssignments, resolveDeckAssignments, type AssignedKeys } from "../platform/deck-assignments.js";

/** Whether any games were ever moved to a deck: with none, there is nothing to wait for. */
export const hasAssignedDecks = (): boolean => Object.values(readDeckAssignments()).some((entry) => entry.to !== null);

/** Null when nothing was ever assigned: the caller then has nothing to wait for. */
export function assignedDecksNow(): Promise<AssignedKeys> | null {
  if (!hasAssignedDecks()) return null;
  const stored = readDeckAssignments();
  return (async () => {
    try {
      const [{ deckStorage }, { currentStarterDecks }] = await Promise.all([
        import("../session.js"),
        import("../content/pool.js"),
      ]);
      const precons = currentStarterDecks().map((deck) => deck.id as string);
      return resolveDeckAssignments(stored, liveDecksOf(await deckStorage().list(), precons));
    } catch {
      return {};
    }
  })();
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
