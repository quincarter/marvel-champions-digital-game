import { describe, expect, test } from "vitest";
import type { ServerMessage } from "@mc/sync-worker/room-protocol";
import type { RoomPlayRecord } from "../engine/room-play.js";
import { hostedAQuarter, staleHostRowIds } from "../engine/room-play.js";
import { mergeRoomGames } from "../progression/room-seats.js";
import { RoomModel } from "./room-model.js";
import { NO_ROOM, NO_SEAT_MOVE, type RoomSeat, type RoomState } from "./room-state.js";
import {
  mergeRoomPlay,
  progressOf,
  recordOf,
  seatedAtGame,
  trackChatSent,
  trackDemotedWithoutGame,
  trackHostChange,
  trackLogCount,
  trackRoomState,
  type RoomPlayTracker,
} from "./room-play-tracker.js";

const seat = (id: string, player: string | null, over: Partial<RoomSeat> = {}): RoomSeat => ({
  id,
  label: "",
  deck: null,
  deckProblem: null,
  holder: null,
  holderName: null,
  holderConnected: true,
  mismatch: false,
  mine: false,
  player,
  takenOver: false,
  away: false,
  requests: [],
  requestedByMe: false,
  ...over,
});

const mineSeat = (id: string, player: string) => seat(id, player, { holder: "me", holderName: "Me", mine: true });
const friendSeat = (id: string, player: string, name: string, over: Partial<RoomSeat> = {}) =>
  seat(id, player, { holder: `id-${name}`, holderName: name, ...over });

const room = (over: Partial<RoomState> = {}): RoomState => ({
  ...NO_ROOM,
  role: "guest",
  connection: "connected",
  roomId: "room-1",
  me: { id: "me", name: "Me" },
  rev: 7,
  started: true,
  settings: { playMode: "host", cheats: false } as unknown as RoomState["settings"],
  seats: [mineSeat("s1", "p1"), friendSeat("s2", "p2", "Ava")],
  ...over,
});

/** Feeds states in order and returns the last step. */
function run(states: readonly RoomState[], chats: readonly number[] = []) {
  let tracker: RoomPlayTracker | null = null;
  let finished = null as ReturnType<typeof trackRoomState>["finished"];
  states.forEach((state, i) => {
    for (let n = 0; n < (chats[i] ?? 0); n++) tracker = trackChatSent(tracker);
    const step = trackRoomState(tracker, state);
    tracker = step.tracker;
    finished = step.finished;
  });
  return { tracker, finished };
}

describe("a short reconnect (#886)", () => {
  test.each(["guest", "host"] as const)(
    "takes nobody over and makes the player no friend of their own (%s)",
    (role) => {
      // After the welcome the seat is still under the last connection's id, which is gone; then the lobby shows it here.
      const gap = room({
        role,
        me: { id: "me2", name: "Me" },
        seats: [
          seat("s1", "p1", { holder: "me", holderName: "Me", holderConnected: false, away: true }),
          friendSeat("s2", "p2", "Ava"),
        ],
        seatMove: { ...NO_SEAT_MOVE, kept: ["s1"] },
      });
      const back = room({
        role,
        me: { id: "me2", name: "Me" },
        seats: [seat("s1", "p1", { holder: "me2", holderName: "Me", mine: true }), friendSeat("s2", "p2", "Ava")],
      });
      const { finished } = run([room({ role }), gap, back, { ...back, gameOver: true }]);
      expect(finished).toMatchObject({ mySeats: ["p1"], friends: ["Ava"], tookOver: [] });
    },
  );
});

describe("a seat that moves to the player's other device and back, in Epic Multiplayer (#886)", () => {
  test("makes no friend of a player at another table", () => {
    const epic = (myTable: string | null) =>
      ({
        hostsTable: null,
        myTable,
        tables: [
          { id: "t1", pod: "a", seats: ["s1", "s2"] },
          { id: "t2", pod: "a", seats: ["s3"] },
        ],
        pods: [{ id: "a", name: "a", tables: ["t1", "t2"] }],
      }) as unknown as RoomState["epic"];
    const others = [friendSeat("s2", "p2", "Ava"), friendSeat("s3", "p3", "Zed")];
    const here = room({ mode: "epic", tableId: "t1", epic: epic("t1"), seats: [mineSeat("s1", "p1"), ...others] });
    const away = room({
      mode: "epic",
      tableId: "t1",
      epic: epic(null),
      seats: [friendSeat("s1", "p1", "Me"), ...others],
      seatMove: { ...NO_SEAT_MOVE, moved: { seats: ["s1"] } },
    });
    const back = { ...here, seatMove: { ...NO_SEAT_MOVE, arrived: ["s1"] } };
    const { finished } = run([here, away, back, { ...back, gameOver: true }]);
    expect(finished).toMatchObject({ mySeats: ["p1"], friends: ["Ava"], tookOver: [] });
  });
});

describe("who is seated at the game a device follows, in Epic Multiplayer (#1665)", () => {
  // An organizer who has taken over an absent player's seat at t2.
  const organizer = (hostsTable: string | null, tableId: string) =>
    room({
      role: "host",
      mode: "epic",
      tableId,
      epic: {
        hostsTable,
        myTable: hostsTable,
        tables: [
          { id: "t1", pod: "a", seats: ["s1"] },
          { id: "t2", pod: "a", seats: ["s2"] },
        ],
        pods: [{ id: "a", name: "a", tables: ["t1", "t2"] }],
      } as unknown as RoomState["epic"],
      seats: [friendSeat("s1", "p1", "Ava"), friendSeat("s2", "p1", "Zed", { away: true, takenOver: true })],
    });

  test("a seat taken over counts for the device that runs its table's game, and no other table's", () => {
    expect(seatedAtGame(organizer("t2", "t2"))).toBe(true);
    expect(seatedAtGame(organizer("t1", "t1"))).toBe(false);
  });

  test("an organizer who runs no table watches whichever one they follow, and gets no record of it", () => {
    for (const table of ["t1", "t2"]) {
      const watched = organizer(null, table);
      expect(seatedAtGame(watched)).toBe(false);
      expect(run([watched, { ...watched, gameOver: true }]).finished).toBeNull();
    }
  });
});

describe("room play tracker across a host hand-over", () => {
  const begun = () => trackRoomState(null, room({ role: "host" })).tracker;

  test("the successor's record carries the hand-over and its stretch", () => {
    let t = trackRoomState(null, room({ role: "guest" })).tracker;
    t = trackLogCount(t, 40);
    t = trackHostChange(t, { to: "host", atCount: 40, from: "old" });
    t = trackLogCount(t, 100);
    const rec = recordOf(t!);
    expect(rec).toMatchObject({
      role: "host",
      handedOver: { from: "old", atCount: 40 },
      hosted: { commands: 60, total: 100 },
    });
  });

  test("the old host keeps its stretch after being demoted, with the same gameKey", () => {
    const start = begun()!;
    const t = trackLogCount(trackHostChange(trackLogCount(start, 40), { to: "guest", atCount: 40 }), 100)!;
    const rec = recordOf(t)!;
    expect(rec.gameKey).toBe(start.gameKey);
    expect(rec).toMatchObject({ role: "guest", hosted: { commands: 40, total: 100 } });
    expect(rec.handedOver).toBeUndefined();
  });

  test("a game that never changed hands writes neither field", () => {
    const rec = recordOf(begun()!)!;
    expect(rec.hosted).toBeUndefined();
    expect(rec.handedOver).toBeUndefined();
  });
});

describe("room play tracker", () => {
  test("a finished game gives the guest's record", () => {
    const { finished, tracker } = run([room(), room({ gameOver: true })]);
    expect(tracker).toBeNull();
    expect(finished).toEqual({
      role: "guest",
      roomId: "room-1",
      gameKey: "room-1:7",
      mode: "standard",
      mySeats: ["p1"],
      friends: ["Ava"],
      tookOver: [],
      chatSent: 0,
      strict: false,
      cheats: false,
    });
  });

  test("a guest's record names the campaign run its room is bound to, with the issue the run's copy was about to play", () => {
    const bound = {
      settings: { playMode: "host", cheats: false, campaign: { runId: "run-1" } } as unknown as RoomState["settings"],
      campaignCopy: { runId: "run-1", rev: 3, record: JSON.stringify({ position: { nextNodeId: "n2" } }) },
    };
    const { finished } = run([room(bound), room({ ...bound, gameOver: true })]);
    expect(finished?.campaign).toEqual({ runId: "run-1", nodeId: "n2" });
    // No copy yet, or an unreadable one: the run still attributes the game.
    const bare = { ...bound, campaignCopy: { runId: "run-1", rev: 1, record: "not json" } };
    expect(run([room(bare), room({ ...bare, gameOver: true })]).finished?.campaign).toEqual({
      runId: "run-1",
      nodeId: null,
    });
    // A room with no campaign writes no field at all.
    expect(run([room(), room({ gameOver: true })]).finished).not.toHaveProperty("campaign");
  });

  test("nothing is tracked before the game starts, or for a game already over", () => {
    expect(run([room({ started: false })]).tracker).toBeNull();
    expect(run([room({ gameOver: true })]).tracker).toBeNull();
  });

  test("a watcher with no seat makes no record, a host with no seat does", () => {
    const watcher = room({ seats: [friendSeat("s1", "p1", "Ava")] });
    expect(run([watcher, { ...watcher, gameOver: true }]).finished).toBeNull();
    const host = { ...watcher, role: "host" as const };
    expect(run([host, { ...host, gameOver: true }]).finished?.mySeats).toEqual([]);
  });

  test("chat counts only while the game is running", () => {
    const before = run([room({ started: false })], [3]);
    expect(before.tracker).toBeNull();
    const { finished } = run([room(), room(), room({ gameOver: true })], [0, 2, 1]);
    expect(finished?.chatSent).toBe(3);
  });

  test("friends are the other holders seen during the game, even one who left before the end", () => {
    const start = room({ seats: [mineSeat("s1", "p1"), friendSeat("s2", "p2", "Ava"), friendSeat("s3", "p3", "Bo")] });
    const later = room({ seats: [mineSeat("s1", "p1"), friendSeat("s2", "p2", "Ava"), seat("s3", "p3")] });
    const { finished } = run([start, later, { ...later, gameOver: true }]);
    expect(finished?.friends).toEqual(["Ava", "Bo"]);
  });

  test("taking over a seat whose holder was away is an away takeover", () => {
    const start = room({ seats: [mineSeat("s1", "p1"), friendSeat("s2", "p2", "Ava", { away: true })] });
    const after = room({
      role: "host",
      seats: [mineSeat("s1", "p1"), friendSeat("s2", "p2", "Ava", { away: true, takenOver: true })],
    });
    const { finished } = run([{ ...start, role: "host" }, after, { ...after, gameOver: true }]);
    expect(finished?.tookOver).toEqual([{ player: "p2", reason: "away" }]);
    expect(finished?.mySeats).toEqual(["p1", "p2"]);
    expect(finished?.role).toBe("host");
  });

  test("taking up a vacant seat is a left takeover, and the seat is mine at the end", () => {
    const vacant = room({ seats: [mineSeat("s1", "p1"), seat("s2", "p2")] });
    const taken = room({ seats: [mineSeat("s1", "p1"), mineSeat("s2", "p2")] });
    const { finished } = run([vacant, taken, { ...taken, gameOver: true }]);
    expect(finished?.tookOver).toEqual([{ player: "p2", reason: "left" }]);
    expect(finished?.mySeats).toEqual(["p1", "p2"]);
  });

  test("a seat I held from the start is not a takeover; one I gave up is not mine at the end", () => {
    const start = room();
    const gaveUp = room({ seats: [seat("s1", "p1"), friendSeat("s2", "p2", "Ava"), mineSeat("s3", "p3")] });
    const { finished } = run([start, gaveUp, { ...gaveUp, gameOver: true }]);
    expect(finished?.tookOver).toEqual([]);
    expect(finished?.mySeats).toEqual(["p3"]);
  });

  test("strict and cheats stick once seen", () => {
    const strict = room({ settings: { playMode: "strict", cheats: false } as unknown as RoomState["settings"] });
    const cheated = room({ settings: { playMode: "host", cheats: true } as unknown as RoomState["settings"] });
    const { finished } = run([strict, cheated, { ...room(), gameOver: true }]);
    expect(finished?.strict).toBe(true);
    expect(finished?.cheats).toBe(true);
  });

  test("Epic records my table's group and pod size, and only my table's friends", () => {
    const epic = {
      myTable: "t1",
      tables: [
        { id: "t1", pod: "pod", seats: ["s1", "s2"] },
        { id: "t2", pod: "pod", seats: ["s3"] },
      ],
      pods: [{ id: "pod", name: "Pod", tables: ["t1", "t2"] }],
    } as unknown as RoomState["epic"];
    const start = room({
      mode: "epic",
      epic,
      seats: [mineSeat("s1", "p1"), friendSeat("s2", "p2", "Ava"), friendSeat("s3", "p1", "Far")],
    });
    const { finished } = run([start, { ...start, gameOver: true }]);
    expect(finished?.mode).toBe("epic");
    expect(finished?.epic).toEqual({ groupId: "t1", tables: 2 });
    expect(finished?.friends).toEqual(["Ava"]);
    expect(finished?.mySeats).toEqual(["p1"]);
  });

  test("Competitive records my team", () => {
    const start = room({
      mode: "competitive",
      competitive: { myTeam: "resistance" } as unknown as RoomState["competitive"],
    });
    const { finished } = run([start, { ...start, gameOver: true }]);
    expect(finished?.mode).toBe("competitive");
    expect(finished?.competitive).toEqual({ team: "resistance", side: "resistance" });
  });

  test("leaving the room or returning to the lobby drops the game without a record", () => {
    expect(run([room(), NO_ROOM])).toEqual({ tracker: null, finished: null });
    expect(run([room(), room({ started: false })])).toEqual({ tracker: null, finished: null });
  });
});

describe("a device that runs the game", () => {
  const epicTable = (hostsTable: string | null) =>
    ({
      organizer: false,
      hostsTable,
      myTable: "t1",
      tables: [{ id: "t1", pod: "pod", seats: ["s1", "s2"] }],
      pods: [{ id: "pod", name: "Pod", tables: ["t1"] }],
    }) as unknown as RoomState["epic"];

  test("a non-organizer Epic table host is recorded as the host, with its takeovers", () => {
    const start = room({
      mode: "epic",
      epic: epicTable("t1"),
      seats: [mineSeat("s1", "p1"), friendSeat("s2", "p2", "Ava", { away: true })],
    });
    const after = room({
      mode: "epic",
      epic: epicTable("t1"),
      seats: [mineSeat("s1", "p1"), friendSeat("s2", "p2", "Ava", { away: true, takenOver: true })],
    });
    const { finished } = run([start, after, { ...after, gameOver: true }]);
    expect(finished?.role).toBe("host");
    expect(finished?.tookOver).toEqual([{ player: "p2", reason: "away" }]);
    expect(finished?.mySeats).toEqual(["p1", "p2"]);
  });

  test("an Epic guest who does not host a table stays a guest", () => {
    const start = room({ mode: "epic", epic: epicTable(null) });
    expect(run([start, { ...start, gameOver: true }]).finished?.role).toBe("guest");
  });

  test("the host's record is offered as soon as the game starts, and again as it changes", () => {
    const host = room({ role: "host" });
    const first = trackRoomState(null, host);
    expect(first.progress?.role).toBe("host");
    expect(first.progress?.mySeats).toEqual(["p1"]);
    const next = trackRoomState(
      first.tracker,
      room({ role: "host", seats: [mineSeat("s1", "p1"), mineSeat("s2", "p2")] }),
    );
    expect(next.progress?.mySeats).toEqual(["p1", "p2"]);
    expect(trackRoomState(null, room()).progress).toBeNull();
  });
});

describe("game identity (the table's admission id)", () => {
  const withGid = (over: Partial<RoomState> = {}) => room({ tableId: "main", gid: "g-1", ...over });

  test("the key is room, table and gid, with the revision only as a stand-in until the gid is known", () => {
    expect(run([withGid(), withGid({ gameOver: true })]).finished?.gameKey).toBe("room-1:main:g-1");
    expect(run([room(), room({ gameOver: true })]).finished?.gameKey).toBe("room-1:7");
  });

  test("a gid that arrives mid-game replaces the stand-in key", () => {
    const { finished } = run([room(), withGid({ rev: 9 }), withGid({ rev: 9, gameOver: true })]);
    expect(finished?.gameKey).toBe("room-1:main:g-1");
  });

  test("a late join or reload after a lobby change keys the same game as the host", () => {
    const hostSide = run([withGid({ rev: 7 }), withGid({ rev: 7, gameOver: true })]).finished;
    const lateGuest = run([withGid({ rev: 12 }), withGid({ rev: 12, gameOver: true })]).finished;
    expect(lateGuest?.gameKey).toBe(hostSide?.gameKey);
  });

  test("a rematch (a new gid) is another game", () => {
    const first = run([withGid(), withGid({ gameOver: true })]).finished;
    const rematch = run([withGid({ gid: "g-2" }), withGid({ gid: "g-2", gameOver: true })]).finished;
    expect(rematch?.gameKey).not.toBe(first?.gameKey);
  });

  test("a different admitted game in the same room, with no end between, starts fresh", () => {
    const old = withGid({
      role: "host",
      seats: [mineSeat("s1", "p1")],
      settings: { playMode: "strict", cheats: true } as never,
    });
    const fresh = withGid({ role: "host", gid: "g-2", seats: [mineSeat("s1", "p1")] });
    let tracker = trackRoomState(null, old).tracker;
    tracker = trackChatSent(tracker);
    const step = trackRoomState(tracker, fresh);
    expect(step.finished).toBeNull();
    expect(step.progress).toMatchObject({
      gameKey: "room-1:main:g-2",
      chatSent: 0,
      strict: false,
      cheats: false,
      friends: [],
    });
    const end = trackRoomState(step.tracker, { ...fresh, gameOver: true });
    expect(end.finished).toMatchObject({ gameKey: "room-1:main:g-2", chatSent: 0, strict: false, cheats: false });
  });

  test("following another table of the room is another game", () => {
    const first = trackRoomState(null, withGid({ tableId: "t1", gid: "ga" })).tracker;
    const step = trackRoomState(trackChatSent(first), withGid({ tableId: "t2", gid: "ga" }));
    expect(step.tracker?.chatSent).toBe(0);
    expect(step.tracker?.table).toBe("t2");
  });

  test("two Epic tables at the same room revision with the same seat ids do not collapse", () => {
    const at = (table: string, gid: string) => withGid({ tableId: table, gid });
    const one = run([at("t1", "ga"), { ...at("t1", "ga"), gameOver: true }]).finished;
    const two = run([at("t2", "gb"), { ...at("t2", "gb"), gameOver: true }]).finished;
    expect(one?.gameKey).not.toBe(two?.gameKey);
  });
});

describe("takeover history across a reload", () => {
  const host = (over: Partial<RoomState> = {}) => room({ role: "host", tableId: "main", gid: "g-1", ...over });
  const away = [mineSeat("s1", "p1"), friendSeat("s2", "p2", "Ava", { away: true })];
  const taken = [mineSeat("s1", "p1"), friendSeat("s2", "p2", "Ava", { away: true, takenOver: true })];
  const back = [mineSeat("s1", "p1"), friendSeat("s2", "p2", "Ava")];

  test("takeover, handoff, reload, finish keeps the seat and the takeover credit", () => {
    // Before the reload: I took p2 over (its holder was away), then the holder took it back.
    const before = run([host({ seats: away }), host({ seats: taken }), host({ seats: back })]);
    const saved = recordOfTracker(before.tracker!);
    expect(saved.tookOver).toEqual([{ player: "p2", reason: "away" }]);
    // After the reload the tracker starts empty and sees only the handed-back state.
    const after = run([host({ seats: back }), host({ seats: back, gameOver: true })]).finished!;
    expect(after.tookOver).toEqual([]);
    expect(after.mySeats).toEqual(["p1"]);
    const merged = mergeRoomPlay({ ...saved, chatSent: 2 }, after);
    expect(merged.tookOver).toEqual([{ player: "p2", reason: "away" }]);
    expect(merged.mySeats).toEqual(["p1", "p2"]);
    expect(merged.chatSent).toBe(2);
  });

  test("a record of another game (a rematch) is not carried in", () => {
    const record = run([host(), host({ gameOver: true })]).finished!;
    const old = {
      ...record,
      gameKey: "room-1:main:g-0",
      mySeats: ["p1", "p2"],
      tookOver: [{ player: "p2", reason: "left" }],
    };
    expect(mergeRoomPlay(old as never, record)).toEqual(record);
  });
});

function recordOfTracker(tracker: RoomPlayTracker) {
  const step = trackRoomState(tracker, room({ role: "host", tableId: "main", gid: "g-1", gameOver: true }));
  return step.finished!;
}

describe("hand-over bookkeeping across a reload and the session swap (host-migration 2.13)", () => {
  const host = (over: Partial<RoomState> = {}) => room({ role: "host", ...over });
  const blip = [
    room({ role: "none", roomId: null, started: false }),
    room({ role: "guest", started: false }),
    room({ role: "guest", started: true }),
  ];

  test("a demoted host that reloads keeps its stretch and is denied at 10%", () => {
    let t = trackRoomState(null, host()).tracker;
    t = trackHostChange(trackLogCount(t, 100), { to: "guest", atCount: 100 });
    const saved = recordOf(t!)!;
    expect(saved).toMatchObject({ role: "guest", handedOverTo: { atCount: 100 } });
    // Reload at 120: a new tracker, seeded from the persisted record.
    let after = trackRoomState(null, room({ role: "guest" }), saved).tracker;
    after = trackLogCount(after, 120);
    after = trackLogCount(after, 1000);
    const end = trackRoomState(after, room({ role: "guest", gameOver: true }), saved).finished!;
    expect(end.hosted).toMatchObject({ commands: 100, total: 1000 });
    expect(hostedAQuarter(end)).toBe(false);
  });

  test("a successor that reloads keeps hosting and is credited", () => {
    let t = trackRoomState(null, room({ role: "guest" })).tracker;
    t = trackHostChange(trackLogCount(t, 300), { to: "host", atCount: 300, from: "old" });
    const saved = recordOf(trackLogCount(t, 310)!)!;
    expect(saved.hosted).toMatchObject({ commands: 10, stretches: [[300, null]] });
    let after = trackRoomState(null, host(), saved).tracker;
    after = trackLogCount(after, 1000);
    const end = trackRoomState(after, host({ gameOver: true }), saved).finished!;
    expect(end).toMatchObject({ role: "host", handedOver: { from: "old", atCount: 300 } });
    expect(end.hosted).toMatchObject({ commands: 700, total: 1000 });
    expect(hostedAQuarter(end)).toBe(true);
  });

  test("handed away and back: the save is the active host's again, after a reload too, and not stale", () => {
    let t = trackRoomState(null, host()).tracker;
    t = trackHostChange(trackLogCount(t, 100), { to: "guest", atCount: 100 });
    const away = recordOf(t!)!;
    expect(away.handedOverTo).toEqual({ atCount: 100 });
    t = trackHostChange(trackLogCount(t, 200), { to: "host", atCount: 200, from: "b" });
    const back = recordOf(trackLogCount(t, 210)!)!;
    expect(back).toMatchObject({
      role: "host",
      hosted: {
        stretches: [
          [0, 100],
          [200, null],
        ],
      },
    });
    expect(back.handedOverTo).toBeUndefined();
    // Merged over the earlier save that still says handed away: the host's record wins.
    expect(mergeRoomPlay(away, back).handedOverTo).toBeUndefined();
    // Reloaded as host from a record that (from an older build) still carries the hand-away: it is dropped.
    const reloaded = trackRoomState(null, host(), { ...back, handedOverTo: { atCount: 100 } }).tracker;
    expect(recordOf(trackLogCount(reloaded, 220)!)!.handedOverTo).toBeUndefined();
    expect(staleHostRowIds([{ id: "r1", status: "active", roomPlay: mergeRoomPlay(away, back) }]).size).toBe(0);
  });

  test("a record of another game seeds nothing", () => {
    const other = {
      ...recordOf(trackHostChange(trackRoomState(null, host()).tracker, { to: "guest", atCount: 5 })!)!,
      gameKey: "x:y",
    };
    expect(trackRoomState(null, host(), other).tracker!.handover).toBeUndefined();
  });

  test("host-changed, the swap's blip, then game over: one finished row per device, merged once", () => {
    // The old host.
    let a = trackRoomState(null, host()).tracker;
    const stale = progressOf(a!)!;
    a = trackHostChange(trackLogCount(a, 300), { to: "guest", atCount: 300 });
    // The successor.
    let b = trackRoomState(null, room({ role: "guest" })).tracker;
    b = trackHostChange(trackLogCount(b, 300), { to: "host", atCount: 300, from: "a" });
    for (const state of blip) {
      a = trackRoomState(a, state).tracker;
      b = trackRoomState(b, state).tracker;
    }
    expect(a?.handover).toBeDefined();
    expect(b?.handover).toBeDefined();
    a = trackLogCount(a, 1000);
    b = trackLogCount(b, 1000);
    const oldHost = trackRoomState(a, room({ role: "guest", gameOver: true })).finished!;
    const successor = trackRoomState(b, host({ gameOver: true })).finished!;
    expect(oldHost).toMatchObject({ role: "guest", handedOverTo: { atCount: 300 } });
    expect(successor).toMatchObject({ role: "host", handedOver: { atCount: 300 } });
    expect(oldHost.gameKey).toBe(successor.gameKey);
    expect(oldHost.gameKey).toBe(stale.gameKey);

    const row = (roomPlay: RoomPlayRecord, status: string) => ({ roomPlay, status, updatedAt: 1 });
    // The old host's device: its stale active host row beside its finished guest row.
    const mine = mergeRoomGames([row(stale, "active"), row(oldHost, "won")]);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ status: "won", roomPlay: { role: "guest" } });
    // An account holding all three rows still sees one finished game.
    const all = mergeRoomGames([row(stale, "active"), row(oldHost, "won"), row(successor, "won")]);
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ status: "won", roomPlay: { role: "host" } });
  });
});

describe("the player's own seat moving between their devices (#886)", () => {
  const phoneHas = room({
    seats: [friendSeat("s1", "p1", "Ann", { holderConnected: false }), friendSeat("s2", "p2", "Ava")],
  });
  const here = (over: Partial<RoomState["seatMove"]> = {}) =>
    room({ seatMove: { ...NO_ROOM.seatMove, arrived: ["s1"], ...over } });

  test("takes nobody over, and the player is not their own friend", () => {
    const { finished } = run([phoneHas, here(), { ...here(), gameOver: true }]);
    expect(finished).toMatchObject({ mySeats: ["p1"], tookOver: [], friends: ["Ava"] });
  });

  test("leaves no record on the device it left, even for a hero taken over before", () => {
    const vacant = room({ seats: [seat("s1", "p1"), friendSeat("s2", "p2", "Ava")] });
    const gone = room({
      seats: [friendSeat("s1", "p1", "Ann"), friendSeat("s2", "p2", "Ava")],
      seatMove: { ...NO_ROOM.seatMove, moved: { seats: ["s1"] } },
    });
    expect(run([vacant, room(), { ...room(), gameOver: true }]).finished?.tookOver).toHaveLength(1);
    expect(run([vacant, room(), gone, { ...gone, gameOver: true }]).finished).toBeNull();
  });
});

/**
 * A page reload in the middle of a room game (#1670): the room says `welcome` first, which already shows the game
 * running, and the lobby after it. The states are the room model's own, one after each message.
 */
describe("a device that reloads mid-game", () => {
  const OLGA = { id: "olga", role: "host", name: "Olga", organizer: true };
  const EPIC_TABLES = [
    { id: "t1", name: "North", pod: "a" },
    { id: "t2", name: "South", pod: "a" },
  ];
  const EPIC_SEATS = [
    { id: "s1", table: "t1", player: "p1", holder: "theo" },
    { id: "s2", table: "t2", player: "p1", holder: "ben" },
  ];

  interface Reload {
    /** The tracker the device already has (a host the room demoted as it reloaded). */
    readonly tracker?: RoomPlayTracker | null;
    /** The game is over by the time of the reload. */
    readonly ended?: boolean;
    /** The table this device plays at, which the session follows once the lobby has named it. */
    readonly table?: "t1" | "t2";
    /** What the room says after the lobby. */
    readonly then?: readonly object[];
  }

  function reload(
    me: object,
    others: readonly object[],
    role: "host" | "guest",
    lobby: object,
    { tracker = null, ended = false, table = "t1", then = [] }: Reload = {},
  ) {
    const model = new RoomModel({
      role,
      name: "Me",
      build: { appVersion: "1", contentVersion: "1" },
      linkBase: "https://example.test/",
      roomId: "room-1",
    });
    let step = trackRoomState(tracker, model.state());
    const progress: (RoomPlayRecord | null)[] = [];
    const say = (message: object): void => {
      model.onMessage({ v: 1, ...message } as unknown as ServerMessage);
      if ("kind" in message && message.kind === "lobby") model.setView(table);
      step = trackRoomState(step.tracker, model.state());
      progress.push(step.progress);
    };
    say({
      ch: "room",
      kind: "welcome",
      you: me,
      caps: ["seats", "play", "tables"],
      participants: [me, ...others],
      tables: ["t1", "t2"].map((id) => ({
        id,
        hostConnected: true,
        commands: 12,
        ended,
        hasHeader: true,
        gid: `g-${id}`,
      })),
    });
    say({ ch: "room", kind: "lobby", code: "K7M2PQ", rev: 9, ...lobby });
    for (const message of then) say(message);
    if (!ended) say({ ch: "game", kind: "end", table });
    return { progress, finished: step.finished };
  }

  test("an Epic table host who is not the organizer is the host of an Epic game", () => {
    const theo = { id: "theo", role: "host", name: "Theo", table: "t1" };
    const { progress, finished } = reload(theo, [OLGA], "guest", {
      settings: { mode: "epic", playMode: "host" },
      tables: EPIC_TABLES,
      pods: [{ id: "a", name: "Pod A" }],
      seats: EPIC_SEATS,
    });
    expect(finished).toMatchObject({ role: "host", mode: "epic", mySeats: ["p1"], epic: { groupId: "t1", tables: 2 } });
    // Nothing is written to the save before the lobby has said what the game is.
    expect(progress[0]).toBeNull();
    expect(progress[1]).toMatchObject({ role: "host", mode: "epic" });
  });

  test("an Epic organizer who hosts no table and watches one has no record", () => {
    const { progress, finished } = reload(OLGA, [], "host", {
      settings: { mode: "epic", playMode: "host" },
      tables: EPIC_TABLES,
      pods: [{ id: "a", name: "Pod A" }],
      seats: EPIC_SEATS,
    });
    expect(finished).toBeNull();
    expect(progress).toEqual([null, null, null]);
  });

  test("an Epic organizer who hosts the first table keeps the Epic mode", () => {
    const { finished } = reload({ ...OLGA, table: "t1" }, [], "host", {
      settings: { mode: "epic", playMode: "host" },
      tables: EPIC_TABLES,
      pods: [{ id: "a", name: "Pod A" }],
      seats: [{ ...EPIC_SEATS[0], holder: "olga" }, EPIC_SEATS[1]],
    });
    expect(finished).toMatchObject({ role: "host", mode: "epic", mySeats: ["p1"] });
  });

  test.each([
    ["in order", { position: { nextNodeId: "crossbones" } }],
    ["by choice", { position: { nextNodeId: null }, attempt: { nodeId: "crossbones" } }],
  ])("a guest keeps the run and the issue, whose copy comes after the lobby, in a run played %s", (_, run) => {
    const lobby = {
      settings: { mode: "standard", playMode: "host", campaign: { runId: "run-1" } },
      seats: [{ id: "s1", player: "p1", holder: "ben" }],
    };
    const record = JSON.stringify(run);
    const { finished } = reload({ id: "ben", role: "watcher", name: "Ben" }, [OLGA], "guest", lobby, {
      then: [{ ch: "room", kind: "campaign-copy", runId: "run-1", rev: 1, record }],
    });
    expect(finished).toMatchObject({ role: "guest", campaign: { runId: "run-1", nodeId: "crossbones" } });
  });

  test("a guest whose connection dropped into the room's next game records that game's settings, not the last one's", () => {
    const model = new RoomModel({
      role: "guest",
      name: "Ben",
      build: { appVersion: "1", contentVersion: "1" },
      linkBase: "https://example.test/",
      roomId: "room-1",
    });
    let step = trackRoomState(null, model.state());
    const say = (message: object): void => {
      model.onMessage({ v: 1, ...message } as unknown as ServerMessage);
      step = trackRoomState(step.tracker, model.state());
    };
    const join = (gid: string, settings: object): void => {
      const ben = { id: "ben", role: "watcher", name: "Ben" };
      const table = { id: "t1", hostConnected: true, commands: 12, ended: false, hasHeader: true, gid };
      say({
        ch: "room",
        kind: "welcome",
        you: ben,
        caps: ["seats", "play"],
        participants: [ben, OLGA],
        tables: [table],
      });
      const seats = [{ id: "s1", player: "p1", holder: "ben" }];
      say({ ch: "room", kind: "lobby", code: "K7M2PQ", settings: { mode: "standard", ...settings }, seats });
    };
    join("g-1", { playMode: "strict", cheats: true });
    expect(step.tracker).toMatchObject({ gid: "g-1", strict: true, cheats: true });
    model.dropped();
    step = trackRoomState(step.tracker, model.state());
    join("g-2", { playMode: "host", campaign: { runId: "run-1" } });
    say({ ch: "game", kind: "end", table: "t1" });
    expect(step.finished).toMatchObject({ gid: "g-2", strict: false, campaign: { runId: "run-1" } });
    expect(step.finished?.cheats ?? false).toBe(false);
  });

  test("a host keeps why it took a seat over: its player had left, and nobody holds it", () => {
    const { finished } = reload(OLGA, [], "host", {
      settings: { mode: "standard", playMode: "host" },
      seats: [
        { id: "s1", player: "p1", holder: "olga" },
        { id: "s2", player: "p2", takenOver: true },
      ],
    });
    const left = [{ player: "p2", reason: "left" }];
    expect(finished).toMatchObject({ mySeats: ["p1", "p2"], tookOver: left });
    // What the run before the reload saw wins over what this one found: the holder may have come and gone since.
    const saved = { ...finished!, tookOver: [{ player: "p2" as never, reason: "away" as const }] };
    expect(mergeRoomPlay(saved, finished!).tookOver).toEqual(saved.tookOver);
  });

  test("a guest of a Competitive room keeps the Competitive mode", () => {
    const { finished } = reload({ id: "ben", role: "watcher", name: "Ben" }, [OLGA], "guest", {
      settings: { mode: "competitive", playMode: "host" },
      seats: [{ id: "s1", player: "p1", holder: "ben", team: "registration" }],
    });
    expect(finished).toMatchObject({ role: "guest", mode: "competitive", competitive: { team: "registration" } });
  });

  test.each([
    ["t1", false],
    ["t1", true],
    ["t2", false],
    ["t2", true],
  ] as const)("a demoted Epic host at %s gets its guest row (game already over: %s)", (table, ended) => {
    // The welcome demotes the old host session before any lobby: the hosted stretch is all that is known.
    const before = room({ role: "host", settings: null, seats: [], tableId: "t1", rev: 0 });
    const tracker = trackDemotedWithoutGame(before, 12);
    const lobby = {
      settings: { mode: "epic", playMode: "host" },
      tables: EPIC_TABLES,
      pods: [{ id: "a", name: "Pod A" }],
      seats: EPIC_SEATS.map((seat) => (seat.table === table ? { ...seat, holder: "me" } : seat)),
    };
    const me = { id: "me", role: "watcher", name: "Me" };
    const then = ended ? [] : [{ ch: "room", kind: "roster", participants: [me, OLGA], watchers: 0 }];
    const { finished } = reload(me, [OLGA], "guest", lobby, { tracker, ended, table, then });
    expect(finished).toMatchObject({
      role: "guest",
      mode: "epic",
      mySeats: ["p1"],
      epic: { groupId: table },
      handedOverTo: { atCount: 12 },
    });
  });
});
