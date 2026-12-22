#!/usr/bin/env node
/**
 * Packs the built room server (scripts/build.mjs) for people without Docker (issue #1454): one file each for Windows,
 * macOS and Linux with the server, nodejs.org's own Node runtime, a file that starts it, and a README. After a build:
 *
 *   node packages/room-server/scripts/native.mjs            all three, into dist/native/
 *   node packages/room-server/scripts/native.mjs windows    only that one (or macos, linux)
 *
 * Any system packs all three. The runtimes are downloaded once and kept in dist/native/runtimes/.
 *
 * A runtime with a script beside it, and not one executable: Node's own way to make one is still experimental, and it
 * breaks the signature the runtime comes with, which Windows and macOS look at.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { prepareLicense, prepareRuntime } from "../../../scripts/lib/node-runtime.mjs";
import { tarGz, zip } from "./archives.mjs";

const DIR = fileURLToPath(new URL("..", import.meta.url));
const ROOT = join(DIR, "..", "..");
const OUT = join(DIR, "dist", "native");
const FOLDER = "marvel-champions-room-server";
const version =
  process.env.MC_ROOM_SERVER_VERSION?.trim() || JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version;

const TARGETS = {
  windows: {
    file: `RoomServer-${version}-Windows-x64.zip`,
    runtimes: { "node.exe": "x86_64-pc-windows-msvc" },
    start: ["Start room server.cmd", "start-windows.cmd"],
    readme: {
      START_EN: `Extract the whole zip, then double-click "Start room server".
If Windows says it protected your PC, choose More info, then Run anyway.`,
      START_ES: `Extrae todo el zip y haz doble clic en "Start room server".
Si Windows dice que protegió tu PC, elige Más información y Ejecutar de todas formas.`,
      DATA: "%LOCALAPPDATA%\\Marvel Champions Room Server",
      // Works in PowerShell and in cmd.
      RESET: 'cmd /c "Start room server.cmd" reset-admin',
    },
  },
  macos: {
    file: `RoomServer-${version}-macOS.tar.gz`,
    runtimes: { "node-arm64": "aarch64-apple-darwin", "node-x64": "x86_64-apple-darwin" },
    start: ["Start room server.command", "start-unix.sh"],
    readme: {
      START_EN: `Double-click "Start room server.command". It runs on Apple silicon and Intel.
If macOS says it can't check it, open System Settings, then Privacy & Security,
and choose Open Anyway.`,
      START_ES: `Haz doble clic en "Start room server.command". Funciona en Apple silicon e Intel.
Si macOS dice que no puede comprobarlo, abre Ajustes del Sistema, Privacidad y
seguridad, y elige Abrir igualmente.`,
      DATA: "~/Library/Application Support/Marvel Champions Room Server",
      RESET: '"./Start room server.command" reset-admin',
    },
  },
  linux: {
    file: `RoomServer-${version}-Linux.tar.gz`,
    runtimes: { "node-arm64": "aarch64-unknown-linux-gnu", "node-x64": "x86_64-unknown-linux-gnu" },
    start: ["start-room-server", "start-unix.sh"],
    readme: {
      START_EN: `In a terminal, in this folder:
  ./start-room-server
It runs on 64-bit PCs and on 64-bit ARM, such as a Raspberry Pi.`,
      START_ES: `En una terminal, en esta carpeta:
  ./start-room-server
Funciona en PC de 64 bits y en ARM de 64 bits, como una Raspberry Pi.`,
      DATA: "~/.local/share/marvel-champions-room-server",
      RESET: "./start-room-server reset-admin",
    },
  },
};

const wanted = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(TARGETS);
const unknown = wanted.find((name) => !Object.hasOwn(TARGETS, name));
if (unknown) throw new Error(`No download for ${unknown}: ${Object.keys(TARGETS).join(", ")}`);

/** Text from the repo, whatever line ends its checkout has. */
const text = (path) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");
const packageOf = (dir) => JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));

/** The licenses of everything the server and its panel are made of, whatever brought it in. */
function licensesOf(dir, found = new Map()) {
  const { dependencies = {} } = packageOf(dir);
  for (const name of Object.keys(dependencies)) {
    // As Node looks for it: here, then in each folder above.
    let above = realpathSync(dir);
    while (!existsSync(join(above, "node_modules", name))) {
      if (above === dirname(above)) throw new Error(`${name} is not installed`);
      above = dirname(above);
    }
    const from = realpathSync(join(above, "node_modules", name));
    if (found.has(from)) continue;
    const file = readdirSync(from).find((entry) => /^licen[cs]e/i.test(entry));
    const ours = name.startsWith("@mc/");
    // A few of Lit's packages only name theirs.
    const { license, repository } = packageOf(from);
    if (!file && !license && !ours) throw new Error(`${name} says nothing about its license`);
    const terms = file ? text(join(from, file)).trim() : `${license} (${repository?.url ?? repository})`;
    found.set(from, ours ? null : `${name}\n${"=".repeat(name.length)}\n\n${terms}\n`);
    licensesOf(from, found);
  }
  return found;
}
const bundledLicenses = [...licensesOf(DIR).values()].filter(Boolean).join("\n\n");
const nodeLicense = join(OUT, "runtimes", "node-license.txt");
await prepareLicense(nodeLicense);
const server = readFileSync(join(DIR, "dist", "room-server-native.mjs"));

for (const name of wanted) {
  const { file, runtimes, start, readme } = TARGETS[name];
  // cmd.exe reads a file with the wrong line ends wrongly.
  const lines = (value) => Buffer.from(name === "windows" ? value.replaceAll("\n", "\r\n") : value, "utf8");
  const filled = Object.entries({ VERSION: version, ...readme }).reduce(
    (all, [key, value]) => all.replaceAll(`{{${key}}}`, () => value),
    text(join(DIR, "native", "README.txt")),
  );
  const files = [
    { name: start[0], bytes: lines(text(join(DIR, "native", start[1]))), run: true },
    { name: "README.txt", bytes: lines(filled) },
    { name: "room-server.mjs", bytes: server },
    { name: "LICENSE.txt", bytes: lines(text(join(ROOT, "LICENSE"))) },
    { name: "third-party-licenses.txt", bytes: lines(bundledLicenses) },
    { name: "runtime/node-license.txt", bytes: lines(text(nodeLicense)) },
  ];
  for (const [runtime, triple] of Object.entries(runtimes)) {
    const path = join(OUT, "runtimes", triple, "node");
    await prepareRuntime(triple, path);
    files.push({ name: `runtime/${runtime}`, bytes: readFileSync(path), run: true });
  }
  const packed = (file.endsWith(".zip") ? zip : tarGz)(files.map((one) => ({ ...one, name: `${FOLDER}/${one.name}` })));
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, file), packed);
  console.log(`[native] ${file}: ${(packed.length / 1024 / 1024).toFixed(1)} MB`);
}
