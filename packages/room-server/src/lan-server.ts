/**
 * A LAN game's server (GitHub issue #956): the room server without a password, for players on the same network, plus the
 * answer to `LAN_PROBE` that puts its rooms in their "LAN games" list. Rooms live in memory: the host's game runs on the
 * same machine, so when the server goes there is no host to come back to.
 */
import { randomUUID } from "node:crypto";
import { createSocket, type Socket } from "node:dgram";
import { networkInterfaces } from "node:os";
import { LAN_DISCOVERY_PORT, LAN_PORT, LAN_PROBE, lanAnnouncement } from "@mc/sync-worker/lan-protocol";
import { homeAddresses } from "./home-addresses.js";
import { hostReach } from "./host-reach.js";
import { createRoomServer, type RoomServer } from "./server.js";
import { SERVER_VERSION } from "./version.js";

/** A game night's worth: the limits are there for strangers on the internet, who can't reach this server. */
const ROOMS_PER_DAY = 1_000;
const LOOKUPS_PER_HOUR = 10_000;

export interface LanServer {
  readonly port: number;
  /** Where the others on the network can probably reach it, as `http://` addresses. */
  readonly addresses: readonly string[];
  /** Null when the discovery port was taken: players can still join by address. */
  readonly discoveryPort: number | null;
  close(): Promise<void>;
}

export interface LanServerOptions {
  readonly port?: number;
  readonly discoveryPort?: number;
  readonly host?: string;
  readonly log?: (line: string) => void;
}

const isPortTaken = (error: unknown): boolean =>
  ["EADDRINUSE", "EACCES"].includes((error as NodeJS.ErrnoException | null)?.code ?? "");

/** The usual port, so an address read out last time still works; any free one when something else has it. */
async function listen(
  make: () => RoomServer,
  port: number,
  host: string,
): Promise<{ server: RoomServer; port: number }> {
  const server = make();
  try {
    return { server, port: await server.listen(port, host) };
  } catch (error) {
    await server.close();
    if (!isPortTaken(error) || port === 0) throw error;
    return listen(make, 0, host);
  }
}

function answerProbes(announcement: string, port: number, host: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = createSocket("udp4");
    socket.once("error", (error) => {
      socket.close();
      reject(error);
    });
    socket.on("message", (message, from) => {
      if (message.toString("utf8") !== LAN_PROBE || hostReach(from.address) === "anywhere") return;
      socket.send(announcement, from.port, from.address, () => undefined);
    });
    socket.bind(port, host, () => {
      socket.removeAllListeners("error");
      // A peer that closed its socket before the answer got there: nothing to do about it.
      socket.on("error", () => undefined);
      resolve(socket);
    });
  });
}

export async function startLanServer(options: LanServerOptions = {}): Promise<LanServer> {
  const log = options.log ?? (() => undefined);
  const host = options.host ?? "0.0.0.0";
  const make = () =>
    createRoomServer({
      access: null,
      database: ":memory:",
      name: "LAN",
      roomsPerIpPerDay: ROOMS_PER_DAY,
      roomLookupsPerIpPerHour: LOOKUPS_PER_HOUR,
      log,
    });
  const { server, port } = await listen(make, options.port ?? LAN_PORT, host);
  const announcement = lanAnnouncement({ id: randomUUID(), port, version: SERVER_VERSION });
  const probes = await answerProbes(announcement, options.discoveryPort ?? LAN_DISCOVERY_PORT, host).catch(
    (error: unknown) => {
      log(`LAN games can't be found on their own: ${String(error)}`);
      return null;
    },
  );
  return {
    port,
    addresses: homeAddresses(networkInterfaces(), port),
    discoveryPort: probes?.address().port ?? null,
    close: async () => {
      probes?.close();
      await server.close();
    },
  };
}
