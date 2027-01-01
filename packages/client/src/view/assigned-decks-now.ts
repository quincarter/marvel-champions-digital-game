/** The assignments as they stand on this device: the stored choices, resolved against the saved decks there are now. */
import { liveDecksOf } from "./live-decks.js";
import type { AssignedDeckNames } from "./past-games-model.js";
import { readDeckAssignments, resolveDeckAssignments, type AssignedKeys } from "../platform/deck-assignments.js";

/** Null when nothing was ever assigned: the caller then has nothing to wait for. */
export function assignedDecksNow(): Promise<AssignedKeys> | null {
  const stored = readDeckAssignments();
  if (!Object.values(stored).some((entry) => entry.to !== null)) return null;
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
    const [assigned, { deckStorage }, { assignedDeckNamesOf }, { currentStarterDecks }] = await Promise.all([
      pending,
      import("../session.js"),
      import("./past-games-model.js"),
      import("../content/pool.js"),
    ]);
    const names = new Map<string, string>([
      ...currentStarterDecks().map((deck) => [`starter:${deck.id as string}`, deck.name] as const),
      ...(await deckStorage().list()).map((deck) => [`custom:${deck.id as string}`, deck.name] as const),
    ]);
    return assignedDeckNamesOf(assigned, (key) => names.get(key));
  } catch {
    return undefined;
  }
}
