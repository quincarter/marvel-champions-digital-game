// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, mount, stopsOf, wordsOf } from "../../test-support.js";
import type { SagaFeaturedModel } from "../../saga.types.js";
import "../../mc-saga-actions/mc-saga-actions.js";
import "../../mc-saga-art/mc-saga-art.js";
import "../../mc-saga-cta/mc-saga-cta.js";
import "../../mc-saga-head/mc-saga-head.js";
import "../mc-saga-card.js";

afterEach(() => document.body.replaceChildren());

const model: SagaFeaturedModel = {
  art: { picture: null, glyph: "1", tag: "VOL. 1", complete: null, adjusted: null },
  head: {
    status: "In progress · MC10",
    right: "Issue 3 of 5",
    name: "The Rise of Red Skull",
    pips: ["done", "done", "current", "empty", "empty"],
    pipsLabel: "Issue 3 of 5",
  },
  sub: "Spider-Man · Captain Marvel",
  foot: "Starting over archives this run.",
  cta: { label: "Continue ▸", enabled: true, reason: null, glyph: null },
  alts: [
    { label: "Dossier", enabled: true, reason: null },
    { label: "Start over", enabled: true, reason: null },
  ],
};

describe("mc-saga-card", () => {
  it("composes the art, the head, the sentence, the big button and the two smaller ones", async () => {
    const el = await mount("mc-saga-card", { model });
    expect(find(el, "mc-saga-art")).not.toBeNull();
    expect(wordsOf(el)).toContain("THE RISE OF RED SKULL");
    expect(wordsOf(el)).toContain("Spider-Man · Captain Marvel");
    expect(stopsOf(el)).toEqual(["cta", "alt-0", "alt-1"]);
  });

  it("leaves out the footnote when there are no smaller buttons", async () => {
    const el = await mount("mc-saga-card", { model: { ...model, alts: [] } });
    expect(find(el, ".note")).toBeNull();
  });
});
