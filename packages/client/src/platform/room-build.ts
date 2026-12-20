/**
 * This device's build as a room checks it (`RoomBuild`): the room app version, the card pool's version and the rules
 * fingerprint. The same three the room socket's `hello` sends (`platform/live-watch.ts`), so "Same build" in Live now
 * (#1598) agrees with the room that will seat the player.
 */
import type { RoomBuild } from "@mc/sync-worker/room-protocol";
import { POOL_VERSION } from "../content/pool.js";
import { roomAppVersion, rulesFingerprint } from "../view/app-version.js";
import { CLIENT_VERSION } from "../version.js";

export function thisRoomBuild(): RoomBuild {
  const rules = rulesFingerprint();
  return { appVersion: roomAppVersion(CLIENT_VERSION), contentVersion: POOL_VERSION, ...(rules ? { rules } : {}) };
}
