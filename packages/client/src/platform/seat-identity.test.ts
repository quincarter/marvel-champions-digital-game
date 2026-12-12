import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ changed: vi.fn() }));
vi.mock("../save-data/transfer-config.js", () => ({ syncServiceUrl: () => "https://official.example" }));
vi.mock("../sync/save-data-changed.js", () => ({ notifySaveDataChanged: mocks.changed }));

import { SEAT_BEACON_KEY } from "../live/seat-beacon.js";
import { NO_ROOM, type RoomSeat, type RoomState } from "../live/room-state.js";
import { saveAccountSession } from "../sync/account/account-session.js";
import { clearSyncCode, loadSyncCode, newRecoveryCode, saveSyncCode } from "../sync/sync-credentials.js";
import { hasSyncIdentity, SeatBeaconWriter, seatElsewhereRoom, seatMaster } from "./seat-identity.js";

const ACCOUNT = "a".repeat(32);
const kept = new Map<string, string>();
const storage = {
  getItem: (key: string) => kept.get(key) ?? null,
  setItem: (key: string, value: string) => void kept.set(key, value),
  removeItem: (key: string) => void kept.delete(key),
};
vi.stubGlobal("localStorage", storage);

const seat = (holder: string | null) => ({ id: "s1", holder }) as unknown as RoomSeat;
const room = (over: Partial<RoomState> = {}): RoomState => ({
  ...NO_ROOM,
  role: "guest",
  connection: "connected",
  server: "https://official.example",
  roomId: "room00000001",
  code: "ABC234",
  mySeats: ["s1"],
  seats: [seat("me")],
  settings: {} as RoomState["settings"],
  seatMove: { ...NO_ROOM.seatMove, available: true, byKey: true },
  ...over,
});
/** A room entered on a sync identity: the worker got its seat master first. */
const enterLinked = async () => {
  saveSyncCode(storage, newRecoveryCode());
  await seatMaster();
};
const beacon = () => JSON.parse(kept.get(SEAT_BEACON_KEY) ?? "null") as { code: string | null; at: number } | null;

beforeEach(() => {
  kept.clear();
  mocks.changed.mockClear();
});

describe("this device's sync identity", () => {
  it("is read from where sync keeps it, and gives no master without one", async () => {
    expect(hasSyncIdentity()).toBe(false);
    expect(seatMaster()).toBeNull();
    saveSyncCode(storage, newRecoveryCode());
    expect(loadSyncCode(storage)).not.toBeNull();
    expect(hasSyncIdentity()).toBe(true);
    expect(await seatMaster()).toHaveLength(32);
  });

  it("gives the master of the identity the device has at the end, when it changed while one was made", async () => {
    const [first, second] = [newRecoveryCode(), newRecoveryCode()];
    saveSyncCode(storage, second);
    const ofSecond = await seatMaster();
    // Changed while the first one's key is being derived.
    const subtle = globalThis.crypto.subtle;
    const derive = subtle.deriveBits.bind(subtle);
    const during = (change: () => void) =>
      vi.spyOn(subtle, "deriveBits").mockImplementationOnce((...args) => {
        change();
        return derive(...args);
      });
    saveSyncCode(storage, first);
    const switching = during(() => saveSyncCode(storage, second));
    expect(await seatMaster()).toEqual(ofSecond);
    saveSyncCode(storage, first);
    during(() => clearSyncCode(storage));
    expect(await seatMaster()).toBeNull();
    switching.mockRestore();
  });
});

describe("the beacon the player's other devices read", () => {
  it("is written once while a seat is held, and only with an identity and on the official server", async () => {
    const writer = new SeatBeaconWriter();
    writer.onState(room(), 10);
    expect(beacon()).toBeNull();
    await enterLinked();
    writer.onState(room({ server: "http://192.168.1.5:8787" }), 10);
    writer.onState(room({ mySeats: [] }), 10);
    expect(beacon()).toBeNull();
    writer.onState(room(), 10);
    writer.onState(room(), 11);
    expect(beacon()).toEqual({ code: "ABC234", at: 10 });
    expect(mocks.changed).toHaveBeenCalledTimes(1);
    expect(seatElsewhereRoom(20)).toBe("ABC234");
  });

  it("stays when the seat went to another device of the player, and when the connection is down", async () => {
    await enterLinked();
    const writer = new SeatBeaconWriter();
    writer.onState(room(), 10);
    const moved = { ...room().seatMove, moved: { seats: ["s1"] } };
    writer.onState(room({ mySeats: [], seats: [seat("pc")], seatMove: moved }), 11);
    writer.onState(room({ connection: "reconnecting", mySeats: [], seats: [] }), 12);
    expect(seatElsewhereRoom(20)).toBe("ABC234");
  });

  it("is not ended by the moment after a rejoin when the lobby has not come yet", async () => {
    await enterLinked();
    const writer = new SeatBeaconWriter();
    writer.onState(room(), 10);
    writer.onState(room({ mySeats: [], seats: [], settings: null }), 11);
    expect(seatElsewhereRoom(20)).toBe("ABC234");
  });

  it("leaves the offer of a newer room alone when the seat here only comes back after a drop", async () => {
    await enterLinked();
    const writer = new SeatBeaconWriter();
    writer.onState(room(), 10);
    // The player's other device has taken a seat in another room since.
    storage.setItem(SEAT_BEACON_KEY, JSON.stringify({ code: "XYZ789", at: 11 }));
    const { seatMove } = room();
    writer.onState(room({ mySeats: [], seats: [seat("before")], seatMove: { ...seatMove, settling: ["s1"] } }), 12);
    writer.onState(room(), 13);
    expect(seatElsewhereRoom(20)).toBe("XYZ789");
  });

  it("ends when the seat was given up, the room is over, or no device holds a seat there", async () => {
    await enterLinked();
    const writer = new SeatBeaconWriter();
    writer.onState(room(), 10);
    writer.onState(room({ mySeats: [], seats: [seat(null)] }), 11);
    expect(beacon()).toEqual({ code: null, at: 11 });
    writer.onState(room(), 12);
    writer.onState(room({ connection: "ended", problem: "closed-host" }), 13);
    expect(seatElsewhereRoom(20)).toBeNull();
    writer.onState(room(), 14);
    writer.forget("XYZ789", 15);
    expect(seatElsewhereRoom(20)).toBe("ABC234");
    writer.forget("ABC234", 16);
    expect(seatElsewhereRoom(20)).toBeNull();
  });

  it("is not written for a seat taken before the device was linked", async () => {
    const writer = new SeatBeaconWriter();
    expect(seatMaster()).toBeNull();
    writer.onState(room({ seatMove: NO_ROOM.seatMove }), 10);
    saveSyncCode(storage, newRecoveryCode());
    writer.onState(room({ seatMove: NO_ROOM.seatMove }), 11);
    writer.onState(room(), 12);
    expect(beacon()).toBeNull();
    // Entered again with the link, the room knows the player.
    await seatMaster();
    writer.onState(room(), 13);
    expect(beacon()).toEqual({ code: "ABC234", at: 13 });
  });

  it("is not written where the key could not be made, or the room was shown none", async () => {
    const writer = new SeatBeaconWriter();
    // Linked, but the key code fails: the room is entered without a key.
    saveSyncCode(storage, newRecoveryCode());
    vi.stubGlobal("crypto", { subtle: undefined });
    try {
      expect(await seatMaster()).toBeNull();
    } finally {
      vi.unstubAllGlobals();
      vi.stubGlobal("localStorage", storage);
    }
    writer.onState(room(), 10);
    expect(beacon()).toBeNull();
    await enterLinked();
    writer.onState(room({ seatMove: { ...NO_ROOM.seatMove, available: true } }), 11);
    expect(beacon()).toBeNull();
  });

  it("is taken back though this page did not write it: before a reload, or by the player's other device", async () => {
    await enterLinked();
    kept.set(SEAT_BEACON_KEY, JSON.stringify({ code: "ABC234", at: 10 }));
    const writer = new SeatBeaconWriter();
    writer.onState(room(), 20);
    expect(beacon()!.at).toBe(10);
    saveSyncCode(storage, newRecoveryCode());
    writer.onState(room(), 30);
    // Only just later than what it replaces: an offer the new identity's devices made since then still wins.
    expect(beacon()).toEqual({ code: null, at: 11 });
  });

  it("goes by the account's key when signed in: a new token keeps it, and replacing a code does not", async () => {
    const account = (dataKey: string, secret: string) =>
      saveAccountSession(storage, {
        token: `mca.${ACCOUNT}.${"d".repeat(16)}.${secret.repeat(43)}`,
        accountId: ACCOUNT,
        spaceId: "5".repeat(32),
        dataKey,
      });
    const key = (byte: number) => btoa(String.fromCharCode(...new Uint8Array(32).fill(byte)));
    account(key(1), "a");
    expect(await seatMaster()).toHaveLength(32);
    const writer = new SeatBeaconWriter();
    writer.onState(room(), 10);
    expect(beacon()!.code).toBe("ABC234");
    account(key(1), "b");
    writer.onState(room(), 11);
    expect(beacon()!.code).toBe("ABC234");
    kept.clear();
    await enterLinked();
    writer.onState(room(), 12);
    expect(beacon()!.code).toBe("ABC234");
    clearSyncCode(storage);
    account(key(1), "a");
    writer.onState(room(), 13);
    expect(beacon()!.code).toBeNull();
  });

  it("is taken back when the link changes mid-room, once, and written again when it is the room's again", async () => {
    await enterLinked();
    const first = loadSyncCode(storage)!;
    const writer = new SeatBeaconWriter();
    writer.onState(room(), 10);
    saveSyncCode(storage, newRecoveryCode());
    writer.onState(room(), 11);
    expect(beacon()).toEqual({ code: null, at: 11 });
    // The new identity's own device says it has a seat in this very room: not this device's to take back.
    kept.set(SEAT_BEACON_KEY, JSON.stringify({ code: "ABC234", at: 12 }));
    writer.onState(room(), 13);
    expect(beacon()).toEqual({ code: "ABC234", at: 12 });
    kept.set(SEAT_BEACON_KEY, JSON.stringify({ code: null, at: 14 }));
    saveSyncCode(storage, first);
    writer.onState(room(), 15);
    expect(beacon()).toEqual({ code: "ABC234", at: 15 });
  });
});
