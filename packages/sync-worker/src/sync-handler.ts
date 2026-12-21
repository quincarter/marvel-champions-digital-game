/**
 * The device-sync routes (`/sync/<spaceId>...`, see `sync-protocol.ts`). Like the transfer routes, the Worker sees only
 * ciphertext; what it guards is abuse. Every request is counted up front against the caller's sync counters in the
 * RateLimiter object (a request and, until it authenticates, a failure), so parallel guesses cannot all slip in before
 * any failure lands; a request that reaches a space with the right token gets its failure refunded.
 */

import { accountsOn } from "./account-handler.js";
import { parseSessionToken } from "./account-protocol.js";
import type { HandlerDeps } from "./handler.js";
import { clientKey } from "./client-key.js";
import { preflightHeaders } from "./cors.js";
import { readCappedText } from "./read-capped.js";
import type { DurableObjectNamespaceLike, Env } from "./env.js";
import { TURNSTILE_HEADER, type TransferErrorReason } from "./protocol.js";
import { makeServerPass, publicServerPassKey, serverPassesOn } from "./server-pass.js";
import { LISTING_SERVER_ID, SERVER_ID_PATTERN } from "./server-pass-protocol.js";
import { turnstileOk } from "./turnstile.js";
import {
  DEFAULT_MAX_SPACE_BYTES,
  MAX_BATCH_BYTES,
  SPACE_ID_PATTERN,
  TOKEN_PATTERN,
  type SyncError,
  type SyncErrorReason,
} from "./sync-protocol.js";

/** `/sync/<id>`, `/sync/<id>/changes`, `/sync/<id>/batch`, `/sync/<id>/server-pass`, `/sync/<id>/list-pass`. */
export const SYNC_PATH = /^\/sync\/([^/]+)(?:\/(changes|batch|server-pass|list-pass))?$/;

type Reason = TransferErrorReason | SyncErrorReason;

const MESSAGES: Record<Reason, string> = {
  disabled: "Device sync is turned off right now.",
  origin: "This site is not allowed to use device sync.",
  "bad-request": "That sync request was not understood.",
  "too-many-ops": "That sync batch has too many changes.",
  "too-large": "That sync change is too large.",
  "space-full": "Your sync space is full. Delete some saves to make room.",
  "rate-limited": "Too many sync requests. Try again later.",
  blocked: "Too many failed sync attempts from this network. Try again later.",
  deleting: "This account is being deleted.",
  turnstile: "The human check failed. Try again.",
  "not-found": "No sync space matches that recovery code.",
  server: "Device sync hit a problem. Try again.",
};

const STATUS: Record<Reason, number> = {
  disabled: 503,
  origin: 403,
  "bad-request": 400,
  "too-many-ops": 400,
  "too-large": 413,
  "space-full": 413,
  "rate-limited": 429,
  blocked: 429,
  turnstile: 403,
  "not-found": 404,
  deleting: 409,
  server: 500,
};

function fail(reason: Reason, headers: Record<string, string>, retryAfterMs?: number): Response {
  const body: SyncError = { reason, error: MESSAGES[reason] };
  const extra =
    retryAfterMs === undefined ? {} : { "Retry-After": String(Math.max(1, Math.ceil(retryAfterMs / 1000))) };
  return Response.json(body, {
    status: STATUS[reason],
    headers: { ...headers, ...extra, "Cache-Control": "no-store" },
  });
}

function stubFor(namespace: DurableObjectNamespaceLike, name: string) {
  return namespace.get(namespace.idFromName(name));
}

async function retryAfterOf(response: Response): Promise<number> {
  return ((await response.json()) as { retryAfterMs: number }).retryAfterMs;
}

function maxSpaceBytes(env: Env): number {
  const parsed = Number.parseInt(env.MAX_SPACE_BYTES ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_MAX_SPACE_BYTES;
}

/** Room for a batch at MAX_BATCH_BYTES of data: base64 is 4/3 of the bytes, plus the JSON around each op. */
const MAX_BODY_BYTES = Math.ceil((MAX_BATCH_BYTES * 4) / 3) + 64 * 1024;

const MAX_PASS_BODY_BYTES = 1024;

/**
 * The room server a pass is asked for, or null. `LISTING_SERVER_ID` is never asked for here (#1598): its passes come
 * only from `list-pass`, for an account, so a self-hosted server that claims that id collects nothing of use.
 */
function serverIn(body: string | null): string | null {
  try {
    const { server } = JSON.parse(body ?? "") as { server?: unknown };
    return typeof server === "string" && SERVER_ID_PATTERN.test(server) && server !== LISTING_SERVER_ID ? server : null;
  } catch {
    return null;
  }
}

export async function handleSync(
  request: Request,
  env: Env,
  deps: HandlerDeps,
  cors: Record<string, string>,
  origin: string | null,
  match: RegExpExecArray,
): Promise<Response> {
  const now = deps.now();
  const [, spaceId = "", sub] = match;
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: origin ? preflightHeaders(origin) : {} });
  }
  // `GET /sync/status`: whether sync is on offer, before any limiter or Durable Object is touched (the client asks once
  // before it invites a player to set sync up). "status" is no space id, so it takes nothing from a real route.
  if (spaceId === "status" && sub === undefined && request.method === "GET") {
    if (env.SYNC_ENABLED !== "true") return fail("disabled", cors);
    return Response.json({ sync: true }, { headers: { ...cors, "Cache-Control": "no-store" } });
  }
  if (env.SYNC_ENABLED !== "true") return fail("disabled", cors);
  // `GET /sync/server-pass-key`, which self-hosted room servers read now and then (`server-pass-protocol.ts`).
  if (spaceId === "server-pass-key" && sub === undefined && request.method === "GET") {
    const key = await publicServerPassKey(env);
    if (!key) return fail("disabled", cors);
    return Response.json(key, { headers: { ...cors, "Cache-Control": "public, max-age=3600" } });
  }
  const listing = sub === "list-pass";
  const passing = sub === "server-pass" || listing;
  if (passing && !serverPassesOn(env)) return fail("disabled", cors);

  // Method and route pairs; anything else is not a route (and costs the caller nothing).
  const route =
    sub === "changes" && request.method === "GET"
      ? "/changes"
      : sub === "batch" && request.method === "POST"
        ? "/batch"
        : passing && request.method === "POST"
          ? // The space only says whether the caller may use it; the pass is made here.
            "/info"
          : sub === undefined && request.method === "POST"
            ? "/create"
            : sub === undefined && request.method === "GET"
              ? "/info"
              : sub === undefined && request.method === "DELETE"
                ? "/wipe"
                : null;
  if (!route) return fail("not-found", cors);

  // A device session of an account (`mca.<account>.<device>.<secret>`) stands in for a recovery-code token on the
  // account's own space; nothing else about the route changes.
  const bearer = /^Bearer (\S+)$/i.exec(request.headers.get("Authorization") ?? "")?.[1] ?? "";
  const session = parseSessionToken(bearer);
  if (session && !accountsOn(env, false)) return fail("disabled", cors);

  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const isCreate = route === "/create";
  const validSpace = SPACE_ID_PATTERN.test(spaceId);
  // The space id names the failure bucket; anything that is not a space id shares one.
  const space = validSpace ? spaceId : "invalid";
  const limiterCall = (path: string, query = "") =>
    stubFor(env.RATE_LIMITER, `ip:${clientKey(ip)}`).fetch(
      new Request(`https://limiter${path}${query}`, { method: "POST", headers: { "X-Now": String(now) } }),
    );
  // The failure counted up front is taken back for anything that is not a failed attempt; rows the space wrote are
  // charged to the IP. The batch is already committed by then, so a limiter that fails here must not fail the request.
  const refund = async (rows = 0) => {
    try {
      await limiterCall("/sync-refund", `?space=${space}&rows=${rows}`);
    } catch {
      // Best effort.
    }
  };

  let reserved = false;
  let slot = false;
  let existingOnly = false;
  let quotaRetryMs = 0;
  try {
    if (isCreate && !session && env.TURNSTILE_SECRET) {
      const token = request.headers.get(TURNSTILE_HEADER) ?? "";
      if (!token || !(await turnstileOk(env.TURNSTILE_SECRET, token, ip, deps.fetch))) return fail("turnstile", cors);
    }

    const allowance = await limiterCall("/sync-attempt", `?space=${space}`);
    if (allowance.status === 429) {
      const { reason, retryAfterMs } = (await allowance.json()) as { reason: Reason; retryAfterMs: number };
      return fail(reason, cors, retryAfterMs);
    }
    if (!allowance.ok) return fail("server", cors);
    reserved = true;

    let token = bearer;
    if (!validSpace || (!session && !TOKEN_PATTERN.test(token))) return fail("not-found", cors);

    if (session) {
      // The account object checks the session and that this is its own space, and hands back the space's token. A
      // wrong, unknown or signed-out session and another account's space look alike, and keep the failure counted.
      const authorized = await stubFor(env.ACCOUNT!, session.accountId).fetch(
        new Request("https://account/authorize", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${bearer}`,
            "X-Account-Id": session.accountId,
            "X-Space-Id": spaceId,
            "X-Now": String(now),
          },
        }),
      );
      // The session is the account's own, so this is not a failed attempt: give the reserved failure back.
      if (authorized.status === 409) {
        reserved = false;
        await refund();
        return fail("deleting", cors);
      }
      if (!authorized.ok) return fail("not-found", cors);
      token = ((await authorized.json()) as { spaceToken: string }).spaceToken;
    }

    // An account's one space is made with the account's sign-in, which has its own allowance, so a session does not
    // spend the per-IP quota of new recovery-code spaces.
    if (isCreate && !session) {
      const taken = await limiterCall("/sync-create");
      if (taken.status === 429) {
        // Over the daily quota of new spaces: an existing space can still be confirmed, nothing new is made.
        existingOnly = true;
        quotaRetryMs = await retryAfterOf(taken);
      } else if (taken.ok) {
        slot = true;
      } else {
        return fail("server", cors);
      }
    }

    let body: string | null = null;
    let server: string | null = null;
    if (listing) {
      // Only an account may list: a recovery code's pass is not asked for here. Not a wrong token, so not a failed attempt.
      if (!session) {
        reserved = false;
        await refund();
        return fail("bad-request", cors);
      }
      server = LISTING_SERVER_ID;
    } else if (passing) {
      server = serverIn(await readCappedText(request.body, MAX_PASS_BODY_BYTES));
      if (server === null) {
        // Not a wrong token, so not a failed attempt.
        reserved = false;
        await refund();
        return fail("bad-request", cors);
      }
    }
    if (route === "/batch") {
      const declared = request.headers.get("Content-Length");
      if (declared !== null && Number(declared) > MAX_BODY_BYTES) return fail("too-large", cors);
      body = await readCappedText(request.body, MAX_BODY_BYTES);
      if (body === null) return fail("too-large", cors);
    }

    const search = route === "/changes" ? new URL(request.url).search : "";
    const answer = await stubFor(env.SYNC_SPACE, spaceId).fetch(
      new Request(`https://space${route}${search}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "X-Now": String(now),
          "X-Max-Bytes": String(maxSpaceBytes(env)),
          ...(existingOnly ? { "X-Existing-Only": "1" } : {}),
        },
        ...(body === null ? {} : { body }),
      }),
    );
    if (existingOnly && answer.status !== 200) {
      reserved = false;
      await refund();
      return fail("rate-limited", cors, quotaRetryMs);
    }
    // A create that made no new space gives its slot back (an existing space, or a wrong token).
    if (slot && answer.status !== 201) {
      slot = false;
      await limiterCall("/sync-create-release").catch(() => undefined);
    }
    // A wrong token and a missing space look alike, and keep the failure counted.
    if (answer.status === 404) return fail("not-found", cors);
    reserved = false;
    await refund(Number(answer.headers.get("X-Rows-Written")) || 0);
    if (!answer.ok) {
      const { reason, retryAfterMs } = (await answer.json()) as { reason: Reason; retryAfterMs?: number };
      return fail(reason, cors, reason === "rate-limited" ? retryAfterMs : undefined);
    }
    if (server !== null) {
      const via = session ? "account" : "code";
      const pass = await makeServerPass(env, { server, spaceId, via }, now, deps.randomBytes);
      if (!pass) return fail("disabled", cors);
      return Response.json(pass, { headers: { ...cors, "Cache-Control": "no-store" } });
    }
    if (answer.status === 204) {
      return new Response(null, { status: 204, headers: { ...cors, "Cache-Control": "no-store" } });
    }
    return new Response(answer.body, {
      status: answer.status,
      headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch {
    // Our fault, not the caller's: give back the failure and any create slot.
    if (slot) await limiterCall("/sync-create-release").catch(() => undefined);
    if (reserved) await refund();
    return fail("server", cors);
  }
}
