import { describe, expect, it } from "vitest";
import type { AccountSession } from "./account-protocol.js";
import { handleRequest, type HandlerDeps } from "./handler.js";
import {
  LISTING_SERVER_ID,
  listPassPath,
  meetsWhoCanJoin,
  readServerPass,
  SERVER_PASS_CLOCK_SLACK_MS,
  SERVER_PASS_KEY_PATH,
  SERVER_PASS_TTL_MS,
  serverPassKey,
  serverPassPath,
  type ServerPass,
} from "./server-pass-protocol.js";
import { makeEnv } from "./test-support.js";

const SPACE = "a1".repeat(16);
const TOKEN = "T".repeat(43);
const SERVER = "5e".repeat(16);
const OTHER_SERVER = "0f".repeat(16);

function setup(overrides: Parameters<typeof makeEnv>[0] = {}) {
  const clock = { now: 1_000_000 };
  const env = makeEnv({
    ACCOUNTS_ENABLED: "true",
    ACCOUNT_KEY_SECRET: "s".repeat(40),
    CLERK_ISSUER: "https://clerk.example.test",
    CLERK_AUTHORIZED_PARTIES: "https://game.example.test",
    ...overrides,
  });
  const deps: HandlerDeps = {
    now: () => clock.now,
    randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n)),
    fetch: async () => Response.json({ success: true }),
    verifyClerkToken: async () => ({ ok: true, userId: "user_a", sessionId: "sess_1" }),
  };
  const call = (method: string, path: string, token: string | null, body?: unknown) =>
    handleRequest(
      new Request(`https://sync.test${path}`, {
        method,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
      env,
      deps,
    );
  const ask = (token: string | null = TOKEN, server: unknown = SERVER, space = SPACE) =>
    call("POST", serverPassPath(space), token, { server });
  const read = async (answer: Response, server = SERVER) => {
    const key = await serverPassKey(await (await call("GET", SERVER_PASS_KEY_PATH, null)).json());
    return readServerPass(((await answer.json()) as ServerPass).pass, { key: key!, server, now: clock.now });
  };
  return { clock, env, call, ask, read, createSpace: () => call("POST", `/sync/${SPACE}`, TOKEN) };
}

describe("a pass to a room server", () => {
  it("says a recovery code's player has a code, under an id that is the server's own", async () => {
    const { ask, read, createSpace, clock } = setup();
    await createSpace();
    const answer = await ask();
    expect(answer.status).toBe(200);
    expect(answer.headers.get("Cache-Control")).toBe("no-store");
    const first = await read(answer);
    expect(first).toMatchObject({ server: SERVER, via: "code", expiresAt: clock.now + SERVER_PASS_TTL_MS });
    const again = await read(await ask());
    expect(again!.player).toBe(first!.player);
    expect(again!.id).not.toBe(first!.id);
    const elsewhere = await read(await ask(TOKEN, OTHER_SERVER), OTHER_SERVER);
    expect(elsewhere!.player).not.toBe(first!.player);
    // Nothing in it leads back to the player's saves.
    expect(JSON.stringify(first)).not.toContain(SPACE);
  });

  it("says an account's player has an account", async () => {
    const { call, ask, read } = setup();
    const device = { platform: "web", name: "Browser" };
    const signedIn = await call("POST", "/auth/session", null, { clerkToken: "good", device });
    const { sessionToken, spaceId } = (await signedIn.json()) as AccountSession;
    await call("POST", `/sync/${spaceId}`, sessionToken);
    expect(await read(await ask(sessionToken, SERVER, spaceId))).toMatchObject({ via: "account" });
    // Not for another space than its own.
    expect((await ask(sessionToken)).status).toBe(404);
  });

  it("is refused to whoever may not use the space, and counts as a failed try", async () => {
    const { ask, createSpace, env } = setup();
    expect((await ask()).status).toBe(404);
    await createSpace();
    expect((await ask("U".repeat(43))).status).toBe(404);
    expect((await ask(null)).status).toBe(404);
    expect(env.RATE_LIMITER.instances.get("ip:unknown")!.storage.map.get("state")).toMatchObject({
      syncFailures: [{ s: SPACE }, { s: SPACE }, { s: SPACE }],
    });
  });

  it("is only made for a server's id, and asking wrongly is no failed try", async () => {
    const { ask, createSpace } = setup();
    await createSpace();
    for (const server of [null, "x", SERVER.toUpperCase(), { a: 1 }]) {
      for (let n = 0; n < 3; n++) expect((await ask(TOKEN, server)).status).toBe(400);
    }
    expect((await ask()).status).toBe(200);
  });

  it("is off without the secret or with sync off", async () => {
    for (const off of [{ ACCOUNT_KEY_SECRET: "short" }, { SYNC_ENABLED: "false" }]) {
      const { ask, call } = setup(off);
      expect((await ask()).status).toBe(503);
      expect((await call("GET", SERVER_PASS_KEY_PATH, null)).status).toBe(503);
    }
  });

  it("keeps its key from one call to the next, and has another with another secret", async () => {
    const keyOf = async ({ call }: ReturnType<typeof setup>) =>
      ((await (await call("GET", SERVER_PASS_KEY_PATH, null)).json()) as { key: string }).key;
    const key = await keyOf(setup());
    expect(key).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await keyOf(setup())).toBe(key);
    expect(await keyOf(setup({ ACCOUNT_KEY_SECRET: "t".repeat(40) }))).not.toBe(key);
  });
});

describe("a pass to list a room in Live now (#1598)", () => {
  const signIn = async (ctx: ReturnType<typeof setup>) => {
    const device = { platform: "web", name: "Browser" };
    const signedIn = await ctx.call("POST", "/auth/session", null, { clerkToken: "good", device });
    const { sessionToken, spaceId } = (await signedIn.json()) as AccountSession;
    await ctx.call("POST", `/sync/${spaceId}`, sessionToken);
    return { sessionToken, spaceId };
  };

  it("is never made by the generic route, whoever asks, and that is no failed try", async () => {
    const ctx = setup();
    await ctx.createSpace();
    const { sessionToken, spaceId } = await signIn(ctx);
    for (let n = 0; n < 3; n++) {
      expect((await ctx.ask(TOKEN, LISTING_SERVER_ID)).status).toBe(400);
      expect((await ctx.ask(sessionToken, LISTING_SERVER_ID, spaceId)).status).toBe(400);
    }
    expect((await ctx.ask()).status).toBe(200);
  });

  it("is made for an account, for the listing id, and says so", async () => {
    const ctx = setup();
    const { sessionToken, spaceId } = await signIn(ctx);
    const answer = await ctx.call("POST", listPassPath(spaceId), sessionToken);
    expect(answer.status).toBe(200);
    expect(answer.headers.get("Cache-Control")).toBe("no-store");
    expect(await ctx.read(answer, LISTING_SERVER_ID)).toMatchObject({ server: LISTING_SERVER_ID, via: "account" });
    // A body that names a server changes nothing: the pass is for the listing id only.
    const named = await ctx.call("POST", listPassPath(spaceId), sessionToken, { server: SERVER });
    expect(await ctx.read(named, LISTING_SERVER_ID)).toMatchObject({ server: LISTING_SERVER_ID });
  });

  it("is refused to a recovery code (and counts for nothing), and to whoever may not use the space", async () => {
    const ctx = setup();
    await ctx.createSpace();
    for (let n = 0; n < 3; n++) {
      expect((await ctx.call("POST", listPassPath(SPACE), TOKEN)).status).toBe(400);
    }
    expect((await ctx.ask()).status).toBe(200);
    const { sessionToken } = await signIn(ctx);
    expect((await ctx.call("POST", listPassPath(SPACE), sessionToken)).status).toBe(404);
    expect((await ctx.call("POST", listPassPath(SPACE), null)).status).toBe(404);
  });

  it("is off without the secret", async () => {
    const ctx = setup({ ACCOUNT_KEY_SECRET: "short" });
    expect((await ctx.call("POST", listPassPath(SPACE), TOKEN)).status).toBe(503);
  });
});

describe("reading a pass", () => {
  it("takes it for its own server only, unchanged, and until it runs out", async () => {
    const { ask, createSpace, call, clock } = setup();
    await createSpace();
    const { pass } = (await (await ask()).json()) as ServerPass;
    const key = (await serverPassKey(await (await call("GET", SERVER_PASS_KEY_PATH, null)).json()))!;
    const { now } = clock;
    expect(await readServerPass(pass, { key, server: SERVER, now })).not.toBeNull();
    expect(await readServerPass(pass, { key, server: OTHER_SERVER, now })).toBeNull();
    const over = now + SERVER_PASS_TTL_MS + SERVER_PASS_CLOCK_SLACK_MS;
    expect(await readServerPass(pass, { key, server: SERVER, now: over - 1 })).not.toBeNull();
    expect(await readServerPass(pass, { key, server: SERVER, now: over })).toBeNull();

    const [prefix, body, signature] = pass.split(".") as [string, string, string];
    const raised = btoa(atob(body).replace('"via":"code"', '"via":"account"')).replace(/=+$/, "");
    expect(raised).not.toBe(body);
    const bad = [
      `${prefix}.${raised}.${signature}`,
      `${prefix}.${body}`,
      `${pass}.x`,
      `${prefix}.${body}.!`,
      "",
      "a.b.c",
    ];
    for (const each of bad) expect(await readServerPass(each, { key, server: SERVER, now })).toBeNull();

    const other = setup({ ACCOUNT_KEY_SECRET: "t".repeat(40) });
    const otherKey = (await serverPassKey(await (await other.call("GET", SERVER_PASS_KEY_PATH, null)).json()))!;
    expect(await readServerPass(pass, { key: otherKey, server: SERVER, now })).toBeNull();
  });

  it("knows no key in something else", async () => {
    for (const value of [null, {}, { key: 1 }, { key: "short" }, { key: "!" }])
      expect(await serverPassKey(value)).toBeNull();
  });
});

it("takes an account where a recovery code is asked for, not the other way round", () => {
  expect(meetsWhoCanJoin(null, "name")).toBe(true);
  expect(meetsWhoCanJoin(null, "code")).toBe(false);
  expect(meetsWhoCanJoin("code", "code")).toBe(true);
  expect(meetsWhoCanJoin("account", "code")).toBe(true);
  expect(meetsWhoCanJoin("code", "account")).toBe(false);
  expect(meetsWhoCanJoin("account", "account")).toBe(true);
});
