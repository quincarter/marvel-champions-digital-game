import { describe, expect, it } from "vitest";
import { GMW_MAP } from "../campaign/maps/gmw.js";
import { CAMPAIGN_MAPS } from "../campaign/maps/index.js";
import {
  CAPTION,
  crewWidthOf,
  isShortMap,
  mapLayoutOf,
  RING,
  SHORT_CAPTION,
  type MapNode,
} from "./campaign-map-layout.js";

const SIZES = [
  [360, 398],
  [375, 398],
  [412, 398],
  [412, 467],
  [412, 655],
  [768, 700],
  [820, 948],
  [1180, 612],
  [924, 268],
  [860, 212],
  [900, 350],
  [1440, 772],
  [1920, 872],
] as const;

const gap = (a: MapNode, b: MapNode): number => Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r;

describe("mapLayoutOf", () => {
  it.each(SIZES)("keeps every place on the stage and apart from the others at %ix%i", (width, height) => {
    const all = Object.values(CAMPAIGN_MAPS).flatMap((map) => [...map.places.keys()].map((here) => ({ map, here })));
    for (const { map, here } of all) {
      const layout = mapLayoutOf({ width, height }, map.start, map.places, here, 4);
      // Four heroes, where their flight ends.
      const crew = Number(layout.flight.split(" ").at(-2));
      const wide = crewWidthOf(4, layout.face);
      expect(layout.beside ? crew : crew - wide / 2).toBeGreaterThanOrEqual(0);
      expect(layout.beside ? crew + wide : crew + wide / 2).toBeLessThanOrEqual(layout.width);
      // Nothing of the place they are at is above the stage, where no scrolling reaches (its ring, their faces).
      const there = layout.nodes[here]!;
      expect(there.y - there.r * RING[map.places[here]!.kind]).toBeGreaterThanOrEqual(0);
      expect(Number(layout.flight.split(" ").at(-1)) - layout.face / 2).toBeGreaterThanOrEqual(0);
      layout.nodes.forEach((node, index) => {
        expect(node.x - node.r).toBeGreaterThanOrEqual(0);
        expect(node.x + node.r).toBeLessThanOrEqual(layout.width);
        expect(node.y - node.r).toBeGreaterThanOrEqual(0);
        const caption = isShortMap(width, height) ? SHORT_CAPTION : CAPTION;
        expect(node.y + node.r + caption).toBeLessThanOrEqual(layout.height);
        for (const other of layout.nodes.slice(index + 1)) expect(gap(node, other)).toBeGreaterThan(0);
      });
    }
  });

  it.each(SIZES)("keeps the crew on the stage before they have chosen where to go at %ix%i", (width, height) => {
    const { start, places } = CAMPAIGN_MAPS.fne!;
    const layout = mapLayoutOf({ width, height }, start, places, -1, 4);
    expect(layout.home.y - layout.face / 2).toBeGreaterThanOrEqual(0);
  });

  it("needs a scrollbar or not whatever the scrollbar takes of its width", () => {
    // Were the least height to go by the width, the bar would come and go without end as the map was laid out again.
    for (const map of Object.values(CAMPAIGN_MAPS)) {
      const least = (width: number) => mapLayoutOf({ width, height: 330 }, map.start, map.places, 0, 4).height;
      expect(least(290)).toBe(least(300));
    }
  });

  it("keeps a place where it is as the crew flies on", () => {
    for (const map of Object.values(CAMPAIGN_MAPS)) {
      const tops = [...map.places.keys()].map((here) =>
        mapLayoutOf({ width: 412, height: 467 }, map.start, map.places, here, 4).nodes.map((node) => node.y),
      );
      for (const other of tops) expect(other).toEqual(tops[0]);
    }
  });

  it("flies the route as far as the crew, and leaves the rest ahead", () => {
    const at = (here: number) => mapLayoutOf({ width: 1440, height: 772 }, GMW_MAP.start, GMW_MAP.places, here, 4);
    const legs = (path: string): number => path.split("C").length - 1;
    expect([legs(at(0).flown), legs(at(0).ahead)]).toEqual([1, 8]);
    expect([legs(at(3).flown), legs(at(3).ahead)]).toEqual([4, 5]);
    expect([legs(at(8).flown), at(8).ahead]).toEqual([9, ""]);
  });
});
