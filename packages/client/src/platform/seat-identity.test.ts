import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ changed: vi.fn() }));
vi.mock("../save-data/transfer-config.js", () => ({ syncServiceUrl: () => "https://official.example" }));
vi.mock("../sync/save-data-changed.js", () => ({ notifySaveDataChanged: mocks.changed }));

import { SEAT_BEACON_KEY } from "../live/seat-beacon.js";
import { NO_ROOM, type RoomSeat, type RoomState } from "../live/room-state.js";
import { loadSyncCode, newRecoveryCode, saveSyncCode } from "../sync/sync-credentials.js";
import { hasSyncIdentity, SeatBeaconWriter, seatElsewhereRoom, seatMaster } from "./seat-identity.js";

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
  ...over,
});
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
});

describe("the beacon the player's other devices read", () => {
  it("is written once while a seat is held, and only with an identity and on the official server", () => {
    const writer = new SeatBeaconWriter();
    writer.onState(room(), 10);
    expect(beacon()).toBeNull();
    saveSyncCode(storage, newRecoveryCode());
    writer.onState(room({ server: "http://192.168.1.5:8787" }), 10);
    writer.onState(room({ mySeats: [] }), 10);
    expect(beacon()).toBeNull();
    writer.onState(room(), 10);
    writer.onState(room(), 11);
    expect(beacon()).toEqual({ code: "ABC234", at: 10 });
    expect(mocks.changed).toHaveBeenCalledTimes(1);
    expect(seatElsewhereRoom(20)).toBe("ABC234");
  });

  it("stays when the seat went to another device of the player, and when the connection is down", () => {
    saveSyncCode(storage, newRecoveryCode());
    const writer = new SeatBeaconWriter();
    writer.onState(room(), 10);
    const moved = { ...NO_ROOM.seatMove, moved: { seats: ["s1"] } };
    writer.onState(room({ mySeats: [], seats: [seat("pc")], seatMove: moved }), 11);
    writer.onState(room({ connection: "reconnecting", mySeats: [], seats: [] }), 12);
    expect(seatElsewhereRoom(20)).toBe("ABC234");
  });

  it("is not ended by the moment after a rejoin when the lobby has not come yet", () => {
    saveSyncCode(storage, newRecoveryCode());
    const writer = new SeatBeaconWriter();
    writer.onState(room(), 10);
    writer.onState(room({ mySeats: [], seats: [], settings: null }), 11);
    expect(seatElsewhereRoom(20)).toBe("ABC234");
  });

  it("ends when the seat was given up, the room is over, or no device holds a seat there", () => {
    saveSyncCode(storage, newRecoveryCode());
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
});
