import type { GameEvent, GameState, InstanceId } from "@mc/engine";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BoardModel } from "../../../view/board-model.js";
import type { BoardFrame } from "../context.js";
import { LooseMotion } from "./motion.js";

const session = vi.hoisted(() => ({ reducedMotion: false }));

vi.mock("phaser", () => ({
  default: { Input: { Events: { POINTER_DOWN: "pointerdown" } }, Math: { Vector2: class {} } },
}));
vi.mock("../../../session.js", () => ({ appSession: () => ({ settings: session }) }));
vi.mock("../../../art/card-art.js", () => ({
  cardArt: () => ({ request: () => undefined }),
  drawArt: () => undefined,
}));
vi.mock("../../../ui/card-frame.js", () => ({ fillCardShape: () => undefined, strokeCardShape: () => undefined }));
vi.mock("../../../ui/widgets.js", () => ({ fitText: () => undefined }));
vi.mock("../../../ui/theme.js", () => ({ cssOf: () => "", textStyle: () => ({}) }));
vi.mock("../../../art/art-source.js", () => ({ artFor: () => undefined }));
vi.mock("../selection.js", () => ({ focusKey: () => "" }));

// Vision (an ally) attacks the minion: it hits at 820 and is home at 1500.
const events = [
  { type: "cardExhausted", instanceId: "ally" },
  { type: "damageDealt", sourceInstanceId: "ally", targetInstanceId: "minion", amount: 2 },
] as unknown as GameEvent[];
const game = {
  players: [{ playerId: "p1", identity: { instanceId: "hero" } }],
  instances: {
    ally: { instanceId: "ally", cardId: "vision", controllerId: "p1" },
    minion: { instanceId: "minion", cardId: "thug" },
  },
  cardPool: { vision: { type: "ally" }, thug: { type: "minion" } },
} as unknown as GameState;
const pile = { perspectiveId: "p1", victoryDisplay: [], myPiles: {}, encounterPiles: {}, hand: [] };
const before = pile as unknown as BoardModel;
const frame = {
  handTurns: new Map(),
  hitRects: new Map(),
  focusRects: new Map(),
  pileRects: new Map(),
} as unknown as BoardFrame;

vi.mock("../../../view/board-model.js", () => ({
  faceOf: (state: GameState, id: InstanceId) => ({ kind: state.instances[id]?.facedownAs ? "back" : "front" }),
}));

describe("loose card motion on the scene's clock", () => {
  let clock: { now: number };
  let pointer: { isDown: boolean };
  let settle: ReturnType<typeof vi.fn<() => void>>;
  let redraw: ReturnType<typeof vi.fn<() => void>>;
  let motion: LooseMotion;
  const land = (state: GameState = game) => motion.land(events, state, { frame, model: before, game: state });
  const at = (ms: number) => {
    clock.now = ms;
    motion.tick();
  };

  beforeEach(() => {
    session.reducedMotion = false;
    clock = { now: 0 };
    pointer = { isDown: false };
    settle = vi.fn<() => void>();
    redraw = vi.fn<() => void>();
    const scene = { time: clock, input: { on: () => undefined, off: () => undefined, activePointer: pointer } };
    motion = new LooseMotion(scene as never, settle);
    motion.redraw = redraw;
  });
  afterEach(() => vi.unstubAllGlobals());

  it("holds the table until the hit, then draws it", () => {
    expect(land()).not.toBeNull();
    at(819);
    expect(motion.holding).toBe(true);
    expect(redraw).not.toHaveBeenCalled();
    at(820);
    expect(motion.holding).toBe(false);
    expect(redraw).toHaveBeenCalledTimes(1);
  });

  it("draws the table as it now stands when it is finished early, as for a hidden tab", () => {
    land();
    expect(motion.finish()).toBe(true);
    expect(motion.running).toBe(false);
    expect(settle).toHaveBeenCalledTimes(1);
    expect(redraw).toHaveBeenCalledTimes(1);
  });

  it("settles a motion the next command cuts off", () => {
    land();
    expect(settle).not.toHaveBeenCalled();
    at(100);
    land();
    expect(settle).toHaveBeenCalledTimes(1);
  });

  it("plans nothing while the page is hidden", () => {
    vi.stubGlobal("document", { hidden: true });
    expect(land()).toBeNull();
    expect(motion.running).toBe(false);
  });

  it("opens a waiting sheet when the motion ends by itself", () => {
    const sheet = vi.fn<() => void>();
    land();
    expect(motion.wait(sheet)).toBe(true);
    at(1400);
    expect(sheet).not.toHaveBeenCalled();
    at(3000);
    expect(sheet).toHaveBeenCalledTimes(1);
    expect(motion.awaited).toBe(false);
  });

  it("keeps the draw and the waiting sheet for the release of the press that ended it", () => {
    const sheet = vi.fn<() => void>();
    land();
    motion.wait(sheet);
    pointer.isDown = true;
    motion.finish();
    at(10);
    expect(redraw).not.toHaveBeenCalled();
    expect(sheet).not.toHaveBeenCalled();
    pointer.isDown = false;
    at(20);
    expect(redraw).toHaveBeenCalledTimes(1);
    expect(sheet).toHaveBeenCalledTimes(1);
  });

  it("has nothing wait for a fade under reduced motion", () => {
    session.reducedMotion = true;
    land();
    expect(motion.running).toBe(true);
    expect(motion.wait(vi.fn<() => void>())).toBe(false);
  });

  it("takes a facedown Drone for a minion, even once the defeat has turned its card back over", () => {
    const drawn = {
      ...game,
      instances: {
        ...game.instances,
        minion: { instanceId: "minion", cardId: "vision", facedownAs: { kind: "minion", traits: ["Drone"] } },
      },
    } as unknown as GameState;
    const after = {
      ...game,
      instances: { ...game.instances, minion: { instanceId: "minion", cardId: "vision", controllerId: "p1" } },
    } as unknown as GameState;
    const hit = [{ type: "damageDealt", sourceInstanceId: "minion", targetInstanceId: "ally", amount: 1 }];
    expect(motion.land(hit as unknown as GameEvent[], after, { frame, model: before, game: drawn })).toBeNull();
  });

  it("never draws the name under a facedown card, on the table or on its way off it", () => {
    const names: string[] = [];
    const node: object = new Proxy({}, { get: (_target, key) => (key === "then" ? undefined : () => node) });
    const add = new Proxy({} as Record<string, unknown>, {
      get: (_target, key) => (_x: number, _y: number, words: string) => {
        if (key === "text") names.push(words);
        return node;
      },
    });
    const scene = {
      time: clock,
      add,
      scale: { gameSize: { width: 800, height: 600 } },
      input: { on: () => undefined, off: () => undefined, activePointer: pointer },
    };
    const drawing = new LooseMotion(scene as never, settle);
    const cardPool = { vision: { type: "ally", name: "Vision" }, secret: { type: "ally", name: "Under the Drone" } };
    const table = (minion: object) =>
      ({ ...game, cardPool, instances: { ...game.instances, minion } }) as unknown as GameState;
    const drawn = table({ instanceId: "minion", cardId: "secret", facedownAs: { kind: "minion", traits: ["Drone"] } });
    const after = table({ instanceId: "minion", cardId: "secret", ownerId: "p1" });
    const rect = { x: 0, y: 0, width: 100, height: 140 };
    const placed = {
      ...frame,
      hitRects: new Map([
        ["ally", rect],
        ["minion", { ...rect, x: 300 }],
      ]),
    } as unknown as BoardFrame;
    const defeat = [
      ...events,
      { type: "characterDefeated", instanceId: "minion" },
      { type: "cardMoved", instanceId: "minion", from: { kind: "playArea" }, to: { kind: "discard", playerId: "p1" } },
    ] as unknown as GameEvent[];
    drawing.land(defeat, after, { frame: placed, model: before, game: drawn });
    drawing.render(placed);
    // The attacker's own name shows that cards were drawn at all.
    expect(names).toContain("Vision");
    expect(names).not.toContain("Under the Drone");
  });
});
