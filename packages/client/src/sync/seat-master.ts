/**
 * The seat master of this device's sync identity (#886, `live/seat-key.ts`), for the live-room worker. Loaded only when the
 * player hosts or joins a room with sync on (`platform/room.ts`). The same identity sync uses: the recovery code, else the
 * signed-in account. Reads local storage only; never the network.
 */
import { seatMasterFrom } from "../live/seat-key.js";
import { storedAccountCredentials } from "./account/account-session.js";
import { deriveCredentials, loadSyncCode, type CodeStorage } from "./sync-credentials.js";

/** Null without a sync identity, or where WebCrypto is missing: the player can still move a seat with a claim code. */
export async function readSeatMaster(storage: CodeStorage): Promise<Uint8Array | null> {
  try {
    const code = loadSyncCode(storage);
    const creds = code ? await deriveCredentials(code) : await storedAccountCredentials(storage);
    return creds ? await seatMasterFrom(creds.recordKeyKey) : null;
  } catch {
    return null;
  }
}
