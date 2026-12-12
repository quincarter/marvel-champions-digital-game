/**
 * Proving to a room that two devices are one player's (#886, docs/seat-moves.md). Every device on one sync identity holds
 * the same record-key secret; from it comes a seat master, and from that one key per room. The room sees only its own key,
 * so two rooms cannot tell that two keys belong to one player, and nothing a key holds leads back to the account.
 */
import { SEAT_KEY_PATTERN } from "@mc/sync-worker/room-protocol";
import { toBase64Url } from "../save-data/transfer-crypto.js";

/** No synced record has this name, so the master is never a value the sync service has seen. */
const PURPOSE = "mc-seat-master/v1";
const utf8 = new TextEncoder();

/** The seat master of a sync identity, from its record-key secret (`SyncCredentials.recordKeyKey`). */
export async function seatMasterFrom(recordKeyKey: CryptoKey): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.sign("HMAC", recordKeyKey, utf8.encode(PURPOSE)));
}

/** The key this player shows `roomId`: the same on each of their devices, different in every room. */
export async function seatKeyFor(master: Uint8Array, roomId: string): Promise<string | null> {
  const key = await crypto.subtle.importKey(
    "raw",
    master as Uint8Array<ArrayBuffer>,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const text = toBase64Url(new Uint8Array(await crypto.subtle.sign("HMAC", key, utf8.encode(roomId))));
  return SEAT_KEY_PATTERN.test(text) ? text : null;
}

/** The secret a claim's seats will open by (`seat-claim.token`): made here, so this device has it before the room does. */
export const newClaimToken = (): string => toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
