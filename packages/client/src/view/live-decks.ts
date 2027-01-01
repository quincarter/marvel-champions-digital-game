/**
 * Which record keys have a deck now (#1827): the saved decks (`custom:<id>`) and the precons the app offers, a loaded
 * pack's included (`starter:<id>`). Every reader of the assignments asks this one function, so a removed deck or pack
 * gives its games up on all of them alike (`resolveDeckAssignments`).
 */
export function liveDecksOf(
  saved: readonly { readonly id: string }[],
  preconIds: readonly string[],
): (key: string) => boolean {
  const keys = new Set([...saved.map((deck) => `custom:${deck.id}`), ...preconIds.map((id) => `starter:${id}`)]);
  return (key) => keys.has(key);
}
