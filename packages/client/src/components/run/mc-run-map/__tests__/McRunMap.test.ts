// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { find, mount, press, stopsOf, wordsOf } from "../../test-support.js";
import type { MapPlaceModel, RunMapModel } from "../../run-map.types.js";
import type { RunEvent } from "../../run.types.js";
import type { MapSetting } from "../../../../campaign/maps/campaign-map.js";
import { MAP_SETTINGS } from "../settings/index.js";
import "../mc-run-map.js";

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

const spot = (x: number) => ({ wide: { x, y: 0.4 }, tall: { x: 0.3, y: x } });
const place = (over: Partial<MapPlaceModel>): MapPlaceModel => ({
  id: "badoon",
  kind: "issue",
  look: "won",
  spot: spot(0.2),
  glow: "#ff8a2b",
  art: { kind: "pixels", src: null },
  number: 1,
  name: "Badoon Ambush",
  line: "Won",
  label: "Issue 1, Badoon Ambush, Won",
  ...over,
});
const model: RunMapModel = {
  label: "Campaign map",
  setting: "space",
  start: spot(-0.05),
  places: [
    place({}),
    place({
      id: "market",
      kind: "market",
      look: "open",
      spot: spot(0.5),
      number: null,
      name: "Market",
      line: "Open",
      label: "Market, Open",
    }),
    place({
      id: "nebula",
      look: "sealed",
      spot: spot(0.8),
      number: 2,
      name: "Uncharted",
      line: "Sealed",
      label: "Issue 2, Uncharted",
    }),
  ],
  here: 1,
  hereLabel: "You are here",
  selected: "badoon",
  crew: [{ name: "Groot", picture: null }],
  returning: false,
  reducedMotion: false,
};

describe("mc-run-map", () => {
  it("makes every place a stop, a sealed one too, and a press selects it", async () => {
    const el = await mount("mc-run-map", { model });
    expect(stopsOf(el)).toEqual(["place:badoon", "place:market", "place:nebula"]);
    const seen: RunEvent[] = [];
    el.addEventListener("mc-run", (event) => seen.push((event as CustomEvent<RunEvent>).detail));
    press(find(el, "[data-stop='place:nebula']")!);
    expect(seen).toEqual([{ type: "place", placeId: "nebula" }]);
  });

  it("says where the crew is and which place is chosen, in words as well as by looks", async () => {
    const el = await mount("mc-run-map", { model });
    expect(find(el, "[data-stop='place:market']")!.getAttribute("aria-label")).toBe("Market, Open. You are here");
    expect(find(el, "[data-stop='place:badoon']")!.getAttribute("aria-pressed")).toBe("true");
    expect(wordsOf(el)).toContain("1. Badoon Ambush");
  });

  it("keeps its shape when its own scrollbar narrows the box", async () => {
    let resized = (): void => {};
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          resized = callback;
        }
        observe(): void {}
        disconnect(): void {}
      },
    );
    const sized = (element: Element, width: number, height: number): void => {
      Object.defineProperty(element, "clientWidth", { configurable: true, value: width });
      Object.defineProperty(element, "clientHeight", { configurable: true, value: height });
    };
    const el = await mount("mc-run-map", { model });
    // Tall by its own size; what two scrollbars leave of it would be wide.
    sized(el, 830, 755);
    sized(find(el, ".scroll")!, 820, 740);
    resized();
    await (el as unknown as { updateComplete: Promise<boolean> }).updateComplete;
    expect(find(el, ".stage")!.classList.contains("tall")).toBe(true);
  });

  it("draws every setting with sound shapes", async () => {
    const places = ["won", "won", "sealed", "sealed", "sealed"].map((look, index) =>
      place({ id: `p${index}`, look: look as MapPlaceModel["look"], spot: spot(0.1 + index * 0.2) }),
    );
    for (const setting of Object.keys(MAP_SETTINGS) as MapSetting[]) {
      const el = await mount("mc-run-map", { model: { ...model, setting, places, here: 1, selected: "p1" } });
      const scenery = find(el, `.scenery.${setting}`)!;
      expect(scenery.querySelectorAll("path, circle").length, setting).toBeGreaterThan(5);
      expect(scenery.innerHTML, setting).not.toMatch(/NaN|undefined|Infinity/);
    }
  });

  it.each([
    [800, 136],
    [1440, 692],
    [375, 398],
  ])("draws every reached place right way up at %ix%i", async (width, height) => {
    const places = Array.from({ length: 5 }, (_, at) =>
      place({ id: `p${at}`, look: "won", spot: spot(0.1 + at * 0.2) }),
    );
    for (const setting of Object.keys(MAP_SETTINGS) as MapSetting[]) {
      const box = { width, height };
      const el = await mount("mc-run-map", { model: { ...model, setting, places, here: 0, selected: "p0" }, box });
      expect(find(el, `.scenery.${setting}`)!.innerHTML, setting).not.toMatch(/ (r|rx|ry|width|height)="-/);
    }
  });

  it.each([2, 3, 10])("draws a map only %i px high without drawing forever", async (height) => {
    const places = Array.from({ length: 5 }, (_, at) => place({ id: `p${at}`, spot: spot(0.1 + at * 0.2) }));
    for (const setting of Object.keys(MAP_SETTINGS) as MapSetting[]) {
      const box = { width: 1280, height };
      const el = await mount("mc-run-map", { model: { ...model, setting, places, here: 0, selected: "p0" }, box });
      const scenery = find(el, `.scenery.${setting}`)!;
      expect(scenery.querySelectorAll("*").length, setting).toBeLessThan(2000);
      if (setting === "on-air") expect(scenery.innerHTML).not.toMatch(/ (r|rx|ry)="-/);
    }
  });

  // What gives a place away, by the setting, its place in play order and the class it is drawn with.
  it.each<[MapSetting, number, string]>([
    ["underground", 1, "crane"],
    ["underground", 2, "home"],
    ["underground", 3, "tank"],
    ["underground", 4, "rift"],
    ["broken-time", 1, "hideout"],
    ["broken-time", 2, "citadel"],
    ["broken-time", 3, "clock"],
    ["broken-time", 4, "pyramid"],
    ["case-board", 1, "embassy"],
    ["case-board", 2, "blueprint"],
    ["case-board", 3, "airport"],
    ["case-board", 4, "board"],
    ["on-air", 1, "flats"],
    ["on-air", 2, "screens"],
    ["hand-fortress", 1, "maze"],
    ["hand-fortress", 2, "bloom"],
    ["hydra-america", 2, "banner"],
    ["hydra-america", 3, "prison"],
    ["hydra-america", 4, "house"],
    ["hydra-america", 4, "stone"],
    ["five-worlds", 1, "glass"],
    ["five-worlds", 2, "hull"],
    ["five-worlds", 3, "horns"],
    ["five-worlds", 4, "gold"],
    ["mutant-america", 1, "sentinel"],
    ["mutant-america", 2, "helm"],
    ["mutant-america", 3, "brick"],
    ["mutant-america", 4, "asteroid"],
  ])("in %s, draws place %i's %s only once the team is there", async (setting, index, name) => {
    const drawn = async (reached: number) => {
      const places = Array.from({ length: 5 }, (_, at) =>
        place({ id: `p${at}`, look: at < reached ? "won" : "sealed", spot: spot(0.1 + at * 0.2) }),
      );
      const el = await mount("mc-run-map", { model: { ...model, setting, places, here: 0, selected: "p0" } });
      return find(el, `.scenery .${name}`) !== null;
    };
    expect([await drawn(index), await drawn(index + 1)]).toEqual([false, true]);
  });

  it("draws no route ahead, and stands the crew at the start, while they choose the order", async () => {
    const places = [0, 1, 2].map((at) => place({ id: `p${at}`, look: "next", spot: spot(0.2 + at * 0.3) }));
    const chosen = { ...model, places, here: 0, selected: "p0" };
    const el = await mount("mc-run-map", { model: chosen });
    expect(find(el, ".route.ahead")).not.toBeNull();
    const free = await mount("mc-run-map", { model: { ...chosen, anyOrder: true, here: -1 } });
    expect(find(free, ".route.ahead")).toBeNull();
    expect(find(free, ".crew")).not.toBeNull();
    expect(find(free, ".place.here")).toBeNull();
    // On foot from the first step: no ship, so no flame.
    const onFoot = places.map((one) => ({ ...one, afoot: true }));
    const walking = await mount("mc-run-map", { model: { ...chosen, places: onFoot, anyOrder: true, here: -1 } });
    expect(find(walking, ".crew.afoot")).not.toBeNull();
  });

  it("lights a case's streets once it is won, and burns them once it has failed", async () => {
    const drawn = async (look: MapPlaceModel["look"]) => {
      const places = [place({ id: "protection-racket", look, spot: spot(0.5) })];
      const el = await mount("mc-run-map", {
        model: { ...model, setting: "radar-city", places, here: 0, selected: "protection-racket" },
      });
      return [find(el, ".scenery .safe") !== null, find(el, ".scenery .fire") !== null];
    };
    expect(await drawn("next")).toEqual([false, false]);
    expect(await drawn("won")).toEqual([true, false]);
    expect(await drawn("failed")).toEqual([false, true]);
  });

  it("flies the crew in on arriving, and not again on the way back from a place", async () => {
    const box = { width: 1000, height: 600 };
    expect((await mount("mc-run-map", { model, box })).hasAttribute("entering")).toBe(true);
    const back = await mount("mc-run-map", { model: { ...model, returning: true }, box });
    expect(back.hasAttribute("entering")).toBe(false);
  });

  it("holds still when less motion is asked for", async () => {
    const el = await mount("mc-run-map", {
      model: { ...model, reducedMotion: true },
      box: { width: 1000, height: 600 },
    });
    expect([el.hasAttribute("still"), el.hasAttribute("entering")]).toEqual([true, false]);
  });
});
