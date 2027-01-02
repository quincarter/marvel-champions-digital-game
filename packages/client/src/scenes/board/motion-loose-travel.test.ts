import { locateCard, type GameEvent, type GameState, type InstanceId, type ZoneId } from "@mc/engine";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FoundCard } from "../../view/found-cards.js";
import type { BoardLayout } from "../../view/layout.js";
import type { BoardFrame } from "./context.js";
import { BoardMotion } from "./motion.js";
import { cardSized } from "../../view/travel.js";

/** The pictures loaded, and the card the game under test holds. */
const table = vi.hoisted(() => ({
  loaded: new Set<string>(),
  game: null as unknown,
  scan: true,
  missing: new Set<string>(),
  /** Cards picked and discarded, which the table's own motion shows (`table-change-motion.ts`). */
  chosen: new Set<string>(),
  changing: false,
}));

vi.mock("phaser", () => ({ default: { Input: { Events: { POINTER_DOWN: "pointerdown" } } } }));
vi.mock("../../ui/rex.js", () => ({ setMask: () => undefined }));
vi.mock("../../session.js", () => ({
  appSession: () => ({
    settings: { reducedMotion: false },
    store: { state: { perspectiveId: "p1", game: table.game } },
  }),
}));
vi.mock("./loss-callout.js", () => ({
  LossCalloutStrip: class {
    land(): void {}
    reset(): void {}
  },
}));
vi.mock("./table-change-motion.js", () => ({
  TableChangeMotion: class {
    readonly chosen = table.chosen;
    get playing(): boolean {
      return table.changing;
    }
    land(): void {}
    reset(): void {}
  },
}));
vi.mock("../../art/card-art.js", () => ({
  cardArt: () => ({
    isMissing: (key: string) => table.missing.has(key),
    request: (_scene: unknown, held: { key: string } | null) => (held && table.loaded.has(held.key) ? held.key : null),
  }),
  drawArt: (_scene: unknown, key: string | null) => (key ? { picture: key } : null),
}));
vi.mock("../../art/art-source.js", () => ({
  artFor: () => (table.scan ? { key: "face" } : undefined),
  artLanguageNow: () => "en",
  CARD_BACKS: { player: { key: "player-back" }, encounter: { key: "encounter-back" } },
  defaultFaceFor: () => null,
}));
vi.mock("../../view/board-model.js", () => ({ faceOf: () => ({ kind: "front" }) }));
vi.mock("@mc/engine", async (original) => ({
  ...(await original<typeof import("@mc/engine")>()),
  cardOf: () => ({ type: "minion" }),
  locateCard: vi.fn(() => null),
}));
vi.mock("../../ui/widgets.js", () => ({ fitText: () => undefined, hatchRect: () => undefined }));
vi.mock("../../ui/theme.js", () => ({ cssOf: () => "", textStyle: () => ({}) }));
vi.mock("../../ui/tap.js", () => ({ onTap: () => undefined }));
vi.mock("../../ui/card-hover-preview.js", () => ({ HoverPreview: class {}, screenHoverArea: () => null }));
vi.mock("../../ui/card-frame.js", () => ({ fillCardShape: () => undefined, strokeCardShape: () => undefined }));
vi.mock("./selection.js", () => ({ focusKey: () => "" }));

const card = "card" as InstanceId;
const host = "host" as InstanceId;
const zones: readonly ZoneId[] = [
  { kind: "hand", playerId: "p1" },
  { kind: "hand", playerId: "p2" },
  { kind: "deck", playerId: "p1" },
  { kind: "discard", playerId: "p1" },
  { kind: "playArea", playerId: "p1" },
  { kind: "playArea", playerId: "p2" },
  { kind: "dealtEncounter", playerId: "p1" },
  { kind: "resolving", playerId: "p1" },
  { kind: "setAside", playerId: "p1" },
  { kind: "identity", playerId: "p1" },
  { kind: "tucked", hostInstanceId: host },
  { kind: "attachment", hostInstanceId: host },
  { kind: "boost", hostInstanceId: host },
  { kind: "encounterDeck" },
  { kind: "encounterDiscard" },
  { kind: "villainArea" },
  { kind: "victoryDisplay" },
  { kind: "removedFromGame" },
] as unknown as readonly ZoneId[];

const rect = (x: number) => ({ x, y: 10, width: 300, height: 600 });
const frame = (x: number) =>
  ({
    handTurns: new Map(),
    hitRects: new Map([
      [card, rect(x)],
      [host, rect(x + 500)],
    ]),
    focusRects: new Map(),
    pileRects: new Map(),
    inPlay: new Map(),
  }) as unknown as BoardFrame;
const layout = {
  looseCards: true,
  zones: { hand: rect(0), encounter: rect(1), enemies: rect(2), team: rect(3), me: rect(4), playArea: rect(5) },
} as unknown as BoardLayout;

/** Every flight one move puts on the screen, as what each is made of. */
function flights(from: ZoneId, to: ZoneId, shown: { replaying?: boolean; spotlit?: boolean } = {}) {
  const made: unknown[][] = [];
  const plain: string[] = [];
  const object: unknown = new Proxy(() => undefined, { get: () => () => object });
  const motion = new BoardMotion({
    time: { now: 0 },
    add: {
      graphics: () => (plain.push("graphics"), object),
      container: (_x: number, _y: number, parts: unknown[]) => (made.push(parts), object),
    },
    tweens: { add: () => undefined },
    textures: { exists: () => true },
    input: { on: () => undefined, off: () => undefined },
  } as never);
  const move = { type: "cardMoved", instanceId: card, from, to } as unknown as GameEvent;
  motion.land([move], table.game as GameState, null);
  const now = frame(400);
  const { replaying = false, spotlit = false } = shown;
  motion.startTravels(frame(0), now, layout, { replaying, spotlit: () => spotlit });
  motion.renderTravels(now);
  return { made, plain };
}

const pairs = zones.flatMap((from) => zones.map((to) => [from, to] as const));

describe("a flight across a table of loose cards", () => {
  beforeEach(() => {
    table.scan = true;
    table.missing = new Set();
    table.loaded = new Set(["face", "player-back", "encounter-back"]);
    table.game = {
      players: [{ playerId: "p1", identity: { instanceId: "hero" } }],
      instances: { card: { instanceId: card, cardId: "card", ownerId: null }, host: { instanceId: host } },
      cardPool: {},
      encounterDecks: {},
    };
  });

  it("is always a picture and nothing else, whatever zones it goes between", () => {
    let flown = 0;
    for (const [from, to] of pairs) {
      const { made, plain } = flights(from, to);
      for (const parts of made) expect(parts).toEqual([{ picture: expect.stringMatching(/face|back/) }]);
      expect(plain, `${from.kind} to ${to.kind}`).toEqual([]);
      flown += made.length;
    }
    expect(flown).toBeGreaterThan(20);
  });

  it("is nothing at all while its picture is not loaded", () => {
    table.loaded = new Set();
    expect(flights(zones[4]!, zones[3]!)).toEqual({ made: [], plain: [] });
  });

  it("is the card's back where it has no scan, or its scan's file is gone", () => {
    const toDiscard = () => flights(zones[4]!, zones[3]!).made;
    table.scan = false;
    expect(toDiscard()).toEqual([[{ picture: "encounter-back" }]]);
    table.scan = true;
    table.loaded = new Set(["player-back", "encounter-back"]);
    table.missing = new Set(["face"]);
    expect(toDiscard()).toEqual([[{ picture: "encounter-back" }]]);
  });

  it("never carries a face to where the card lies facedown", () => {
    for (const [from, to] of pairs) {
      if (!["deck", "encounterDeck", "dealtEncounter", "boost", "tucked"].includes(to.kind)) continue;
      for (const parts of flights(from, to).made) expect(parts).toEqual([{ picture: "encounter-back" }]);
    }
  });

  const [boost, discard, play] = [zones[12]!, zones[14]!, zones[4]!];
  const attached = zones[11]!;

  it("leaves a boost card to a spotlight that will show it, and flies it where none will", () => {
    expect(flights(boost, discard, { spotlit: true }).made).toEqual([]);
    expect(flights(boost, discard).made).toEqual([[{ picture: "face" }]]);
  });

  it("leaves to the replaying villain phase who is defeated", () => {
    expect(flights(play, discard, { replaying: true }).made).toEqual([]);
    expect(flights(attached, discard, { replaying: true }).made).toHaveLength(1);
  });
});

describe("a move of the villain phase and the held table", () => {
  const attached = zones[11]!;
  const discard = zones[14]!;
  const encounterDeck = zones[13]!;
  const boost = zones[12]!;

  /** One command's moves landed while the table is behind: what flies on each draw, given where the card lies. */
  function held(moves: readonly (readonly [ZoneId, ZoneId])[], untold = false) {
    const made: unknown[] = [];
    const object: unknown = new Proxy(() => undefined, { get: () => () => object });
    const scene = {
      time: { now: 0 },
      add: {
        graphics: () => object,
        container: (_x: number, _y: number, parts: unknown) => (made.push(parts), object),
      },
      tweens: { add: () => undefined },
      textures: { exists: () => true },
      input: { on: () => undefined, off: () => undefined },
    };
    const motion = new BoardMotion(scene as never);
    const land = (command: typeof moves) => {
      const events = command.map(
        ([from, to]) => ({ type: "cardMoved", instanceId: card, from, to }) as unknown as GameEvent,
      );
      motion.land(events, table.game as GameState, null, untold ? events : []);
    };
    land(moves);
    let at = 0;
    const draw = (zoneNow: ZoneId | null | "live") => {
      made.length = 0;
      scene.time.now = at += 5000;
      const now = frame(400);
      motion.startTravels(frame(0), now, layout, {
        replaying: true,
        behind: zoneNow === "live" ? null : { zoneNow: zoneNow ? () => zoneNow : null },
      });
      motion.renderTravels(now);
      return made.length;
    };
    return { motion, draw, made, land };
  }

  beforeEach(() => {
    table.scan = true;
    table.missing = new Set();
    table.loaded = new Set(["face", "player-back", "encounter-back"]);
    table.game = {
      players: [{ playerId: "p1", identity: { instanceId: "hero" } }],
      instances: { card: { instanceId: card, cardId: "card", ownerId: null }, host: { instanceId: host } },
      cardPool: {},
      encounterDecks: {},
    };
  });

  it("flies an attachment discarded later once, at the beat the table shows it gone", () => {
    const { draw } = held([[attached, discard]]);
    expect(draw(null)).toBe(0);
    expect(draw(attached)).toBe(0);
    expect(draw(discard)).toBe(1);
    expect(draw(discard)).toBe(0);
  });

  describe("on a second watch of the phase", () => {
    const hand = zones[0]!;
    /** The rail at `beats`, and the table it shows there. */
    const at = (phase: ReturnType<typeof held>, beats: number, zone: ZoneId) => {
      phase.motion.heardRail(beats);
      return phase.draw(zone);
    };

    it("flies each move at its beat again, and none after a Skip out of it", () => {
      const phase = held([
        [attached, discard],
        [discard, hand],
      ]);
      const watch = () => [attached, discard, hand, hand].map((zone, beat) => at(phase, beat, zone));
      expect(watch()).toEqual([0, 1, 1, 0]);
      phase.motion.rewindMoves(true);
      expect(watch()).toEqual([0, 1, 1, 0]);
      phase.motion.rewindMoves(true);
      expect(at(phase, 0, attached)).toBe(0);
      phase.motion.rewindMoves(false);
      expect(at(phase, 3, hand)).toBe(0);
      phase.motion.forgetWaitingMoves();
      phase.motion.rewindMoves(true);
      expect(watch()).toEqual([0, 0, 0, 0]);
    });

    it("waits with a later command's move until the phase is there, wherever the card lay before", () => {
      const phase = held([[discard, hand]]);
      // The second command's move ends where the card lay as the phase began.
      const watch = (answer = () => {}) => {
        const flown = [at(phase, 0, discard), at(phase, 1, hand)];
        answer();
        return [...flown, at(phase, 1, hand), at(phase, 2, discard)];
      };
      expect(watch(() => phase.land([[hand, discard]]))).toEqual([0, 1, 0, 1]);
      phase.motion.rewindMoves(true);
      expect(watch()).toEqual([0, 1, 0, 1]);
    });

    it("keeps the way back of a card whose defeat the phase flies itself", () => {
      const phase = held([[attached, discard]]);
      const watch = (answer = () => {}) => {
        const start = at(phase, 0, attached);
        phase.motion.dropTravels(new Set([card]));
        const beaten = at(phase, 1, discard);
        answer();
        return [start, beaten, at(phase, 2, hand)];
      };
      expect(watch(() => phase.land([[discard, hand]]))).toEqual([0, 0, 1]);
      phase.motion.rewindMoves(true);
      expect(watch()).toEqual([0, 0, 1]);
    });
  });

  it("flies a card dealt as a boost and discarded in one command, from its enemy to the pile", () => {
    const { draw } = held([
      [encounterDeck, boost],
      [boost, discard],
    ]);
    expect(draw(encounterDeck)).toBe(0);
    expect(draw(discard)).toBe(1);
  });

  /**
   * The Board's order when an answer is sent during a pause: it lands the command and draws with the rail still saying
   * it has caught up, then the rail speaks and draws again.
   */
  it("shows nothing of a command landing during a pause until the rail has spoken", () => {
    const { motion, draw } = held([[attached, discard]]);
    motion.awaitRail();
    // The Board's own draw: no hold, so it passes no table behind, and the live game already has the card discarded.
    expect(draw("live")).toBe(0);
    motion.heardRail(1);
    expect(motion.hasDueMoves(() => attached)).toBe(false);
    expect(draw(attached)).toBe(0);
    expect(motion.hasDueMoves(() => discard)).toBe(true);
    expect(draw(discard)).toBe(1);
  });

  it("shows the back of a card from the encounter deck or a boost while the phase replays", () => {
    for (const from of [boost, encounterDeck]) {
      const { made, draw } = held([[from, discard]]);
      expect(draw(discard)).toBe(1);
      expect(made).toEqual([[{ picture: "encounter-back" }]]);
    }
  });

  it("flies at once what happened ahead of the phase, and drops what the phase flies itself", () => {
    expect(held([[attached, discard]], true).draw(null)).toBe(1);
    const { motion, draw } = held([[attached, discard]]);
    expect(draw(attached)).toBe(0);
    motion.dropTravels(new Set([card]));
    expect(draw(discard)).toBe(0);
  });
});

describe("cards found in a pile, off the table again", () => {
  const [hand, , deck, discard] = zones;
  const lay = { x: 700, y: 300, width: 100, height: 140 };
  const found = (pile: ZoneId): FoundCard => ({
    instanceId: card,
    name: "",
    art: { key: "face" } as FoundCard["art"],
    back: { key: "player-back" } as FoundCard["back"],
    pile,
    facedown: false,
    sideways: false,
  });

  /** The question over with the card in `lies`: where each flight of the next draws starts. */
  function left(lies: ZoneId, moves: readonly (readonly [ZoneId, ZoneId])[], ...later: (typeof moves)[]) {
    const starts: number[] = [];
    const object: unknown = new Proxy(() => undefined, { get: () => () => object });
    const scene = {
      time: { now: 0 },
      add: { graphics: () => object, container: (x: number) => (starts.push(x), object) },
      tweens: { add: () => undefined },
      textures: { exists: () => true },
      input: { on: () => undefined, off: () => undefined },
    };
    const motion = new BoardMotion(scene as never);
    const land = (command: typeof moves) =>
      motion.land(
        command.map(([from, to]) => ({ type: "cardMoved", instanceId: card, from, to }) as unknown as GameEvent),
        table.game as GameState,
        null,
      );
    const draw = () => {
      starts.length = 0;
      motion.startTravels(frame(0), frame(400), layout);
      motion.renderTravels(frame(400));
      return [...starts];
    };
    vi.mocked(locateCard).mockReturnValue(lies);
    land(moves);
    motion.foundLeave([found(deck!)], new Map([[card, lay]]), layout, frame(0));
    const draws = [draw()];
    for (const command of later) {
      scene.time.now += 5000;
      land(command);
      draws.push(draw());
    }
    return { motion, draw, draws };
  }

  beforeEach(() => {
    table.scan = true;
    table.missing = new Set();
    table.loaded = new Set(["face", "player-back"]);
    table.game = {
      players: [{ playerId: "p1", identity: { instanceId: "hero" } }],
      instances: { card: { instanceId: card, cardId: "card", ownerId: "p1" } },
      cardPool: {},
      encounterDecks: {},
    };
  });

  it("flies one that stays back into its pile, until it is out of it again", () => {
    const { motion, draw, draws } = left(deck!, []);
    expect(draws).toEqual([[750]]);
    motion.foundRise([found(deck!)]);
    expect(draw()).toEqual([]);
  });

  it("forgets where one lay once its discard was shown another way", () => {
    table.chosen.add(card);
    const { motion, draw, draws } = left(discard!, [[deck!, discard!]]);
    expect(draws).toEqual([[]]);
    table.chosen.clear();
    const back = { type: "cardMoved", instanceId: card, from: discard, to: hand } as unknown as GameEvent;
    motion.land([back], table.game as GameState, null);
    expect(draw()).not.toContain(750);
  });

  it("flies one the answer moved from where it lay", () => {
    expect(left(hand!, [[deck!, hand!]]).draws).toEqual([[750]]);
  });

  const at = (shown: BoardFrame["hitRects"]): BoardFrame => ({ ...frame(0), hitRects: shown }) as BoardFrame;

  it("flies one in play back to its own place, or to the card that stands for it where that is not drawn", () => {
    const { motion } = left(deck!, []);
    const inPlay = { ...found(zones[5]!), place: { near: host, caption: [] } };
    const [own, near] = [rect(40), rect(90)];
    expect(
      motion.homeOf(
        inPlay,
        layout,
        at(
          new Map([
            [card, own],
            [host, near],
          ]),
        ),
      )?.x,
    ).toBe(cardSized(own, 600).x);
    expect(motion.homeOf(inPlay, layout, at(new Map([[host, near]])))?.x).toBe(cardSized(near, 600).x);
  });

  it("flies a villain back, who is in no zone, and leaves one scrolled out of the row where it is", () => {
    const { motion, draw } = left(deck!, []);
    vi.mocked(locateCard).mockReturnValue(null);
    const villain = { ...found({ kind: "villainArea" } as ZoneId), place: { near: null, caption: [] } };
    const fly = (row: BoardLayout["zones"]["hand"] | null) => {
      motion.foundRise([villain]);
      motion.foundLeave([villain], new Map([[card, rect(750)]]), layout, frame(0), row);
      return draw();
    };
    expect(fly(null)).toEqual([900]);
    expect(fly({ x: 0, y: 10, width: 300, height: 600 })).toEqual([]);
  });

  it("forgets where one lay that was taken back, so its next move starts from its own place", () => {
    const { draws } = left(hand!, [], [[hand!, zones[3]!]]);
    expect(draws[0]).toEqual([]);
    expect(draws[1]).toHaveLength(1);
    expect(draws[1]).not.toEqual([750]);
  });
});

describe("a deck shuffled on a table of loose cards", () => {
  const encounterDeck = zones[13]!;
  const pile = { zone: encounterDeck, back: { key: "encounter-back" } } as never;

  /** A motion whose clock is moved by hand; `drawn` counts the packets a draw puts on the deck. */
  function shuffling() {
    table.loaded = new Set(["encounter-back"]);
    let packets = 0;
    const calls: { at: number; run: () => void }[] = [];
    const object: unknown = new Proxy(() => undefined, { get: () => () => object });
    const time = {
      now: 0,
      delayedCall: (wait: number, run: () => void) => void calls.push({ at: time.now + wait, run }),
    };
    const scene = {
      time,
      add: { container: () => ((packets += 1), object) },
      textures: { exists: () => true },
      tweens: { add: () => undefined },
      input: { on: () => undefined, off: () => undefined },
    };
    const motion = new BoardMotion(scene as never);
    const at = frame(0);
    at.pileRects.set("encounterDeck", rect(40));
    const draw = (now: number, over = at): number => {
      time.now = now;
      for (const call of calls.splice(0)) {
        if (call.at <= now) call.run();
        else calls.push(call);
      }
      packets = 0;
      motion.renderShuffles(over);
      return packets;
    };
    return { motion, draw };
  }

  it("goes on through the next command, and ends by itself", () => {
    const { motion, draw } = shuffling();
    motion.shuffle([pile]);
    expect(draw(0)).toBeGreaterThan(0);
    motion.shuffle([]);
    expect(draw(300)).toBeGreaterThan(0);
    expect(motion.shufflesPlayed).toBe(1);
    expect(motion.shuffleLeft).toBeGreaterThan(0);
    expect(draw(5000)).toBe(0);
    expect(motion.shuffleLeft).toBe(0);
  });

  it("counts as moving until it ends, as a card in the air and one changing hands do", () => {
    const { motion, draw } = shuffling();
    expect(motion.moving).toBe(false);
    motion.shuffle([pile]);
    draw(0);
    expect(motion.moving).toBe(true);
    draw(5000);
    expect(motion.moving).toBe(false);
    table.changing = true;
    expect(motion.moving).toBe(true);
    table.changing = false;
    table.game = {
      players: [],
      instances: { card: { instanceId: card, cardId: "card", ownerId: null } },
      cardPool: {},
    };
    const move = { type: "cardMoved", instanceId: card, from: zones[0], to: zones[3] } as unknown as GameEvent;
    motion.land([move], table.game as GameState, null);
    motion.startTravels(frame(0), frame(400), layout, { replaying: false, spotlit: () => false });
    expect(motion.flights).toHaveLength(1);
    expect(motion.moving).toBe(true);
    draw(10_000);
    expect(motion.moving).toBe(false);
  });

  it("is gone with the command that is undone, before it was seen", () => {
    const { motion, draw } = shuffling();
    motion.shuffle([pile]);
    draw(0);
    motion.reset();
    expect(draw(10)).toBe(0);
    expect(motion.shufflesPlayed).toBe(0);
  });

  it("is not shown for a deck the table does not draw", () => {
    const { motion, draw } = shuffling();
    motion.shuffle([pile]);
    expect(draw(0, frame(0))).toBe(0);
  });
});
