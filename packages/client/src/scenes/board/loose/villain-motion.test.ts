import type { InstanceId } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import type { BoardModel } from "../../../view/board-model.js";
import {
  DEFEND_WORD_AT,
  DEFEND_WORD_MS,
  LUNGE_HIT_MS,
  planVillainMotion,
  type VillainMotionPlan,
} from "../../../view/loose-villain-motion.js";
import { VillainMotion } from "./villain-motion.js";

vi.mock("phaser", () => ({
  default: { Scenes: { Events: { UPDATE: "update", SHUTDOWN: "shutdown" } }, Math: { Vector2: class {} } },
}));
vi.mock("../../../art/card-art.js", () => ({ cardArt: () => null, drawArt: () => null }));
vi.mock("../../../ui/rex.js", () => ({ setMask: () => undefined }));
vi.mock("../../../ui/card-frame.js", () => ({ fillCardShape: () => {}, strokeCardShape: () => {} }));
vi.mock("../../../ui/theme.js", () => ({ cssOf: () => "", textStyle: () => ({}) }));
vi.mock("../../../ui/widgets.js", () => ({ fitText: () => {} }));
vi.mock("../selection.js", () => ({ focusKey: () => "" }));
vi.mock("../context.js", () => ({ pileKey: () => "" }));
vi.mock("../character-panel.js", () => ({ TILT_ANGLE: 0, TILT_FIT: 1, TILT_SHADE: 0 }));
vi.mock("./character-card-flight.js", () => ({ characterCardFlight: () => null }));
vi.mock("../../../art/art-source.js", () => ({ artFor: () => null, CARD_BACKS: { encounter: { key: "back" } } }));
vi.mock("../../../view/board-model.js", () => ({ faceOf: () => ({ kind: "front" }) }));
vi.mock("@mc/engine", async (original) => ({
  ...(await original<typeof import("@mc/engine")>()),
  cardOf: () => undefined,
  getInstance: () => ({}),
}));

const lunge: VillainMotionPlan = planVillainMotion({
  activation: { enemy: "rhino" as InstanceId, target: "hero" as InstanceId, tone: "damage" },
  floats: [],
  dealt: [],
  opening: false,
  still: false,
})!;

const scene = { time: { now: 1000 }, events: { on: () => {}, once: () => {}, off: () => {} }, input: {} };

// What follows a lunge (the defender's turn) waits for what is left of it, whatever the speed of the steps.
describe("the time left of a lunge the table is held for", () => {
  it("counts down to the strike and is nothing after", () => {
    const motion = new VillainMotion(scene as never);
    const plan = planVillainMotion({
      activation: { enemy: "villain" as never, target: "hero" as never, tone: "damage" },
      floats: [],
      dealt: [],
      opening: false,
      still: false,
    })!;
    expect(motion.strikeRemaining).toBe(0);
    motion.land(plan, { model: null, game: null });
    expect(motion.strikeRemaining).toBe(LUNGE_HIT_MS);
    scene.time.now += 150;
    expect(motion.strikeRemaining).toBe(LUNGE_HIT_MS - 150);
    scene.time.now += LUNGE_HIT_MS;
    expect(motion.strikeRemaining).toBe(0);
  });
});

describe("a spell waiting for the status it puts on", () => {
  const status = () =>
    planVillainMotion({
      activation: null,
      floats: [{ instanceId: "hero" as never, text: "CONFUSED", tone: "status" } as never],
      dealt: [],
      opening: false,
      still: false,
    })!;
  const quiet = () => planVillainMotion({ activation: null, floats: [], dealt: [], opening: true, still: false })!;
  const tints = (motion: VillainMotion) => motion.lastPlan!.acts.flatMap((act) => ("tint" in act ? [act.tint] : []));

  it.each([
    ["tints the status of the step after next", 1, [7]],
    ["is forgotten after two steps with none", 2, []],
  ])("%s", (_case, quietSteps, tinted) => {
    const motion = new VillainMotion(scene as never);
    motion.awaitSpell(7);
    for (let step = 0; step < quietSteps; step++) motion.land(quiet(), { model: null, game: null });
    motion.land(status(), { model: null, game: null });
    expect(tints(motion)).toEqual(tinted);
  });
});

describe('what is left of a "Defends!" being read', () => {
  it.each([
    ["counts down until the word is gone", false, DEFEND_WORD_AT + DEFEND_WORD_MS],
    ["holds nothing back under reduced motion", true, 0],
  ])("%s", (_case, still, expected) => {
    const motion = new VillainMotion(scene as never);
    const plan = planVillainMotion({
      activation: null,
      floats: [],
      dealt: [],
      opening: false,
      still,
      defense: { defender: "hero" as never, enemy: "villain" as never },
    })!;
    motion.land(plan, { model: null, game: null });
    expect(motion.wordRemaining).toBe(expected);
    scene.time.now += DEFEND_WORD_AT + DEFEND_WORD_MS;
    expect(motion.wordRemaining).toBe(0);
  });
});

describe("the villain's motion on a table that goes away", () => {
  it("is dropped whole, with no hold left and no draw asked for", () => {
    const motion = new VillainMotion(scene as never);
    const redraw = vi.fn();
    motion.redraw = redraw;
    motion.land(lunge, { model: null, game: null });
    expect(motion.strikeRemaining).toBe(LUNGE_HIT_MS);
    motion.stop();
    expect([motion.running, motion.strikeRemaining, motion.readRemaining]).toEqual([false, 0, 0]);
    expect(redraw).not.toHaveBeenCalled();
  });
});

describe("a step shown again after its blow removed a card", () => {
  const rect = { x: 1, y: 2, width: 30, height: 40 };
  const table = (ids: readonly string[]) =>
    ({ hitRects: new Map(ids.map((id) => [id, rect])), focusRects: new Map(), characterCards: new Map() }) as never;
  const landing = (seat: string) => ({ model: { perspectiveId: seat } as unknown as BoardModel, game: null });
  const shownAgain = (between: (motion: VillainMotion) => void, seat = "p1") => {
    const motion = new VillainMotion(scene as never);
    motion.render(table(["rhino", "hero"]), null, rect);
    motion.land(lunge, landing("p1"));
    motion.render(table(["rhino"]), null, rect);
    // The press on "Show that again" ends what still moved.
    motion.finish();
    between(motion);
    motion.land(lunge, landing(seat));
    return [...motion.lastPlaces.keys()];
  };

  it("goes from where the step's cards lay", () => {
    expect(shownAgain(() => {})).toEqual(["rhino", "hero"]);
  });

  it("forgets them over a new layout, a stop or another seat", () => {
    expect(shownAgain((motion) => motion.forget())).toEqual(["rhino"]);
    expect(shownAgain((motion) => motion.stop())).toEqual(["rhino"]);
    expect(shownAgain(() => {}, "p2")).toEqual(["rhino"]);
  });
});

describe("a card of the table that is hit", () => {
  it("shakes as it is drawn, each object once by its outermost box, and no copy stands in for it", () => {
    let update: (() => void) | null = null;
    const made: string[] = [];
    const node: unknown = new Proxy({} as Record<string, unknown>, {
      get: (target, key: string) => (key in target ? target[key] : key === "then" ? undefined : () => node),
    });
    const add = new Proxy({}, { get: (_t, key: string) => () => (made.push(key), node) });
    const clock = { now: 0 };
    const stage = {
      time: clock,
      add,
      scale: { gameSize: { width: 800, height: 600 } },
      events: {
        on: (_name: string, run: () => void, by: unknown) => void (update = run.bind(by)),
        once: () => {},
        off: () => {},
      },
      input: {},
    };
    const box = { x: 10 } as { x: number; parentContainer?: unknown };
    const [face, again] = [
      { x: 0, parentContainer: box },
      { x: 0, parentContainer: box },
    ];
    const bar = { x: 40 };
    const rect = { x: 0, y: 0, width: 100, height: 140 };
    const frame = {
      hitRects: new Map([
        ["rhino", { ...rect, x: 400 }],
        ["hero", rect],
      ]),
      focusRects: new Map(),
      pileRects: new Map(),
      sideShapes: new Map(),
      characterCards: new Map(),
      inPlay: new Map(),
      cardArt: new Map([["hero", [face, again, bar]]]),
    } as never;
    const plan = planVillainMotion({
      activation: { enemy: "rhino" as InstanceId, target: "hero" as InstanceId, tone: "damage" },
      floats: [{ anchor: "hero" as InstanceId, text: "-2", tone: "damage" } as never],
      dealt: [],
      opening: false,
      still: false,
    })!;
    const lunging = plan.acts.find((act) => act.kind === "lunge")!;
    expect(lunging).toHaveProperty("struck", true);
    const motion = new VillainMotion(stage as never);
    motion.land(plan, { model: null, game: null });
    const game = { instances: { rhino: {}, hero: {} }, cardPool: {} } as never;
    motion.render(frame, game, rect);
    const moved: number[][] = [];
    for (clock.now = 0; clock.now < plan.endAt; clock.now += 16) {
      update!();
      moved.push([box.x - 10, bar.x - 40, face.x, again.x]);
    }
    const shaken = moved.filter(([dx]) => dx !== 0);
    expect(shaken.length).toBeGreaterThan(3);
    for (const [dx, onBar, inBox, other] of shaken)
      expect([onBar!.toFixed(3), inBox, other]).toEqual([dx!.toFixed(3), 0, 0]);
  });
});

describe("the number on who the villain hits", () => {
  /** The ends of the dashes of every line drawn to who they go at. */
  const dashes: number[][] = [];
  const over = { x: 0, y: 0, width: 1440, height: 900 };
  const hero = { x: 600, y: 300, width: 100, height: 140 };
  /** Where the number bursts when the villain lies at `x`. */
  const burstFrom = (x: number, hurt = "hero", hers: object[] = [], then: object[] = [], after = hers): number => {
    const made = (): object =>
      new Proxy(
        { width: 40 },
        {
          get: (from, key) =>
            key in from ? from.width : (...at: number[]) => (key === "lineBetween" && dashes.push(at.slice(2)), made()),
        },
      ) as never;
    const spots: number[] = [];
    const container = (at: number) => {
      spots.push(at);
      return made();
    };
    const time = { now: 0 };
    let update = (): void => undefined;
    const on = (_name: string, run: () => void, by: unknown) => void (update = run.bind(by));
    const events = { ...scene.events, on };
    const drawing = {
      ...scene,
      time,
      events,
      scale: { gameSize: over },
      add: { graphics: made, text: made, container },
    };
    const motion = new VillainMotion(drawing as never);
    const plan = planVillainMotion({
      activation: { enemy: "rhino" as InstanceId, target: "hero" as InstanceId, tone: "damage" },
      floats: [{ anchor: hurt, text: "-2", tone: "damage" } as never],
      dealt: [],
      opening: false,
      still: false,
    })!;
    const places = new Map([
      ["rhino", { x, y: 600, width: 100, height: 140 }],
      ["hero", hero],
      ["ally", hero],
      // As a phone has a minion: a tile wider than the card it turns into.
      ["tile", { x: 600, y: 300, width: 200, height: 140 }],
    ]);
    const empty = new Map();
    const others = ["focusRects", "pileRects", "sideShapes", "cardArt", "inPlay"].map((each) => [each, empty]);
    // His card, which the blow sets out from, lies on the right of the place he has.
    const his = { mode: "shown", rest: places.get("rhino"), out: { x: x + 20, y: 600, width: 100, height: 140 } };
    const table = (spots: object[]) => {
      const characterCards = new Map([["rhino", his], ...spots.map((spot) => ["hero", spot] as const)] as never);
      return { ...Object.fromEntries(others), hitRects: places, characterCards } as never;
    };
    motion.render(table(hers), {} as never, over);
    const acts = plan.acts.filter((act) => act.kind === "burst" || act.kind === "lunge");
    motion.land({ ...plan, acts: [...(then as typeof acts), ...acts] }, landed);
    motion.render(table(after), {} as never, over);
    const at = spots.at(-1)!;
    dashes.length = 0;
    for (; time.now < LUNGE_HIT_MS; time.now += 16) update();
    return at;
  };
  const landed = { model: null, game: null };

  it("is on the corner away from the villain", () => {
    expect(burstFrom(50)).toBe(700);
    expect(burstFrom(1250)).toBe(600);
    // The ally is only hurt by it, and the villain by what comes back.
    expect(burstFrom(1250, "ally")).toBe(600);
    expect(burstFrom(1250, "rhino")).toBe(1350);
  });

  it("is on their own card where their side shows it, and on the card a beaten one turns into", () => {
    const rest = { x: 620, y: 340, width: 60, height: 84 };
    expect(burstFrom(50, "hero", [{ mode: "shown", rest, out: rest }])).toBe(680);
    expect(burstFrom(50, "hero", [{ mode: "tucked", rest, out: rest }])).toBe(700);
    // The blow goes there too: its line comes down on the card, or on the middle of the side.
    const reaches = (mode: string) => {
      burstFrom(50, "hero", [{ mode, rest, out: rest }]);
      return Math.min(...dashes.map(([, y]) => y!));
    };
    // The blow may move her card, or take it off the table: it still lands where it set out for.
    for (const after of [[], [{ mode: "shown", rest: { ...rest, x: 900 } }]])
      expect(burstFrom(50, "hero", [{ mode: "shown", rest, out: rest }], [], after)).toBe(680);
    expect(reaches("shown")).toBeGreaterThan(reaches("tucked") + 8);
    const beaten = { kind: "defeat", card: "tile", start: 0, hit: 900, end: 1300 };
    expect(burstFrom(50, "tile")).toBe(798);
    expect(burstFrom(50, "tile", [], [beaten])).toBe(750);
  });
});
