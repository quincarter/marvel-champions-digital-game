/**
 * The device's room secret (#1598): the one random value every room key of this device comes from (`live/device-key.ts`).
 * It lives under a machine-only `mc-*` key (`save-data/device-keys.ts`, `isMachineOnlyKey`), so neither device sync nor a
 * save export carries it, and no import sets it, even from the same platform; it is made on first use. Where storage is blocked, one lasts for the page, so the room still gets a
 * key (it just cannot keep that device out across a reload).
 */
import { newDeviceSecret } from "../live/device-key.js";

export const DEVICE_ROOM_SECRET_KEY = "mc-device-room-secret";

/** 32 bytes in base64url. */
const SECRET_PATTERN = /^[A-Za-z0-9_-]{43}$/;

let pageSecret: string | null = null;

export function deviceRoomSecret(storage: Pick<Storage, "getItem" | "setItem"> | null = localStorageOrNull()): string {
  try {
    const stored = storage?.getItem(DEVICE_ROOM_SECRET_KEY) ?? null;
    if (stored !== null && SECRET_PATTERN.test(stored)) return stored;
  } catch {
    // Blocked: this page's own below.
  }
  const made = pageSecret ?? newDeviceSecret();
  try {
    if (!storage) throw new Error("no storage");
    storage.setItem(DEVICE_ROOM_SECRET_KEY, made);
    pageSecret = null;
  } catch {
    // Storage full or blocked: kept for the page only.
    pageSecret = made;
  }
  return made;
}

function localStorageOrNull(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
