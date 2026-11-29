// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, findAll, mount, row, wordsOf } from "../../test-support.js";
import "../mc-roster-pick-row.js";

afterEach(() => document.body.replaceChildren());

describe("mc-roster-pick-row", () => {
  it("says the hero, the aspect badge by name and where the deck came from", async () => {
    const el = await mount<HTMLElement & { heroName: string }>("mc-roster-pick-row", { model: row });
    expect(wordsOf(el)).toContain("SPIDER-MAN");
    expect(find(el, "mc-aspect-chip")?.getAttribute("label")).toBe("Justice");
    expect(wordsOf(el)).toContain("Precon");
    expect(el.heroName).toBe("Spider-Man");
  });

  it("seats the deck on a press and inspects the hero on a hold", async () => {
    const el = await mount<HTMLElement & { press(): void; inspect(): void }>("mc-roster-pick-row", { model: row });
    expect(el.getAttribute("data-stop")).toBe("pick-deck:deck-1");
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (event) => seen.push((event as CustomEvent<{ action: unknown }>).detail.action));
    el.press();
    el.inspect();
    expect(seen).toEqual([
      { type: "pick", deckId: "deck-1" },
      { type: "inspect", cardId: "01001a" },
    ]);
  });

  it("seats nobody who is blocked, says why in words, and can still be inspected", async () => {
    const el = await mount<HTMLElement & { press(): void; inspect(): void }>("mc-roster-pick-row", {
      model: { ...row, blocked: true, note: "Already seated at #2" },
    });
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (event) => seen.push((event as CustomEvent<{ action: unknown }>).detail.action));
    el.press();
    el.inspect();
    expect(seen).toEqual([{ type: "inspect", cardId: "01001a" }]);
    expect(wordsOf(el)).toContain("Already seated at #2");
  });

  it("wraps four aspect badges rather than running off the row, and tags a recommended hero", async () => {
    const stamps = ["justice", "aggression", "leadership", "protection"].map((aspect) => ({
      aspect,
      label: aspect,
      fill: 1,
    }));
    const el = await mount("mc-roster-pick-row", {
      model: { ...row, stamps, teamUp: "Team-Up", reason: "Team-Up with Colossus" },
    });
    expect(findAll(el, "mc-aspect-chip")).toHaveLength(4);
    expect(wordsOf(el)).toContain("TEAM-UP");
    expect(wordsOf(el)).toContain("Team-Up with Colossus");
  });
});
