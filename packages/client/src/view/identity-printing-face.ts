/**
 * A hero or alter-ego face that names an identity printing (`{ kind: "hero" | "alterEgo", printing }`, issue #1186) shows
 * that printing's own record: its stats, traits and ability text, not the main printing's (a paired printing's
 * alter-ego face, The Thing's 01d, may print its own). A game's seated identity already is that record (the
 * card pool holds it as the printing seats it); a card named by id outside a game (the deck builder's printing options,
 * Inspect on a bare id) is the identity's main record, so the printing is applied here. Idempotent either way.
 */
import { withIdentityPrinting, type AnyCard } from "@mc/content";
import type { CardFace } from "../art/art-source.js";

/** `card` as `face` prints it: the identity as its printing seats it for a face naming one, else `card` itself. */
export function cardForFace<Card extends AnyCard | undefined>(card: Card, face: CardFace | undefined): Card {
  if (card?.type !== "hero_identity" || (face?.kind !== "hero" && face?.kind !== "alterEgo") || !face.printing)
    return card;
  return (withIdentityPrinting(card, face.printing) as Card | undefined) ?? card;
}
