#!/usr/bin/env node
// What the desktop app runs when a player hosts a game on their own network (GitHub issue #956): the LAN server
// (packages/room-server/dist/lan-server.mjs) and the Node runtime it needs. Tauri bundles both: the runtime as the
// `externalBin` marvel-champions-node, the server as a resource (packages/client/src-tauri/tauri.conf.json), and stops
// with an error when either is missing, so tauri.conf.json runs this before `tauri dev` and `tauri build`.
//
// The runtime is nodejs.org's own build (scripts/lib/node-runtime.mjs), kept between builds.

import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { prepareLicense, prepareRuntime } from "./lib/node-runtime.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const binaries = path.join(repoRoot, "packages", "client", "src-tauri", "binaries");

const hostTriple = () =>
  execFileSync("rustc", ["-vV"], { encoding: "utf8" })
    .match(/^host: (\S+)$/m)?.[1]
    ?.trim();

const triple = process.env.TAURI_ENV_TARGET_TRIPLE || hostTriple();
await prepareLicense(path.join(binaries, "node-license.txt"));
await prepareRuntime(
  triple,
  path.join(binaries, `marvel-champions-node-${triple}${triple?.includes("windows") ? ".exe" : ""}`),
);
execFileSync(process.execPath, [path.join(repoRoot, "packages", "room-server", "scripts", "build.mjs"), "--lan"], {
  stdio: "inherit",
});
