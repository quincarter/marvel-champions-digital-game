// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import {
  bar,
  findAll,
  header,
  mount,
  notes,
  prompt,
  receipt,
  sheet,
  stall,
  wordsOf,
} from "../../../../components/market/test-support.js";
import type { MarketLayout, MarketEvent } from "../../../../components/market/market.types.js";
import type { MarketPageModel } from "../mc-market-page.types.js";
import "../mc-market-page.js";
import type { McMarketPage } from "../mc-market-page.js";

afterEach(() => document.body.replaceChildren());

const model = (layout: MarketLayout, open = false): MarketPageModel => ({
  layout,
  desktop: false,
  columns: 2,
  topBar: {
    backLabel: "◂ Issue #2",
    backName: "Issue #2",
    title: "The Market",
    right: "After issue #2",
    backGlyph: null,
  },
  art: null,
  stallArt: null,
  stallArtNote: "Panel art: Knowhere black-market stall",
  stamp: { label: "Issue #2 · Won" },
  status: null,
  retry: null,
  shelf: { keeper: null, header, stall, prompt, receipt, notes, bar, notice: null, sheet: open ? sheet : null },
});

const stops = (el: Element): string[] =>
  findAll(el, "[data-stop]")
    .map((node) => node.getAttribute("data-stop") ?? "")
    .filter((key) => key !== "")
    .sort();

const events = (el: Element): MarketEvent[] => {
  const seen: MarketEvent[] = [];
  el.addEventListener("mc-market", (event) => seen.push((event as CustomEvent<MarketEvent>).detail));
  return seen;
};

describe("mc-market-page", () => {
  it("says it is composing, with no shelf and only Back to press", async () => {
    const el = await mount("mc-market-page", { model: { ...model("wide"), shelf: null, status: "Composing…" } });
    expect(wordsOf(el)).toContain("Composing…");
    expect(stops(el)).toEqual(["back"]);
  });

  it("draws the wide arrangement with every control a stop, and the receipt column", async () => {
    const el = await mount("mc-market-page", { model: model("wide") });
    expect(el.getAttribute("layout")).toBe("wide");
    expect(stops(el)).toEqual(["afford", "back", "cart:16150", "cart:16151", "cart:16160", "done", "price:2"]);
    expect(wordsOf(el)).toContain("THIS VISIT");
  });

  it("raises one typed event for a card, a chip, the filter and Done", async () => {
    const el = await mount("mc-market-page", { model: model("wide") });
    const seen = events(el);
    for (const key of ["cart:16150", "price:2", "afford", "done", "back"])
      findAll(el, `[data-stop='${key}']`)[0]!.click();
    expect(seen).toEqual([
      { type: "toggle", cardId: "16150", price: 1 },
      { type: "jump", price: 2 },
      { type: "affordable" },
      { type: "done" },
      { type: "back" },
    ]);
  });

  it("takes no tap from a card out of reach", async () => {
    const el = await mount("mc-market-page", { model: model("wide") });
    const seen = events(el);
    findAll(el, "[data-stop='cart:16160']")[0]!.click();
    expect(seen).toEqual([]);
  });

  it("gives a phone its Receipt button, and the receipt sheet as a modal over an inert page", async () => {
    const closed = await mount("mc-market-page", { model: model("phone") });
    expect(stops(closed)).toContain("receipt");
    document.body.replaceChildren();
    const open = await mount("mc-market-page", { model: model("phone", true) });
    const dialog = findAll(open, "mc-dialog")[0];
    expect(dialog).toBeTruthy();
    await new Promise((resolve) => setTimeout(resolve, 20));
    // The frame's parts are inert behind the modal (the shared modal controller).
    expect(findAll(open, "mc-top-bar")[0]!.hasAttribute("inert")).toBe(true);
    expect(findAll(open, ".content")[0]!.hasAttribute("inert")).toBe(true);
    const seen = events(open);
    findAll(open, "[data-stop='receipt-close']")[0]!.click();
    expect(seen).toEqual([{ type: "receipt", open: false }]);
  });
});

describe("mc-market-page's stall keeper", () => {
  const kept = (layout: MarketLayout, reducedMotion = false): MarketPageModel => {
    const m = model(layout);
    const keeper = { face: null, name: "Stall keeper", text: "Good eye. No returns.", seq: "a", pop: false };
    return { ...m, reducedMotion, shelf: { ...m.shelf!, keeper } };
  };

  it("stands beside the art on a wide screen, and at the head of a phone's list in place of the small picture", async () => {
    const wide = await mount("mc-market-page", { model: kept("wide") });
    expect(wide.shadowRoot!.querySelector(".left mc-market-keeper:not([compact])")).not.toBeNull();
    expect(wide.shadowRoot!.querySelector(".shelf mc-market-keeper")).toBeNull();
    const phone = await mount("mc-market-page", { model: kept("phone") });
    expect(phone.shadowRoot!.querySelector(".shelf > mc-market-keeper[compact]")).not.toBeNull();
    expect(phone.shadowRoot!.querySelector(".intro .art")).toBeNull();
  });

  it("plays the arrival once, ended by a press that still does its job", async () => {
    const el = (await mount("mc-market-page", { model: kept("wide") })) as McMarketPage;
    expect(el.hasAttribute("entering")).toBe(true);
    const seen = events(el);
    findAll(el, "[data-stop='cart:16150']")[0]!.click();
    expect(el.hasAttribute("entering")).toBe(false);
    expect(seen).toEqual([{ type: "toggle", cardId: "16150", price: 1 }]);
    el.model = kept("wide");
    await el.updateComplete;
    expect(el.hasAttribute("entering")).toBe(false);
  });

  it("is not played again by a new page for the same visit", async () => {
    const model = { ...kept("wide"), openingKey: "run-1:2" };
    expect((await mount("mc-market-page", { model })).hasAttribute("entering")).toBe(true);
    document.body.replaceChildren();
    expect((await mount("mc-market-page", { model })).hasAttribute("entering")).toBe(false);
  });

  it("does not play with reduced motion", async () => {
    const el = await mount("mc-market-page", { model: kept("wide", true) });
    expect(el.hasAttribute("entering")).toBe(false);
  });
});
