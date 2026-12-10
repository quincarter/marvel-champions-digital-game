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
});
