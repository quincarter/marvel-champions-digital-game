/**
 * How games on one network find each other's LAN rooms (GitHub issue #956): a player's game sends `LAN_PROBE` as a UDP
 * broadcast to `LAN_DISCOVERY_PORT`, and every LAN game's server (`packages/room-server/src/lan-main.ts`) sends one
 * announcement straight back to whoever asked. The asker takes the address from the answer itself, so a host never has to
 * know which of its own addresses the others can reach.
 *
 * Asked and answered rather than announced on a timer: a firewall lets the answer to a question in, so only the host is
 * ever asked to allow connections. The native shells only carry the bytes; what they mean is decided here.
 */
import { ROOM_PROTOCOL_VERSION } from "./room-protocol.js";

/** Where a LAN game's server takes players, when nothing else on the machine has the port. */
export const LAN_PORT = 8790;
/** Where it listens for `LAN_PROBE`. */
export const LAN_DISCOVERY_PORT = 47_624;
export const LAN_PROBE = "mc-lan?";
/** The longest answer worth reading. */
export const LAN_ANNOUNCEMENT_MAX = 512;

export interface LanAnnouncement {
  /** One server's own id for as long as it runs: a machine on two networks answers from two addresses. */
  readonly id: string;
  readonly port: number;
  readonly version: string;
  readonly protocol: number;
}

const TAG = "mc-lan";

export const lanAnnouncement = (server: Omit<LanAnnouncement, "protocol">): string =>
  JSON.stringify({ kind: TAG, ...server, protocol: ROOM_PROTOCOL_VERSION });

/** An answer to the probe, or null for anything else that arrived: any machine on the network can send to the asker. */
export function parseLanAnnouncement(text: string): LanAnnouncement | null {
  if (text.length > LAN_ANNOUNCEMENT_MAX) return null;
  try {
    const value = JSON.parse(text) as { readonly [key: string]: unknown } | null;
    if (value?.kind !== TAG) return null;
    const { id, port, version, protocol } = value;
    if (typeof id !== "string" || !/^[\w-]{8,64}$/.test(id)) return null;
    if (typeof port !== "number" || !Number.isInteger(port) || port < 1 || port > 65_535) return null;
    if (typeof version !== "string" || version.length > 40 || typeof protocol !== "number") return null;
    return { id, port, version, protocol };
  } catch {
    return null;
  }
}
