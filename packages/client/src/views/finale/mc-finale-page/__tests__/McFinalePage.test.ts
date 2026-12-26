// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import { findAll, mount, wordsOf } from "../../../../components/campaign/test-support.js";
import { fakeScreen } from "../../../../dom/screen-watch.test-support.js";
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

describe("mc-finale-page: the last win's moment (#1682)", () => {
  const moment = {
    kind: "web",
    key: "finale-moment",
    covers: "reputation",
    reducedMotion: true,
    heading: "The city's web",
    summary: "Your reputation rose.",
    pictureLabel: "A web.",
    before: 14,
    after: 18,
    max: 25,
    rewards: [],
    crossed: [],
    note: null,
    why: "Why.",
    hero: { cardId: "27001a", name: "Ghost-Spider", face: null },
  } as const;
  const run = { title: "Your run", facts: [], points: null, earned: null, nearest: null, note: null };
  const order = (el: Element): string[] =>
    [
      ...el.shadowRoot!.querySelectorAll(
        ".body > .lead > *, .body > mc-finale-grid, .column mc-finale-copy, .column mc-finale-run, .column mc-moment-web",
      ),
    ].map((node) => node.localName);
  const compact = (el: Element): boolean => el.shadowRoot!.querySelector("mc-finale-copy")!.hasAttribute("compact");
  const shown = (phone: boolean, height: number) => {
    const screen = fakeScreen(phone ? 860 : 1440, height);
    const el = document.createElement("mc-finale-page");
    el.model = { ...model, phone, run, moment };
    screen.host.append(el);
    return el.updateComplete.then(() => el);
  };

  afterEach(() => vi.unstubAllGlobals());

  it("stands above the run panel and the copy beside the grid, the copy compact, in one scroller", async () => {
    const wide = await shown(false, 900);
    expect(order(wide)).toEqual(["mc-finale-grid", "mc-moment-web", "mc-finale-run", "mc-finale-copy"]);
    expect(compact(wide)).toBe(true);
    const copy = wide.shadowRoot!.querySelector("mc-finale-copy")!;
    expect(copy.shadowRoot!.querySelector("h1")!.textContent).toBe(model.copy!.headline);
    const tale = wide.shadowRoot!.querySelector<HTMLElement>(".tale")!;
    Object.defineProperty(tale, "scrollHeight", { get: () => 500 });
    Object.defineProperty(tale, "clientHeight", { get: () => 300 });
    // The run panel inside it never becomes the scroller: the stick moves both together.
    expect(wide.scroller).toBe(tale);
    tale.dispatchEvent(new Event("scroll"));
    expect(tale.hasAttribute("data-more")).toBe(true);
    tale.scrollTop = 200;
    tale.dispatchEvent(new Event("scroll"));
    expect(tale.hasAttribute("data-more")).toBe(false);
  });

  it("comes before the headline on a phone, which keeps its full size", async () => {
    const phone = await shown(true, 667);
    expect(order(phone)).toEqual(["mc-finale-grid", "mc-moment-web", "mc-finale-copy", "mc-finale-run"]);
    expect(compact(phone)).toBe(false);
  });

  it("leads the page on a phone held sideways", async () => {
    const side = await shown(true, 360);
    expect(order(side)).toEqual(["mc-moment-web", "mc-finale-grid", "mc-finale-copy", "mc-finale-run"]);
  });

  it("asks the front page for its compact form on a wide screen only", async () => {
    const front = {
      kind: "front-page",
      key: "finale-front",
      covers: "completed.kingpin",
      reducedMotion: true,
      heading: "The front page",
      masthead: "Daily Bugle",
      edition: "Game 6",
      flash: "Extra!",
      headline: "Kingpin falls!",
      deck: "Down.",
      hero: { cardId: "60001a", name: "Daredevil", face: null },
      photoLabel: "A picture.",
      caption: "Daredevil",
      storiesTitle: "Also in this run",
      stories: [],
      note: null,
    } as const;
    for (const phone of [false, true]) {
      const el = await mount("mc-finale-page", { model: { ...model, phone, moment: front } });
      expect(el.shadowRoot!.querySelector("mc-moment-front-page")!.hasAttribute("compact")).toBe(!phone);
    }
  });
});
