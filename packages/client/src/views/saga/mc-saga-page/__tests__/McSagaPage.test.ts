// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import { findAll, mount, wordsOf } from "../../../../components/campaign/test-support.js";
import { volume } from "../../../../components/saga/test-support.js";
import type { SagaEvent, SagaFeaturedModel } from "../../../../components/saga/saga.types.js";
import { artFrameOf, type McSagaPage } from "../mc-saga-page.js";
import type { SagaPageModel } from "../mc-saga-page.types.js";

afterEach(() => document.body.replaceChildren());

const featured: SagaFeaturedModel = {
  art: { picture: null, glyph: "1", tag: "VOL. 1", complete: null, adjusted: null },
  head: {
    status: "In progress · MC10",
    right: "",
    name: "The Rise of Red Skull",
    pips: ["current", "empty"],
    pipsLabel: "",
  },
  sub: "Spider-Man",
  foot: "Starting over archives this run.",
  cta: { label: "Continue ▸", enabled: true, reason: null, glyph: null },
  alts: [
    { label: "Dossier", enabled: true, reason: null },
    { label: "Start over", enabled: true, reason: null },
  ],
};

const model = (stacked: boolean): SagaPageModel => ({
  stacked,
  phone: stacked,
  topBar: { backLabel: "◂ Title", backName: "Title", title: "The saga", right: "1 of 12 complete", backGlyph: null },
  featured,
  volumes: {
    view: "grid",
    columns: 4,
    fit: !stacked,
    volumes: [volume],
    custom: [],
    customHeading: "Custom",
    more: "More",
  },
  toggle: stacked ? { label: "List view" } : null,
  allVolumes: "All volumes",
  note: "Sealed volumes open when you win the one before.",
  error: null,
  failed: null,
});

const stops = (el: Element): string[] =>
  findAll(el, "[data-stop]")
    .map((node) => node.getAttribute("data-stop") ?? "")
    .sort();

describe("mc-saga-page", () => {
  it("lays the wide screen out as the card beside the shelf, with no switch and no action bar", async () => {
    const el = await mount("mc-saga-page", { model: model(false) });
    expect(findAll(el, "mc-saga-card")).toHaveLength(1);
    expect(findAll(el, ".bar mc-saga-cta")).toHaveLength(0);
    expect(stops(el)).toEqual(["alt-0", "alt-1", "back", "cta", "vol-3"]);
  });

  it("lays the stacked screen out as one page: the art, the pinned card, the switch and the shelf, the big button in the bar", async () => {
    const el = await mount<McSagaPage>("mc-saga-page", { model: model(true) });
    expect(el.hasAttribute("phone")).toBe(true);
    expect(findAll(el, "[data-part='saga-art']")).toHaveLength(1);
    expect(findAll(el, "[data-part='saga-pinned']")).toHaveLength(1);
    expect(findAll(el, ".page [data-stop='cta']")).toHaveLength(0);
    expect(findAll(el, ".bar mc-saga-cta")).toHaveLength(1);
    expect(stops(el)).toEqual(["alt-0", "alt-1", "back", "cta", "vol-3", "volumes-view"]);
    expect(wordsOf(el).toLocaleUpperCase()).toContain("ALL VOLUMES");
    expect(el.scroller?.getAttribute("data-part")).toBe("saga-volumes");
  });

  it("raises one typed event for the switch and for Back", async () => {
    const el = await mount("mc-saga-page", { model: model(true) });
    const seen: SagaEvent[] = [];
    el.addEventListener("mc-saga", (event) => seen.push((event as CustomEvent<SagaEvent>).detail));
    findAll(el, "[data-stop='volumes-view']")[0]!.click();
    findAll(el, "[data-stop='back']")[0]!.click();
    expect(seen).toEqual([{ type: "toggle-view" }, { type: "back" }]);
  });
});

describe("mc-saga-page lifecycle", () => {
  it("says a shelf that could not be read, with Retry and Back and none of the shelf", async () => {
    const el = await mount("mc-saga-page", {
      model: { ...model(false), failed: { message: "Could not read your saved campaigns.", retryLabel: "Try again" } },
    });
    expect(wordsOf(el)).toContain("Could not read your saved campaigns.");
    expect(stops(el)).toEqual(["back", "retry"]);
    const seen: SagaEvent[] = [];
    el.addEventListener("mc-saga", (event) => seen.push((event as CustomEvent<SagaEvent>).detail));
    findAll(el, "[data-stop='retry']")[0]!.click();
    expect(seen).toEqual([{ type: "retry" }]);
  });

  it("says an archive that failed, in an alert", async () => {
    const el = await mount("mc-saga-page", { model: { ...model(true), error: "Could not archive this run." } });
    expect(findAll(el, "p.error[role='alert']")).toHaveLength(1);
    expect(wordsOf(el)).toContain("Could not archive this run.");
  });

  it("paints the art from the page's scroll where animations are not linked to scroll, one frame at a time", async () => {
    const frames: FrameRequestCallback[] = [];
    const raf = vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => frames.push(cb));
    const caf = vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => undefined);
    const el = await mount<McSagaPage>("mc-saga-page", { model: model(true), fallback: true });
    const page = findAll(el, ".page")[0]!;
    Object.defineProperty(page, "scrollTop", { value: 150, configurable: true });
    page.dispatchEvent(new Event("scroll"));
    page.dispatchEvent(new Event("scroll"));
    // The second scroll cancelled the first frame: only one paint is waiting.
    expect(caf).toHaveBeenCalled();
    frames.at(-1)!(0);
    const art = findAll(el, ".art-wrap")[0]!;
    expect(art.style.opacity).not.toBe("");
    raf.mockRestore();
    caf.mockRestore();
  });

  it("drops the scroll paint and the observer when it leaves the document, and survives wide and stacked swapping", async () => {
    const caf = vi.spyOn(globalThis, "cancelAnimationFrame");
    const el = await mount<McSagaPage>("mc-saga-page", { model: model(true), fallback: true });
    for (const stacked of [false, true, false, true]) {
      el.model = model(stacked);
      await el.updateComplete;
    }
    el.remove();
    expect(caf).toHaveBeenCalled();
    // Back in the document it draws again without a stale frame or observer.
    document.body.append(el);
    await el.updateComplete;
    expect(findAll(el, ".page")).toHaveLength(1);
    el.model = model(false);
    await el.updateComplete;
    expect(findAll(el, ".page")).toHaveLength(0);
    caf.mockRestore();
  });
});

describe("artFrameOf", () => {
  it("is whole at the top and gone at the end of its range", () => {
    expect(artFrameOf(0, 300, false)).toEqual({ opacity: "1", scale: "1", translate: "0 0px" });
    const end = artFrameOf(300, 300, false);
    expect(end.opacity).toBe("0");
    expect(end.translate).toBe("0 150px");
  });

  it("fades with an ease-out and moves linearly at half speed", () => {
    const mid = artFrameOf(150, 300, false);
    expect(Number(mid.opacity)).toBeCloseTo(0.25);
    expect(mid.translate).toBe("0 75px");
  });

  it("only fades with reduced motion", () => {
    const frame = artFrameOf(150, 300, true);
    expect(frame.scale).toBe("");
    expect(frame.translate).toBe("");
  });
});
