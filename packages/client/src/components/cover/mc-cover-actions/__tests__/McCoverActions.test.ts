// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, findAll, mount, press, wordsOf } from "../../test-support.js";
import type { CoverActionsModel, CoverEvent } from "../../cover.types.js";
import "../mc-cover-actions.js";

afterEach(() => document.body.replaceChildren());

const model: CoverActionsModel = {
  progress: {
    pips: ["done", "current", "empty"],
    pipsLabel: "Issue 2 of 3",
    roster: "Spider-Man · Captain Marvel",
    issue: "Issue 2 of 3",
  },
  cta: { label: "Read issue #2", subtitle: "Taskmaster", enabled: true, glyph: null },
  second: {
    dossier: { label: "Dossier ▸", subtitle: "Campaign log", enabled: true },
    other: { label: "Issues ▸", subtitle: "All 3 issues · reread", enabled: true, stop: "issues" },
  },
  expert: { label: "Expert campaign", subtitle: "Finish standard to unlock", enabled: false, chevron: false },
};

const stops = (el: Element): string[] =>
  findAll(el, "[data-stop]")
    .map((node) => node.getAttribute("data-stop") ?? "")
    .sort();

describe("mc-cover-actions", () => {
  it("draws the progress, the big button, the second row and Expert campaign, each a stop", async () => {
    const el = await mount("mc-cover-actions", { model });
    expect(stops(el)).toEqual(["cta", "dossier", "expert", "issues"]);
    expect(wordsOf(el)).toContain("ISSUE 2 OF 3");
    expect(wordsOf(el)).toContain("Spider-Man · Captain Marvel");
  });

  it("raises the event of the button pressed, and nothing for one that cannot be pressed", async () => {
    const el = await mount("mc-cover-actions", { model });
    const seen: CoverEvent[] = [];
    el.addEventListener("mc-cover", (event) => seen.push((event as CustomEvent<CoverEvent>).detail));
    for (const stop of ["cta", "dossier", "issues", "expert"]) press(find(el, `[data-stop='${stop}']`)!);
    expect(seen.map((event) => event.type)).toEqual(["cta", "dossier", "issues"]);
  });

  it("draws no progress and no second row for a box with no run", async () => {
    const el = await mount("mc-cover-actions", { model: { ...model, progress: null, second: null } });
    expect(stops(el)).toEqual(["cta", "expert"]);
    expect(find(el, "mc-campaign-pips")).toBeNull();
  });
});
