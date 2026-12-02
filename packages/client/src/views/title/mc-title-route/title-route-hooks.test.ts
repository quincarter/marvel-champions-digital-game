import { describe, expect, it } from "vitest";
import type { FocusStop } from "../../../services/focus/focus-service.js";
import type { TitleStops } from "./title-route-focus.js";
import { titleRouteRects } from "./title-route-hooks.js";

const stop = (id: string, inset?: number): FocusStop =>
  ({ id, element: {} as HTMLElement, ...(inset === undefined ? {} : { inset }) }) as FocusStop;

const stopsOf = (list: FocusStop[], boxes: Record<string, { x: number; y: number; width: number; height: number }>) =>
  ({ stops: list, order: list.map((s) => s.id), box: (id: string) => boxes[id] ?? null }) as TitleStops;

describe("titleRouteRects", () => {
  it("reports the notice bar inset by its ring inset, as the ring draws it, and other stops as drawn", () => {
    const rects = titleRouteRects(
      stopsOf([stop("release-notice", 6), stop("new-game")], {
        "release-notice": { x: 0, y: 0, width: 390, height: 40 },
        "new-game": { x: 20, y: 100, width: 200, height: 48 },
      }),
    );
    expect(rects).toEqual([
      { key: "release-notice", rect: { x: 6, y: 6, width: 378, height: 28 } },
      { key: "new-game", rect: { x: 20, y: 100, width: 200, height: 48 } },
    ]);
  });

  it("skips a stop with no box, and reports nothing before the page has drawn", () => {
    expect(titleRouteRects(stopsOf([stop("gone")], {}))).toEqual([]);
    expect(titleRouteRects(null)).toEqual([]);
  });
});
