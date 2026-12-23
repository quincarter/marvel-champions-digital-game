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

import { clerkSecretOf, removeAccountData } from "./account-delete.js";
import { listMethods } from "./account-methods.js";
import type { DeletePlan } from "./account.js";
import {
  ACCOUNT_ID_PATTERN,
  APP_CHALLENGE_PATTERN,
  APP_CODE_LENGTH,
  APP_VERIFIER_PATTERN,
  MIN_ACCOUNT_SECRET_LENGTH,
  appChallengeOf,
  isMethodId,
  cleanDeviceInfo,
  cleanDeviceName,
  isAppCode,
  parseSessionToken,
  type AccountDeleted,
  type AccountError,
  type AccountErrorReason,
  type AccountMethodList,
  type AppGrantIssued,
  type DeviceInfo,
} from "./account-protocol.js";
import { toHex } from "./account-crypto.js";
import { verifyClerkToken } from "./clerk-token.js";
import { clientKey } from "./client-key.js";
import { preflightHeaders } from "./cors.js";
import type { DurableObjectNamespaceLike, Env } from "./env.js";
import type { HandlerDeps } from "./handler.js";
import { TURNSTILE_HEADER, normalizeCodeInput } from "./protocol.js";
import { readCappedText } from "./read-capped.js";
import { generateRoomCode } from "./room-code.js";
import { turnstileOk } from "./turnstile.js";

/**
 * `/auth/session`, `/auth/app-grant`, `/auth/devices[/<id>]`, `/auth/account`, `/auth/methods[/<id>|/check]`; group 1 is
 * the first segment, group 2 the second.
 */
export const AUTH_PATH = /^\/auth\/(session|app-grant|devices|account|methods)(?:\/([^/]+))?$/;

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
  deleting: "This account is being deleted. Try deleting it again.",
  deleted: "This account was deleted. Sign in again to start a new one.",
  "delete-unavailable": "Deleting accounts is not available right now.",
  "last-method": "This is your only sure way to sign in. Add another one first.",
  "linked-email": "This email comes with a linked Google or Discord account, so it can't be removed on its own.",
  "method-refused": "The sign-in service would not remove that way of signing in.",
  "other-account": "That sign-in belongs to a different account.",
  "methods-unavailable": "Managing ways to sign in is not available right now.",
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
  deleting: 409,
  deleted: 410,
  "delete-unavailable": 503,
  "last-method": 409,
  "linked-email": 409,
  "method-refused": 409,
  "other-account": 409,
  "methods-unavailable": 503,
};

function fail(
  reason: AccountErrorReason,
  headers: Record<string, string>,
  retryAfterMs?: number,
  message = MESSAGES[reason],
): Response {
  const body: AccountError = { reason, error: message };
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
    if (first === "app-grant") {
      if (deviceId !== undefined || request.method !== "POST") return fail("not-found", cors);
      return await issueAppGrant(request, env, deps, cors, ip, now, limiter);
    }

    // Everything else acts on an existing session.
    const token = bearerOf(request);
    const session = parseSessionToken(token);
    if (first === "account") {
      if (deviceId !== undefined || request.method !== "DELETE") return fail("not-found", cors);
      if (!session) return fail("unauthorized", cors);
      // The Clerk user is deleted with the Worker's Backend API key; without it nothing is touched.
      if (!clerkSecretOf(env)) return fail("delete-unavailable", cors);
      const allowance = await limiter("/auth-read");
      if (allowance.status === 429) return fail("rate-limited", cors, await retryAfterOf(allowance));
      if (!allowance.ok) return fail("server", cors);
      return await deleteAccount(env, deps, cors, token, session.accountId, now);
    }
    if (first === "methods") {
      return await signInMethods(request, env, deps, cors, ip, now, limiter, deviceId);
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
    if (answer.status === 409) return fail("deleting", cors);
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

const METHODS_UPSTREAM = "The sign-in service could not be reached about your ways to sign in. Try again.";

/** The refusals the Account object's method removal may answer with. */
const REMOVAL_REFUSALS = [
  "unauthorized",
  "deleting",
  "not-found",
  "linked-email",
  "last-method",
  "method-refused",
  "upstream",
  "methods-unavailable",
] as const satisfies readonly AccountErrorReason[];

/**
 * `GET /auth/methods`, `DELETE /auth/methods/<id>` and `POST /auth/methods/check` (see `account-protocol.ts`). The
 * Account object validates the session and hands over its identities, which stay inside the Worker.
 */
async function signInMethods(
  request: Request,
  env: Env,
  deps: HandlerDeps,
  cors: Record<string, string>,
  ip: string,
  now: number,
  limiter: Limiter,
  second: string | undefined,
): Promise<Response> {
  const action =
    second === undefined && request.method === "GET"
      ? "list"
      : second === "check" && request.method === "POST"
        ? "check"
        : isMethodId(second) && request.method === "DELETE"
          ? "remove"
          : null;
  if (!action) return fail("not-found", cors);
  const token = bearerOf(request);
  const session = parseSessionToken(token);
  if (!session) return fail("unauthorized", cors);
  const secret = clerkSecretOf(env);
  if (action !== "check" && !secret) return fail("methods-unavailable", cors);
  const allowance = await limiter("/auth-read");
  if (allowance.status === 429) return fail("rate-limited", cors, await retryAfterOf(allowance));
  if (!allowance.ok) return fail("server", cors);

  const account = stubFor(env.ACCOUNT!, session.accountId);
  const headers = { Authorization: `Bearer ${token}`, "X-Account-Id": session.accountId, "X-Now": String(now) };
  const answerWith = (body: AccountMethodList) =>
    Response.json(body, { status: 200, headers: { ...cors, "Cache-Control": "no-store" } });

  if (action === "remove") {
    const removed = await account.fetch(
      new Request(`https://account/methods/${second}`, { method: "DELETE", headers }),
    );
    if (removed.ok) return answerWith((await removed.json()) as AccountMethodList);
    if (removed.status !== 409) return fail("server", cors);
    const { reason } = (await removed.json()) as { reason?: string };
    const known = REMOVAL_REFUSALS.find((r) => r === reason);
    if (!known) return fail("server", cors);
    return fail(known, cors, undefined, known === "upstream" ? METHODS_UPSTREAM : MESSAGES[known]);
  }

  const found = await account.fetch(new Request("https://account/identities", { headers }));
  if (found.status === 401) return fail("unauthorized", cors);
  if (found.status === 409) return fail("deleting", cors);
  if (!found.ok) return fail("server", cors);
  const { identities, pending } = (await found.json()) as { identities: string[]; pending: string[] };

  if (action === "list") {
    const methods = await listMethods(deps.fetch, secret, identities, new Set(pending));
    return methods ? answerWith({ methods }) : fail("upstream", cors, undefined, METHODS_UPSTREAM);
  }

  const body = await readSignInBody(request);
  if (!body || !isClerkToken(body.clerkToken)) return fail("bad-request", cors);
  const identity = await clerkIdentity(request, body.clerkToken, env, deps, cors, ip, now, limiter);
  if (typeof identity !== "string") return identity;
  if (!identities.includes(identity)) return fail("other-account", cors);
  return new Response(null, { status: 204, headers: { ...cors, "Cache-Control": "no-store" } });
}

/**
 * `DELETE /auth/account`, in an order a retry can finish from any point: (1) the account is marked deleting (its
 * devices stay, so the same session can retry; every other route answers it 409 `deleting`) and an alarm is set to
 * finish the job on its own, (2) the sync space is wiped, (3) the Clerk users are deleted, (4) the identity mappings
 * are dropped, (5) the account object clears every row, which signs every device out. A failure before step 5 leaves
 * the account `deleting`: a retry, the player's next Clerk sign-in (`finishDeletingOnSignIn`) or the alarm finishes it.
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
  const plan = (await begun.json()) as DeletePlan;

  const removed = await removeAccountData(env, deps.fetch, plan, now);
  if (removed !== "ok") return fail(removed, cors);

  // A second delete that ran at the same time (or a retry whose first answer was lost) may have cleared the account
  // between our begin and now: finish then answers 401 because there is nothing left, which is the goal reached.
  const finished = await account.fetch(new Request("https://account/delete/finish", { method: "POST", headers }));
  if (!finished.ok && finished.status !== 401) return fail("server", cors);
  const body: AccountDeleted = { deleted: true };
  return Response.json(body, { status: 200, headers: { ...cors, "Cache-Control": "no-store" } });
}

/**
 * A Clerk sign-in resolved to an account whose deletion began and never finished. The verified Clerk token proves the
 * player owns it, so the Worker finishes the deletion here (the same steps as the route) and answers 410 `deleted`,
 * after which the next sign-in makes a fresh account. A step that fails answers 409 `deleting`: retryable, never 500.
 */
async function finishDeletingOnSignIn(
  env: Env,
  deps: HandlerDeps,
  cors: Record<string, string>,
  accountId: string,
  now: number,
): Promise<Response> {
  const account = stubFor(env.ACCOUNT!, accountId);
  const headers = { "X-Account-Id": accountId, "X-Now": String(now) };
  try {
    const resumed = await account.fetch(new Request("https://account/delete/resume", { method: "POST", headers }));
    // 404: it finished since (the alarm, or another request), which is the same answer.
    if (resumed.ok) {
      const plan = (await resumed.json()) as DeletePlan;
      if ((await removeAccountData(env, deps.fetch, plan, now)) !== "ok") return fail("deleting", cors);
      const done = await account.fetch(new Request("https://account/delete/complete", { method: "POST", headers }));
      if (!done.ok && done.status !== 404) return fail("deleting", cors);
    } else if (resumed.status !== 404) {
      return fail("deleting", cors);
    }
  } catch {
    return fail("deleting", cors);
  }
  return fail("deleted", cors);
}

function safeJson(text: string | null): unknown {
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

type Limiter = (path: string) => Promise<Response>;

/** A sign-in route's body as an object, or null when it is too long or not JSON. */
async function readSignInBody(request: Request): Promise<Record<string, unknown> | null> {
  const declared = request.headers.get("Content-Length");
  if (declared !== null && Number(declared) > MAX_BODY_BYTES) return null;
  const parsed = safeJson(await readCappedText(request.body, MAX_BODY_BYTES));
  return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : null;
}

/**
 * Who a Clerk token belongs to (`clerk:<user id>`), or the refusal: the Turnstile check, the day's allowance of
 * sign-ins for this address, then the token itself.
 */
async function clerkIdentity(
  request: Request,
  clerkToken: string,
  env: Env,
  deps: HandlerDeps,
  cors: Record<string, string>,
  ip: string,
  now: number,
  limiter: Limiter,
): Promise<string | Response> {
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
  return `clerk:${verified.userId}`;
}

const isClerkToken = (value: unknown): value is string =>
  typeof value === "string" && value !== "" && value.length <= MAX_CLERK_TOKEN_LENGTH;

async function signIn(
  request: Request,
  env: Env,
  deps: HandlerDeps,
  cors: Record<string, string>,
  ip: string,
  now: number,
  limiter: Limiter,
): Promise<Response> {
  const body = await readSignInBody(request);
  const device = cleanDeviceInfo(body?.device);
  if (!body || !device) return fail("bad-request", cors);
  // One proof or the other, never both: a body that carries a grant is an app's and is read as nothing else.
  if (body.grant !== undefined) {
    if (body.clerkToken !== undefined) return fail("bad-request", cors);
    const redeemed = await redeemAppGrant(body.grant, env, cors, now, limiter);
    if (redeemed instanceof Response) return redeemed;
    let opened: Response | null = null;
    try {
      opened = await openSession(redeemed.identity, device, env, deps, cors, now);
      return opened;
    } finally {
      // Our own failure (an answer of 5xx, or a throw the caller turns into one), not the player's: the code is theirs
      // to try again.
      if (opened === null || opened.status >= 500) await redeemed.restore();
    }
  }
  if (!isClerkToken(body.clerkToken)) return fail("bad-request", cors);
  const identity = await clerkIdentity(request, body.clerkToken, env, deps, cors, ip, now, limiter);
  if (typeof identity !== "string") return identity;
  return await openSession(identity, device, env, deps, cors, now);
}

/** An app's redeemed grant: who it signs in, and the way to give the code back when no session came of it. */
interface RedeemedGrant {
  readonly identity: string;
  readonly restore: () => Promise<void>;
}

/**
 * `POST /auth/app-grant` (issue #1482): the website, with a player signed in for the installed app that opened it. It
 * counts as that address's sign-in, makes no account and no device session, and answers the one-time code.
 */
async function issueAppGrant(
  request: Request,
  env: Env,
  deps: HandlerDeps,
  cors: Record<string, string>,
  ip: string,
  now: number,
  limiter: Limiter,
): Promise<Response> {
  if (!env.APP_GRANT) return fail("disabled", cors);
  const body = await readSignInBody(request);
  const challenge = body?.challenge;
  if (!body || !isClerkToken(body.clerkToken)) return fail("bad-request", cors);
  if (typeof challenge !== "string" || !APP_CHALLENGE_PATTERN.test(challenge)) return fail("bad-request", cors);
  const identity = await clerkIdentity(request, body.clerkToken, env, deps, cors, ip, now, limiter);
  if (typeof identity !== "string") return identity;
  const code = generateRoomCode(deps.randomBytes, APP_CODE_LENGTH);
  const issued = await stubFor(env.APP_GRANT, challenge).fetch(
    new Request("https://grant/issue", {
      method: "POST",
      headers: { "X-Now": String(now) },
      body: JSON.stringify({ identity, code }),
    }),
  );
  if (!issued.ok) return fail("server", cors);
  const { expiresAt } = (await issued.json()) as { expiresAt: number };
  const answer: AppGrantIssued = { code, expiresAt };
  return Response.json(answer, { status: 200, headers: { ...cors, "Cache-Control": "no-store" } });
}

/**
 * The identity an app's grant stands for. Not counted as a sign-in (the website's half already was), only against the
 * hourly allowance; each grant also stops after a few wrong codes of its own.
 */
async function redeemAppGrant(
  raw: unknown,
  env: Env,
  cors: Record<string, string>,
  now: number,
  limiter: Limiter,
): Promise<RedeemedGrant | Response> {
  if (!env.APP_GRANT) return fail("disabled", cors);
  const { verifier, code: typed } = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  if (typeof verifier !== "string" || !APP_VERIFIER_PATTERN.test(verifier)) return fail("bad-request", cors);
  const code = typeof typed === "string" ? normalizeCodeInput(typed) : "";
  if (!isAppCode(code)) return fail("bad-request", cors);
  const allowance = await limiter("/auth-read");
  if (allowance.status === 429) return fail("rate-limited", cors, await retryAfterOf(allowance));
  if (!allowance.ok) return fail("server", cors);
  const grant = stubFor(env.APP_GRANT, await appChallengeOf(verifier));
  const redeemed = await grant.fetch(
    new Request("https://grant/redeem", {
      method: "POST",
      headers: { "X-Now": String(now) },
      body: JSON.stringify({ code }),
    }),
  );
  if (redeemed.status === 404) return fail("unauthorized", cors);
  if (!redeemed.ok) return fail("server", cors);
  const { identity, expiresAt } = (await redeemed.json()) as { identity: string; expiresAt: number };
  const restore = async (): Promise<void> => {
    // Best effort: without it the player signs in on the website once more.
    await grant
      .fetch(
        new Request("https://grant/restore", {
          method: "POST",
          headers: { "X-Now": String(now) },
          body: JSON.stringify({ identity, code, expiresAt }),
        }),
      )
      .catch(() => undefined);
  };
  return { identity, restore };
}

/** Finds or makes the identity's account and opens a device session on it. */
async function openSession(
  identity: string,
  device: DeviceInfo,
  env: Env,
  deps: HandlerDeps,
  cors: Record<string, string>,
  now: number,
): Promise<Response> {
  // The directory fixes which account an identity belongs to (the first caller's id wins); the account object then
  // makes itself on its first sign-in, so a failure between the two leaves a pointer to an account still to be made.
  const candidate = toHex(deps.randomBytes(16));
  const resolved = await stubFor(env.ACCOUNT_DIRECTORY!, identity).fetch(
    new Request("https://directory/resolve", { method: "POST", headers: { "X-Account-Id": candidate } }),
  );
  // 410: this identity's account was deleted (its Clerk user too), so a token from before the deletion is refused.
  if (resolved.status === 410) return fail("deleted", cors);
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
  if (
    opened.status === 409 &&
    (
      (await opened
        .clone()
        .json()
        .catch(() => null)) as { reason?: string } | null
    )?.reason === "deleting"
  ) {
    return await finishDeletingOnSignIn(env, deps, cors, accountId, now);
  }
  // The account was deleted after this sign-in resolved it: it stays deleted.
  if (opened.status === 410) return fail("deleted", cors);
  if (!opened.ok) return fail("server", cors);
  return new Response(opened.body, {
    status: 201,
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
