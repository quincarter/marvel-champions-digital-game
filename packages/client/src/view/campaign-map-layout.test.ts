import { describe, expect, it } from "vitest";
import { GMW_MAP } from "../campaign/maps/gmw.js";
import { CAMPAIGN_MAPS } from "../campaign/maps/index.js";
import { captionOf, crewWidthOf, isShortMap, mapLayoutOf, RING, type MapNode } from "./campaign-map-layout.js";

const SIZES = [
  [360, 398],
  [375, 398],
  [412, 398],
  [412, 467],
  [412, 655],
  [430, 680],
  [768, 700],
  [820, 948],
  [1180, 612],
  [924, 268],
  [860, 212],
  [667, 170],
  [900, 350],
  [1000, 400],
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
        const caption = captionOf(map.places[index]!.kind, node.r, isShortMap({ width, height }));
        expect(node.y + node.r + caption).toBeLessThanOrEqual(layout.height);
        // On a tall map a caption also stays clear of the next place on its side of the route.
        const next = layout.nodes.slice(index + 1).find((other) => Math.abs(other.x - node.x) < layout.width * 0.2);
        if (layout.shape === "tall" && next) expect(node.y + node.r + caption).toBeLessThanOrEqual(next.y - next.r);
        for (const other of layout.nodes.slice(index + 1)) expect(gap(node, other)).toBeGreaterThan(0);
      });
    }
  });

  it.each(SIZES)("keeps the crew on the stage before they have chosen where to go at %ix%i", (width, height) => {
    const { start, places } = CAMPAIGN_MAPS.fne!;
    const { flight, face, ...stage } = mapLayoutOf({ width, height }, start, places, -1, 4);
    const [x, y] = flight.split("L")[1]!.split(" ").map(Number) as [number, number];
    const half = crewWidthOf(4, face) / 2;
    expect(Math.min(y - face / 2, x - half)).toBeGreaterThanOrEqual(0);
    expect(y + face / 2).toBeLessThanOrEqual(stage.height);
    expect(x + half).toBeLessThanOrEqual(stage.width);
  });

  it.each([
    [900, 331],
    [860, 212],
  ])("leaves a Market in its place on a low wide map, clear of the names beside it, at %ix%i", (width, height) => {
    const { nodes } = mapLayoutOf({ width, height }, GMW_MAP.start, GMW_MAP.places, 1, 4);
    GMW_MAP.places.forEach(({ kind, spot }, index) => {
      if (kind === "market") expect(Math.abs(nodes[index]!.y - spot.wide.y * height)).toBeLessThan(5);
    });
  });

  it("keeps its shape when a scrollbar takes some of its box", () => {
    const { start, places } = CAMPAIGN_MAPS.fne!;
    expect(mapLayoutOf({ width: 820, height: 745, shape: "tall" }, start, places, 0, 4).shape).toBe("tall");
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
