import type { GameEvent, GameState, InstanceId, ZoneId } from "@mc/engine";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BoardLayout } from "../../view/layout.js";
import type { BoardFrame } from "./context.js";
import { BoardMotion } from "./motion.js";

/** The pictures loaded, and the card the game under test holds. */
const table = vi.hoisted(() => ({
  loaded: new Set<string>(),
  game: null as unknown,
  scan: true,
  missing: new Set<string>(),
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
  },
}));
vi.mock("./table-change-motion.js", () => ({
  TableChangeMotion: class {
    readonly chosen = new Set();
    land(): void {}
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
  motion.startTravels(frame(0), now, layout, shown);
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

  const [boost, discard, deck, play, dealt] = [zones[12]!, zones[14]!, zones[13]!, zones[4]!, zones[6]!];
  const attached = zones[11]!;

  it("leaves a boost card to a spotlight that will show it, and flies it where none will", () => {
    expect(flights(boost, discard, { spotlit: true }).made).toEqual([]);
    expect(flights(boost, discard).made).toEqual([[{ picture: "face" }]]);
    // While the rail has still to turn it over it goes as its back.
    expect(flights(boost, discard, { replaying: true }).made).toEqual([[{ picture: "encounter-back" }]]);
  });

  it("leaves to the replaying villain phase what comes off the encounter deck and who is defeated", () => {
    for (const [from, to] of [
      [deck, boost],
      [deck, discard],
      [deck, play],
      [dealt, play],
      [play, discard],
    ] as const)
      expect(flights(from, to, { replaying: true }).made, `${from.kind} to ${to.kind}`).toEqual([]);
  });

  it("still moves what the villain phase does not fly: a discarded attachment, a minion back from the discard", () => {
    for (const [from, to] of [
      [attached, discard],
      [discard, play],
    ] as const)
      expect(flights(from, to, { replaying: true }).made, `${from.kind} to ${to.kind}`).toHaveLength(1);
  });
});
