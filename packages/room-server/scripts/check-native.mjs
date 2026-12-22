#!/usr/bin/env node
/**
 * Runs one of the room server's downloads (native.mjs) the way a person would, on the system it is for: unpacks it,
 * starts it with its own start file, and checks what it prints, its panel, where its data goes, that games on the
 * network find it, and `reset-admin`.
 *
 *   node packages/room-server/scripts/check-native.mjs dist/native/RoomServer-1.11.0-Linux.tar.gz [version]
 *
 * PORT and ADMIN_PORT move it off ports that are in use.
 */
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createSocket } from "node:dgram";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const [file, version] = process.argv.slice(2);
if (!file) throw new Error("Which download? Its path is missing.");
const windows = process.platform === "win32";
const port = process.env.PORT || "8787";
const adminPort = process.env.ADMIN_PORT || "8788";
const DATA = {
  win32: ["Marvel Champions Room Server"],
  darwin: ["Library", "Application Support", "Marvel Champions Room Server"],
  linux: [".local", "share", "marvel-champions-room-server"],
}[process.platform];

// A space, as in many people's folders.
const dir = mkdtempSync(join(tmpdir(), "room server "));
const home = join(dir, "home");
const env = {
  ...process.env,
  HOME: home,
  LOCALAPPDATA: home,
  XDG_DATA_HOME: "",
  // As some shells set it: not an address to listen on.
  HOST: "x86_64-conda-linux-gnu",
  // The start file has to keep this from the server: Node would not start with it.
  NODE_OPTIONS: "--no-such-option",
};

const check = (what, ok, detail = "") => {
  if (!ok) throw new Error(`${what}: not so. ${detail}`);
  console.log(`ok  ${what}`);
};
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
async function until(what, ready) {
  for (let tries = 0; tries < 120; tries += 1) {
    const value = await ready();
    if (value) return value;
    await wait(250);
  }
  throw new Error(`Waited 30 seconds for: ${what}`);
}

/** The start file with `args`, as `spawn` takes it. */
const command = (folder, ...args) => {
  const start = readdirSync(folder).find((name) => /^start.room.server/i.test(name));
  if (!windows) return [join(folder, start), args, {}];
  // cmd takes the outer quotes away and keeps those around the path.
  const line = `""${join(folder, start)}"${args.map((arg) => ` ${arg}`).join("")}"`;
  return ["cmd.exe", ["/d", "/s", "/c", line], { windowsVerbatimArguments: true }];
};

/** What a game on this network hears, or null. */
const foundAt = () =>
  new Promise((done) => {
    const socket = createSocket("udp4");
    const finish = (value) => {
      clearTimeout(timer);
      socket.close();
      done(value);
    };
    const timer = setTimeout(() => finish(null), 500);
    socket.on("message", (message) => {
      const answer = JSON.parse(message.toString("utf8"));
      if (answer.kind === "mc-home" && String(answer.port) === port) finish(answer);
    });
    socket.send("mc-lan?", 47_624, "127.0.0.1");
  });

let output = "";
let child;
let second;
let ended = false;
try {
  mkdirSync(home);
  if (windows) {
    const quoted = (path) => `'${path.replaceAll("'", "''")}'`;
    const unpack = `Expand-Archive -LiteralPath ${quoted(resolve(file))} -DestinationPath ${quoted(dir)}`;
    execFileSync("powershell.exe", ["-NoProfile", "-Command", unpack], { stdio: "inherit" });
  } else execFileSync("tar", ["-xzf", resolve(file), "-C", dir], { stdio: "inherit" });
  const folder = join(dir, "marvel-champions-room-server");

  const [program, args, how] = command(folder);
  child = spawn(program, args, { ...how, env, cwd: dir, stdio: ["ignore", "pipe", "pipe"] });
  child.on("exit", () => void (ended = true));
  for (const stream of [child.stdout, child.stderr]) stream.on("data", (data) => void (output += data));
  await until("the admin panel's address", () => {
    if (ended) throw new Error("The server stopped by itself.");
    return output.includes("Open the admin panel on this computer:");
  });

  check("shows the panel's address", output.includes(`http://localhost:${adminPort}`));
  check("shows the password for players", /^Password for players: \S+/m.test(output));
  check("says that a HOST which is no address isn't used", output.includes("listens on every network"));
  const password = /as admin, one-time password (\S+)/.exec(output)?.[1];
  check("shows the first one-time password", password !== undefined);
  check("prints no warning of Node's", !/warning/i.test(output), output);

  const health = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
  check("answers /health", health.server === "mc-room-server", JSON.stringify(health));
  if (version) check(`is version ${version}`, health.version === version, JSON.stringify(health));

  const panel = `http://localhost:${adminPort}`;
  const page = await (await fetch(`${panel}/`)).text();
  const script = /\/assets\/[^"]*\.js/.exec(page)?.[0];
  check("serves the admin panel", script !== undefined && (await fetch(`${panel}${script}`)).ok);

  let cookie = "";
  const call = async (method, path, body) => {
    const reply = await fetch(`${panel}${path}`, {
      method,
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify(body),
    });
    const set = reply.headers.getSetCookie().map((line) => line.split(";")[0]);
    if (set.length > 0) cookie = set.join("; ");
    return reply.status;
  };
  check("signs in with it", (await call("POST", "/api/sign-in", { name: "admin", password })) === 200);
  await call("POST", "/api/password", { next: "four random words here" });
  check("is found by nobody before it is set up", (await foundAt()) === null);
  check("takes players at home", (await call("PATCH", "/api/settings", { reach: "home" })) === 200);
  await until("games on the network to find it", foundAt);
  console.log("ok  is found on the network once it is for players at home");

  const data = join(home, ...DATA);
  check("keeps its data in the user's own folder", existsSync(join(data, "admin.sqlite")), data);
  if (!windows) check("keeps it from the computer's other users", (statSync(data).mode & 0o077) === 0);
  check(
    "keeps nothing in its own",
    !readdirSync(folder).includes("data") && !readdirSync(dir).includes("data"),
    readdirSync(folder).join(", "),
  );

  const twice = { ...env, PORT: String(Number(port) + 100), ADMIN_PORT: String(Number(adminPort) + 100) };
  second = spawn(program, args, { ...how, env: twice, cwd: dir, stdio: ["ignore", "pipe", "pipe"] });
  let said = "";
  for (const stream of [second.stdout, second.stderr]) stream.on("data", (data) => void (said += data));
  await until("a second start to answer", () => /is running already|listening on/.test(said));
  check("won't run twice over the same data", said.includes("one is running already"), said);

  await stop(child);
  const [again, resetArgs, resetHow] = command(folder, "reset-admin");
  const reset = spawnSync(again, resetArgs, { ...resetHow, env, cwd: dir, encoding: "utf8" });
  check("makes a new one-time password", reset.stdout.includes("New one-time password for admin:"), reset.stderr);
} catch (error) {
  console.error(`--- what the server printed\n${output}---`);
  throw error;
} finally {
  await stop(second);
  await stop(child);
  rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}

async function stop(server) {
  const running = () => server.exitCode === null && server.signalCode === null;
  if (!server || !running()) return;
  // The start file waits for the server: on Windows both have to go.
  if (windows) spawnSync("taskkill", ["/pid", String(server.pid), "/t", "/f"]);
  else server.kill("SIGTERM");
  await until("the server to stop", () => !running());
}
