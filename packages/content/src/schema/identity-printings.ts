/**
 * Alternate identity printings (issue #1186): a second printing of an identity's hero face that a deck may choose in
 * place of the main one. Not alternate art: a printing has its own card data (The Thing's Guardian printing changes
 * only the hero face's traits; the Future Foundation faces change the stats, hand size, hit points, traits, text and
 * hero ability). A printing may also print its own alter-ego face (`IdentityPrinting.alterEgo`): The Thing's Guardian
 * printing is a pair of faces, 01c (hero) and 01d (alter-ego), so its alter-ego picture follows the choice too. Without
 * one, the alter-ego face is the main printing's. The obligation, the nemesis set, the deckbuilding requirements and
 * the rest of the deck are the identity's own and never change.
 *
 * Two places declare a printing:
 * - a pack's own identity lists its printings on its card record (`HeroIdentityCard.alternatePrintings`);
 * - a pack may print an identity it does not own (a base-game hero's Future Foundation face) in its `printings` data
 *   file (`PackIdentityPrinting`, keyed by the identity's code), merged onto that identity's record when the pool is
 *   built with the pack installed (`withPackPrintings`).
 *
 * Pure data in, data out, like the house rules (`house-rules.ts`): the engine seats the chosen printing by putting
 * `withIdentityPrinting`'s record in the game's card pool (`PlayerSetup.identityPrinting`), so every rule reads the
 * printing's face as the printed one.
 */
import type { AnyCard } from "./cards/index.js";
import type { AlterEgoFace, HeroFace, HeroIdentityCard } from "./cards/identity.js";
import type { Trait } from "./common.js";
import type { CardId } from "./ids.js";

/** A hero face with its traits, as `HeroIdentityCard.hero` holds it. */
export type HeroFaceWithTraits = HeroFace & { readonly traits: readonly Trait[] };

/** An alter-ego face with its traits, as `HeroIdentityCard.alterEgo` holds it. */
export type AlterEgoFaceWithTraits = AlterEgoFace & { readonly traits: readonly Trait[] };

/**
 * The alter-ego face a printing prints alongside its hero face (`IdentityPrinting.alterEgo`): its own picture code, and
 * the alter-ego face fields it changes (none when only the picture differs). `abilities` and `keywords` replace the
 * main face's lists wholesale, as for `hero`.
 */
export interface IdentityPrintingAlterEgo extends Partial<AlterEgoFaceWithTraits> {
  /**
   * The paired alter-ego face's own code, under the same prefix as the printing's (`x.the-thing-dh.01d` beside hero
   * `01c`): its picture is filed under it (`cards/<lang>/<id>.webp`), and it is never a card of its own.
   */
  readonly id: CardId;
}

/**
 * One alternate printing of an identity (`HeroIdentityCard.alternatePrintings`). Every field given replaces the main
 * printing's; every field left out keeps it. A printing that changes only traits is `{ id, name, hero: { traits } }`;
 * one that replaces the whole hero face gives every field of `hero`.
 */
export interface IdentityPrinting {
  /**
   * The printing's own card code, unique in the pool and never a card of its own: its abilities are scripted under it
   * (`<code>.<slug>` in the ability registry) and its picture is filed under it. A pack's printing uses the pack's card
   * prefix (`x.<pack-id>.<number><face letter>`).
   */
  readonly id: CardId;
  /** What the deck builder calls the printing ("Guardian", "Future Foundation"). */
  readonly name: string;
  /** The identity card's subtitle on this printing, when it differs. */
  readonly subtitle?: string;
  /** The identity's hit points on this printing, when they differ. */
  readonly hp?: number;
  /**
   * The hero face fields this printing changes. `abilities` and `keywords` replace the main face's lists wholesale (a
   * printing that keeps a main ability lists its reference again).
   */
  readonly hero?: Partial<HeroFaceWithTraits>;
  /**
   * The printing's own alter-ego face, when it prints one (a paired printing, The Thing's 01c/01d): its picture always
   * stands in for the main alter-ego's, and the fields it gives replace the main alter-ego face's. Absent: the main
   * printing's alter-ego face and picture.
   */
  readonly alterEgo?: IdentityPrintingAlterEgo;
}

/**
 * A printing a pack declares for an identity it may not own (`PackContents.printings`): the identity's code, then the
 * printing itself. Its `id` is under the declaring pack's prefix.
 */
export interface PackIdentityPrinting extends IdentityPrinting {
  readonly identityCardId: CardId;
}

/**
 * `cards` with each pack printing appended to the `alternatePrintings` of the identity it names. A printing whose
 * identity is not in `cards`, or whose id the identity already lists, is skipped, so merging twice changes nothing.
 * Returns `cards` itself when nothing changes, so a caller's cache keyed on the array stays valid.
 */
export function withPackPrintings(
  cards: readonly AnyCard[],
  printings: readonly PackIdentityPrinting[],
): readonly AnyCard[] {
  if (printings.length === 0) return cards;
  const changed = new Map<string, HeroIdentityCard>();
  for (const { identityCardId, ...printing } of printings) {
    const card = changed.get(identityCardId as string) ?? cards.find((one) => one.id === identityCardId);
    if (card?.type !== "hero_identity") continue;
    if (card.alternatePrintings?.some((known) => known.id === printing.id)) continue;
    changed.set(card.id as string, { ...card, alternatePrintings: [...(card.alternatePrintings ?? []), printing] });
  }
  if (changed.size === 0) return cards;
  return cards.map((card) => changed.get(card.id as string) ?? card);
}

/**
 * The picture code of a seat's hero face: the chosen printing's own code (its picture is filed under it,
 * `cards/<lang>/<printing id>.webp`), else the identity's. The alter-ego face's is `alterEgoPrintingPictureCode`.
 */
export const heroFacePictureCode = (identityCardId: string, identityPrinting?: string): string =>
  identityPrinting ?? identityCardId;

/** The printing of `card` with this id, if it has one. */
export function identityPrintingOf(card: HeroIdentityCard, printingId: string): IdentityPrinting | undefined {
  return card.alternatePrintings?.find((printing) => (printing.id as string) === printingId);
}

/**
 * The picture code of a seat's alter-ego face when its chosen printing prints its own (`IdentityPrinting.alterEgo.id`,
 * The Thing's 01d). Undefined for the main printing and for a printing without an alter-ego face: the seat then shows
 * the identity's own alter-ego picture.
 */
export function alterEgoPrintingPictureCode(card: HeroIdentityCard, printingId?: string): string | undefined {
  if (printingId === undefined) return undefined;
  return identityPrintingOf(card, printingId)?.alterEgo?.id as string | undefined;
}

/**
 * `card` as printed by `printingId`: its hero face, alter-ego face, hit points and subtitle replaced where the printing
 * gives them (the alter-ego face's own code, `alterEgo.id`, names its picture and is not a face field).
 * Undefined when the card has no such printing. The result keeps the identity's id, so every deck, obligation and
 * nemesis reference still finds it.
 */
export function withIdentityPrinting(card: HeroIdentityCard, printingId: string): HeroIdentityCard | undefined {
  const printing = identityPrintingOf(card, printingId);
  if (!printing) return undefined;
  return {
    ...card,
    ...(printing.subtitle !== undefined ? { subtitle: printing.subtitle } : {}),
    ...(printing.hp !== undefined ? { hp: printing.hp } : {}),
    hero: { ...card.hero, ...printing.hero },
    ...(printing.alterEgo ? { alterEgo: { ...card.alterEgo, ...alterEgoFields(printing.alterEgo) } } : {}),
  };
}

/** The alter-ego face fields of a printing's alter-ego part: everything but its picture code. */
function alterEgoFields(alterEgo: IdentityPrintingAlterEgo): Partial<AlterEgoFaceWithTraits> {
  const { id: _picture, ...fields } = alterEgo;
  return fields;
}

/** One choice the deck builder offers for an identity: the main printing (`id: null`) or an alternate one. */
export interface IdentityPrintingChoice {
  /** The printing's code, the value a deck stores in `Deck.identityPrinting`; null for the main printing. */
  readonly id: CardId | null;
  /** The printing's display name; the main printing's is its hero face's name (a client may label it "Main"). */
  readonly name: string;
  /** The identity as this printing seats it (`withIdentityPrinting`), for showing its stats and traits. */
  readonly card: HeroIdentityCard;
}

/**
 * The printings a deck with this identity may choose, the main one first. Empty when the card is not an identity or
 * has no alternate printings, so a deck builder shows no picker at all.
 */
export function identityPrintingChoices(card: AnyCard | undefined): readonly IdentityPrintingChoice[] {
  if (card?.type !== "hero_identity" || (card.alternatePrintings?.length ?? 0) === 0) return [];
  return [
    { id: null, name: card.hero.faceName, card },
    ...(card.alternatePrintings ?? []).map((printing) => ({
      id: printing.id,
      name: printing.name,
      card: withIdentityPrinting(card, printing.id) as HeroIdentityCard,
    })),
  ];
}
