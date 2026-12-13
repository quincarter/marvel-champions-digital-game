import { describe, expect, it } from "vitest";
import { APP_GRANT_TTL_MS, MAX_WRONG_GRANT_CODES } from "./app-grant.js";
import { appChallengeOf, type AccountSession, type AppGrantIssued } from "./account-protocol.js";
import { handleRequest, type HandlerDeps } from "./handler.js";
import { makeEnv } from "./test-support.js";

/** An installed app signing in through the website (issue #1482), over the real routes. */
const APP_ORIGIN = "http://tauri.localhost";
const VERIFIER = "v".repeat(43);
const device = { platform: "windows", name: "App on Windows" };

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
    verifyClerkToken: async (token) => {
      const user = /^good:(\w+)$/.exec(token)?.[1];
      return user ? { ok: true, userId: user, sessionId: "sess_1" } : { ok: false, reason: "bad-signature" };
    },
  };
  const post = (path: string, body: unknown) =>
    handleRequest(new Request(`https://sync.test${path}`, { method: "POST", body: JSON.stringify(body) }), env, deps);
  const grantFor = async (verifier = VERIFIER, clerkToken = "good:user_a") => {
    const res = await post("/auth/app-grant", { clerkToken, challenge: await appChallengeOf(verifier) });
    expect(res.status).toBe(200);
    return (await res.json()) as AppGrantIssued;
  };
  const redeem = (code: string, verifier = VERIFIER) => post("/auth/session", { grant: { verifier, code }, device });
  return { clock, env, post, grantFor, redeem };
}

const reasonOf = async (res: Response) => ((await res.json()) as { reason: string }).reason;

describe("signing an installed app in through the website", () => {
  it("gives the app a session on the same account a web sign-in of that player gets", async () => {
    const { env, post, grantFor, redeem } = setup();
    const web = (await (
      await post("/auth/session", { clerkToken: "good:user_a", device: { platform: "web", name: "Chrome" } })
    ).json()) as AccountSession;

    const grant = await grantFor();
    expect(grant.code).toMatch(/^[2-9A-HJKMNP-Z]{8}$/);
    const res = await redeem(grant.code);
    expect(res.status).toBe(201);
    const app = (await res.json()) as AccountSession;
    expect(app.accountId).toBe(web.accountId);
    expect(app.dataKey).toBe(web.dataKey);
    expect(app.sessionToken).not.toBe(web.sessionToken);
    expect(app.devices.map((one) => one.name).sort()).toEqual(["App on Windows", "Chrome"]);
    expect(env.ACCOUNT.instances.size).toBe(1);
  });

  it("makes no account until the app redeems the code", async () => {
    const { env, grantFor } = setup();
    await grantFor();
    expect(env.ACCOUNT.instances.size).toBe(0);
    expect(env.ACCOUNT_DIRECTORY.instances.size).toBe(0);
  });

  it("takes the code as a player types it", async () => {
    const { grantFor, redeem } = setup();
    const { code } = await grantFor();
    expect((await redeem(` ${code.slice(0, 4).toLowerCase()}-${code.slice(4).toLowerCase()} `)).status).toBe(201);
  });

  it("works once, also when two requests race", async () => {
    const { grantFor, redeem } = setup();
    const { code } = await grantFor();
    const answers = await Promise.all([redeem(code), redeem(code)]);
    expect(answers.map((res) => res.status).sort()).toEqual([201, 401]);
    expect((await redeem(code)).status).toBe(401);
  });

  it("refuses the code without the verifier of the app that asked", async () => {
    const { env, grantFor, redeem } = setup();
    const { code } = await grantFor();
    const res = await redeem(code, "x".repeat(43));
    expect(res.status).toBe(401);
    expect(await reasonOf(res)).toBe("unauthorized");
    expect(env.ACCOUNT.instances.size).toBe(0);
    // The stranger's try used nothing up: the app itself still gets in.
    expect((await redeem(code)).status).toBe(201);
  });

  it("drops the grant after a few wrong codes, the right one included", async () => {
    const { grantFor, redeem } = setup();
    const { code } = await grantFor();
    const wrong = code === "22222222" ? "33333333" : "22222222";
    for (let i = 0; i < MAX_WRONG_GRANT_CODES; i++) expect((await redeem(wrong)).status).toBe(401);
    expect((await redeem(code)).status).toBe(401);
  });

  it.each(["answers an error", "throws"])("gives the code back when opening the account %s", async (how) => {
    const { clock, env, grantFor, redeem } = setup();
    const { code } = await grantFor();
    const directory = env.ACCOUNT_DIRECTORY.get.bind(env.ACCOUNT_DIRECTORY);
    env.ACCOUNT_DIRECTORY.get = () => ({
      fetch: async () => {
        if (how === "throws") throw new Error("object reset");
        return new Response(null, { status: 500 });
      },
    });
    expect((await redeem(code)).status).toBe(500);
    env.ACCOUNT_DIRECTORY.get = directory;
    // Still one use, and still only for the time it had left.
    clock.now += APP_GRANT_TTL_MS - 1;
    expect((await redeem(code)).status).toBe(201);
    expect((await redeem(code)).status).toBe(401);
  });

  it("gives a code back only for the time it had left", async () => {
    const { clock, env, grantFor, redeem } = setup();
    clock.now += 1;
    const { code } = await grantFor();
    const directory = env.ACCOUNT_DIRECTORY.get.bind(env.ACCOUNT_DIRECTORY);
    env.ACCOUNT_DIRECTORY.get = () => ({ fetch: async () => new Response(null, { status: 500 }) });
    clock.now += APP_GRANT_TTL_MS - 1;
    expect((await redeem(code)).status).toBe(500);
    env.ACCOUNT_DIRECTORY.get = directory;
    clock.now += 1;
    expect((await redeem(code)).status).toBe(401);
  });

  it("expires", async () => {
    const { clock, grantFor, redeem } = setup();
    const { code, expiresAt } = await grantFor();
    expect(expiresAt).toBe(clock.now + APP_GRANT_TTL_MS);
    clock.now = expiresAt;
    expect((await redeem(code)).status).toBe(401);
  });

  it("replaces the code when the player signs in again for the same app", async () => {
    const { grantFor, redeem } = setup();
    const first = await grantFor(VERIFIER, "good:user_a");
    const second = await grantFor(VERIFIER, "good:user_b");
    expect((await redeem(first.code)).status).toBe(401);
    expect((await redeem(second.code)).status).toBe(201);
  });

  it("refuses a bad Clerk token and stores no grant", async () => {
    const { env, post } = setup();
    const res = await post("/auth/app-grant", { clerkToken: "forged", challenge: await appChallengeOf(VERIFIER) });
    expect(res.status).toBe(401);
    expect(env.APP_GRANT.instances.size).toBe(0);
  });

  it("counts one sign-in against the day's allowance, not two", async () => {
    const { grantFor, post, redeem } = setup();
    for (let i = 0; i < 30; i++) expect((await redeem((await grantFor()).code)).status).toBe(201);
    const res = await post("/auth/app-grant", {
      clerkToken: "good:user_a",
      challenge: await appChallengeOf(VERIFIER),
    });
    expect(await reasonOf(res)).toBe("rate-limited");
  });

  it.each([
    ["a challenge that is not one", "/auth/app-grant", { clerkToken: "good:user_a", challenge: "short" }],
    ["no Clerk token", "/auth/app-grant", { challenge: "c".repeat(43) }],
    ["a verifier that is not one", "/auth/session", { grant: { verifier: "short", code: "22222222" }, device }],
    ["a code that can't be one", "/auth/session", { grant: { verifier: VERIFIER, code: "O0O0" }, device }],
    ["a grant that is not an object", "/auth/session", { grant: "22222222", device }],
    [
      "both proofs at once",
      "/auth/session",
      { clerkToken: "good:user_a", grant: { verifier: VERIFIER, code: "22222222" }, device },
    ],
  ])("refuses %s", async (_name, path, body) => {
    const { env, post } = setup();
    const res = await post(path, body);
    expect(res.status).toBe(400);
    expect(env.APP_GRANT.instances.size).toBe(0);
  });

  it("is off with accounts", async () => {
    const { post } = setup({ ACCOUNTS_ENABLED: "false" });
    const res = await post("/auth/app-grant", { clerkToken: "good:user_a", challenge: "c".repeat(43) });
    expect(res.status).toBe(503);
  });

  it("lets the desktop and phone apps' own origins redeem", async () => {
    const { env, grantFor } = setup({ ALLOWED_ORIGINS: APP_ORIGIN });
    const { code } = await grantFor();
    const res = await handleRequest(
      new Request("https://sync.test/auth/session", {
        method: "POST",
        headers: { Origin: APP_ORIGIN },
        body: JSON.stringify({ grant: { verifier: VERIFIER, code }, device }),
      }),
      env,
      {
        now: () => 1_000_000,
        randomBytes: (n) => new Uint8Array(n),
        fetch: async () => new Response(null),
      },
    );
    expect(res.status).toBe(201);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(APP_ORIGIN);
  });
});
