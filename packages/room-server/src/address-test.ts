/**
 * The address test of the admin panel's Network page (#1454): the server tries the address its owner saved, from where it
 * runs, and says what players would run into. It checks, in order, that the name leads somewhere, that the certificate is
 * one browsers take, that this server answers on the address, that a WebSocket gets through to it and stays open, that
 * "Behind a proxy" is set the way the test's own connection came in, and, for an address over the internet, whether the
 * players' port also answers without HTTPS.
 *
 * The owner sets the address and DNS may point it anywhere, so this is a request the server makes on someone's word:
 * - only the saved address is tried, only at fixed paths under it (`/health`, `PROBE_PATH`) and, for the port, only the
 *   players' own port on its host;
 * - no redirect is followed, a reply is read up to `MAX_REPLY_BYTES` and each step and the whole test have a time limit;
 * - link-local addresses (169.254.0.0/16, fe80::/10, where cloud hosts keep their metadata) are never connected to;
 * - what comes back is never passed on: not a body, a header, a status or an error message. The panel gets only the
 *   fields of `AdminAddressTest`, which say whether something answered as this server, and a certificate's end.
 *
 * Whether the WebSocket reached THIS server and not another one on the same address is proven by a one-time value the
 * server makes for the test, sends in the WebSocket's address and recognises when the connection arrives (`server.ts`).
 *
 * Every network call is a dependency (`AddressTestDeps`), so the logic is tested without a network.
 */
import { lookup as dnsLookup } from "node:dns";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { connect as tlsConnect } from "node:tls";
import { WebSocket } from "ws";
import type { AdminAddressCheck, AdminAddressTest, AdminReach } from "@mc/room-admin/api";

/** The path the test's WebSocket opens on, under the address; the value that proves the way is in its query. */
export const PROBE_PATH = "/net-check";
export const PROBE_QUERY = "probe";
/** How long the server keeps the test's WebSocket open: the test itself closes it after `STAY_MS`. */
export const PROBE_OPEN_MS = 4_000;
/** One step, and the whole test, may take about this long. */
export const STEP_MS = 5_000;
export const TEST_MS = 15_000;
/** A WebSocket that stays open this long counts as one that stays open. */
export const STAY_MS = 2_000;
/** A reply is read up to this many bytes; `/health` is a few hundred. */
export const MAX_REPLY_BYTES = 4_096;
/** A certificate with less time left than this is worth a look. */
export const CERTIFICATE_WARN_MS = 14 * 24 * 60 * 60 * 1000;

/** What the server learned about the connection that came in with the test's value. */
export interface ProbeArrival {
  /** `X-Forwarded-For` was there, and its last entry is an address: a proxy passed the connection on. */
  readonly forwarded: boolean;
}

/** One outstanding value, made by the server for one test: it is good only until `close`, and for one connection. */
export interface NetworkProbe {
  readonly value: string;
  /** The connection that came in with the value, or null while none has. */
  arrival(): ProbeArrival | null;
  close(): void;
}

export interface AddressTestInput {
  /** The saved address as `normalizeRoomServer` made it; it may have a path. */
  readonly address: string;
  readonly reach: AdminReach | null;
  /** "Behind a proxy" as the server runs now. */
  readonly proxy: boolean;
  /** The port the server itself listens on. */
  readonly port: number;
  /** Makes the one-time value for the WebSocket step. */
  readonly probe: () => NetworkProbe;
}

export interface AddressTestDeps {
  /** The addresses a name has; rejects when there are none. */
  lookup(host: string, timeoutMs: number): Promise<readonly string[]>;
  /** A TLS handshake alone, with no request. `until`: when the certificate runs out. Rejects when none can be made. */
  certificate(
    host: string,
    port: number,
    timeoutMs: number,
  ): Promise<{ readonly trusted: boolean; readonly until?: number | undefined }>;
  /** One GET, whose redirect is not followed and whose body is read up to `maxBytes`. Rejects when nothing answers. */
  get(url: URL, timeoutMs: number, maxBytes: number): Promise<{ readonly status: number; readonly body: string }>;
  /** Opens a WebSocket and leaves it open for `stayMs`: whether it opened, and whether it was still open then. */
  socket(url: URL, timeoutMs: number, stayMs: number): Promise<{ readonly opened: boolean; readonly stayed: boolean }>;
  now(): number;
}

const tried = async <T>(attempt: () => Promise<T>): Promise<T | null> => {
  try {
    return await attempt();
  } catch {
    return null;
  }
};

/** Whether a reply is a room server's `/health`. */
const isRoomServer = (reply: { readonly status: number; readonly body: string } | null): boolean => {
  if (reply?.status !== 200) return false;
  try {
    return (JSON.parse(reply.body) as { server?: unknown } | null)?.server === "mc-room-server";
  } catch {
    return false;
  }
};

/** Runs the test. It never throws, and what it returns has only what `AdminAddressTest` names. */
export async function testAddress(
  input: AddressTestInput,
  deps: AddressTestDeps = networkDeps,
): Promise<AdminAddressTest> {
  const url = new URL(input.address);
  const secure = url.protocol === "https:";
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const prefix = url.pathname.replace(/\/+$/, "");
  const addressPort = Number(url.port || (secure ? 443 : 80));
  const started = deps.now();
  /** What a step may take: the step's limit, or what is left of the test's. At most 0 once there is no time. */
  const left = (): number => Math.min(STEP_MS, started + TEST_MS - deps.now());
  const checks: AdminAddressCheck[] = [];
  let reached = true;

  // The name and the certificate, only for an address over HTTPS.
  let named = false;
  if (secure) {
    const budget = left();
    const found = budget > 0 ? await tried(() => deps.lookup(host, budget)) : null;
    named = found !== null && found.length > 0;
    checks.push({ key: "name", result: named ? "ok" : "failed", to: (found ?? []).slice(0, 3) });
    if (!named) {
      checks.push({ key: "https", result: "skipped" });
      reached = false;
    } else {
      const wait = left();
      const certificate = wait > 0 ? await tried(() => deps.certificate(host, addressPort, wait)) : null;
      if (!certificate?.trusted) {
        checks.push({ key: "https", result: "failed" });
        reached = false;
      } else {
        const soon = certificate.until !== undefined && certificate.until - deps.now() < CERTIFICATE_WARN_MS;
        checks.push({
          key: "https",
          result: soon ? "check" : "ok",
          ...(certificate.until === undefined ? {} : { until: certificate.until }),
        });
      }
    }
  }

  // This server answers there.
  let ours = false;
  if (!reached) {
    checks.push({ key: "server", result: "skipped" });
  } else {
    const budget = left();
    const health = new URL(`${url.origin}${prefix}/health`);
    const reply = budget > 0 ? await tried(() => deps.get(health, budget, MAX_REPLY_BYTES)) : null;
    ours = isRoomServer(reply);
    checks.push(
      ours
        ? { key: "server", result: "ok" }
        : { key: "server", result: "failed", ...(reply === null ? {} : { other: true as const }) },
    );
  }

  // A WebSocket gets through to this server and stays open, and says how the connection came in.
  let arrival: ProbeArrival | null = null;
  if (!ours) {
    checks.push({ key: "live", result: "skipped" });
  } else {
    const probe = input.probe();
    try {
      const budget = left();
      const live = new URL(
        `${secure ? "wss" : "ws"}://${url.host}${prefix}${PROBE_PATH}?${PROBE_QUERY}=${probe.value}`,
      );
      const opened = budget > 0 ? await tried(() => deps.socket(live, budget, STAY_MS)) : null;
      const came = probe.arrival();
      // `/health` says that a room server answers, not which one. Somebody took the connection and it was not this server: the
      // address leads to another one, such as the machine this server was moved from.
      if (opened?.opened && !came) ours = false;
      arrival = opened?.stayed ? came : null;
    } finally {
      probe.close();
    }
    if (!ours) checks.splice(-1, 1, { key: "server", result: "failed", other: true });
    checks.push({ key: "live", result: !ours ? "skipped" : arrival ? "ok" : "failed" });
  }

  // "Behind a proxy" set as the connection came in. Turning it on where players can also come in directly would let
  // them claim any address, so the panel says what to turn and the owner decides.
  if (!arrival) {
    checks.push({ key: "proxy", result: "skipped" });
  } else if (secure && !arrival.forwarded) {
    // This server speaks plain HTTP, so on an HTTPS address something in front took the connection, and hid whose it was.
    checks.push({ key: "proxy", result: "check", turn: "header" });
  } else if (arrival.forwarded !== input.proxy) {
    checks.push({ key: "proxy", result: "check", turn: arrival.forwarded ? "on" : "off" });
  } else {
    checks.push({ key: "proxy", result: "ok" });
  }

  // Players' own port, open on an address over the internet: where it is not meant to be, it carries no HTTPS.
  if (input.reach === "internet" && named && addressPort !== input.port) {
    const budget = left();
    const direct = new URL(`http://${url.hostname}:${input.port}/health`);
    const reply = budget > 0 ? await tried(() => deps.get(direct, budget, MAX_REPLY_BYTES)) : null;
    if (isRoomServer(reply)) checks.push({ key: "port", result: "check", port: input.port });
  }

  return { address: input.address, at: deps.now(), checks };
}

// ---- The network, as it is ----------------------------------------------------------------------------------------

const LINK_LOCAL = new BlockList();
LINK_LOCAL.addSubnet("169.254.0.0", 16, "ipv4");
LINK_LOCAL.addSubnet("fe80::", 10, "ipv6");

/** An address typed as a number is not looked up, so it is checked itself. */
const refuseLinkLocal = (host: string): void => {
  const bare = host.replace(/^\[|\]$/g, "");
  const version = isIP(bare);
  if (version !== 0 && LINK_LOCAL.check(bare, version === 6 ? "ipv6" : "ipv4")) throw new Error("not allowed");
};

/** Resolves a name for a connection the test makes, leaving out link-local addresses, so a name can't lead to a cloud host's metadata. */
const connectLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, options, (error, address, family) => {
    if (error) return callback(error, address as never, family as never);
    const all = Array.isArray(address) ? address : [{ address, family: family ?? 4 }];
    const allowed = all.filter((one) => !LINK_LOCAL.check(one.address, one.family === 6 ? "ipv6" : "ipv4"));
    if (allowed.length === 0) return callback(new Error("not allowed") as NodeJS.ErrnoException, "", 4);
    if (Array.isArray(address)) return callback(null, allowed);
    return callback(null, allowed[0]!.address, allowed[0]!.family);
  });
};

export const networkDeps: AddressTestDeps = {
  now: () => Date.now(),

  lookup: (host, timeoutMs) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("timeout")), timeoutMs);
      dnsLookup(host, { all: true }, (error, found) => {
        clearTimeout(timer);
        if (error) reject(error);
        else resolve(found.map((one) => one.address));
      });
    }),

  certificate: (host, port, timeoutMs) =>
    new Promise((resolve, reject) => {
      refuseLinkLocal(host);
      const socket = tlsConnect({
        host,
        port,
        ...(isIP(host) === 0 ? { servername: host } : {}),
        // The handshake is looked at, not trusted: what it says is the answer.
        rejectUnauthorized: false,
        lookup: connectLookup,
      });
      const timer = setTimeout(() => {
        socket.destroy();
        reject(new Error("timeout"));
      }, timeoutMs);
      socket.once("secureConnect", () => {
        clearTimeout(timer);
        const until = Date.parse(socket.getPeerCertificate().valid_to ?? "");
        const trusted = socket.authorized;
        socket.destroy();
        resolve({ trusted, ...(Number.isFinite(until) ? { until } : {}) });
      });
      socket.on("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
    }),

  get: (url, timeoutMs, maxBytes) =>
    new Promise((resolve, reject) => {
      refuseLinkLocal(url.hostname);
      const secure = url.protocol === "https:";
      let over = false;
      const timer = setTimeout(() => {
        request.destroy();
        reject(new Error("timeout"));
      }, timeoutMs);
      const request = (secure ? httpsRequest : httpRequest)(
        {
          host: url.hostname.replace(/^\[|\]$/g, ""),
          port: Number(url.port || (secure ? 443 : 80)),
          path: url.pathname,
          method: "GET",
          headers: { Accept: "application/json", "User-Agent": "mc-room-server-address-test", Connection: "close" },
          agent: false,
          lookup: connectLookup,
        },
        (reply) => {
          const parts: Buffer[] = [];
          let size = 0;
          reply.on("data", (chunk: Buffer) => {
            if (over) return;
            size += chunk.length;
            parts.push(chunk);
            if (size > maxBytes) {
              // A health answer is small: anything this long is something else, and is not read on.
              over = true;
              request.destroy();
              clearTimeout(timer);
              resolve({ status: reply.statusCode ?? 0, body: "" });
            }
          });
          reply.on("end", () => {
            clearTimeout(timer);
            if (!over) resolve({ status: reply.statusCode ?? 0, body: Buffer.concat(parts).toString("utf8") });
          });
          reply.on("error", () => {});
        },
      );
      request.on("error", (error) => {
        clearTimeout(timer);
        if (!over) reject(error);
      });
      request.end();
    }),

  socket: (url, timeoutMs, stayMs) =>
    new Promise((resolve) => {
      // Thrown here, it rejects the promise.
      refuseLinkLocal(url.hostname);
      let opened = false;
      let settled = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const ws = new WebSocket(url, {
        followRedirects: false,
        maxPayload: 1024,
        perMessageDeflate: false,
        lookup: connectLookup,
        headers: { "User-Agent": "mc-room-server-address-test" },
      });
      const settle = (stayed: boolean): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        ws.terminate();
        resolve({ opened, stayed });
      };
      // `handshakeTimeout` starts again with every byte that comes in, so a slow answer could hold the test for hours.
      timer = setTimeout(() => settle(false), timeoutMs);
      ws.on("open", () => {
        clearTimeout(timer);
        opened = true;
        timer = setTimeout(() => settle(true), stayMs);
      });
      ws.on("close", () => settle(false));
      ws.on("error", () => settle(false));
      ws.on("unexpected-response", () => settle(false));
    }),
};
