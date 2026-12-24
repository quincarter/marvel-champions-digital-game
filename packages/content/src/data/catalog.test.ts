/**
 * The whole-game catalog (`catalog.ts`) against the MarvelCDB cache it was generated from, and the app's own cards
 * against the catalog: every card the app ships must count as some printed card, or the Title footer's "N / M cards
 * live" could run past M.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CATALOG_CARD_COUNT, CATALOG_PACK_COUNT, CATALOG_REPRINTS } from "./catalog.js";
import {
  CATALOG_CORRECTIONS,
  catalogOf,
  printedCodeOf,
  printedCodesOfCard,
  type RawCatalogPack,
} from "./catalog-codes.js";
import { DATA_ONLY_CARDS, PLAYABLE_CARDS } from "./index.js";
import type { DroppedSourceRecord } from "./types.js";

const rawDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "raw", "marvelcdb");
// Cards MarvelCDB lacks (`raw/hallofheroes/<pack>.json`, generated from `addedRecords`) join the pack of the same name.
const addedDir = join(rawDir, "..", "hallofheroes");
const addedNames = new Set(existsSync(addedDir) ? readdirSync(addedDir) : []);
const packs: RawCatalogPack[] = readdirSync(rawDir)
  .filter((name) => name.endsWith(".json"))
  .map((name) => {
    const pack = JSON.parse(readFileSync(join(rawDir, name), "utf8")) as RawCatalogPack;
    if (!addedNames.has(name)) return pack;
    const added = JSON.parse(readFileSync(join(addedDir, name), "utf8")) as RawCatalogPack;
    return { ...pack, cards: [...pack.cards, ...added.cards] };
  });
// A scan-only pack (raw/hallofheroes file with no MarvelCDB file, e.g. Shadowland) is a pack of its own, counted from
// what the raw file holds.
const marvelcdbNames = new Set(readdirSync(rawDir));
for (const name of [...addedNames].filter((n) => n.endsWith(".json") && !marvelcdbNames.has(n)).sort())
  packs.push(JSON.parse(readFileSync(join(addedDir, name), "utf8")) as RawCatalogPack);
const catalog = catalogOf(packs, CATALOG_CORRECTIONS);

describe("card catalog", () => {
  it("matches the MarvelCDB cache (re-run `pnpm --filter @mc/content run catalog` if not)", () => {
    expect(CATALOG_PACK_COUNT).toBe(catalog.packCount);
    expect(CATALOG_CARD_COUNT).toBe(catalog.cardCount);
    expect(CATALOG_REPRINTS).toEqual(catalog.reprints);
  });

  it("counts a double-sided card once and leaves reprints out", () => {
    const counted = catalogOf([
      {
        cards: [
          { code: "01001a" },
          { code: "01001b" },
          { code: "01002" },
          { code: "04010", duplicate_of_code: "01002" },
        ],
      },
    ]);
    expect(counted.cardCount).toBe(2);
    expect(counted.reprints).toEqual({ "04010": "01002" });
    expect(printedCodeOf("01117a")).toBe("01117");
  });

  it("maps every playable card to printed cards that are in the catalog", () => {
    // Collected and compared with [] rather than a boolean, so a failure names each card and the code it maps to.
    const outside = PLAYABLE_CARDS.flatMap((card) =>
      [...printedCodesOfCard(card, CATALOG_REPRINTS)]
        .filter((code) => !catalog.codes.has(code))
        .map((code) => `${String(card.id)} → ${code}`),
    );
    expect(outside).toEqual([]);
    for (const card of PLAYABLE_CARDS) expect(printedCodesOfCard(card, CATALOG_REPRINTS).size).toBeGreaterThan(0);
  });

  it("counts no record the ingest dropped, unless a card in the app stands for its code", async () => {
    // A dropped aggregate (04128) shares its code with the faces the app does ship (04128a/04128b), so it still counts.
    // A dropped record that is no printed card (10098) has no card behind it and would leave the footer one short.
    const dataDir = dirname(fileURLToPath(import.meta.url));
    const dropped: string[] = [];
    for (const pack of readdirSync(dataDir)) {
      if (!existsSync(join(dataDir, pack, "provenance.ts"))) continue;
      const module = (await import(`./${pack}/provenance.ts`)) as Record<string, readonly DroppedSourceRecord[]>;
      for (const [name, records] of Object.entries(module))
        if (name.endsWith("_DROPPED_SOURCE_RECORDS")) dropped.push(...records.map((record) => record.marvelcdbCode));
    }
    // Only a record the ingest dropped may be left out, so a real card cannot slip off the total.
    expect(dropped).toEqual(expect.arrayContaining([...CATALOG_CORRECTIONS.unprinted]));
    const shipped = new Set(
      [...PLAYABLE_CARDS, ...DATA_ONLY_CARDS].flatMap((card) => [...printedCodesOfCard(card, CATALOG_REPRINTS)]),
    );
    expect(
      dropped.filter((code) => catalog.codes.has(printedCodeOf(code)) && !shipped.has(printedCodeOf(code))),
    ).toEqual([]);
  });

  it("lists as missing from MarvelCDB only cards the app has (Peni Parker, 31002)", () => {
    const shipped = new Set(PLAYABLE_CARDS.flatMap((card) => [...printedCodesOfCard(card, CATALOG_REPRINTS)]));
    for (const code of CATALOG_CORRECTIONS.unlisted) expect(shipped).toContain(code);
  });

  it("adds an unlisted card and leaves out an unprinted record", () => {
    const counted = catalogOf([{ cards: [{ code: "01001a" }, { code: "01002" }] }], {
      unlisted: new Set(["01003"]),
      unprinted: new Set(["01002"]),
    });
    expect([...counted.codes].sort()).toEqual(["01001", "01003"]);
    expect(counted.cardCount).toBe(2);
  });

  it("folds a villain's later stages into the villain card that carries their scans", () => {
    const rhino = PLAYABLE_CARDS.find((card) => String(card.id) === "01094");
    expect(rhino).toBeDefined();
    expect([...printedCodesOfCard(rhino!, CATALOG_REPRINTS)]).toEqual(expect.arrayContaining(["01094", "01095"]));
  });
});
