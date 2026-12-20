/**
 * Passes: how the official service tells a self-hosted room server that a player has a recovery code or an account
 * (GitHub issue #1454), for a server whose admin asks for one. The server never sees the code, the session or who the
 * player is.
 *
 *   GET  /sync/server-pass-key                 -> ServerPassKey: what a server checks passes with
 *   POST /sync/<spaceId>/server-pass { server } -> ServerPass, for whoever may use that sync space (`sync-protocol.ts`)
 *
 * A pass is for one server, works once and only for a moment. Its `player` is the same each time on that server and
 * another on every other, so two servers can't tell that they have the same player.
 *
 * A server's id is what it says it is. One that claimed another's could take a player's pass there before it runs out,
 * but would need that server's password too.
 */

/** What an admin asks of players besides the server's password: nothing (every player has a name), a recovery code or an account, or an account. */
export const WHO_CAN_JOIN = ["name", "code", "account"] as const;
export type WhoCanJoin = (typeof WHO_CAN_JOIN)[number];
export const isWhoCanJoin = (value: unknown): value is WhoCanJoin =>
  (WHO_CAN_JOIN as readonly unknown[]).includes(value);

/** What a pass says the player has. */
export type ServerPassVia = Exclude<WhoCanJoin, "name">;

/** Whether a player with `via` (null: only a name) may join where `join` is asked for. An account is worth a code too. */
export const meetsWhoCanJoin = (via: ServerPassVia | null, join: WhoCanJoin): boolean =>
  WHO_CAN_JOIN.indexOf(via ?? "name") >= WHO_CAN_JOIN.indexOf(join);

export const SERVER_PASS_KEY_PATH = "/sync/server-pass-key";
export const serverPassPath = (spaceId: string): string => `/sync/${spaceId}/server-pass`;

/** 128 random bits a room server makes for itself, lowercase hex. */
export const SERVER_ID_PATTERN = /^[0-9a-f]{32}$/;
/** 120 bits, unpadded base64url. */
export const SERVER_PLAYER_PATTERN = /^[A-Za-z0-9_-]{20}$/;
/**
 * The id a pass to list a room in the official server's Live now is made for (#1598, `RoomCapability` `list-pass`). The
 * official rooms check a pass against it, so a pass made for a self-hosted server can't list a room, and its `player` is
 * the host's id in the listing (`LiveRoomEntry.hostId`), the same for every room that account lists.
 */
export const LISTING_SERVER_ID = "0f6c6973742d6c6976652d6e6f773135";
/**
 * Where a listing pass comes from (#1598): only for an account, only for `LISTING_SERVER_ID`. The generic
 * `serverPassPath` refuses that id, so a self-hosted server that claims it can't collect a player's listing pass.
 */
export const listPassPath = (spaceId: string): string => `/sync/${spaceId}/list-pass`;

export const SERVER_PASS_TTL_MS = 2 * 60 * 1000;
/** How far a home server's clock may be off. */
export const SERVER_PASS_CLOCK_SLACK_MS = 5 * 60 * 1000;
export const MAX_SERVER_PASS_LENGTH = 512;

export interface ServerPassClaims {
  readonly server: string;
  readonly player: string;
  readonly via: ServerPassVia;
  /** Made up for this pass, so a server can take it once. */
  readonly id: string;
  readonly expiresAt: number;
}

export interface ServerPass {
  readonly pass: string;
}

export interface ServerPassKey {
  /** A raw Ed25519 public key, unpadded base64url. */
  readonly key: string;
}

const PREFIX = "mcp1";
const PASS_ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;

const toBase64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

/** Throws on anything that is not base64url. */
const fromBase64Url = (value: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), (ch) => ch.charCodeAt(0));

export async function signServerPass(claims: ServerPassClaims, key: CryptoKey): Promise<string> {
  const said = `${PREFIX}.${toBase64Url(new TextEncoder().encode(JSON.stringify(claims)))}`;
  const signature = await crypto.subtle.sign("Ed25519", key, new TextEncoder().encode(said));
  return `${said}.${toBase64Url(new Uint8Array(signature))}`;
}

/** A key as the service gives it; null when it is not one. */
export async function serverPassKey(value: unknown): Promise<CryptoKey | null> {
  const key = (value as Partial<ServerPassKey> | null)?.key;
  if (typeof key !== "string") return null;
  try {
    return await crypto.subtle.importKey("raw", fromBase64Url(key), "Ed25519", false, ["verify"]);
  } catch {
    return null;
  }
}

/** What a pass says, when the service signed it, for `server`, and it has not run out; null otherwise. */
export async function readServerPass(
  pass: string,
  check: { readonly key: CryptoKey; readonly server: string; readonly now: number },
): Promise<ServerPassClaims | null> {
  const [prefix, body, signature, ...more] = pass.length > MAX_SERVER_PASS_LENGTH ? [] : pass.split(".");
  if (prefix !== PREFIX || !body || !signature || more.length > 0) return null;
  try {
    const said = new TextEncoder().encode(`${prefix}.${body}`);
    if (!(await crypto.subtle.verify("Ed25519", check.key, fromBase64Url(signature), said))) return null;
    const claims = JSON.parse(new TextDecoder().decode(fromBase64Url(body))) as ServerPassClaims;
    const good =
      claims.server === check.server &&
      SERVER_PLAYER_PATTERN.test(claims.player) &&
      (claims.via === "code" || claims.via === "account") &&
      PASS_ID_PATTERN.test(claims.id) &&
      claims.expiresAt + SERVER_PASS_CLOCK_SLACK_MS > check.now;
    return good ? claims : null;
  } catch {
    return null;
  }
}
