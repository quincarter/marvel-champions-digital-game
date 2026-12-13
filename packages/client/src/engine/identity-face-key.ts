/**
 * The keys the per-card numbers use for an identity's faces (#1424). A hero, its alter ego and a foldable card's inside
 * hero forms are one card with one id, so a count kept per face needs more than the id: the hero face keeps the plain
 * card id, the alter ego is `<card id>#alterEgo`, and an additional hero form (Ant-Man's Giant side) is
 * `<card id>#hero<n>` with `n` its `heroFormIndex`. Any other card is its plain id.
 *
 * Pure and dependency-free: the game record writes the keys, the stats views read them back.
 */

/** A face other than the one the plain card id stands for; a `CardFace` (`art/art-source.ts`) as it is. */
export type OtherIdentityFace =
  | { readonly kind: "alterEgo" }
  | { readonly kind: "heroForm"; /** `heroFormIndex`, 1 or more. */ readonly index: number };

export interface CardFaceRef {
  readonly cardId: string;
  /** Absent: the card's own face (an identity's hero side). */
  readonly face?: OtherIdentityFace;
}

/** The form an identity is in, as `IdentityState` holds it. */
export interface IdentityForm {
  readonly form: "hero" | "alterEgo";
  readonly heroFormIndex: number | null;
}

/** The stats key of a card's face. */
export function cardFaceKeyOf({ cardId, face }: CardFaceRef): string {
  if (!face) return cardId;
  return face.kind === "alterEgo" ? `${cardId}#alterEgo` : `${cardId}#hero${face.index}`;
}

/** The stats key of the face an identity card shows in `form`. */
export function identityFaceKeyOf(cardId: string, { form, heroFormIndex }: IdentityForm): string {
  if (form === "alterEgo") return cardFaceKeyOf({ cardId, face: { kind: "alterEgo" } });
  return heroFormIndex ? cardFaceKeyOf({ cardId, face: { kind: "heroForm", index: heroFormIndex } }) : cardId;
}

/** The card and the face a stats key names; a plain card id (every number kept before the faces were) is itself. */
export function cardFaceOfKey(key: string): CardFaceRef {
  const match = /^(.+)#(?:(alterEgo)|hero([1-9]\d*))$/.exec(key);
  if (!match) return { cardId: key };
  return {
    cardId: match[1]!,
    face: match[2] ? { kind: "alterEgo" } : { kind: "heroForm", index: Number(match[3]) },
  };
}
