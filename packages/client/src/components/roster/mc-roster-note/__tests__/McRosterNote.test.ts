// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, mount, wordsOf } from "../../test-support.js";
import type { RosterNoteModel } from "../../roster.types.js";
import "../mc-roster-note.js";

afterEach(() => document.body.replaceChildren());

const model: RosterNoteModel = {
  locked: { word: "Locked", detail: "Hero identity, whole campaign." },
  free: { word: "Free", detail: "Aspects and deck, between issues." },
  cast: "Whoever signs here is the cast",
};

describe("mc-roster-note", () => {
  it("says LOCKED and FREE with their details, and the box's note about its cast", async () => {
    const el = await mount("mc-roster-note", { model });
    const words = wordsOf(el);
    expect(words).toContain("LOCKED");
    expect(words).toContain("Hero identity, whole campaign.");
    expect(words).toContain("FREE");
    expect(find(el, ".cast")?.textContent).toBe("WHOEVER SIGNS HERE IS THE CAST");
  });

  it("leaves the cast note out when there is none", async () => {
    const el = await mount("mc-roster-note", { model: { ...model, cast: null } });
    expect(find(el, ".cast")).toBeNull();
  });
});
