/**
 * Which printed cards an app card stands for, in the whole-game catalog's own unit (`catalog.ts`,
 * `scripts/generate-catalog.ts`).
 *
 * The app and MarvelCDB carve cards up differently. MarvelCDB lists a villain's stages, a main scheme's two sides and
 * a double-sided treachery as separate records; the app folds a villain's stages into one card and splits a few cards
 * MarvelCDB keeps whole. Both sides agree on the printed code, though (`01095`, `01117a`), and the app keeps it in its
 * ids and in every face's scan path, so counting printed codes on both sides compares like with like.
 *
 * Import-free apart from a type, so the Node-run generator and the browser bundle share it.
 */
import type { AnyCard } from "../schema/cards/index.js";

/** A printed code without its face letter: `01001a` and `01001b` are both the card `01001`. */
export const printedCodeOf = (code: string): string => code.replace(/[a-z]$/, "");

const SCAN_PATH = /\/cards\/(\d{5}[a-z]?)\.png$/;

/** Where the raw records and the printed cards differ, by printed code. */
export interface CatalogCorrections {
  /** Printed cards with no raw record, which count all the same. */
  readonly unlisted: ReadonlySet<string>;
  /** Raw records that are no printed card, which do not count. */
  readonly unprinted: ReadonlySet<string>;
}

/**
 * The corrections the real catalog is counted with. `catalog.test.ts` checks both lists against the app's cards and the
 * records the ingest dropped.
 *
 * - 31002: Peni Parker's own card, printed apart from SP//dr's (`scripts/marvelcdb/curation/spdr.ts`). MarvelCDB has no
 *   record of it.
 * - 10098: a second record of The Rise of Red Skull's Shang-Chi ally, whose real card is 04098 (`ignoredRecords` in
 *   `scripts/marvelcdb/curation/trors.ts`).
 */
export const CATALOG_CORRECTIONS: CatalogCorrections = {
  unlisted: new Set(["31002"]),
  unprinted: new Set(["10098"]),
};

/**
 * Every printed card `card` stands for: its own id, plus every face it carries a scan of (a villain's later stages, a
 * scheme's back), each as a catalog code — face letters dropped, and a reprint resolved to the card it reprints.
 */
export function printedCodesOfCard(card: AnyCard, reprints: Readonly<Record<string, string>>): Set<string> {
  const codes = new Set<string>();
  const add = (code: string): void => {
    const printed = printedCodeOf(code);
    codes.add(reprints[printed] ?? printed);
  };
  if (/^\d{5}[a-z]?$/.test(String(card.id))) add(String(card.id));
  const visit = (value: unknown): void => {
    if (typeof value === "string") {
      const match = SCAN_PATH.exec(value);
      if (match) add(match[1]!);
    } else if (Array.isArray(value)) {
      for (const item of value) visit(item);
    } else if (value !== null && typeof value === "object") {
      for (const item of Object.values(value)) visit(item);
    }
  };
  visit(card);
  return codes;
}

/** The fields of a cached MarvelCDB pack (`raw/marvelcdb/<pack>.json`) the catalog reads. */
export interface RawCatalogPack {
  readonly cards: readonly { readonly code: string; readonly duplicate_of_code?: string | null }[];
}

export interface Catalog {
  readonly packCount: number;
  /** Every printed card's code, reprints left out. */
  readonly codes: ReadonlySet<string>;
  readonly cardCount: number;
  readonly reprints: Readonly<Record<string, string>>;
}

/**
 * Counts the catalog from the cached packs: one per printed code. Reprints are left out and map to their original.
 * `corrections` adds the printed cards the packs lack and leaves out the records of no printed card.
 */
export function catalogOf(packs: readonly RawCatalogPack[], corrections?: CatalogCorrections): Catalog {
  const cards = new Set<string>(corrections?.unlisted);
  const reprints: Record<string, string> = {};
  for (const pack of packs) {
    for (const card of pack.cards) {
      const code = printedCodeOf(card.code);
      if (corrections?.unprinted.has(code)) continue;
      if (card.duplicate_of_code) reprints[code] = printedCodeOf(card.duplicate_of_code);
      else cards.add(code);
    }
  }
  // A reprint of a reprint (43027 reprints 36026, itself a reprint of 05023) resolves to the original in one hop.
  for (const code of Object.keys(reprints)) {
    const seen = new Set<string>([code]);
    let root = reprints[code]!;
    while (reprints[root] !== undefined && !seen.has(root)) {
      seen.add(root);
      root = reprints[root]!;
    }
    reprints[code] = root;
  }
  return { packCount: packs.length, codes: cards, cardCount: cards.size, reprints };
}
