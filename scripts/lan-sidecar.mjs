#!/usr/bin/env node
// What the desktop app runs when a player hosts a game on their own network (GitHub issue #956): the LAN server
// (packages/room-server/dist/lan-server.mjs) and the Node runtime it needs. Tauri bundles both: the runtime as the
// `externalBin` marvel-champions-node, the server as a resource (packages/client/src-tauri/tauri.conf.json), and stops
// with an error when either is missing, so tauri.conf.json runs this before `tauri dev` and `tauri build`.
//
// The runtime is always nodejs.org's own build, by the checksums below: one from a package manager may need libraries the
// player doesn't have, and a macOS build for the other architecture can't use the machine's own. Kept between builds.
//
// To move to another Node release, change VERSION, take the checksums from its SHASUMS256.txt, and LICENSE_SHA256 from the
// LICENSE at its tag. The license has to go with the runtime, so it is bundled too.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const VERSION = "v24.21.0";
const LICENSE_SHA256 = "5888dbb9a1d2b18f2c3e6c5f6af1b39de658372b402a0577b002777f14c62ace";
/** By Tauri's target triple: the file at nodejs.org/dist/<VERSION>/ and its SHA-256. */
const RUNTIMES = {
  "x86_64-pc-windows-msvc": {
    file: "win-x64/node.exe",
    sha256: "ba4e6d110e8c1592a1ecd390f6b05f3da124b13871a5be62b341a07a853c6c32",
  },
  "aarch64-apple-darwin": {
    file: `node-${VERSION}-darwin-arm64.tar.gz`,
    sha256: "bed7eea5325e1108f32ce5228ddd6a5f0f08a499ee42aa7442aea583702f6057",
  },
  "x86_64-apple-darwin": {
    file: `node-${VERSION}-darwin-x64.tar.gz`,
    sha256: "1462cb3b3046b815cf8ea436d3da450ec1a9f11dac7e5a46b0ada5305d7e8097",
  },
  "x86_64-unknown-linux-gnu": {
    file: `node-${VERSION}-linux-x64.tar.gz`,
    sha256: "6e1db87ef58b8819e5d5402eff1536491b18edd8eb7bee5ef7897876e88dc5ff",
  },
  "aarch64-unknown-linux-gnu": {
    file: `node-${VERSION}-linux-arm64.tar.gz`,
    sha256: "724282c3b43aec998aa9527380465b45d229e021b58035f5f4f63095eabfe5d5",
  },
};

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const binaries = path.join(repoRoot, "packages", "client", "src-tauri", "binaries");

const hostTriple = () =>
  execFileSync("rustc", ["-vV"], { encoding: "utf8" })
    .match(/^host: (\S+)$/m)?.[1]
    ?.trim();
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** Tried three times: a release build must not fail on one dropped connection. */
async function download(url, wanted, tries = 3) {
  console.log(`[lan-sidecar] Downloading ${url}`);
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (sha256(bytes) !== wanted) throw new Error(`${url} does not have the checksum this script expects`);
    return bytes;
  } catch (error) {
    if (tries <= 1) throw error;
    console.warn(`[lan-sidecar] ${error.message}; trying again`);
    await new Promise((resolve) => setTimeout(resolve, 5_000));
    return download(url, wanted, tries - 1);
  }
}
const downloadRuntime = ({ file, sha256: wanted }) => download(`https://nodejs.org/dist/${VERSION}/${file}`, wanted);

async function prepareLicense() {
  const target = path.join(binaries, "node-license.txt");
  if (existsSync(target) && sha256(readFileSync(target)) === LICENSE_SHA256) return;
  mkdirSync(binaries, { recursive: true });
  const url = `https://raw.githubusercontent.com/nodejs/node/${VERSION}/LICENSE`;
  writeFileSync(target, await download(url, LICENSE_SHA256));
}

async function prepareRuntime(triple) {
  const runtime = RUNTIMES[triple];
  if (!runtime) throw new Error(`No Node runtime for ${triple}: add it to scripts/lan-sidecar.mjs`);
  const target = path.join(binaries, `marvel-champions-node-${triple}${triple.includes("windows") ? ".exe" : ""}`);
  const stamp = `${target}.from`;
  if (existsSync(target) && existsSync(stamp) && readFileSync(stamp, "utf8") === runtime.sha256) return;
  mkdirSync(binaries, { recursive: true });
  if (runtime.file.endsWith(".exe")) {
    // The Node running this is often the very same file.
    const own = process.platform === "win32" && sha256(readFileSync(process.execPath)) === runtime.sha256;
    if (own) copyFileSync(process.execPath, target);
    else writeFileSync(target, await downloadRuntime(runtime));
  } else {
    const dir = mkdtempSync(path.join(binaries, "unpack-"));
    try {
      writeFileSync(path.join(dir, "node.tar.gz"), await downloadRuntime(runtime));
      const folder = path.basename(runtime.file, ".tar.gz");
      execFileSync("tar", ["-xzf", "node.tar.gz", `${folder}/bin/node`], { cwd: dir, stdio: "inherit" });
      copyFileSync(path.join(dir, folder, "bin", "node"), target);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  chmodSync(target, 0o755);
  writeFileSync(stamp, runtime.sha256);
}

await prepareLicense();
await prepareRuntime(process.env.TAURI_ENV_TARGET_TRIPLE || hostTriple());
execFileSync(process.execPath, [path.join(repoRoot, "packages", "room-server", "scripts", "build.mjs"), "--lan"], {
  stdio: "inherit",
});
