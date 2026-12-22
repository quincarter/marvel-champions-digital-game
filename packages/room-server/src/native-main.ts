/**
 * The room server as the Windows, macOS and Linux downloads run it (`scripts/native.mjs`): `main.ts`, with the admin
 * panel on and its data in a folder of the user's own, so the download can be replaced by a newer one.
 */
import { chmodSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { nativeDefaults } from "./native-defaults.js";

const defaults = nativeDefaults(process.env, process.platform, homedir());
if (process.env.HOST && process.env.HOST.trim() !== defaults.HOST) {
  console.log(`HOST is "${process.env.HOST}", which is no IP address, so the server listens on every network.`);
}
if (!process.env.DATA_DIR) {
  // It holds passwords and rooms, and other people can have accounts on this computer. (Windows keeps it to the user.)
  mkdirSync(defaults.DATA_DIR, { recursive: true, mode: 0o700 });
  chmodSync(defaults.DATA_DIR, 0o700);
}
Object.assign(process.env, defaults, { FROM_DOWNLOAD: "true" });
await import("./main.js");
