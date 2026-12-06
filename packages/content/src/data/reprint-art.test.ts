/**
 * A reprint borrows its first printing's picture (`reprintImages` in scripts/marvelcdb/normalize/art.ts), and that
 * picture must be the reprinted card's own, not another card that shares the name. Wolverine's basic Colossus (35021)
 * showed Magik's Colossus (45031) and Ironheart's Agent 13 (29022) showed Captain America's Agent 13 (03002), because
 * the generated data predated the lookup by `duplicate_of_code` (issue #1281).
 */
import { describe, expect, it } from "vitest";
import { CATALOG_REPRINTS } from "./catalog.js";
import { printedCodeOf } from "./catalog-codes.js";
import { PLAYABLE_CARDS } from "./index.js";

/** The first printing a code reprints, following reprints of reprints (Endurance 43027 → 36026 → 05023). */
const firstPrinting = (code: string): string => {
  let current = printedCodeOf(code);
  for (let hops = 0; CATALOG_REPRINTS[current] && hops < 10; hops++) current = CATALOG_REPRINTS[current]!;
  return current;
};

const BUNDLED = /^\/bundles\/cards\/([^/.]+)\.(?:jpg|png)$/;

describe("reprint art", () => {
  it("shows every reprint with a picture of the same printed card", () => {
    const wrong = PLAYABLE_CARDS.flatMap((card) => {
      const code = String(card.id);
      if (!CATALOG_REPRINTS[printedCodeOf(code)] || !("images" in card)) return [];
      const front = (card.images as { front?: unknown } | undefined)?.front;
      const pictured = typeof front === "string" ? BUNDLED.exec(front)?.[1] : undefined;
      if (!pictured || firstPrinting(pictured) === firstPrinting(code)) return [];
      return [`${code} ${card.name} → ${pictured}`];
    });
    expect(wrong).toEqual([]);
  });

  it("shows Wolverine's Colossus as the basic Colossus ally, not Magik's", () => {
    const colossus = PLAYABLE_CARDS.find((card) => String(card.id) === "35021");
    expect(colossus && "images" in colossus ? colossus.images?.front : undefined).toBe("/bundles/cards/32048.png");
  });
});
