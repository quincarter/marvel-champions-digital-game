import { describe, expect, it } from "vitest";
import { SEAT_KEY_PATTERN } from "@mc/sync-worker/room-protocol";
import { deriveCredentials, newRecoveryCode, saveSyncCode } from "../sync/sync-credentials.js";
import { readSeatMaster } from "../sync/seat-master.js";
import { seatKeyFor, seatMasterFrom } from "./seat-key.js";

const masterOf = async (code: string) => seatMasterFrom((await deriveCredentials(code)).recordKeyKey);

describe("a player's key for a room (#886)", () => {
  it("is the same on every device of one identity, and another in every room and for every player", async () => {
    const code = newRecoveryCode();
    const phone = await seatKeyFor(await masterOf(code), "room00000001");
    const pc = await seatKeyFor(await masterOf(code), "room00000001");
    expect(phone).toMatch(SEAT_KEY_PATTERN);
    expect(pc).toBe(phone);
    expect(await seatKeyFor(await masterOf(code), "room00000002")).not.toBe(phone);
    expect(await seatKeyFor(await masterOf(newRecoveryCode()), "room00000001")).not.toBe(phone);
  });

  it("comes from the identity this device is on, and is null without one", async () => {
    const kept = new Map<string, string>();
    const storage = {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
      removeItem: (key: string) => void kept.delete(key),
    };
    expect(await readSeatMaster(storage)).toBeNull();
    const code = newRecoveryCode();
    saveSyncCode(storage, code);
    expect(await readSeatMaster(storage)).toEqual(await masterOf(code));
  });
});
