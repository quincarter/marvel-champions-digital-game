import type Phaser from "phaser";
import type { GameState } from "@mc/engine";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SETUP_TIMING } from "../../view/setup-timeline.js";
import { piecesOf, placePiece, SETUP_WAIT_MS, SetupTable, type SetupTableHost } from "./setup-table.js";

/** What the fake app holds: one test's game, as the screen would read it. */
const app = vi.hoisted(() => ({
  state: {
    version: 0,
    resumedHistory: [] as unknown[],
    game: null as unknown,
    perspectiveId: "p1",
    peekSeat: null,
  },
  width: 1440,
  view: null as unknown as {
    seats: unknown[];
    decidingPlayerId: string;
    checklist: unknown[];
    stepLabel: string;
    obligations: unknown[];
  },
  mulligan: null as null | { choiceId: string; playerId: string },
  reviewing: null as string | null,
  continues: 0,
  /** Every card ghost made, with whether it is on screen. */
  ghosts: [] as { name: string; shown: boolean }[],
  /** A table with the hero and the villain on two sides, and the hero's as last drawn. */
  sides: null as unknown,
  side: null as null | { type: string; active: boolean; alpha: number; x: number; y: number },
  left: 0,
  hoverResets: 0,
  settled: 0,
  groundMs: 0,
  groundPose: vi.fn(),
  /** The layout's code arriving. */
  choose: (): Promise<void> => Promise.resolve(),
}));

vi.mock("../../session.js", () => ({
  appSession: () => ({ settings: { reducedMotion: false }, store: { state: app.state, endSeatPeek() {} } }),
}));
vi.mock("../../view/seat-context.js", () => ({ seatContext: () => null }));
vi.mock("../../platform/room.js", () => ({ roomState: () => ({}) }));
vi.mock("../../view/table-view-model.js", () => ({ tableLayoutFor: () => "loose" }));
vi.mock("../../table-layouts/index.js", () => ({
  tableLayoutEntry: (id: unknown) => id,
  chooseTableLayout: () => app.choose(),
  currentTableLayout: () => ({ setTable: () => ({ durationMs: app.groundMs, pose: app.groundPose }) }),
}));
vi.mock("../../table-layouts/board-layout.js", () => ({
  boardLayout: (viewport: { width: number }) => ({ looseCards: viewport.width >= 700 }),
}));
vi.mock("./draw-table.js", () => ({
  tableTools: () => ({ hints: { dispose() {} }, scenery: null }),
  tableModel: (game: unknown, seat: string) => {
    const panel = (instanceId: string) => ({ instanceId, art: null, name: instanceId });
    const player = app.view.seats.find((s) => (s as { playerId: string }).playerId === seat) as Seat;
    return {
      perspectiveId: seat,
      mainScheme: panel("scheme"),
      villain: panel("villain"),
      villains: [],
      me: panel("hero"),
      hand: player.hand,
      handHidden: player.handHidden,
      firstPlayerId: null,
      team: [],
    };
  },
  drawTable: (input: { model: unknown }) => ({
    model: input.model,
    menu: null,
    layout: { zones: {}, sides: app.sides },
    frame: {
      hitRects: new Map(
        ["scheme", "villain", "hero"].map((id, i) => [id, { x: 100 * i, y: 100, width: 90, height: 126 }]),
      ),
      hoverSizeRects: new Map(),
      pileRects: new Map([["encounterDeck:undefined", { x: 500, y: 100, width: 60, height: 84 }]]),
      handTurns: new Map(),
    },
    parts: app.sides
      ? new Map([
          ["me", [(app.side = { type: "Image", active: true, alpha: 1, x: 50, y: 0 })]],
          ["villain", [{ type: "Image", active: true, alpha: 1, x: 900, y: 0 }]],
        ])
      : new Map(),
    ground: [],
    dispose() {},
  }),
}));
vi.mock("./ghosts.js", () => ({
  makeGhost: (_scene: unknown, _art: unknown, _size: unknown, card: { name: string }) => {
    const ghost = { name: card.name, shown: false };
    app.ghosts.push(ghost);
    return { box: { setDepth() {} }, place: (pose: unknown) => void (ghost.shown = pose !== null) };
  },
}));
// The fake scene draws anything, but measures nothing.
vi.mock("./mulligan-box.js", async (original) => ({
  ...(await original<typeof import("./mulligan-box.js")>()),
  measureBoxText: () => ({ heading: 120, words: () => 34 }),
  drawMulliganBox: () => {},
  drawHandHeading: () => {},
}));
vi.mock("../setup-panels.js", () => ({
  drawBacks: () => {},
  drawChecklist: () => {},
  drawRevealedCard: () => {},
  drawSetupLog: () => {},
}));
vi.mock("../board/first-player-token.js", () => ({ boardTokenSize: () => 1, boardTokenSpot: () => ({ x: 0, y: 0 }) }));
vi.mock("../board/context.js", () => ({ pileKey: (kind: string, id: string) => `${kind}:${id}` }));
vi.mock("../../ui/card-hover-preview.js", () => ({
  noteHoverCard: () => {},
  resetHoverCards: () => void app.hoverResets++,
}));
vi.mock("../../ui/first-player-token.js", () => ({
  ensureFirstPlayerTokenTexture: () => {},
  FirstPlayerTokenView: class {},
}));
vi.mock("../../ui/press-shield.js", () => ({ addPressShield: () => ({ setDepth: () => ({}) }) }));
vi.mock("../../ui/tap.js", () => ({ onTap: () => {} }));
vi.mock("../../ui/theme.js", () => ({ textStyle: () => ({}) }));
vi.mock("../../ui/widgets.js", () => ({
  fitText: () => {},
  fitWrapped: () => {},
  McButton: class {
    readonly pressZone = { getBounds: () => null };
  },
}));

interface Seat {
  readonly playerId: string;
  readonly name: string;
  readonly statusLabel: string;
  readonly handSize: number;
  readonly hand: { instanceId: string; name: string; art: null }[];
  readonly handHidden: boolean;
}

const seat = (playerId: string, cards: number, hidden = false): Seat => ({
  playerId,
  name: playerId,
  statusLabel: "",
  handSize: cards,
  hand: hidden
    ? []
    : Array.from({ length: cards }, (_, i) => ({
        instanceId: `${playerId}-${i}`,
        name: `${playerId}-${i}`,
        art: null,
      })),
  handHidden: hidden,
});

/** Anything drawn: every call answers with another of the same. */
const drawn = (): unknown =>
  new Proxy(function () {}, { get: (_t, key) => (key === "then" ? undefined : drawn()), apply: () => drawn() });

const game = (asks: string | null): GameState =>
  ({
    pendingChoice: asks ? { choiceId: `mull-${asks}`, playerId: asks, prompt: { kind: "mulligan" } } : null,
    villains: [],
    players: app.view.seats.map((s) => ({
      playerId: (s as Seat).playerId,
      hand: (s as Seat).hand.map((c) => c.instanceId),
    })),
  }) as unknown as GameState;

function seats(deciding: string, ...list: Seat[]): void {
  app.view = { seats: list, decidingPlayerId: deciding, checklist: [], stepLabel: "", obligations: [] };
}

const host: SetupTableHost = {
  scene: {
    scale: {
      get gameSize() {
        return { width: app.width, height: 900 };
      },
    },
    add: drawn(),
    children: { list: [] },
  } as unknown as Phaser.Scene,
  art: drawn() as SetupTableHost["art"],
  focusRects: new Map(),
  buttons: [],
  view: () => app.view as unknown as ReturnType<SetupTableHost["view"]>,
  log: () => drawn() as ReturnType<SetupTableHost["log"]>,
  waitingLine: () => null,
  refusal: () => null,
  mulligan: () => app.mulligan as ReturnType<SetupTableHost["mulligan"]>,
  drawMulliganCard: () => {},
  reviewing: () => app.reviewing as ReturnType<SetupTableHost["reviewing"]>,
  drawContinue: () => void app.continues++,
  drawCommit: () => {},
  drawSeatColumn: () => {},
  inspect: () => {},
  openPause: () => {},
  guide: () => null,
  keepClear: () => {},
  redraw: () => {},
  settled: () => void app.settled++,
  leaveForBoard: () => void app.left++,
};

async function table(asks: string | null = null): Promise<SetupTable> {
  app.state.game = game(asks);
  const made = new SetupTable(host);
  await vi.waitFor(() => expect(made.mode()).not.toBe("pending"));
  return made;
}

const draw = (made: SetupTable): void => {
  host.buttons.length = 0;
  made.draw([]);
};
/** Runs the clock to `ms` after the running motion's first frame. */
const runTo = (made: SetupTable, ms: number): void => {
  made.update(1000);
  made.update(1000 + ms);
};
const motionOf = (made: SetupTable): unknown => (made.debug() as { motion: unknown }).motion;

beforeEach(() => {
  app.width = 1440;
  app.choose = () => Promise.resolve();
  app.mulligan = null;
  app.reviewing = null;
  app.continues = 0;
  app.ghosts = [];
  app.sides = null;
  app.left = 0;
  app.settled = 0;
  app.hoverResets = 0;
  app.groundMs = 0;
  app.groundPose.mockClear();
  app.state.version = 0;
  app.state.resumedHistory = [];
  seats("p1", seat("p1", 6));
});

describe("the table as it is set", () => {
  it("plays the opening, lets a press finish it, and lets what waited for it go on", async () => {
    const made = await table("p1");
    draw(made);
    expect(motionOf(made)).toBe("opening");
    made.finish();
    expect(made.busy).toBe(false);
    expect(app.settled).toBe(1);
  });

  it("lets a mouse open no card that lies under the log", async () => {
    const made = await table("p1");
    draw(made);
    made.finish();
    draw(made);
    expect(app.hoverResets).toBe(0);
    made.toggleDetails();
    draw(made);
    expect(app.hoverResets).toBe(1);
  });

  it("plays its last motion when setup ends and only then leaves for the Board", async () => {
    const made = await table();
    draw(made);
    made.finish();
    expect(made.close()).toBe(true);
    draw(made);
    expect(app.left).toBe(0);
    made.finish();
    expect(app.left).toBe(1);
  });

  it("replays no opening for a save resumed before its first command", async () => {
    app.state.resumedHistory = [{ type: "gameCreated" }];
    const made = await table("p1");
    draw(made);
    expect(motionOf(made)).toBeNull();
  });

  it("deals a hand that arrives during the opening after it, not instead of it", async () => {
    seats("p1", seat("p1", 0));
    const made = await table();
    draw(made);
    seats("p1", seat("p1", 6));
    app.state.game = game("p1");
    made.observe(app.state.game as GameState);
    draw(made);
    expect(motionOf(made)).toBe("opening");
    made.finish();
    expect(motionOf(made)).toBe("swap");
  });

  it("holds the new hand with Continue under it until the setup screen lets go", async () => {
    const made = await table("p1");
    draw(made);
    made.finish();
    // The mulligan is answered and the game has moved on; this seat's new hand is still unread (#1827).
    app.reviewing = "p1";
    app.state.game = game(null);
    draw(made);
    expect(app.continues).toBe(1);
    expect(motionOf(made)).toBeNull();
    app.reviewing = null;
    draw(made);
    expect(app.continues).toBe(1);
  });

  it("finishes one motion for one press, not the queued one with it", async () => {
    seats("p1", seat("p1", 0));
    const made = await table();
    draw(made);
    seats("p1", seat("p1", 6));
    app.state.game = game("p1");
    made.observe(app.state.game as GameState);
    made.finish();
    draw(made);
    made.finish();
    expect(motionOf(made)).toBe("swap");
    runTo(made, 0);
    made.finish();
    expect(motionOf(made)).toBeNull();
  });

  it("holds up the villain, then the main scheme, and puts each hero's obligation into the encounter deck", async () => {
    app.view.obligations = [{ name: "obligation", art: null }];
    const made = await table("p1");
    draw(made);
    made.update(1000);
    const seen: string[] = [];
    for (let ms = 0; made.busy; ms += 50) {
      made.update(1000 + ms);
      for (const { name, shown } of app.ghosts) if (shown && !seen.includes(name)) seen.push(name);
    }
    expect(seen.slice(0, 4)).toEqual(["villain", "scheme", "obligation", "p1-0"]);
    expect(seen).not.toContain("hero");
  });

  it("slides the two sides in, also across a redraw, and holds up no villain who stands on one", async () => {
    app.sides = { hero: { rect: { x: 0, width: 200 } }, villain: { rect: { x: 1240, width: 200 } } };
    const made = await table("p1");
    draw(made);
    runTo(made, 150);
    const before = app.side!.x;
    draw(made);
    expect(app.side!.x).toBeLessThan(50);
    expect(app.side!.x).toBeGreaterThanOrEqual(before);
    const seen = new Set<string>();
    for (let ms = 150; made.busy; ms += 50) {
      made.update(1000 + ms);
      for (const { name, shown } of app.ghosts) if (shown) seen.add(name);
    }
    expect(app.side!.x).toBe(50);
    expect(seen).toContain("scheme");
    expect(seen).not.toContain("villain");
  });

  it("leaves a ground that arrives during the opening simply there", async () => {
    const made = await table("p1");
    draw(made);
    app.groundMs = 1700;
    app.groundPose.mockClear();
    draw(made);
    runTo(made, 500);
    expect(app.groundPose).not.toHaveBeenCalled();
  });

  it("does not cut off the opening of a player waiting on a hand they cannot see", async () => {
    seats("p2", seat("p1", 6), seat("p2", 6, true));
    const made = await table("p2");
    draw(made);
    made.observe(app.state.game as GameState);
    expect(motionOf(made)).toBe("opening");
  });

  it("deals the hand of the seat now deciding when that changes during the opening", async () => {
    seats("p1", seat("p1", 5), seat("p2", 6));
    const made = await table("p1");
    draw(made);
    runTo(made, 100);
    seats("p2", seat("p1", 5), seat("p2", 6));
    expect(() => draw(made)).not.toThrow();
    runTo(made, 100 + SETUP_TIMING.openingCap);
    expect(made.busy).toBe(false);
  });

  it.each([
    ["the opening", false],
    ["the closing", true],
  ])("drops %s when the window narrows past loose cards, and runs its ending", async (_name, closing) => {
    const made = await table();
    draw(made);
    if (closing) {
      made.finish();
      made.close();
      draw(made);
    }
    app.settled = 0;
    app.width = 390;
    expect(made.mode()).toBe("screen");
    await Promise.resolve();
    expect([app.left, app.settled]).toEqual(closing ? [1, 0] : [0, 1]);
    app.width = 1440;
    draw(made);
    expect(motionOf(made)).toBeNull();
  });

  it("cuts its sounds short when a press skips them, and lets the last ring out when it is watched", async () => {
    const heard = async (skipped: boolean | "resized"): Promise<[number, number]> => {
      const made = await table();
      const stop = vi.fn();
      made.onCue = vi.fn(() => stop);
      draw(made);
      runTo(made, skipped ? 1500 : SETUP_TIMING.openingCap + 1000);
      if (skipped === "resized") {
        // The setup screen takes over at this size, with no press left that could stop them.
        app.width = 390;
        expect(made.mode()).toBe("screen");
      } else if (skipped) made.finish();
      const stopped = stop.mock.calls.length;
      made.destroy();
      expect(stop.mock.calls.length).toBe(stopped);
      return [vi.mocked(made.onCue).mock.calls.length, stopped];
    };
    const [played, stopped] = await heard(true);
    expect(played).toBeGreaterThan(0);
    expect(stopped).toBe(played);
    const resized = await heard("resized");
    expect(resized[1]).toBe(resized[0]);
    app.width = 1440;
    expect((await heard(false))[1]).toBe(0);
  });

  it("goes on as the setup screen when the layout's code is slow to arrive", () => {
    vi.useFakeTimers();
    app.choose = () => new Promise(() => {});
    app.state.game = game(null);
    const made = new SetupTable(host);
    expect(made.mode()).toBe("pending");
    vi.advanceTimersByTime(SETUP_WAIT_MS);
    expect(made.mode()).toBe("screen");
    vi.useRealTimers();
  });
});

it("turns a card about its middle without laying its sideways writing flat", () => {
  const label = { type: "Text", x: 40, y: 50, alpha: 1, angle: -90, scaleX: 1, scaleY: 1, depth: 0, active: true };
  const [piece] = piecesOf([label as unknown as Phaser.GameObjects.Text], { x: 50, y: 50 });
  placePiece(piece!, { alpha: 1, angle: 10 });
  expect(label.angle).toBe(-80);
  placePiece(piece!, { alpha: 1 });
  expect([label.angle, label.x, label.y]).toEqual([-90, 40, 50]);
});
