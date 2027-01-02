/**
 * The motion's run over pictures, stage by stage (`motion.ts`): no unit test has a renderer, so the pictures are a fake
 * that only records what it is asked.
 */
import type { GameEvent, GameState } from "@mc/engine";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BoardModel } from "../../../view/board-model.js";
import type { BoardFrame } from "../context.js";
import { LooseMotion } from "./motion.js";

/** A frame on which nothing moves but the motion itself. */
const RESTING = { still: true, free: true, opening: false, drew: false };

const session = vi.hoisted(() => ({ reducedMotion: false }));
const store = vi.hoisted(() => ({ offTurnSeatsPending: false, state: { legal: null } }));
/** What the fake pictures were asked, in order, and what they answer. */
const pictures = vi.hoisted(() => ({ asked: [] as string[], takes: true, made: 0 }));

vi.mock("phaser", () => ({
  default: { Input: { Events: { POINTER_DOWN: "pointerdown" } }, Math: { Vector2: class {} } },
}));
vi.mock("./motion-picture.js", () => ({
  MotionPictures: {
    of: () => {
      pictures.made++;
      const say = (what: string) => void pictures.asked.push(what);
      return {
        captureOld: () => (say("old"), pictures.takes),
        cover: () => say("cover"),
        picture: () => true,
        release: () => (say("release"), true),
        land: () => undefined,
        refresh: () => undefined,
        destroy: () => say("destroy"),
      };
    },
  },
}));
vi.mock("./power.js", () => ({
  playPower: () => null,
  powerReady: () => false,
  readyPowers: () => undefined,
  releasePowers: () => undefined,
}));
vi.mock("../../../ui/rex.js", () => ({ setMask: () => undefined }));
vi.mock("../../../session.js", () => ({ appSession: () => ({ settings: session, store }) }));
vi.mock("../../../view/loose-campaign-changes.js", () => ({
  campaignChanges: () => ({ changes: [], calling: false }),
}));
vi.mock("../../../content/game-deps.js", () => ({ gameDeps: () => ({}) }));
vi.mock("../../../art/card-art.js", () => ({
  cardArt: () => ({ request: () => undefined }),
  drawArt: () => undefined,
}));
vi.mock("../../../ui/card-frame.js", () => ({ fillCardShape: () => undefined, strokeCardShape: () => undefined }));
vi.mock("../../../ui/widgets.js", () => ({ fitText: () => undefined }));
vi.mock("../../../ui/theme.js", () => ({ cssOf: () => "", textStyle: () => ({}) }));
vi.mock("../../../art/art-source.js", () => ({ artFor: () => undefined, artLanguageNow: () => "en" }));
vi.mock("../selection.js", () => ({ focusKey: () => "" }));
vi.mock("@mc/engine", async (original) => ({
  ...(await original<typeof import("@mc/engine")>()),
  traitsOf: () => [],
  currentName: () => null,
}));
vi.mock("../../../i18n/translate.js", () => ({ t: (key: string) => key }));
vi.mock("../../../view/board-model.js", () => ({ faceOf: () => ({ kind: "front" }) }));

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
const model = {
  perspectiveId: "p1",
  victoryDisplay: [],
  myPiles: {},
  encounterPiles: {},
  hand: [],
  separateDecks: [],
} as unknown as BoardModel;
const place = { x: 0, y: 0, width: 100, height: 140 };
const frame = {
  handTurns: new Map(),
  hitRects: new Map([
    ["ally", place],
    ["minion", { ...place, x: 400 }],
  ]),
  focusRects: new Map(),
  pileRects: new Map(),
  sideShapes: new Map(),
  characterCards: new Map(),
  cardArt: new Map(),
} as unknown as BoardFrame;

/** Anything a draw asks of the scene: every method returns the same object. */
const node: object = new Proxy({}, { get: (_t, key) => (key === "then" ? undefined : () => node) });

describe("a motion drawn over pictures", () => {
  let clock: { now: number };
  let pointer: { isDown: boolean };
  let motion: LooseMotion;
  let lost: (() => void)[];
  /** Draws made of the table: the Board's `#draw`, which the motion may put off. */
  let draws: number;
  let waiting: { release: ReturnType<typeof vi.fn<() => void>>; unplayed: ReturnType<typeof vi.fn<() => void>> };

  const draw = (): void => {
    if (motion.defer()) return;
    draws++;
    motion.heldModel(model);
    motion.render(frame);
  };
  const land = () => motion.land(events, game, { frame, model, game });
  const tick = (ms = 16): void => {
    clock.now += ms;
    motion.tick(RESTING);
  };
  const until = (ms: number): void => {
    while (motion.running && motion.debug().at! < ms) tick();
  };
  const stage = () => motion.debug().pictures;

  beforeEach(() => {
    session.reducedMotion = false;
    store.offTurnSeatsPending = false;
    Object.assign(pictures, { asked: [], takes: true, made: 0 });
    clock = { now: 0 };
    pointer = { isDown: false };
    draws = 0;
    lost = [];
    const scene = {
      time: clock,
      add: new Proxy({}, { get: () => () => node }),
      scale: { gameSize: { width: 800, height: 600 } },
      input: { on: () => undefined, off: () => undefined, activePointer: pointer },
      children: { list: [] },
      sys: {
        game: {
          renderer: {
            on: (name: string, run: () => void, self: unknown) =>
              name === "losewebgl" && void lost.push(run.bind(self)),
            off: () => void (lost = []),
          },
        },
      },
    };
    motion = new LooseMotion(scene as never, () => undefined);
    motion.clean = () => true;
    motion.redraw = draw;
    waiting = { release: vi.fn<() => void>(), unplayed: vi.fn<() => void>() };
    motion.release = waiting.release;
    motion.unplayed = waiting.unplayed;
    // The table on screen, as last drawn.
    motion.render(frame);
  });
  afterEach(() => motion.reset());

  it("shows a frame over the table on screen before building the new one, and builds it once", () => {
    land();
    draw();
    expect(draws, "the landing draw waits").toBe(0);
    tick();
    expect(stage()).toBe("due");
    expect(pictures.asked).toEqual([]);
    until(100);
    expect(stage()).toBe("due");
    until(140);
    expect(stage()).toBe("showing");
    expect(pictures.asked).toEqual(["old", "cover"]);
    expect(draws).toBe(1);
    until(3000);
    expect(pictures.asked).toEqual(["old", "cover", "release", "destroy"]);
    expect(draws, "nothing was asked for since").toBe(1);
  });

  it("draws a dropped card's blow over the table on screen, and builds under it", () => {
    motion.dropped = "ally" as never;
    land();
    until(315);
    expect(stage()).toBe("due");
    expect(pictures.asked).toEqual([]);
    tick();
    expect(motion.debug().at, "a frame past the hit is shown first").toBeGreaterThanOrEqual(331);
    expect(stage()).toBe("due");
    expect(waiting.release).not.toHaveBeenCalled();
    tick();
    expect(pictures.asked).toEqual(["old", "cover", "release"]);
    expect(waiting.release).toHaveBeenCalledTimes(1);
    expect(draws).toBe(1);
  });

  it("waits for the store past that, but never past the wind-up", () => {
    store.offTurnSeatsPending = true;
    land();
    until(280);
    expect(stage()).toBe("due");
    until(320);
    expect(stage()).toBe("showing");
  });

  it("makes a draw asked for over the pictures when the motion ends by itself", () => {
    land();
    until(400);
    draw();
    draw();
    expect(draws).toBe(1);
    until(3000);
    expect(motion.running).toBe(false);
    expect(draws).toBe(2);
  });

  it("makes it on a press past the hit too", () => {
    land();
    until(900);
    draw();
    expect(draws).toBe(1);
    motion.finish();
    expect(draws).toBe(2);
    expect(waiting.unplayed).not.toHaveBeenCalled();
  });

  it("builds nothing more on a press past the hit when no draw was asked for", () => {
    land();
    until(900);
    motion.finish();
    expect(draws).toBe(1);
  });

  it("waits with the hit while a finger is still down on the old table", () => {
    pointer.isDown = true;
    land();
    until(1000);
    expect(stage()).toBe("due");
    expect(motion.holding).toBe(true);
    expect(waiting.release).not.toHaveBeenCalled();
    pointer.isDown = false;
    tick();
    expect(stage()).toBe("showing");
    tick();
    expect(motion.holding).toBe(false);
  });

  const stages = [
    { stage: "due", at: 1, built: 0 },
    { stage: "showing", at: 400, built: 1 },
    { stage: "showing", at: 900, built: 1 },
  ] as const;

  for (const { stage: named, at, built } of stages) {
    const beforeHit = at < 820;

    it(`ends on a finish while ${named} at ${at}`, () => {
      land();
      until(at);
      expect(stage()).toBe(named);
      motion.finish();
      expect(motion.running).toBe(false);
      expect(stage()).toBe("none");
      expect(waiting.unplayed).toHaveBeenCalledTimes(beforeHit ? 1 : 0);
      // Cut short before the hit, the table is still to be drawn as it now stands.
      expect(draws).toBe(built + (beforeHit ? 1 : 0));
      if (built) expect(pictures.asked.at(-1)).toBe("destroy");
    });

    it(`frees the pictures on a next command while ${named} at ${at}`, () => {
      land();
      until(at);
      land();
      expect(pictures.asked.filter((each) => each === "destroy")).toHaveLength(1);
      expect(motion.running).toBe(true);
      until(3000);
      expect(motion.running).toBe(false);
      expect(stage()).toBe("none");
    });

    it(`frees the pictures on a reset while ${named} at ${at}`, () => {
      land();
      until(at);
      motion.reset();
      expect(stage()).toBe("none");
      expect(pictures.asked.at(-1)).toBe("destroy");
      expect(motion.running).toBe(false);
    });
  }

  it("goes on live when the table on screen cannot be pictured", () => {
    pictures.takes = false;
    land();
    until(200);
    expect(stage()).toBe("none");
    expect(motion.holding).toBe(true);
    until(830);
    expect(motion.holding).toBe(false);
    expect(draws, "the hit is drawn").toBe(1);
  });

  it("draws the hit when a finger stayed down past it and the table then cannot be pictured", () => {
    pictures.takes = false;
    pointer.isDown = true;
    land();
    until(1000);
    expect(draws).toBe(0);
    pointer.isDown = false;
    tick();
    tick();
    expect(motion.holding).toBe(false);
    expect(waiting.release).toHaveBeenCalledTimes(1);
    expect(draws).toBe(1);
  });

  it("holds nothing back for a command landing on a table whose draw still waits for a press to end", () => {
    land();
    until(400);
    pointer.isDown = true;
    motion.finish();
    expect(draws, "the press keeps the draw").toBe(1);
    land();
    expect(motion.holding).toBe(false);
  });

  it("keeps a drop for its own command when another lands first", () => {
    motion.dropped = "ally" as never;
    motion.land([], game, { frame, model, game });
    expect(motion.dropped).toBe("ally");
    expect(land()!.acts).toMatchObject([{ kind: "lunge", dropped: true }, {}]);
    expect(motion.dropped).toBeNull();
  });

  it("starts a card dropped out of the hand from there for the command that plays it, and only for that one", () => {
    const at = { x: 1, y: 2, width: 3, height: 4 };
    motion.droppedCard = () => ({ source: "ally" as never, at });
    // From under another card, as an Arrow on Hawkeye's Quiver is, or from the hand: both lie in the hand's row.
    const play = [
      { type: "cardMoved", instanceId: "ally", from: { kind: "attachment" }, to: { kind: "playArea" } },
    ] as unknown as GameEvent[];
    motion.land([], game, null);
    expect(motion.droppedFrom("ally" as never)).toBeUndefined();
    motion.land(play, game, null);
    expect(motion.droppedFrom("ally" as never)).toEqual(at);
    land();
    expect(motion.droppedFrom("ally" as never)).toBeUndefined();
  });

  it("shows the table itself when the drawing context is lost", () => {
    land();
    until(400);
    for (const run of lost) run();
    expect(motion.running).toBe(false);
    expect(pictures.asked.at(-1)).toBe("destroy");
    expect(draws).toBe(2);
  });

  it("takes no pictures and puts off no draw under reduced motion", () => {
    session.reducedMotion = true;
    land();
    draw();
    expect(pictures.made).toBe(0);
    expect(stage()).toBe("none");
    expect(draws).toBe(1);
    expect(motion.defer()).toBe(false);
  });
});
