import { describe, expect, it } from "vitest";
import type { ClerkTokenResult, VerifyClerkTokenOptions } from "./clerk-token.js";
import { openDataKey, openSpaceToken, fromBase64 } from "./account-crypto.js";
import type { AccountDeleted, AccountError, AccountSession, DeviceList } from "./account-protocol.js";
import { handleRequest, type HandlerDeps } from "./handler.js";
import type { SpaceInfo, SyncBatchResult, SyncChanges } from "./sync-protocol.js";
import { AccountLogic } from "./account.js";
import { DEVICE_IDLE_EXPIRY_MS } from "./account-protocol.js";
import { MemoryStorage, makeEnv, type TestEnv } from "./test-support.js";

const ORIGIN = "https://marvel-champions-digital-game.netlify.app";
const SECRET = "s".repeat(40);
const ISSUER = "https://clerk.example.test";
const CODE_TOKEN = "T".repeat(43);
const CODE_SPACE = "c0".repeat(16);

interface Seen {
  token: string;
  options: VerifyClerkTokenOptions;
}

function setup(overrides: Parameters<typeof makeEnv>[0] = {}, fetchFake?: typeof fetch) {
  const clock = { now: 1_000_000 };
  const seen: Seen[] = [];
  /** Clerk tokens the fake accepts: `good:<user id>`. */
  const verify = async (token: string, options: VerifyClerkTokenOptions): Promise<ClerkTokenResult> => {
    seen.push({ token, options });
    const user = /^good:(\w+)$/.exec(token)?.[1];
    return user ? { ok: true, userId: user, sessionId: "sess_1" } : { ok: false, reason: "bad-signature" };
  };
  const env = makeEnv({
    ACCOUNTS_ENABLED: "true",
    ACCOUNT_KEY_SECRET: SECRET,
    CLERK_ISSUER: ISSUER,
    CLERK_AUTHORIZED_PARTIES: "https://game.example.test, http://localhost:5173",
    ...overrides,
  });
  const deps: HandlerDeps = {
    now: () => clock.now,
    randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n)),
    fetch: fetchFake ?? (async () => Response.json({ success: true })),
    verifyClerkToken: verify,
  };
  const call = (request: Request, e: TestEnv = env) => handleRequest(request, e, deps);
  return { clock, env, call, seen };
}
type Call = ReturnType<typeof setup>["call"];

const req = (method: string, path: string, token: string | null, body?: unknown, headers = {}) =>
  new Request(`https://sync.test${path}`, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }),
  });

const device = (name = "Windows PC", platform = "windows") => ({ platform, name });
const signIn = (call: Call, clerkToken = "good:user_a", d: unknown = device(), headers = {}) =>
  call(req("POST", "/auth/session", null, { clerkToken, device: d }, headers));

async function session(call: Call, clerkToken = "good:user_a", d: unknown = device()): Promise<AccountSession> {
  const res = await signIn(call, clerkToken, d);
  expect(res.status).toBe(201);
  return (await res.json()) as AccountSession;
}

const sha256Hex = async (text: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");

describe("POST /auth/session", () => {
  it("creates an account on first sign-in and reuses it on the next", async () => {
    const { call, env } = setup();
    const first = await session(call);
    const second = await session(call, "good:user_a", device("Phone", "android"));
    expect(second.accountId).toBe(first.accountId);
    expect(second.spaceId).toBe(first.spaceId);
    expect(second.dataKey).toBe(first.dataKey);
    expect(second.sessionToken).not.toBe(first.sessionToken);
    expect(first.accountId).toMatch(/^[0-9a-f]{32}$/);
    expect(first.spaceId).toMatch(/^[0-9a-f]{32}$/);
    expect(fromBase64(first.dataKey)).toHaveLength(32);
    expect(second.devices.map((d) => d.name).sort()).toEqual(["Phone", "Windows PC"]);
    expect(second.devices.find((d) => d.id === second.currentDeviceId)!.name).toBe("Phone");
    expect(env.ACCOUNT.instances.size).toBe(1);
    expect(env.ACCOUNT_DIRECTORY.instances.size).toBe(1);
  });

  it("maps different identities to different accounts, with their own space and key", async () => {
    const { call, env } = setup();
    const a = await session(call, "good:user_a");
    const b = await session(call, "good:user_b");
    expect(b.accountId).not.toBe(a.accountId);
    expect(b.spaceId).not.toBe(a.spaceId);
    expect(b.dataKey).not.toBe(a.dataKey);
    expect(env.ACCOUNT.instances.size).toBe(2);
  });

  it("hands the verifier the issuer, the authorized parties and the clock", async () => {
    const { call, seen } = setup();
    await session(call);
    expect(seen).toHaveLength(1);
    expect(seen[0]!.options.issuer).toBe(ISSUER);
    expect(seen[0]!.options.authorizedParties).toEqual(["https://game.example.test", "http://localhost:5173"]);
    expect(seen[0]!.options.now).toBe(1000);
  });

  it("takes the issuer without a trailing slash", async () => {
    const { call, seen } = setup({ CLERK_ISSUER: ` ${ISSUER}/ ` });
    await session(call);
    expect(seen[0]!.options.issuer).toBe(ISSUER);
  });

  it("refuses a bad Clerk token and creates no account", async () => {
    const { call, env } = setup();
    const res = await signIn(call, "forged");
    expect(res.status).toBe(401);
    expect(((await res.json()) as AccountError).reason).toBe("unauthorized");
    expect(env.ACCOUNT.instances.size).toBe(0);
    expect(env.ACCOUNT_DIRECTORY.instances.size).toBe(0);
  });

  it("answers server, not unauthorized, when Clerk's keys cannot be fetched", async () => {
    const { env } = setup();
    const res = await handleRequest(req("POST", "/auth/session", null, { clerkToken: "x", device: device() }), env, {
      now: () => 1,
      randomBytes: (n) => new Uint8Array(n),
      fetch: async () => new Response(null),
      verifyClerkToken: async () => ({ ok: false, reason: "jwks-unavailable" }),
    });
    expect(res.status).toBe(500);
    expect(env.ACCOUNT.instances.size).toBe(0);
  });

  it.each([
    ["no body", ""],
    ["no token", { device: device() }],
    ["no device", { clerkToken: "good:user_a" }],
    ["an empty device name", { clerkToken: "good:user_a", device: { platform: "web", name: "  " } }],
    [
      "a device name over 60 characters",
      { clerkToken: "good:user_a", device: { platform: "web", name: "x".repeat(61) } },
    ],
  ])("refuses %s as a bad request", async (_label, body) => {
    const { call, env } = setup();
    const res = await call(req("POST", "/auth/session", null, body as string));
    expect(res.status).toBe(400);
    expect(env.ACCOUNT.instances.size).toBe(0);
  });

  it("stores an unknown platform as other and cleans the device name", async () => {
    const { call } = setup();
    const s = await session(call, "good:user_a", { platform: "toaster", name: "  My\n  PC  " });
    expect(s.devices[0]).toMatchObject({ platform: "other", name: "My PC" });
  });

  describe("is disabled unless configured", () => {
    it.each([
      ["ACCOUNTS_ENABLED is not true", { ACCOUNTS_ENABLED: "false" }],
      ["ACCOUNTS_ENABLED is missing", { ACCOUNTS_ENABLED: undefined }],
      ["the secret is missing", { ACCOUNT_KEY_SECRET: undefined }],
      ["the secret is too short", { ACCOUNT_KEY_SECRET: "short" }],
      ["the issuer is missing", { CLERK_ISSUER: "" }],
      ["the authorized parties are empty", { CLERK_AUTHORIZED_PARTIES: "" }],
      ["the authorized parties are only commas and spaces", { CLERK_AUTHORIZED_PARTIES: " , " }],
      ["the account binding is missing", { ACCOUNT: undefined }],
    ])("when %s", async (_label, overrides) => {
      const { call, env, seen } = setup(overrides as never);
      const res = await signIn(call);
      expect(res.status).toBe(503);
      expect(((await res.json()) as AccountError).reason).toBe("disabled");
      expect(seen).toHaveLength(0);
      expect(env.ACCOUNT_DIRECTORY.instances.size).toBe(0);
    });
  });

  it("is limited per IP, and a refused sign-in makes no account", async () => {
    const { call, env } = setup();
    const headers = { "CF-Connecting-IP": "203.0.113.9" };
    for (let i = 0; i < 30; i++) expect((await signIn(call, "good:user_a", device(), headers)).status).toBe(201);
    const refused = await signIn(call, "good:user_z", device(), headers);
    expect(refused.status).toBe(429);
    expect(refused.headers.get("Retry-After")).toBeTruthy();
    expect(env.ACCOUNT.instances.size).toBe(1);
    expect((await signIn(call, "good:user_a", device(), { "CF-Connecting-IP": "203.0.113.10" })).status).toBe(201);
  });

  it("requires the Turnstile token when a secret is set", async () => {
    const { call, env } = setup({ TURNSTILE_SECRET: "ts" });
    expect((await signIn(call)).status).toBe(403);
    expect(env.ACCOUNT.instances.size).toBe(0);
    expect((await signIn(call, "good:user_a", device(), { "CF-Turnstile-Response": "ok" })).status).toBe(201);
  });

  it("answers a preflight for the account methods", async () => {
    const { call } = setup();
    const res = await call(req("OPTIONS", "/auth/devices/abc", null, undefined, { Origin: ORIGIN }));
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Methods")).toContain("PATCH");
  });
});

describe("what the account stores", () => {
  it("keeps the session token only as a hash", async () => {
    const { call, env } = setup();
    const s = await session(call);
    const rows = [...env.ACCOUNT.instances.values()][0]!.storage.map;
    const serialized = JSON.stringify([...rows]);
    const secretPart = s.sessionToken.split(".")[3]!;
    expect(serialized).not.toContain(secretPart);
    expect(serialized).not.toContain(s.sessionToken);
    const row = rows.get(`d:${s.currentDeviceId}`) as { hash: string };
    expect(row.hash).toBe(await sha256Hex(s.sessionToken));
  });

  it("keeps the data key encrypted under the Worker secret, and it decrypts to the key the device got", async () => {
    const { call, env } = setup();
    const s = await session(call);
    const rows = [...env.ACCOUNT.instances.values()][0]!.storage.map;
    const meta = rows.get("meta") as { key: { iv: string; ct: string }; accountId: string; kv: number };
    expect(JSON.stringify(meta)).not.toContain(s.dataKey);
    expect(meta.key.ct).not.toBe(s.dataKey);
    const opened = await openDataKey(SECRET, s.accountId, meta.key, meta.kv);
    expect(opened).not.toBeNull();
    expect(btoa(String.fromCharCode(...opened!))).toBe(s.dataKey);
    // Neither another secret nor another account id opens it.
    // Nor another key version.
    expect(await openDataKey(SECRET, s.accountId, meta.key, meta.kv + 1)).toBeNull();
    expect(await openDataKey("t".repeat(40), s.accountId, meta.key, meta.kv)).toBeNull();
    expect(await openDataKey(SECRET, "f".repeat(32), meta.key, meta.kv)).toBeNull();
  });

  it("gives the same key on every sign-in, and not a fresh one", async () => {
    const { call } = setup();
    const keys = new Set<string>();
    for (let i = 0; i < 3; i++) keys.add((await session(call)).dataKey);
    expect(keys.size).toBe(1);
  });

  it("signs the oldest-seen device out past 20", async () => {
    const { call, clock } = setup();
    const first = await session(call, "good:user_a", device("first"));
    let last = first;
    for (let i = 0; i < 20; i++) {
      clock.now += 1000;
      last = await session(call, "good:user_a", device(`d${i}`));
    }
    expect(last.devices).toHaveLength(20);
    expect(last.devices.some((d) => d.name === "first")).toBe(false);
    expect((await call(req("GET", "/auth/devices", first.sessionToken))).status).toBe(401);
  });
});

describe("devices", () => {
  it("lists the account's devices and marks this one", async () => {
    const ctx = setup();
    const { call } = ctx;
    const { clock } = ctx;
    const a = await session(call, "good:user_a", device("PC"));
    clock.now += 1000;
    const b = await session(call, "good:user_a", device("Phone", "android"));
    const res = await call(req("GET", "/auth/devices", a.sessionToken));
    expect(res.status).toBe(200);
    const list = (await res.json()) as DeviceList;
    expect(list.currentDeviceId).toBe(a.currentDeviceId);
    expect(list.devices.map((d) => [d.id, d.name, d.platform])).toEqual([
      [a.currentDeviceId, "PC", "windows"],
      [b.currentDeviceId, "Phone", "android"],
    ]);
    expect(list.devices[0]!.createdAt).toBe(1_000_000);
    expect(JSON.stringify(list)).not.toContain("hash");
  });

  it("does not show another account's devices", async () => {
    const { call } = setup();
    const a = await session(call, "good:user_a", device("A's PC"));
    await session(call, "good:user_b", device("B's PC"));
    const list = (await (await call(req("GET", "/auth/devices", a.sessionToken))).json()) as DeviceList;
    expect(list.devices.map((d) => d.name)).toEqual(["A's PC"]);
  });

  it("renames a device from another device", async () => {
    const { call } = setup();
    const a = await session(call, "good:user_a", device("PC"));
    const b = await session(call, "good:user_a", device("Phone", "android"));
    const res = await call(req("PATCH", `/auth/devices/${b.currentDeviceId}`, a.sessionToken, { name: " Pixel  10 " }));
    expect(res.status).toBe(200);
    const list = (await res.json()) as DeviceList;
    expect(list.devices.find((d) => d.id === b.currentDeviceId)!.name).toBe("Pixel 10");
    expect(list.currentDeviceId).toBe(a.currentDeviceId);
  });

  it("refuses a rename with no usable name, and one for an unknown device", async () => {
    const { call } = setup();
    const a = await session(call);
    expect((await call(req("PATCH", `/auth/devices/${a.currentDeviceId}`, a.sessionToken, { name: "" }))).status).toBe(
      400,
    );
    expect((await call(req("PATCH", `/auth/devices/${a.currentDeviceId}`, a.sessionToken, "nope"))).status).toBe(400);
    expect((await call(req("PATCH", `/auth/devices/${"0".repeat(16)}`, a.sessionToken, { name: "x" }))).status).toBe(
      404,
    );
  });

  it("signs another device out, and its session stops working", async () => {
    const { call } = setup();
    const a = await session(call, "good:user_a", device("PC"));
    const b = await session(call, "good:user_a", device("Phone", "android"));
    const res = await call(req("DELETE", `/auth/devices/${b.currentDeviceId}`, a.sessionToken));
    expect(res.status).toBe(204);
    const gone = await call(req("GET", "/auth/devices", b.sessionToken));
    expect(gone.status).toBe(401);
    expect(((await gone.json()) as AccountError).reason).toBe("unauthorized");
    const list = (await (await call(req("GET", "/auth/devices", a.sessionToken))).json()) as DeviceList;
    expect(list.devices.map((d) => d.name)).toEqual(["PC"]);
    expect((await call(req("DELETE", `/auth/devices/${b.currentDeviceId}`, a.sessionToken))).status).toBe(404);
  });

  it("signs this device out with DELETE /auth/session, and a signed-out session is refused everywhere", async () => {
    const { call } = setup();
    const a = await session(call);
    expect((await call(req("DELETE", "/auth/session", a.sessionToken))).status).toBe(204);
    for (const request of [
      req("GET", "/auth/devices", a.sessionToken),
      req("DELETE", "/auth/session", a.sessionToken),
      req("PATCH", `/auth/devices/${a.currentDeviceId}`, a.sessionToken, { name: "x" }),
      req("GET", `/sync/${a.spaceId}`, a.sessionToken),
    ]) {
      const res = await call(request);
      expect([401, 404]).toContain(res.status);
    }
  });

  it("refuses a missing, malformed or tampered session", async () => {
    const { call } = setup();
    const a = await session(call);
    const tampered = `${a.sessionToken.slice(0, -1)}${a.sessionToken.endsWith("A") ? "B" : "A"}`;
    for (const token of [null, "garbage", CODE_TOKEN, tampered]) {
      const res = await call(req("GET", "/auth/devices", token));
      expect(res.status).toBe(401);
    }
  });

  it("refuses a session token from another account's object", async () => {
    const { call } = setup();
    const a = await session(call, "good:user_a");
    const b = await session(call, "good:user_b");
    // A's account id with B's device id and secret.
    const mixed = `mca.${a.accountId}.${b.currentDeviceId}.${b.sessionToken.split(".")[3]}`;
    expect((await call(req("GET", "/auth/devices", mixed))).status).toBe(401);
  });

  it("is off when accounts are off", async () => {
    const { call, env } = setup();
    const a = await session(call);
    env.ACCOUNTS_ENABLED = "false";
    expect((await call(req("GET", "/auth/devices", a.sessionToken))).status).toBe(503);
  });
});

describe("sync with an account session", () => {
  const info = (call: Call, token: string, space: string) => call(req("GET", `/sync/${space}`, token));
  const create = (call: Call, token: string, space: string) => call(req("POST", `/sync/${space}`, token));
  const op = (n: number) => ({ key: String(n).padStart(43, "k"), baseVersion: 0, data: "AAAA" });

  it("creates and uses the account's own space", async () => {
    const { call } = setup();
    const a = await session(call);
    expect((await info(call, a.sessionToken, a.spaceId)).status).toBe(404);
    const made = await create(call, a.sessionToken, a.spaceId);
    expect(made.status).toBe(201);
    expect(((await made.json()) as SpaceInfo).bytes).toBe(0);

    const pushed = await call(req("POST", `/sync/${a.spaceId}/batch`, a.sessionToken, { ops: [op(1)] }));
    expect(pushed.status).toBe(200);
    expect(((await pushed.json()) as SyncBatchResult).results[0]).toMatchObject({ ok: true, version: 1 });

    // A second device of the account sees the record.
    const other = await session(call, "good:user_a", device("Phone", "android"));
    const pulled = await call(req("GET", `/sync/${a.spaceId}/changes?since=0`, other.sessionToken));
    expect(pulled.status).toBe(200);
    expect(((await pulled.json()) as SyncChanges).records).toHaveLength(1);
  });

  it("does not reach another account's space, or a recovery-code space", async () => {
    const { call, env } = setup();
    const a = await session(call, "good:user_a");
    const b = await session(call, "good:user_b");
    await create(call, a.sessionToken, a.spaceId);
    await create(call, b.sessionToken, b.spaceId);
    await call(req("POST", `/sync/${a.spaceId}/batch`, a.sessionToken, { ops: [op(1)] }));
    // A recovery-code space that exists.
    expect((await create(call, CODE_TOKEN, CODE_SPACE)).status).toBe(201);

    for (const [token, space] of [
      [a.sessionToken, b.spaceId],
      [b.sessionToken, a.spaceId],
      [a.sessionToken, CODE_SPACE],
    ] as const) {
      expect((await info(call, token, space)).status).toBe(404);
      expect((await call(req("GET", `/sync/${space}/changes?since=0`, token))).status).toBe(404);
      expect((await call(req("POST", `/sync/${space}/batch`, token, { ops: [op(2)] }))).status).toBe(404);
      expect((await call(req("DELETE", `/sync/${space}`, token))).status).toBe(404);
    }
    // Only the two account spaces and the code space exist, and A's record is intact.
    expect(env.SYNC_SPACE.instances.size).toBe(3);
    expect(
      ((await (await call(req("GET", `/sync/${a.spaceId}/changes?since=0`, a.sessionToken))).json()) as SyncChanges)
        .records,
    ).toHaveLength(1);
  });

  it("refuses a signed-out device on the space", async () => {
    const { call } = setup();
    const a = await session(call);
    const b = await session(call, "good:user_a", device("Phone", "android"));
    await create(call, a.sessionToken, a.spaceId);
    expect((await info(call, b.sessionToken, a.spaceId)).status).toBe(200);
    await call(req("DELETE", `/auth/devices/${b.currentDeviceId}`, a.sessionToken));
    expect((await info(call, b.sessionToken, a.spaceId)).status).toBe(404);
  });

  it("never shows the space's bearer token: it is random, sealed in the account, and only its hash is in the space", async () => {
    const { call, env } = setup();
    const a = await session(call);
    const made = await create(call, a.sessionToken, a.spaceId);
    const shown = [JSON.stringify(a), await made.text(), await (await info(call, a.sessionToken, a.spaceId)).text()];
    shown.push(await (await call(req("GET", "/auth/devices", a.sessionToken))).text());
    // The Worker asks the account object for the token; this is that internal call.
    const ask = () =>
      env.ACCOUNT.get(env.ACCOUNT.idFromName(a.accountId)).fetch(
        new Request("https://account/authorize", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${a.sessionToken}`,
            "X-Account-Id": a.accountId,
            "X-Space-Id": a.spaceId,
            "X-Now": "1000000",
          },
        }),
      );
    const { spaceToken } = (await (await ask()).json()) as { spaceToken: string };
    expect(spaceToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    // Stored, not re-rolled.
    expect(((await (await ask()).json()) as { spaceToken: string }).spaceToken).toBe(spaceToken);
    for (const text of shown) expect(text).not.toContain(spaceToken);

    const accountRows = [...env.ACCOUNT.instances.get(a.accountId)!.storage.map];
    const meta = accountRows.find(([key]) => key === "meta")![1] as {
      spaceToken: { iv: string; ct: string };
      kv: number;
    };
    expect(JSON.stringify(accountRows)).not.toContain(spaceToken);
    expect(await openSpaceToken(SECRET, a.accountId, meta.spaceToken, meta.kv)).toBe(spaceToken);
    expect(await openSpaceToken("t".repeat(40), a.accountId, meta.spaceToken, meta.kv)).toBeNull();
    // The space keeps only a hash of it, and the session token is not it.
    const spaceRows = JSON.stringify([...env.SYNC_SPACE.instances.get(a.spaceId)!.storage.map]);
    expect(spaceRows).not.toContain(spaceToken);
    expect(spaceRows).not.toContain(a.sessionToken);
    expect(spaceToken).not.toBe(a.sessionToken.split(".")[3]);
    // A recovery-code token does not open the account's space.
    expect((await info(call, CODE_TOKEN, a.spaceId)).status).toBe(404);
  });

  it("is off when accounts are off (503), and recovery-code sync is untouched either way", async () => {
    const { call, env } = setup();
    const a = await session(call);
    await create(call, a.sessionToken, a.spaceId);
    env.ACCOUNTS_ENABLED = "false";
    expect((await info(call, a.sessionToken, a.spaceId)).status).toBe(503);
    expect((await create(call, CODE_TOKEN, CODE_SPACE)).status).toBe(201);
    expect((await info(call, CODE_TOKEN, CODE_SPACE)).status).toBe(200);
    expect((await info(call, "X".repeat(43), CODE_SPACE)).status).toBe(404);
  });

  it("recovery-code sync works with accounts not configured at all", async () => {
    const { call } = setup({ ACCOUNTS_ENABLED: undefined, ACCOUNT_KEY_SECRET: undefined, ACCOUNT: undefined } as never);
    expect((await create(call, CODE_TOKEN, CODE_SPACE)).status).toBe(201);
    const pushed = await call(req("POST", `/sync/${CODE_SPACE}/batch`, CODE_TOKEN, { ops: [op(1)] }));
    expect(pushed.status).toBe(200);
    const pulled = await call(req("GET", `/sync/${CODE_SPACE}/changes?since=0`, CODE_TOKEN));
    expect(((await pulled.json()) as SyncChanges).records).toHaveLength(1);
  });

  it("an account's space does not spend the per-IP recovery-code space quota", async () => {
    const { call } = setup();
    const headers = { "CF-Connecting-IP": "203.0.113.7" };
    for (let i = 0; i < 3; i++) {
      const res = await call(req("POST", `/sync/${String(i).repeat(32)}`, CODE_TOKEN, undefined, headers));
      expect(res.status).toBe(201);
    }
    const a = await session(call);
    const made = await call(req("POST", `/sync/${a.spaceId}`, a.sessionToken, undefined, headers));
    expect(made.status).toBe(201);
  });

  it("stamps last-seen at most once an hour, so a busy sync writes no extra row", async () => {
    const { call, env, clock } = setup();
    const a = await session(call);
    await create(call, a.sessionToken, a.spaceId);
    const storage = [...env.ACCOUNT.instances.values()][0]!.storage;
    const before = storage.rowsWritten;
    clock.now += 60_000;
    await info(call, a.sessionToken, a.spaceId);
    await info(call, a.sessionToken, a.spaceId);
    expect(storage.rowsWritten).toBe(before);
    clock.now += 2 * 60 * 60 * 1000;
    await info(call, a.sessionToken, a.spaceId);
    expect(storage.rowsWritten).toBe(before + 1);
    const list = (await (await call(req("GET", "/auth/devices", a.sessionToken))).json()) as DeviceList;
    expect(list.devices[0]!.lastSeen).toBe(clock.now);
  });
});

describe("one account object, many requests at once", () => {
  const ID = "ab".repeat(16);
  const dev = { platform: "web" as const, name: "PC" };

  it("makes one account when two first sign-ins race", async () => {
    const storage = new MemoryStorage();
    const logic = new AccountLogic(storage, SECRET);
    const [rx, ry] = await Promise.all([
      logic.open(ID, "clerk:u1", dev, 1000),
      logic.open(ID, "clerk:u1", { ...dev, name: "Phone" }, 1000),
    ]);
    const x = rx as AccountSession;
    const y = ry as AccountSession;
    expect(x).not.toBeNull();
    expect(y).not.toBeNull();
    expect(y.spaceId).toBe(x.spaceId);
    expect(y.dataKey).toBe(x.dataKey);
    expect(y.sessionToken).not.toBe(x.sessionToken);
    // Both devices are on the one account, and both reach the one space token.
    expect(((await logic.list(ID, x.sessionToken, 1000)) as DeviceList).devices).toHaveLength(2);
    const tokenX = await logic.authorizeSpace(ID, x.sessionToken, x.spaceId, 1000);
    expect(tokenX).not.toBeNull();
    expect(await logic.authorizeSpace(ID, y.sessionToken, y.spaceId, 1000)).toBe(tokenX);
    expect(((await storage.get("meta")) as { spaceId: string }).spaceId).toBe(x.spaceId);
  });

  it("keeps every identity when sign-ins link them at once", async () => {
    const logic = new AccountLogic(new MemoryStorage(), SECRET);
    await logic.open(ID, "clerk:u1", dev, 1000);
    await Promise.all(["clerk:u2", "clerk:u3", "clerk:u4"].map((id) => logic.open(ID, id, dev, 1000)));
    expect((await logic.peek())!.identities.sort()).toEqual(["clerk:u1", "clerk:u2", "clerk:u3", "clerk:u4"]);
  });
});

describe("secret rotation", () => {
  const ID = "cd".repeat(16);
  const dev = { platform: "web" as const, name: "PC" };
  const OLD = "o".repeat(40);
  const NEW = "n".repeat(40);

  it("re-seals under the new secret when the previous one is given, keeping the key and the space token", async () => {
    const storage = new MemoryStorage();
    const before = new AccountLogic(storage, OLD);
    const s = (await before.open(ID, "clerk:u1", dev, 1000)) as AccountSession;
    const spaceToken = (await before.authorizeSpace(ID, s.sessionToken, s.spaceId, 1000))!;
    const sealedBefore = JSON.stringify((await storage.get("meta")) ?? null);

    // Just the new secret: locked.
    expect(await new AccountLogic(storage, NEW).authorizeSpace(ID, s.sessionToken, s.spaceId, 1000)).toBeNull();
    expect(await new AccountLogic(storage, NEW).open(ID, "clerk:u1", dev, 1000)).toBeNull();
    // An unrelated previous secret does not help either.
    expect(await new AccountLogic(storage, NEW, "x".repeat(40)).open(ID, "clerk:u1", dev, 1000)).toBeNull();
    expect(JSON.stringify(await storage.get("meta"))).toBe(sealedBefore);

    const rotating = new AccountLogic(storage, NEW, OLD);
    expect(await rotating.authorizeSpace(ID, s.sessionToken, s.spaceId, 1000)).toBe(spaceToken);
    expect(JSON.stringify(await storage.get("meta"))).not.toBe(sealedBefore);

    // Re-sealed: the new secret alone now works, the old one does not, and the key is the same one.
    const after = new AccountLogic(storage, NEW);
    expect(await after.authorizeSpace(ID, s.sessionToken, s.spaceId, 1000)).toBe(spaceToken);
    expect(((await after.open(ID, "clerk:u1", dev, 1000)) as AccountSession).dataKey).toBe(s.dataKey);
    expect(await new AccountLogic(storage, OLD).authorizeSpace(ID, s.sessionToken, s.spaceId, 1000)).toBeNull();
  });

  it("re-seals on a sign-in too, and writes nothing extra when the current secret opens it", async () => {
    const storage = new MemoryStorage();
    const s = (await new AccountLogic(storage, OLD).open(ID, "clerk:u1", dev, 1000)) as AccountSession;
    const rotating = new AccountLogic(storage, NEW, OLD);
    expect(((await rotating.open(ID, "clerk:u1", dev, 1000)) as AccountSession).dataKey).toBe(s.dataKey);
    const written = storage.rowsWritten;
    await rotating.authorizeSpace(ID, s.sessionToken, s.spaceId, 1000);
    await rotating.open(ID, "clerk:u1", dev, 1000);
    // Only the device row of the second sign-in; no re-seal of meta.
    expect(storage.rowsWritten).toBe(written + 1);
    expect(await new AccountLogic(storage, NEW).authorizeSpace(ID, s.sessionToken, s.spaceId, 1000)).not.toBeNull();
  });

  it("the Account object reads ACCOUNT_KEY_SECRET_PREVIOUS from its env", async () => {
    const storage = new MemoryStorage();
    const s = (await new AccountLogic(storage, OLD).open(ID, "clerk:u1", dev, 1000)) as AccountSession;
    const { Account } = await import("./durable-objects.js");
    const object = new Account({ storage }, makeEnv({ ACCOUNT_KEY_SECRET: NEW, ACCOUNT_KEY_SECRET_PREVIOUS: OLD }));
    const res = await object.fetch(
      new Request("https://account/authorize", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${s.sessionToken}`,
          "X-Account-Id": ID,
          "X-Space-Id": s.spaceId,
          "X-Now": "1000",
        },
      }),
    );
    expect(res.status).toBe(200);
  });

  it("the Account object refuses everything with a secret under the minimum", async () => {
    const { Account } = await import("./durable-objects.js");
    const object = new Account({ storage: new MemoryStorage() }, makeEnv({ ACCOUNT_KEY_SECRET: "short" }));
    const res = await object.fetch(
      new Request("https://account/open", {
        method: "POST",
        headers: { "X-Account-Id": ID },
        body: JSON.stringify({ identity: "clerk:u1", device: dev }),
      }),
    );
    expect(res.status).toBe(500);
    expect((await object.fetch(new Request("https://account/devices"))).status).toBe(500);
  });
});

describe("idle device sessions", () => {
  const DAY = 24 * 60 * 60 * 1000;
  const info = (call: Call, token: string, space: string) => call(req("GET", `/sync/${space}`, token));

  it("expires 365 days after the last sync, and removes the row", async () => {
    expect(DEVICE_IDLE_EXPIRY_MS).toBe(365 * DAY);
    const { call, env, clock } = setup();
    const a = await session(call, "good:user_a", device("PC"));
    const b = await session(call, "good:user_a", device("Phone", "android"));
    await call(req("POST", `/sync/${a.spaceId}`, a.sessionToken));
    const storage = [...env.ACCOUNT.instances.values()][0]!.storage;

    // The PC syncs at day 300 (stamping last-seen); the phone never does.
    clock.now += 300 * DAY;
    expect((await info(call, a.sessionToken, a.spaceId)).status).toBe(200);
    clock.now += 364 * DAY - 300 * DAY + DAY;
    // Day 365 since sign-in: the phone has been idle a year and is out; the PC synced 65 days ago and is in.
    expect((await call(req("GET", "/auth/devices", b.sessionToken))).status).toBe(401);
    expect(storage.map.has(`d:${b.currentDeviceId}`)).toBe(false);
    expect(storage.map.has(`d:${a.currentDeviceId}`)).toBe(true);
    const list = (await (await call(req("GET", "/auth/devices", a.sessionToken))).json()) as DeviceList;
    expect(list.devices.map((d) => d.name)).toEqual(["PC"]);

    // A year past the PC's last stamp it is out too, on /sync as well.
    clock.now += 300 * DAY + DAY;
    expect((await info(call, a.sessionToken, a.spaceId)).status).toBe(404);
    expect(storage.map.has(`d:${a.currentDeviceId}`)).toBe(false);
  });

  it("is still good one day short of a year", async () => {
    const { call, clock } = setup();
    const a = await session(call);
    clock.now += 365 * DAY - 1;
    expect((await call(req("GET", "/auth/devices", a.sessionToken))).status).toBe(200);
  });

  it("drops idle devices when another device signs in", async () => {
    const { call, env, clock } = setup();
    const a = await session(call, "good:user_a", device("old"));
    clock.now += 400 * DAY;
    const b = await session(call, "good:user_a", device("new"));
    expect(b.devices.map((d) => d.name)).toEqual(["new"]);
    const storage = [...env.ACCOUNT.instances.values()][0]!.storage;
    expect(storage.map.has(`d:${a.currentDeviceId}`)).toBe(false);
  });
});

describe("DELETE /auth/devices?others=1", () => {
  it("signs every other device out and keeps this one", async () => {
    const { call, clock } = setup();
    const a = await session(call, "good:user_a", device("PC"));
    clock.now += 1000;
    const b = await session(call, "good:user_a", device("Phone", "android"));
    const c = await session(call, "good:user_a", device("Tablet", "ios"));
    const other = await session(call, "good:user_b", device("Not mine"));
    const res = await call(req("DELETE", "/auth/devices?others=1", b.sessionToken));
    expect(res.status).toBe(200);
    const list = (await res.json()) as DeviceList;
    expect(list.currentDeviceId).toBe(b.currentDeviceId);
    expect(list.devices.map((d) => d.name)).toEqual(["Phone"]);
    expect((await call(req("GET", "/auth/devices", a.sessionToken))).status).toBe(401);
    expect((await call(req("GET", "/auth/devices", c.sessionToken))).status).toBe(401);
    expect((await call(req("GET", "/auth/devices", b.sessionToken))).status).toBe(200);
    expect((await call(req("GET", "/auth/devices", other.sessionToken))).status).toBe(200);
  });

  it("needs a live session, and without others=1 the route does not exist", async () => {
    const { call } = setup();
    const a = await session(call);
    expect((await call(req("DELETE", "/auth/devices?others=1", null))).status).toBe(401);
    expect((await call(req("DELETE", "/auth/devices?others=1", CODE_TOKEN))).status).toBe(401);
    expect((await call(req("DELETE", "/auth/devices", a.sessionToken))).status).toBe(404);
    expect((await call(req("DELETE", "/auth/devices?others=0", a.sessionToken))).status).toBe(404);
    expect((await call(req("GET", "/auth/devices", a.sessionToken))).status).toBe(200);
  });
});

describe("DELETE /auth/account", () => {
  const op = (n: number) => ({ key: String(n).padStart(43, "k"), baseVersion: 0, data: "AAAA" });
  const SK = "sk_test_" + "x".repeat(30);

  /** A Clerk fake: records each call and answers with the next queued status (200 when the queue is empty). */
  function clerkFake(...statuses: number[]) {
    const calls: { url: string; method: string; auth: string | null }[] = [];
    const fake = (async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({
        url: String(input),
        method: init?.method ?? "GET",
        auth: new Headers(init?.headers).get("Authorization"),
      });
      const status = statuses.shift() ?? 200;
      return new Response(status === 200 ? JSON.stringify({ deleted: true }) : null, { status });
    }) as typeof fetch;
    return { calls, fake };
  }

  async function withSpace(call: Call, clerkToken: string, name = "PC") {
    const s = await session(call, clerkToken, device(name));
    expect((await call(req("POST", `/sync/${s.spaceId}`, s.sessionToken))).status).toBe(201);
    const pushed = await call(req("POST", `/sync/${s.spaceId}/batch`, s.sessionToken, { ops: [op(1), op(2)] }));
    expect(pushed.status).toBe(200);
    return s;
  }

  const internal = (path: string, token: string, accountId: string) =>
    new Request(`https://account${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "X-Account-Id": accountId, "X-Now": "1000000" },
    });

  const del = (call: Call, token: string | null) => call(req("DELETE", "/auth/account", token));

  it("removes the space, devices, mapping and meta, and signs every device out", async () => {
    const clerk = clerkFake();
    const { call, env } = setup({ CLERK_SECRET_KEY: SK }, clerk.fake);
    const a = await withSpace(call, "good:user_a");
    const phone = await session(call, "good:user_a", device("Phone", "android"));
    const accountStorage = env.ACCOUNT.instances.get(a.accountId)!.storage;
    const spaceStorage = env.SYNC_SPACE.instances.get(a.spaceId)!.storage;
    expect(spaceStorage.map.size).toBeGreaterThan(0);

    const res = await del(call, a.sessionToken);
    expect(res.status).toBe(200);
    expect((await res.json()) as AccountDeleted).toEqual({ deleted: true });

    expect([...spaceStorage.map.keys()]).toEqual(["retired"]);
    expect([...accountStorage.map.keys()]).toEqual(["deleted"]);
    expect([...env.ACCOUNT_DIRECTORY.instances.get("clerk:user_a")!.storage.map.keys()]).toEqual(["deleted"]);
    for (const token of [a.sessionToken, phone.sessionToken]) {
      expect((await call(req("GET", "/auth/devices", token))).status).toBe(401);
      expect((await call(req("GET", `/sync/${a.spaceId}`, token))).status).toBe(404);
      expect((await del(call, token)).status).toBe(401);
    }
  });

  it("calls Clerk's Backend API with the user id and the secret", async () => {
    const clerk = clerkFake();
    const { call } = setup({ CLERK_SECRET_KEY: SK }, clerk.fake);
    const a = await session(call, "good:user_a");
    await del(call, a.sessionToken);
    expect(clerk.calls).toEqual([
      { url: "https://api.clerk.com/v1/users/user_a", method: "DELETE", auth: `Bearer ${SK}` },
    ]);
  });

  it("counts a 404 from Clerk as deleted", async () => {
    const clerk = clerkFake(404);
    const { call, env } = setup({ CLERK_SECRET_KEY: SK }, clerk.fake);
    const a = await session(call);
    const res = await del(call, a.sessionToken);
    expect(res.status).toBe(200);
    expect((await res.json()) as AccountDeleted).toEqual({ deleted: true });
    expect([...env.ACCOUNT.instances.get(a.accountId)!.storage.map.keys()]).toEqual(["deleted"]);
  });

  it("answers 502 when Clerk fails, keeps the account, and a retry finishes", async () => {
    const clerk = clerkFake(500);
    const { call, env } = setup({ CLERK_SECRET_KEY: SK }, clerk.fake);
    const a = await withSpace(call, "good:user_a");
    const failed = await del(call, a.sessionToken);
    expect(failed.status).toBe(502);
    expect(((await failed.json()) as AccountError).reason).toBe("upstream");
    // Nothing below the Clerk step ran: the mapping and the account are still there.
    expect(env.ACCOUNT_DIRECTORY.instances.get("clerk:user_a")!.storage.map.size).toBe(1);
    expect(env.ACCOUNT.instances.get(a.accountId)!.storage.map.size).toBeGreaterThan(0);

    const retried = await del(call, a.sessionToken);
    expect(retried.status).toBe(200);
    expect(clerk.calls).toHaveLength(2);
    expect([...env.ACCOUNT.instances.get(a.accountId)!.storage.map.keys()]).toEqual(["deleted"]);
    expect([...env.ACCOUNT_DIRECTORY.instances.get("clerk:user_a")!.storage.map.keys()]).toEqual(["deleted"]);
  });

  it("answers 502 when the Clerk request itself throws", async () => {
    const { call } = setup({ CLERK_SECRET_KEY: SK }, (async () => {
      throw new Error("offline");
    }) as typeof fetch);
    const a = await session(call);
    expect((await del(call, a.sessionToken)).status).toBe(502);
  });

  it("answers 503 without a Clerk secret and touches nothing", async () => {
    const clerk = clerkFake();
    const { call, env } = setup({}, clerk.fake);
    const a = await withSpace(call, "good:user_a");
    const accountRows = env.ACCOUNT.instances.get(a.accountId)!.storage.map.size;
    const spaceRows = env.SYNC_SPACE.instances.get(a.spaceId)!.storage.map.size;
    const res = await del(call, a.sessionToken);
    expect(res.status).toBe(503);
    expect(((await res.json()) as AccountError).reason).toBe("delete-unavailable");
    expect(clerk.calls).toHaveLength(0);
    expect(env.ACCOUNT.instances.get(a.accountId)!.storage.map.size).toBe(accountRows);
    expect(env.SYNC_SPACE.instances.get(a.spaceId)!.storage.map.size).toBe(spaceRows);
    // Not even marked: the account still works.
    expect((await call(req("GET", "/auth/devices", a.sessionToken))).status).toBe(200);
  });

  it("answers 409 deleting on every route but the delete, after a Clerk failure, and a retry finishes", async () => {
    const clerk = clerkFake(502);
    const { call, env } = setup({ CLERK_SECRET_KEY: SK }, clerk.fake);
    const a = await withSpace(call, "good:user_a");
    expect((await del(call, a.sessionToken)).status).toBe(502);
    const reason = async (res: Response) => ((await res.json()) as { reason: string }).reason;
    for (const res of [
      await call(req("GET", "/auth/devices", a.sessionToken)),
      await call(req("PATCH", `/auth/devices/${a.currentDeviceId}`, a.sessionToken, { name: "x" })),
      await call(req("DELETE", "/auth/devices?others=1", a.sessionToken)),
      await call(req("DELETE", "/auth/session", a.sessionToken)),
      await call(req("GET", `/sync/${a.spaceId}`, a.sessionToken)),
    ]) {
      expect(res.status).toBe(409);
      expect(await reason(res)).toBe("deleting");
    }
    // A wrong session of the same account is still just signed out.
    const wrong = a.sessionToken.slice(0, -1) + (a.sessionToken.endsWith("A") ? "B" : "A");
    expect((await call(req("GET", "/auth/devices", wrong))).status).toBe(401);
    expect((await del(call, a.sessionToken)).status).toBe(200);
    expect([...env.ACCOUNT.instances.get(a.accountId)!.storage.map.keys()]).toEqual(["deleted"]);
  });

  it("gives back the failure a deleting account's sync reserved, so polling it blocks nobody", async () => {
    const clerk = clerkFake(502);
    const { call } = setup({ CLERK_SECRET_KEY: SK }, clerk.fake);
    const a = await withSpace(call, "good:user_a");
    expect((await del(call, a.sessionToken)).status).toBe(502);
    // More polls than SYNC_FAILURES_BEFORE_BLOCK: none counts as a failed attempt.
    for (let i = 0; i < 70; i += 1) {
      expect((await call(req("GET", `/sync/${a.spaceId}`, a.sessionToken))).status).toBe(409);
    }
    // The same network's recovery-code sync is not blocked.
    expect((await call(req("GET", `/sync/${CODE_SPACE}`, CODE_TOKEN))).status).toBe(404);
  });

  it("finishes the delete when the player signs in with Clerk after losing the session, answering 410", async () => {
    const clerk = clerkFake();
    const { call, env } = setup({ CLERK_SECRET_KEY: SK }, clerk.fake);
    const a = await withSpace(call, "good:user_a");
    await env.ACCOUNT.get(env.ACCOUNT.idFromName(a.accountId)).fetch(
      internal("/delete/begin", a.sessionToken, a.accountId),
    );
    const res = await signIn(call, "good:user_a");
    expect(res.status).toBe(410);
    expect(((await res.json()) as AccountError).reason).toBe("deleted");
    expect(clerk.calls).toHaveLength(1);
    expect([...env.ACCOUNT.instances.get(a.accountId)!.storage.map.keys()]).toEqual(["deleted"]);
    expect([...env.SYNC_SPACE.instances.get(a.spaceId)!.storage.map.keys()]).toEqual(["retired"]);
    expect([...env.ACCOUNT_DIRECTORY.instances.get("clerk:user_a")!.storage.map.keys()]).toEqual(["deleted"]);
    // The deleted Clerk user's identity stays deleted; signing up again (a new Clerk user) makes a fresh account.
    expect((await signIn(call, "good:user_a")).status).toBe(410);
    const fresh = await session(call, "good:user_a2");
    expect(fresh.accountId).not.toBe(a.accountId);
  });

  it("answers 409 deleting (not 500) when a sign-in's delete step fails, and a later one finishes", async () => {
    const clerk = clerkFake(500);
    const { call, env } = setup({ CLERK_SECRET_KEY: SK }, clerk.fake);
    const a = await session(call, "good:user_a");
    await env.ACCOUNT.get(env.ACCOUNT.idFromName(a.accountId)).fetch(
      internal("/delete/begin", a.sessionToken, a.accountId),
    );
    const failed = await signIn(call, "good:user_a");
    expect(failed.status).toBe(409);
    expect(((await failed.json()) as AccountError).reason).toBe("deleting");
    expect(env.ACCOUNT.instances.get(a.accountId)!.storage.map.size).toBeGreaterThan(0);
    expect((await signIn(call, "good:user_a")).status).toBe(410);
    expect([...env.ACCOUNT.instances.get(a.accountId)!.storage.map.keys()]).toEqual(["deleted"]);
  });

  it("counts two deletes at once as two successes", async () => {
    const clerk = clerkFake();
    const { call, env } = setup({ CLERK_SECRET_KEY: SK }, clerk.fake);
    const a = await withSpace(call, "good:user_a");
    const [x, y] = await Promise.all([del(call, a.sessionToken), del(call, a.sessionToken)]);
    expect([x.status, y.status]).toEqual([200, 200]);
    expect([...env.ACCOUNT.instances.get(a.accountId)!.storage.map.keys()]).toEqual(["deleted"]);
  });

  it("lets the account's alarm finish an abandoned delete, and set again when it fails", async () => {
    const clerk = clerkFake(500);
    const { call, env } = setup({ CLERK_SECRET_KEY: SK }, clerk.fake);
    const a = await withSpace(call, "good:user_a");
    const entry = env.ACCOUNT.instances.get(a.accountId)!;
    await env.ACCOUNT.get(env.ACCOUNT.idFromName(a.accountId)).fetch(
      internal("/delete/begin", a.sessionToken, a.accountId),
    );
    expect(entry.storage.alarm).toBe(1_000_000 + 60 * 60 * 1000);
    // The alarm's own fetch is the global one: fake it for the two runs.
    const real = globalThis.fetch;
    let status = 500;
    globalThis.fetch = (async () => new Response(null, { status })) as typeof fetch;
    try {
      await entry.object.alarm();
      expect(entry.storage.map.size).toBeGreaterThan(0);
      expect(entry.storage.alarm).not.toBeNull();
      status = 200;
      await entry.object.alarm();
    } finally {
      globalThis.fetch = real;
    }
    expect([...entry.storage.map.keys()]).toEqual(["deleted"]);
    expect(entry.storage.alarm).toBeNull();
    expect([...env.SYNC_SPACE.instances.get(a.spaceId)!.storage.map.keys()]).toEqual(["retired"]);
    expect([...env.ACCOUNT_DIRECTORY.instances.get("clerk:user_a")!.storage.map.keys()]).toEqual(["deleted"]);
  });

  it("lets a crash after the deleting mark be retried to the end", async () => {
    const clerk = clerkFake();
    const { call, env } = setup({ CLERK_SECRET_KEY: SK }, clerk.fake);
    const a = await withSpace(call, "good:user_a");
    const other = await session(call, "good:user_a", device("Phone", "android"));
    // The mark alone, as if the Worker died right after step one.
    const marked = await env.ACCOUNT.get(env.ACCOUNT.idFromName(a.accountId)).fetch(
      internal("/delete/begin", a.sessionToken, a.accountId),
    );
    expect(marked.status).toBe(200);
    // A deleting account accepts only the delete route: sync, device routes and sign-in are refused.
    expect((await call(req("GET", `/sync/${a.spaceId}`, other.sessionToken))).status).toBe(409);
    expect((await call(req("GET", "/auth/devices", other.sessionToken))).status).toBe(409);
    // The finish step cannot run for an account that is not deleting.
    const b = await session(call, "good:user_b");
    const early = await env.ACCOUNT.get(env.ACCOUNT.idFromName(b.accountId)).fetch(
      internal("/delete/finish", b.sessionToken, b.accountId),
    );
    expect(early.status).toBe(401);

    const res = await del(call, other.sessionToken);
    expect(res.status).toBe(200);
    expect([...env.ACCOUNT.instances.get(a.accountId)!.storage.map.keys()]).toEqual(["deleted"]);
    expect([...env.SYNC_SPACE.instances.get(a.spaceId)!.storage.map.keys()]).toEqual(["retired"]);
    expect((await call(req("GET", "/auth/devices", b.sessionToken))).status).toBe(200);
  });

  it("leaves another account alone", async () => {
    const { call } = setup({ CLERK_SECRET_KEY: SK });
    const a = await withSpace(call, "good:user_a");
    const b = await withSpace(call, "good:user_b");
    expect((await del(call, a.sessionToken)).status).toBe(200);
    expect((await call(req("GET", "/auth/devices", b.sessionToken))).status).toBe(200);
    const pulled = await call(req("GET", `/sync/${b.spaceId}/changes?since=0`, b.sessionToken));
    expect(((await pulled.json()) as SyncChanges).records).toHaveLength(2);
    // And a's session cannot delete b.
    expect((await del(call, a.sessionToken)).status).toBe(401);
  });

  it("refuses a Clerk token of the deleted user (410), and a new Clerk user gets a fresh account", async () => {
    const { call } = setup({ CLERK_SECRET_KEY: SK });
    const a = await withSpace(call, "good:user_a");
    await del(call, a.sessionToken);
    const stale = await signIn(call, "good:user_a");
    expect(stale.status).toBe(410);
    expect(((await stale.json()) as AccountError).reason).toBe("deleted");
    const again = await session(call, "good:user_b");
    expect(again.accountId).not.toBe(a.accountId);
    expect(again.spaceId).not.toBe(a.spaceId);
    expect(again.devices).toHaveLength(1);
  });

  it("keeps a deleted account deleted when a sign-in that resolved it before the delete opens it after", async () => {
    const { call, env } = setup({ CLERK_SECRET_KEY: SK });
    const a = await withSpace(call, "good:user_a");
    // A sign-in paused between the directory's /resolve (which answered a.accountId) and the account's /open.
    const account = env.ACCOUNT.get(env.ACCOUNT.idFromName(a.accountId));
    expect((await del(call, a.sessionToken)).status).toBe(200);
    const late = await account.fetch(
      new Request("https://account/open", {
        method: "POST",
        headers: { "X-Account-Id": a.accountId, "X-Now": "1000000" },
        body: JSON.stringify({ identity: "clerk:user_a", device: device() }),
      }),
    );
    expect(late.status).toBe(410);
    expect([...env.ACCOUNT.instances.get(a.accountId)!.storage.map.keys()]).toEqual(["deleted"]);
  });

  it("keeps the space wiped when syncs authorized before the delete arrive after it", async () => {
    const { call, env } = setup({ CLERK_SECRET_KEY: SK });
    const a = await withSpace(call, "good:user_a");
    // Two requests that already got the space's token from /authorize, delayed past the whole delete.
    const authorized = await env.ACCOUNT.get(env.ACCOUNT.idFromName(a.accountId)).fetch(
      new Request("https://account/authorize", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${a.sessionToken}`,
          "X-Account-Id": a.accountId,
          "X-Space-Id": a.spaceId,
          "X-Now": "1000000",
        },
      }),
    );
    const { spaceToken } = (await authorized.json()) as { spaceToken: string };
    expect((await del(call, a.sessionToken)).status).toBe(200);
    const space = env.SYNC_SPACE.get(env.SYNC_SPACE.idFromName(a.spaceId));
    const internal = (path: string, body?: string) =>
      space.fetch(
        new Request(`https://space${path}`, {
          method: "POST",
          headers: { Authorization: `Bearer ${spaceToken}`, "X-Now": "1000000" },
          ...(body === undefined ? {} : { body }),
        }),
      );
    expect((await internal("/create")).status).toBe(404);
    expect((await internal("/batch", JSON.stringify({ ops: [op(3)] }))).status).toBe(404);
    expect([...env.SYNC_SPACE.instances.get(a.spaceId)!.storage.map.keys()]).toEqual(["retired"]);
  });

  it("needs a live device session", async () => {
    const clerk = clerkFake();
    const { call, env } = setup({ CLERK_SECRET_KEY: SK }, clerk.fake);
    const a = await session(call);
    expect((await del(call, null)).status).toBe(401);
    expect((await del(call, CODE_TOKEN)).status).toBe(401);
    expect((await del(call, a.sessionToken.slice(0, -1) + (a.sessionToken.endsWith("A") ? "B" : "A"))).status).toBe(
      401,
    );
    expect(clerk.calls).toHaveLength(0);
    expect(env.ACCOUNT.instances.get(a.accountId)!.storage.map.size).toBeGreaterThan(0);
    // Only DELETE is a route.
    expect((await call(req("GET", "/auth/account", a.sessionToken))).status).toBe(404);
  });

  it("is off (503) when accounts are off", async () => {
    const { call } = setup({ ACCOUNTS_ENABLED: "false" });
    expect((await del(call, "x")).status).toBe(503);
  });
});
