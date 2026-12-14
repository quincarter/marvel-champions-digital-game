/**
 * The password of a self-hosted room server (`@mc/room-server`). Nobody makes, finds, joins, watches or lists rooms on one
 * without it. The official server has none and answers none of this.
 *
 * `POST /access` with `{ "password": "…" }` answers `{ "token": "…" }`, 401 for a wrong password or 429 after too many.
 * Where the server asks for a recovery code or an account too (`join` in its `/health`), a `pass` goes with it
 * (`server-pass-protocol.ts`): 403 `join` when it is missing or not enough, 403 `pass` when it is no good (any more), and
 * 503 `service` when the server could not check it.
 * The token goes with every later call: `Authorization: Bearer <token>`, and on a WebSocket, where a browser can set no
 * header, as a subprotocol next to `ROOM_SUBPROTOCOL` (the one the server picks). It never goes in an address, which
 * proxies write to their logs. A new password makes every token useless.
 */
export const ROOM_ACCESS_PATH = "/access";
export const ROOM_SUBPROTOCOL = "mc-room";
const ACCESS_SUBPROTOCOL = "mc-access.";
/** A socket without a good token is opened and closed at once with this code: a browser shows a page no refused upgrade's reason. */
export const ROOM_ACCESS_CLOSE_CODE = 4401;
/**
 * A socket from an address an admin blocked (#1454) is opened and closed the same way. The close reason says what is
 * blocked: the whole server, or only the room it asked for. A call by HTTP is answered 403 with the reason below.
 */
export const ROOM_BLOCKED_CLOSE_CODE = 4403;
export const ROOM_BLOCKED_REASON = "blocked";
export const ROOM_JOIN_REASON = "join";
export type RoomBlockScope = "server" | "room";

export const MIN_SERVER_PASSWORD_LENGTH = 8;
export const MAX_SERVER_PASSWORD_LENGTH = 128;
/** The same in UTF-16 units, which fields and `length` count: a character such as an emoji takes two. */
export const MAX_SERVER_PASSWORD_UNITS = MAX_SERVER_PASSWORD_LENGTH * 2;

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
export const isRoomAccessToken = (value: unknown): value is string =>
  typeof value === "string" && TOKEN_PATTERN.test(value);

/** What a socket offers to be let in. */
export const accessSubprotocols = (token: string): string[] => [ROOM_SUBPROTOCOL, `${ACCESS_SUBPROTOCOL}${token}`];

/** The token among the subprotocols a socket offered (the raw header), or null. */
export function tokenInSubprotocols(header: string | undefined): string | null {
  const offered = (header ?? "").split(",").map((part) => part.trim());
  const token = offered.find((part) => part.startsWith(ACCESS_SUBPROTOCOL))?.slice(ACCESS_SUBPROTOCOL.length);
  return isRoomAccessToken(token) ? token : null;
}
