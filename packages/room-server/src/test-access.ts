/** For tests: a server's password, and what a player who gave it sends with every call and socket. */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { accessSubprotocols } from "@mc/sync-worker/room-access-protocol";
import { RoomAccess } from "./access.js";
import { ServerSettings } from "./settings.js";

export const ACCESS = { password: "open sesame", key: "test-key" };
const entered = new RoomAccess(ACCESS).signIn(ACCESS.password, "test", 0);
if (!entered.ok) throw new Error("the test password was refused");
export const TOKEN = entered.token;
export const ENTERED = { Authorization: `Bearer ${TOKEN}` };
export const PROTOCOLS = accessSubprotocols(TOKEN);

/** A data folder of the test's own, and the way to remove it. */
export function dataFolder(): { readonly dir: string; readonly remove: () => void } {
  const dir = mkdtempSync(join(tmpdir(), "mc-room-server-"));
  return { dir, remove: () => rmSync(dir, { recursive: true, force: true }) };
}

/** The settings of a new server, in a folder of their own. */
export function newSettings(
  env?: ConstructorParameters<typeof ServerSettings>[1],
): ReturnType<typeof dataFolder> & { readonly settings: ServerSettings } {
  const folder = dataFolder();
  return { ...folder, settings: new ServerSettings(folder.dir, env) };
}

/** The first bytes of a PNG of this size, which is all `readRoomPicture` looks at; `padding` makes the file longer. */
export function pictureBytes(width: number, height: number, padding = 0): Buffer {
  const header = Buffer.alloc(33 + padding);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(header);
  header.writeUInt32BE(13, 8);
  header.write("IHDR", 12);
  header.writeUInt32BE(width, 16);
  header.writeUInt32BE(height, 20);
  return header;
}
