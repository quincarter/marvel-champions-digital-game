// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { findAll, mount, wordsOf } from "../../test-support.js";
import { log } from "../../test-support.js";
import "../mc-dossier-log.js";

afterEach(() => document.body.replaceChildren());

describe("mc-dossier-log", () => {
  it("says what its model says", async () => {
    const el = await mount("mc-dossier-log", { model: log });
    const words = wordsOf(el);
    expect(words).toContain("ISSUE #1 · CROSSBONES");
    expect(words).toContain("3 delay counters");
    expect(words).toContain("p. 7");
    expect(words).toContain("Delay");
  });

  it("marks a line the last issue wrote in words, with a tint that only echoes them", async () => {
    const [section, ...rest] = log.sections;
    const [entry, ...others] = section!.entries;
    const marked = { ...entry!, mark: { label: "New · against you", tone: "harm" as const } };
    const el = await mount("mc-dossier-log", {
      model: { ...log, sections: [{ ...section!, entries: [marked, ...others] }, ...rest] },
    });
    const fresh = findAll(el, ".entry[data-fresh]");
    expect(fresh.map((row) => row.getAttribute("data-fresh"))).toEqual(["harm"]);
    expect(wordsOf(fresh[0]!)).toContain("New · against you");
  });
});
