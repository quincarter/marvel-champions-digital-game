#!/usr/bin/env node
/**
 * Runs the room server from the command line or a container. Settings come from the environment:
 *
 *   PORT                    port to listen on (default 8787)
 *   HOST                    address to bind (default 0.0.0.0, every interface)
 *   DATA_DIR                folder for the SQLite file rooms.sqlite (default ./data)
 *   SERVER_NAME             name the game shows for this server (default "Room server")
 *   ALLOWED_ORIGINS         comma-separated origins allowed to use it (default: the game's sites and apps)
 *   TRUST_PROXY             "true" to read the client address from X-Forwarded-For (only behind your own proxy)
 *   MAX_ROOM_PARTICIPANTS   people one room holds (default 25)
 *   MAX_ROOM_MESSAGE_BYTES  bytes in one room message (default 65536)
 *   MAX_ROOM_LOG_BYTES      bytes of commands one table holds (default 8 MiB)
 *   SEND_BUFFER_BYTES       bytes all sockets may have waiting to go out (default 256 MiB)
 *   ROOMS_PER_IP_PER_DAY    rooms one network address may create per 24 hours (default 20)
 *   ROOM_LOOKUPS_PER_IP_PER_HOUR  room codes one network address may look up per hour (default 60)
 */

import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { createRoomServer } from "./server.js";
import { SERVER_VERSION } from "./version.js";

const positive = (value: string | undefined): number | undefined => {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
};

const env = process.env;
const dataDir = resolve(env.DATA_DIR ?? "data");
mkdirSync(dataDir, { recursive: true });
const port = positive(env.PORT) ?? 8787;
const host = env.HOST ?? "0.0.0.0";

const maxRoomParticipants = positive(env.MAX_ROOM_PARTICIPANTS);
const maxRoomMessageBytes = positive(env.MAX_ROOM_MESSAGE_BYTES);
const maxRoomLogBytes = positive(env.MAX_ROOM_LOG_BYTES);
const sendBytes = positive(env.SEND_BUFFER_BYTES);
const roomsPerIpPerDay = positive(env.ROOMS_PER_IP_PER_DAY);
const roomLookupsPerIpPerHour = positive(env.ROOM_LOOKUPS_PER_IP_PER_HOUR);
const server = createRoomServer({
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

let stopping = false;
const stop = (signal: string) => {
  if (stopping) return;
  stopping = true;
  console.log(`${signal}: closing`);
  server.close().then(
    () => process.exit(0),
    () => process.exit(1),
  );
};
// A backstop: every event's failure is already caught and logged by the host, so this should never fire. If it does,
// log it and keep serving the other rooms rather than stopping them all.
process.on("unhandledRejection", (reason) => console.error("unhandled rejection:", reason));
process.on("SIGINT", () => stop("SIGINT"));
process.on("SIGTERM", () => stop("SIGTERM"));
