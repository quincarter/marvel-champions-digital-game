#!/usr/bin/env node
/**
 * Runs the room server from the command line or a container. Settings come from the environment:
 *
 *   PORT                    port to listen on (default 8787)
 *   HOST                    address to bind (default 0.0.0.0, every interface)
 *   DATA_DIR                folder for the SQLite file rooms.sqlite (default ./data)
 *   SERVER_NAME             name the game shows for this server (default "Room server")
 *   SERVER_PASSWORD         password players type to use this server, 8 to 128 characters (default: one made at the first
 *                           start, kept in DATA_DIR/access.json and printed at every start)
 *   ALLOWED_ORIGINS         comma-separated origins allowed to use it (default: the game's sites and apps)
 *   TRUST_PROXY             "true" to read the client address from X-Forwarded-For (only behind your own proxy)
 *   MAX_ROOM_PARTICIPANTS   people one room holds (default 25)
 *   MAX_ROOM_MESSAGE_BYTES  bytes in one room message (default 65536)
 *   MAX_ROOM_LOG_BYTES      bytes of commands one table holds (default 8 MiB)
 *   SEND_BUFFER_BYTES       bytes all sockets may have waiting to go out (default 256 MiB)
 *   ROOMS_PER_IP_PER_DAY    rooms one network address may create per 24 hours (default 20)
 *   ROOM_LOOKUPS_PER_IP_PER_HOUR  room codes one network address may look up per hour (default 60)
 *   ADMIN_PORT              port for the admin panel (src/admin/server.ts); off unless set
 *   ADMIN_HOST              address the admin port binds (default 127.0.0.1, this machine only)
 *   ADMIN_TRUST_PROXY       "true" to count wrong passwords by X-Forwarded-For (only when your own proxy is the one way in)
 *
 * `room-server.mjs reset-admin [user]` gives an owner of the admin port a new one-time password, and prints it.
 */

import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { ensureFirstAdmin, FIRST_ADMIN, resetAdmin } from "./admin/first-admin.js";
import { createAdminServer, type AdminServer } from "./admin/server.js";
import { canHashPasswords } from "./admin/passwords.js";
import { AdminStore } from "./admin/store.js";
import { serverPassword, type ServerPassword } from "./access.js";
import { createRoomServer } from "./server.js";
import { SERVER_VERSION } from "./version.js";

const positive = (value: string | undefined): number | undefined => {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
};

const env = process.env;
const dataDir = resolve(env.DATA_DIR ?? "data");
mkdirSync(dataDir, { recursive: true });
const adminDatabase = join(dataDir, "admin.sqlite");

const ADMIN_NEEDS_NODE = `The admin port needs Node 24.7 or later; this is ${process.version}.`;

if (process.argv[2] === "reset-admin") {
  if (!canHashPasswords()) {
    console.error(ADMIN_NEEDS_NODE);
    process.exit(1);
  }
  const store = new AdminStore(adminDatabase);
  const reset = await resetAdmin(store, Date.now(), process.argv[3]);
  store.close();
  if (reset) console.log(`New one-time password for ${reset.name}: ${reset.password}`);
  else console.error("There is no such owner. Start the server with ADMIN_PORT set to make the first one.");
  process.exit(reset ? 0 : 1);
}

const port = positive(env.PORT) ?? 8787;
const host = env.HOST ?? "0.0.0.0";

const maxRoomParticipants = positive(env.MAX_ROOM_PARTICIPANTS);
const maxRoomMessageBytes = positive(env.MAX_ROOM_MESSAGE_BYTES);
const maxRoomLogBytes = positive(env.MAX_ROOM_LOG_BYTES);
const sendBytes = positive(env.SEND_BUFFER_BYTES);
const roomsPerIpPerDay = positive(env.ROOMS_PER_IP_PER_DAY);
const roomLookupsPerIpPerHour = positive(env.ROOM_LOOKUPS_PER_IP_PER_HOUR);

let access: ServerPassword;
try {
  access = serverPassword(join(dataDir, "access.json"), env.SERVER_PASSWORD);
} catch (error) {
  console.error("The server did not start:", error instanceof Error ? error.message : String(error));
  process.exit(1);
}
const server = createRoomServer({
  access,
  database: join(dataDir, "rooms.sqlite"),
  trustProxy: env.TRUST_PROXY === "true",
  ...(env.SERVER_NAME ? { name: env.SERVER_NAME } : {}),
  ...(env.ALLOWED_ORIGINS ? { allowedOrigins: env.ALLOWED_ORIGINS } : {}),
  ...(maxRoomParticipants ? { maxRoomParticipants } : {}),
  ...(maxRoomMessageBytes ? { maxRoomMessageBytes } : {}),
  ...(maxRoomLogBytes ? { maxRoomLogBytes } : {}),
  ...(roomsPerIpPerDay ? { roomsPerIpPerDay } : {}),
  ...(roomLookupsPerIpPerHour ? { roomLookupsPerIpPerHour } : {}),
  ...(sendBytes ? { queueLimits: { sendBytes } } : {}),
});

const bound = await server.listen(port, host);
console.log(`Room server ${SERVER_VERSION} listening on ${host}:${bound}, data in ${dataDir}`);
if (access.made) console.log(`Password for players: ${access.password} (set SERVER_PASSWORD to choose your own)`);

let admin: AdminServer | undefined;
let adminStore: AdminStore | undefined;

const startAdmin = async (): Promise<void> => {
  const adminPort = positive(env.ADMIN_PORT);
  if (!adminPort) throw new Error(`ADMIN_PORT is not a port: ${env.ADMIN_PORT}`);
  if (!canHashPasswords()) throw new Error(ADMIN_NEEDS_NODE);
  const adminHost = env.ADMIN_HOST ?? "127.0.0.1";
  adminStore = new AdminStore(adminDatabase);
  const password = await ensureFirstAdmin(adminStore, Date.now());
  // Before listening: if the port is taken the user is already made, and this is the only time the password is known.
  if (password) console.log(`First admin sign-in: user ${FIRST_ADMIN}, one-time password ${password}`);
  admin = createAdminServer({
    store: adminStore,
    rooms: server,
    trustProxy: env.ADMIN_TRUST_PROXY === "true",
  });
  console.log(`Admin port listening on ${adminHost}:${await admin.listen(adminPort, adminHost)}`);
};
if (env.ADMIN_PORT) {
  // Whatever is wrong with the admin port, the rooms stay open.
  await startAdmin().catch((error: unknown) => console.error("The admin port did not start:", String(error)));
}

let stopping = false;
const stop = (signal: string) => {
  if (stopping) return;
  stopping = true;
  console.log(`${signal}: closing`);
  const closing = async () => {
    if (admin?.http.listening) await admin.close();
    adminStore?.close();
    await server.close();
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
