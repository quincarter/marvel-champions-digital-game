import { describe, expect, it, vi } from "vitest";
import type { BetweenSession } from "../campaign/between-session.js";
import type { BetweenHost, BetweenHostDeps } from "./campaign-between-host.js";
import { startBetweenHost, type BetweenOutgoing, type BetweenWireRequest } from "./campaign-between-host.js";
import { betweenKeyOf } from "./campaign-between.js";
import { choiceOf, recordOf } from "./campaign-between.fixtures.js";
import {
  betweenRosterOf,
  campaignSeatNumberOf,
  createBetweenRoomWiring,
  firstPlayerSeatOf,
  type RoomRosterView,
} from "./campaign-between-room.js";

const room = (over: Partial<RoomRosterView> = {}): RoomRosterView => ({
  me: { id: "host-1" },
  role: "host",
  participants: [
    { id: "host-1", role: "host" },
    { id: "g-1", role: "watcher" },
  ],
  seats: [
    { id: "h1", holder: "host-1", holderName: "Host", away: false },
    { id: "h2", holder: "g-1", holderName: "Guest", away: false },
    { id: "extra", holder: null, holderName: null, away: false },
  ],
  ...over,
});

describe("betweenRosterOf", () => {
  it("reads campaign seats from h<n>, with the holder, name and away flag", () => {
    expect(campaignSeatNumberOf("h3")).toBe(3);
    expect(campaignSeatNumberOf("p1")).toBeNull();
    expect(betweenRosterOf(room({ seats: [{ id: "h2", holder: "g-1", holderName: "G", away: true }] }))).toEqual({
      hostId: "host-1",
      seats: [{ seatNumber: 2, holder: "g-1", holderName: "G", away: true }],
    });
  });

  it("names the host from the participants when this device is a guest", () => {
    expect(betweenRosterOf(room({ role: "guest", me: { id: "g-1" } })).hostId).toBe("host-1");
  });
});

describe("createBetweenRoomWiring", () => {
  const fakeHost = (): BetweenHost & { stops: number; changes: number; republished: number } => {
    const host = {
      stops: 0,
      changes: 0,
      republished: 0,
      state: () => null,
      holdersChanged: () => void host.changes++,
      republish: () => void host.republished++,
      propose: vi.fn(),
      lock: vi.fn(),
      submitAsHost: vi.fn(),
      onChange: () => () => undefined,
      stop: () => void host.stops++,
    };
    return host as unknown as BetweenHost & { stops: number; changes: number; republished: number };
  };

  it("starts the driver with the live roster, exposes it, and stops it", () => {
    let current = room();
    const host = fakeHost();
    let seen: BetweenHostDeps | null = null;
    const wiring = createBetweenRoomWiring({
      start: (deps) => {
        seen = deps;
        return host;
      },
      room: () => current,
      deps: {
        service: {} as never,
        send: () => true,
        onRequest: () => () => {},
        judge: () => ({}) as never,
        now: () => 0,
        after: () => () => {},
      },
    });
    expect(wiring.current()).toBeNull();
    const stop = wiring.starter({ runId: "run" } as BetweenSession);
    expect(wiring.current()).toBe(host);
    expect(seen!.session.runId).toBe("run");
    current = room({ seats: [{ id: "h1", holder: null, holderName: null, away: false }] });
    expect(seen!.holders().seats).toEqual([{ seatNumber: 1, holder: null, holderName: null, away: false }]);
    stop();
    expect(host.stops).toBe(1);
    expect(wiring.current()).toBeNull();
  });

  it("republishes when the room's connection returns, not on every state", () => {
    const host = fakeHost();
    const wiring = createBetweenRoomWiring({
      start: () => host,
      room: () => room({ connection: "connected" }),
      deps: {
        service: {} as never,
        send: () => true,
        onRequest: () => () => {},
        judge: () => ({}) as never,
        now: () => 0,
        after: () => () => {},
      },
    });
    wiring.starter({ runId: "run" } as BetweenSession);
    wiring.roomChanged(room({ connection: "connected" }));
    expect(host.republished).toBe(0);
    wiring.roomChanged(room({ connection: "reconnecting" }));
    expect(host.republished).toBe(0);
    wiring.roomChanged(room({ connection: "connected" }));
    expect(host.republished).toBe(1);
  });

  it("tells the driver only when the roster it reads changed", () => {
    const host = fakeHost();
    const wiring = createBetweenRoomWiring({
      start: () => host,
      room: () => room(),
      deps: {
        service: {} as never,
        send: () => true,
        onRequest: () => () => {},
        judge: () => ({}) as never,
        now: () => 0,
        after: () => () => {},
      },
    });
    wiring.starter({ runId: "run" } as BetweenSession);
    wiring.roomChanged(room());
    expect(host.changes).toBe(0);
    wiring.roomChanged(room({ seats: [{ id: "h1", holder: "host-1", holderName: "Host", away: true }] }));
    expect(host.changes).toBe(1);
    wiring.roomChanged(room({ seats: [{ id: "h1", holder: "host-1", holderName: "Host", away: true }] }));
    expect(host.changes).toBe(1);
  });
});

describe("firstPlayerSeatOf", () => {
  it("maps engine player p<n> to the n-th seat, even with gaps in the seat numbers", () => {
    const seats = [{ seatNumber: 1 }, { seatNumber: 3 }];
    expect(firstPlayerSeatOf(seats, "p2")).toBe(3);
    expect(firstPlayerSeatOf(seats, "p1")).toBe(1);
  });

  it("is null without a game, an unknown player or a record", () => {
    expect(firstPlayerSeatOf([{ seatNumber: 1 }], undefined)).toBeNull();
    expect(firstPlayerSeatOf([{ seatNumber: 1 }], "p4")).toBeNull();
    expect(firstPlayerSeatOf([{ seatNumber: 1 }], "x")).toBeNull();
    expect(firstPlayerSeatOf(undefined, "p1")).toBeNull();
  });
});

describe("a guest answering the first-player question through the wiring", () => {
  it("is the seat the game's first player maps to", async () => {
    const pending = choiceOf({ chooser: "firstPlayer", seatNumber: null });
    const answers: unknown[] = [];
    const record = recordOf([1, 2]);
    let view = { step: "aftermath" as const, pending: pending as typeof pending | null, record };
    const session = {
      runId: "run1",
      view: () => view,
      onChange: () => () => undefined,
      adoptRecord: () => undefined,
      answer: async (answer: unknown) => {
        answers.push(answer);
        view = { ...view, pending: null };
        return true;
      },
    } as unknown as BetweenSession;
    let handler: ((msg: BetweenWireRequest, from?: string) => void) | null = null;
    const sent: BetweenOutgoing[] = [];
    const wiring = createBetweenRoomWiring({
      start: startBetweenHost,
      room: () => room(),
      deps: {
        service: {} as never,
        send: (msg) => (sent.push(msg), true),
        onRequest: (next) => ((handler = next), () => undefined),
        judge: () => ({ deck: () => null, switched: () => null }),
        firstPlayerSeat: () => firstPlayerSeatOf(session.view().record?.seats, "p2"),
        now: () => 0,
        after: () => () => undefined,
      },
    });
    wiring.starter(session);
    const key = betweenKeyOf(pending);
    handler!(
      { kind: "campaign-answer", runId: "run1", rev: 7, ref: 1, seat: "h2", key, picked: ["a"] } as BetweenWireRequest,
      "g-1",
    );
    await vi.waitFor(() => expect(sent.some((m) => m.kind === "campaign-result")).toBe(true));
    expect(sent.find((m) => m.kind === "campaign-result")).not.toHaveProperty("refused");
    expect(answers).toHaveLength(1);
    wiring.release();
  });
});
