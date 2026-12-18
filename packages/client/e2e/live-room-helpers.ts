import { randomBytes } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { test as base, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { clickStop } from "./wave6-helpers-a.js";
import { WebSocket, WebSocketServer } from "ws";
import { GameRoomLogic, sha256Hex, type RoomSocket } from "../../sync-worker/src/game-room.js";
import type { Participant } from "../../sync-worker/src/room-protocol.js";
import { MemoryStorage } from "../../sync-worker/src/test-support.js";

/**
 * A real room server for the live-watch specs (issue #876, docs/live-game-rooms.md). The e2e suite does not run the
 * sync Worker, and Playwright's `route` / `routeWebSocket` do not see the sockets and fetches the client makes from its
 * dedicated workers, so this listens on a free port of its own and answers `POST /room` and the `/room/:id/ws` upgrade.
 * Behind it is the Worker's own room logic (`GameRoomLogic`, over an in-memory storage), so the specs run the true
 * protocol: ordering, rosters, resend, `closed`.
 *
 * Every test has its own server, so Playwright's workers run these specs side by side, and something else on the dev
 * build's own address (`DEV_SYNC_URL`, a `wrangler dev` say) is left alone (#1476). The `test` below tells every page
 * of the test where its server is (`useSyncAddress`), and the page passes that on to its workers
 * (`save-data/transfer-config.ts`).
 */

const ID_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

/** A message as a client sent it: the parsed JSON, plus whether its socket said hello with a token (the host). */
export interface Sent {
  readonly v: number;
  readonly ch: string;
  readonly kind: string;
  readonly host: boolean;
  readonly [key: string]: unknown;
}

export interface RoomServerOptions {
  /** The room's participant cap (host included); a joiner past it is turned away `full`. */
  readonly maxParticipants?: number;
  /**
   * Host migration (#884): the room advertises `succession` and keeps a hosting row, as the Cloudflare wrapper does. Off by
   * default, so the other specs run the room server as before. `advanceClock` is for the grace this switch brings.
   */
  readonly hostMigration?: boolean;
}

export interface ServerRoom {
  readonly id: string;
  /** Commands the room holds of the first table. */
  logLength(): number;
  /** Closes the room the way its idle or end rule does: everyone is told `closed`. */
  shutdown(reason?: "ended" | "idle" | "disabled"): Promise<void>;
}

export interface RoomServer {
  /** Where it answers, `http://localhost:<port>`: the sync address this test's pages use. */
  readonly url: string;
  /** `POST /room` calls so far. */
  creates(): number;
  /** WebSocket connections opened so far. */
  sockets(): number;
  /** Everything clients sent, in order. */
  readonly sent: Sent[];
  /** The newest room created, or null before the first. */
  room(): ServerRoom | null;
  /** A raw watcher in `roomId` (it counts in the roster); `leave()` drops it. */
  joinWatcher(roomId: string): Promise<{ leave(): void }>;
  /**
   * Holds the host's `commands` batches while on, and hands them on as one batch when turned off, the way the host's
   * own log goes out after its socket comes back (#1017): a guest takes such a catch-up with no events of its own.
   */
  holdHostCommands(on: boolean): void;
  /**
   * Moves the room's clock `ms` ahead and runs the newest room's alarm, so a grace (`HOST_GRACE_MS`, 60 s) passes without
   * the spec waiting for it. The room's other timers read the same clock; the browsers' own clocks do not move.
   */
  advanceClock(ms: number): Promise<void>;
  /**
   * Says `message` to the newest room as its host's socket would (the host's own device sends the same frame): a request
   * the room judges as any other. For the host's requests that have no control on the table's screen (a hand-over is
   * made from the lobby's settings, which a started game has no way back to).
   */
  sendAsHost(message: Record<string, unknown>): Promise<void>;
  stop(): Promise<void>;
}

/** Listens on a free port the system picks, and returns it. */
const listenOnFreePort = (server: Server): Promise<number> =>
  new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, () => {
      server.off("error", reject);
      resolve((server.address() as AddressInfo).port);
    });
  });

/** Starts a room server on a free port. */
export async function startRoomServer(options: RoomServerOptions = {}): Promise<RoomServer> {
  const rooms = new Map<string, { logic: GameRoomLogic; token: string; hostAdapter?: RoomSocket }>();
  // The room's clock: real time plus what `advanceClock` has added (nothing, unless a spec asks).
  let skew = 0;
  const clock = (): number => Date.now() + skew;
  const sent: Sent[] = [];
  const clients = new Set<{ terminate(): void }>();
  let creates = 0;
  let sockets = 0;
  let newest: string | null = null;
  let holding = false;
  const releases = new Set<() => void>();

  const roomOf = (id: string): ServerRoom => ({
    id,
    logLength: () => rooms.get(id)?.logic.logLength() ?? 0,
    shutdown: async (reason = "ended") => {
      await rooms.get(id)?.logic.shutdown(reason);
      rooms.delete(id);
    },
  });

  const codes = new Map<string, string>();
  const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  const pickCode = (): string => [...randomBytes(6)].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
  const pick = (n: number): string => [...randomBytes(n)].map((b) => ID_ALPHABET[b % ID_ALPHABET.length]).join("");

  const server = createServer((request, response) => {
    const path = new URL(request.url ?? "/", "http://x").pathname;
    if (request.method === "OPTIONS") {
      response.writeHead(204, CORS).end();
    } else if (request.method === "POST" && path === "/room") {
      creates++;
      let text = "";
      request.on("data", (chunk) => (text += chunk));
      request.on("end", () => {
        // A lobby room (`{ "lobby": true }`, what Host makes) gets a 6-character code that `GET /room/code/:code` resolves.
        let lobby = false;
        try {
          lobby = (JSON.parse(text) as { lobby?: unknown } | null)?.lobby === true;
        } catch {
          lobby = false;
        }
        const roomId = pick(12);
        const code = lobby ? pickCode() : null;
        const hostToken = pick(32);
        const limits = {
          maxParticipants: options.maxParticipants ?? 25,
          maxMessageBytes: 64 * 1024,
          maxLogBytes: 8 * 1024 * 1024,
          ...(options.hostMigration ? { hostMigration: true } : {}),
        };
        const logic = new GameRoomLogic(new MemoryStorage(), limits, clock);
        void sha256Hex(hostToken)
          .then((hash) => logic.create(hash, clock(), code ? { code, roomId } : undefined))
          .then(() => {
            rooms.set(roomId, { logic, token: hostToken });
            if (code) codes.set(code, roomId);
            newest = roomId;
            response.writeHead(201, { ...CORS, "Content-Type": "application/json" });
            response.end(JSON.stringify({ roomId, hostToken, table: "t1", ...(code ? { code } : {}) }));
          });
      });
    } else if (request.method === "GET" && /^\/room\/code\/[^/]+$/.test(path)) {
      const code = decodeURIComponent(path.slice("/room/code/".length))
        .replace(/[\s-]+/g, "")
        .toUpperCase();
      const roomId = codes.get(code);
      if (roomId && rooms.has(roomId)) {
        response.writeHead(200, { ...CORS, "Content-Type": "application/json" });
        response.end(JSON.stringify({ roomId }));
      } else {
        response.writeHead(404, { ...CORS, "Content-Type": "application/json" });
        response.end(JSON.stringify({ reason: "not-found", error: "not found" }));
      }
    } else {
      response.writeHead(404, { ...CORS, "Content-Type": "application/json" });
      response.end(JSON.stringify({ reason: "not-found", error: "not found" }));
    }
  });

  const wss = new WebSocketServer({ noServer: true });
  server.on("upgrade", (request, socket, head) => {
    const match = /^\/room\/([^/]+)\/ws$/.exec(new URL(request.url ?? "/", "http://x").pathname);
    wss.handleUpgrade(request, socket, head, (ws) => {
      sockets++;
      const room = match ? rooms.get(match[1]!) : undefined;
      if (!room) {
        ws.close(1011, "no such room");
        return;
      }
      let participant: Participant | null = null;
      let isHost = false;
      const adapter: RoomSocket = {
        send: (text) => ws.send(text),
        close: (code, reason) => ws.close(code, reason),
        getParticipant: () => participant,
        setParticipant: (p) => {
          participant = p;
        },
        clearParticipant: () => {
          participant = null;
        },
      };
      clients.add(ws);
      // Messages are handled one at a time per socket, as the Durable Object does.
      let chain: Promise<void> = Promise.resolve();
      const held: { readonly commands: readonly unknown[]; readonly checksums?: Record<string, string> }[] = [];
      const release = (): void => {
        const first = held[0];
        if (!first) return;
        const merged = {
          ...first,
          commands: held.flatMap((batch) => batch.commands),
          checksums: Object.assign({}, ...held.map((batch) => batch.checksums ?? {})) as Record<string, string>,
        };
        held.length = 0;
        const text = JSON.stringify(merged);
        chain = chain.then(() => room.logic.message(adapter, text));
      };
      releases.add(release);
      ws.on("message", (data) => {
        const text = data.toString();
        // The keepalive (#1419) is a plain text frame, not JSON: the room's own logic answers it with a pong.
        if (text === "ping") {
          chain = chain.then(() => room.logic.message(adapter, text));
          return;
        }
        const parsed = JSON.parse(text) as Omit<Sent, "host">;
        if (parsed.kind === "hello") {
          isHost = typeof parsed.token === "string";
          if (isHost) room.hostAdapter = adapter;
        }
        if (holding && isHost && parsed.kind === "commands") {
          sent.push({ ...parsed, host: isHost });
          held.push(parsed as unknown as (typeof held)[number]);
          return;
        }
        sent.push({ ...parsed, host: isHost });
        chain = chain.then(() => room.logic.message(adapter, text));
      });
      ws.on("close", () => {
        releases.delete(release);
        clients.delete(ws);
        if (room.hostAdapter === adapter) delete room.hostAdapter;
        chain = chain.then(() => room.logic.close(adapter));
      });
    });
  });

  const port = await listenOnFreePort(server);
  const url = `http://localhost:${port}`;

  return {
    url,
    creates: () => creates,
    sockets: () => sockets,
    sent,
    room: () => (newest ? roomOf(newest) : null),
    joinWatcher: (roomId) =>
      new Promise((resolve, reject) => {
        const ws = new WebSocket(`ws://localhost:${port}/room/${roomId}/ws`);
        ws.on("error", reject);
        ws.on("open", () => ws.send(JSON.stringify({ v: 1, ch: "room", kind: "hello", caps: ["watch"] })));
        ws.on("message", (data) => {
          if ((JSON.parse(data.toString()) as { kind: string }).kind === "welcome") {
            resolve({ leave: () => ws.close() });
          }
        });
      }),
    holdHostCommands: (on) => {
      holding = on;
      if (!on) for (const release of releases) release();
    },
    advanceClock: async (ms) => {
      skew += ms;
      const room = newest ? rooms.get(newest) : undefined;
      await room?.logic.alarm(clock());
    },
    sendAsHost: async (message) => {
      const room = newest ? rooms.get(newest) : undefined;
      if (!room?.hostAdapter) throw new Error("sendAsHost: the newest room has no connected host");
      await room.logic.message(room.hostAdapter, JSON.stringify({ v: 1, ...message }));
    },
    stop: () =>
      new Promise((resolve) => {
        // `terminate`, not `close`: a close handshake waits on a peer that may already be gone, and one socket left
        // open keeps the port bound for the next spec.
        for (const client of clients) client.terminate();
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

/** Replaces the clipboard and share sheet with recorders: `window.__copied` holds what was copied last. */
export async function stubClipboard(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __copied?: string | null };
    w.__copied = null;
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: (text: string) => {
          w.__copied = text;
          return Promise.resolve();
        },
      },
      configurable: true,
    });
  });
}

export const copiedText = (page: Page): Promise<string | null> =>
  page.evaluate(() => (window as unknown as { __copied?: string | null }).__copied ?? null);

/** Tells every page of `context` to use `url` as its sync address, before the app loads (`runtimeSyncUrl`). */
export async function useSyncAddress(context: BrowserContext, url: string): Promise<void> {
  await context.addInitScript((address) => {
    (window as unknown as { __mcSyncUrl: string }).__mcSyncUrl = address;
  }, url);
}

/**
 * Has every context `browser` opens until the returned undo use `url` as its sync address. The room specs open each
 * other player's browser themselves (`browser.newContext`), so this covers all of them without each spec having to.
 */
function sendNewContextsTo(browser: Browser, url: string): () => void {
  const own = Object.getOwnPropertyDescriptor(browser, "newContext");
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (...args: Parameters<Browser["newContext"]>) => {
    const context = await newContext(...args);
    await useSyncAddress(context, url);
    return context;
  };
  return () => {
    if (own) Object.defineProperty(browser, "newContext", own);
    else delete (browser as { newContext?: unknown }).newContext;
  };
}

/**
 * `test` with a `room` fixture: a room server of the test's own, on a free port, and every page of the test pointed at it:
 * the test's own `page` and `context`, and any context it opens for another player.
 *
 * The fixture is `auto`: a spec that never names `room` (a two-browser room game starts its own room through the dev
 * jumps) still needs the server up.
 */
export const test = base.extend<{ room: RoomServer; roomOptions: RoomServerOptions }>({
  /** The fixture server's options: `test.use({ roomOptions: { maxParticipants: 1 } })` for a small room. */
  roomOptions: [{}, { option: true }],
  room: [
    async ({ roomOptions, browser }, use) => {
      const server = await startRoomServer(roomOptions);
      const restore = sendNewContextsTo(browser, server.url);
      try {
        await use(server);
      } finally {
        restore();
        await server.stop();
      }
    },
    { timeout: 300_000, auto: true },
  ],
  context: async ({ context, room }, use) => {
    await useSyncAddress(context, room.url);
    await use(context);
  },
});

/**
 * Opens a room's join link as a guest does on the web version on a desktop: the page asks first ("Open in the desktop
 * app" or "Continue in the browser", `scenes/boot.ts`), and a guest who wants the browser presses Continue.
 */
export async function openJoinLink(page: Page, code: string): Promise<void> {
  await page.goto(`/#join=${code}`);
  await clickStop(page, "replay-link-action", "Boot", 30000);
}
