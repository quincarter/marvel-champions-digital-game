#!/usr/bin/env node
/**
 * Runs a LAN game's server (`lan-server.ts`) for the desktop app, which starts it when the player hosts on their network
 * (`packages/client/src-tauri/src/lan.rs`). Prints one JSON line once it listens, `{ port, addresses, discovery }`, and
 * logs to stderr. It ends when its stdin does: the app holds the other end, so it goes with the app, also after a crash.
 *
 * Built into its own file, `dist/lan-server.mjs`. A server for the internet is `main.ts`, which always has a password.
 */
import { startLanServer } from "./lan-server.js";

// An event's failure is already caught and logged by the host; whatever is left must not end everybody's game.
process.on("unhandledRejection", (reason) => console.error("unhandled rejection:", reason));

const server = await startLanServer({ log: (line) => console.error(line) });
process.stdout.write(
  `${JSON.stringify({ port: server.port, addresses: server.addresses, discovery: server.discoveryPort !== null })}\n`,
);

let stopping = false;
const stop = (): void => {
  if (stopping) return;
  stopping = true;
  server.close().then(
    () => process.exit(0),
    () => process.exit(1),
  );
};
process.stdin.on("end", stop).on("close", stop).on("error", stop).resume();
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
