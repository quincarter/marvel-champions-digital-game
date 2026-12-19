/**
 * The order aspects are laid out in wherever cards are grouped by aspect: the deck builder's Aspect sort and the play
 * area's "By aspect" (#1584). A hero's own cards (`hero:<id>`) first, then the four aspects, then 'Pool, then Basic,
 * then anything with none.
 */
export const ASPECT_ORDER: readonly string[] = ["aggression", "justice", "leadership", "protection", "pool", "basic"];

/** Where a printed aspect sorts: 0 for a hero's own card, then `ASPECT_ORDER`, then a card with none or another. */
export function aspectRankOf(aspect: string | null | undefined): number {
  if (aspect?.startsWith("hero:")) return 0;
  const at = aspect == null ? -1 : ASPECT_ORDER.indexOf(aspect);
  return at === -1 ? ASPECT_ORDER.length + 1 : at + 1;
}
