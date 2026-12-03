// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-player-stats-page";
import type { StatsPageModel } from "../mc-player-stats-page.types";

afterEach(() => document.body.replaceChildren());

const header = {
  backLabel: "◂ TROPHIES",
  title: "Your stats",
  played: "5 games played",
  showSource: true,
  source: "you" as const,
  youLabel: "You",
  everyoneLabel: "Everyone",
  backGlyph: undefined,
  sourceGlyph: undefined,
};

async function page(model: StatsPageModel | null) {
  const el = document.createElement("mc-player-stats-page");
  el.model = model;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-player-stats-page", () => {
  it("composes the header, tabs and a list from the model, and nothing of its own", async () => {
    const el = await page({
      header,
      tabs: {
        tabs: [{ id: "overview", label: "Overview", selected: true }],
        selected: "overview",
        glyph: undefined,
        toggle: null,
      },
      controls: [],
      body: { kind: "list", scrollKey: "overview", blocks: [], side: null },
    });
    const kids = [...el.shadowRoot!.querySelectorAll("mc-top-bar, mc-stats-tabs, mc-stats-controls, mc-stats-list")];
    // No control rows: no controls element either, or its empty box would add a gap above the list.
    expect(kids.map((k) => k.localName)).toEqual(["mc-top-bar", "mc-stats-tabs", "mc-stats-list"]);
    expect(el.list).not.toBeNull();
    expect(el.grid).toBeNull();
  });

  it("says a word while the saves are read, with no tabs", async () => {
    const el = await page({
      header: { ...header, showSource: false },
      tabs: null,
      controls: [],
      body: { kind: "message", text: "Reading your games…" },
    });
    expect(el.shadowRoot!.querySelector("mc-stats-tabs")).toBeNull();
    expect(el.shadowRoot!.querySelector("mc-empty-state")!.getAttribute("message")).toBe("Reading your games…");
  });

  it("draws the sync chip only while synced, and its Sync now is one mc-player-stats sync", async () => {
    const message = { tabs: null, controls: [], body: { kind: "message" as const, text: "…" } };
    expect((await page({ header, ...message })).shadowRoot!.querySelector("mc-sync-chip")).toBeNull();
    document.body.replaceChildren();
    const sync = { status: "Synced 3 min ago", attention: false, label: "Sync now", busy: false, cooldown: false };
    const el = await page({ header: { ...header, sync }, ...message });
    const chip = el.shadowRoot!.querySelector("mc-sync-chip")!;
    await chip.updateComplete;
    const heard: unknown[] = [];
    let raw = 0;
    el.addEventListener("mc-player-stats", (event) => heard.push(event.detail));
    document.body.addEventListener("mc-pressed", () => raw++);
    chip.click();
    expect(heard).toEqual([{ type: "sync" }]);
    expect(raw).toBe(0);
  });

  it("draws nothing without a model", async () => {
    const el = await page(null);
    expect(el.shadowRoot!.children.length).toBe(0);
  });
});

describe("mc-player-stats-page: Show more (#1135)", () => {
  const withStrip = (): StatsPageModel => ({
    header,
    tabs: null,
    controls: [],
    body: {
      kind: "list",
      scrollKey: "all-cards",
      side: null,
      blocks: [
        {
          kind: "cards",
          id: "all:played:strip:0",
          cards: [],
          more: {
            title: "Most played",
            button: "Show more (9)",
            close: "Close",
            summary: "Most played: 9 cards",
            entries: [],
          },
        },
      ],
    },
  });

  it("opens the strip's histogram over the page, holds the page inert, and closes back to it", async () => {
    const el = await page(withStrip());
    expect(el.shadowRoot!.querySelector("mc-stats-histogram")).toBeNull();
    el.list!.dispatchEvent(
      new CustomEvent("mc-stats-more-open", { detail: { id: "all:played:strip:0" }, bubbles: true, composed: true }),
    );
    await el.updateComplete;
    const root = el.shadowRoot!;
    expect(root.querySelector("mc-stats-histogram")).not.toBeNull();
    expect(root.querySelector(".body")!.hasAttribute("inert")).toBe(true);
    // Back (Esc) closes the popup first and leaves the screen only when none is open.
    expect(el.closeMore()).toBe(true);
    await el.updateComplete;
    expect(root.querySelector("mc-stats-histogram")).toBeNull();
    expect(root.querySelector(".body")!.hasAttribute("inert")).toBe(false);
    expect(el.closeMore()).toBe(false);
  });

  it("drops the popup when its strip leaves the page (another tab or hero)", async () => {
    const el = await page(withStrip());
    el.moreId = "all:played:strip:0";
    await el.updateComplete;
    el.model = { ...withStrip(), body: { kind: "list", scrollKey: "x", side: null, blocks: [] } };
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("mc-stats-histogram")).toBeNull();
    expect(el.closeMore()).toBe(false);
  });

  it("does not bring the popup back when the strip returns", async () => {
    const el = await page(withStrip());
    el.moreId = "all:played:strip:0";
    await el.updateComplete;
    el.model = { ...withStrip(), body: { kind: "list", scrollKey: "x", side: null, blocks: [] } };
    await el.updateComplete;
    el.model = withStrip();
    await el.updateComplete;
    expect(el.moreId).toBeNull();
    expect(el.shadowRoot!.querySelector("mc-stats-histogram")).toBeNull();
  });

  it("says when it opens and closes, and which strip", async () => {
    const el = await page(withStrip());
    const seen: unknown[] = [];
    el.addEventListener("mc-stats-more-changed", (e) => seen.push((e as CustomEvent).detail));
    el.moreId = "all:played:strip:0";
    await el.updateComplete;
    el.closeMore();
    await el.updateComplete;
    expect(seen).toEqual([
      { id: "all:played:strip:0", previous: null },
      { id: null, previous: "all:played:strip:0" },
    ]);
  });
});
