// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { findAll, mount, seats, wordsOf } from "../../test-support.js";
import "../mc-between-seats.js";

afterEach(() => document.body.replaceChildren());

describe("mc-between-seats", () => {
  it("lists every seat with its hero, holder and status in words", async () => {
    const el = await mount("mc-between-seats", { heading: "Heroes", seats });
    const rows = findAll(el, "li.seat");
    expect(rows.map((row) => row.getAttribute("data-status"))).toEqual(["deciding", "done"]);
    expect(rows[0]?.hasAttribute("data-mine")).toBe(true);
    const words = wordsOf(el);
    expect(words).toContain("Heroes");
    expect(words).toContain("Spider-Man");
    expect(words).toContain("Mara");
    expect(words).toContain("Deciding");
    expect(words).toContain("Done");
  });

  it("draws nothing without seats", async () => {
    const el = await mount("mc-between-seats", { heading: "Heroes", seats: [] });
    expect(findAll(el, "li")).toHaveLength(0);
  });
});
