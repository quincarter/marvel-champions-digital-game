import { beforeAll, describe, expect, test } from "vitest";
import type { AnyCard } from "@mc/content";
import { POOL_CARDS, POOL_PACKS } from "../content/pool.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { withSearchClauses } from "./card-pool-search.js";
import { cardNamesReady, loadCardNames } from "./card-names.js";
import { cardTextReady, resetCardTextForTest } from "./card-text.js";
import type { PackInfo } from "./deck-builder-model.js";
import { prepareDocuments, rankDocuments } from "./deck-search.js";
import { setCardArtStyle } from "../art/art-source.js";
import { cardInspectModel, writtenRulesOf } from "./inspect-model.js";
import { flavorOf, textOf } from "./localized-face.js";
import { v2WordingsOf } from "./v2-wording.js";
import { loadSearchTables } from "./search-tables.js";
import { poolSearchDocuments } from "./pool-documents.js";
import { matchesClauses, parsePoolQuery } from "./pool-query.js";
import { searchHelpRows } from "./search-help.js";
import { localizedTraitOf } from "./trait-names.js";
import {
  loadSpanishSearch,
  resetSpanishSearchForTest,
  searchFacesOf,
  spanishFaceOf,
  spanishSearchReady,
  spanishWordsOf,
} from "./spanish-search.js";

const PACKS: readonly PackInfo[] = POOL_PACKS.map((pack) => ({
  code: pack.code as string,
  name: pack.name,
  cycleId: pack.cycleId as string,
  cycleName: pack.cycleId as string,
}));

const found = (query: string, lang: "en" | "es"): readonly string[] => {
  const { clauses } = parsePoolQuery(query);
  return POOL_CARDS.filter((card) => matchesClauses(card, clauses, PACKS, lang)).map((card) => card.id as string);
};
const cardOf = (id: string): AnyCard => POOL_CARDS.find((card) => (card.id as string) === id)!;

describe("before the Spanish tables are in", () => {
  test("a card has no Spanish words, and a failed load is not kept", async () => {
    resetCardTextForTest();
    resetSpanishSearchForTest();
    expect(spanishSearchReady("es")).toBe(false);
    expect(spanishSearchReady("en")).toBe(true);
    expect(found("x:cambies", "es")).toEqual([]);
    expect(await loadSpanishSearch("es", () => Promise.reject(new Error("offline")))).toBe(false);
    expect(spanishSearchReady("es")).toBe(false);
    expect(found("t:ally", "es")).toEqual(found("t:ally", "en"));
  });
});

describe("searching with the card language in Spanish (issue #1655)", () => {
  beforeAll(async () => {
    expect(await loadSearchTables("es")).toBe(true);
    await loadCardNames("es");
    expect(cardTextReady("es") && cardNamesReady("es")).toBe(true);
  });

  // Issue #1827: traits only community cards print, so no Spanish card of the pool carried the word.
  test("a community card's trait is shown and found by its printed Spanish word", () => {
    const base = cardOf("01002");
    const torch = { ...base, traits: ["FANTASTIC FOUR", "FIRE"] } as unknown as AnyCard;
    expect(localizedTraitOf("FANTASTIC FOUR", "es")).toBe("4 Fantásticos");
    const { clauses } = parsePoolQuery("trait:fuego");
    expect(matchesClauses(torch, clauses, PACKS, "es")).toBe(true);
    expect(matchesClauses(base, clauses, PACKS, "es")).toBe(false);
    expect(spanishWordsOf(torch).traits).toEqual(expect.arrayContaining(["Fuego"]));
  });

  test("Spanish and accented field names parse in every language", () => {
    expect(
      parsePoolQuery("coste<3 tipo:aliado Ambientación:x unica:sí ÚNICO:no oleada:core int>=2 pv>=1").clauses,
    ).toEqual(parsePoolQuery("o<3 t:aliado v:x u:sí u:no y:core thw>=2 h>=1").clauses);
    expect(parsePoolQuery("rasgo:x clave:x texto:x aspecto:x paquete:x atq>1").clauses.map((c) => c.field)).toEqual([
      "trait",
      "keyword",
      "text",
      "aspect",
      "pack",
      "atk",
    ]);
    expect(parsePoolQuery("qué:1 constructor:x")).toEqual({ text: "qué:1 constructor:x", clauses: [] });
  });

  test("x:cambies reads the Spanish rules text, in Spanish only", () => {
    expect(found("x:cambies", "es").length).toBeGreaterThan(0);
    expect(found("x:cambies", "en")).toEqual([]);
  });

  test.each([
    ["t:aliado", "t:ally"],
    ["k:vengador", "k:avenger"],
    ["kw:guardia", "kw:guard"],
    ["f:liderazgo", "f:leadership"],
    ["f:básica", "f:basic"],
    ["u:sí", "u:1"],
    ["u:falso", "u:0"],
    ["paquete:básica", "e:core"],
    ["paquete:buscados", 'e:"most wanted"'],
    ['paquete:"duende verde"', 'e:"green goblin"'],
    ['e:"motivos siniestros"', 'e:"sinister motives"'],
  ])("%s finds what %s does", (spanish, english) => {
    const want = found(english, "es");
    expect(want.length).toBeGreaterThan(0);
    const got = new Set(found(spanish, "es"));
    expect(want.filter((id) => !got.has(id))).toEqual([]);
  });

  test.each(["t:ally", "t:event", "t:support", "t:upgrade", "k:shield", "k:spy", "kw:uses", "f:justice", "f:hero"])(
    "%s finds the same cards in both languages",
    (query) => expect(found(query, "es")).toEqual(found(query, "en")),
  );

  test("free words find a card by its Spanish text, trait and type", () => {
    const docs = prepareDocuments(poolSearchDocuments(POOL_CARDS, "es", () => undefined));
    const english = prepareDocuments(poolSearchDocuments(POOL_CARDS, "en", () => undefined));
    for (const word of ["cambies", "vengador", "aliado", "liderazgo"]) {
      expect(rankDocuments(docs, word).length, word).toBeGreaterThan(0);
    }
    expect(rankDocuments(english, "cambies")).toEqual([]);
  });

  test("the filter carries the language only with clauses, and only when it is not English", () => {
    expect(withSearchClauses({}, "x:cambies", "es").lang).toBe("es");
    expect(withSearchClauses({}, "x:cambies", "en").lang).toBeUndefined();
    expect(withSearchClauses({}, "spider", "es")).toEqual({});
  });

  test("a face whose English has moved on is not matched by the outdated Spanish", () => {
    const card = POOL_CARDS.find((c) => c.type === "event" && spanishWordsOf(c).text.length > 0)!;
    const [face] = searchFacesOf(card);
    expect(spanishFaceOf(card, face!).text).not.toBeNull();
    const { printed, current: now } = textOf(card, face!);
    const current = `${now} Draw 1 card.`;
    const flavor = flavorOf(card, face!);
    expect(spanishFaceOf(card, face!, { text: { printed, current }, flavor }).text).toBeNull();
    expect(spanishFaceOf(card, face!, { text: { printed: current, current }, flavor }).text).toBeNull();
    // Marked for Death has errata: MarvelCDB's Spanish translates the printing, so Inspect and search keep English.
    // Its version 2 style scan has Spanish of its own, which the search reads from its own table.
    const marked = cardOf("04028");
    expect(searchFacesOf(marked).map((side) => spanishFaceOf(marked, side).text)).toEqual([null]);
    expect(spanishWordsOf(marked).text).toEqual([]);
    expect(v2WordingsOf(marked, "es")).toHaveLength(1);
  });

  test("every face's Spanish is the text Inspect shows for it", () => {
    const english = new Map<string, string>();
    const keyOf = (card: AnyCard, face: unknown): string => `${card.id as string} ${JSON.stringify(face)}`;
    for (const card of POOL_CARDS)
      for (const face of searchFacesOf(card)) english.set(keyOf(card, face), cardInspectModel(card, face).rulesText);
    useSpanish();
    try {
      const wrong: string[] = [];
      let shown = 0;
      for (const card of POOL_CARDS) {
        for (const face of searchFacesOf(card)) {
          const spanish = spanishFaceOf(card, face);
          const sheet = cardInspectModel(card, face);
          if (spanish.text !== null) {
            shown += 1;
            if (sheet.rulesText.replace(/\s+/g, " ") !== spanish.text) wrong.push(`${card.id} ${face.kind} text`);
          }
          if (spanish.flavor !== null && sheet.flavor !== spanish.flavor) wrong.push(`${card.id} flavor`);
          // And nothing Inspect translated is missing from the search.
          if (spanish.text === null && sheet.rulesText !== english.get(keyOf(card, face)))
            wrong.push(`${card.id} unread`);
        }
      }
      expect(wrong).toEqual([]);
      expect(shown).toBeGreaterThan(1000);
    } finally {
      useEnglish();
    }
  });

  test.each(["en", "es"] as const)("the wording a V2-style scan shows in %s is searched too", (lang) => {
    if (lang === "es") useSpanish();
    setCardArtStyle("v2");
    try {
      // The English search reads the data's own icon tokens ("[energy]"), so the longest run of words between icons is
      // typed, never the icon's shown word. A quote cannot be typed inside a term either.
      const ICONS =
        /["★]|\b(?:boost icon|per hero|per group|energy|mental|physical|wild|crisis|hazard|acceleration|unique|cost)\b/i;
      const typed = (text: string) =>
        text
          .replace(/\s+/g, " ")
          .split(ICONS)
          .reduce((longest, run) => (run.length > longest.length ? run : longest), "")
          .slice(0, 60)
          .trim();
      let shown = 0;
      const missed: string[] = [];
      for (const card of POOL_CARDS) {
        if (!("text" in card)) continue;
        const sheet = cardInspectModel(card, { kind: "front" });
        if (sheet.scanText === undefined) continue;
        shown += 1;
        const clause = { field: "text", op: ":", values: [typed(writtenRulesOf(sheet))] } as const;
        expect(clause.values[0].length, card.id as string).toBeGreaterThan(5);
        if (!matchesClauses(card, [clause], PACKS, lang)) missed.push(card.id as string);
      }
      expect(shown).toBeGreaterThan(50);
      expect(missed).toEqual([]);
      expect(found(lang === "es" ? 'x:"cuando se juegue esta carta"' : 'x:"when played"', lang)).toContain("01007");
    } finally {
      setCardArtStyle("original");
      useEnglish();
    }
  });

  test("every example on the Spanish cheat sheet finds a card", () => {
    const empty = searchHelpRows("es").flatMap((row) =>
      row.kind === "query" && found(row.query, "es").length === 0 ? [row.query] : [],
    );
    expect(empty).toEqual([]);
    for (const row of searchHelpRows("es"))
      if (row.kind === "query") expect(parsePoolQuery(row.query).clauses.length, row.query).toBeGreaterThan(0);
  });
});
