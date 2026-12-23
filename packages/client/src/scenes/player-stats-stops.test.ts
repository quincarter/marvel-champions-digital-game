import { expect, test, vi } from "vitest";
import type { StatsListPage } from "./player-stats-stops.js";

const h = vi.hoisted(() => ({ keys: [] as string[] }));
vi.mock("../dom/element-stops.js", () => ({
  collectStops: () => h.keys.map((key) => ({ key })),
  focusStopsOf: vi.fn(),
}));
vi.mock("../dom/element-settle.js", () => ({ settleElements: vi.fn() }));

const { pagedKeyOf } = await import("./player-stats-stops.js");
/** Three rows to a page. */
const page = { list: { scroller: { clientHeight: 240 } } } as unknown as StatsListPage;

test("a page of decks is a page of rows, whether the row or its Showcase button has the focus", () => {
  h.keys = [0, 1, 2, 3, 4, 5].flatMap((i) => [`row:${i}`, `showcase:${i}`]);
  expect(pagedKeyOf(page, "row:1", 1)).toBe("row:4");
  expect(pagedKeyOf(page, "showcase:1", 1)).toBe("row:4");
  expect(pagedKeyOf(page, "showcase:4", -1)).toBe("row:1");
});
