import { describe, expect, it } from "vitest";
import { isDeviceLocalKey, isMachineOnlyKey, isSyncExcludedKey } from "../save-data/device-keys.js";
import { isSyncedKey } from "../sync/join-preview.js";
import { DEVICE_ROOM_SECRET_KEY, deviceRoomSecret } from "./device-room-secret.js";

const memory = (seed: Record<string, string> = {}) => {
  const values = new Map(Object.entries(seed));
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
};

describe("the device's room secret", () => {
  it("is made on first use, kept, and the same afterwards", () => {
    const storage = memory();
    const first = deviceRoomSecret(storage);
    expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(storage.values.get(DEVICE_ROOM_SECRET_KEY)).toBe(first);
    expect(deviceRoomSecret(storage)).toBe(first);
  });

  it("differs between devices, and replaces a stored value that is not a secret", () => {
    expect(deviceRoomSecret(memory())).not.toBe(deviceRoomSecret(memory()));
    const storage = memory({ [DEVICE_ROOM_SECRET_KEY]: "junk" });
    const made = deviceRoomSecret(storage);
    expect(made).not.toBe("junk");
    expect(storage.values.get(DEVICE_ROOM_SECRET_KEY)).toBe(made);
  });

  it("still gives one for the page where storage is blocked", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    const secret = deviceRoomSecret(blocked);
    expect(secret).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(deviceRoomSecret(blocked)).toBe(secret);
  });

  it("is machine-only: no save export, import or device sync carries it", () => {
    expect(isMachineOnlyKey(DEVICE_ROOM_SECRET_KEY)).toBe(true);
    expect(isDeviceLocalKey(DEVICE_ROOM_SECRET_KEY)).toBe(true);
    expect(isSyncExcludedKey(DEVICE_ROOM_SECRET_KEY)).toBe(true);
    expect(isSyncedKey(`ls:${DEVICE_ROOM_SECRET_KEY}`)).toBe(false);
  });
});
