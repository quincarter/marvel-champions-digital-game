import type { GameEvent } from "@mc/engine";

/**
 * The events from before the game's first command (its creation: the seed, the setup reveals), as the session store
 * keeps them for the whole game (#1358): the start's own update (command count 0, with the `gameCreated` event), or a
 * catch-up's history less its trail's events (a guest's open, a resumed save) when that part holds the creation.
 * Otherwise, the ones already known: a later update (a version-0 republish, an Undo back to the start) carries none.
 */
export function creationEventsOf(
  update: {
    readonly version: number;
    readonly events: readonly GameEvent[];
    readonly history?: readonly GameEvent[];
    readonly trail?: readonly { readonly events: readonly GameEvent[] }[];
  },
  known: readonly GameEvent[] | null,
): readonly GameEvent[] | null {
  const isCreation = (events: readonly GameEvent[]): boolean => events.some((event) => event.type === "gameCreated");
  if (update.version === 0 && isCreation(update.events)) return update.events;
  const { history, trail } = update;
  if (history && trail && trail.length >= update.version) {
    const commandEvents = trail.reduce((sum, entry) => sum + entry.events.length, 0);
    const before = history.slice(0, Math.max(0, history.length - commandEvents));
    if (isCreation(before)) return before;
  }
  return known;
}
