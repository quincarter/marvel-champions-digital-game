// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import { findAll, mount, wordsOf } from "../../../../components/campaign/test-support.js";
import type { BalancedEvent, BalancedPageModel } from "../../../../components/balanced/balanced.types.js";
import "../mc-balanced-page.js";

afterEach(() => document.body.replaceChildren());

const option = (stop: string, chosen: boolean) => ({
  stop,
  kind: "radio" as const,
  title: stop,
  detail: "d",
  chosen,
  badge: chosen ? "✓ Selected" : "",
});

const model: BalancedPageModel = {
  phone: false,
  split: true,
  wide: true,
  bar: { backLabel: "◂ Cover", backName: "Cover", title: "How to play", backGlyph: null },
  art: null,
  paneGround: "#1f4a82",
  heading: "How do you want to play?",
  paragraphs: { why: "Why.", unofficial: "Unofficial.", cost: "Free." },
  modes: [option("mode-normal", true), option("mode-rebalance", false)],
  credit: { line: "Based on fixes", link: "Read it" },
  pane: {
    heading: "Play as normal",
    intro: "As written.",
    groupsHeading: "The three that bite",
    groups: [],
    footnote: "Full points.",
    toggles: null,
  },
  cta: { label: "Continue to the roster", glyph: null },
};

const stops = (el: Element): string[] =>
  findAll(el, "[data-stop]")
    .map((node) => node.getAttribute("data-stop") ?? "")
    .sort();

describe("mc-balanced-page", () => {
  it("composes the heading, the two modes, the credit, the pane and Continue, each control a stop", async () => {
    const el = await mount("mc-balanced-page", { model });
    expect(wordsOf(el)).toContain("HOW DO YOU WANT TO PLAY?");
    expect(stops(el)).toEqual(["back", "credit", "cta", "mode-normal", "mode-rebalance"]);
    expect(el.hasAttribute("split")).toBe(true);
  });

  it("raises one typed event per control, a mode carrying which one", async () => {
    const el = await mount("mc-balanced-page", { model });
    const seen: BalancedEvent[] = [];
    el.addEventListener("mc-balanced", (e) => seen.push((e as CustomEvent<BalancedEvent>).detail));
    for (const stop of ["mode-rebalance", "credit", "cta", "back"]) findAll(el, `[data-stop='${stop}']`)[0]!.click();
    expect(seen).toEqual([
      { type: "mode", balanced: true },
      { type: "credit" },
      { type: "continue" },
      { type: "back" },
    ]);
  });
});
