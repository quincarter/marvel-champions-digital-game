// nodejs.org's own Node builds, for what ships with a runtime inside: the desktop app's LAN server
// (scripts/lan-sidecar.mjs) and the room server's downloads (packages/room-server/scripts/native.mjs).
//
// Always nodejs.org's build, by the checksums below: one from a package manager may need libraries the player doesn't
// have, and a build for another system or architecture can't use the machine's own.
//
// To move to another Node release, change VERSION, take the checksums from its SHASUMS256.txt, and LICENSE_SHA256 from the
// LICENSE at its tag. The license has to go with the runtime.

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

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** Tried three times: a release build must not fail on one dropped connection. */
async function download(url, wanted, tries = 3) {
  console.log(`[node-runtime] Downloading ${url}`);
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (sha256(bytes) !== wanted) throw new Error(`${url} does not have the checksum this script expects`);
    return bytes;
  } catch (error) {
    if (tries <= 1) throw error;
    console.warn(`[node-runtime] ${error.message}; trying again`);
    await new Promise((resolve) => setTimeout(resolve, 5_000));
    return download(url, wanted, tries - 1);
  }
}
const downloadRuntime = ({ file, sha256: wanted }) => download(`https://nodejs.org/dist/${VERSION}/${file}`, wanted);

/** Puts Node's license at `target`, unless it is there already. */
export async function prepareLicense(target) {
  if (existsSync(target) && sha256(readFileSync(target)) === LICENSE_SHA256) return;
  mkdirSync(path.dirname(target), { recursive: true });
  const url = `https://raw.githubusercontent.com/nodejs/node/${VERSION}/LICENSE`;
  writeFileSync(target, await download(url, LICENSE_SHA256));
}

/** Puts the runtime for `triple` at `target`, unless it is there already (`<target>.from` says which one is). */
export async function prepareRuntime(triple, target) {
  const runtime = RUNTIMES[triple];
  if (!runtime) throw new Error(`No Node runtime for ${triple}: add it to scripts/lib/node-runtime.mjs`);
  const stamp = `${target}.from`;
  if (existsSync(target) && existsSync(stamp) && readFileSync(stamp, "utf8") === runtime.sha256) return;
  mkdirSync(path.dirname(target), { recursive: true });
  if (runtime.file.endsWith(".exe")) {
    // The Node running this is often the very same file.
    const own = process.platform === "win32" && sha256(readFileSync(process.execPath)) === runtime.sha256;
    if (own) copyFileSync(process.execPath, target);
    else writeFileSync(target, await downloadRuntime(runtime));
  } else {
    const dir = mkdtempSync(path.join(path.dirname(target), "unpack-"));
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
