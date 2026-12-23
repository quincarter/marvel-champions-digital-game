import { describe, expect, it } from "vitest";
import type { PlayerId } from "@mc/engine";
import type { ServerMessage } from "@mc/sync-worker/room-protocol";
import { RoomModel } from "../live/room-model.js";
import type { RoomState } from "../live/room-state.js";
import { handVisibleTo, showHandToggleOf } from "./hand-privacy.js";
import { heldElsewhere, narrationViewer } from "./seat-gate.js";
import { whoseTurnOf } from "./whose-turn.js";

/**
 * Every Epic table numbers its own heroes from `p1`, so the room's seat list holds a `p1` per table (#1665): whatever a
 * board asks about its engine's `p1` is about this table's, never the first one in the list. The states are the room
 * model's own, for two tables with two heroes each: Olga (the organizer) and Ann at t1, Theo and Ben at t2, each
 * table's first its host.
 */
const PEOPLE = {
  olga: { id: "olga", role: "host", name: "Olga", table: "t1", organizer: true },
  ann: { id: "ann", role: "watcher", name: "Ann" },
  theo: { id: "theo", role: "host", name: "Theo", table: "t2" },
  ben: { id: "ben", role: "watcher", name: "Ben" },
  wes: { id: "wes", role: "watcher", name: "Wes" },
} as const;
const SEATS = [
  { id: "s1", label: "Spider-Man", table: "t1", player: "p1", holder: "olga" },
  { id: "s2", label: "She-Hulk", table: "t1", player: "p2", holder: "ann" },
  { id: "s3", label: "Captain Marvel", table: "t2", player: "p1", holder: "theo" },
  { id: "s4", label: "Iron Man", table: "t2", player: "p2", holder: "ben" },
];

function roomOf(who: keyof typeof PEOPLE, table: "t1" | "t2", over: Record<string, object> = {}): RoomState {
  const model = new RoomModel({
    role: who === "olga" ? "host" : "guest",
    name: PEOPLE[who].name,
    build: { appVersion: "1", contentVersion: "1" },
    linkBase: "https://example.test/",
    roomId: "room",
  });
  const say = (message: object): void => {
    model.onMessage({ v: 1, ch: "room", ...message } as unknown as ServerMessage);
  };
  say({
    kind: "welcome",
    you: PEOPLE[who],
    caps: ["seats", "play", "tables"],
    participants: Object.values(PEOPLE),
    tables: [],
  });
  say({
    kind: "lobby",
    code: "K7M2PQ",
    settings: { mode: "epic", playMode: "host" },
    tables: [
      { id: "t1", name: "North", pod: "a", host: "olga" },
      { id: "t2", name: "South", pod: "a", host: "theo" },
    ],
    pods: [{ id: "a", name: "Pod A" }],
    seats: SEATS.map((seat) => ({ ...seat, ...over[seat.id] })),
  });
  model.setView(table);
  return model.state();
}

const p = (id: string): PlayerId => id as PlayerId;
const turnOf = (playerId: string) => ({ playerId, kind: "turn" }) as const;
const seesHand = (room: RoomState, playerId: string) =>
  handVisibleTo({ room, watching: false, handsHidden: false }, playerId);

/** Each player, their table, the hero they play there and the other one. */
const PLAYERS = [
  { who: "olga", table: "t1", own: "p1", other: "p2", seatGame: false },
  { who: "ann", table: "t1", own: "p2", other: "p1", seatGame: true },
  { who: "theo", table: "t2", own: "p1", other: "p2", seatGame: false },
  { who: "ben", table: "t2", own: "p2", other: "p1", seatGame: true },
] as const;

describe.each(PLAYERS)("$who's board at Epic table $table", ({ who, table, own, other, seatGame }) => {
  const room = roomOf(who, table);

  it("takes moves for this table's own hero, and for no other", () => {
    expect(heldElsewhere(room, own, seatGame)).toBe(false);
    expect(heldElsewhere(room, other, seatGame)).toBe(true);
    expect(narrationViewer(room, p(other), seatGame)).toBe(own);
  });

  it("shows this player's hand and keeps the other one down", () => {
    expect(seesHand(room, own)).toBe(true);
    expect(seesHand(room, other)).toBe(false);
  });

  it("says it is this player's turn, with no hero named: they play one", () => {
    expect(whoseTurnOf(room, turnOf(own))).toMatchObject({ key: "turn.yourTurn", tone: "mine" });
  });
});

describe("the other people at a second Epic table", () => {
  it("are named from that table's seats, for a player and for a watcher", () => {
    const theirs = { key: "turn.theirTurn", params: { name: "Ben", hero: "Iron Man" } };
    expect(whoseTurnOf(roomOf("theo", "t2"), turnOf("p2"))).toMatchObject(theirs);
    expect(whoseTurnOf(roomOf("wes", "t2"), turnOf("p2"))).toMatchObject(theirs);
    expect(whoseTurnOf(roomOf("wes", "t1"), turnOf("p2"))).toMatchObject({ params: { name: "Ann", hero: "She-Hulk" } });
  });

  it("are still that table's for a player whose seat went to their other device", () => {
    const room = roomOf("ben", "t2", { s4: { holder: "wes" } });
    expect(room.epic?.myTable).toBeNull();
    expect(whoseTurnOf(room, turnOf("p1"))).toMatchObject({ params: { name: "Theo", hero: "Captain Marvel" } });
    expect(heldElsewhere(room, "p2", true)).toBe(true);
    expect(seesHand(room, "p2")).toBe(false);
  });

  it("open a hand only at their own table", () => {
    // Ann at t1 shows hers: Ben's, p2 as well, stays down on Theo's board.
    expect(seesHand(roomOf("theo", "t2", { s2: { showsHand: true } }), "p2")).toBe(false);
    expect(seesHand(roomOf("theo", "t2", { s4: { showsHand: true } }), "p2")).toBe(true);
  });

  it("have a seat the organizer's Show my hand leaves alone when its player left it", () => {
    expect(showHandToggleOf(roomOf("olga", "t1", { s4: { holder: undefined } }))).toEqual({ seats: ["s1"], on: false });
  });
});
