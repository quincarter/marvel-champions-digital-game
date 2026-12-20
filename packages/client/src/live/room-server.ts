/**
 * Which room server online play uses (issue #1395, epic #973): the official one (the sync Worker, `syncServiceUrl()`)
 * or a custom address the player saved in Settings > More > Online > Room server, a self-hosted `@mc/room-server`
 * (docs/self-hosted-room-server.md). Only rooms move: hosting, joining, watching a room and Live now. Saves, sync,
 * global stats and replay links stay on the official server.
 *
 * Plain functions with the clock, `fetch` and the page's origin injected, so tests and the settings screen share them.
 */
import { ROOM_PROTOCOL_VERSION } from "@mc/sync-worker/room-protocol";
import {
  isWhoCanJoin,
  LISTING_SERVER_ID,
  meetsWhoCanJoin,
  SERVER_ID_PATTERN,
  type ServerPassVia,
  type WhoCanJoin,
} from "@mc/sync-worker/server-pass-protocol";
import { MAX_SERVER_NAME_LENGTH, normalizeRoomServer } from "@mc/sync-worker/room-server-address";

/** How long the server check waits for `/health` before calling the server unreachable. */
export const ROOM_SERVER_CHECK_MS = 8_000;
/** The base URL rooms use: the saved custom server, else the official one (null when there is none in this build). */
export function roomServiceUrlOf(saved: string, official: string | null): string | null {
  return (saved && normalizeRoomServer(saved)) || official;
}

/** What `/health` says about a room server. */
export interface RoomServerInfo {
  readonly name: string;
  readonly version: string;
  /** The server has a password: this device gave it already, or the player has to. */
  readonly password?: "entered" | "needed";
  /** What it asks of a player besides its password (#1454), when that is more than a name. */
  readonly asks?: RoomServerAsks;
  /** It says it has none: a LAN game's server (#956). Every other room server has a password. */
  readonly open?: true;
}

export interface RoomServerAsks {
  /** `code`: a recovery code or an account. `account`: an account. */
  readonly join: Exclude<WhoCanJoin, "name">;
  /** The server's id, which the official service makes the pass for. */
  readonly id: string;
  /** What this device shows it, or null when it has nothing that is enough. */
  readonly with: ServerPassVia | null;
}

export type RoomServerCheck =
  | { readonly ok: true; readonly info: RoomServerInfo; readonly url: string }
  /**
   * `address`: not an address. `insecure`: an `http://` server from a secure page (the browser blocks it), other than
   * this computer. `unreachable`: no answer, or not in time. `not-room-server`: an answer, but not a room server's.
   * `protocol`: a room server that speaks another room protocol than this game: the build does not match.
   * `local-network`: no answer, and it is on the player's own network, which they have not let the Android app or the browser use.
   */
  | {
      readonly ok: false;
      readonly reason: "address" | "insecure" | "local-network" | "unreachable" | "not-room-server" | "protocol";
    };

export interface RoomServerCheckDeps {
  readonly fetch: (url: string, init: { signal: AbortSignal; headers: Record<string, string> }) => Promise<Response>;
  /** The page's own origin: an `https:` page cannot reach an `http:` server (mixed content). */
  readonly pageProtocol: string;
  /** Whether this page can reach that `http:` server all the same (#956): the Android app, and some browsers once allowed. */
  readonly mixedContent?: (url: string) => boolean;
  readonly timeoutMs?: number;
  /** Whether the app may connect to the server: asks the player first where the system needs their leave. */
  readonly allowed?: (url: string) => Promise<boolean>;
  /** Whether the server answers at all, if only with something the page may not read: asked before a refusal is blamed. */
  readonly answers?: (url: string) => Promise<boolean>;
  /** Whether this device already gave the server's password. */
  readonly entered?: (url: string) => Promise<boolean>;
  /** What this device can show a server that asks for a recovery code or an account. */
  readonly via?: () => ServerPassVia | null;
}

const isLocalHost = (host: string): boolean =>
  host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host.endsWith(".localhost");

/** Asks a server's `/health` who it is, before the setting is saved. */
export async function checkRoomServer(input: string, deps: RoomServerCheckDeps): Promise<RoomServerCheck> {
  const url = normalizeRoomServer(input);
  if (!url) return { ok: false, reason: "address" };
  const { protocol, hostname } = new URL(url);
  if (deps.pageProtocol === "https:" && protocol === "http:" && !isLocalHost(hostname) && !deps.mixedContent?.(url)) {
    return { ok: false, reason: "insecure" };
  }
  // Before the clock starts: the player may take a while to answer. A refusal does not end the check: a home address
  // reached through a VPN answers without the permission.
  const refused = (await deps.allowed?.(url)) === false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), deps.timeoutMs ?? ROOM_SERVER_CHECK_MS);
  let body: unknown;
  try {
    const res = await deps.fetch(`${url}/health`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return { ok: false, reason: "not-room-server" };
    try {
      body = await res.json();
    } catch {
      return { ok: false, reason: "not-room-server" };
    }
  } catch {
    return { ok: false, reason: refused && !(await deps.answers?.(url)) ? "local-network" : "unreachable" };
  } finally {
    clearTimeout(timer);
  }
  if (typeof body !== "object" || body === null) return { ok: false, reason: "not-room-server" };
  const health = body as {
    server?: unknown;
    name?: unknown;
    version?: unknown;
    protocol?: unknown;
    password?: unknown;
    join?: unknown;
    id?: unknown;
  };
  if (health.server !== "mc-room-server" || typeof health.protocol !== "number") {
    return { ok: false, reason: "not-room-server" };
  }
  if (health.protocol !== ROOM_PROTOCOL_VERSION) return { ok: false, reason: "protocol" };
  const text = (value: unknown, fallback: string) =>
    typeof value === "string" && value.trim() ? [...value.trim()].slice(0, MAX_SERVER_NAME_LENGTH).join("") : fallback;
  const info = { name: text(health.name, url), version: text(health.version, "?") };
  if (health.password !== true)
    return { ok: true, url, info: health.password === false ? { ...info, open: true } : info };
  if (await deps.entered?.(url)) return { ok: true, url, info: { ...info, password: "entered" } };
  const asks = asksOf(health.join, health.id, deps.via?.() ?? null);
  return { ok: true, url, info: { ...info, password: "needed", ...(asks ? { asks } : {}) } };
}

function asksOf(join: unknown, id: unknown, via: ServerPassVia | null): RoomServerAsks | null {
  if (!isWhoCanJoin(join) || join === "name" || typeof id !== "string" || !SERVER_ID_PATTERN.test(id)) return null;
  // The listing's id belongs to the official service: a self-hosted server that claims it is not asked for a pass.
  if (id === LISTING_SERVER_ID) return null;
  return { join, id, with: meetsWhoCanJoin(via, join) ? via : null };
}

/**
 * Whether a server's version is the game's. A different one still works for rooms (the protocol matched), but players
 * on other game versions than the host's can't sit at the same table, so the settings screen says so.
 */
export function sameVersion(serverVersion: string, gameVersion: string): boolean {
  const core = (v: string) => /^\d+\.\d+\.\d+/.exec(v.trim())?.[0] ?? null;
  const server = core(serverVersion);
  const game = core(gameVersion);
  // A server or game run from source says "dev": nothing to compare, so no warning.
  return server === null || game === null || server === game;
}
