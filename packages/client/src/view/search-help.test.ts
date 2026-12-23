import { describe, expect, test } from "vitest";
import { POOL_CARDS, POOL_HERO_SHELF_PACKS, POOL_PACKS } from "../content/pool.js";
import type { PackInfo } from "./deck-builder-model.js";
import { matchesClauses, parsePoolQuery } from "./pool-query.js";
import { SEARCH_HELP_ROWS, searchHelpRows } from "./search-help.js";

const PACKS: readonly PackInfo[] = POOL_PACKS.map((pack) => {
  const shelf = POOL_HERO_SHELF_PACKS.find((p) => p.code === (pack.code as string));
  return {
    code: pack.code as string,
    name: pack.name,
    cycleId: shelf?.cycleId ?? (pack.cycleId as string),
    cycleName: shelf?.cycleName ?? (pack.cycleId as string),
  };
});

const queries = SEARCH_HELP_ROWS.flatMap((row) => (row.kind === "query" ? [row.query] : []));

describe("the search cheat sheet (issue #531)", () => {
  test.each(queries)("%s parses, and its terms find a card", (query) => {
    const { clauses } = parsePoolQuery(query);
    expect(clauses.length).toBeGreaterThan(0);
    expect(POOL_CARDS.some((card) => matchesClauses(card, clauses, PACKS))).toBe(true);
  });

  test("every meaning fits the phone row's two lines", () => {
    for (const row of SEARCH_HELP_ROWS) if (row.kind === "query") expect(row.meaning.length).toBeLessThanOrEqual(60);
  });

  test("only the two word examples leave free words", () => {
    const withWords = queries.filter((query) => parsePoolQuery(query).text !== "");
    expect(withWords).toEqual(["spider t:ally", "web t:event o<2"]);
  });

  test("every field the search reads has a row under Every term", () => {
    const at = SEARCH_HELP_ROWS.findIndex((row) => row.kind === "heading" && row.text === "Every term");
    const end = SEARCH_HELP_ROWS.findIndex((row) => row.kind === "heading" && row.text === "Try these");
    const fields = new Set(
      SEARCH_HELP_ROWS.slice(at, end).flatMap((row) =>
        row.kind === "query" ? parsePoolQuery(row.query).clauses.map((c) => c.field) : [],
      ),
    );
    expect([...fields].sort()).toEqual(
      [
        "aspect",
        "atk",
        "cost",
        "cycle",
        "energy",
        "flavor",
        "hp",
        "keyword",
        "mental",
        "pack",
        "physical",
        "text",
        "thw",
        "trait",
        "type",
        "unique",
        "wild",
      ].sort(),
    );
  });
});

describe("the search cheat sheet in Spanish", () => {
  const es = searchHelpRows("es");

  test("writes each row's query with the Spanish terms for the same fields", () => {
    expect(es.map((row) => row.kind)).toEqual(SEARCH_HELP_ROWS.map((row) => row.kind));
    const fields = (rows: typeof es) =>
      rows.map((row) => (row.kind === "query" ? parsePoolQuery(row.query).clauses.map((c) => [c.field, c.op]) : null));
    expect(fields(es)).toEqual(fields(SEARCH_HELP_ROWS));
    const meanings = es.flatMap((row, i) => {
      const english = SEARCH_HELP_ROWS[i]!;
      return row.kind === "query" && english.kind === "query" ? [[row.meaning, english.meaning]] : [];
    });
    expect(meanings.every(([spanish, english]) => spanish !== "" && spanish !== english)).toBe(true);
    // Two lines fit on a phone row, a little more than English with the longer words.
    expect(es.every((row) => row.kind !== "query" || row.meaning.length <= 72)).toBe(true);
    expect(es[0]).toEqual({ kind: "heading", text: "Cómo funciona" });
  });

  test("names thwart «intervención» and the Avenger trait «Vengador», and never «frustración»", () => {
    const text = es.map((row) => (row.kind === "query" ? row.meaning : row.text)).join(" | ");
    expect(text).toContain("La intervención de un aliado");
    expect(text).toContain("Aliados con el rasgo Vengador");
    expect(text).not.toMatch(/frustraci/i);
  });
});

describe("the Spanish cheat sheet says what the search matches, in the guide's terms", () => {
  const text = JSON.stringify(searchHelpRows("es"));
  test("uses the official guide's words", () => {
    expect(text).toContain("universal");
    expect(text).toContain("Usos");
    expect(text).toContain("intervención");
    expect(text).toContain("Vengador");
    expect(text).not.toMatch(/comod[ií]n|frustraci/i);
  });
  test("shows Spanish terms and says the English ones work too", () => {
    expect(text).toContain("tipo:aliado");
    expect(text).toContain("También valen los términos en inglés");
  });
});
