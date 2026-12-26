// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import {
  bar,
  column,
  comic,
  findAll,
  mount,
  picker,
  recap,
  story,
  wordsOf,
} from "../../../../components/aftermath/test-support.js";
import { fakeScreen } from "../../../../dom/screen-watch.test-support.js";
import type { AftermathEvent } from "../../../../components/aftermath/aftermath.types.js";
import type { AftermathPageModel } from "../mc-aftermath-page.types.js";
import "../mc-aftermath-page.js";

afterEach(() => document.body.replaceChildren());

const base: AftermathPageModel = {
  phone: false,
  art: null,
  status: null,
  retry: null,
  stamp: { won: "Issue #1 · Won", logged: null },
  story,
  content: { kind: "columns", columns: [column, { ...column, seat: 2, name: "Rocket", options: [], decline: null }] },
  recap: null,
  bar,
  comic: null,
  room: null,
};

const stops = (el: Element): string[] =>
  findAll(el, "[data-stop]")
    .map((node) => node.getAttribute("data-stop") ?? "")
    .filter((key) => key !== "")
    .sort();

const events = (el: Element): AftermathEvent[] => {
  const seen: AftermathEvent[] = [];
  el.addEventListener("mc-aftermath", (event) => seen.push((event as CustomEvent<AftermathEvent>).detail));
  return seen;
};

describe("mc-aftermath-page", () => {
  it("says it is logging while the fold runs", async () => {
    const el = await mount("mc-aftermath-page", {
      model: { ...base, content: null, stamp: null, story: null, bar: null, status: "Logging the issue…" },
    });
    expect(wordsOf(el)).toContain("Logging the issue…");
  });

  it("offers Try again and a way out after a failed fold, each raising its event", async () => {
    const el = await mount("mc-aftermath-page", {
      model: {
        ...base,
        content: null,
        status: "this issue could not be logged",
        retry: { label: "Try again", back: "Back" },
      },
    });
    const seen = events(el);
    findAll(el, "[data-stop='retry']")[0]!.click();
    findAll(el, "[data-stop='status-back']")[0]!.click();
    expect(seen).toEqual([{ type: "retry" }, { type: "back" }]);
  });

  it("draws each hero's column and raises a pick, a decline and the commit", async () => {
    const el = await mount("mc-aftermath-page", { model: base });
    expect(wordsOf(el)).toContain("GROOT");
    expect(wordsOf(el)).toContain("ROCKET");
    expect(stops(el)).toEqual(["commit", "decline:1", "pick:1:27040"]);
    const seen = events(el);
    for (const key of ["pick:1:27040", "decline:1", "commit"]) findAll(el, `[data-stop='${key}']`)[0]!.click();
    expect(seen).toEqual([
      { type: "pick", seat: 1, cardId: "27040" },
      { type: "decline", seat: 1 },
      { type: "commit" },
    ]);
  });

  it("presses nothing from a button that cannot be pressed yet", async () => {
    const el = await mount("mc-aftermath-page", {
      model: { ...base, bar: { ...bar, enabled: false, reason: "every seat needs a pick first" } },
    });
    const seen = events(el);
    findAll(el, "[data-stop='commit']")[0]!.click();
    expect(seen).toEqual([]);
  });

  it("draws the collection picker with its search, chips and cards", async () => {
    const el = await mount("mc-aftermath-page", { model: { ...base, content: { kind: "picker", picker, seat: 1 } } });
    expect(stops(el)).toEqual([
      "commit",
      "picker-aspect:all",
      "picker-aspect:justice",
      "picker-card:01010",
      "picker-card:01011",
      "picker-search",
    ]);
    const seen = events(el);
    findAll(el, "[data-stop='picker-card:01010']")[0]!.click();
    findAll(el, "[data-stop='picker-aspect:justice']")[0]!.click();
    expect(seen).toEqual([
      { type: "pick", seat: 1, cardId: "01010" },
      { type: "aspect", aspect: "justice" },
    ]);
  });

  it("replaces everything with the comic read on a page-based box, and steps and leaves through it", async () => {
    const el = await mount("mc-aftermath-page", { model: { ...base, comic } });
    expect(stops(el)).toEqual(["back", "next"]);
    const seen = events(el);
    findAll(el, "[data-stop='next']")[0]!.click();
    findAll(el, "[data-stop='back']")[0]!.click();
    expect(seen).toEqual([
      { type: "comic", step: "next" },
      { type: "comic", step: "back" },
    ]);
    document.body.replaceChildren();
    const last = await mount("mc-aftermath-page", {
      model: { ...base, comic: { ...comic, dots: { total: 3, current: 2 } } },
    });
    const leave = events(last);
    findAll(last, "[data-stop='next']")[0]!.click();
    expect(leave).toEqual([{ type: "next" }]);
  });

  it("arrives once for the question and once for the log, any press ends it, and Reduced motion skips it", async () => {
    const summary: AftermathPageModel = {
      ...base,
      recap,
      content: { kind: "nothing", text: null },
      bar: { ...bar, stop: "next-issue", action: "next" },
    };
    const el = await mount<HTMLElementTagNameMap["mc-aftermath-page"]>("mc-aftermath-page", { model: base });
    expect(el.getAttribute("entering")).toBe("question");
    window.dispatchEvent(new Event("keydown"));
    expect(el.hasAttribute("entering")).toBe(false);
    el.model = { ...base };
    await el.updateComplete;
    expect(el.hasAttribute("entering")).toBe(false);
    el.model = summary;
    await el.updateComplete;
    expect(el.getAttribute("entering")).toBe("log");
    expect(wordsOf(el)).toContain("WHAT WENT IN THE LOG");
    const still = await mount("mc-aftermath-page", { model: { ...summary, reducedMotion: true } });
    expect(still.hasAttribute("entering")).toBe(false);
  });
});

describe("mc-aftermath-page: where a phone's story stands beside a moment (#1682)", () => {
  const moment = {
    kind: "shards",
    key: "story-order",
    covers: "missions",
    reducedMotion: true,
    heading: "The crystal",
    summary: "Mission won.",
    pictureLabel: "A crystal.",
    shards: [],
    overseer: null,
    earlierOverseers: null,
    note: null,
  } as const;
  /** The story inside the scroller, and what the moment and the columns stand in, as they come. */
  const order = async (height: number, withMoment: boolean): Promise<string[]> => {
    const screen = fakeScreen(860, height);
    const el = document.createElement("mc-aftermath-page");
    el.model = { ...base, phone: true, ...(withMoment ? { moment } : {}) };
    screen.host.append(el);
    await el.updateComplete;
    return [...el.scroller!.children].map((node) => node.className);
  };

  afterEach(() => vi.unstubAllGlobals());

  it("is last on a short phone with a moment, so the moment is seen as it plays", async () => {
    expect(await order(360, true)).toEqual(["content", "inline-story"]);
  });

  it("stays first on a short phone without one", async () => {
    expect(await order(360, false)).toEqual(["inline-story", "content"]);
  });

  it("stays first on a tall phone with one", async () => {
    expect(await order(844, true)).toEqual(["inline-story", "content"]);
  });
});
