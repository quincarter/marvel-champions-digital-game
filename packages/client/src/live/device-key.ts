/**
 * What a device shows one room so a host can keep a removed guest out (#1598, docs/live-game-rooms.md "Removing someone").
 * Every device holds one random secret (`platform/device-room-secret.ts`, never synced); from it comes one key per room, so
 * two rooms cannot tell that two keys are one device. Unlike the seat key (`live/seat-key.ts`) it needs no sync identity,
 * and it is the same on each visit to a room, which is the whole point.
 */
import { DEVICE_KEY_PATTERN } from "@mc/sync-worker/room-protocol";
import { fromBase64Url, toBase64Url } from "../save-data/transfer-crypto.js";

const utf8 = new TextEncoder();

/** The device's secret as it is kept: 32 random bytes in base64url. */
export const newDeviceSecret = (): string => toBase64Url(crypto.getRandomValues(new Uint8Array(32)));

/** The key this device shows `roomId`: HMAC-SHA256 of the room id under the secret, cut to `DEVICE_KEY_PATTERN`'s length. Null for a secret that is not one. */
export async function deviceKeyFor(secret: string, roomId: string): Promise<string | null> {
  try {
    const raw = fromBase64Url(secret);
    if (raw.length < 16) return null;
    const key = await crypto.subtle.importKey(
      "raw",
      raw as Uint8Array<ArrayBuffer>,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const text = toBase64Url(new Uint8Array(await crypto.subtle.sign("HMAC", key, utf8.encode(`room:${roomId}`))));
    const cut = text.slice(0, 22);
    return DEVICE_KEY_PATTERN.test(cut) ? cut : null;
  } catch {
    return null;
  }
}
