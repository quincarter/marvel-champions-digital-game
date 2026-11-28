/** A keyword card's look: a plain card, or a status (Stunned, Confused, Tough) filled in its own colour. */
export type KeywordCardTone = "plain" | "stunned" | "confused" | "tough";

/** One keyword or status card: the term, its definition, and the first card that carries it. Every word arrives translated. */
export interface KeywordCardInput {
  readonly id: string;
  readonly term: string;
  readonly definition: string;
  readonly tone: KeywordCardTone;
  /** "On Spider-Man." and the card it names, for the hover. */
  readonly tail: { readonly text: string; readonly cardId: string } | null;
}

export interface McKeywordCardProps {
  readonly keyword: KeywordCardInput | null;
  readonly tone: KeywordCardTone;
}
