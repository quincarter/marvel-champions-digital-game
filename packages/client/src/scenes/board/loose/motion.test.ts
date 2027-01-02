import type { WhenStill } from "../../../art/pictures.js";
import type { GameEvent, GameState, InstanceId } from "@mc/engine";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import type { BoardModel } from "../../../view/board-model.js";
import type { BoardFrame } from "../context.js";
import { CARD_ASPECT } from "../../../view/layout.js";
import { frameSignature } from "../../../ui/idle-render.js";
import { HAND_CLOSE_MS } from "../../../view/loose-motion.js";
import { closingBoxes } from "./closing-boxes.js";
import { LooseMotion } from "./motion.js";
import { bindPile } from "../bind-pile.js";
import { encounterPilesOf } from "../../../view/loose-piles.js";

/** A frame on which nothing moves but the motion itself. */
const RESTING = { still: true, free: true, opening: false, drew: false };

const session = vi.hoisted(() => ({ reducedMotion: false }));
const printed = vi.hoisted(() => ({ traits: [] as string[] }));
/** Every card shape filled: an empty place is the one filled right where a card lies. */
const filled = vi.hoisted(() => [] as { x: number; y: number }[]);

vi.mock("phaser", () => ({
  default: {
    Scenes: { Events: { SHUTDOWN: "shutdown" } },
    Input: { Events: { POINTER_DOWN: "pointerdown" } },
    Math: { Vector2: class {} },
  },
}));
const powers = vi.hoisted(() => ({
  powerReady: vi.fn(() => false),
  playPower: vi.fn((): object | null => null),
  readyPowers: vi.fn(),
  releasePowers: vi.fn(),
}));
vi.mock("./power.js", () => powers);
/** What each card that lunges goes at. */
const goals = vi.hoisted(() => [] as object[]);
vi.mock("../../../view/loose-lunge.js", async (original) => {
  const real = await original<typeof import("../../../view/loose-lunge.js")>();
  return {
    ...real,
    lungePoses: (...[aimed]: Parameters<typeof real.lungePoses>) => {
      goals.push(aimed.goal);
      return real.lungePoses(aimed);
    },
  };
});
vi.mock("../../../ui/rex.js", () => ({ setMask: () => undefined }));
vi.mock("../../../session.js", () => ({ appSession: () => ({ settings: session }) }));
// Read off whole games (`loose-campaign-motion.test.ts`); these tables are too little of one.
vi.mock("../../../view/loose-campaign-changes.js", () => ({
  STONE_DECK: "Infinity Stone",
  campaignChanges: () => ({ changes: [], calling: false }),
}));
vi.mock("../../../content/game-deps.js", () => ({ gameDeps: () => ({}) }));
vi.mock("../../../art/card-art.js", () => ({
  cardArt: () => ({ request: () => undefined }),
  drawArt: () => undefined,
}));
vi.mock("../../../ui/card-frame.js", () => ({
  fillCardShape: (_g: unknown, at: { x: number; y: number }) => void filled.push(at),
  strokeCardShape: () => undefined,
}));
vi.mock("../../../ui/widgets.js", () => ({ fitText: () => undefined }));
vi.mock("../../../ui/theme.js", () => ({ cssOf: () => "", textStyle: () => ({}) }));
vi.mock("../../../art/art-source.js", () => ({
  artFor: () => undefined,
  artLanguageNow: () => "en",
  CARD_BACKS: {},
}));
vi.mock("../selection.js", () => ({ focusKey: () => "" }));
vi.mock("../piles.js", () => ({ drawDeckLeftGlyph: () => undefined }));
vi.mock("../tap-target.js", () => ({ addTapTarget: () => undefined }));
// What a face is called and its traits are the engine's to say, and no part of what these tables are for.
vi.mock("@mc/engine", async (original) => ({
  ...(await original<typeof import("@mc/engine")>()),
  traitsOf: () => printed.traits,
  currentName: () => null,
}));
vi.mock("../../../i18n/translate.js", () => ({ t: (key: string) => key }));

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
  sideShapes: new Map(),
  characterCards: new Map(),
  cardArt: new Map(),
} as unknown as BoardFrame;

vi.mock("../../../view/board-model.js", () => ({
  faceOf: (state: GameState, id: InstanceId) => ({ kind: state.instances[id]?.facedownAs ? "back" : "front" }),
}));

/** Frames up to `ms` of the scene's time: one long step would only move the motion's clock by its cap. */
function play(clock: { now: number }, motion: LooseMotion, ms: number): void {
  if (motion.debug().at === 0) motion.tick(RESTING);
  while (clock.now + 16 < ms) {
    clock.now += 16;
    motion.tick(RESTING);
  }
  clock.now = ms;
  motion.tick(RESTING);
}

afterEach(() => {
  powers.powerReady.mockReset().mockReturnValue(false);
  powers.playPower.mockReset().mockReturnValue(null);
});

describe("loose card motion on the scene's clock", () => {
  let clock: { now: number };
  let pointer: { isDown: boolean };
  let settle: ReturnType<typeof vi.fn<() => void>>;
  let redraw: ReturnType<typeof vi.fn<() => void>>;
  let motion: LooseMotion;
  const land = (state: GameState = game) => motion.land(events, state, { frame, model: before, game: state });
  const at = (ms: number) => play(clock, motion, ms);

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
  afterEach(() => {
    motion.reset();
    printed.traits = [];
    vi.unstubAllGlobals();
  });

  it("holds the table until the hit, then draws it", () => {
    expect(land()).not.toBeNull();
    at(819);
    expect(motion.holding).toBe(true);
    expect(redraw).not.toHaveBeenCalled();
    at(820);
    expect(motion.holding).toBe(false);
    expect(redraw).toHaveBeenCalledTimes(1);
  });

  it("starts its clock on the first frame after the command, however long landing it took", () => {
    land();
    clock.now = 900;
    motion.tick(RESTING);
    expect(motion.debug().at).toBe(0);
    expect(motion.holding).toBe(true);
  });

  it("moves on by no more than a step in a long frame, so nothing is skipped", () => {
    land();
    motion.tick(RESTING);
    clock.now = 600;
    motion.tick(RESTING);
    expect(motion.debug().at).toBe(50);
    expect(motion.holding).toBe(true);
  });

  it("gives every cue once, in order, through long frames", () => {
    const cues: number[] = [];
    motion.onCue = ({ at: when }) => void cues.push(when);
    const plan = land()!;
    for (let now = 0; now <= 40_000; now += 400) {
      clock.now = now;
      motion.tick(RESTING);
    }
    expect(cues).toEqual(plan.cues.map((cue) => cue.at));
    expect(motion.running).toBe(false);
  });

  describe("sounds", () => {
    const heard = () => {
      const names: string[] = [];
      const stopped: string[] = [];
      motion.onCue = ({ name }) => {
        names.push(name);
        return () => void stopped.push(name);
      };
      return { names, stopped };
    };

    it("plays the lunge into its blow, once, in place of the blow the command would sound", () => {
      const { names, stopped } = heard();
      land();
      expect(motion.share(["basic-attack"], [], false)).toEqual([]);
      at(819);
      expect(names).toEqual(["lunge"]);
      at(1900);
      expect(names).toEqual(["lunge", "basic-attack"]);
      expect(motion.running).toBe(false);
      expect(stopped, "a motion that ran its course lets its sounds ring out").toEqual([]);
    });

    it("stops the sounds of a motion cut short, and still sounds the blow", () => {
      const { names, stopped } = heard();
      land();
      motion.share(["basic-attack"], [], false);
      at(600);
      motion.finish();
      expect(stopped).toEqual(["lunge"]);
      expect(names).toEqual(["lunge", "basic-attack"]);
    });

    it("sounds nothing when the table goes", () => {
      const { names } = heard();
      land();
      motion.reset();
      expect(names).toEqual([]);
    });

    it("leaves every sound to the command with reduced motion", () => {
      session.reducedMotion = true;
      const { names } = heard();
      land();
      expect(motion.share(["basic-attack"], [], false)).toEqual(["basic-attack"]);
      at(1600);
      expect(names).toEqual([]);
    });
  });

  it("keeps a draw asked for during the motion until it is over, and lets every other through", () => {
    expect(motion.defer()).toBe(false);
    land();
    expect(motion.defer(), "the draw that lands the command goes through").toBe(false);
    motion.render(frame);
    expect(motion.defer()).toBe(true);
    motion.finish();
    expect(motion.defer()).toBe(false);
  });

  it("has every frame drawn with no signature taken while it runs, and no longer once it is over", () => {
    const walked = vi.fn(() => []);
    const taken = () => frameSignature(walked, false);
    land();
    expect(taken()).toBeNull();
    expect(walked).not.toHaveBeenCalled();
    motion.finish();
    expect(taken()).not.toBeNull();
    land();
    motion.reset();
    expect(taken(), "after a shutdown mid-motion").not.toBeNull();
    land();
    at(3000);
    expect(taken(), "after its own end").not.toBeNull();
    expect(walked).toHaveBeenCalledTimes(3);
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
    const picture = vi.fn<() => void>();
    motion.preload({ ...game, players: [] }, "p1" as never);
    land();
    motion.wait(sheet);
    pointer.isDown = true;
    motion.finish();
    at(10);
    expect(redraw).not.toHaveBeenCalled();
    expect(sheet).not.toHaveBeenCalled();
    (powers.readyPowers.mock.lastCall![4] as WhenStill)(picture);
    pointer.isDown = false;
    at(20);
    expect(redraw).toHaveBeenCalledTimes(1);
    expect(sheet).toHaveBeenCalledTimes(1);
    // That frame built the whole table: a power's picture leaves it alone, and comes in on the next.
    expect(picture).not.toHaveBeenCalled();
    at(30);
    expect(picture).toHaveBeenCalledTimes(1);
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

  it("hops every card on the table and in the hand as a giant lands, however many", () => {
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
      textures: { exists: () => true },
      scale: { gameSize: { width: 800, height: 600 } },
      input: { on: () => undefined, off: () => undefined, activePointer: pointer },
    };
    const drawing = new LooseMotion(scene as never, settle);
    const others = Array.from({ length: 8 }, (_, i) => `a${i}`);
    const table = {
      ...game,
      cardPool: {
        ...game.cardPool,
        ...Object.fromEntries(others.map((id) => [id, { type: "ally", name: `Ally ${id}` }])),
      },
      instances: {
        ...game.instances,
        ...Object.fromEntries(others.map((id) => [id, { instanceId: id, cardId: id, controllerId: "p1" }])),
      },
    } as unknown as GameState;
    const rect = { x: 0, y: 0, width: 100, height: 140 };
    const hero = game.players[0]!.identity.instanceId;
    const placed = {
      ...frame,
      hitRects: new Map([hero, ...others].map((id, i) => [id, { ...rect, x: i * 110 }])),
    } as unknown as BoardFrame;
    printed.traits = ["GIANT"];
    const form = [{ type: "formChanged", playerId: "p1", to: "hero" }] as unknown as GameEvent[];
    drawing.land(form, table, { frame: placed, model: before, game: table });
    drawing.render(placed);
    expect(others.filter((id) => names.includes(`Ally ${id}`))).toEqual(others);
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

/** A drawn thing that only remembers where it was put and whether it shows. */
function drawn() {
  const state = { x: 0, y: 0, visible: true, depth: 0 };
  const self: Record<string, unknown> = { state };
  const chain = new Proxy(self, {
    get: (target, key: string) => {
      if (key in target) return target[key];
      return (...args: unknown[]) => {
        if (key === "setPosition") [state.x, state.y] = args as [number, number];
        if (key === "setVisible") state.visible = args[0] as boolean;
        if (key === "setDepth") state.depth = args[0] as number;
        return chain;
      };
    },
  });
  return chain as unknown as { state: typeof state };
}

describe("a second deck's card in flight", () => {
  const p1 = "p1";
  const deck = { kind: "separateDeck", playerId: p1, name: "Weather" };
  const playArea = { kind: "playArea", playerId: p1 };
  const state = {
    players: [{ playerId: p1, identity: { instanceId: "hero" } }],
    instances: {
      old: { instanceId: "old", cardId: "sun", controllerId: p1, home: deck },
      next: { instanceId: "next", cardId: "storm", controllerId: p1, home: deck },
      spell: { instanceId: "spell", cardId: "storm", controllerId: p1 },
    },
    cardPool: { sun: { type: "support" }, storm: { type: "support" } },
  } as unknown as GameState;
  const inPlay = { x: 400, y: 300, width: 100, height: 140 };
  const deckBox = { x: 100, y: 300, width: 100, height: 140 };
  const frameWith = (hit: [string, typeof inPlay][]) =>
    ({
      handTurns: new Map(),
      hitRects: new Map(hit),
      focusRects: new Map(),
      pileRects: new Map([["separateDeck", deckBox]]),
      sideShapes: new Map(),
      characterCards: new Map(),
      cardArt: new Map(),
    }) as unknown as BoardFrame;
  const move = (card: string, from: object, to: object) =>
    ({ type: "cardMoved", instanceId: card, from, to }) as unknown as GameEvent;
  const model = (discardCount: number) =>
    ({
      ...pile,
      formCards: [],
      separateDecks: [{ name: "Invocation", discardCount }],
    }) as unknown as BoardModel;

  function table() {
    const clock = { now: 0 };
    const made: ReturnType<typeof drawn>[] = [];
    const add = () => {
      const object = drawn();
      made.push(object);
      return object;
    };
    const scene = {
      events: { once: () => undefined },
      time: clock,
      input: { on: () => undefined, off: () => undefined, activePointer: { isDown: false } },
      scale: { gameSize: { width: 1180, height: 820 } },
      add: {
        graphics: add,
        container: (x: number, y: number) => Object.assign(add().state, { x, y }) && made.at(-1)!,
        image: add,
        text: add,
      },
    };
    const motion = new LooseMotion(scene as never, () => undefined);
    return { clock, motion, made };
  }

  it("flies to the place the table gives it once it is let go, and leaves the old one empty until then", () => {
    session.reducedMotion = false;
    const { clock, motion, made } = table();
    const events = [move("old", playArea, deck), move("next", deck, playArea)];
    const before = frameWith([["old", inPlay]]);
    motion.land(events, state, { frame: before, model: model(0), game: state });
    motion.render(before);
    play(clock, motion, 2);
    expect(motion.holding).toBe(false);
    // The redraw the Board does on being let go: the new card is in play where the old one was.
    made.length = 0;
    motion.render(frameWith([["next", { ...inPlay, x: 700 }]]));
    play(clock, motion, 1500);
    const centers = made.filter((object) => object.state.visible && object.state.depth === 910);
    expect(centers.map((object) => object.state.x)).toContain(750);
  });

  it("counts a card into its deck's discard only once it lands there", () => {
    session.reducedMotion = false;
    const { clock, motion } = table();
    const invocation = { kind: "separateDiscard", playerId: p1, name: "Invocation" };
    const events = [move("spell", { kind: "resolving", playerId: p1 }, invocation)];
    const cast = {
      ...state,
      instances: { spell: { instanceId: "spell", cardId: "storm", home: { ...deck, name: "Invocation" } } },
    } as unknown as GameState;
    motion.land(events, cast, { frame: frameWith([]), model: model(0), game: cast });
    play(clock, motion, 1200);
    expect(motion.holding).toBe(false);
    expect(motion.heldModel(model(1)).separateDecks[0]!.discardCount).toBe(0);
    play(clock, motion, 1500);
    expect(motion.heldModel(model(1)).separateDecks[0]!.discardCount).toBe(1);
  });

  it("flies an Infinity Stone out of the box its deck's pile was drawn in", () => {
    session.reducedMotion = false;
    const { clock, motion, made } = table();
    const frame = frameWith([["spell", inPlay]]);
    const box = { x: 40, y: 60, width: 50, height: 70 };
    const deckPile = encounterPilesOf(
      {
        encounterPiles: { deck: 1, discard: 0 },
        encounterDiscard: [],
        scenarioDecks: [{ name: "Infinity Stone", deckCount: 5, discardCount: 0, hasDiscard: false }],
        scenarioAreas: [],
        victoryDisplay: [],
      } as unknown as BoardModel,
      { deck: "deck", discard: "discard" },
    ).find((each) => each.kind === "scenarioDeck")!;
    // Bound as the table's own painter binds it.
    bindPile({ frame, looseCards: true, scene: {}, deckLeftTabs: () => [] } as never, box, deckPile);
    motion.step(
      [{ kind: "stone", card: "spell" as InstanceId, gauntlet: null }],
      state,
      { frame, model: model(0), game: state },
      0,
    );
    motion.render(frame);
    play(clock, motion, 1);
    expect([...motion.airborne()]).toEqual(["spell"]);
    // Just off the box, whose centre is (65, 95): not mid-table, where the card is held up.
    const near = made.filter((each) => Math.hypot(each.state.x - 65, each.state.y - 95) < 10);
    expect(near.some((each) => each.state.visible)).toBe(true);
    // As it lands the table is drawn again, so what counts it (the Gauntlet's sockets) takes it up.
    const redraw = vi.fn<() => void>();
    motion.redraw = redraw;
    play(clock, motion, 1400);
    expect(redraw).not.toHaveBeenCalled();
    play(clock, motion, 1520);
    expect(redraw).toHaveBeenCalledTimes(1);
    expect([...motion.airborne()]).toEqual([]);
  });

  it("lifts a side's own card off the painting while it turns, and puts it back however the motion ends", () => {
    session.reducedMotion = false;
    const { clock, motion } = table();
    const card = { x: 20, y: 200, width: 100, height: 140 };
    const part = {
      scene: {},
      visible: true,
      setVisible: (on: boolean) => void (part.visible = on),
    };
    const sided = () =>
      ({
        ...frameWith([["hero", { x: 0, y: 0, width: 260, height: 600 }]]),
        sideShapes: new Map([["hero", []]]),
        sidePictures: new Map(),
        characterCards: new Map([["hero", { mode: "shown", rest: card }]]),
        cardArt: new Map([["hero", [part]]]),
      }) as unknown as BoardFrame;
    const frame = sided();
    const flip = { type: "formChanged", playerId: p1, to: "hero" } as unknown as GameEvent;
    filled.length = 0;
    motion.land([flip], changing, { frame, model: folded, game: changing });
    motion.render(frame);
    play(clock, motion, 100);
    expect(part.visible).toBe(false);
    // No card shape is filled where it stood.
    expect(filled.filter((at) => at.x === card.x && at.y === card.y)).toEqual([]);
    motion.finish();
    expect(part.visible).toBe(true);
  });

  it("turns a card on the mat over with the mat under it, not a plate", () => {
    session.reducedMotion = false;
    const { clock, motion } = table();
    const card = { x: 20, y: 200, width: 100, height: 140 };
    const part = { scene: {}, visible: true, setVisible: (on: boolean) => void (part.visible = on) };
    // Hidden on purpose before the motion: it stays so.
    const hidden = { scene: {}, visible: false, setVisible: (on: boolean) => void (hidden.visible = on) };
    const frame = {
      ...frameWith([["hero", card]]),
      characterCards: new Map(),
      cardArt: new Map([["hero", [part, hidden]]]),
    } as unknown as BoardFrame;
    const flip = { type: "formChanged", playerId: p1, to: "hero" } as unknown as GameEvent;
    filled.length = 0;
    motion.land([flip], changing, { frame, model: folded, game: changing });
    motion.render(frame);
    play(clock, motion, 100);
    expect(part.visible).toBe(false);
    expect(filled.filter((at) => at.x === card.x && at.y === card.y)).toEqual([]);
    motion.finish();
    expect([part.visible, hidden.visible]).toEqual([true, false]);
  });

  describe("a card off the table while it attacks", () => {
    const art = () => {
      const self = { scene: {}, visible: true, setVisible: (on: boolean) => void (self.visible = on) };
      return self;
    };
    const attacking = (card: ReturnType<typeof art>) =>
      ({
        ...frameWith([
          ["ally", inPlay],
          ["minion", deckBox],
        ]),
        cardArt: new Map([["ally", [card]]]),
      }) as unknown as BoardFrame;
    function away() {
      session.reducedMotion = false;
      const made = table();
      const card = art();
      const frame = attacking(card);
      made.motion.land(events, game, { frame, model: before, game });
      made.motion.render(frame);
      play(made.clock, made.motion, 300);
      expect(card.visible).toBe(false);
      return { ...made, card, frame };
    }

    it("is back once it has come home and stood upright", () => {
      const { clock, motion, card } = away();
      const lunge = motion.lastPlan!.acts.find((act) => act.kind === "lunge")!;
      // Home at its end, then upright for a moment more, the drawn card still off the table.
      play(clock, motion, lunge.end + 40);
      expect(card.visible).toBe(false);
      play(clock, motion, lunge.end + 90);
      expect(card.visible).toBe(true);
    });

    it("stays off through a redraw, as the new table draws it, and the old drawing is let go", () => {
      const { motion, card } = away();
      const redrawn = art();
      motion.render(attacking(redrawn));
      expect([card.visible, redrawn.visible]).toEqual([true, false]);
      motion.finish();
      expect(redrawn.visible).toBe(true);
    });

    it.each([
      ["a press skips the motion", (motion: LooseMotion) => void motion.finish()],
      ["the scene closes or the table is rebuilt for a new size", (motion: LooseMotion) => motion.reset()],
      ["an undo lands with nothing to move", (motion: LooseMotion) => void motion.land([], game, null)],
    ])("is back when %s", (_why, cut) => {
      const { motion, card } = away();
      cut(motion);
      expect(card.visible).toBe(true);
    });

    const hawkeye = {
      ...game,
      instances: { ...game.instances, ally: { ...game.instances["ally" as InstanceId], cardId: "01066" } },
      cardPool: { ...game.cardPool, "01066": { type: "ally" } },
    } as unknown as GameState;

    const spidey = {
      ...game,
      instances: {
        ...hawkeye.instances,
        hero: { instanceId: "hero", cardId: "01001a", controllerId: "p1" },
        kick: { instanceId: "kick", cardId: "01005", ownerId: "p1" },
        webs: { instanceId: "webs", cardId: "01009", controllerId: "p1" },
      },
      cardPool: {
        ...hawkeye.cardPool,
        "01001a": { type: "hero" },
        "01005": { type: "event" },
        "01009": { type: "upgrade", aspect: "hero:01001a" },
      },
    } as unknown as GameState;
    const hit = { type: "damageDealt", targetInstanceId: "minion", amount: 2 };
    const kick = [
      { type: "cardPlayed", playerId: "p1", instanceId: "kick" },
      { ...hit, sourceInstanceId: "kick" },
    ] as unknown as GameEvent[];
    const webs = [
      { type: "abilityResolved", instanceId: "webs" },
      { ...hit, sourceInstanceId: "webs" },
    ] as unknown as GameEvent[];
    it.each([
      ["an ally", events, 450],
      ["a played event", kick, 590],
      ["an upgrade", webs, 590],
    ])("keeps %s by its place while its power strikes, and not with no power to send", (_, list, home) => {
      for (const sheet of ["ready", "late", "none"]) {
        powers.powerReady.mockReturnValue(sheet === "ready");
        powers.playPower.mockReturnValue(sheet === "ready" ? { quads: [], place: () => undefined } : null);
        const { clock, motion, made } = table();
        const frame = attacking(art());
        motion.land(list, spidey, { frame, model: before, game: spidey });
        motion.render(frame);
        // One that arrives midway leaves the flight as it began.
        if (sheet === "late") powers.powerReady.mockReturnValue(true);
        const strike = motion.lastPlan!.acts.find((act) => act.kind === "lunge" || act.kind === "throw")!;
        play(clock, motion, strike.start + 20);
        // The table redrawn on the way: only what it draws now counts.
        made.length = 0;
        motion.render(frame);
        play(clock, motion, strike.hit);
        // The target is 300 or more to the left of each.
        const reached = made.some((each) => each.state.x > 140 && each.state.x < 300 && each.state.depth !== 998);
        const near = made.some((each) => Math.abs(each.state.x - home) < 60);
        expect([reached, near], sheet).toEqual(sheet === "ready" ? [false, true] : [true, false]);
        motion.finish();
      }
    });

    it("draws with Deadpool on a minion whose When Defeated asks something, and not on one gone from the table", () => {
      powers.powerReady.mockReturnValue(true);
      const beaten = [...events, { type: "characterDefeated", instanceId: "minion" }] as unknown as GameEvent[];
      const deadpool = (playArea: string[], villains: object[] = []): GameState =>
        ({
          ...game,
          instances: { ...game.instances, ally: { ...game.instances["ally" as InstanceId], cardId: "40024" } },
          cardPool: { ...game.cardPool, "40024": { type: "ally" } },
          villains,
          mainScheme: { instanceId: "scheme" },
          gameAreas: [],
          villainArea: [],
          players: [{ ...game.players[0], playArea }],
        }) as unknown as GameState;
      // A defeated villain's place is drawn as an empty one while his own question is open.
      const villain = { instanceId: "minion", defeated: true, leavesAfterWhenDefeated: true };
      const after = [deadpool(["ally", "minion"]), deadpool(["ally"]), deadpool(["ally"], [villain])];
      const drawn = after.map((now) => {
        const { motion } = table();
        motion.land(beaten, now, {
          frame: attacking(art()),
          model: before,
          game: deadpool(["ally", "minion"]),
        });
        const acts = motion.lastPlan!.acts.filter((act) => act.kind === "power");
        motion.finish();
        return acts.length;
      });
      expect(drawn).toEqual([1, 0, 0]);
    });

    it("keeps its power on the place it set out for, though the blow costs the villain their side of the table", () => {
      powers.playPower.mockClear();
      powers.readyPowers.mockClear();
      powers.powerReady.mockReturnValue(true);
      powers.playPower.mockReturnValue({ quads: [], place: () => undefined });
      const { motion } = table();
      const frame = { ...attacking(art()), sideShapes: new Map([["minion", []]]) } as unknown as BoardFrame;
      motion.land(events, hawkeye, { frame, model: before, game: hawkeye });
      // Ready before it is first drawn: its sheet is not let go, whatever became of the ally.
      motion.preload({ ...hawkeye, players: [] }, "p1" as never);
      expect(powers.readyPowers).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.anything(),
        "p1",
        ["hawkeye"],
        expect.any(Function),
      );
      powers.powerReady.mockReturnValue(false);
      motion.render(frame);
      const small = new Map([["minion", { x: 600, y: 100, width: 100, height: 60 }]]);
      const moved = new Map([["ally", { mode: "shown", rest: inPlay, out: { x: 0, y: 0, width: 50, height: 70 } }]]);
      motion.render({
        ...frame,
        sideShapes: new Map(),
        hitRects: small,
        characterCards: moved,
      } as unknown as BoardFrame);
      // Nor does it jump though its own card has moved.
      const sources = powers.playPower.mock.calls.map((call: unknown[]) => call[2]);
      expect(sources[1]).toEqual(sources[0]);
      const marks = powers.playPower.mock.calls.map((call: unknown[]) => call[4]);
      expect(marks[1]).toEqual(marks[0]);
      const targets = powers.playPower.mock.calls.map((call: unknown[]) => call[3]);
      expect(targets).toEqual([deckBox, deckBox]);
      // And its sheet is held until it is over.
      motion.preload({ ...hawkeye, players: [] }, "p1" as never);
      expect(powers.readyPowers).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.anything(),
        "p1",
        ["hawkeye"],
        expect.any(Function),
      );
    });

    it("has sheets land one by one where a pulsing ring never rests, but not while something else moves", () => {
      const { motion, clock } = table();
      motion.attach();
      const landed: string[] = [];
      motion.preload({ ...hawkeye, players: [] }, "p1" as never);
      const whenStill = powers.readyPowers.mock.lastCall![4] as WhenStill;
      whenStill(() => landed.push("first"));
      // One given up costs the next no wait.
      whenStill(() => landed.push("given up"))();
      whenStill(() => landed.push("third"));
      const after = (ms: number, free: boolean, opening = false): string[] => {
        for (const end = clock.now + ms; clock.now < end; clock.now += 33)
          motion.tick({ still: false, free, opening, drew: false });
        return landed;
      };
      expect(after(3000, false)).toEqual([]);
      expect(after(3000, true, true)).toEqual([]);
      expect(after(900, true)).toEqual([]);
      expect(after(200, true)).toEqual(["first"]);
      expect(after(800, true)).toEqual(["first"]);
      // A frame that built the table is passed over, and the wait goes on.
      motion.tick({ ...RESTING, still: false, drew: true });
      expect(after(300, true)).toEqual(["first", "third"]);
      // A scene that waits for a decision before it opens holds nothing back on a table that stands still.
      whenStill(() => landed.push("mulligan"));
      motion.tick({ ...RESTING, opening: true, drew: true });
      expect(landed).toEqual(["first", "third"]);
      motion.tick({ ...RESTING, opening: true });
      expect(landed).toEqual(["first", "third", "mulligan"]);
    });

    it("has a sheet land once nothing moves", () => {
      const { motion } = table();
      motion.attach();
      const frame = attacking(art());
      const landed: string[] = [];
      const ask = (sheet: string): void => {
        motion.preload({ ...hawkeye, players: [] }, "p1" as never);
        const whenStill = powers.readyPowers.mock.lastCall![4] as WhenStill;
        whenStill(() => landed.push(sheet));
      };
      const land = (): unknown => motion.land(events, hawkeye, { frame, model: before, game: hawkeye });
      const tick = (still = true): void => motion.tick({ ...RESTING, still });
      land();
      ask("first");
      ask("second");
      tick();
      // The next action cuts this one short: still moving.
      land();
      tick();
      motion.finish();
      tick(false);
      expect(landed).toEqual([]);
      tick();
      expect(landed).toEqual(["first"]);
      tick();
      expect(landed).toEqual(["first", "second"]);
      // Undone, it waits for the next still frame like any other.
      land();
      ask("undone");
      motion.reset();
      expect(landed).not.toContain("undone");
      tick();
      expect(landed).toContain("undone");
    });

    it("carries a card on to the scheme it thwarts while its power goes for the enemy it also hurts", () => {
      powers.powerReady.mockReturnValue(true);
      powers.playPower.mockReturnValue({ quads: [], place: () => undefined });
      const list = [
        kick[0],
        { type: "threatRemoved", sourceInstanceId: "kick", schemeInstanceId: "scheme", amount: 1 },
        kick[1],
      ] as unknown as GameEvent[];
      const { clock, motion, made } = table();
      const art_ = attacking(art());
      const scheme = { x: 100, y: 100, width: 100, height: 140 };
      const frame = { ...art_, hitRects: new Map([...art_.hitRects, ["scheme", scheme]]) } as unknown as BoardFrame;
      motion.land(list, spidey, { frame, model: before, game: spidey });
      motion.render(frame);
      const strike = motion.lastPlan!.acts.find((act) => act.kind === "throw")!;
      expect(strike).toMatchObject({ target: "scheme" });
      play(clock, motion, strike.start + 20);
      made.length = 0;
      motion.render(frame);
      play(clock, motion, strike.kind === "throw" ? strike.hit : 0);
      // The threat's number bursts there too.
      expect(made.some((each) => Math.abs(each.state.x - 150) < 40 && each.state.depth !== 998)).toBe(true);
    });

    it.each([
      [["spider-man-kick", "spider-man"], "spider-man-kick"],
      [["spider-man"], "spider-man"],
      [[], undefined],
    ])(
      "plays a card's own look if its sheet is in (%j), else its hero's usual one, and waits for neither",
      (ready, clip) => {
        (powers.powerReady as Mock).mockImplementation((_, each: string) => ready.some((name) => name === each));
        const { motion } = table();
        motion.land(kick, spidey, { frame: attacking(art()), model: before, game: spidey });
        const power = motion.lastPlan!.acts.find((act) => act.kind === "power");
        expect(power?.kind === "power" ? power.clip : undefined).toBe(clip);
      },
    );

    it("marks every enemy it hit, each until they lift off in defeat", () => {
      powers.powerReady.mockReturnValue(true);
      powers.playPower.mockClear();
      const other = { instanceId: "other", cardId: spidey.instances["minion" as InstanceId]!.cardId };
      const two = { ...spidey, instances: { ...spidey.instances, other } } as unknown as GameState;
      const list = [
        ...kick,
        { ...hit, sourceInstanceId: "kick", targetInstanceId: "other" },
        { type: "characterDefeated", instanceId: "other" },
        {
          type: "cardMoved",
          instanceId: "other",
          from: { kind: "playArea" },
          to: { kind: "discard", playerId: "p1" },
        },
      ] as unknown as GameEvent[];
      const { motion } = table();
      const placed = attacking(art());
      const there = { x: 250, y: 300, width: 100, height: 140 };
      const frame = {
        ...placed,
        hitRects: new Map([...placed.hitRects, ["other", there]]),
        sideShapes: new Map([["other", []]]),
      } as unknown as BoardFrame;
      motion.land(list, two, { frame, model: before, game: two });
      motion.render(frame);
      expect(powers.playPower).toHaveBeenCalledTimes(1);
      const [, , , target, marked] = powers.playPower.mock.calls[0] as unknown[];
      expect(target).toEqual(deckBox);
      expect(marked).toEqual([
        { rect: deckBox, until: null, side: false },
        { rect: there, until: 620, side: true, within: expect.any(Object) },
      ]);
      // Who falls is seen as a card in the middle of their place.
      const { within } = (marked as { within: typeof there }[])[1]!;
      expect(within.width / within.height).toBeCloseTo(CARD_ASPECT);
      expect(within.x + within.width / 2).toBeCloseTo(there.x + there.width / 2);
    });

    it("still marks a side as one when the blow takes its villain off the table", () => {
      powers.powerReady.mockReturnValue(true);
      powers.playPower.mockClear();
      const { motion } = table();
      const placed = attacking(art());
      const sided = { ...placed, sideShapes: new Map([["minion", []]]) } as unknown as BoardFrame;
      motion.land(events, hawkeye, { frame: sided, model: before, game: hawkeye });
      motion.render({ ...placed, hitRects: new Map() } as unknown as BoardFrame);
      const marked = (powers.playPower.mock.calls[0] as unknown[])[4];
      expect(marked).toEqual([{ rect: deckBox, until: null, side: true }]);
    });

    it("sends its power from where the card is when it sets out", () => {
      powers.powerReady.mockReturnValue(true);
      powers.playPower.mockClear();
      const { motion } = table();
      const out = { x: 40, y: 500, width: 100, height: 140 };
      const frame = {
        ...attacking(art()),
        characterCards: new Map([["ally", { mode: "shown", rest: inPlay, out }]]),
      } as unknown as BoardFrame;
      motion.land(events, hawkeye, { frame, model: before, game: hawkeye });
      motion.render(frame);
      expect(powers.playPower).toHaveBeenCalledWith(expect.anything(), "hawkeye", { x: 90, y: 570 }, deckBox, [
        { rect: deckBox, until: null, side: false },
      ]);
      // It could not be drawn as it began: not tried again halfway through, nor does its sheet push out one that is ready.
      motion.preload({ ...hawkeye, players: [] }, "p1" as never);
      expect(powers.readyPowers).toHaveBeenLastCalledWith(
        expect.anything(),
        expect.anything(),
        "p1",
        [],
        expect.any(Function),
      );
      motion.render(frame);
      expect(powers.playPower).toHaveBeenCalledTimes(1);
    });

    it("is never taken off with less motion", () => {
      session.reducedMotion = true;
      const { motion } = table();
      const card = art();
      const frame = attacking(card);
      motion.land(events, game, { frame, model: before, game });
      motion.render(frame);
      expect(card.visible).toBe(true);
    });
  });

  const gamma = { x: 250, y: 300, width: 100, height: 140 };
  const changing = {
    ...state,
    players: [{ playerId: p1, identity: { instanceId: "hero", form: "hero" }, playArea: [] }],
    instances: {
      ...state.instances,
      hero: { instanceId: "hero", cardId: "sun", controllerId: p1, faceup: true, attachments: [] },
      gamma: { instanceId: "gamma", cardId: "sun", controllerId: p1, faceup: true, attachments: [] },
      photon: { instanceId: "photon", cardId: "sun", controllerId: p1, faceup: true, attachments: [] },
    },
  } as unknown as GameState;
  const turned = {
    type: "additionalFormChanged",
    playerId: p1,
    formType: "suit",
    formName: "Photon",
    instanceId: "photon",
  } as unknown as GameEvent;
  const folded = {
    ...pile,
    formCards: [{ cards: [{ instanceId: "gamma" }, { instanceId: "photon" }] }],
    separateDecks: [],
  } as unknown as BoardModel;

  it("turns a form card folded behind the front one where the front one lies", () => {
    session.reducedMotion = false;
    const { motion, made } = table();
    const frame = frameWith([["gamma", gamma]]);
    motion.land([turned], changing, { frame, model: folded, game: changing });
    motion.render(frame);
    expect(made.filter((object) => object.state.depth === 910).map((object) => object.state.x)).toContain(300);
  });

  it("paints no empty place for a card that turns over, on a whole side or on the mat", () => {
    session.reducedMotion = false;
    const emptyPlaces = (side: boolean): number => {
      const { motion } = table();
      const frame = frameWith([["photon", gamma]]);
      if (side) frame.sideShapes.set("photon" as InstanceId, []);
      filled.length = 0;
      motion.land([turned], changing, { frame, model: folded, game: changing });
      motion.render(frame);
      return filled.filter((at) => at.x === gamma.x && at.y === gamma.y).length;
    };
    expect([emptyPlaces(false), emptyPlaces(true)]).toEqual([0, 0]);
  });

  it("keeps the old face up from the release until the change begins", () => {
    session.reducedMotion = false;
    const { clock, motion, made } = table();
    // The Ninja card is away at 720; the card changes from 870.
    const frame = frameWith([["photon", gamma]]);
    const away = move("old", { ...deck, name: "Ninja" }, { kind: "encounterDeck" });
    motion.land([away, turned], changing, { frame, model: folded, game: changing });
    motion.render(frame);
    const old = () => made.filter((object) => object.state.depth === 899 && object.state.visible).length;
    const at = (ms: number) => {
      play(clock, motion, ms);
      return old();
    };
    expect(at(800)).toBe(1);
    expect(at(900)).toBe(0);
  });
});

describe("a villain phase step's motion", () => {
  const lock = [{ kind: "lock", card: "minion" as InstanceId }] as const;
  const presses: (() => void)[] = [];
  const later: (() => void)[] = [];

  function playing() {
    presses.length = later.length = 0;
    vi.stubGlobal("window", {
      addEventListener: (_type: string, run: () => void) => presses.push(run),
      removeEventListener: (_type: string, run: () => void) => {
        const at = presses.indexOf(run);
        if (at >= 0) presses.splice(at, 1);
      },
    });
    const scene = {
      time: { now: 0, delayedCall: (_ms: number, run: () => void) => later.push(run) },
      input: { on: () => undefined, off: () => undefined, activePointer: { isDown: false } },
    };
    const motion = new LooseMotion(scene as never, () => undefined);
    motion.step(lock, game, { frame, model: before, game }, 0);
    return motion;
  }
  afterEach(() => vi.unstubAllGlobals());

  it("holds neither the table nor a decision, which the phase has already drawn", () => {
    const motion = playing();
    expect(motion.running).toBe(true);
    expect(motion.holding).toBe(false);
    expect(motion.wait(vi.fn<() => void>())).toBe(false);
  });

  it("ends with a press on the phase's own panel, after that press has done its job", () => {
    const motion = playing();
    presses[0]!();
    expect(motion.running).toBe(true);
    later.forEach((run) => run());
    expect(motion.running).toBe(false);
    expect(presses).toEqual([]);
  });

  it("ends with the phase, and leaves a command's own motion alone", () => {
    const motion = playing();
    motion.endStep();
    expect(motion.running).toBe(false);
    motion.land(events, game, { frame, model: before, game });
    motion.endStep();
    expect(motion.running).toBe(true);
  });
});

describe("cards that leave the hand", () => {
  const rect = (x: number) => ({ x, y: 500, width: 100, height: 140 });
  const playing = (hand: readonly string[]) =>
    ({
      ...game,
      players: [{ playerId: "p1", identity: { instanceId: "hero" }, hand }],
      instances: {
        ...game.instances,
        hero: { instanceId: "hero", cardId: "vision", controllerId: "p1" },
        spell: { instanceId: "spell", cardId: "storm", controllerId: "p1" },
      },
      cardPool: { ...game.cardPool, storm: { type: "event" } },
    }) as unknown as GameState;
  const played = [
    { type: "cardPlayed", playerId: "p1", instanceId: "spell" },
    { type: "damageDealt", sourceInstanceId: "hero", targetInstanceId: "minion", amount: 2 },
  ] as unknown as GameEvent[];
  const back = {
    type: "cardMoved",
    instanceId: "spell",
    from: { kind: "resolving", playerId: "p1" },
    to: { kind: "hand", playerId: "p1" },
  } as unknown as GameEvent;

  function table() {
    session.reducedMotion = false;
    const clock = { now: 0 };
    const tweens: { config: Record<string, unknown>; removed: boolean }[] = [];
    const add = () => drawn();
    const scene = {
      time: clock,
      input: { on: () => undefined, off: () => undefined, activePointer: { isDown: false } },
      scale: { gameSize: { width: 1180, height: 820 } },
      add: { graphics: add, container: add, image: add, text: add },
      tweens: {
        killTweensOf: () => undefined,
        add: (config: Record<string, unknown>) => {
          const tween = { config, removed: false, remove: () => void (tween.removed = true) };
          tweens.push(tween);
          return tween;
        },
      },
    };
    const motion = new LooseMotion(scene as never, () => undefined);
    return { clock, motion, tweens };
  }

  it("keeps a played card's place empty until it has landed, and shows one that is back in hand after the hit", () => {
    for (const [events, hand, afterHit] of [
      [played, [], true],
      [[...played, back], ["spell"], false],
    ] as const) {
      const { clock, motion } = table();
      const after = playing(hand);
      motion.land(events, after, { frame, model: before, game: playing(["spell"]) });
      expect(motion.hidesInHand("spell" as InstanceId)).toBe(true);
      play(clock, motion, motion.lastPlan!.releaseAt + 16);
      expect(motion.hidesInHand("spell" as InstanceId)).toBe(afterHit);
      motion.reset();
    }
  });

  /** A card left in hand, that was at 100 and now lies at 160. */
  function closing(more: readonly GameEvent[] = [], stoodBelow = 0, rowMoved = stoodBelow) {
    const made = table();
    const at = { x: 100, y: 500, angle: 0 };
    const box = {
      get x() {
        return at.x;
      },
      get y() {
        return at.y;
      },
      get angle() {
        return at.angle;
      },
      setPosition: (x: number, y: number) => (Object.assign(at, { x, y }), box),
      setAngle: (angle: number) => (Object.assign(at, { angle }), box),
    };
    const stood = (x: number) => new Map([["kept", { rect: rect(x), angle: 0, row: rect(x).y }]]);
    const low = { ...rect(100), y: rect(100).y + stoodBelow };
    const was = {
      ...frame,
      handTurns: new Map([["kept", { rect: low, angle: 0, row: rect(100).y + rowMoved }]]),
      handBoxes: new Map(),
    } as unknown as BoardFrame;
    const now = {
      ...frame,
      handTurns: stood(160),
      handBoxes: new Map([["kept", box]]),
      // The hero's own card, which a change of form plays on.
      hitRects: new Map([["hero", rect(600)]]),
    } as unknown as BoardFrame;
    // Spent onto its pile, it lands a while after the hit.
    const spent = { ...back, to: { kind: "discard", playerId: "p1" } } as GameEvent;
    const events = [...played, spent, ...more];
    made.motion.land(events, playing([]), { frame: was, model: before, game: playing(["spell", "kept"]) });
    play(made.clock, made.motion, made.motion.lastPlan!.releaseAt + 16);
    at.x = 210;
    made.motion.render(now);
    const slide = made.tweens.at(-1)!;
    const clock = slide.config.targets as { ms: number };
    /** The slide's tween, `ms` after the cards landed. */
    const step = (ms: number): void => {
      clock.ms = ms;
      (slide.config.onUpdate as () => void)();
    };
    return { ...made, at, now, slide, step };
  }

  it("holds the rest of the hand in its old places, then slides it together", () => {
    const { at, slide, step } = closing();
    // 60 px left of where it was just drawn: still where it stood.
    expect(at.x).toBe(150);
    expect(slide.config.delay).toBeUndefined();
    expect((slide.config.targets as { ms: number }).ms).toBeLessThan(0);
    step(0);
    expect(at.x).toBe(150);
    step(HAND_CLOSE_MS);
    expect(at.x).toBe(210);
  });

  it("only closes the gap where the whole row has moved since, never holding a card under what came up", () => {
    // By less than half a card too, as a short panel moves it.
    for (const moved of [400, 30]) {
      const { at } = closing([], moved);
      // Where the fan has it now, moved only sideways.
      expect([at.x, at.y]).toEqual([150, 570]);
    }
  });

  it("glides a card down from where it was lifted, on a row that has not moved", () => {
    expect(closing([], -100, 0).at.y).toBeLessThan(570);
  });

  it("follows the fan as the mouse moves over it, and is the only one moving the card", () => {
    const { at, now, slide, step } = closing();
    const box = now.handBoxes.get("kept" as InstanceId)!;
    expect(closingBoxes.has(box)).toBe(true);
    now.handTurns.set("kept" as InstanceId, { rect: rect(180), angle: 0 });
    // Still waiting for the cards to land: where it stood, moved as far as the fan moved it.
    step(-100);
    expect(at.x).toBe(170);
    step(HAND_CLOSE_MS);
    expect(at.x).toBe(230);
    expect(slide.removed).toBe(false);
    (slide.config.onComplete as () => void)();
    expect(closingBoxes.has(box)).toBe(false);
  });

  it("hops a card from where the closing hand has it when something heavy lands", () => {
    printed.traits = ["GIANT"];
    const { at, clock, motion, step } = closing([
      { type: "formChanged", playerId: "p1", to: "hero" } as unknown as GameEvent,
    ]);
    step(0);
    const hops: number[] = [];
    for (let now = clock.now + 16; now <= motion.lastPlan!.endAt; now += 16) {
      play(clock, motion, now);
      // Its place in the fan is at y 570: anything higher is the hop.
      if (at.y < 569) hops.push(at.x);
    }
    printed.traits = [];
    expect(hops.length).toBeGreaterThan(3);
    // 60 px of closing still to go, all the while.
    expect(new Set(hops)).toEqual(new Set([150]));
  });

  it("is together at once when a press cuts the motion short", () => {
    const { at, motion, tweens } = closing();
    const skipped = vi.fn<() => void>();
    motion.skipped = skipped;
    motion.finish();
    expect(at.x).toBe(210);
    expect(tweens.at(-1)!.removed).toBe(true);
    expect(skipped).toHaveBeenCalledTimes(1);
  });

  it("says how long after the hit a later blow lands", () => {
    const { motion } = table();
    const events = [
      { type: "cardExhausted", instanceId: "ally" },
      { type: "damageDealt", sourceInstanceId: "ally", targetInstanceId: "minion", amount: 2 },
      { type: "cardExhausted", instanceId: "hero" },
      { type: "damageDealt", sourceInstanceId: "hero", targetInstanceId: "villain", amount: 2 },
    ] as unknown as GameEvent[];
    motion.land(events, playing([]), { frame, model: before, game: playing([]) });
    expect(motion.struckDelay("minion" as InstanceId)).toBe(0);
    expect(motion.struckDelay("villain" as InstanceId)).toBeGreaterThan(0);
    motion.reset();
  });
});

describe("an event waiting for its payment", () => {
  it("lies in the hand's place until it rises", () => {
    session.reducedMotion = false;
    const at = { x: 0, y: 0, visible: true };
    const cards: (typeof at)[] = [];
    const container = (x: number, y: number) => {
      const made = drawn();
      Object.assign(made.state, { x, y });
      cards.push(made.state);
      return made;
    };
    const scene = {
      time: { now: 0 },
      input: { on: () => undefined, off: () => undefined, activePointer: { isDown: false } },
      scale: { gameSize: { width: 1180, height: 820 } },
      add: { graphics: drawn, container, image: drawn, text: drawn },
      tweens: { add: () => ({ remove: () => undefined }), killTweensOf: () => undefined },
    };
    const motion = new LooseMotion(scene as never, () => undefined);
    const rect = { x: 300, y: 600, width: 100, height: 140 };
    const hand = {
      ...frame,
      handTurns: new Map([
        ["spell", { rect, angle: 0 }],
        ["coin", { rect: { ...rect, x: 420 }, angle: 0 }],
      ]),
    } as unknown as BoardFrame;
    const game2 = {
      ...game,
      instances: {
        ...game.instances,
        hero: { instanceId: "hero", cardId: "vision", controllerId: "p1" },
        spell: { instanceId: "spell", cardId: "storm", controllerId: "p1" },
        coin: { instanceId: "coin", cardId: "storm", controllerId: "p1" },
      },
      cardPool: { ...game.cardPool, storm: { type: "event" } },
    } as unknown as GameState;
    const events = [
      { type: "cardDiscardedFromHand", playerId: "p1", instanceId: "coin", why: { kind: "spent" } },
      { type: "cardPlayed", playerId: "p1", instanceId: "spell" },
      { type: "damageDealt", sourceInstanceId: "hero", targetInstanceId: "minion", amount: 2 },
    ] as unknown as GameEvent[];
    const table = { ...hand, hitRects: new Map([["minion", { ...rect, y: 100 }]]) } as unknown as BoardFrame;
    motion.land(events, game2, { frame: table, model: before, game: game2 });
    const event = motion.lastPlan!.acts.find((act) => act.kind === "throw")!;
    expect(event.kind === "throw" && event.start).toBeGreaterThan(0);
    motion.render(table);
    expect(cards.filter((card) => card.visible && card.x === 350 && card.y === 670)).toHaveLength(1);
    motion.reset();
  });
});

describe("a hit on a villain who fills a side of the table", () => {
  /** Where the numbers are drawn once the table after the blow is `after`. */
  function numbersAt(
    after: Partial<BoardFrame>,
    moved = events,
    played = game,
    over: [string, object][] = [],
    cards: [string, object][] = [],
  ) {
    session.reducedMotion = false;
    const bursts: { x: number; y: number; depth: number }[] = [];
    const container = (x: number, y: number) => {
      const made = drawn();
      Object.assign(made.state, { x, y });
      bursts.push(made.state);
      return made;
    };
    const text = () => {
      const made = drawn();
      Object.assign(made, { width: 40 });
      return made;
    };
    const scene = {
      time: { now: 0 },
      input: { on: () => undefined, off: () => undefined, activePointer: { isDown: false } },
      scale: { gameSize: { width: 1440, height: 900 } },
      add: { graphics: drawn, container, image: drawn, text },
      tweens: { add: () => ({ remove: () => undefined }), killTweensOf: () => undefined },
    };
    const motion = new LooseMotion(scene as never, () => undefined);
    const hits = new Map([
      ["ally", { x: 300, y: 500, width: 100, height: 140 }],
      ["minion", { x: 1100, y: 50, width: 300, height: 200 }],
      ...over,
    ]);
    const sideShapes = new Map([["minion", []]]);
    const sided = { ...frame, hitRects: hits, sideShapes, characterCards: new Map(cards) } as unknown as BoardFrame;
    motion.land(moved, played, { frame: sided, model: before, game });
    motion.render({ ...sided, ...after } as BoardFrame);
    motion.reset();
    return bursts.filter((each) => each.depth === 998);
  }
  const burstAt = (...table: Parameters<typeof numbersAt>) => numbersAt(...table)[0]!;

  it("is numbered on the box they are left with when the blow costs them the side, not on who has it now", () => {
    const box = new Map([["minion", { x: 600, y: 100, width: 100, height: 60 }]]);
    const at = burstAt({ sideShapes: new Map(), hitRects: box } as unknown as BoardFrame);
    expect(at).toMatchObject({ x: 692, y: 100 });
  });

  it("is numbered where they stood while they keep it", () => {
    const at = burstAt({});
    // Its top corner away from the ally who struck, clear of the blow on its middle and inside the screen.
    expect(at.x).toBeGreaterThan(1340);
    expect(at.x).toBeLessThan(1400);
    expect(at.y).toBeLessThan(80);
  });

  /** Vision is Wolverine or Falcon here, whose powers are in. */
  const strikes = (cardId: string): GameState => {
    powers.powerReady.mockReturnValue(true);
    powers.playPower.mockReturnValue({ quads: [], place: () => undefined });
    return {
      ...game,
      instances: { ...game.instances, ally: { ...game.instances["ally"], cardId } },
      cardPool: { ...game.cardPool, [cardId]: { type: "ally" } },
    } as unknown as GameState;
  };
  const lastPlayed = () => powers.playPower.mock.lastCall as unknown as [object, string, object, object, object[]];

  it("lands on their own card where their side shows it, and on the side's middle where it does not", () => {
    const wolverine = strikes("32041");
    const rest = { x: 1150, y: 120, width: 120, height: 168 };
    const card = (mode: string): [string, object][] => [["minion", { mode, rest, out: rest }]];
    expect(burstAt({}, events, wolverine, [], card("shown"))).toMatchObject({ x: 1270, y: 120 });
    expect(lastPlayed().slice(3)).toMatchObject([rest, [{ rect: rest, side: false }]]);
    burstAt({}, events, wolverine, [], card("tucked"));
    expect(lastPlayed().slice(3)).toMatchObject([{ x: 1100, width: 300 }, [{ side: true }]]);
  });

  it("is struck there too by a card with no power of its own", () => {
    const rest = { x: 1150, y: 120, width: 120, height: 168 };
    const card = (mode: string): [string, object][] => [["minion", { mode, rest, out: rest }]];
    // It goes on to where the card was, though the blow took it off the table.
    burstAt({ characterCards: new Map() }, events, game, [], card("shown"));
    expect(goals.at(-1)).toMatchObject({ x: 1210, y: 204, width: 120 });
    burstAt({}, events, game, [], card("tucked"));
    expect(goals.at(-1)).toMatchObject({ x: 1250, y: 150, width: 300 });
  });

  it("leaves nothing for long on one who is gone from their place at the blow", () => {
    const falcon = strikes("03011");
    burstAt({}, events, falcon);
    expect(lastPlayed()[4]).toMatchObject([{ until: null }]);
    const shuffled = [
      ...events,
      { type: "characterDefeated", instanceId: "minion" },
      { type: "cardMoved", instanceId: "minion", from: { kind: "playArea" }, to: { kind: "encounterDeck" } },
    ] as unknown as GameEvent[];
    burstAt({}, shuffled, falcon);
    expect(lastPlayed()[4]).toMatchObject([{ until: 620 }]);
  });

  it("is numbered away from an event held up over the table, not from its place in the hand", () => {
    const withSpell = {
      ...game,
      instances: { ...game.instances, spell: { instanceId: "spell", cardId: "storm", controllerId: "p1" } },
      cardPool: { ...game.cardPool, storm: { type: "event" } },
    } as unknown as GameState;
    const cast = [
      { type: "cardPlayed", playerId: "p1", instanceId: "spell" },
      { type: "damageDealt", sourceInstanceId: "spell", targetInstanceId: "minion", amount: 2 },
    ] as unknown as GameEvent[];
    // It lies to the left of the minion, and comes at them from the middle of the screen, to their right.
    const at = burstAt({}, cast, withSpell, [
      ["spell", { x: 250, y: 750, width: 100, height: 140 }],
      ["minion", { x: 450, y: 100, width: 100, height: 140 }],
    ]);
    expect(at).toMatchObject({ x: 450, y: 100 });
  });

  it("is numbered away from where Deadpool stands, who changes sides when his own has no room", () => {
    const his = {
      ...game,
      instances: { ...game.instances, ally: { ...game.instances["ally"], cardId: "40024" } },
      cardPool: { ...game.cardPool, "40024": { type: "ally" } },
    } as unknown as GameState;
    const places: [string, object][] = [
      ["ally", { x: 0, y: 600, width: 60, height: 84 }],
      ["minion", { x: 60, y: 100, width: 100, height: 140 }],
    ];
    expect(burstAt({}, events, his, places).x).toBe(160);
    powers.powerReady.mockReturnValue(true);
    powers.playPower.mockReturnValue({ quads: [], place: () => undefined });
    expect(burstAt({}, events, his, places).x).toBeLessThan(100);

    // Beaten, a phone's low and wide tile turns into a card: the number is on that card's corner, and he still stands
    // where the tile gave him room, on the left.
    const beaten = [
      ...events,
      { type: "characterDefeated", instanceId: "minion" },
      { type: "cardMoved", instanceId: "minion", from: { kind: "playArea" }, to: { kind: "encounterDiscard" } },
    ] as unknown as GameEvent[];
    const tile: [string, object][] = [
      ["ally", { x: 20, y: 600, width: 60, height: 84 }],
      ["minion", { x: 55, y: 200, width: 190, height: 80 }],
    ];
    const { x } = burstAt({}, beaten, his, tile);
    expect(x).toBeGreaterThan(150);
    expect(x).toBeLessThan(200);
  });

  it("is numbered on each one's own far corner when one power hits on both sides", () => {
    const wolverine = {
      ...game,
      instances: {
        ...game.instances,
        ally: { ...game.instances["ally"], cardId: "32041" },
        other: { instanceId: "other", cardId: "thug" },
      },
      cardPool: { ...game.cardPool, "32041": { type: "ally" } },
    } as unknown as GameState;
    const both = [
      ...events,
      { type: "damageDealt", sourceInstanceId: "ally", targetInstanceId: "other", amount: 2 },
    ] as unknown as GameEvent[];
    powers.powerReady.mockReturnValue(true);
    powers.playPower.mockReturnValue({ quads: [], place: () => undefined });
    const numbers = numbersAt({}, both, wolverine, [
      ["ally", { x: 600, y: 600, width: 100, height: 140 }],
      ["minion", { x: 200, y: 100, width: 100, height: 140 }],
      ["other", { x: 1000, y: 100, width: 100, height: 140 }],
    ]);
    expect(numbers.map(({ x }) => x)).toEqual([200, 1100]);
  });
});

describe("a press during a step of the villain phase", () => {
  it("leaves the step's hits to be seen to the end", () => {
    session.reducedMotion = false;
    const scene = {
      time: { now: 0 },
      input: { on: () => undefined, off: () => undefined, activePointer: { isDown: false } },
    };
    const motion = new LooseMotion(scene as never, () => undefined);
    const skipped = vi.fn<() => void>();
    const ended = vi.fn<() => void>();
    motion.skipped = skipped;
    motion.step([{ kind: "lock", card: "ally" as InstanceId }], game, { frame, model: before, game }, 0);
    expect(motion.running).toBe(true);
    motion.keep({ remove: ended }, ended);
    motion.finish();
    expect(skipped).not.toHaveBeenCalled();
    expect(ended).not.toHaveBeenCalled();
  });
});
