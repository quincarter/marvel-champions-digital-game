import { describe, expect, test } from "vitest";
import { fromSiteRoot, siteRootOf } from "./site-root.js";

describe("site root links", () => {
  test("the root of a page is its origin, whatever screen's path it is on", () => {
    for (const path of ["/", "/decks", "/decks/builder?lang=es#x", "/campaign/run", "/table?game=abc"])
      expect(siteRootOf(`https://game.test${path}`)).toBe("https://game.test/");
  });

  test("a relative link resolves under the root, not under the screen's path", () => {
    expect(fromSiteRoot("card-art/a.png", "https://game.test/decks/builder")).toBe("https://game.test/card-art/a.png");
    expect(fromSiteRoot("/card-art/a.png", "https://game.test/decks/builder")).toBe("https://game.test/card-art/a.png");
    expect(fromSiteRoot("https://cdn.test/a.png", "https://game.test/decks")).toBe("https://cdn.test/a.png");
    expect(fromSiteRoot("data:image/png;base64,AAAA", "https://game.test/decks")).toBe("data:image/png;base64,AAAA");
  });

  test("an app shell's local origin keeps its own root", () => {
    expect(siteRootOf("tauri://localhost/decks")).toBe("tauri://localhost/");
    expect(siteRootOf("https://localhost/extras")).toBe("https://localhost/");
  });
});
