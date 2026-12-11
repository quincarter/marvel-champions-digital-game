import { describe, expect, it } from "vitest";
import type { ServerMessage } from "@mc/sync-worker/room-protocol";
import { RoomModel } from "./room-model.js";

const BUILD = { appVersion: "1", contentVersion: "1" };
let clock = 1000;

const model = (caps: readonly string[]): RoomModel => {
  const m = new RoomModel({
    role: "guest",
    name: "Ava",
    build: BUILD,
    linkBase: "https://example.test/",
    roomId: "room",
    now: () => clock,
  });
  m.onMessage({
    v: 1,
    ch: "room",
    kind: "welcome",
    you: { id: "me", role: "watcher", name: "Ava" },
    caps,
    participants: [
      { id: "h", role: "host", name: "Hosty" },
      { id: "me", role: "watcher", name: "Ava" },
    ],
    tables: [],
  } as unknown as ServerMessage);
  return m;
};

const hostState = (gen: number, state: string, extra: object = {}): ServerMessage =>
  ({ v: 1, ch: "room", kind: "host-state", slot: "t1", gen, state, ...extra }) as unknown as ServerMessage;
const offer = (gen: number, extra: object = {}): ServerMessage =>
  ({
    v: 1,
    ch: "room",
    kind: "host-offer",
    slot: "t1",
    gen,
    count: 12,
    epoch: 0,
    gid: "g1",
    ...extra,
  }) as ServerMessage;

describe("host hand-over view of the room (#884)", () => {
  it("a room without the succession capability has none of it", () => {
    const m = model(["watch", "chat"]);
    expect(m.onMessage(hostState(1, "vacant"))).toBe(false);
    expect(m.onMessage(offer(1))).toBe(false);
    expect(m.state()).toMatchObject({ succession: false, hostSlots: {}, hostOffer: null });
  });

  it("keeps a host-state per slot and ignores an older generation", () => {
    const m = model(["watch", "succession"]);
    expect(m.state().succession).toBe(true);
    expect(
      m.onMessage(hostState(2, "offered", { hostSeat: "s1", tried: [{ seat: "s2", why: "mods" }], offerUntil: 5 })),
    ).toBe(true);
    expect(m.state().hostSlots.t1).toEqual({
      state: "offered",
      gen: 2,
      hostSeat: "s1",
      tried: [{ seat: "s2", why: "mods" }],
      order: [],
      offerUntil: 5,
    });
    expect(m.onMessage(hostState(1, "present"))).toBe(false);
    expect(m.state().hostSlots.t1?.state).toBe("offered");
  });

  it("keeps the order the room echoes, and drops a malformed one", () => {
    const m = model(["succession"]);
    m.onMessage(hostState(0, "present", { order: ["s2", "s3"] }));
    expect(m.state().hostSlots.t1?.order).toEqual(["s2", "s3"]);
    m.onMessage(hostState(1, "present", { order: ["s2", "s2"] }));
    expect(m.state().hostSlots.t1?.order).toEqual([]);
    m.onMessage(hostState(2, "present"));
    expect(m.state().hostSlots.t1?.order).toEqual([]);
  });

  it("turns the room's claimsIn into this device's clock and keeps successorsPending", () => {
    clock = 5000;
    const m = model(["succession"]);
    m.onMessage(hostState(0, "vacant", { claimsIn: 40_000, successorsPending: true }));
    expect(m.state().hostSlots.t1).toMatchObject({ state: "vacant", claimsFrom: 45_000, successorsPending: true });
    clock = 9000;
    m.onMessage(hostState(0, "present"));
    expect(m.state().hostSlots.t1).not.toHaveProperty("claimsFrom");
  });

  it("an offer is aimed at this device, lapses with its window and ends when the slot moves on", () => {
    clock = 1000;
    const m = model(["succession"]);
    m.onMessage(offer(3, { collect: true, room: { count: 10, checkpoint: 10 } }));
    expect(m.state().hostOffer).toMatchObject({ slot: "t1", gen: 3, count: 12, collect: true, until: 4000 });
    clock = 4001;
    expect(m.state().hostOffer).toBeNull();
    clock = 1000;
    m.onMessage(offer(3));
    expect(m.state().hostOffer?.until).toBe(21000);
    m.onMessage(hostState(3, "offered"));
    expect(m.state().hostOffer).not.toBeNull();
    m.onMessage(hostState(4, "claimed"));
    expect(m.state().hostOffer).toBeNull();
  });

  it("host-changed marks the slot present at its new generation and clears the offer", () => {
    const m = model(["succession"]);
    m.onMessage(offer(3));
    expect(m.onMessage({ v: 1, ch: "room", kind: "host-changed", slot: "t1", gen: 4, host: "x", hostSeat: "s2" })).toBe(
      true,
    );
    expect(m.state().hostSlots.t1).toEqual({ state: "present", gen: 4, hostSeat: "s2", tried: [], order: [] });
    expect(m.state().hostOffer).toBeNull();
  });

  it("a decline closes the offer here, and a new welcome forgets the old connection's view", () => {
    const m = model(["succession"]);
    m.onMessage(offer(3));
    expect(m.clearHostOffer("t2")).toBe(false);
    expect(m.clearHostOffer("t1")).toBe(true);
    m.onMessage(hostState(1, "vacant"));
    m.onMessage({
      v: 1,
      ch: "room",
      kind: "welcome",
      you: { id: "me", role: "watcher" },
      caps: ["succession"],
      participants: [],
      tables: [],
    } as unknown as ServerMessage);
    expect(m.state().hostSlots).toEqual({});
  });

  it("ignores a host-offer older than the slot's generation or the held offer", () => {
    const m = model(["watch", "succession"]);
    m.onMessage(hostState(3, "offered"));
    expect(m.onMessage(offer(2))).toBe(false);
    expect(m.state().hostOffer).toBeNull();
    expect(m.onMessage(offer(3, { count: 5 }))).toBe(true);
    expect(m.onMessage(offer(3, { count: 6 }))).toBe(true);
    m.onMessage(hostState(3, "offered"));
    expect(m.state().hostOffer?.count).toBe(6);
  });
});
