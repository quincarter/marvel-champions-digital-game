/**
 * The server a game link names (#1456): `&server=<address>` after the room in a `#join=` or `#watch=` link, and
 * `?server=<address>` in the desktop app's. Both kinds of link write and read it here, so they agree.
 */
import { normalizeRoomServer } from "@mc/sync-worker/room-server-address";

/** What a link calls the official server: each build knows its address. */
export const OFFICIAL_SERVER = "official";

const PART = "server=";

/**
 * The address as a link carries it: `https://` goes without saying (`normalizeRoomServer` puts it back), except for a
 * server whose name is the word for the official one.
 */
export const serverInLink = (server: string): string => {
  const short = server.replace(/^https:\/\//, "");
  return short === OFFICIAL_SERVER ? server : short;
};

/** `link` (or its value) with the server after it: `#watch=<id>&server=rooms.example.com`. */
export const withServer = (link: string, server: string): string =>
  `${link}&${PART}${encodeURIComponent(serverInLink(server))}`;

/** Whether a link made here says which server it is on. */
export const namesServer = (link: string): boolean => link.includes(`&${PART}`);

/** `link` naming the official server. */
export const withOfficialServer = (link: string): string => `${link}&${PART}${OFFICIAL_SERVER}`;

/**
 * A link's value split into the room and its server: a self-hosted one's base URL, `OFFICIAL_SERVER`, or null when it
 * names none. Null for a link that names something that is not a server's address.
 */
export function splitLinkServer(value: string): { readonly room: string; readonly server: string | null } | null {
  const [room = "", ...rest] = value.split("&");
  const named = rest.find((part) => part.startsWith(PART));
  if (named === undefined) return { room, server: null };
  try {
    const name = decodeURIComponent(named.slice(PART.length));
    const server = name === OFFICIAL_SERVER ? name : normalizeRoomServer(name);
    return server ? { room, server } : null;
  } catch {
    return null;
  }
}
