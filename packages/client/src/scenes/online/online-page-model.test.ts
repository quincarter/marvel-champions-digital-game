// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { seatOfferRoom } from "./online-seat-offer.js";

const world = vi.hoisted(() => ({
  seat: "ABC234" as string | null,
  room: "https://sync.test" as string | null,
  mixed: false,
}));
vi.mock("../../platform/live-servers.js", () => ({ mixesLiveServers: () => world.mixed }));
vi.mock("../../platform/seat-identity.js", () => ({ seatElsewhereRoom: () => world.seat }));
vi.mock("../../platform/room-server.js", () => ({ roomServiceUrl: () => world.room }));
vi.mock("../../save-data/transfer-config.js", () => ({ syncServiceUrl: () => "https://sync.test" }));

const recent = (code: string, role: "host" | "guest") => ({ code, role, at: 1 });

beforeEach(() => {
  world.seat = "ABC234";
  world.room = "https://sync.test";
  world.mixed = false;
});

describe("seatOfferRoom", () => {
  it("names the room another device holds a seat in", () => {
    expect(seatOfferRoom([])).toBe("ABC234");
    expect(seatOfferRoom([recent("ABC234", "guest")])).toBe("ABC234");
  });
  it("offers nothing without a seat", () => {
    world.seat = null;
    expect(seatOfferRoom([])).toBeNull();
  });
  it("offers it on a self-hosted room server only when the official rooms are listed too", () => {
    world.room = "https://rooms.example";
    expect(seatOfferRoom([])).toBeNull();
    world.mixed = true;
    expect(seatOfferRoom([])).toBe("ABC234");
  });
  it("offers nothing for a room this device hosted: its Rejoin row is right", () => {
    expect(seatOfferRoom([recent("ABC234", "host")])).toBeNull();
    expect(seatOfferRoom([recent("XYZ234", "host")])).toBe("ABC234");
  });
});
