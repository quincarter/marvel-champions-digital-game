import { describe, expect, it, vi } from "vitest";
import { FakeRoomAccess } from "./test-support/fake-room-access.js";
import { noRoomAccess } from "./room-access.js";
import { ROOM_TICKET_LIFETIME_MS } from "@mc/sync-worker/room-protocol";
import {
  busyWaitMs,
  DOOR_BUDGET_MS,
  DOOR_BUSY_JITTER_MS,
  DOOR_BUSY_RETRIES,
  DOOR_BUSY_WAIT_MAX_MS,
  DOOR_BUSY_WAIT_MIN_MS,
  DoorTicket,
  knockAtDoor,
  parseDoorAnswer,
  passDoor,
  TICKET_MARGIN_MS,
  type DoorAnswer,
} from "./room-door.js";

const TICKET = "1767225600000.abc_DEF-123";

describe("reading the door's answer (#1454)", () => {
  it("takes a well-formed ticket and its end", () => {
    expect(parseDoorAnswer(200, { ticket: TICKET, expiresAt: 1767225600000 })).toEqual({
      kind: "ticket",
      ticket: TICKET,
      expiresAt: 1767225600000,
    });
  });

  it("does not take a 200 whose ticket or end is not what the server promises", () => {
    for (const body of [
      null,
      "ticket",
      {},
      { ticket: TICKET },
      { expiresAt: 1 },
      { ticket: "not a ticket", expiresAt: 1 },
      { ticket: `1.${"a".repeat(100)}`, expiresAt: 1 },
      { ticket: TICKET, expiresAt: "soon" },
      { ticket: TICKET, expiresAt: Number.POSITIVE_INFINITY },
    ]) {
      expect(parseDoorAnswer(200, body)).toEqual({ kind: "unavailable" });
    }
  });

  it("reads a 401 wrong-password as a wrong password, and any other 401 as no answer", () => {
    expect(parseDoorAnswer(401, { reason: "wrong-password" })).toEqual({ kind: "wrong-password" });
    expect(parseDoorAnswer(401, null)).toEqual({ kind: "unavailable" });
  });

  it("reads the server's own password gate (401 password) and a block (403) as their own answers", () => {
    expect(parseDoorAnswer(401, { reason: "password" }, null, "tok")).toEqual({
      kind: "server-password",
      refused: "tok",
    });
    expect(parseDoorAnswer(401, { reason: "password" })).toEqual({ kind: "server-password", refused: null });
    expect(parseDoorAnswer(403, { reason: "blocked" })).toEqual({ kind: "blocked" });
    expect(parseDoorAnswer(403, { reason: "other" })).toEqual({ kind: "unavailable" });
  });

  it("asks again for a password the door cannot read at all (400)", () => {
    expect(parseDoorAnswer(400, { reason: "bad-request" })).toEqual({ kind: "wrong-password" });
  });

  it("tells this address's own spent tries from the room's, and reads the wait from the body, else the header", () => {
    expect(parseDoorAnswer(429, { reason: "rate-limited", retryAfterMs: 5000 })).toEqual({ kind: "rate-limited" });
    expect(parseDoorAnswer(429, { reason: "room-busy", retryAfterMs: 4000 }, "9")).toEqual({
      kind: "busy",
      retryAfterMs: 4000,
    });
    expect(parseDoorAnswer(429, { reason: "room-busy" }, "7")).toEqual({ kind: "busy", retryAfterMs: 7000 });
    expect(parseDoorAnswer(429, { reason: "room-busy" }, null)).toEqual({ kind: "busy", retryAfterMs: null });
    expect(parseDoorAnswer(429, { reason: "room-busy", retryAfterMs: -1 }, "junk")).toEqual({
      kind: "busy",
      retryAfterMs: null,
    });
    // A 429 from a proxy in front says nothing about the room.
    expect(parseDoorAnswer(429, null)).toEqual({ kind: "unavailable" });
  });

  it("maps no such room and a room with nothing to unlock to not-found, rooms off to disabled, the rest to unavailable", () => {
    expect(parseDoorAnswer(404, { reason: "not-found" })).toEqual({ kind: "not-found" });
    expect(parseDoorAnswer(409, { reason: "watch-only" })).toEqual({ kind: "not-found" });
    expect(parseDoorAnswer(503, { reason: "disabled" })).toEqual({ kind: "disabled" });
    expect(parseDoorAnswer(500, null)).toEqual({ kind: "unavailable" });
    expect(parseDoorAnswer(502, "<html>")).toEqual({ kind: "unavailable" });
  });
});

describe("knocking at the door (#1454)", () => {
  const respond = (status: number, body: unknown, headers?: Record<string, string>) => {
    const calls: { url: string; init: RequestInit }[] = [];
    const fetchFn = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(typeof body === "string" ? body : JSON.stringify(body), {
        status,
        ...(headers ? { headers } : {}),
      });
    }) as unknown as typeof fetch;
    return { fetchFn, calls };
  };

  it("posts the password as JSON to the room's door and reads the ticket", async () => {
    const { fetchFn, calls } = respond(200, { ticket: TICKET, expiresAt: 1767225600000 });
    const answer = await knockAtDoor(
      { fetch: fetchFn, access: noRoomAccess },
      "https://s.example",
      "abcdefghijkl",
      "p w",
    );
    expect(answer).toMatchObject({ kind: "ticket", ticket: TICKET });
    expect(calls[0]!.url).toBe("https://s.example/room/abcdefghijkl/door");
    expect(calls[0]!.init).toMatchObject({ method: "POST", redirect: "error", credentials: "omit" });
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ password: "p w" });
  });

  it("sends the server's own bearer token with it, as creating a room does", async () => {
    const { fetchFn, calls } = respond(200, { ticket: TICKET, expiresAt: 1 });
    const access = new FakeRoomAccess(new Map([["https://s.example", "server-token"]]));
    await knockAtDoor({ fetch: fetchFn, access }, "https://s.example", "abcdefghijkl", "x");
    expect((calls[0]!.init.headers as Record<string, string>).Authorization).toBe("Bearer server-token");
  });

  it("reads the Retry-After header of a busy answer", async () => {
    const { fetchFn } = respond(429, { reason: "room-busy" }, { "Retry-After": "3" });
    expect(await knockAtDoor({ fetch: fetchFn, access: noRoomAccess }, "https://s", "abcdefghijkl", "x")).toEqual({
      kind: "busy",
      retryAfterMs: 3000,
    });
  });

  it("is unavailable for a body that is not JSON, a network failure, and never throws", async () => {
    expect(
      await knockAtDoor(
        { fetch: respond(200, "<html>").fetchFn, access: noRoomAccess },
        "https://s",
        "abcdefghijkl",
        "x",
      ),
    ).toEqual({ kind: "unavailable" });
    const down = (async () => Promise.reject(new Error("down"))) as unknown as typeof fetch;
    expect(await knockAtDoor({ fetch: down, access: noRoomAccess }, "https://s", "abcdefghijkl", "x")).toEqual({
      kind: "unavailable",
    });
  });

  it("does not knock at an address that is not a room's", async () => {
    const { fetchFn, calls } = respond(200, {});
    expect(await knockAtDoor({ fetch: fetchFn, access: noRoomAccess }, "https://s", "../etc", "x")).toEqual({
      kind: "not-found",
    });
    expect(calls).toEqual([]);
  });
});

describe("waiting out a busy door (#1454)", () => {
  it("waits what the room asked, between a floor and a ceiling, plus jitter", () => {
    expect(busyWaitMs(4000, () => 0)).toBe(4000);
    expect(busyWaitMs(4000, () => 1)).toBe(4000 + DOOR_BUSY_JITTER_MS);
    expect(busyWaitMs(0, () => 0)).toBe(DOOR_BUSY_WAIT_MIN_MS);
    expect(busyWaitMs(10 * 60_000, () => 0)).toBe(DOOR_BUSY_WAIT_MAX_MS);
    expect(busyWaitMs(null, () => 0)).toBe(DOOR_BUSY_WAIT_MAX_MS);
  });

  const busy: DoorAnswer = { kind: "busy", retryAfterMs: 1000 };
  const ticket: DoorAnswer = { kind: "ticket", ticket: TICKET, expiresAt: 5 };
  const walk = (answers: DoorAnswer[], extra: Partial<Parameters<typeof passDoor>[0]> = {}) => {
    const queue = [...answers];
    const waits: number[] = [];
    const told: boolean[] = [];
    const knock = vi.fn(async () => queue.shift() ?? answers.at(-1)!);
    const run = () =>
      passDoor({
        knock,
        wait: async (ms) => void waits.push(ms),
        onBusy: (on) => told.push(on),
        random: () => 0,
        ...extra,
      });
    return { run, knock, waits, told };
  };

  it("ends at once on any answer but busy, never saying busy", async () => {
    for (const answer of [
      ticket,
      { kind: "wrong-password" },
      { kind: "rate-limited" },
      { kind: "not-found" },
    ] as const) {
      const { run, told, waits } = walk([answer]);
      const outcome = await run();
      expect(outcome.kind).toBe(answer.kind);
      expect(told).toEqual([]);
      expect(waits).toEqual([]);
    }
  });

  it("asks again after a busy answer and says busy while it waits, then not", async () => {
    const { run, knock, waits, told } = walk([busy, busy, ticket]);
    expect(await run()).toEqual(ticket);
    expect(knock).toHaveBeenCalledTimes(3);
    expect(waits).toEqual([1000, 1000]);
    expect(told).toEqual([true, true, false]);
  });

  it("gives up as a busy room after the retries it is allowed", async () => {
    const { run, knock, told } = walk([busy]);
    expect(await run()).toEqual({ kind: "room-busy" });
    expect(knock).toHaveBeenCalledTimes(DOOR_BUSY_RETRIES + 1);
    expect(told.at(-1)).toBe(false);
  });

  it("gives up when waiting once more would pass its budget, so it fits the opening's deadline", async () => {
    let clock = 0;
    const { run, knock } = walk([busy], { now: () => clock, wait: async () => void (clock += DOOR_BUDGET_MS - 500) });
    expect(await run()).toEqual({ kind: "room-busy" });
    // The first wait fits (it ends just inside the budget); the second would not.
    expect(knock).toHaveBeenCalledTimes(2);
  });

  it("stops quietly when whoever asked has gone, mid-knock or mid-wait", async () => {
    let alive = true;
    const first = walk([ticket], { alive: () => alive });
    alive = false;
    expect(await first.run()).toEqual({ kind: "cancelled" });

    alive = true;
    const second = walk([busy, ticket], {
      alive: () => alive,
      wait: async () => void (alive = false),
    });
    expect(await second.run()).toEqual({ kind: "cancelled" });
    expect(second.knock).toHaveBeenCalledTimes(1);
    expect(second.told).toEqual([true, false]);
  });
});

describe("the ticket a session holds (#1454)", () => {
  it("is sent while it has more than its margin left, and not after", () => {
    let now = 1000;
    const held = new DoorTicket(() => now);
    expect(held.current()).toBeNull();
    expect(held.held).toBe(false);
    held.hold("T");
    expect(held.held).toBe(true);
    expect(held.current()).toBe("T");
    now = 1000 + ROOM_TICKET_LIFETIME_MS - TICKET_MARGIN_MS - 1;
    expect(held.current()).toBe("T");
    now += 1;
    expect(held.current()).toBeNull();
    // A ticket that lapsed is still a held one: a refusal with it means the door is to be gone through again.
    expect(held.held).toBe(true);
    held.clear();
    expect(held.held).toBe(false);
  });

  it("counts its life on this device's clock, whatever the server's own clock said (fast or slow)", () => {
    // The server's `expiresAt` is not an input: a clock an hour fast or slow gets the same hour from receipt.
    for (const start of [1_000, 1_000 + 3_600_000, 1_000 - 3_000_000]) {
      let now = start;
      const held = new DoorTicket(() => now);
      held.hold("T");
      expect(held.current()).toBe("T");
      now = start + ROOM_TICKET_LIFETIME_MS - TICKET_MARGIN_MS - 1;
      expect(held.current()).toBe("T");
      now += 1;
      expect(held.current()).toBeNull();
    }
  });
});
