import type { InstanceId } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import type { CampaignAct } from "../../../view/loose-campaign-motion.js";
import { drawCampaign, type CampaignDraw } from "./motion-campaign.js";

vi.mock("phaser", () => ({ default: {} }));
vi.mock("./motion-special.js", () => ({
  stampWord: () => {},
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
