// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../../../../components/table-view/mc-layout-options/mc-layout-options.js";
import type { McLayoutOptions } from "../../../../components/table-view/mc-layout-options/McLayoutOptions.js";
import { settleElements } from "../../../../dom/element-settle.js";
import { collectStops } from "../../../../dom/element-stops.js";
import { defaultSettings, type Settings } from "../../../../settings.js";
import { NO_EXTRAS_PROGRESS } from "../../../../progression/extras.js";
import { TABLE_LAYOUTS } from "../../../index.js";
import { matOptionsOf } from "../../mat-options.js";
import { OwnPictureFailure, saveOwnPicture } from "../../own-picture.js";
import type { McPlaymatOptions } from "../McPlaymatOptions.js";
import "../mc-playmat-options.js";

const app = vi.hoisted(() => ({ settings: null as unknown as Settings }));
vi.mock("../../../../session.js", () => ({ appSession: () => app }));
vi.mock("../../../../progression/progression.js", () => ({
  extras: () => ({
    progress: { ...NO_EXTRAS_PROGRESS, aspectWins: { justice: 3 } },
    everything: false,
  }),
  refreshUnlocks: async () => false,
}));
vi.mock("../../own-picture.js", async (original) => ({
  ...(await original<typeof import("../../own-picture.js")>()),
  currentOwnPicture: () => null,
  onOwnPictureChange: () => () => {},
  saveOwnPicture: vi.fn(),
}));

beforeEach(() => {
  app.settings = defaultSettings();
});
afterEach(() => document.body.replaceChildren());

async function settle(el: McPlaymatOptions): Promise<void> {
  await el.updateComplete;
  for (const part of el.shadowRoot!.querySelectorAll<McPlaymatOptions>("mc-mat-shelf, mc-own-picture")) {
    await part.updateComplete;
  }
}

async function mount(): Promise<McPlaymatOptions> {
  const el = document.createElement("mc-playmat-options");
  el.stopPrefix = "option:";
  document.body.append(el);
  await settle(el);
  return el;
}

const stopsOf = (el: McPlaymatOptions) => collectStops(el, { includeHidden: true });
const press = async (el: McPlaymatOptions, key: string): Promise<void> => {
  const stop = stopsOf(el).find((one) => one.key === `option:${key}`);
  expect(stop, key).toBeDefined();
  stop!.element.click();
  await settle(el);
};
const lines = (el: McPlaymatOptions) =>
  [...el.shadowRoot!.querySelectorAll(".lock")].map((line) => line.textContent!.replace(/\s+/g, " ").trim());

describe("mc-playmat-options", () => {
  it("says what opens a locked mat, with how far along, and does not choose it", async () => {
    const el = await mount();
    await press(el, "hero-justice-pages");
    expect(lines(el)[0]).toBe("To unlock Justice pages: win 5 games with Justice decks. You have 3 so far");
    expect(matOptionsOf(app.settings)).toMatchObject({ match: true, heroMat: null });
  });

  it("turns Match my hero off when a mat is picked, and the switch turns it back on", async () => {
    const el = await mount();
    const outside = vi.fn();
    el.addEventListener("mc-pressed", outside);
    await press(el, "hero-web-slinger");
    expect(matOptionsOf(app.settings)).toMatchObject({ match: false, heroMat: "web-slinger" });
    await press(el, "match");
    expect(matOptionsOf(app.settings).match).toBe(true);
    // The screen around hears none of its presses.
    expect(outside).not.toHaveBeenCalled();
  });

  it("gives its controls to the route in the order they are read", async () => {
    const el = await mount();
    const keys = stopsOf(el).map((stop) => stop.key.replace("option:", ""));
    expect(keys[0]).toBe("match");
    expect(keys[1]).toBe("hero-own");
    expect(keys.slice(-7)).toEqual([
      "villain-match",
      "villain-cracked-concrete",
      "strength-down",
      "strength-up",
      "roll-out",
      "schemes-left",
      "schemes-right",
    ]);
  });

  it("puts the schemes on the side pressed, and says which is chosen", async () => {
    const el = await mount();
    await press(el, "schemes-right");
    expect(matOptionsOf(app.settings).schemes).toBe("right");
    await press(el, "schemes-left");
    expect(matOptionsOf(app.settings).schemes).toBe("left");
  });

  it("says why a chosen file could not be used, and leaves the mat as it was", async () => {
    vi.mocked(saveOwnPicture).mockRejectedValue(new OwnPictureFailure("not-a-picture"));
    const el = await mount();
    await press(el, "hero-own");
    const editor = el.shadowRoot!.querySelector("mc-own-picture")!;
    editor.dispatchEvent(new CustomEvent("mc-own-file", { detail: { file: new File(["x"], "x.txt") } }));
    await vi.waitFor(() =>
      expect(editor.shadowRoot!.querySelector("[role=alert]")!.textContent).toContain("not a picture"),
    );
    expect(matOptionsOf(app.settings).match).toBe(true);
  });

  it("puts the editor inside the shelf, marks its tile and asks for the focus on Choose", async () => {
    const el = await mount();
    const heard: unknown[] = [];
    el.addEventListener("mc-layout-options-change", (event) => heard.push((event as CustomEvent).detail));
    await press(el, "hero-own");
    await vi.waitFor(() => expect(heard).toContainEqual({ focus: "option:choose" }));
    expect(el.shadowRoot!.querySelector('mc-mat-shelf > mc-own-picture[slot="editor"]')).not.toBeNull();
    const own = stopsOf(el).find((one) => one.key === "option:hero-own")!.element;
    expect(own.getAttribute("aria-expanded")).toBe("true");
    const keys = stopsOf(el).map((stop) => stop.key.replace("option:", ""));
    expect(keys.slice(keys.indexOf("hero-own"), keys.indexOf("hero-own") + 3)).toEqual([
      "hero-own",
      "choose",
      "hero-web-slinger",
    ]);
  });

  it("tells the screen of new controls, not of a slider on the move", async () => {
    const el = await mount();
    const heard = vi.fn();
    await new Promise((resolve) => setTimeout(resolve, 50));
    el.addEventListener("mc-layout-options-change", heard);
    const strength = el.shadowRoot!.querySelector("mc-volume-slider")!;
    strength.dispatchEvent(new CustomEvent("mc-slide", { detail: { key: "volume", share: 0.3, commit: false } }));
    await settle(el);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(heard).not.toHaveBeenCalled();
  });

  it("shows nothing at phone sizes, where no mat can be seen", async () => {
    for (const [width, height] of [
      [375, 667],
      [860, 360],
    ]) {
      vi.stubGlobal("innerWidth", width);
      vi.stubGlobal("innerHeight", height);
      const el = await mount();
      expect(el.hidden, `${width}x${height}`).toBe(true);
      expect(stopsOf(el)).toEqual([]);
      el.remove();
    }
    vi.unstubAllGlobals();
  });

  it("comes back, room and controls, when a phone-sized window widens", async () => {
    const size = (width: number, height: number) => {
      vi.stubGlobal("innerWidth", width);
      vi.stubGlobal("innerHeight", height);
      dispatchEvent(new Event("resize"));
    };
    size(375, 667);
    const host = document.createElement("mc-layout-options") as McLayoutOptions;
    host.layouts = TABLE_LAYOUTS;
    host.layoutId = "playmat";
    host.stopPrefix = "option:";
    // As a screen does: it reads the stops each time it is told.
    let read: string[] = [];
    host.addEventListener("mc-layout-options-change", () => {
      void settleElements(host).then(() => (read = collectStops(host).map((stop) => stop.key)));
    });
    document.body.append(host);
    await vi.waitFor(() => expect(host.shadowRoot!.querySelector("mc-playmat-options")?.hidden).toBe(true));
    expect(host.hidden).toBe(true);

    size(1280, 800);
    await vi.waitFor(() => expect(read).toContain("option:roll-out"));
    expect(host.hidden).toBe(false);

    size(375, 667);
    await vi.waitFor(() => expect(read).toEqual([]));
    expect(host.hidden).toBe(true);
    vi.unstubAllGlobals();
  });
});
