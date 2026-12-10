import { describe, expect, it } from "vitest";
import type { ClerkTokenResult, VerifyClerkTokenOptions } from "./clerk-token.js";
import { openDataKey, fromBase64 } from "./account-crypto.js";
import type { AccountError, AccountSession, DeviceList } from "./account-protocol.js";
import { handleRequest, type HandlerDeps } from "./handler.js";
import type { SpaceInfo, SyncBatchResult, SyncChanges } from "./sync-protocol.js";
import { makeEnv, type TestEnv } from "./test-support.js";

const ORIGIN = "https://marvel-champions-digital-game.netlify.app";
const SECRET = "s".repeat(40);
const ISSUER = "https://clerk.example.test";
const CODE_TOKEN = "T".repeat(43);
const CODE_SPACE = "c0".repeat(16);

interface Seen {
  token: string;
  options: VerifyClerkTokenOptions;
}

function setup(overrides: Parameters<typeof makeEnv>[0] = {}) {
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
    fetch: async () => Response.json({ success: true }),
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
    const meta = rows.get("meta") as { key: { iv: string; ct: string }; accountId: string };
    expect(JSON.stringify(meta)).not.toContain(s.dataKey);
    expect(meta.key.ct).not.toBe(s.dataKey);
    const opened = await openDataKey(SECRET, s.accountId, meta.key);
    expect(opened).not.toBeNull();
    expect(btoa(String.fromCharCode(...opened!))).toBe(s.dataKey);
    // Neither another secret nor another account id opens it.
    expect(await openDataKey("t".repeat(40), s.accountId, meta.key)).toBeNull();
    expect(await openDataKey(SECRET, "f".repeat(32), meta.key)).toBeNull();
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

  it("does not take a recovery-code token for the account's space, nor the space token from the outside", async () => {
    const { call, env } = setup();
    const a = await session(call);
    await create(call, a.sessionToken, a.spaceId);
    expect((await info(call, CODE_TOKEN, a.spaceId)).status).toBe(404);
    // The space's own token is derived and never stored: the space row holds only its hash.
    const space = env.SYNC_SPACE.instances.get(a.spaceId)!.storage.map;
    expect(JSON.stringify([...space])).not.toContain(a.sessionToken);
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
