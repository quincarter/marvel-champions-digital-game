/**
 * The self-hosted room server (GitHub issue #1393, epic #973): the official server's live game rooms, room codes and
 * "Live now" list, in one Node process over SQLite. It runs the Worker's own code from `@mc/sync-worker`: the request
 * handlers (`handleRequest`), the Durable Object wrappers (`GameRoom`, `RoomCode`, `RoomDirectory`, `RateLimiter`)
 * and the room logic behind them. Only the host is new: `object-host.ts` plays Cloudflare's runtime and this file plays
 * the edge, turning Node's HTTP requests and WebSocket upgrades into what those handlers expect. So the wire protocol
 * is the official one byte for byte, and the game does not know which server it is talking to.
 *
 * Only rooms run here. Save transfers, device sync, global stats and replay links stay on the official server; their
 * routes answer 503 "turned off", as the Worker's do when their kill switch is off.
 *
 * Endpoints of its own: `GET /health` (name, version, protocol, room and socket counts, the ids of its logo and
 * background) for the game's server check and for container health checks, `GET /branding/<picture>/<id>` for those
 * two pictures (`branding.ts`), and `POST /access`, which takes the server's password (`access.ts`), and a pass from the
 * official service where an admin asks for a recovery code or an account (`server-passes.ts`). Everything but those three
 * is refused without the token `/access` gives. The one exception is a LAN game's server (`lan-main.ts`, #956),
 * made with `access: null`: it has no password, and takes connections from its own network only.
 */

import { randomBytes } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { isIP } from "node:net";
import type { Duplex } from "node:stream";
import { WebSocketServer, type RawData, type WebSocket } from "ws";
import { clientKey } from "@mc/sync-worker/client-key";
import { corsHeaders, originAllowed, preflightHeaders } from "@mc/sync-worker/cors";
import { GameRoom, RateLimiter, RoomCode, RoomDirectory } from "@mc/sync-worker/durable-objects";
import type { DurableObjectNamespaceLike, Env, R2BucketLike } from "@mc/sync-worker/env";
import { defaultDeps, handleRequest, type HandlerDeps } from "@mc/sync-worker/handler";
import { LIVE_PING, LIVE_PONG } from "@mc/sync-worker/room-directory-protocol";
import {
  MAX_SERVER_PASSWORD_UNITS,
  ROOM_ACCESS_CLOSE_CODE,
  ROOM_ACCESS_PATH,
  ROOM_BLOCKED_CLOSE_CODE,
  ROOM_BLOCKED_REASON,
  ROOM_JOIN_REASON,
  type RoomBlockScope,
  ROOM_SUBPROTOCOL,
  tokenInSubprotocols,
} from "@mc/sync-worker/room-access-protocol";
import { roomPictureAt, type RoomBranding } from "@mc/sync-worker/room-branding";
import type { AllowedMods } from "@mc/sync-worker/room-content-protocol";
import { MAX_SERVER_PASS_LENGTH, meetsWhoCanJoin, type WhoCanJoin } from "@mc/sync-worker/server-pass-protocol";
import type { AdminBlock, AdminRoom } from "@mc/room-admin/api";
import type { RoomPersonRemoved } from "@mc/sync-worker/room-admin-view";
import { type ChatLine, ROOM_ID_PATTERN, ROOM_PROTOCOL_VERSION } from "@mc/sync-worker/room-protocol";
import { type Entered, type KnownPlayer, RoomAccess, type ServerPassword } from "./access.js";
import { type NetworkProbe, PROBE_OPEN_MS, PROBE_PATH, PROBE_QUERY, type ProbeArrival } from "./address-test.js";
import { Blocks } from "./blocks.js";
import { Branding } from "./branding.js";
import { clientAddressOf } from "./client-address.js";
import { hostReach } from "./host-reach.js";
import { HostedSocket, ObjectNamespace, stubsFor } from "./object-host.js";
import type { ServerPasses } from "./server-passes.js";
import { openSnapshot, replaceRooms, type RoomSnapshot, roomSizes } from "./room-snapshot.js";
import { SignInLimiter } from "./sign-in-limiter.js";
import { SqliteStore } from "./sqlite-store.js";
import { SERVER_VERSION } from "./version.js";

/** The origins the official server allows: the game's sites, its previews, local runs and the desktop and phone apps. */
export const DEFAULT_ALLOWED_ORIGINS = [
  "https://marvel.champions-digital-game.com",
  "https://beta.champions-digital-game.com",
  "https://marvel-champions-digital-game.netlify.app",
  "https://*--marvel-champions-digital-game.netlify.app",
  "http://localhost:*",
  "http://127.0.0.1:*",
  "https://localhost",
  "capacitor://localhost",
  "tauri://localhost",
  "http://tauri.localhost",
  "https://tauri.localhost",
].join(",");

export const DEFAULT_SERVER_NAME = "Room server";
/** How long a socket that was turned away has to close its side. */
const TURNED_AWAY_MS = 2_000;
/** The largest request body the room routes read (a create carries `{ "lobby": true }`). */
const MAX_BODY_BYTES = 16 * 1024;
/** The largest WebSocket message; the room logic enforces its own, smaller limits per message kind. */
const MAX_SOCKET_MESSAGE_BYTES = 2 * 1024 * 1024;
/**
 * How much one socket may have waiting in its object's queue (messages, bytes), and how many bytes all sockets may
 * have waiting together, before the server cuts the sending socket off. A room answers a message in well under a
 * millisecond, so a backlog this deep is a flood, never play.
 */
export const DEFAULT_QUEUE_LIMITS = {
  messagesPerSocket: 256,
  bytesPerSocket: 8 * 1024 * 1024,
  bytes: 128 * 1024 * 1024,
  /**
   * What one socket may have waiting to go out before it is cut off. Well above a catch-up's burst: a room sends a
   * table's whole log (up to `maxRoomLogBytes`, 8 MiB by default) in one go, and an Epic room's tables add up, faster
   * than any socket drains. A peer that stops reading altogether is cut off sooner by the heartbeat: it never answers
   * the ping. Raised to four logs' worth when `maxRoomLogBytes` is set higher.
   */
  sendBytesPerSocket: 64 * 1024 * 1024,
  /**
   * What all sockets together may have waiting to go out. Past it the sockets furthest behind are cut off, the worst
   * first, so a room of slow watchers (or many rooms) can never hold more than this. At least two sockets' worth.
   * `SEND_BUFFER_BYTES` sets it.
   */
  sendBytes: 256 * 1024 * 1024,
};

/** The sockets the server writes to: `ws`'s `WebSocket`, or a stand-in in tests. */
export interface SendTarget {
  readonly readyState: number;
  readonly bufferedAmount: number;
  send(message: string | ArrayBuffer | Uint8Array): void;
  terminate(): void;
}

/**
 * Every send the server makes goes through here, with two budgets on what waits to go out. One socket whose peer reads
 * too slowly (or not at all) is cut off once it has `perSocket` bytes waiting; all sockets together never hold more
 * than `total`: past it the socket furthest behind is cut off first, until the send fits. The running total is kept
 * from each socket's `bufferedAmount` when it is sent to (an overestimate, as the others drain) and counted exactly
 * again only when it looks over the budget.
 */
export class SendBudget {
  readonly #seen = new Map<SendTarget, number>();
  #total = 0;

  constructor(
    private readonly perSocket: number,
    private readonly total: number,
    private readonly sockets: () => Iterable<SendTarget>,
  ) {}

  /** Bytes waiting to go out, as last counted. */
  get waiting(): number {
    return this.#total;
  }

  /** Sends `message` unless that would break a budget; returns whether it sent. */
  send(ws: SendTarget, message: string | ArrayBuffer | Uint8Array): boolean {
    if (ws.readyState !== 1) return false;
    const size = typeof message === "string" ? Buffer.byteLength(message) : message.byteLength;
    if (ws.bufferedAmount + size > this.perSocket) {
      this.#cut(ws);
      return false;
    }
    this.#note(ws);
    if (this.#total + size > this.total) {
      this.#recount();
      while (this.#total + size > this.total) {
        const worst = this.#worst();
        if (!worst) break;
        this.#cut(worst);
        if (worst === ws) return false;
      }
    }
    ws.send(message);
    this.#note(ws);
    return true;
  }

  /** A socket that closed stops counting. */
  forget(ws: SendTarget): void {
    this.#total -= this.#seen.get(ws) ?? 0;
    this.#seen.delete(ws);
  }

  #note(ws: SendTarget): void {
    const now = ws.bufferedAmount;
    this.#total += now - (this.#seen.get(ws) ?? 0);
    this.#seen.set(ws, now);
  }

  #recount(): void {
    this.#seen.clear();
    this.#total = 0;
    for (const ws of this.sockets()) {
      if (ws.readyState !== 1 || ws.bufferedAmount === 0) continue;
      this.#seen.set(ws, ws.bufferedAmount);
      this.#total += ws.bufferedAmount;
    }
  }

  #worst(): SendTarget | null {
    let worst: SendTarget | null = null;
    let most = 0;
    for (const [ws, waiting] of this.#seen) {
      if (waiting > most) [worst, most] = [ws, waiting];
    }
    return worst;
  }

  #cut(ws: SendTarget): void {
    this.forget(ws);
    ws.terminate();
  }
}

/** Protocol-level pings find sockets a proxy or a sleeping phone dropped without a close. */
const HEARTBEAT_MS = 30_000;
const SWEEP_MS = 60_000;
/** How many rooms are looked at together for the admin panel. */
const ROOMS_ASKED_AT_ONCE = 8;

export interface RoomServerOptions {
  /** The SQLite file, or ":memory:" (tests). */
  readonly database: string;
  /**
   * What players type to get in, and the key their tokens are signed with. Null only for a LAN game (`lan-main.ts`): anyone
   * on the same network may use it, every room is listed, and connections from anywhere else are dropped. A server run from
   * the command line or the image always has a password.
   */
  readonly access: Pick<ServerPassword, "password" | "key"> | null;
  /** What is asked of players besides the password; only a name by default. */
  readonly join?: WhoCanJoin;
  /** Checks the passes that show a recovery code or an account. Without it nobody gets in where one is asked for. */
  readonly passes?: Pick<ServerPasses, "id" | "read">;
  /** The logo and background, which `/health` names and the players' port serves; none by default (a LAN game, tests). */
  readonly branding?: Branding;
  /** Shown by `/health` and in the game's server check. */
  readonly name?: string;
  /** Comma-separated, `*` allowed in a host or as a port; defaults to `DEFAULT_ALLOWED_ORIGINS`. */
  readonly allowedOrigins?: string;
  /** Take the client's address from `X-Forwarded-For` (behind a reverse proxy you run); off by default. */
  readonly trustProxy?: boolean;
  /** False: this server does not list rooms in "Live now" (a self-hosted server's owner turned it off, #1454). On by default. */
  readonly liveList?: boolean;
  /** True: a lobby room opens only with a password its host chooses (a self-hosted server's rule, #1454). Off by default. */
  readonly roomsNeedPassword?: boolean;
  /** Shown once to everyone who joins a lobby, in its chat (#1454). Nothing by default. */
  readonly welcome?: string;
  /** The mods rooms may use, by id (#1454); null or left out: any. */
  readonly allowedMods?: AllowedMods;
  readonly maxRoomParticipants?: number;
  readonly maxRoomMessageBytes?: number;
  readonly maxRoomLogBytes?: number;
  /** Rooms one network address may create per 24 hours; the official server's 20 by default. */
  readonly roomsPerIpPerDay?: number;
  /** Room codes one network address may look up per hour; the official server's 60 by default. */
  readonly roomLookupsPerIpPerHour?: number;
  /** "true" by default; anything else turns the room routes off, like the Worker's kill switch. */
  readonly roomsEnabled?: boolean;
  /** Overrides `DEFAULT_QUEUE_LIMITS` (tests). */
  readonly queueLimits?: Partial<typeof DEFAULT_QUEUE_LIMITS>;
  /** Clock and randomness; tests pass their own. */
  readonly deps?: Partial<Pick<HandlerDeps, "now" | "randomBytes">>;
  readonly log?: (line: string) => void;
}

export interface Health {
  readonly ok: true;
  readonly server: "mc-room-server";
  readonly name: string;
  readonly version: string;
  readonly protocol: number;
  /** The game asks for the server's password before it saves the server. */
  readonly password: boolean;
  /** A host must choose a password for the room as it opens one (#1454); left out when that is not asked. */
  readonly roomPassword?: "required";
  /**
   * The server has room passwords (#1454), and with them the door: `POST /room/<id>/door` (`RoomDoorRequest`) is where a
   * locked room's password is checked, and `hello` carries the ticket it gives. Left out otherwise (a LAN game).
   */
  readonly roomPasswords?: true;
  /** What it asks of players besides, and the id their passes are made for; left out when that is only a name. */
  readonly join?: Exclude<WhoCanJoin, "name">;
  readonly id?: string;
  readonly rooms: number;
  readonly sockets: number;
  /** The pictures the server has, by their ids. */
  readonly branding: RoomBranding;
}

/** What an admin can see and do in the rooms. Whatever names a room that is gone gets null or false. */
export interface RoomAdmin {
  /** Every room there is, oldest first, with who is in it. */
  rooms(): Promise<AdminRoom[]>;
  /** What was said in a room, as far back as it keeps it. */
  chat(room: string): Promise<readonly ChatLine[] | null>;
  removeChatLine(room: string, line: Pick<ChatLine, "from" | "at" | "text">): Promise<ChatLine | null>;
  /**
   * Puts someone out of a room (`GameRoomLogic.adminRemovePerson`). `block` also keeps their address out (and their recovery
   * code or account, when the server asked for one), of the room or of the server, and cuts off whoever else is connected from it; those keep their seats, so nothing is lost if it was
   * the wrong address. `no-address`, changing nothing, when they are not connected: nobody knows what to block then.
   */
  removePerson(room: string, person: string, block: Blocking | null): Promise<RoomPersonRemoved | "no-address" | null>;
  closeRoom(room: string): Promise<boolean>;
  /** Names a room with a code (`GameRoomLogic.adminSetName`), or takes its name away with null. False: no such room, or no code. */
  rename(room: string, name: string | null): Promise<boolean>;
  /** Locks a room with a code with a password (`GameRoomLogic.adminSetPassword`), or unlocks it with null. */
  setPassword(room: string, password: string | null): Promise<boolean>;
  blocks(): AdminBlock[];
  unblock(id: number): AdminBlock | null;
}

export interface Blocking {
  readonly scope: RoomBlockScope;
  /** Who blocks them. */
  readonly by: string;
}

/** The rooms as they are stored, for the admin panel's sizes and backups. */
export interface RoomStorage {
  /** The bytes each open room takes up, by its id. */
  sizes(): ReadonlyMap<string, number>;
  /** Every open room as it is now. Not for a server that keeps its rooms in memory. */
  snapshot(): Promise<RoomSnapshot>;
  /** Every room there is, by its id. */
  ids(): readonly string[];
  /**
   * Puts the rooms gathered in `staged` (`StagedRooms`) in place of every one there is. Everybody connected is cut off,
   * as by a restart, and their game comes back by itself to a room that is still there. When it throws, nothing changed.
   */
  replace(staged: string): void;
}

export interface RoomServer {
  readonly http: Server;
  readonly env: Env;
  health(): Health;
  /** The logo and background; the admin port changes them. */
  readonly branding: Branding;
  /** For the admin port only, never for players. */
  readonly admin: RoomAdmin;
  readonly storage: RoomStorage;
  /**
   * Takes a new name, password or answer to who can join while it runs. Whoever could not come in with what they have is
   * cut off, as by a restart: they are asked for what is missing, and their rooms and seats wait for them.
   */
  configure(change: {
    readonly name?: string;
    readonly access: Pick<ServerPassword, "password" | "key">;
    readonly join?: WhoCanJoin;
    /** Hosts' rooms are listed in Live now, or the list is empty and rooms say so; left out: as it is. */
    readonly liveList?: boolean;
    /** The rule for new rooms: they need a password. Rooms already open keep theirs; left out: as it is. */
    readonly roomsNeedPassword?: boolean;
    /** The welcome message, "" for none; whoever joins from now on gets it. Left out: as it is. */
    readonly welcome?: string;
    /** The mods hosts may turn on from now on, null for any; a room keeps the ones it has. Left out: as it is. */
    readonly allowedMods?: AllowedMods;
    /**
     * The numbers for rooms; left out: as they are. The rates apply to the next call; the number of people applies to
     * rooms made after this (an open room keeps what it started with), which includes every room after a restart.
     */
    readonly maxRoomParticipants?: number;
    readonly roomsPerIpPerDay?: number;
    readonly roomLookupsPerIpPerHour?: number;
    /** Read the client's address from `X-Forwarded-For`; left out: as it is. */
    readonly trustProxy?: boolean;
  }): void;
  /**
   * One-time value for the admin panel's address test (`address-test.ts`): a WebSocket that opens `PROBE_PATH` with it
   * is accepted, once, and the probe says it arrived. Anything else on that path is refused as any unknown path is.
   */
  probe(): NetworkProbe;
  /** Starts listening; resolves with the port actually bound (0 asks for any free port). */
  listen(port: number, host?: string): Promise<number>;
  close(): Promise<void>;
}

/** A binding for a feature the room server does not run; its kill switch is off, so nothing reaches it. */
const OFF: DurableObjectNamespaceLike = {
  idFromName: (name) => ({ name }),
  get: () => ({ fetch: async () => new Response(null, { status: 503 }) }),
};
const NO_BUCKET: R2BucketLike = { get: async () => null, put: async () => null };

const nameOf = (given: string | undefined): string => given?.trim() || DEFAULT_SERVER_NAME;

export function createRoomServer(options: RoomServerOptions): RoomServer {
  const log = options.log ?? ((line: string) => console.log(line));
  const now = options.deps?.now ?? defaultDeps.now;
  const deps: HandlerDeps = {
    cache: undefined,
    now,
    randomBytes: options.deps?.randomBytes ?? defaultDeps.randomBytes,
    fetch: defaultDeps.fetch,
  };
  const store = new SqliteStore(options.database);
  const allowedOrigins = options.allowedOrigins ?? DEFAULT_ALLOWED_ORIGINS;
  const onError = (error: unknown, where: string) => log(`error in ${where}: ${String(error)}`);
  const hostOptions = { now, onError };

  // The env is filled in below: the room objects read it for their limits and their bindings to each other.
  const env = {
    TRANSFER_ROOM: OFF,
    SYNC_SPACE: OFF,
    GLOBAL_STATS: OFF,
    REPLAY_QUOTA: OFF,
    REPLAYS: NO_BUCKET,
    // Succession is not offered on LAN in v1: the server leaves with the host (docs/host-migration.md section 0).
    HOST_MIGRATION: "false",
    LIST_ALL_ROOMS: options.access === null ? "true" : "false",
    // A LAN game has no admin port, and its host sits at the table.
    ADMIN_READS_CHAT: options.access === null ? "false" : "true",
    // Only the admin panel names and locks rooms, and a LAN game has none.
    ROOM_PASSWORDS: options.access === null ? "false" : "true",
    // Only a self-hosted server with a password can stop listing: a LAN game's list is how the network finds it.
    LIVE_LIST: options.access !== null && options.liveList === false ? "false" : "true",
    // The rule for new rooms; it is the owner's, so a LAN game never has it.
    ROOMS_NEED_PASSWORD: options.access !== null && options.roomsNeedPassword === true ? "true" : "false",
    // Both are the owner's too, set in the panel.
    ...(options.access !== null && options.welcome ? { WELCOME_MESSAGE: options.welcome } : {}),
    ...(options.access !== null && options.allowedMods ? { ROOM_MODS: options.allowedMods.join(",") } : {}),
    ROOMS_ENABLED: options.roomsEnabled === false ? "false" : "true",
    ALLOWED_ORIGINS: allowedOrigins,
    ...(options.maxRoomParticipants ? { MAX_ROOM_PARTICIPANTS: String(options.maxRoomParticipants) } : {}),
    ...(options.maxRoomMessageBytes ? { MAX_ROOM_MESSAGE_BYTES: String(options.maxRoomMessageBytes) } : {}),
    ...(options.maxRoomLogBytes ? { MAX_ROOM_LOG_BYTES: String(options.maxRoomLogBytes) } : {}),
  } as Env & Record<string, unknown>;
  const rooms = new ObjectNamespace(
    store,
    "GAME_ROOM",
    (state) => {
      // Everything else is read from the env itself, whose limits and rules change while the server runs.
      const own = Object.create(env, {
        ROOM_CODE: { value: stubsFor(state, codes) },
        ROOM_DIRECTORY: { value: stubsFor(state, directory) },
      }) as typeof env;
      return new GameRoom(state, own);
    },
    hostOptions,
  );
  const codes = new ObjectNamespace(store, "ROOM_CODE", (state) => new RoomCode(state), hostOptions);
  const directory = new ObjectNamespace(store, "ROOM_DIRECTORY", (state) => new RoomDirectory(state, env), hostOptions);
  // Read by the rate limiter at each take, so the panel can change them while the server runs.
  const roomRates: { roomsPerDay?: number; lookupsPerHour?: number } = {
    ...(options.roomsPerIpPerDay ? { roomsPerDay: options.roomsPerIpPerDay } : {}),
    ...(options.roomLookupsPerIpPerHour ? { lookupsPerHour: options.roomLookupsPerIpPerHour } : {}),
  };
  const limiters = new ObjectNamespace(
    store,
    "RATE_LIMITER",
    (state) => new RateLimiter(state, env, roomRates),
    hostOptions,
  );
  Object.assign(env, { GAME_ROOM: rooms, ROOM_CODE: codes, ROOM_DIRECTORY: directory, RATE_LIMITER: limiters });
  const namespaces = [rooms, codes, directory, limiters];
  for (const ns of namespaces) ns.restoreAlarms();

  const access = options.access && new RoomAccess(options.access, options.join);
  const { passes } = options;
  const blocks = new Blocks(store.db);
  const roomExists = (id: string): boolean => ROOM_ID_PATTERN.test(id) && store.exists("GAME_ROOM", id);
  const admits = (token: string | null | undefined): Entered | null =>
    access === null ? { player: null } : access.admits(token);
  const branding = options.branding ?? new Branding();
  let name = nameOf(options.name);
  const health = (): Health => ({
    ok: true,
    server: "mc-room-server",
    name,
    version: SERVER_VERSION,
    protocol: ROOM_PROTOCOL_VERSION,
    password: access !== null,
    ...(env.ROOM_PASSWORDS === "true" ? { roomPasswords: true as const } : {}),
    ...(env.ROOMS_NEED_PASSWORD === "true" ? { roomPassword: "required" as const } : {}),
    ...(access && access.join !== "name" ? { join: access.join, ...(passes ? { id: passes.id } : {}) } : {}),
    rooms: store.countObjects("GAME_ROOM"),
    sockets: rooms.socketCount + directory.socketCount,
    branding: branding.ids,
  });

  /** Where everyone in a room is connected from, and who they are when that is known, by their id in the room. */
  const connectedIn = (sockets: Iterable<HostedSocket>) => {
    const connected = new Map<string, { readonly ip: string; readonly player?: KnownPlayer }>();
    for (const ws of sockets) {
      const participant = ws.deserializeAttachment() as { id?: string } | null;
      if (!participant?.id || !ws.address) continue;
      connected.set(participant.id, { ip: ws.address, ...(ws.player ? { player: ws.player } : {}) });
    }
    return connected;
  };

  const adminRoom = (id: string): Promise<AdminRoom | null> =>
    rooms.look(id, "admin view", async (room, { sockets }) => {
      const view = await room.adminView();
      if (!view) return null;
      const connected = connectedIn(sockets);
      return {
        ...view,
        id,
        people: view.people.map((person) => {
          const { ip, player } = connected.get(person.id) ?? {};
          return ip ? { ...person, address: ip, ...(player ? { via: player.via } : {}) } : person;
        }),
      };
    });
  const adminRooms = async (): Promise<AdminRoom[]> => {
    const names = store.objectNames("GAME_ROOM");
    const found: AdminRoom[] = [];
    // A few at a time, so a server full of rooms keeps answering its players in between.
    const ask = async (): Promise<void> => {
      for (let id = names.pop(); id !== undefined; id = names.pop()) {
        // A room that fails to answer is logged by the host and left out, rather than hiding every other room.
        const room = await adminRoom(id).catch(() => null);
        if (room) found.push(room);
        await new Promise((next) => setImmediate(next));
      }
    };
    await Promise.all(Array.from({ length: ROOMS_ASKED_AT_ONCE }, ask));
    return found.sort((a, b) => a.createdAt - b.createdAt);
  };

  /** The caller's address, as the Worker reads it from `CF-Connecting-IP`; a client never sets that header here. */
  let trustProxy = options.trustProxy;
  const clientIp = (req: IncomingMessage): string => clientAddressOf(req, trustProxy);

  const headersOf = (req: IncomingMessage): Headers => {
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value === undefined) continue;
      for (const v of Array.isArray(value) ? value : [value]) headers.append(key, v);
    }
    // Internal headers the handlers trust: only the server sets them.
    headers.delete("x-now");
    headers.set("CF-Connecting-IP", clientIp(req));
    return headers;
  };

  const readBody = (req: IncomingMessage): Promise<Uint8Array | null> =>
    new Promise((resolve, reject) => {
      const parts: Buffer[] = [];
      let size = 0;
      req.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > MAX_BODY_BYTES) {
          // Stop keeping it, drain the rest, and answer 413 (destroying the request would reset the connection first).
          req.removeAllListeners("data");
          req.resume();
          resolve(null);
          return;
        }
        parts.push(chunk);
      });
      req.on("end", () => resolve(new Uint8Array(Buffer.concat(parts))));
      req.on("error", reject);
    });

  const send = async (res: ServerResponse, response: Response): Promise<void> => {
    const headers: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      headers[key] = value;
    });
    res.writeHead(response.status, headers);
    res.end(response.body ? Buffer.from(await response.arrayBuffer()) : undefined);
  };

  /** Who brings `pass`, where more than a name is asked for; or the refusal. */
  const playerWith = async (
    pass: string | undefined,
    ip: string,
    join: WhoCanJoin,
  ): Promise<KnownPlayer | Response> => {
    const refused = (status: number, reason: string) => Response.json({ reason }, { status });
    if (pass === undefined) return refused(403, ROOM_JOIN_REASON);
    const claims = passes ? await passes.read(pass, now()) : "unreachable";
    if (claims === "unreachable") return refused(503, "service");
    if (claims === "bad") return refused(403, "pass");
    if (!meetsWhoCanJoin(claims.via, join)) return refused(403, ROOM_JOIN_REASON);
    const player = { via: claims.via, player: claims.player };
    return blocks.on({ ip, player }) ? refused(403, ROOM_BLOCKED_REASON) : player;
  };

  /**
   * Room passwords are guessed at the door (#1454). Beside the room's own buckets, each address (as the limits count it,
   * with a wider allowance per IPv6 /48) gets the server password's floor: ten wrong guesses in 15 minutes. Only a wrong
   * password costs a try, as with the server's own.
   */
  const doorLimiter = new SignInLimiter();
  const DOOR_PATH = /^\/room\/([^/]*)\/door$/;
  const door = async (id: string, request: Request, ip: string): Promise<Response> => {
    if (!roomExists(id)) return Response.json({ reason: "not-found" }, { status: 404 });
    const address = clientKey(ip);
    const wait = doorLimiter.take(address, now());
    if (wait > 0) {
      const headers = { "Retry-After": String(Math.ceil(wait / 1000)) };
      return Response.json({ reason: "rate-limited", retryAfterMs: wait }, { status: 429, headers });
    }
    const answer = await handleRequest(request, env, deps);
    if (answer.status !== 401) doorLimiter.giveBack(address);
    return answer;
  };

  const signIn = async (body: Uint8Array | undefined, ip: string): Promise<Response> => {
    const address = clientKey(ip);
    let given: { readonly password?: unknown; readonly pass?: unknown };
    try {
      given = (JSON.parse(Buffer.from(body ?? []).toString("utf8")) as typeof given | null) ?? {};
    } catch {
      given = {};
    }
    const { password, pass } = given;
    const goodPass = pass === undefined || (typeof pass === "string" && pass.length <= MAX_SERVER_PASS_LENGTH);
    if (typeof password !== "string" || password.length > MAX_SERVER_PASSWORD_UNITS || !goodPass) {
      return Response.json({ reason: "bad-request" }, { status: 400 });
    }
    if (!access) return Response.json({ reason: "no-password" }, { status: 404 });
    const answer = access.signIn(password, address, now());
    if (answer.ok && access.join === "name") return Response.json({ token: answer.token });
    if (answer.ok) {
      const player = await playerWith(pass, ip, access.join);
      if (player instanceof Response) return player;
      // The password may be another by now, after the wait for the official service.
      const still = access.signIn(password, address, now()).ok;
      return still
        ? Response.json({ token: access.tokenFor(player) })
        : Response.json({ reason: "password" }, { status: 401 });
    }
    if (answer.waitMs === 0) return Response.json({ reason: "password" }, { status: 401 });
    const headers = { "Retry-After": String(Math.ceil(answer.waitMs / 1000)) };
    return Response.json({ reason: "rate-limited" }, { status: 429, headers });
  };
  /** The same answer with what the game's page needs to read it, and never kept by a cache. */
  const forPage = (response: Response, origin: string | null): Response => {
    for (const [key, value] of Object.entries(corsHeaders(origin, allowedOrigins))) response.headers.set(key, value);
    response.headers.set("Cache-Control", "no-store");
    return response;
  };
  /**
   * A picture, for anyone who asks, as `/health` is. A block still applies (an address an owner blocked can not pull
   * these either), but no password is asked: they are no more secret than the server's name. The id is in the address, so a
   * cache keeps each for good; `Vary: Origin` because the answer carries CORS headers only for an allowed origin.
   */
  const sendPicture = async (
    req: IncomingMessage,
    res: ServerResponse,
    wanted: NonNullable<ReturnType<typeof roomPictureAt>>,
    origin: string | null,
  ): Promise<void> => {
    const picture = branding.get(wanted.picture, wanted.id);
    if (!picture) return send(res, forPage(new Response(null, { status: 404 }), origin));
    const etag = `"${picture.id}"`;
    const fresh = req.headers["if-none-match"] === etag;
    res.writeHead(fresh ? 304 : 200, {
      ...corsHeaders(origin, allowedOrigins),
      "Content-Type": picture.type,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
      "Cache-Control": "public, max-age=31536000, immutable",
      ETag: etag,
      Vary: "Origin",
      ...(fresh ? {} : { "Content-Length": picture.bytes.length }),
    });
    // The kept bytes themselves: a copy for each request would let a few hundred slow ones fill the memory.
    res.end(fresh || req.method === "HEAD" ? undefined : picture.bytes);
  };
  const bearerOf = (req: IncomingMessage): string | null =>
    /^Bearer (\S+)$/i.exec(req.headers.authorization ?? "")?.[1] ?? null;

  const onRequest = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    try {
      const url = new URL(req.url ?? "/", "http://room-server");
      const origin = req.headers.origin ?? null;
      if (url.pathname === "/health" && (req.method === "GET" || req.method === "HEAD")) {
        await send(res, forPage(Response.json(health()), origin));
        return;
      }
      // The handlers know every other address: this one is the server's own, so its preflight is answered here.
      if (url.pathname === ROOM_ACCESS_PATH && req.method === "OPTIONS") {
        const allowed = origin !== null && originAllowed(origin, allowedOrigins);
        await send(
          res,
          new Response(null, allowed ? { status: 204, headers: preflightHeaders(origin) } : { status: 403 }),
        );
        return;
      }
      const signingIn = url.pathname === ROOM_ACCESS_PATH && req.method === "POST";
      // Another site's page can't read the answer, but its tries would use up those of its visitor's address.
      if (signingIn && origin !== null && !originAllowed(origin, allowedOrigins)) {
        req.resume();
        await send(res, new Response(null, { status: 403 }));
        return;
      }
      const entered = admits(bearerOf(req));
      if (req.method !== "OPTIONS" && blocks.on({ ip: clientIp(req), ...entered })) {
        req.resume();
        await send(res, forPage(Response.json({ reason: ROOM_BLOCKED_REASON }, { status: 403 }), origin));
        return;
      }
      const wantedPicture = req.method === "GET" || req.method === "HEAD" ? roomPictureAt(url.pathname) : null;
      if (wantedPicture) {
        await sendPicture(req, res, wantedPicture, origin);
        return;
      }
      // A preflight carries no token and does nothing. Any other call is refused before its body is read.
      if (!signingIn && req.method !== "OPTIONS" && !entered) {
        req.resume();
        await send(res, forPage(Response.json({ reason: "password" }, { status: 401 }), origin));
        return;
      }
      const hasBody = req.method !== "GET" && req.method !== "HEAD";
      const body = hasBody ? await readBody(req) : undefined;
      if (body === null) {
        await send(res, new Response(null, { status: 413, headers: { Connection: "close" } }));
        return;
      }
      if (signingIn) {
        await send(res, forPage(await signIn(body, clientIp(req)), origin));
        return;
      }
      const request = new Request(url, {
        method: req.method ?? "GET",
        headers: headersOf(req),
        ...(body ? { body: body as BodyInit } : {}),
      });
      const doorOf =
        req.method === "POST" && env.ROOM_PASSWORDS === "true" ? DOOR_PATH.exec(url.pathname)?.[1] : undefined;
      if (doorOf !== undefined) {
        await send(res, forPage(await door(doorOf, request, clientIp(req)), origin));
        return;
      }
      await send(res, await handleRequest(request, env, deps));
    } catch (error) {
      onError(error, "request");
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  };

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_SOCKET_MESSAGE_BYTES,
    // Never the one that holds the token: the answer's headers are not the place for it.
    handleProtocols: (offered) => (offered.has(ROOM_SUBPROTOCOL) ? ROOM_SUBPROTOCOL : false),
  });
  /**
   * Takes a socket only to close it with a code the game can read. Whoever opened it gave no password, or is blocked, and
   * counts towards no limit, so it may send next to nothing, and is cut off soon when it does not close its side.
   */
  const turnedAway = new WebSocketServer({
    noServer: true,
    maxPayload: 1024,
    handleProtocols: (offered) => (offered.has(ROOM_SUBPROTOCOL) ? ROOM_SUBPROTOCOL : false),
  });
  /** The address test's own sockets: they say nothing and are cut off soon. */
  const probeSockets = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  /** Test values made and not closed yet, and the connection each has had. */
  const probes = new Map<string, { arrival: ProbeArrival | null }>();
  const probe = (): NetworkProbe => {
    const value = randomBytes(16).toString("hex");
    const entry: { arrival: ProbeArrival | null } = { arrival: null };
    probes.set(value, entry);
    return { value, arrival: () => entry.arrival, close: () => void probes.delete(value) };
  };
  /** A proxy passed the connection on: the last `X-Forwarded-For` entry, the one it added, is an address. */
  const forwarded = (req: IncomingMessage): boolean => {
    const header = req.headers["x-forwarded-for"];
    const last = (Array.isArray(header) ? header.join(",") : header)?.split(",").at(-1)?.trim();
    return last !== undefined && isIP(last) !== 0;
  };
  const alive = new WeakMap<WebSocket, boolean>();
  const turnAway = (ws: WebSocket, why: "password" | RoomBlockScope): void => {
    ws.close(why === "password" ? ROOM_ACCESS_CLOSE_CODE : ROOM_BLOCKED_CLOSE_CODE, why);
    const cutOff = setTimeout(() => ws.terminate(), TURNED_AWAY_MS);
    ws.once("close", () => clearTimeout(cutOff));
  };
  /** Why whoever opens this socket may not have it, if anything: no password, or a block on the server or on `room`. */
  const keptOut = (
    { ip, token }: { readonly ip: string; readonly token: string | null },
    room?: string,
  ): "password" | RoomBlockScope | null => {
    const entered = admits(token);
    return blocks.on({ ip, ...entered }, room) ?? (entered ? null : "password");
  };
  const callerOf = (req: IncomingMessage) => ({
    ip: clientIp(req),
    token: tokenInSubprotocols(req.headers["sec-websocket-protocol"]),
  });

  const refuse = (socket: Duplex, status: number): void => {
    const reason = { 403: "Forbidden", 404: "Not Found", 429: "Too Many Requests", 503: "Service Unavailable" };
    socket.end(`HTTP/1.1 ${status} ${reason[status as keyof typeof reason] ?? "Error"}\r\nConnection: close\r\n\r\n`);
  };

  const text = (data: RawData, isBinary: boolean): string | ArrayBuffer => {
    const buffer = Array.isArray(data) ? Buffer.concat(data) : Buffer.from(data as ArrayBuffer);
    if (!isBinary) return buffer.toString("utf8");
    return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
  };

  /** Messages each socket has waiting in its object's queue, and the bytes all sockets have waiting together. */
  const limits = {
    ...DEFAULT_QUEUE_LIMITS,
    sendBytesPerSocket: Math.max(DEFAULT_QUEUE_LIMITS.sendBytesPerSocket, 4 * (options.maxRoomLogBytes ?? 0)),
    ...options.queueLimits,
  };
  const sendBudget = new SendBudget(
    limits.sendBytesPerSocket,
    Math.max(limits.sendBytes, 2 * limits.sendBytesPerSocket),
    () => wss.clients,
  );
  const queued = new WeakMap<WebSocket, { count: number; bytes: number }>();
  const hostedSockets = new WeakMap<
    WebSocket,
    { readonly hosted: HostedSocket; readonly token: string | null; readonly room: string | undefined }
  >();
  let queuedBytes = 0;

  /** Hands an upgraded socket to an object: its messages, close and errors reach it in order with everything else. */
  const wire = (
    ns: Pick<ObjectNamespace<GameRoom>, "socketMessage" | "socketClosed" | "socketError">,
    objectName: string,
    ws: WebSocket,
    hosted: HostedSocket,
    token: string | null,
    room: string | undefined,
  ): void => {
    alive.set(ws, true);
    hostedSockets.set(ws, { hosted, token, room });
    ws.on("pong", () => alive.set(ws, true));
    ws.on("message", (data, isBinary) => {
      const message = text(data, isBinary);
      // The directory's ping is answered by the runtime on Cloudflare, without waking it; the same here.
      if (room === undefined && message === LIVE_PING) {
        sendBudget.send(ws, LIVE_PONG);
        return;
      }
      // Messages wait their turn in the object's queue; a peer that sends faster than its room keeps up is cut off
      // before its backlog (or everyone's together) can hold the process's memory.
      const bytes = typeof message === "string" ? message.length * 2 : message.byteLength;
      const mine = queued.get(ws) ?? { count: 0, bytes: 0 };
      if (
        mine.count + 1 > limits.messagesPerSocket ||
        mine.bytes + bytes > limits.bytesPerSocket ||
        queuedBytes + bytes > limits.bytes
      ) {
        // Its messages still waiting are dropped at delivery, so the room is free again at once.
        hosted.cutOff = true;
        ws.terminate();
        return;
      }
      mine.count += 1;
      mine.bytes += bytes;
      queued.set(ws, mine);
      queuedBytes += bytes;
      void ns.socketMessage(objectName, hosted, message).finally(() => {
        mine.count -= 1;
        mine.bytes -= bytes;
        queuedBytes -= bytes;
      });
    });
    ws.on("close", () => sendBudget.forget(ws));
    ws.on("close", (code, reason) => void ns.socketClosed(objectName, hosted, code, reason.toString("utf8")));
    ws.on("error", (error) => void ns.socketError(objectName, hosted, error));
  };

  const hostedOf = (ws: WebSocket, req: IncomingMessage, player: KnownPlayer | undefined): HostedSocket => {
    // Both are read now, since a closed connection no longer has an address. Which one counts follows "Behind a proxy" as it
    // is when asked: people connected before it was turned on are not left with the proxy's address, or a block on one
    // of them would turn everyone away.
    const own = clientAddressOf(req, false);
    const proxied = clientAddressOf(req, true);
    return new HostedSocket(
      {
        send: (message) => void sendBudget.send(ws, message),
        close: (code, reason) => ws.close(code, reason),
      },
      () => (trustProxy ? proxied : own),
      player,
    );
  };

  /**
   * Upgrades a socket for an object inside ONE event on it, as the Worker's `fetch` admits and accepts in one call, so
   * a burst of upgrades cannot all pass the caps before any is counted. Resolves once the socket is accepted, refused
   * or gone (a handshake ws aborts never calls back, but the socket closes).
   */
  const upgradeInto = <T extends GameRoom | RoomDirectory>(
    ns: ObjectNamespace<T>,
    objectName: string,
    req: IncomingMessage,
    socket: Duplex,
    head: Buffer,
    admit: (object: T) => Promise<number | null> | number | null,
    accept: (object: T, hosted: HostedSocket) => Promise<void> | void,
    /** The room the socket is for; undefined for the Live now list's. */
    room: string | undefined,
  ): Promise<void> => {
    let answered = false;
    const upgrade = ns.post(objectName, "upgrade", async (object, { storage }) => {
      const refused = await admit(object);
      if (storage.retired) return;
      answered = true;
      if (refused !== null) return refuse(socket, refused);
      await new Promise<void>((done) => {
        // A socket that closed while this event waited its turn has already fired `close`, and ws drops it without
        // calling back: settle now, or this object's queue would wait forever.
        if (socket.destroyed || !socket.readable || !socket.writable) {
          socket.destroy();
          return done();
        }
        socket.once("close", () => done());
        wss.handleUpgrade(req, socket, head, (ws) => {
          // The password changed, or the address was blocked, while this socket waited its turn.
          const caller = callerOf(req);
          const why = keptOut(caller, room);
          if (why) {
            ws.on("error", () => ws.terminate());
            turnAway(ws, why);
            return done();
          }
          const hosted = hostedOf(ws, req, admits(caller.token)?.player ?? undefined);
          wire(ns, objectName, ws, hosted, caller.token, room);
          Promise.resolve(accept(object, hosted)).then(
            () => done(),
            (error: unknown) => {
              onError(error, "accept");
              ws.terminate();
              done();
            },
          );
        });
      });
    });
    // The object failed, or was replaced while this waited: the caller tries again.
    return upgrade.then(() => (answered ? undefined : refuse(socket, 503)));
  };

  const onUpgrade = async (req: IncomingMessage, socket: Duplex, head: Buffer): Promise<void> => {
    // Node takes its own error listener off the socket before `upgrade`: without one, a client that resets the
    // connection mid-handshake would throw an unhandled 'error' and stop the server.
    socket.on("error", () => socket.destroy());
    try {
      const url = new URL(req.url ?? "/", "http://room-server");
      const origin = req.headers.origin;
      if (origin && !originAllowed(origin, allowedOrigins)) return refuse(socket, 403);
      // The address test's WebSocket carries no password, but a value only the test knows, good for one connection. Any other
      // call on this path (an unknown value, a second try) falls through to be treated as any unknown path is.
      const probing =
        url.pathname === PROBE_PATH && req.method === "GET"
          ? probes.get(url.searchParams.get(PROBE_QUERY) ?? "")
          : undefined;
      if (probing && !probing.arrival) {
        probing.arrival = { forwarded: forwarded(req) };
        probeSockets.handleUpgrade(req, socket, head, (ws) => {
          ws.on("error", () => ws.terminate());
          const cutOff = setTimeout(() => ws.terminate(), PROBE_OPEN_MS);
          ws.once("close", () => clearTimeout(cutOff));
        });
        return;
      }
      if (env.ROOMS_ENABLED !== "true") return refuse(socket, 503);

      const join = /^\/room\/([^/]*)\/ws$/.exec(url.pathname);
      const why = keptOut(callerOf(req), join?.[1]);
      if (why) {
        turnedAway.handleUpgrade(req, socket, head, (ws) => {
          ws.on("error", () => ws.terminate());
          turnAway(ws, why);
        });
        return;
      }
      if (join) {
        const id = join[1]!;
        // A room nobody created holds no row: refuse it without making an instance for it.
        if (!roomExists(id)) return refuse(socket, 404);
        if (req.method !== "GET") return refuse(socket, 404);
        await upgradeInto(
          rooms,
          id,
          req,
          socket,
          head,
          (room) => room.admitSocket(),
          (_room, hosted) => rooms.adopt(id, hosted),
          id,
        );
        return;
      }

      if (url.pathname === "/rooms/live/ws" && req.method === "GET") {
        const ip = clientKey(clientIp(req));
        await upgradeInto(
          directory,
          "live",
          req,
          socket,
          head,
          (dir) => dir.admitSocket(ip),
          (dir, hosted) => dir.acceptSocket(hosted, ip, now()),
          undefined,
        );
        return;
      }
      refuse(socket, 404);
    } catch (error) {
      onError(error, "upgrade");
      socket.destroy();
    }
  };

  const http = createServer((req, res) => void onRequest(req, res));
  if (access === null) {
    http.on("connection", (socket) => {
      const from = (socket.remoteAddress ?? "").replace(/^::ffff:/, "");
      if (from === "" || hostReach(from) === "anywhere") socket.destroy();
    });
  }
  http.on("upgrade", (req, socket, head) => void onUpgrade(req, socket, head));

  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (alive.get(ws) === false) {
        ws.terminate();
        continue;
      }
      alive.set(ws, false);
      ws.ping();
    }
  }, HEARTBEAT_MS);
  heartbeat.unref();
  const sweep = setInterval(() => {
    for (const ns of namespaces) ns.sweep();
    blocks.prune(roomExists);
  }, SWEEP_MS);
  sweep.unref();

  /** Cuts off the open sockets that could not be opened any more. What they sent and is still waiting came from someone turned away. */
  const cutOffKeptOut = () => {
    for (const ws of wss.clients) {
      const open = hostedSockets.get(ws);
      const reason = open && keptOut({ ip: open.hosted.address ?? "", token: open.token }, open.room);
      if (!reason) continue;
      open.hosted.cutOff = true;
      turnAway(ws, reason);
    }
  };

  const configure: RoomServer["configure"] = (change) => {
    name = nameOf(change.name);
    if (!access) return;
    if (change.trustProxy !== undefined) trustProxy = change.trustProxy;
    if (change.liveList !== undefined) {
      const listing = change.liveList ? "true" : "false";
      if (env.LIVE_LIST !== listing) {
        env.LIVE_LIST = listing;
        // The open live-list sockets keep their connection and are sent the new list: empty while it is off.
        void directory.post("live", "live list", (dir) => dir.refreshSockets(now()));
      }
    }
    if (change.roomsNeedPassword !== undefined) {
      // An open room's host is held to the rule too (its limits read this), but a password it has stays and a room
      // without one stays open: only a room opened afterwards is asked for one.
      env.ROOMS_NEED_PASSWORD = change.roomsNeedPassword ? "true" : "false";
    }
    if (change.welcome !== undefined) env.WELCOME_MESSAGE = change.welcome;
    if (change.allowedMods !== undefined) {
      const mods = change.allowedMods?.join(",");
      if (env.ROOM_MODS !== mods) {
        if (mods === undefined) delete env.ROOM_MODS;
        else env.ROOM_MODS = mods;
        rooms.postOpen("allowed mods", (room) => room.adminModsChanged());
      }
    }
    if (change.roomsPerIpPerDay) roomRates.roomsPerDay = change.roomsPerIpPerDay;
    if (change.roomLookupsPerIpPerHour) roomRates.lookupsPerHour = change.roomLookupsPerIpPerHour;
    // A room object reads this when it is made, so an open one keeps its own and the next one made gets the new number.
    if (change.maxRoomParticipants) env.MAX_ROOM_PARTICIPANTS = String(change.maxRoomParticipants);
    access.change(change.access, change.join ?? "name");
    cutOffKeptOut();
  };

  const removePerson: RoomAdmin["removePerson"] = async (id, person, block) => {
    if (!roomExists(id)) return null;
    return rooms.run(id, "admin remove", async (room, { sockets }) => {
      const connected = connectedIn(sockets).get(person);
      if (block && !connected) return "no-address";
      const code = (await room.adminView())?.code;
      const removed = await room.adminRemovePerson(person);
      if (!removed || !block || !connected) return removed;
      // A room that closed with them needs nobody kept out of it.
      if (block.scope === "server" || !removed.closed) {
        blocks.add({
          ...connected,
          room: block.scope === "server" ? null : { id, ...(code ? { code } : {}) },
          by: block.by,
          at: now(),
          ...(removed.name ? { name: removed.name } : {}),
        });
        cutOffKeptOut();
      }
      return removed;
    });
  };
  const admin: RoomAdmin = {
    rooms: adminRooms,
    chat: async (id) => (roomExists(id) ? rooms.look(id, "admin chat", (room) => room.adminChat()) : null),
    removeChatLine: async (id, line) =>
      roomExists(id) ? rooms.run(id, "admin chat", (room) => room.adminRemoveChatLine(line)) : null,
    removePerson,
    closeRoom: async (id) => roomExists(id) && rooms.run(id, "admin close", (room) => room.adminClose()),
    rename: async (id, name) => roomExists(id) && rooms.run(id, "admin rename", (room) => room.adminSetName(name)),
    setPassword: async (id, password) =>
      roomExists(id) && rooms.run(id, "admin password", (room) => room.adminSetPassword(password)),
    blocks: () => {
      blocks.prune(roomExists);
      return blocks.list();
    },
    unblock: (id) => blocks.remove(id),
  };

  const storage: RoomStorage = {
    sizes: () => roomSizes(store),
    snapshot: async () => {
      if (options.database === ":memory:") throw new Error("rooms kept in memory have no backups");
      return openSnapshot(options.database);
    },
    ids: () => store.objectNames("GAME_ROOM"),
    replace: (staged) => {
      replaceRooms(store, staged, now());
      // All in one go with the above: no message, alarm or call comes between the old rooms and the new.
      // The rooms are replaced by now, so whatever goes wrong here must not say that they weren't.
      const settle = (what: string, work: () => void): void => {
        try {
          work();
        } catch (error) {
          onError(error, what);
        }
      };
      for (const ns of [rooms, codes, directory]) settle(`restart of ${ns.kind}`, () => ns.startOver());
      settle("prune of the blocks", () => blocks.prune(roomExists));
    },
  };

  return {
    http,
    env,
    health,
    admin,
    storage,
    branding,
    configure,
    probe,
    listen: (port, host) =>
      new Promise((resolve, reject) => {
        http.once("error", reject);
        http.listen(port, host, () => {
          const address = http.address();
          resolve(typeof address === "object" && address ? address.port : port);
        });
      }),
    close: async () => {
      clearInterval(heartbeat);
      clearInterval(sweep);
      for (const ns of namespaces) ns.shutdown();
      for (const ws of [...wss.clients, ...turnedAway.clients, ...probeSockets.clients]) ws.terminate();
      const closed = new Promise<void>((resolve) => http.close(() => resolve()));
      http.closeAllConnections();
      await closed;
      store.close();
    },
  };
}
