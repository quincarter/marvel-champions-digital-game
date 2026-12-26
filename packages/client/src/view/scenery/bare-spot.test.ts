import { describe, expect, it } from "vitest";
import type { Rect } from "../layout.js";
import { bareSpot, SpotKeeper } from "./bare-spot.js";

const viewport = { x: 0, y: 0, width: 400, height: 300 };
const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const top = { x: 200, y: 0 };
const size = { width: 120, height: 40 };

describe("bare ground for a scenery", () => {
  it("covers nothing taken, standing as near the anchor as it can", () => {
    const taken = [{ x: 0, y: 0, width: 400, height: 60 }];
    const spot = bareSpot({ viewport, taken, panels: [] }, [size], top)!;
    expect(overlaps(spot.rect, taken[0]!)).toBe(false);
    expect(spot.rect.y).toBeLessThan(72);
  });

  it("stands inside a panel or clear of it, never across its edge", () => {
    const panel = { x: 100, y: 0, width: 200, height: 100 };
    const spot = bareSpot({ viewport, taken: [], panels: [panel] }, [{ width: 220, height: 40 }], top)!;
    expect(overlaps(spot.rect, panel)).toBe(false);
  });

  it("takes the next size down where the best has no room, and none where nothing fits", () => {
    const taken = [{ x: 0, y: 0, width: 400, height: 270 }];
    const sizes = [size, { width: 60, height: 20 }];
    expect(bareSpot({ viewport, taken, panels: [] }, sizes, top)?.size).toBe(sizes[1]);
    expect(bareSpot({ viewport, taken: [viewport], panels: [] }, sizes, top)).toBeNull();
  });

  it("goes back to its anchor once a ghost that displaced it has passed", () => {
    const keeper = new SpotKeeper<typeof size>();
    const ground = { viewport, taken: [], panels: [] };
    const home = keeper.find(ground, [size], top)!.rect;
    const away = keeper.find({ ...ground, taken: [home] }, [size], top)!.rect;
    expect(overlaps(away, home)).toBe(false);
    expect(keeper.find(ground, [size], top)!.rect).toEqual(home);
  });

  it("does not move for ground freed no nearer its anchor, and remembers its place under a sheet", () => {
    const keeper = new SpotKeeper<typeof size>();
    const ground = { viewport, taken: [{ x: 0, y: 0, width: 400, height: 100 }], panels: [] };
    const home = keeper.find(ground, [size], top)!.rect;
    expect(keeper.find(null, [size], top)).toBeNull();
    const elsewhere = [...ground.taken, { x: 0, y: 250, width: 40, height: 40 }];
    expect(keeper.find({ ...ground, taken: elsewhere }, [size], top)!.rect).toEqual(home);
  });

  it("rides a table scroll with the ground it stands on, and holds while a dock slides", () => {
    const keeper = new SpotKeeper<typeof size>();
    const ground = { viewport, taken: [{ x: 0, y: 0, width: 400, height: 100 }], panels: [] };
    const home = keeper.find(ground, [size], top, { scrollY: 0, sliding: false })!.rect;
    const scrolled = { ...ground, taken: [{ x: 0, y: 0, width: 400, height: 60 }] };
    expect(keeper.find(scrolled, [size], top, { scrollY: 40, sliding: false })!.rect).toEqual({
      ...home,
      y: home.y - 40,
    });
    const freed = { ...ground, taken: [] };
    expect(keeper.find(freed, [size], top, { scrollY: 40, sliding: true })!.rect.y).toBe(home.y - 40);
    expect(keeper.find(freed, [size], top, { scrollY: 40, sliding: false })!.rect.y).toBeLessThan(home.y - 40);
  });

  it("goes back where it stood after a scroll that left it no ground at all", () => {
    const keeper = new SpotKeeper<typeof size>();
    const ground = { viewport, taken: [{ x: 0, y: 0, width: 400, height: 100 }], panels: [] };
    const home = keeper.find(ground, [size], top, { scrollY: 0, sliding: false })!.rect;
    const full = { ...ground, taken: [viewport] };
    expect(keeper.find(full, [size], top, { scrollY: 100, sliding: false })).toBeNull();
    expect(keeper.find(ground, [size], top, { scrollY: 0, sliding: false })!.rect).toEqual(home);
  });

  it("looks again at the same ground once the scroll rests", () => {
    const keeper = new SpotKeeper<typeof size>();
    const ground = { viewport, taken: [{ x: 0, y: 0, width: 400, height: 100 }], panels: [] };
    const home = keeper.find(ground, [size], top)!.rect;
    const freed = { ...ground, taken: [] };
    const rest = { scrollY: 40, sliding: false };
    expect(keeper.find(freed, [size], top, rest)!.rect.y).toBe(home.y - 40);
    expect(keeper.held).toBe(true);
    expect(keeper.find(freed, [size], top, rest)!.rect.y).toBeLessThan(home.y - 40);
    expect(keeper.held).toBe(false);
  });

  it("asks for no further draw while a sheet is over the table, and keeps its place", () => {
    const keeper = new SpotKeeper<typeof size>();
    const ground = { viewport, taken: [{ x: 0, y: 0, width: 400, height: 100 }], panels: [] };
    const home = keeper.find(ground, [size], top)!.rect;
    keeper.find(ground, [size], top, { scrollY: 0, sliding: true });
    expect(keeper.held).toBe(true);
    expect(keeper.find(null, [size], top)).toBeNull();
    expect(keeper.held).toBe(false);
    expect(keeper.find({ ...ground, taken: [] }, [size], top)!.rect.y).toBeLessThanOrEqual(home.y);
  });

  it("forgets its place when the phone tab changes, sheet or no sheet", () => {
    const keeper = new SpotKeeper<typeof size>();
    const low = { viewport, taken: [{ x: 0, y: 0, width: 400, height: 100 }], panels: [] };
    const me = { scrollY: 40, sliding: false, tab: "me" };
    keeper.find(low, [size], top, me);
    const threat = { scrollY: 0, sliding: false, tab: "threat" };
    expect(keeper.find(null, [size], top, threat)).toBeNull();
    expect(keeper.find({ ...low, taken: [] }, [size], top, threat)!.rect.y).toBeLessThan(20);
  });
});

describe("the returning card", () => {
  const viewport = { x: 0, y: 0, width: 400, height: 300 };
  const pile = { x: 340, y: 100, width: 50, height: 70 };
  const sizes = [
    { width: 120, height: 160, labeled: true },
    { width: 40, height: 60, labeled: false },
  ];
  const spotBy = (taken: (typeof viewport)[]) =>
    bareSpot({ viewport, taken, panels: [] }, sizes, { x: pile.x + pile.width / 2, y: pile.y + pile.height / 2 });
  const overlaps = (a: typeof viewport, b: typeof viewport): boolean =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

  it("stands on bare ground beside the pile, covering no card or control", () => {
    const villain = { x: 0, y: 0, width: 180, height: 300 };
    const spot = spotBy([villain, pile])!;
    expect(spot.size.labeled).toBe(true);
    for (const taken of [villain, pile]) expect(overlaps(spot.rect, taken)).toBe(false);
    expect(spot.rect.x + spot.rect.width).toBeGreaterThan(pile.x - 16);
  });

  it("gives up its label where ground is short, and stands nowhere when there is none", () => {
    const most = { x: 0, y: 0, width: 400, height: 220 };
    const spot = spotBy([most])!;
    expect(spot.size.labeled).toBe(false);
    expect(overlaps(spot.rect, most)).toBe(false);
    expect(spotBy([viewport])).toBeNull();
  });
});
