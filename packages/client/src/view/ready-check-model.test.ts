import { describe, expect, it } from "vitest";
import {
  NO_ROOM,
  type ReadyCheckState,
  type RoomParticipant,
  type RoomSeat,
  type RoomState,
} from "../live/room-state.js";
import { READY_CHECK_LINGER_MS, mayAskReadyCheck, readyCheckView } from "./ready-check-model.js";

const person = (id: string, over: Partial<RoomParticipant> = {}): RoomParticipant => ({
  id,
  name: id.toUpperCase(),
  role: "watcher",
  me: false,
  buildMatches: true,
  seats: [],
  readyCheck: true,
  ...over,
});
const seat = (id: string, holder: string | null, over: Partial<RoomSeat> = {}): RoomSeat =>
  ({ id, holder, holderName: holder?.toUpperCase() ?? null, ...over }) as RoomSeat;
const check = (over: Partial<ReadyCheckState> = {}): ReadyCheckState => ({
  id: 1,
  durationMs: 30_000,
  leftMs: 30_000,
  answers: {},
  ...over,
});

/** A table: me (host `h` by default) and guests `a`, `b`, each holding one seat. */
const room = (over: Partial<RoomState> = {}, got: ReadyCheckState | null = check(), at = 1000): RoomState => ({
  ...NO_ROOM,
  role: "host",
  connection: "connected",
  readyCheckOffered: true,
  participants: [person("h", { role: "host", me: true }), person("a"), person("b")],
  seats: [seat("s1", "h"), seat("s2", "a"), seat("s3", "b"), seat("s4", null)],
  readyCheck: got ? { check: got, receivedAt: at } : null,
  ...over,
});

describe("who may ask", () => {
  it("is the host of a room that offers it, with someone else seated", () => {
    expect(mayAskReadyCheck(room())).toBe(true);
  });
  it("is nobody when the room does not offer it, or the host sits alone", () => {
    expect(mayAskReadyCheck(room({ readyCheckOffered: false }))).toBe(false);
    expect(mayAskReadyCheck(room({ seats: [seat("s1", "h"), seat("s2", null)] }))).toBe(false);
  });
  it("is nobody when everyone else left their seat mid-game", () => {
    expect(mayAskReadyCheck(room({ seats: [seat("s1", "h"), { ...seat("s2", "a"), left: true }] }))).toBe(false);
  });
  it("is not a guest or a watch-only viewer, and not while disconnected", () => {
    const guest = room({ participants: [person("h", { role: "host" }), person("a", { me: true })] });
    expect(mayAskReadyCheck(guest)).toBe(false);
    expect(mayAskReadyCheck(room({ connection: "reconnecting" }))).toBe(false);
    expect(mayAskReadyCheck(room({ participants: [person("a", { me: true, watchOnly: true })] }))).toBe(false);
  });
  it("is the organizer only in an Epic room, not a table host", () => {
    const epic = (organizer: boolean) =>
      room({
        mode: "epic",
        participants: [
          person("h", { role: "host", me: true, ...(organizer ? { organizer: true as const } : {}) }),
          person("a"),
        ],
      });
    expect(mayAskReadyCheck(epic(true))).toBe(true);
    expect(mayAskReadyCheck(epic(false))).toBe(false);
  });
});

describe("the running check", () => {
  it("is null without a check or without the capability", () => {
    expect(readyCheckView(room({}, null), 1000)).toBeNull();
    expect(readyCheckView(room({ readyCheckOffered: false }), 1000)).toBeNull();
  });

  it("counts down from what the room said and when it arrived", () => {
    const at = room({}, check({ leftMs: 12_000 }), 5000);
    expect(readyCheckView(at, 5000)).toMatchObject({ running: true, ended: null, secondsLeft: 12 });
    expect(readyCheckView(at, 6500)?.secondsLeft).toBe(11);
    expect(readyCheckView(at, 4000)?.secondsLeft).toBe(12);
  });

  it("reads as ended by timeout on this device before the room says so", () => {
    const view = readyCheckView(room({}, check({ leftMs: 2000 }), 0), 2000);
    expect(view).toMatchObject({ running: false, ended: "timeout", secondsLeft: 0 });
    // a waiting person has no answer once time ran out
    expect(view?.people.map((p) => p.status)).toEqual(["ready", "no-answer", "no-answer"]);
  });

  it("uses a newer message after a reconnect with less time left", () => {
    const first = room({}, check({ leftMs: 20_000 }), 0);
    const again = { ...first, readyCheck: { check: check({ leftMs: 8000 }), receivedAt: 15_000 } };
    expect(readyCheckView(first, 15_000)?.secondsLeft).toBe(5);
    expect(readyCheckView(again, 15_000)?.secondsLeft).toBe(8);
  });

  it("lets an ended check go after the linger, from the room's word or this device's own timeout", () => {
    const ended = room({}, check({ leftMs: 0, ended: "all-ready", answers: { s2: "ready", s3: "ready" } }), 1000);
    expect(readyCheckView(ended, 1000 + READY_CHECK_LINGER_MS)).not.toBeNull();
    expect(readyCheckView(ended, 1001 + READY_CHECK_LINGER_MS)).toBeNull();
    const timedOut = room({}, check({ leftMs: 2000 }), 0);
    expect(readyCheckView(timedOut, 2000 + READY_CHECK_LINGER_MS)?.ended).toBe("timeout");
    expect(readyCheckView(timedOut, 2001 + READY_CHECK_LINGER_MS)).toBeNull();
  });

  it("keeps the room's own end and reads zero seconds", () => {
    const view = readyCheckView(room({}, check({ leftMs: 0, ended: "cancelled" })), 1000);
    expect(view).toMatchObject({ running: false, ended: "cancelled", secondsLeft: 0 });
    expect(view?.mine.mayAnswer).toBe(false);
  });
});

describe("the people and counts", () => {
  it("counts the asker as ready: 1 of 3 at the start", () => {
    const view = readyCheckView(room(), 1000)!;
    expect(view.askedCount).toBe(3);
    expect(view.readyCount).toBe(1);
    expect(view.people.map((p) => p.status)).toEqual(["ready", "waiting", "waiting"]);
    expect(view.allReady).toBe(false);
  });

  it("shows answers, 2 of 3 with one Not yet, and all ready when everyone is", () => {
    const some = readyCheckView(room({}, check({ answers: { s2: "ready", s3: "not-yet" } })), 1000)!;
    expect(some.readyCount).toBe(2);
    expect(some.people.map((p) => p.status)).toEqual(["ready", "ready", "not-yet"]);
    const all = readyCheckView(room({}, check({ answers: { s2: "ready", s3: "ready" } })), 1000)!;
    expect([all.readyCount, all.askedCount, all.allReady]).toEqual([3, 3, true]);
  });

  it("asks a person with two seats once and keeps them in seat order", () => {
    const two = room(
      { seats: [seat("s1", "h"), seat("s2", "a"), seat("s3", "a"), seat("s4", "b")] },
      check({ answers: { s3: "ready" } }),
    );
    const view = readyCheckView(two, 1000)!;
    expect(view.askedCount).toBe(3);
    expect(view.people[1]).toMatchObject({ holder: "a", seats: ["s2", "s3"], status: "ready" });
  });

  it("marks someone away who is not in the roster, and an older build as unable to answer", () => {
    const view = readyCheckView(
      room({
        participants: [person("h", { role: "host", me: true }), person("b", { readyCheck: undefined } as never)],
      }),
      1000,
    )!;
    expect(view.people.map((p) => p.status)).toEqual(["ready", "away", "cannot-answer"]);
  });

  it("never asks a spectator or an empty seat", () => {
    const view = readyCheckView(room({ participants: [...room().participants, person("w")] }), 1000)!;
    expect(view.people.map((p) => p.holder)).toEqual(["h", "a", "b"]);
  });

  it("names the Epic organizer as the asker, not a table host", () => {
    const epic = room({
      mode: "epic",
      participants: [
        person("h", { role: "host", me: true }),
        person("a", { role: "host", organizer: true }),
        person("b"),
      ],
    });
    expect(readyCheckView(epic, 1000)!.people.map((p) => [p.holder, p.asker, p.status])).toEqual([
      ["h", false, "waiting"],
      ["a", true, "ready"],
      ["b", false, "waiting"],
    ]);
  });
});

describe("this device's own part", () => {
  const as = (me: string, answers: ReadyCheckState["answers"] = {}, over: Partial<RoomState> = {}) =>
    room(
      {
        participants: [
          person("h", { role: "host", me: me === "h" }),
          person("a", { me: me === "a" }),
          person("b", { me: me === "b" }),
          person("w", { me: me === "w" }),
        ],
        ...over,
      },
      check({ answers }),
    );

  it("lets a guest answer, and shows their current answer", () => {
    expect(readyCheckView(as("a"), 1000)!.mine).toEqual({
      asked: true,
      asker: false,
      answer: null,
      status: "waiting",
      mayAnswer: true,
    });
    expect(readyCheckView(as("a", { s2: "not-yet" }), 1000)!.mine).toMatchObject({
      answer: "not-yet",
      status: "not-yet",
    });
  });

  it("takes Not yet over Ready across a person's seats", () => {
    const seats = [seat("s1", "h"), seat("s2", "a"), seat("s3", "a")];
    const view = readyCheckView(as("a", { s2: "ready", s3: "not-yet" }, { seats }), 1000)!;
    expect(view.mine.answer).toBe("not-yet");
  });

  it("makes the host the asker, who answers nothing", () => {
    expect(readyCheckView(as("h"), 1000)!.mine).toEqual({
      asked: true,
      asker: true,
      answer: null,
      status: "ready",
      mayAnswer: false,
    });
  });

  it("keeps a host who holds no seat the asker, so they still see the result", () => {
    const unseated = room({ seats: [seat("s1", "a"), seat("s2", "b")] });
    expect(readyCheckView(unseated, 1000)!.mine).toMatchObject({ asked: false, asker: true, mayAnswer: false });
  });

  it("never asks a spectator, and not a watch-only viewer holding no seat", () => {
    expect(readyCheckView(as("w"), 1000)!.mine).toEqual({
      asked: false,
      asker: false,
      answer: null,
      status: null,
      mayAnswer: false,
    });
  });

  it("cannot answer once time runs out", () => {
    const view = readyCheckView(as("a"), 1000 + 31_000)!;
    expect(view.mine).toMatchObject({ asked: true, mayAnswer: false, status: "no-answer" });
  });
});
