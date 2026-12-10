/**
 * Clerk session-token verifier for the Worker (WebCrypto only, no dependencies).
 *
 * Follows Clerk's manual JWT verification guide
 * (https://clerk.com/docs/guides/sessions/manual-jwt-verification) and session token claims reference
 * (https://clerk.com/docs/guides/sessions/session-tokens): RS256 signed, verified against the instance's JWKS
 * (`<issuer>/.well-known/jwks.json`); `iss` is the Frontend API URL, `sub` the user id (`user_...`), `sid` the
 * session id, `exp`/`nbf`/`iat` are seconds, and `azp` is the origin that requested the token, which Clerk
 * recommends checking against the origins you expect to guard against CSRF-style token reuse.
 * (Written from the documented claim set; the docs could not be re-fetched from this session.)
 */

import { originAllowed } from "./cors.js";

export type ClerkTokenFailure =
  | "malformed"
  | "bad-signature"
  | "expired"
  | "not-yet-valid"
  | "wrong-issuer"
  | "wrong-party"
  | "session-pending"
  | "not-session-token"
  | "no-key"
  | "jwks-unavailable";

export type ClerkTokenResult =
  | { ok: true; userId: string; sessionId: string }
  | { ok: false; reason: ClerkTokenFailure };

export interface VerifyClerkTokenOptions {
  issuer: string;
  jwksUrl?: string;
  /** Origins `azp` must match, `*` wildcards as in ALLOWED_ORIGINS; an empty list refuses every token. */
  authorizedParties?: readonly string[];
  /** Seconds since the epoch; defaults to the current time. */
  now?: number;
  fetchJwks?: (url: string) => Promise<unknown>;
  clockSkewSec?: number;
}

const JWKS_TTL_MS = 60 * 60 * 1000;
const REFETCH_MIN_INTERVAL_MS = 60 * 1000;
/** When refetching an expired cache fails, the stale keys are still used for this long past their last success. */
const STALE_MAX_MS = 24 * 60 * 60 * 1000;
/** After a failed JWKS fetch no other is tried for this long, doubling per consecutive failure up to the cap. */
const BACKOFF_BASE_MS = 60 * 1000;
const BACKOFF_MAX_MS = 10 * 60 * 1000;

interface JwksEntry {
  /** When the keys were last fetched successfully; failures never move it, so they never extend the stale window. */
  fetchedAt: number;
  keys: Map<string, CryptoKey>;
}

interface JwksState {
  entry?: JwksEntry;
  failures: number;
  /** No fetch is started before this time (set by a failure; 0 when the last attempt succeeded). */
  nextAttemptAt: number;
  /** The refresh in flight, shared by every verification that needs one; resolves true on success. */
  inflight?: Promise<boolean>;
}

const cache = new Map<string, JwksState>();

/** Test hook: forget every cached JWKS. */
export function resetClerkJwksCache(): void {
  cache.clear();
}

const decoder = new TextDecoder();

function b64urlToBytes(s: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) return null;
  try {
    const bin = atob(
      s
        .replace(/-/g, "+")
        .replace(/_/g, "/")
        .padEnd(Math.ceil(s.length / 4) * 4, "="),
    );
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function parseJsonPart(s: string): Record<string, unknown> | null {
  const bytes = b64urlToBytes(s);
  if (!bytes) return null;
  try {
    const v: unknown = JSON.parse(decoder.decode(bytes));
    return v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function defaultFetchJwks(url: string): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`JWKS fetch failed: ${res.status}`);
  return res.json();
}

async function loadKeys(url: string, fetchJwks: (url: string) => Promise<unknown>): Promise<Map<string, CryptoKey>> {
  const body = await fetchJwks(url);
  const list = (body as { keys?: unknown } | null)?.keys;
  if (!Array.isArray(list)) throw new Error("JWKS has no keys");
  const keys = new Map<string, CryptoKey>();
  for (const jwk of list as Record<string, unknown>[]) {
    if (!jwk || jwk.kty !== "RSA" || typeof jwk.kid !== "string") continue;
    if (jwk.use !== undefined && jwk.use !== "sig") continue;
    if (jwk.alg !== undefined && jwk.alg !== "RS256") continue;
    try {
      const key = await crypto.subtle.importKey(
        "jwk",
        jwk as unknown as JsonWebKey,
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        false,
        ["verify"],
      );
      keys.set(jwk.kid, key);
    } catch {
      // Skip a key we cannot import; the rest may still be usable.
    }
  }
  return keys;
}

function refresh(url: string, state: JwksState, fetchJwks: (url: string) => Promise<unknown>): Promise<boolean> {
  if (state.inflight) return state.inflight;
  const startedAt = Date.now();
  const run = (async () => {
    try {
      state.entry = { fetchedAt: startedAt, keys: await loadKeys(url, fetchJwks) };
      state.failures = 0;
      state.nextAttemptAt = 0;
      return true;
    } catch {
      state.failures++;
      state.nextAttemptAt = Date.now() + Math.min(BACKOFF_BASE_MS * 2 ** (state.failures - 1), BACKOFF_MAX_MS);
      return false;
    } finally {
      delete state.inflight;
    }
  })();
  state.inflight = run;
  return run;
}

/**
 * Returns the key for `kid`, or a failure reason. Fetches are coalesced per URL and, after a failure, backed off, so
 * an outage or a stream of unknown kids cannot turn every request into an upstream fetch.
 */
async function findKey(
  url: string,
  kid: string,
  fetchJwks: (url: string) => Promise<unknown>,
): Promise<CryptoKey | "no-key" | "jwks-unavailable"> {
  let state = cache.get(url);
  if (!state) {
    state = { failures: 0, nextAttemptAt: 0 };
    cache.set(url, state);
  }
  const nowMs = Date.now();
  const entry = state.entry;
  if (!entry || nowMs - entry.fetchedAt > JWKS_TTL_MS) {
    // Cold or expired: refresh unless backing off. Keep serving the old keys, for a while, if that does not work.
    if (state.inflight || nowMs >= state.nextAttemptAt) {
      if (await refresh(url, state, fetchJwks)) return state.entry?.keys.get(kid) ?? "no-key";
    }
    const kept = entry && nowMs - entry.fetchedAt <= STALE_MAX_MS ? entry.keys.get(kid) : undefined;
    return kept ?? "jwks-unavailable";
  }
  const hit = entry.keys.get(kid);
  if (hit) return hit;
  // Unknown kid on a fresh cache: a rotation may have happened, so refetch, but rarely and never during a backoff.
  if (!state.inflight && (nowMs - entry.fetchedAt < REFETCH_MIN_INTERVAL_MS || nowMs < state.nextAttemptAt)) {
    return "no-key";
  }
  if (!(await refresh(url, state, fetchJwks))) return "jwks-unavailable";
  return state.entry?.keys.get(kid) ?? "no-key";
}

export async function verifyClerkToken(token: string, opts: VerifyClerkTokenOptions): Promise<ClerkTokenResult> {
  const fail = (reason: ClerkTokenFailure): ClerkTokenResult => ({ ok: false, reason });
  if (typeof token !== "string") return fail("malformed");
  const parts = token.split(".");
  if (parts.length !== 3) return fail("malformed");
  const [h, p, s] = parts as [string, string, string];
  const header = parseJsonPart(h);
  const claims = parseJsonPart(p);
  const sig = b64urlToBytes(s);
  if (!header || !claims || !sig || sig.length === 0) return fail("malformed");
  if (header.alg !== "RS256") return fail("malformed");
  if (typeof header.kid !== "string" || header.kid === "") return fail("malformed");

  const issuer = opts.issuer.replace(/\/+$/, "");
  const url = opts.jwksUrl ?? `${issuer}/.well-known/jwks.json`;
  const key = await findKey(url, header.kid, opts.fetchJwks ?? defaultFetchJwks);
  if (key === "no-key" || key === "jwks-unavailable") return fail(key);

  let valid = false;
  try {
    valid = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      key,
      sig as BufferSource,
      new TextEncoder().encode(`${h}.${p}`),
    );
  } catch {
    valid = false;
  }
  if (!valid) return fail("bad-signature");

  if (claims.iss !== issuer) return fail("wrong-issuer");
  const now = opts.now ?? Math.floor(Date.now() / 1000);
  const skew = opts.clockSkewSec ?? 10;
  const { exp, nbf, iat, sub, sid, azp, sts } = claims;
  // Only Clerk session tokens: they carry a session id and all three time claims. A JWT-template token is signed by
  // the same instance key and can share iss/sub/azp but has no `sid`, so it must not be exchanged for a long-lived
  // credential.
  if (typeof sid !== "string" || sid === "") return fail("not-session-token");
  for (const t of [exp, nbf, iat]) if (typeof t !== "number" || !Number.isFinite(t)) return fail("not-session-token");
  if ((exp as number) + skew <= now) return fail("expired");
  if ((nbf as number) - skew > now || (iat as number) - skew > now) return fail("not-yet-valid");
  if (typeof sub !== "string" || sub === "") return fail("malformed");
  // A token with no `azp` is refused when a party list is set. Phases 4 and 5 of #1159 (sign-in in the system browser,
  // a one-time token handed back to the app) may mint tokens without an `azp`; revisit this check then.
  if (opts.authorizedParties && (typeof azp !== "string" || !originAllowed(azp, opts.authorizedParties.join(",")))) {
    return fail("wrong-party");
  }
  // Clerk session tokens (v2) carry `sts`: "pending" is a session with unfinished tasks (such as a forced password
  // reset), which is signed in but not allowed to act yet. Defensive: only that exact value is refused.
  if (sts === "pending") return fail("session-pending");
  return { ok: true, userId: sub, sessionId: sid };
}
