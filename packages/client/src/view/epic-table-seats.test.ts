import { describe, expect, it } from "vitest";
import type { PlayerId } from "@mc/engine";
import type { ServerMessage } from "@mc/sync-worker/room-protocol";
import { RoomModel } from "../live/room-model.js";
import type { RoomState } from "../live/room-state.js";
import { handVisibleTo, showHandToggleOf } from "./hand-privacy.js";
import { seatRows } from "./room-lobby-model.js";
import { requestsForHostToAnswer } from "./room-notices.js";
import { promptViewOf, roomPromptsOf } from "./room-prompts.js";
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

function roomOf(
  who: keyof typeof PEOPLE,
  table: "t1" | "t2",
  over: Record<string, object> = {},
  gone: readonly (keyof typeof PEOPLE)[] = [],
  organizerAt: "t1" | "none" = "t1",
  ended = false,
): RoomState {
  const { table: _, ...tableless } = PEOPLE.olga;
  const people = { ...PEOPLE, olga: organizerAt === "none" ? tableless : PEOPLE.olga };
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
    you: people[who],
    caps: ["seats", "play", "tables"],
    participants: Object.values(people).filter((person) => !gone.includes(person.id)),
    tables: [
      { id: "t1", hostConnected: !gone.includes("olga"), commands: 0, ended: false, hasHeader: true },
      { id: "t2", hostConnected: !gone.includes("theo"), commands: 0, ended, hasHeader: true },
    ],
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

/** A table's host runs its game, organizer or not, so it is the one to act for a player there who is gone (#1666). */
describe("a player who dropped or left at a second Epic table", () => {
  const promptOf = (room: RoomState) => promptViewOf(roomPromptsOf(room, turnOf("p2")), room);
  const lobbyPlay = (room: RoomState) => seatRows(room, { installed: [] }).map((row) => row.play?.kind ?? null);

  it.each([
    ["dropped", {}, ["ben"], "prompt.away"],
    ["left the seat", { s4: { holder: undefined } }, [], "prompt.vacant"],
  ] as const)("is that table's host's to take over: they %s", (_, over, gone, titleKey) => {
    const room = roomOf("theo", "t2", over, gone);
    const view = promptOf(room);
    expect(view?.titleKey).toBe(titleKey);
    expect(view?.actions.map((action) => action.id)).toContain("take-over");
    // Only the organizer may seat someone else there (`seat-assign`).
    expect(view?.actions.map((action) => action.id)).not.toContain("give");
    expect(lobbyPlay(room)).toEqual([null, null, null, "takeOver"]);
  });

  it("asks nothing of the organizer's board, whose own p2 is there", () => {
    const room = roomOf("olga", "t1", {}, ["ben"]);
    expect(promptOf(room)).toBeNull();
    // Nor in the lobby: the hero would be Theo's to play, not the organizer's.
    expect(lobbyPlay(room)).toEqual([null, null, null, null]);
    expect(lobbyPlay(roomOf("olga", "t1", {}, ["ann"]))).toEqual([null, "takeOver", null, null]);
  });

  it("is played by the table's host once taken over, with the hand open, until they are back", () => {
    const taken = { s4: { takenOver: true } };
    const room = roomOf("theo", "t2", taken, ["ben"]);
    expect(heldElsewhere(room, "p2", false)).toBe(false);
    expect(seesHand(room, "p2")).toBe(true);
    expect(whoseTurnOf(room, turnOf("p2"))).toMatchObject({ key: "turn.yourTurnHero", tone: "mine" });
    expect(promptOf(room)).toBeNull();
    const back = roomOf("theo", "t2", taken);
    expect(promptOf(back)?.actions.map((action) => action.id)).toEqual(["give-back"]);
    expect(lobbyPlay(back)).toEqual([null, null, null, "giveBack"]);
  });

  it("is not asked back from a host whose own seat it is: taken over before they became the host", () => {
    expect(promptOf(roomOf("theo", "t2", { s3: { takenOver: true } }))).toBeNull();
  });

  it("is not played by an organizer who only watches that table", () => {
    const room = roomOf("olga", "t2", { s1: { holder: undefined }, s4: { takenOver: true } }, ["ben"], "none");
    expect(heldElsewhere(room, "p2", false)).toBe(true);
    expect(seesHand(room, "p2")).toBe(false);
  });
});

describe("a second Epic table whose host dropped", () => {
  const hostAway = { key: "turn.hostAway", tone: "away" };

  it("says so to its players and watchers, with the organizer still here", () => {
    expect(whoseTurnOf(roomOf("ben", "t2", {}, ["theo"]), turnOf("p2"))).toEqual(hostAway);
    expect(whoseTurnOf(roomOf("wes", "t2", {}, ["theo"]), turnOf("p2"))).toEqual(hostAway);
  });

  it("is no news once that table's game is over", () => {
    expect(whoseTurnOf(roomOf("ben", "t2", {}, ["theo"], "t1", true), null)).toBeNull();
  });

  it("is no news at the first table, nor is the organizer's drop at the second", () => {
    expect(whoseTurnOf(roomOf("ann", "t1", {}, ["theo"]), turnOf("p2"))).toMatchObject({ tone: "mine" });
    expect(whoseTurnOf(roomOf("ben", "t2", {}, ["olga"]), turnOf("p2"))).toMatchObject({ tone: "mine" });
  });
});

it("a second Epic table's host hears a change request from its player, and is asked to answer it (#1666)", () => {
  const before = roomOf("theo", "t2");
  const asked = { id: "r1", from: "ben", name: "Ben", what: "adjust" as const, note: "" };
  const after = { ...before, requests: [asked] };
  expect(requestsForHostToAnswer(before, after)).toEqual([asked]);
  expect(roomPromptsOf(after, null)).toMatchObject([{ kind: "request", id: "r1", name: "Ben" }]);
});
