/**
 * The account routes (`/auth/...`, see `account-protocol.ts`; GitHub issue #1159). Sign-in itself is Clerk's: the client
 * trades a Clerk session token here for a session of our own, so Clerk is called once per device (its JWKS is cached)
 * and never on a sync. What the Worker guards: origin, shape, the optional Turnstile check (as on creating a sync
 * space), a per-IP daily allowance of sign-ins, and, before any account is made or found, the token's signature,
 * issuer, expiry and authorized party. A refused token creates nothing. It logs nothing from a request.
 *
 * Disabled (503 `disabled`) unless ACCOUNTS_ENABLED is "true", ACCOUNT_KEY_SECRET (32+ characters), CLERK_ISSUER and
 * CLERK_AUTHORIZED_PARTIES are set and the ACCOUNT and ACCOUNT_DIRECTORY bindings exist.
 */

import {
  ACCOUNT_ID_PATTERN,
  MIN_ACCOUNT_SECRET_LENGTH,
  cleanDeviceInfo,
  cleanDeviceName,
  parseSessionToken,
  type AccountDeleted,
  type AccountError,
  type AccountErrorReason,
} from "./account-protocol.js";
import { toHex } from "./account-crypto.js";
import { verifyClerkToken } from "./clerk-token.js";
import { clientKey } from "./client-key.js";
import { preflightHeaders } from "./cors.js";
import type { DurableObjectNamespaceLike, Env } from "./env.js";
import type { HandlerDeps } from "./handler.js";
import { TURNSTILE_HEADER } from "./protocol.js";
import { readCappedText } from "./read-capped.js";
import { turnstileOk } from "./turnstile.js";

/** `/auth/session`, `/auth/devices`, `/auth/devices/<id>`, `/auth/account`; group 1 is the first segment, group 2 the device id. */
export const AUTH_PATH = /^\/auth\/(session|devices|account)(?:\/([^/]+))?$/;

const MAX_BODY_BYTES = 16 * 1024;
/** A Clerk session token is a few hundred characters; this leaves room for custom claims. */
const MAX_CLERK_TOKEN_LENGTH = 8 * 1024;

const MESSAGES: Record<AccountErrorReason, string> = {
  disabled: "Accounts are turned off right now.",
  origin: "This site is not allowed to use accounts.",
  "bad-request": "That account request was not understood.",
  "rate-limited": "Too many sign-ins from this network. Try again later.",
  turnstile: "The human check failed. Try again.",
  unauthorized: "Sign in again to continue.",
  "not-found": "No such account route or device.",
  server: "Accounts hit a problem. Try again.",
  upstream: "The sign-in service could not delete the account. Try again.",
};

const STATUS: Record<AccountErrorReason, number> = {
  disabled: 503,
  origin: 403,
  "bad-request": 400,
  "rate-limited": 429,
  turnstile: 403,
  unauthorized: 401,
  "not-found": 404,
  server: 500,
  upstream: 502,
};

function fail(reason: AccountErrorReason, headers: Record<string, string>, retryAfterMs?: number): Response {
  const body: AccountError = { reason, error: MESSAGES[reason] };
  const extra =
    retryAfterMs === undefined ? {} : { "Retry-After": String(Math.max(1, Math.ceil(retryAfterMs / 1000))) };
  return Response.json(body, {
    status: STATUS[reason],
    headers: { ...headers, ...extra, "Cache-Control": "no-store" },
  });
}

/** The Clerk Frontend API URL as the token's `iss` has it: trimmed, with no trailing slash. */
export const clerkIssuerOf = (env: Env): string => (env.CLERK_ISSUER ?? "").trim().replace(/\/+$/, "");

/** The origins a Clerk token's `azp` may be (patterns as in ALLOWED_ORIGINS); empty means accounts are off. */
export const clerkPartiesOf = (env: Env): string[] =>
  (env.CLERK_AUTHORIZED_PARTIES ?? "")
    .split(",")
    .map((party) => party.trim())
    .filter((party) => party !== "");

/**
 * Whether accounts are on and configured: what `/auth` needs, and what a device session on `/sync` needs (less the
 * issuer). Fails closed without CLERK_AUTHORIZED_PARTIES: the party check is what ties a token to our own sites.
 */
export function accountsOn(env: Env, forSignIn = true): boolean {
  return (
    env.ACCOUNTS_ENABLED === "true" &&
    (env.ACCOUNT_KEY_SECRET ?? "").length >= MIN_ACCOUNT_SECRET_LENGTH &&
    !!env.ACCOUNT &&
    clerkPartiesOf(env).length > 0 &&
    (!forSignIn || (!!env.ACCOUNT_DIRECTORY && clerkIssuerOf(env) !== ""))
  );
}

function stubFor(namespace: DurableObjectNamespaceLike, name: string) {
  return namespace.get(namespace.idFromName(name));
}

async function retryAfterOf(response: Response): Promise<number> {
  return ((await response.json()) as { retryAfterMs: number }).retryAfterMs;
}

const bearerOf = (request: Request) => /^Bearer (\S+)$/i.exec(request.headers.get("Authorization") ?? "")?.[1] ?? "";

export async function handleAuth(
  request: Request,
  env: Env,
  deps: HandlerDeps,
  cors: Record<string, string>,
  origin: string | null,
  match: RegExpExecArray,
): Promise<Response> {
  const [, first = "", deviceId] = match;
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: origin
        ? { ...preflightHeaders(origin), "Access-Control-Allow-Methods": "POST, GET, PATCH, DELETE, OPTIONS" }
        : {},
    });
  }
  if (!accountsOn(env)) return fail("disabled", cors);

  const now = deps.now();
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const limiter = (path: string) =>
    stubFor(env.RATE_LIMITER, `ip:${clientKey(ip)}`).fetch(
      new Request(`https://limiter${path}`, { method: "POST", headers: { "X-Now": String(now) } }),
    );

  try {
    if (first === "session" && deviceId === undefined && request.method === "POST") {
      return await signIn(request, env, deps, cors, ip, now, limiter);
    }

    // Everything else acts on an existing session.
    const token = bearerOf(request);
    const session = parseSessionToken(token);
    if (first === "account") {
      if (deviceId !== undefined || request.method !== "DELETE") return fail("not-found", cors);
      if (!session) return fail("unauthorized", cors);
      const allowance = await limiter("/auth-read");
      if (allowance.status === 429) return fail("rate-limited", cors, await retryAfterOf(allowance));
      if (!allowance.ok) return fail("server", cors);
      return await deleteAccount(env, deps, cors, token, session.accountId, now);
    }
    const route =
      first === "devices" && deviceId === undefined && request.method === "GET"
        ? { path: "/devices", method: "GET" }
        : first === "devices" &&
            deviceId === undefined &&
            request.method === "DELETE" &&
            new URL(request.url).searchParams.get("others") === "1"
          ? { path: "/devices?others=1", method: "DELETE" }
          : first === "devices" && deviceId !== undefined && request.method === "PATCH"
            ? { path: `/devices/${deviceId}`, method: "PATCH" }
            : first === "devices" && deviceId !== undefined && request.method === "DELETE"
              ? { path: `/devices/${deviceId}`, method: "DELETE" }
              : first === "session" && deviceId === undefined && request.method === "DELETE"
                ? { path: `/devices/${session?.deviceId ?? "x"}`, method: "DELETE" }
                : null;
    if (!route) return fail("not-found", cors);
    if (!session) return fail("unauthorized", cors);

    const allowance = await limiter("/auth-read");
    if (allowance.status === 429) return fail("rate-limited", cors, await retryAfterOf(allowance));
    if (!allowance.ok) return fail("server", cors);

    let body: string | undefined;
    if (route.method === "PATCH") {
      const text = await readCappedText(request.body, MAX_BODY_BYTES);
      const name = cleanDeviceName((safeJson(text) as { name?: unknown } | null)?.name);
      if (name === null) return fail("bad-request", cors);
      body = JSON.stringify({ name });
    }
    const answer = await stubFor(env.ACCOUNT!, session.accountId).fetch(
      new Request(`https://account${route.path}`, {
        method: route.method,
        headers: { Authorization: `Bearer ${token}`, "X-Account-Id": session.accountId, "X-Now": String(now) },
        ...(body === undefined ? {} : { body }),
      }),
    );
    if (answer.status === 401) return fail("unauthorized", cors);
    if (answer.status === 404) return fail("not-found", cors);
    if (answer.status === 400) return fail("bad-request", cors);
    if (!answer.ok) return fail("server", cors);
    if (answer.status === 204)
      return new Response(null, { status: 204, headers: { ...cors, "Cache-Control": "no-store" } });
    return new Response(answer.body, {
      status: 200,
      headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch {
    return fail("server", cors);
  }
}

/**
 * `DELETE /auth/account`, in an order a retry can finish from any point: (1) the account is marked deleting (its
 * devices stay, so the same session can try again; nothing else works for it), (2) the sync space is wiped, (3) the
 * Clerk user is deleted when CLERK_SECRET_KEY is set, (4) the identity mappings are dropped, (5) the account object
 * clears every row, which signs every device out. A failure before step 5 leaves the session valid for the retry.
 */
async function deleteAccount(
  env: Env,
  deps: HandlerDeps,
  cors: Record<string, string>,
  token: string,
  accountId: string,
  now: number,
): Promise<Response> {
  const account = stubFor(env.ACCOUNT!, accountId);
  const headers = { Authorization: `Bearer ${token}`, "X-Account-Id": accountId, "X-Now": String(now) };
  const begun = await account.fetch(new Request("https://account/delete/begin", { method: "POST", headers }));
  if (begun.status === 401) return fail("unauthorized", cors);
  if (!begun.ok) return fail("server", cors);
  const plan = (await begun.json()) as { spaceId: string; spaceToken: string; identities: string[] };

  // A space that never existed or is already gone answers 404, which is as good as wiped.
  const wiped = await stubFor(env.SYNC_SPACE, plan.spaceId).fetch(
    new Request("https://space/wipe", {
      method: "POST",
      headers: { Authorization: `Bearer ${plan.spaceToken}`, "X-Now": String(now) },
    }),
  );
  if (!wiped.ok && wiped.status !== 404) return fail("server", cors);

  let clerk: AccountDeleted["clerk"] = "skipped";
  const secret = (env.CLERK_SECRET_KEY ?? "").trim();
  if (secret) {
    for (const identity of plan.identities) {
      const userId = /^clerk:([A-Za-z0-9_-]{1,128})$/.exec(identity)?.[1];
      if (!userId) continue;
      let status: number;
      try {
        const answer = await deps.fetch(`https://api.clerk.com/v1/users/${encodeURIComponent(userId)}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${secret}` },
        });
        status = answer.status;
        await answer.body?.cancel();
      } catch {
        return fail("upstream", cors);
      }
      // 404: Clerk no longer knows the user (an earlier try got that far, or the player deleted it themselves).
      if (!(status >= 200 && status < 300) && status !== 404) return fail("upstream", cors);
      clerk = "deleted";
    }
  }

  for (const identity of plan.identities) {
    const forgotten = await stubFor(env.ACCOUNT_DIRECTORY!, identity).fetch(
      new Request("https://directory/forget", { method: "POST", headers: { "X-Account-Id": accountId } }),
    );
    if (!forgotten.ok) return fail("server", cors);
  }

  const finished = await account.fetch(new Request("https://account/delete/finish", { method: "POST", headers }));
  if (!finished.ok) return fail("server", cors);
  const body: AccountDeleted = { deleted: true, clerk };
  return Response.json(body, { status: 200, headers: { ...cors, "Cache-Control": "no-store" } });
}

function safeJson(text: string | null): unknown {
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function signIn(
  request: Request,
  env: Env,
  deps: HandlerDeps,
  cors: Record<string, string>,
  ip: string,
  now: number,
  limiter: (path: string) => Promise<Response>,
): Promise<Response> {
  const declared = request.headers.get("Content-Length");
  if (declared !== null && Number(declared) > MAX_BODY_BYTES) return fail("bad-request", cors);
  const text = await readCappedText(request.body, MAX_BODY_BYTES);
  const parsed = safeJson(text) as { clerkToken?: unknown; device?: unknown } | null;
  const device = cleanDeviceInfo(parsed?.device);
  const clerkToken = parsed?.clerkToken;
  if (typeof clerkToken !== "string" || !clerkToken || clerkToken.length > MAX_CLERK_TOKEN_LENGTH || !device) {
    return fail("bad-request", cors);
  }

  if (env.TURNSTILE_SECRET) {
    const token = request.headers.get(TURNSTILE_HEADER) ?? "";
    if (!token || !(await turnstileOk(env.TURNSTILE_SECRET, token, ip, deps.fetch))) return fail("turnstile", cors);
  }

  const allowance = await limiter("/auth-session");
  if (allowance.status === 429) return fail("rate-limited", cors, await retryAfterOf(allowance));
  if (!allowance.ok) return fail("server", cors);

  const verified = await (deps.verifyClerkToken ?? verifyClerkToken)(clerkToken, {
    issuer: clerkIssuerOf(env),
    authorizedParties: clerkPartiesOf(env),
    now: Math.floor(now / 1000),
  });
  if (!verified.ok) return fail(verified.reason === "jwks-unavailable" ? "server" : "unauthorized", cors);
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(verified.userId)) return fail("unauthorized", cors);
  const identity = `clerk:${verified.userId}`;

  // The directory fixes which account an identity belongs to (the first caller's id wins); the account object then
  // makes itself on its first sign-in, so a failure between the two leaves a pointer to an account still to be made.
  const candidate = toHex(deps.randomBytes(16));
  const resolved = await stubFor(env.ACCOUNT_DIRECTORY!, identity).fetch(
    new Request("https://directory/resolve", { method: "POST", headers: { "X-Account-Id": candidate } }),
  );
  if (!resolved.ok) return fail("server", cors);
  const { accountId } = (await resolved.json()) as { accountId: string };
  if (!ACCOUNT_ID_PATTERN.test(accountId)) return fail("server", cors);

  const opened = await stubFor(env.ACCOUNT!, accountId).fetch(
    new Request("https://account/open", {
      method: "POST",
      headers: { "X-Account-Id": accountId, "X-Now": String(now) },
      body: JSON.stringify({ identity, device }),
    }),
  );
  if (!opened.ok) return fail("server", cors);
  return new Response(opened.body, {
    status: 201,
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
