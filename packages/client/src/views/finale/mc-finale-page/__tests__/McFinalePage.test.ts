// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import { findAll, mount, wordsOf } from "../../../../components/campaign/test-support.js";
import type { FinaleEvent, FinalePageModel } from "../../../../components/finale/finale.types.js";
import "../mc-finale-page.js";

afterEach(() => document.body.replaceChildren());

const panel = (key: string) => ({ key, picture: null, line: "Line.", speaker: "", focusY: 0.2 });

const model: FinalePageModel = {
  phone: false,
  status: null,
  grid: { villain: { ...panel("villain"), sfx: "Boom" }, heroes: [panel("1")] },
  spread: null,
  copy: {
    caption: "Done",
    headline: "The campaign is won.",
    stats: [{ label: "Issues", value: "5/5" }],
    primary: { label: "Back to the saga ▸", glyph: null },
    reread: "Reread the run",
    expert: null,
    back: null,
  },
  run: null,
};

const stops = (el: Element): string[] =>
  findAll(el, "[data-stop]")
    .map((node) => node.getAttribute("data-stop") ?? "")
    .sort();

describe("mc-finale-page", () => {
  it("composes the comic grid and the copy for a plain box", async () => {
    const el = await mount("mc-finale-page", { model });
    expect(findAll(el, "mc-finale-grid")).toHaveLength(1);
    expect(stops(el)).toEqual(["primary", "reread"]);
    expect(el.hasAttribute("spread")).toBe(false);
  });

  it("shows a lettered finale page as one stop that raises the page event", async () => {
    const crop = { file: "06", width: 100, height: 200, rect: { x: 0, y: 0, w: 100, h: 200 }, beats: [] };
    const el = await mount("mc-finale-page", {
      model: {
        ...model,
        grid: null,
        spread: { kind: "lettered", src: "p.jpg", crop, hint: "Tap the page to read it ▸", label: "Page" },
      },
    });
    expect(stops(el)).toEqual(["page", "primary", "reread"]);
    expect(el.hasAttribute("spread")).toBe(true);
    expect(wordsOf(el)).toContain("TAP THE PAGE TO READ IT ▸");
    const seen: FinaleEvent[] = [];
    el.addEventListener("mc-finale", (e) => seen.push((e as CustomEvent<FinaleEvent>).detail));
    findAll(el, "[data-stop='page']")[0]!.click();
    expect(seen).toEqual([{ type: "page" }]);
  });

  it("prints the finale page's credit on a lettered and on a cropped spread, and none when it has none", async () => {
    const crop = { file: "06", width: 100, height: 200, rect: { x: 0, y: 0, w: 100, h: 200 }, beats: [] };
    const credit = "Fantastic Four (Marvel, 1961) #100 · Stan Lee";
    const lettered = { kind: "lettered", src: "p.jpg", crop, hint: "Tap", label: "Page" } as const;
    const cropped = { kind: "crop", src: "p.jpg", crop, bubble: null } as const;
    for (const spread of [lettered, cropped]) {
      const shown = await mount("mc-finale-page", { model: { ...model, grid: null, spread: { ...spread, credit } } });
      expect(wordsOf(shown)).toContain(credit);
      const bare = await mount("mc-finale-page", { model: { ...model, grid: null, spread } });
      expect(findAll(bare, ".credit")).toHaveLength(0);
    }
  });

  it("shows a failure with Try again and Back to the saga in place of everything", async () => {
    const el = await mount("mc-finale-page", {
      model: {
        ...model,
        grid: null,
        copy: null,
        status: { message: "Could not be found.", busy: false, retryLabel: "Try again", backLabel: "Back to the saga" },
      },
    });
    expect(stops(el)).toEqual(["retry", "status-back"]);
  });

  it("hands the stick and the page keys the run panel where it scrolls and the page does not (#1525)", async () => {
    const run = { title: "Your run", facts: [], points: null, earned: null, nearest: null, note: null };
    const el = (await mount("mc-finale-page", { model: { ...model, run } })) as HTMLElement & {
      scroller: HTMLElement | null;
    };
    const body = el.shadowRoot!.querySelector<HTMLElement>(".body")!;
    const panelEl = el.shadowRoot!.querySelector<HTMLElement>("mc-finale-run")!;
    const size = (node: HTMLElement, scrollHeight: number, clientHeight: number): void => {
      Object.defineProperty(node, "scrollHeight", { configurable: true, value: scrollHeight });
      Object.defineProperty(node, "clientHeight", { configurable: true, value: clientHeight });
    };
    size(body, 800, 800);
    size(panelEl, 600, 240);
    expect(el.scroller).toBe(panelEl);
    // A phone: the page itself scrolls, panel and all.
    size(body, 1600, 667);
    expect(el.scroller).toBe(body);
    size(body, 800, 800);
    size(panelEl, 240, 240);
    expect(el.scroller).toBe(body);
  });
});
