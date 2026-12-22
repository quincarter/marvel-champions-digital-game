/**
 * How games on one network find each other's LAN rooms (GitHub issue #956): a player's game sends `LAN_PROBE` as a UDP
 * broadcast to `LAN_DISCOVERY_PORT`, and every LAN game's server (`packages/room-server/src/lan-main.ts`) sends one
 * announcement straight back to whoever asked. The asker takes the address from the answer itself, so a host never has to
 * know which of its own addresses the others can reach.
 *
 * Asked and answered rather than announced on a timer: a firewall lets the answer to a question in, so only the host is
 * ever asked to allow connections. The native shells only carry the bytes; what they mean is decided here.
 *
 * A self-hosted room server for a home network (#1454) answers the same question with a `HomeServerAnnouncement`. It is
 * told apart from a LAN game's because it has a password and is there for every room, not one: a game from before it
 * leaves it out.
 */
import { ROOM_PROTOCOL_VERSION } from "./room-protocol.js";
import { MAX_SERVER_NAME_LENGTH } from "./room-server-address.js";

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

/** A self-hosted room server that can be found on the network it is on. */
export interface HomeServerAnnouncement extends LanAnnouncement {
  /** What its owner called it. */
  readonly name: string;
  /** Its addresses on the home network, of those it may answer from: a virtual machine's leads nowhere else. */
  readonly addresses: readonly string[];
}

/** As many as fit in an answer beside the longest name. */
const HOME_ADDRESSES_MAX = 4;

const TAG = "mc-lan";
const HOME_TAG = "mc-home";

export const lanAnnouncement = (server: Omit<LanAnnouncement, "protocol">): string =>
  JSON.stringify({ kind: TAG, ...server, protocol: ROOM_PROTOCOL_VERSION });

/** One line of plain characters, no longer than the game shows. */
const cleanServerName = (name: string): string =>
  [
    ...name
      .replace(/\p{Cf}/gu, "")
      .replace(/[\s\p{Cc}]+/gu, " ")
      .trim(),
  ]
    .slice(0, MAX_SERVER_NAME_LENGTH)
    .join("");

export const homeServerAnnouncement = ({
  name,
  addresses,
  ...server
}: Omit<HomeServerAnnouncement, "protocol">): string =>
  JSON.stringify({
    kind: HOME_TAG,
    ...server,
    name: cleanServerName(name),
    addresses: addresses.slice(0, HOME_ADDRESSES_MAX),
    protocol: ROOM_PROTOCOL_VERSION,
  });

/** A LAN game's answer to the probe, or null for anything else that arrived: any machine on the network can send to the asker. */
export const parseLanAnnouncement = (text: string): LanAnnouncement | null => parsed(text, TAG);

/** A self-hosted server's answer to the probe, or null for anything else. */
export function parseHomeServerAnnouncement(text: string): HomeServerAnnouncement | null {
  const server = parsed(text, HOME_TAG);
  if (!server) return null;
  const { name, addresses } = JSON.parse(text) as { readonly name?: unknown; readonly addresses?: unknown };
  const cleaned = typeof name === "string" ? cleanServerName(name) : "";
  if (cleaned === "") return null;
  const own = Array.isArray(addresses) ? addresses.filter((address) => typeof address === "string") : [];
  return { ...server, name: cleaned, addresses: own };
}

function parsed(text: string, tag: string): LanAnnouncement | null {
  if (text.length > LAN_ANNOUNCEMENT_MAX) return null;
  try {
    const value = JSON.parse(text) as { readonly [key: string]: unknown } | null;
    if (value?.kind !== tag) return null;
    const { id, port, version, protocol } = value;
    if (typeof id !== "string" || !/^[\w-]{8,64}$/.test(id)) return null;
    if (typeof port !== "number" || !Number.isInteger(port) || port < 1 || port > 65_535) return null;
    if (typeof version !== "string" || version.length > 40 || typeof protocol !== "number") return null;
    return { id, port, version, protocol };
  } catch {
    return null;
  }
}
