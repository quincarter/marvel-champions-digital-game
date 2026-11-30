// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, findAll, mount, wordsOf } from "../../test-support.js";
import type { RewindEvent, RewindSheetModel } from "../../rewind.types.js";
import "../mc-rewind-sheet.js";

afterEach(() => document.body.replaceChildren());

const model: RewindSheetModel = {
  tag: "No. That's not how it happened.",
  headline: "Rewind\nIssue #3",
  body: "Same villain, same log.",
  rows: [
    { key: "kept", label: "Kept", tone: "heal", text: "Everything from issues #1–2." },
    { key: "gone:0", label: "Gone", tone: "caution", text: "Shock Knuckles — spent." },
  ],
  primary: { stop: "rewind", label: "Rewind, new shuffle ▸", glyph: null },
  same: { label: "Rewind, same hands", glyph: null },
  edit: { label: "Edit decks", glyph: null },
  shelve: { label: "Shelve", glyph: null },
};

const stops = (el: Element): string[] =>
  findAll(el, "[data-stop]")
    .map((node) => node.getAttribute("data-stop") ?? "")
    .sort();

describe("mc-rewind-sheet", () => {
  it("says the tag, the headline, the intro and each row led by its word, with every button a stop", async () => {
    const el = await mount("mc-rewind-sheet", { model });
    const words = wordsOf(el);
    expect(words).toContain("NO. THAT'S NOT HOW IT HAPPENED.");
    expect(words).toContain("KEPT");
    expect(words).toContain("GONE");
    expect(stops(el)).toEqual(["edit-decks", "rewind", "same-hands", "shelve"]);
  });

  it("raises one typed event per button, Shelve leaving for the saga", async () => {
    const el = await mount("mc-rewind-sheet", { model });
    const seen: RewindEvent[] = [];
    el.addEventListener("mc-rewind", (e) => seen.push((e as CustomEvent<RewindEvent>).detail));
    for (const stop of ["rewind", "same-hands", "edit-decks", "shelve"]) find(el, `[data-stop='${stop}']`)!.click();
    expect(seen.map((event) => event.type)).toEqual(["rewind", "same-hands", "edit-decks", "saga"]);
  });

  it("offers only Back to the saga for a lost campaign", async () => {
    const el = await mount("mc-rewind-sheet", {
      model: {
        ...model,
        rows: [],
        primary: { stop: "saga", label: "Back to the saga ▸", glyph: null },
        same: null,
        edit: null,
        shelve: null,
      },
    });
    expect(stops(el)).toEqual(["saga"]);
  });
});
