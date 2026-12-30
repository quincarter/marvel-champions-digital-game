import type { InstanceId } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import type { CampaignAct } from "../../../view/loose-campaign-motion.js";
import { drawCampaign, type CampaignDraw } from "./motion-campaign.js";

vi.mock("phaser", () => ({ default: {} }));
vi.mock("./motion-special.js", () => ({
  stampWord: () => {},
  toSize: () => 1,
  bumpResting: (card: { setVisible(on: boolean): void }, _rect: unknown, since: number) =>
    card.setVisible(since >= 0 && since < 300),
}));

const id = (name: string): InstanceId => name as InstanceId;

/** Stands for a drawn object: it keeps whether it is shown, and takes every other call. */
function object(): { visible: boolean } {
  const state = { visible: true };
  const proxy: { visible: boolean } = new Proxy(state, {
    get: (target, key) => {
      if (key === "visible") return target.visible;
      if (key === "setVisible") return (visible: boolean) => ((target.visible = visible), proxy);
      return () => proxy;
    },
  });
  return proxy;
}

/** A drawing of `act` with the table released at `from`; `shown` says which copies are up at a time. */
function drawn(act: CampaignAct, from: number) {
  const objects: { visible: boolean }[] = [];
  const places: ((at: number) => void)[] = [];
  const make = () => {
    const made = object();
    objects.push(made);
    return made as never;
  };
  const rect = { x: 100, y: 100, width: 100, height: 140 };
  const draw: CampaignDraw = {
    scene: { scale: { gameSize: { width: 1000, height: 800 } }, add: { graphics: () => object() as never } } as never,
    window: { x: 0, y: 0, width: 1000, height: 800 },
    still: false,
    phone: false,
    seat: null,
    from,
    card: make,
    disc: make,
    add: (each) => each,
    slot: make,
    place: (run) => void places.push(run),
    rect: () => rect,
    side: () => null,
    near: () => [],
    powers: () => [],
    name: () => null,
    was: () => rect,
    now: () => ({ ...rect, x: 400 }),
    pileBox: () => rect,
  };
  drawCampaign(draw, act as Exclude<CampaignAct, { kind: "wash" }>);
  return (at: number): number => {
    for (const run of places) run(at);
    return objects.filter((each) => each.visible).length;
  };
}

// Until the hero's blow lands the table still shows the old cards: a copy over them would show the change early.
describe("before the table is let go", () => {
  it.each<[string, CampaignAct]>([
    [
      "a captive waiting under its scheme",
      { kind: "arrive", card: id("ally"), from: { under: id("scheme") }, start: 800, land: 2300, end: 2600 },
    ],
    ["a card turning over", { kind: "reface", card: id("bell"), start: 1000, turn: 1210, end: 2020 }],
    ["a place about to leave", { kind: "leave", card: id("place"), start: 0, end: 720 }],
  ])("puts nothing over %s", (_name, act) => {
    const shown = drawn(act, 800);
    expect(shown(0)).toBe(0);
    expect(shown(400)).toBe(0);
  });

  it("puts the waiting copy up once the table is let go", () => {
    const shown = drawn(
      { kind: "arrive", card: id("ally"), from: { under: id("scheme") }, start: 1000, land: 2500, end: 2800 },
      800,
    );
    expect(shown(900)).toBeGreaterThan(0);
  });
});

/** A drawing of `act` that says which copies are up at a time, each by its card, its look and where it was made. */
function copies(act: CampaignAct, more: Partial<CampaignDraw> = {}) {
  const made: { key: string; node: { visible: boolean } }[] = [];
  const places: ((at: number) => void)[] = [];
  const rect = { x: 100, y: 100, width: 100, height: 140 };
  const draw = {
    scene: { scale: { gameSize: { width: 1000, height: 800 } }, add: { graphics: () => object() as never } },
    window: { x: 0, y: 0, width: 1000, height: 800 },
    still: false,
    from: 0,
    card: (card: InstanceId, at: { x: number }, look = "after") => {
      const node = object();
      made.push({ key: `${card} ${look} ${at.x}`, node });
      return node as never;
    },
    add: (each: unknown) => each,
    slot: () => object() as never,
    place: (run: (at: number) => void) => void places.push(run),
    side: () => null,
    was: () => rect,
    now: () => rect,
    ...more,
  } as unknown as CampaignDraw;
  drawCampaign(draw, act as Exclude<CampaignAct, { kind: "wash" }>);
  return (at: number): string[] => {
    for (const run of places) run(at);
    return made.filter((each) => each.node.visible).map((each) => each.key);
  };
}

describe("an ally being captured", () => {
  const capture: CampaignAct = {
    kind: "capture",
    card: id("ally"),
    on: id("prison"),
    facedown: true,
    start: 0,
    land: 1500,
    end: 1800,
  };

  it("turns its back on the way when it will lie facedown", () => {
    const shown = copies(capture);
    expect(shown(400)).toEqual([expect.stringMatching(/^ally before /)]);
    expect(shown(1400)).toEqual([expect.stringMatching(/^ally back /)]);
  });

  it("keeps its face when it is held faceup", () => {
    const shown = copies({ ...capture, facedown: false });
    expect(shown(1400)).toEqual([expect.stringMatching(/^ally before /)]);
  });
});

describe("another villain becoming active", () => {
  const act: CampaignAct = { kind: "activate", card: id("next"), old: id("old"), start: 800, end: 1280 };
  const big = { x: 500, y: 100, width: 200, height: 280 };
  const tile = { x: 800, y: 100, width: 100, height: 140 };
  const places = {
    was: (card: InstanceId) => (card === "next" ? tile : big),
    now: (card: InstanceId) => (card === "next" ? big : tile),
  };

  it("shows both as they were while it waits its turn, then grows the new one", () => {
    const shown = copies(act, places);
    expect(shown(400)).toEqual(expect.arrayContaining(["next before 800", "old before 500"]));
    expect(shown(400)).not.toContain("next after 500");
    expect(shown(900)).toContain("next after 500");
    expect(shown(900)).not.toContain("old before 500");
  });

  it("sends no copy of a villain that has a whole side across the table", () => {
    const shape = [{ x: 0, y: 0 }];
    const shown = copies(act, { ...places, side: () => ({ picture: null, card: null, shape }) });
    expect(shown(900).filter((key) => key.startsWith("next"))).toEqual([]);
  });
});

describe("a ship that shoots", () => {
  it("is in the air until it is back in its place", () => {
    const shown = copies({ kind: "shot", card: id("ship"), target: id("target"), start: 0, end: 1000 });
    expect(shown(500).length).toBeGreaterThan(0);
    expect(shown(1100)).toEqual([]);
  });
});

describe("another villain becoming active on a table of whole sides", () => {
  it("dims the whole table and brings it up as the change plays", () => {
    const fills: number[][] = [];
    let alpha = 0;
    let visible = true;
    const veil = {
      setDepth: () => veil,
      fillStyle: () => veil,
      fillRect: (...at: number[]) => (fills.push(at), veil),
      setVisible: (on: boolean) => ((visible = on), veil),
      setAlpha: (to: number) => ((alpha = to), veil),
    };
    const shown = copies(
      { kind: "activate", card: id("next"), old: id("last"), start: 0, end: 480 },
      {
        scene: { scale: { gameSize: { width: 1000, height: 800 } }, add: { graphics: () => veil } } as never,
        side: () => ({ picture: null, shape: [], card: null }),
        now: () => null,
      },
    );
    shown(0);
    expect(fills).toEqual([[0, 0, 1000, 800]]);
    expect([visible, alpha]).toEqual([true, 0.4]);
    shown(400);
    expect(visible).toBe(false);
  });
});

describe("a card that lies elsewhere once it is turned over", () => {
  it("leaves its new place empty from when the table is let go until it lands", () => {
    const gap = object();
    const shown = copies(
      { kind: "reface", card: id("gaze"), start: 1000, turn: 1210, end: 2020 },
      { from: 800, slot: () => gap as never },
    );
    const empty = [400, 799, 800, 900, 1500, 2019, 2020].map((at) => (shown(at), gap.visible));
    expect(empty).toEqual([false, false, true, true, true, true, false]);
  });

  it("turns where it lay and glides to where it lies", () => {
    const made: { look: string; x: number }[] = [];
    let x = 0;
    const card = (_id: InstanceId, rect: { x: number }, look = "after") => {
      made.push({ look, x: rect.x });
      const node: object = new Proxy(
        {},
        { get: (_target, key) => (to: number) => (key === "setPosition" && (x = to), node) },
      );
      return node as never;
    };
    const shown = copies(
      { kind: "reface", card: id("gaze"), start: 200, turn: 410, end: 1220 },
      {
        was: () => ({ x: 500, y: 600, width: 120, height: 60 }),
        now: () => ({ x: 40, y: 660, width: 200, height: 20 }),
        card,
      },
    );
    expect(made[0]).toEqual({ look: "before", x: 500 });
    shown(700);
    expect(x).toBe(560);
    shown(1220);
    expect(x).toBeCloseTo(140);
  });
});
