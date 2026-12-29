import { beforeAll, describe, expect, test } from "vitest";
import { NO_ROOM, type RoomSeat, type RoomState } from "../live/room-state.js";
import { boardLayout } from "../table-layouts/board-layout.js";
import { TABLE_LAYOUTS, useTableLayout } from "../table-layouts/index.js";
import {
  chromeRowsOf,
  restingLayoutOptions,
  roomViewOf,
  setupLayoutOptions,
  sidesStripOf,
  storyRowFor,
} from "./board-layout-options.js";
import type { BoardModel } from "./board-model.js";

const seat = (over: Partial<RoomSeat>): RoomSeat => ({
  id: "s1",
  label: "Spider-Man",
  holder: "g1",
  holderName: "Ava",
  holderConnected: true,
  mismatch: false,
  mine: false,
  player: "p1",
  takenOver: false,
  away: false,
  requests: [],
  requestedByMe: false,
  deck: null,
  deckProblem: null,
  ...over,
});
/** A guest's room, waiting on a teammate's mulligan. */
const room: RoomState = {
  ...NO_ROOM,
  role: "guest",
  connection: "connected",
  participants: [{ id: "h", name: "Mara", role: "host", me: false, buildMatches: true, seats: [] }],
  seats: [seat({ mine: true }), seat({ id: "s2", player: "p2", holder: "h", holderName: "Mara" })],
};
const game = { pendingChoice: { playerId: "p2" }, step: { phase: "setup" } } as never;

const modelOf = (players: number): Pick<BoardModel, "team" | "scenarioPlayAreas" | "competitive"> => ({
  team: Array.from({ length: players - 1 }) as BoardModel["team"],
  scenarioPlayAreas: [],
  competitive: undefined as never,
});

// The first pick of a layout may read much of the app with it: over the 10 s default beside many other files.
beforeAll(async () => {
  for (const entry of TABLE_LAYOUTS) {
    const layout = await entry.load();
    if (layout.setTable) return useTableLayout(entry.id, layout);
  }
}, 30_000);

describe("the table a game is set up on", () => {
  const sizes = [
    [1440, 900],
    [1180, 820],
    [820, 1180],
  ] as const;

  test.each(sizes)("at %ix%i has the zones the Board opens with", (width, height) => {
    const viewport = { x: 0, y: 0, width, height };
    for (const players of [1, 2, 3, 4])
      for (const table of [NO_ROOM, room])
        for (const campaign of [undefined, { campaignId: "rise-of-red-skull", nodeId: "crossbones" }]) {
          const model = modelOf(players);
          const setup = setupLayoutOptions({
            model,
            viewport,
            room: table,
            game,
            hostPrompt: null,
            campaign,
            guidedRun: false,
            cardScale: 1,
            now: 0,
            nameOf: (id) => id,
          }).options;
          // As `BoardScene#draw` puts them together with nothing open.
          const roomView = roomViewOf({ room: table, game, replay: false, waiting: new Set(), hostPrompt: null });
          const { chromeExtra } = chromeRowsOf({
            roomView,
            competitive: model.competitive,
            podStrip: sidesStripOf(model, width),
            podStuck: false,
          });
          const storyRow = storyRowFor(campaign, viewport);
          const board = restingLayoutOptions({ model, chromeExtra, storyRow, cardScale: 1 });
          const zones = boardLayout(viewport, { ...setup, activeTab: "me" }).zones;
          expect(zones).toEqual(boardLayout(viewport, { ...board, activeTab: "me" }).zones);
          // A room's turn line is a row of its own: the table starts below it.
          const solo = boardLayout(viewport, { ...board, chromeExtra: 0, activeTab: "me" }).zones;
          if (table === room) expect(zones.chrome.height).toBeGreaterThan(solo.chrome.height);
        }
  });
});

describe("a room told on the title bar", () => {
  const roomView = roomViewOf({ room, game, replay: false, waiting: new Set(), hostPrompt: null });
  const rows = (onBar: boolean) =>
    chromeRowsOf({ roomView, competitive: undefined as never, podStrip: null, podStuck: false, onBar });

  test("adds no row under the bar", () => {
    expect(rows(false).chromeExtra).toBeGreaterThan(0);
    expect(rows(true)).toMatchObject({ chromeExtra: 0, turnRow: false });
  });

  test("has setup lay out the table the Board opens with", () => {
    const viewport = { x: 0, y: 0, width: 1180, height: 820 };
    const model = modelOf(2);
    const { options } = setupLayoutOptions({
      model,
      viewport,
      room,
      game,
      hostPrompt: null,
      campaign: undefined,
      guidedRun: false,
      cardScale: 1,
      now: 0,
      nameOf: (id) => id,
      onBar: true,
    });
    expect(options).toEqual(restingLayoutOptions({ model, chromeExtra: 0, storyRow: 0, cardScale: 1 }));
  });
});
