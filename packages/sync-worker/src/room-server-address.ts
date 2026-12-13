/** A self-hosted room server's name and address, as both the game and the server (`@mc/room-server`) read them. */

/** Characters of a server's name the game shows. */
export const MAX_SERVER_NAME_LENGTH = 40;
/** The longest address the setting keeps. */
export const MAX_ROOM_SERVER_LENGTH = 200;

/**
 * A typed address made into the base URL the room calls are built on, or null when it is not one: `https://` is
 * added when no scheme is typed, only http and https are taken, and a query, fragment or user name is refused. A path
 * is kept (a server behind a proxy on a sub-path) without its trailing slash.
 */
export function normalizeRoomServer(input: string): string | null {
  const typed = input.trim();
  if (typed === "" || typed.length > MAX_ROOM_SERVER_LENGTH || /\s/.test(typed)) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password || url.search || url.hash || url.hostname === "") return null;
  return `${url.origin}${url.pathname.replace(/\/+$/, "")}`;
}
