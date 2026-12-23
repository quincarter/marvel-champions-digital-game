#!/usr/bin/env node
/**
 * Runs the room server from the command line or a container. Settings come from the environment:
 *
 *   PORT                    port to listen on (default 8787)
 *   HOST                    address to bind (default 0.0.0.0, every interface)
 *   DATA_DIR                folder for the SQLite file rooms.sqlite (default ./data)
 *   SERVER_NAME             name the game shows for this server (default: the one set in the admin panel, or "Room server")
 *   SERVER_PASSWORD         password players type to use this server, 8 to 128 characters (default: the one set in the admin
 *                           panel, or one made at the first start and printed at every start)
 *   WHO_CAN_JOIN            what is asked of players besides the password: "name" (nothing more), "code" (a recovery code
 *                           or an account) or "account" (default: the one set in the admin panel, or "name")
 *   OFFICIAL_SERVICE_URL    the service that confirms codes and accounts (default: the official one; a build from source
 *                           has none)
 *   ALLOWED_ORIGINS         comma-separated origins allowed to use it (default: the game's sites and apps)
 *   TRUST_PROXY             "true" to read the client address from X-Forwarded-For (only behind your own proxy), "false" to
 *                           never; either one locks "Behind a proxy" in the admin panel. Unset or empty: the panel's setting
 *                           (off until an owner turns it on)
 *   MAX_ROOM_PARTICIPANTS   people one room holds (default 25)
 *   MAX_ROOM_MESSAGE_BYTES  bytes in one room message (default 65536)
 *   MAX_ROOM_LOG_BYTES      bytes of commands one table holds (default 8 MiB)
 *   SEND_BUFFER_BYTES       bytes all sockets may have waiting to go out (default 256 MiB)
 *   ROOMS_PER_IP_PER_DAY    rooms one network address may create per 24 hours (default 20)
 *   ROOM_LOOKUPS_PER_IP_PER_HOUR  room codes one network address may look up per hour (default 60)
 *   ADMIN_PORT              port for the admin panel (src/admin/server.ts); off unless set
 *   ADMIN_HOST              address the admin port binds (default 127.0.0.1, this machine only)
 *   ADMIN_TRUST_PROXY       "true" to count wrong passwords by X-Forwarded-For (only when your own proxy is the one way in)
 *   CHECK_FOR_UPDATES       "false" to never ask GitHub whether a newer release is out, "true" to always; either one locks
 *                           the switch in the admin panel (default: the panel's setting, on). Only with ADMIN_PORT, and
 *                           only a release asks (src/updates.ts)
 *   IN_CONTAINER            "true" in the image (Dockerfile); Docker's and Podman's own marks are looked for too
 *   FROM_DOWNLOAD           "true" in the Windows, macOS and Linux downloads (native-main.ts): how an update is told to be had
 *
 * The admin panel's own settings (name, password, who can join, Live now, Find on home network, Behind a proxy,
 * update notices, the public address) are kept in DATA_DIR/settings.json; what the environment sets wins and is shown
 * there as locked. The panel's Network page tests the saved address (`address-test.ts`). The logo and background an owner
 * uploads are the files branding-logo and branding-background in DATA_DIR (`branding.ts`). Backups of the rooms, which an
 * owner makes there or has made every day, are in DATA_DIR/backups, and what makes them good for this server alone is in
 * DATA_DIR/backups.json (`backups/backups.ts`).
 *
 * `room-server.mjs reset-admin [user]` gives an owner of the admin port a new one-time password, and prints it.
 */

import { createHash } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { join, resolve } from "node:path";
import { ensureFirstAdmin, FIRST_ADMIN, resetAdmin } from "./admin/first-admin.js";
import { createAdminServer, type AdminServer } from "./admin/server.js";
import { canHashPasswords } from "./admin/passwords.js";
import { AdminStore } from "./admin/store.js";
import { Backups } from "./backups/backups.js";
import { Branding } from "./branding.js";
import { lockDataFolder } from "./data-folder-lock.js";
import { homeAddresses } from "./home-addresses.js";
import { HomeFinder } from "./home-finder.js";
import { officialService } from "./official-service.js";
import { createRoomServer } from "./server.js";
import { ServerPasses } from "./server-passes.js";
import { ServerSettings } from "./settings.js";
import { UpdateCheck } from "./updates.js";
import { SERVER_VERSION } from "./version.js";

const positive = (value: string | undefined): number | undefined => {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
};

const env = process.env;
const dataDir = resolve(env.DATA_DIR ?? "data");
const adminDatabase = join(dataDir, "admin.sqlite");

const ADMIN_NEEDS_NODE = `The admin port needs Node 24.7 or later; this is ${process.version}.`;

if (process.argv[2] === "reset-admin") {
  if (!canHashPasswords()) {
    console.error(ADMIN_NEEDS_NODE);
    process.exit(1);
  }
  // Opening it would make an empty one in whatever folder this was run from.
  if (!existsSync(adminDatabase)) {
    console.error(
      `There is no admin.sqlite in ${dataDir}. Run this in the folder the server is started from, with the`,
    );
    console.error(
      'same DATA_DIR: the server\'s log names its folder ("data in ..."). Its first start with ADMIN_PORT makes it.',
    );
    process.exit(1);
  }
  const store = new AdminStore(adminDatabase);
  const reset = await resetAdmin(store, Date.now(), process.argv[3]);
  store.close();
  if (reset) console.log(`New one-time password for ${reset.name}: ${reset.password}`);
  else console.error("There is no such owner. Start the server with ADMIN_PORT set to make the first one.");
  process.exit(reset ? 0 : 1);
}
mkdirSync(dataDir, { recursive: true });
/** Held until the process ends. */
const dataLock = lockDataFolder(join(dataDir, "running.lock"));
if (!dataLock) {
  console.error(`The server did not start: one is running already with the data in ${dataDir}.`);
  console.error("Use that one, or set DATA_DIR to another folder (and PORT and ADMIN_PORT) for a second server.");
  process.exit(1);
}

const port = positive(env.PORT) ?? 8787;
const host = env.HOST ?? "0.0.0.0";
/** Inside a container the machine's addresses and the port it is published on can't be seen, and its own lead nowhere. */
const inContainer = env.IN_CONTAINER === "true" || existsSync("/.dockerenv") || existsSync("/run/.containerenv");

const maxRoomMessageBytes = positive(env.MAX_ROOM_MESSAGE_BYTES);
const maxRoomLogBytes = positive(env.MAX_ROOM_LOG_BYTES);
const sendBytes = positive(env.SEND_BUFFER_BYTES);

const service = officialService();
let settings: ServerSettings;
try {
  settings = new ServerSettings(dataDir, env, inContainer ? null : port, service, port);
} catch (error) {
  console.error("The server did not start:", error instanceof Error ? error.message : String(error));
  process.exit(1);
}
const server = createRoomServer({
  access: settings.access,
  join: settings.join,
  passes: new ServerPasses({ id: settings.id, service, log: (line) => console.log(line) }),
  name: settings.name,
  database: join(dataDir, "rooms.sqlite"),
  branding: new Branding(dataDir),
  trustProxy: settings.proxy,
  liveList: settings.liveList,
  roomsNeedPassword: settings.roomsNeedPassword,
  welcome: settings.welcome,
  allowedMods: settings.roomMods,
  ...(env.ALLOWED_ORIGINS ? { allowedOrigins: env.ALLOWED_ORIGINS } : {}),
  maxRoomParticipants: settings.limit("maxRoomParticipants"),
  ...(maxRoomMessageBytes ? { maxRoomMessageBytes } : {}),
  ...(maxRoomLogBytes ? { maxRoomLogBytes } : {}),
  roomsPerIpPerDay: settings.limit("roomsPerIpPerDay"),
  roomLookupsPerIpPerHour: settings.limit("roomLookupsPerIpPerHour"),
  ...(sendBytes ? { queueLimits: { sendBytes } } : {}),
});

const bound = await server.listen(port, host).catch((error: unknown) => {
  if ((error as NodeJS.ErrnoException | null)?.code !== "EADDRINUSE") throw error;
  console.error(`The server did not start: another program uses port ${port}. PORT sets another one.`);
  process.exit(1);
});
console.log(`Room server ${SERVER_VERSION} listening on ${host}:${bound}, data in ${dataDir}`);
if (settings.join !== "name" && service === null) {
  console.log(
    "Players need a recovery code or an account, but OFFICIAL_SERVICE_URL is not set, so nobody new can be let in.",
  );
}
if (settings.access.made) {
  console.log(
    `Password for players: ${settings.access.password} (choose your own in the admin panel or SERVER_PASSWORD)`,
  );
}

const everyInterface = host === "0.0.0.0" || host === "::";
/** Games' questions are broadcasts, which reach neither a container nor a server that listens on one address. */
const canBeFound = everyInterface && !inContainer;
/** Of the server's own id, which stays between it and the official service. */
const finderId = createHash("sha256").update(settings.id).digest("hex").slice(0, 32);
const finder = new HomeFinder({
  id: finderId,
  port: bound,
  name: () => settings.name,
  addresses: () => homeAddresses(networkInterfaces(), bound).map((url) => new URL(url).hostname),
  log: (line) => console.log(line),
});
await finder.set(canBeFound && settings.findable);

let admin: AdminServer | undefined;
let adminStore: AdminStore | undefined;
let backups: Backups | undefined;

const startAdmin = async (): Promise<void> => {
  const adminPort = positive(env.ADMIN_PORT);
  if (!adminPort) throw new Error(`ADMIN_PORT is not a port: ${env.ADMIN_PORT}`);
  if (!canHashPasswords()) throw new Error(ADMIN_NEEDS_NODE);
  const adminHost = env.ADMIN_HOST ?? "127.0.0.1";
  adminStore = new AdminStore(adminDatabase);
  const password = await ensureFirstAdmin(adminStore, Date.now());
  if (password) {
    console.log(`To set up this server, sign in to the admin panel as ${FIRST_ADMIN}, one-time password ${password}`);
    console.log("(Each start makes a new one until you have chosen your own. Those printed before no longer work.)");
  }
  admin = createAdminServer({
    store: adminStore,
    rooms: server,
    settings,
    ...(backups ? { backups } : {}),
    inContainer,
    fromDownload: env.FROM_DOWNLOAD === "true",
    canBeFound,
    findPortTaken: () => finder.portTaken,
    settingsChanged: () => finder.set(canBeFound && settings.findable),
    updates: new UpdateCheck({ version: SERVER_VERSION }),
    homeAddresses: () => (inContainer || !everyInterface ? [] : homeAddresses(networkInterfaces(), bound)),
    trustProxy: env.ADMIN_TRUST_PROXY === "true",
  });
  const adminBound = await admin.listen(adminPort, adminHost);
  console.log(`Admin port listening on ${adminHost}:${adminBound}`);
  if (!inContainer && ["127.0.0.1", "0.0.0.0", "localhost", "::", "::1"].includes(adminHost)) {
    console.log(`Open the admin panel on this computer: http://localhost:${adminBound}`);
  }
};
// Turned on in the panel, the daily backup goes on without it.
if (env.ADMIN_PORT || existsSync(join(dataDir, "backups.json"))) {
  try {
    backups = new Backups({ dataDir, serverId: settings.id, storage: server.storage });
  } catch (error) {
    console.error("Backups are not available:", String(error));
  }
}
if (env.ADMIN_PORT) {
  // Whatever is wrong with the admin port, the rooms stay open.
  await startAdmin().catch((error: unknown) => console.error("The admin port did not start:", String(error)));
}
backups?.start(() => adminStore?.log("server", "back-up", Date.now()));

let stopping = false;
const stop = (signal: string) => {
  if (stopping) return;
  stopping = true;
  console.log(`${signal}: closing`);
  const closing = async () => {
    if (admin?.http.listening) await admin.close();
    await backups?.close();
    adminStore?.close();
    await finder.set(false);
    await server.close();
    dataLock.release();
  };
  closing().then(
    () => process.exit(0),
    () => process.exit(1),
  );
};
// A backstop: every event's failure is already caught and logged by the host, so this should never fire. If it does,
// log it and keep serving the other rooms rather than stopping them all.
process.on("unhandledRejection", (reason) => console.error("unhandled rejection:", reason));
process.on("SIGINT", () => stop("SIGINT"));
process.on("SIGTERM", () => stop("SIGTERM"));
// Windows says so when the server's window is closed. Elsewhere it stays as it is, since `nohup` counts on that.
if (process.platform === "win32") process.on("SIGHUP", () => stop("SIGHUP"));
