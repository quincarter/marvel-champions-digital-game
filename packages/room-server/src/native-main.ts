/**
 * The room server as the Windows, macOS and Linux downloads run it (`scripts/native.mjs`): `main.ts`, with the admin
 * panel on and its data in a folder of the user's own, so the download can be replaced by a newer one.
 */
import { homedir } from "node:os";
import { nativeDefaults } from "./native-defaults.js";

Object.assign(process.env, nativeDefaults(process.env, process.platform, homedir()));
await import("./main.js");
