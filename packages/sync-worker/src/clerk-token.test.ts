import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { resetClerkJwksCache, verifyClerkToken } from "./clerk-token";

const ISS = "https://clerk.example.test";
const NOW = 1_800_000_000;
const enc = new TextEncoder();

function b64u(data: ArrayBuffer | Uint8Array | string): string {
  const bytes = typeof data === "string" ? enc.encode(data) : new Uint8Array(data);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

interface Pair {
  kid: string;
  privateKey: CryptoKey;
  jwk: JsonWebKey & { kid: string };
}

async function makePair(kid: string): Promise<Pair> {
  const kp = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  );
  const jwk = (await crypto.subtle.exportKey("jwk", kp.publicKey)) as JsonWebKey;
  return { kid, privateKey: kp.privateKey, jwk: { ...jwk, kid, use: "sig", alg: "RS256" } };
}

async function sign(pair: Pair, claims: Record<string, unknown>, header: Record<string, unknown> = {}) {
  const h = b64u(JSON.stringify({ alg: "RS256", typ: "JWT", kid: pair.kid, ...header }));
  const p = b64u(JSON.stringify(claims));
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, enc.encode(`${h}.${p}`));
  return `${h}.${p}.${b64u(sig)}`;
}

const goodClaims = (over: Record<string, unknown> = {}) => ({
  iss: ISS,
  sub: "user_abc",
  sid: "sess_1",
  azp: "https://game.example.test",
  iat: NOW - 5,
  nbf: NOW - 5,
  exp: NOW + 55,
  ...over,
});

let a: Pair;
let b: Pair;
beforeAll(async () => {
  a = await makePair("kid-a");
  b = await makePair("kid-b");
});

function jwks(...pairs: Pair[]) {
  const state = { calls: 0, keys: pairs, fail: false };
  const fetchJwks = async () => {
    state.calls++;
    if (state.fail) throw new Error("down");
    return { keys: state.keys.map((p) => p.jwk) };
  };
  return { state, fetchJwks };
}

beforeEach(() => resetClerkJwksCache());

describe("verifyClerkToken", () => {
  it("accepts a valid token", async () => {
    const { fetchJwks } = jwks(a);
    const t = await sign(a, goodClaims());
    expect(
      await verifyClerkToken(t, {
        issuer: ISS,
        now: NOW,
        fetchJwks,
        authorizedParties: ["https://game.example.test"],
      }),
    ).toEqual({ ok: true, userId: "user_abc", sessionId: "sess_1" });
  });

  it("rejects expired, with skew tolerance", async () => {
    const { fetchJwks } = jwks(a);
    const t = await sign(a, goodClaims({ exp: NOW - 60 }));
    expect(await verifyClerkToken(t, { issuer: ISS, now: NOW, fetchJwks })).toEqual({ ok: false, reason: "expired" });
    const t2 = await sign(a, goodClaims({ exp: NOW - 5 }));
    expect((await verifyClerkToken(t2, { issuer: ISS, now: NOW, fetchJwks })).ok).toBe(true);
  });

  it("rejects nbf in the future", async () => {
    const { fetchJwks } = jwks(a);
    const t = await sign(a, goodClaims({ nbf: NOW + 120 }));
    expect(await verifyClerkToken(t, { issuer: ISS, now: NOW, fetchJwks })).toEqual({
      ok: false,
      reason: "not-yet-valid",
    });
  });

  it("rejects a wrong issuer", async () => {
    const { fetchJwks } = jwks(a);
    const t = await sign(a, goodClaims({ iss: "https://evil.example.test" }));
    expect(await verifyClerkToken(t, { issuer: ISS, now: NOW, fetchJwks })).toEqual({
      ok: false,
      reason: "wrong-issuer",
    });
  });

  it("rejects a wrong or missing azp when parties are given", async () => {
    const { fetchJwks } = jwks(a);
    const opts = { issuer: ISS, now: NOW, fetchJwks, authorizedParties: ["https://game.example.test"] };
    const bad = await sign(a, goodClaims({ azp: "https://evil.example.test" }));
    expect(await verifyClerkToken(bad, opts)).toEqual({ ok: false, reason: "wrong-party" });
    const none = await sign(a, goodClaims({ azp: undefined }));
    expect(await verifyClerkToken(none, opts)).toEqual({ ok: false, reason: "wrong-party" });
  });

  it("rejects a tampered payload", async () => {
    const { fetchJwks } = jwks(a);
    const t = await sign(a, goodClaims());
    const [h, , s] = t.split(".");
    const forged = `${h}.${b64u(JSON.stringify(goodClaims({ sub: "user_victim" })))}.${s}`;
    expect(await verifyClerkToken(forged, { issuer: ISS, now: NOW, fetchJwks })).toEqual({
      ok: false,
      reason: "bad-signature",
    });
  });

  it("rejects alg none and HS256", async () => {
    const { fetchJwks } = jwks(a);
    const p = b64u(JSON.stringify(goodClaims()));
    const none = `${b64u(JSON.stringify({ alg: "none", kid: "kid-a" }))}.${p}.`;
    expect(await verifyClerkToken(none, { issuer: ISS, now: NOW, fetchJwks })).toEqual({
      ok: false,
      reason: "malformed",
    });
    const hs = `${b64u(JSON.stringify({ alg: "HS256", kid: "kid-a" }))}.${p}.${b64u("x")}`;
    expect(await verifyClerkToken(hs, { issuer: ISS, now: NOW, fetchJwks })).toEqual({
      ok: false,
      reason: "malformed",
    });
  });

  it("rejects garbage", async () => {
    const { fetchJwks } = jwks(a);
    for (const t of ["", "a.b", "a.b.c.d", "!!.!!.!!"]) {
      expect(await verifyClerkToken(t, { issuer: ISS, now: NOW, fetchJwks })).toEqual({
        ok: false,
        reason: "malformed",
      });
    }
  });

  it("refetches once on an unknown kid (key rotation), then succeeds", async () => {
    const j = jwks(a);
    const opts = { issuer: ISS, now: NOW, fetchJwks: j.fetchJwks };
    expect((await verifyClerkToken(await sign(a, goodClaims()), opts)).ok).toBe(true);
    expect(j.state.calls).toBe(1);
    j.state.keys = [a, b];
    // Within a minute of the last fetch the refetch is rate limited.
    expect(await verifyClerkToken(await sign(b, goodClaims()), opts)).toEqual({ ok: false, reason: "no-key" });
    expect(j.state.calls).toBe(1);
  });

  it("refetches for an unknown kid once the rate limit has passed", async () => {
    const j = jwks(a);
    const opts = { issuer: ISS, now: NOW, fetchJwks: j.fetchJwks };
    await verifyClerkToken(await sign(a, goodClaims()), opts);
    j.state.keys = [a, b];
    const realNow = Date.now;
    Date.now = () => realNow() + 2 * 60 * 1000;
    try {
      expect((await verifyClerkToken(await sign(b, goodClaims()), opts)).ok).toBe(true);
      expect(j.state.calls).toBe(2);
      // Unknown kid again: rate limited, no third fetch.
      const c = await makePair("kid-c");
      expect(await verifyClerkToken(await sign(c, goodClaims()), opts)).toEqual({ ok: false, reason: "no-key" });
      expect(j.state.calls).toBe(2);
    } finally {
      Date.now = realNow;
    }
  });

  it("reports jwks-unavailable when the fetch fails", async () => {
    const j = jwks(a);
    j.state.fail = true;
    expect(
      await verifyClerkToken(await sign(a, goodClaims()), { issuer: ISS, now: NOW, fetchJwks: j.fetchJwks }),
    ).toEqual({ ok: false, reason: "jwks-unavailable" });
  });

  it("reuses the cached JWKS across verifications", async () => {
    const j = jwks(a);
    const opts = { issuer: ISS, now: NOW, fetchJwks: j.fetchJwks };
    for (let i = 0; i < 3; i++) expect((await verifyClerkToken(await sign(a, goodClaims()), opts)).ok).toBe(true);
    expect(j.state.calls).toBe(1);
  });

  it("uses a custom jwksUrl", async () => {
    const urls: string[] = [];
    const fetchJwks = async (u: string) => {
      urls.push(u);
      return { keys: [a.jwk] };
    };
    await verifyClerkToken(await sign(a, goodClaims()), { issuer: ISS, now: NOW, fetchJwks });
    await verifyClerkToken(await sign(a, goodClaims()), {
      issuer: ISS,
      now: NOW,
      fetchJwks,
      jwksUrl: "https://x.test/k",
    });
    expect(urls).toEqual([`${ISS}/.well-known/jwks.json`, "https://x.test/k"]);
  });

  it("matches authorized parties with wildcards, as ALLOWED_ORIGINS does", async () => {
    const { fetchJwks } = jwks(a);
    const opts = {
      issuer: ISS,
      now: NOW,
      fetchJwks,
      authorizedParties: ["https://*--game.netlify.app", "http://localhost:*"],
    };
    const preview = await sign(a, goodClaims({ azp: "https://pr-12--game.netlify.app" }));
    expect((await verifyClerkToken(preview, opts)).ok).toBe(true);
    const local = await sign(a, goodClaims({ azp: "http://localhost:5173" }));
    expect((await verifyClerkToken(local, opts)).ok).toBe(true);
    const evil = await sign(a, goodClaims({ azp: "https://pr-12--game.netlify.app.evil.test" }));
    expect(await verifyClerkToken(evil, opts)).toEqual({ ok: false, reason: "wrong-party" });
    // An empty party list refuses everything.
    const empty = { ...opts, authorizedParties: [] };
    expect(await verifyClerkToken(preview, empty)).toEqual({ ok: false, reason: "wrong-party" });
  });

  it("accepts an issuer configured with a trailing slash", async () => {
    const urls: string[] = [];
    const fetchJwks = async (u: string) => {
      urls.push(u);
      return { keys: [a.jwk] };
    };
    const t = await sign(a, goodClaims());
    expect((await verifyClerkToken(t, { issuer: `${ISS}/`, now: NOW, fetchJwks })).ok).toBe(true);
    expect(urls).toEqual([`${ISS}/.well-known/jwks.json`]);
  });

  it("refuses a session whose sts is pending, and only that", async () => {
    const { fetchJwks } = jwks(a);
    const opts = { issuer: ISS, now: NOW, fetchJwks };
    expect(await verifyClerkToken(await sign(a, goodClaims({ sts: "pending" })), opts)).toEqual({
      ok: false,
      reason: "session-pending",
    });
    expect((await verifyClerkToken(await sign(a, goodClaims({ sts: "active" })), opts)).ok).toBe(true);
    expect((await verifyClerkToken(await sign(a, goodClaims()), opts)).ok).toBe(true);
  });

  it("keeps using the cached keys when refetching an expired cache fails", async () => {
    const j = jwks(a);
    const opts = { issuer: ISS, now: NOW, fetchJwks: j.fetchJwks };
    expect((await verifyClerkToken(await sign(a, goodClaims()), opts)).ok).toBe(true);
    j.state.fail = true;
    const realNow = Date.now;
    Date.now = () => realNow() + 2 * 60 * 60 * 1000;
    try {
      expect((await verifyClerkToken(await sign(a, goodClaims()), opts)).ok).toBe(true);
      expect(j.state.calls).toBe(2);
      // A key the stale cache does not have cannot be told from an outage.
      expect(await verifyClerkToken(await sign(b, goodClaims()), opts)).toEqual({
        ok: false,
        reason: "jwks-unavailable",
      });
      // Past a day, the stale keys are dropped.
      Date.now = () => realNow() + 25 * 60 * 60 * 1000;
      expect(await verifyClerkToken(await sign(a, goodClaims()), opts)).toEqual({
        ok: false,
        reason: "jwks-unavailable",
      });
    } finally {
      Date.now = realNow;
    }
  });

  it("refuses tokens that are not Clerk session tokens", async () => {
    const { fetchJwks } = jwks(a);
    const opts = { issuer: ISS, now: NOW, fetchJwks };
    const refused = { ok: false, reason: "not-session-token" };
    // JWT-template shape: signed by the instance, same default claims, no `sid`.
    expect(await verifyClerkToken(await sign(a, goodClaims({ sid: undefined })), opts)).toEqual(refused);
    expect(await verifyClerkToken(await sign(a, goodClaims({ sid: "" })), opts)).toEqual(refused);
    expect(await verifyClerkToken(await sign(a, goodClaims({ sid: 7 })), opts)).toEqual(refused);
    expect(await verifyClerkToken(await sign(a, goodClaims({ iat: "now" })), opts)).toEqual(refused);
    expect(await verifyClerkToken(await sign(a, goodClaims({ nbf: "now" })), opts)).toEqual(refused);
    expect(await verifyClerkToken(await sign(a, goodClaims({ iat: undefined })), opts)).toEqual(refused);
    expect(await verifyClerkToken(await sign(a, goodClaims({ nbf: undefined })), opts)).toEqual(refused);
    expect(await verifyClerkToken(await sign(a, goodClaims({ exp: undefined })), opts)).toEqual(refused);
  });

  it("coalesces concurrent cold-cache verifications into one fetch", async () => {
    const j = jwks(a);
    const opts = { issuer: ISS, now: NOW, fetchJwks: j.fetchJwks };
    const t = await sign(a, goodClaims());
    const results = await Promise.all(Array.from({ length: 8 }, () => verifyClerkToken(t, opts)));
    expect(results.every((r) => r.ok)).toBe(true);
    expect(j.state.calls).toBe(1);
  });

  describe("JWKS outage", () => {
    const realNow = Date.now;
    let clock = realNow();
    beforeEach(() => {
      clock = realNow();
      Date.now = () => clock;
    });
    const advance = (ms: number) => {
      clock += ms;
    };
    const restore = () => {
      Date.now = realNow;
    };

    it("backs off after failures, doubling, and a success resets it", async () => {
      try {
        const j = jwks(a);
        j.state.fail = true;
        const opts = { issuer: ISS, now: NOW, fetchJwks: j.fetchJwks };
        const t = await sign(a, goodClaims());
        expect((await verifyClerkToken(t, opts)).ok).toBe(false);
        expect(j.state.calls).toBe(1);
        advance(30_000);
        expect(await verifyClerkToken(t, opts)).toEqual({ ok: false, reason: "jwks-unavailable" });
        expect(j.state.calls).toBe(1);
        advance(31_000); // past 60 s
        await verifyClerkToken(t, opts);
        expect(j.state.calls).toBe(2);
        advance(61_000); // the second backoff is 120 s
        await verifyClerkToken(t, opts);
        expect(j.state.calls).toBe(2);
        advance(60_000);
        await verifyClerkToken(t, opts);
        expect(j.state.calls).toBe(3);
        // Recovery resets the backoff.
        j.state.fail = false;
        advance(241_000);
        expect((await verifyClerkToken(t, opts)).ok).toBe(true);
        expect(j.state.calls).toBe(4);
        j.state.fail = true;
        advance(2 * 60 * 60 * 1000); // expired cache: one attempt, then 60 s again (not 480 s)
        expect((await verifyClerkToken(t, opts)).ok).toBe(true);
        expect(j.state.calls).toBe(5);
        advance(61_000);
        await verifyClerkToken(t, opts);
        expect(j.state.calls).toBe(6);
      } finally {
        restore();
      }
    });

    it("serves stale keys during backoff, never past a day since the last success", async () => {
      try {
        const j = jwks(a);
        const opts = { issuer: ISS, now: NOW, fetchJwks: j.fetchJwks };
        const t = await sign(a, goodClaims());
        expect((await verifyClerkToken(t, opts)).ok).toBe(true);
        j.state.fail = true;
        advance(2 * 60 * 60 * 1000);
        for (let i = 0; i < 5; i++) expect((await verifyClerkToken(t, opts)).ok).toBe(true);
        expect(j.state.calls).toBe(2);
        // Repeated failed attempts do not push the 24 h limit out.
        for (let h = 3; h <= 23; h++) {
          advance(60 * 60 * 1000);
          expect((await verifyClerkToken(t, opts)).ok).toBe(true);
        }
        advance(2 * 60 * 60 * 1000); // 25 h since the success
        expect(await verifyClerkToken(t, opts)).toEqual({ ok: false, reason: "jwks-unavailable" });
      } finally {
        restore();
      }
    });

    it("answers no-key for an unknown kid during a backoff, without fetching", async () => {
      try {
        const j = jwks(a);
        const opts = { issuer: ISS, now: NOW, fetchJwks: j.fetchJwks };
        await verifyClerkToken(await sign(a, goodClaims()), opts);
        j.state.fail = true;
        j.state.keys = [a, b];
        advance(5 * 60 * 1000);
        const tb = await sign(b, goodClaims());
        expect(await verifyClerkToken(tb, opts)).toEqual({ ok: false, reason: "jwks-unavailable" });
        expect(j.state.calls).toBe(2);
        advance(10_000);
        expect(await verifyClerkToken(tb, opts)).toEqual({ ok: false, reason: "no-key" });
        expect(j.state.calls).toBe(2);
      } finally {
        restore();
      }
    });
  });
});
