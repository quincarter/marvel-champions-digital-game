import type { GameEvent, GameState, InstanceId } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import type { BoardModel } from "../../view/board-model.js";
import type { BoardLayout } from "../../view/layout.js";
import { travelsFrom } from "../../view/travel.js";
import type { BoardFrame } from "./context.js";
import { BoardMotion } from "./motion.js";

vi.mock("phaser", () => ({ default: { Input: { Events: { POINTER_DOWN: "pointerdown" } } } }));
vi.mock("../../ui/rex.js", () => ({ setMask: () => undefined }));
vi.mock("../../session.js", () => ({
  appSession: () => ({ settings: { reducedMotion: false }, store: { state: { perspectiveId: "p1", game: null } } }),
}));
vi.mock("../../view/travel.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../view/travel.js")>();
  return { ...actual, travelsFrom: vi.fn(() => []) };
});
vi.mock("./loss-callout.js", () => ({
  LossCalloutStrip: class {
    land(): void {}
    reset(): void {}
  },
}));
vi.mock("./table-change-motion.js", () => ({
  TableChangeMotion: class {
    land(): void {}
    reset(): void {}
  },
}));
vi.mock("../../art/card-art.js", () => ({ cardArt: () => ({ request: () => undefined }), drawArt: () => undefined }));
vi.mock("../../art/art-source.js", () => ({
  artFor: () => undefined,
  artLanguageNow: () => "en",
  CARD_BACKS: {},
  defaultFaceFor: () => null,
}));
vi.mock("../../ui/widgets.js", () => ({ fitText: () => undefined, hatchRect: () => undefined }));
vi.mock("../../ui/theme.js", () => ({ cssOf: () => "", textStyle: () => ({}) }));
vi.mock("../../ui/tap.js", () => ({ onTap: () => undefined }));
vi.mock("../../ui/card-hover-preview.js", () => ({ HoverPreview: class {}, screenHoverArea: () => null }));
vi.mock("../../ui/card-frame.js", () => ({ fillCardShape: () => undefined, strokeCardShape: () => undefined }));
vi.mock("./selection.js", () => ({ focusKey: () => "" }));

const game = {
  players: [{ playerId: "p1", identity: { instanceId: "hero" } }],
  instances: {
    ally: { instanceId: "ally", cardId: "vision", controllerId: "p1" },
    minion: { instanceId: "minion", cardId: "thug" },
    drawn: { instanceId: "drawn", cardId: "vision", ownerId: "p1" },
  },
  cardPool: { vision: { type: "ally" }, thug: { type: "minion" } },
  encounterDecks: {},
} as unknown as GameState;
const attack = [
  { type: "cardExhausted", instanceId: "ally" },
  { type: "damageDealt", sourceInstanceId: "ally", targetInstanceId: "minion", amount: 2 },
] as unknown as GameEvent[];
const hit = [
  { type: "damageDealt", sourceInstanceId: null, targetInstanceId: "hero", amount: 3 },
] as unknown as GameEvent[];
const draw = {
  type: "cardMoved",
  instanceId: "drawn",
  from: { kind: "deck", playerId: "p1" },
  to: { kind: "hand", playerId: "p1" },
} as unknown as GameEvent;
const frame = {
  handTurns: new Map(),
  hitRects: new Map(),
  focusRects: new Map(),
  pileRects: new Map(),
  sideShapes: new Map(),
  characterCards: new Map(),
} as unknown as BoardFrame;
const landing = { frame, model: { perspectiveId: "p1" } as unknown as BoardModel, game };

function setUp() {
  const clock = { now: 0 };
  const scene = {
    time: clock,
    input: { on: () => undefined, off: () => undefined, activePointer: { isDown: false } },
  };
  const motion = new BoardMotion(scene as never);
  motion.land([...attack, draw], game, landing);
  clock.now = 100;
  return motion;
}

describe("a motion cut off while the table is held", () => {
  it("leaves no drawn card's slot empty when the next command lands", () => {
    const motion = setUp();
    expect(motion.isArriving("drawn" as InstanceId)).toBe(true);
    motion.land(attack, game, landing);
    expect(motion.isArriving("drawn" as InstanceId)).toBe(false);
  });

  it("never flies what was waiting for the hit once it is finished", () => {
    const motion = setUp();
    motion.loose.finish();
    motion.startTravels(frame, frame, {} as BoardLayout);
    expect(travelsFrom).not.toHaveBeenCalled();
    expect(motion.isArriving("drawn" as InstanceId)).toBe(false);
  });

  it("starts no count for a hit the villain phase tells at its own step", () => {
    const motion = setUp();
    motion.loose.finish();
    motion.land(hit, game, null, []);
    expect(motion.hpTick("hero" as InstanceId)).toBeNull();
    motion.land(hit, game, null);
    expect(motion.hpTick("hero" as InstanceId)).not.toBeNull();
  });
});

describe("a card that turns at a step of the villain phase, told only by the two tables", () => {
  const turned = (exhausted: boolean) =>
    ({
      ...game,
      instances: { ...game.instances, ally: { ...game.instances["ally" as InstanceId]!, exhausted } },
    }) as GameState;

  it.each([
    ["snaps sideways over its turn as it exhausts", false, true, "exhausting"],
    ["turns back as it readies", true, false, "readying"],
  ])("%s, after what still has to strike", (_case, was, is, direction) => {
    const clock = { now: 0 };
    const motion = new BoardMotion({ time: clock, input: { on: () => undefined, off: () => undefined } } as never);
    motion.turnStep(turned(was), turned(is), 400);
    clock.now = 400;
    expect(motion.exhaustMotion("ally" as InstanceId)).toMatchObject({ direction });
    expect(motion.exhaustMotion("minion" as InstanceId)).toBeNull();
    clock.now = 5000;
    expect(motion.exhaustMotion("ally" as InstanceId)).toBeNull();
  });
});
