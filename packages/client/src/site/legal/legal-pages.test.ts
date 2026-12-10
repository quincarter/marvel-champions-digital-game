/**
 * The privacy and terms pages carry their text in every page language, written out in the HTML. These checks keep the
 * copies in step: the same sections in the same order, the same effective date, and the footer links on every page of
 * the landing site.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { PAGE_LANGUAGES } from "../page-language.js";

const SITE = resolve(__dirname, "../../../site/landing");
const read = (path: string): string => readFileSync(resolve(SITE, path), "utf8");

/** Each `<article class="legal-doc" lang>`: its language, effective date and section ids (with `es-` dropped). */
function articlesOf(html: string): { lang: string; date: string; sections: string[] }[] {
  const articles = [
    ...html.matchAll(/<article class="legal-doc" lang="(\w+)" data-effective="([\d-]+)">([\s\S]*?)<\/article>/g),
  ];
  return articles.map(([, lang, date, body]) => ({
    lang: lang!,
    date: date!,
    sections: [...body!.matchAll(/<section class="sec[^"]*" id="([^"]+)"/g)].map(([, id]) => id!.replace(/^es-/, "")),
  }));
}

describe.each(["privacy", "terms"])("the %s page", (page) => {
  const html = read(`${page}/index.html`);
  const articles = articlesOf(html);

  it("has one copy per page language", () => {
    expect(articles.map((a) => a.lang)).toEqual([...PAGE_LANGUAGES]);
  });

  it("has the same sections and date in every language", () => {
    const [first, ...rest] = articles;
    expect(first!.sections.length).toBeGreaterThan(4);
    for (const other of rest) {
      expect(other.sections).toEqual(first!.sections);
      expect(other.date).toBe(first!.date);
    }
  });

  it("states its effective date in every language", () => {
    expect(html).toContain("Effective December 10, 2026");
    expect(html).toContain("En vigor desde el 10 de diciembre de 2026");
  });

  it("gets the shared top bar and links the other page", () => {
    expect(html).toContain("<!-- site-bar:none -->");
    expect(html).toContain(page === "privacy" ? 'href="/terms/"' : 'href="/privacy/"');
  });
});

describe("the landing site's footers", () => {
  it.each(["index.html", "stats/index.html"])("%s links the privacy policy and terms", (path) => {
    const html = read(path);
    expect(html).toContain('href="/privacy/"');
    expect(html).toContain('href="/terms/"');
  });
});
