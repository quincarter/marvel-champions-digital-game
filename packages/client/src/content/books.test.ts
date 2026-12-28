import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CAMPAIGN_ART, campaignRulebookPageFor } from "../art/campaign-art.js";
import { BOOKS, REPO_FILE_URL, hasBookText, loadBook } from "./books.js";

const REPO_ROOT = fileURLToPath(new URL("../../../../", import.meta.url));

describe("the rulebooks", () => {
  it("has the text of every book, and every PDF it links to", () => {
    for (const book of BOOKS) {
      expect(hasBookText(book), book.source).toBe(true);
      for (const pdf of book.pdfs) expect(existsSync(`${REPO_ROOT}${pdf.path}`), pdf.path).toBe(true);
    }
  });

  it("links a PDF to the repo's own copy on GitHub", () => {
    expect(REPO_FILE_URL("docs/campaign-modes/mc10_the_rise_of_red_skull_rules_web.pdf")).toBe(
      "https://github.com/quincarter/marvel-champions-digital-game/blob/main/docs/campaign-modes/mc10_the_rise_of_red_skull_rules_web.pdf",
    );
  });

  it("reads every book into titled sections of plain text", async () => {
    for (const book of BOOKS) {
      const sections = await loadBook(book);
      expect(sections.length, book.id).toBeGreaterThan(3);
      for (const section of sections) {
        expect(section.title, book.id).not.toBe("");
        expect(section.blocks.length, `${book.id}: ${section.title}`).toBeGreaterThan(0);
        for (const block of section.blocks)
          expect(block.text, `${book.id}: ${section.title}`).not.toMatch(/\*\*|<a id=/);
      }
    }
  });

  it("prints the Rules Reference's errata to the campaign rulebooks (RRG v1.8 pp. 66-67 and 70)", async () => {
    const corrected = async (id: string): Promise<readonly string[]> =>
      (await loadBook(BOOKS.find((book) => book.id === id)!)).flatMap((section) =>
        section.blocks.map((block) => block.text).filter((text) => text.includes("(RRG v1.8 errata.)")),
      );
    expect((await corrected("book:mc16"))[0]).toMatch(/^Expert Campaign Only: When setup ends, in player order/);
    expect((await corrected("book:mc21"))[0]).toContain("When a minion schemes");
    expect((await corrected("book:mc27"))[0]).toMatch(/^During the Resolve Mulligans step/);
    expect((await corrected("book:mc55"))[0]).toContain("an Avatar of Loki villain or Fading Figment");
  });

  it("has a page picture for every all-art page of a campaign rulebook (#446)", async () => {
    for (const book of BOOKS.filter((b) => b.id.startsWith("book:mc"))) {
      const sections = await loadBook(book);
      for (const section of sections)
        for (const block of section.blocks) {
          if (block.kind !== "illustration") continue;
          expect(block.page, `${book.id}: ${section.title}`).not.toBeNull();
          expect(book.pageArtId, book.id).toBeDefined();
          const picture = campaignRulebookPageFor(CAMPAIGN_ART, book.pageArtId!, block.page!);
          expect(picture, `${book.id}: ${section.title}`).not.toBeNull();
        }
    }
  });

  it("gives the Rules Reference one section per glossary entry", async () => {
    const rrg = await loadBook(BOOKS.find((book) => book.id === "book:rrg")!);
    const titles = rrg.map((section) => section.title);
    expect(titles).toContain("ABILITY");
    expect(titles).toContain("GUARD");
    expect(titles).toContain("THE GOLDEN RULES");
    const ability = rrg.find((section) => section.title === "ABILITY")!;
    expect(ability.blocks[0]).toMatchObject({ kind: "paragraph" });
    expect(ability.blocks.some((block) => block.kind === "bullet" && block.depth > 0)).toBe(true);
  });

  it("gives a campaign rulebook one section per page, and drops its table of contents", async () => {
    const trors = await loadBook(BOOKS.find((book) => book.id === "book:mc10")!);
    const titles = trors.map((section) => section.title);
    expect(titles).toContain("Page 2: NEW KEYWORDS");
    expect(titles).toContain("Page 4");
    expect(titles).not.toContain("Table of Contents");
  });

  it("keeps the scrambled card pictures out of the scenario packs' rulebooks, which running the converter brings back", async () => {
    for (const id of ["book:mc55", "book:mc57"]) {
      // The first section is the book's summary, a quote of our own.
      const [, ...sections] = await loadBook(BOOKS.find((book) => book.id === id)!);
      expect(
        sections.flatMap((section) => (section.blocks.some((block) => block.kind === "quote") ? [section.title] : [])),
        id,
      ).toEqual([]);
    }
  });

  it("says a rulebook's icons in words, as the Mission guide does", async () => {
    for (const book of BOOKS.filter(({ id }) => id.startsWith("book:mc"))) {
      const text = (await loadBook(book)).flatMap((section) => section.blocks.map((block) => block.text)).join(" ");
      expect(text.match(/\[[a-z_]+\]|iconboost|\( per/), book.id).toBeNull();
    }
  });
});
