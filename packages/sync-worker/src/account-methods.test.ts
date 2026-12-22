import { afterEach, describe, expect, it, vi } from "vitest";
import type { ClerkTokenResult } from "./clerk-token.js";
import {
  isMethodId,
  type AccountError,
  type AccountMethod,
  type AccountMethodList,
  type AccountSession,
} from "./account-protocol.js";
import { Account } from "./durable-objects.js";
import { handleRequest, type HandlerDeps } from "./handler.js";
import { makeEnv, type TestEnv } from "./test-support.js";

const SK = "sk_test_" + "x".repeat(30);

interface FakeExternal {
  id: string;
  external_account_id?: string;
  provider: string;
  identification_id?: string;
  email_address?: string;
  username?: string;
  verification: { status: string } | null;
}
interface FakeEmail {
  id: string;
  email_address: string;
  verification: { status: string } | null;
  linked_to?: unknown;
}
interface FakeUser {
  external_accounts: FakeExternal[];
  email_addresses: FakeEmail[];
}

const verified = { status: "verified" };
const google = (extra: Partial<FakeExternal> = {}): FakeExternal => ({
  id: "idn_google1",
  external_account_id: "eac_google1",
  provider: "oauth_google",
  email_address: "a@gmail.test",
  verification: verified,
  ...extra,
});
const discord = (extra: Partial<FakeExternal> = {}): FakeExternal => ({
  id: "eac_discord1",
  provider: "discord",
  email_address: "",
  username: "spidey",
  verification: verified,
  ...extra,
});
const email = (id: string, address: string, extra: Partial<FakeEmail> = {}): FakeEmail => ({
  id,
  email_address: address,
  verification: verified,
  linked_to: [],
  ...extra,
});
/** The email Google brought with it. */
const googleEmail = email("idn_gmail", "a@gmail.test", { linked_to: [{ type: "oauth_google", id: "idn_google1" }] });

/** Clerk's Backend API over a map of users. `deleteStatus` and `getStatus` force an answer. */
function clerkFake(users: Record<string, FakeUser>) {
  const calls: { method: string; path: string; auth: string | null }[] = [];
  const force: {
    deleteStatus?: number;
    getStatus?: number;
    body?: string;
    getThrows?: boolean;
    afterDelete?: number;
    /** The next delete's answer is lost (or a 5xx), and it lands only when `land()` is called. */
    lost?: "throw" | number;
    /** External account ids Clerk's delete does not know. */
    unknownIds?: string[];
  } = {};
  const later: (() => void)[] = [];
  let deletes = 0;
  const fake = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    calls.push({ method, path: url.pathname, auth: new Headers(init?.headers).get("Authorization") });
    await new Promise((resolve) => setTimeout(resolve, 1));
    if (method === "GET") {
      if (force.getThrows) throw new Error("offline");
      if (force.getStatus) return new Response("secret detail", { status: force.getStatus });
      if (deletes > 0 && force.afterDelete) return new Response(null, { status: force.afterDelete });
      if (force.body !== undefined) return new Response(force.body);
      const user = users[/^\/v1\/users\/([^/]+)$/.exec(url.pathname)?.[1] ?? ""];
      return user ? Response.json(user) : new Response(null, { status: 404 });
    }
    if (force.deleteStatus) return new Response("{}", { status: force.deleteStatus });
    if (force.lost !== undefined) {
      const lost = force.lost;
      delete force.lost;
      later.push(() => apply(url.pathname));
      if (lost === "throw") throw new Error("timed out");
      return new Response(null, { status: lost });
    }
    if (force.unknownIds?.some((id) => url.pathname.endsWith(`/${id}`))) return new Response(null, { status: 404 });
    deletes += 1;
    apply(url.pathname);
    return Response.json({ deleted: true });
  }) as typeof fetch;
  function apply(pathname: string): void {
    const external = /^\/v1\/users\/([^/]+)\/external_accounts\/([^/]+)$/.exec(pathname);
    if (external) {
      const user = users[external[1]!]!;
      user.external_accounts = user.external_accounts.filter(
        (a) => a.external_account_id !== external[2] && a.id !== external[2],
      );
    }
    const address = /^\/v1\/email_addresses\/([^/]+)$/.exec(pathname)?.[1];
    if (address) {
      for (const user of Object.values(users))
        user.email_addresses = user.email_addresses.filter((e) => e.id !== address);
    }
  }
  const deleted = () => calls.filter((c) => c.method === "DELETE").map((c) => c.path);
  const land = () => later.splice(0).forEach((run) => run());
  return { calls, force, fake, users, deleted, land };
}

function setup(users: Record<string, FakeUser>, overrides: Parameters<typeof makeEnv>[0] = {}) {
  const clerk = clerkFake(users);
  // The Account object calls the global fetch, as the deployed one does.
  vi.stubGlobal("fetch", clerk.fake);
  const env = makeEnv({
    ACCOUNTS_ENABLED: "true",
    ACCOUNT_KEY_SECRET: "s".repeat(40),
    CLERK_ISSUER: "https://clerk.example.test",
    CLERK_AUTHORIZED_PARTIES: "https://game.example.test",
    CLERK_SECRET_KEY: SK,
    ...overrides,
  });
  const clock = { now: 1_000_000 };
  const deps: HandlerDeps = {
    now: () => clock.now,
    randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n)),
    fetch: clerk.fake,
    verifyClerkToken: async (token): Promise<ClerkTokenResult> => {
      const user = /^good:(\w+)$/.exec(token)?.[1];
      return user ? { ok: true, userId: user, sessionId: "sess_1" } : { ok: false, reason: "bad-signature" };
    },
  };
  const call = (request: Request, e: TestEnv = env) => handleRequest(request, e, deps);
  return { clerk, env, call, clock };
}
type Call = ReturnType<typeof setup>["call"];

const req = (method: string, path: string, token: string | null, body?: unknown, headers = {}) =>
  new Request(`https://sync.test${path}`, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

async function session(call: Call, user = "user_a"): Promise<AccountSession> {
  const res = await call(
    req("POST", "/auth/session", null, { clerkToken: `good:${user}`, device: { platform: "web", name: "PC" } }),
  );
  expect(res.status).toBe(201);
  return (await res.json()) as AccountSession;
}

const list = async (call: Call, token: string): Promise<AccountMethod[]> => {
  const res = await call(req("GET", "/auth/methods", token));
  expect(res.status).toBe(200);
  return [...((await res.json()) as AccountMethodList).methods];
};
const remove = (call: Call, token: string | null, id: string) => call(req("DELETE", `/auth/methods/${id}`, token));
const reasonOf = async (res: Response) => [res.status, ((await res.json()) as AccountError).reason];
const removableIds = (methods: AccountMethod[]) => methods.filter((m) => m.removable).map((m) => m.id);

const user = (external: FakeExternal[], emails: FakeEmail[] = []): FakeUser => ({
  external_accounts: external,
  email_addresses: emails,
});

afterEach(() => vi.unstubAllGlobals());

describe("GET /auth/methods", () => {
  it("lists the verified methods with kind, label and the id to delete by", async () => {
    const { call, clerk } = setup({
      user_a: user(
        [google(), discord(), discord({ id: "eac_hub", provider: "oauth_github", username: "" })],
        [
          googleEmail,
          email("idn_own", "b@example.test"),
          email("idn_new", "c@example.test", { verification: { status: "unverified" } }),
          email("idn_none", "d@example.test", { verification: null }),
        ],
      ),
    });
    const s = await session(call);
    expect(await list(call, s.sessionToken)).toEqual([
      { id: "eac_google1", kind: "google", label: "a@gmail.test", removable: true },
      { id: "eac_discord1", kind: "discord", label: "spidey", removable: true },
      { id: "eac_hub", kind: "other", label: "", removable: true },
      { id: "idn_gmail", kind: "email", label: "a@gmail.test", removable: false },
      { id: "idn_own", kind: "email", label: "b@example.test", removable: true },
    ]);
    expect(clerk.calls).toEqual([{ method: "GET", path: "/v1/users/user_a", auth: `Bearer ${SK}` }]);
  });

  it.each([
    ["one external account", user([google()]), []],
    ["one email", user([], [email("idn_own", "b@example.test")]), []],
    ["Google and its own email", user([google()], [googleEmail]), []],
    ["Google and an unverified Discord", user([google(), discord({ verification: { status: "unverified" } })]), []],
    ["Google and an unverified email", user([google()], [email("idn_x", "x@t", { verification: null })]), []],
    ["Google and an email of its own", user([google()], [email("idn_own", "b@t")]), ["eac_google1", "idn_own"]],
    ["two emails", user([], [email("idn_one", "1@t"), email("idn_two", "2@t")]), ["idn_one", "idn_two"]],
    [
      "an email whose link names only the provider",
      user([google()], [email("idn_x", "x@t", { linked_to: [{ type: "oauth_google", id: "idn_other" }] })]),
      [],
    ],
    ["an email with links of an unknown shape", user([google()], [email("idn_x", "x@t", { linked_to: "?" })]), []],
    [
      "an email still pointing at a removed account",
      user([discord()], [email("idn_x", "x@t", { linked_to: [{ type: "oauth_google", id: "idn_gone" }] })]),
      ["eac_discord1", "idn_x"],
    ],
  ])("judges what is removable with %s", async (_label, clerkUser, expected) => {
    const { call } = setup({ user_a: clerkUser });
    const s = await session(call);
    expect(removableIds(await list(call, s.sessionToken))).toEqual(expected);
  });

  it.each([
    ["an empty object", "{}"],
    ["wrong types", JSON.stringify({ external_accounts: "no", email_addresses: [null, 4, { id: 7 }] })],
    ["a hostile id", JSON.stringify({ external_accounts: [{ id: "../x", provider: "google" }] })],
  ])("answers an empty list for %s", async (_label, body) => {
    const { call, clerk } = setup({});
    const s = await session(call);
    clerk.force.body = body;
    expect(await list(call, s.sessionToken)).toEqual([]);
  });

  it.each([
    ["Clerk answers 500", { getStatus: 500 }],
    ["Clerk refuses our key", { getStatus: 401 }],
    ["Clerk cannot be reached", { getThrows: true }],
    ["the body is not JSON", { body: "<html>" }],
    ["the body is not an object", { body: "[]" }],
  ])("answers 502 with no detail when %s", async (_label, force) => {
    const { call, clerk } = setup({ user_a: user([google()]) });
    const s = await session(call);
    Object.assign(clerk.force, force);
    const res = await call(req("GET", "/auth/methods", s.sessionToken));
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({
      reason: "upstream",
      error: "The sign-in service could not be reached about your ways to sign in. Try again.",
    });
  });

  it("needs a live session", async () => {
    const { call, clerk } = setup({ user_a: user([google()]) });
    const s = await session(call);
    const forged = s.sessionToken.slice(0, -3) + "zzz";
    for (const token of [null, "nonsense", forged]) {
      expect(await reasonOf(await call(req("GET", "/auth/methods", token)))).toEqual([401, "unauthorized"]);
      expect(await reasonOf(await remove(call, token, "eac_google1"))).toEqual([401, "unauthorized"]);
      const checked = await call(req("POST", "/auth/methods/check", token, { clerkToken: "good:user_a" }));
      expect(await reasonOf(checked)).toEqual([401, "unauthorized"]);
    }
    expect(clerk.calls).toEqual([]);
  });

  it("answers 409 deleting on all three routes while the account is being deleted", async () => {
    const { call, env, clerk } = setup({ user_a: user([google(), discord()]) });
    const s = await session(call);
    await env.ACCOUNT.get(env.ACCOUNT.idFromName(s.accountId)).fetch(
      new Request("https://account/delete/begin", {
        method: "POST",
        headers: { Authorization: `Bearer ${s.sessionToken}`, "X-Account-Id": s.accountId, "X-Now": "1000000" },
      }),
    );
    expect(await reasonOf(await call(req("GET", "/auth/methods", s.sessionToken)))).toEqual([409, "deleting"]);
    expect(await reasonOf(await remove(call, s.sessionToken, "eac_google1"))).toEqual([409, "deleting"]);
    const checked = await call(req("POST", "/auth/methods/check", s.sessionToken, { clerkToken: "good:user_a" }));
    expect(await reasonOf(checked)).toEqual([409, "deleting"]);
    expect(clerk.calls).toEqual([]);
  });

  it("answers 503 methods-unavailable without the secret, for listing and removing", async () => {
    const { call, clerk } = setup({ user_a: user([google(), discord()]) }, { CLERK_SECRET_KEY: "  " });
    const s = await session(call);
    const listed = await call(req("GET", "/auth/methods", s.sessionToken));
    expect(await reasonOf(listed)).toEqual([503, "methods-unavailable"]);
    expect(await reasonOf(await remove(call, s.sessionToken, "eac_google1"))).toEqual([503, "methods-unavailable"]);
    expect(clerk.calls).toEqual([]);
  });

  it("is refused from another origin and shares the device list's hourly allowance", async () => {
    const { call } = setup({ user_a: user([google()]) });
    const s = await session(call);
    const foreign = await call(req("GET", "/auth/methods", s.sessionToken, undefined, { Origin: "https://evil.test" }));
    expect(foreign.status).toBe(403);
    const headers = { "CF-Connecting-IP": "203.0.113.20" };
    for (let i = 0; i < 120; i++) await call(req("GET", "/auth/devices", s.sessionToken, undefined, headers));
    const limited = await call(req("GET", "/auth/methods", s.sessionToken, undefined, headers));
    expect(await reasonOf(limited)).toEqual([429, "rate-limited"]);
  });
});

describe("DELETE /auth/methods/<id>", () => {
  it("removes an external account by its eac id and answers the fresh list", async () => {
    const { call, clerk } = setup({ user_a: user([google(), discord()]) });
    const s = await session(call);
    const res = await remove(call, s.sessionToken, "eac_google1");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      methods: [{ id: "eac_discord1", kind: "discord", label: "spidey", removable: false }],
    });
    expect(clerk.deleted()).toEqual(["/v1/users/user_a/external_accounts/eac_google1"]);
  });

  it("removes an email address", async () => {
    const { call, clerk } = setup({ user_a: user([google()], [email("idn_own", "b@t")]) });
    const s = await session(call);
    expect((await remove(call, s.sessionToken, "idn_own")).status).toBe(200);
    expect(clerk.deleted()).toEqual(["/v1/email_addresses/idn_own"]);
  });

  it.each([
    ["the only method", user([google()]), "eac_google1"],
    ["Google when its email is all that is left", user([google()], [googleEmail]), "eac_google1"],
  ])("answers last-method for %s", async (_label, clerkUser, id) => {
    const { call, clerk } = setup({ user_a: clerkUser });
    const s = await session(call);
    expect(await reasonOf(await remove(call, s.sessionToken, id))).toEqual([409, "last-method"]);
    expect(clerk.deleted()).toEqual([]);
  });

  it.each([
    ["beside another way in", user([google(), discord()], [googleEmail])],
    ["with only its own account", user([google()], [googleEmail])],
    [
      "linked by identification_id",
      user(
        [google({ identification_id: "idn_ident" }), discord()],
        [email("idn_gmail", "a@t", { linked_to: [{ type: "?", id: "idn_ident" }] })],
      ),
    ],
  ])("answers linked-email for a linked email %s", async (_label, clerkUser) => {
    const { call, clerk } = setup({ user_a: clerkUser });
    const s = await session(call);
    const res = await remove(call, s.sessionToken, "idn_gmail");
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      reason: "linked-email",
      error: "This email comes with a linked Google or Discord account, so it can't be removed on its own.",
    });
    expect(clerk.deleted()).toEqual([]);
  });

  it("answers 404 for another account's method, an unverified one and an unknown one", async () => {
    const { call, clerk } = setup({
      user_a: user([google(), discord()], [email("idn_new", "n@t", { verification: null })]),
      user_b: user([google({ external_account_id: "eac_theirs", id: "idn_theirs" }), discord({ id: "eac_dc2" })]),
    });
    const s = await session(call, "user_a");
    await session(call, "user_b");
    // `idn_google1` is Google's other id, not the one listed.
    for (const id of ["eac_theirs", "eac_dc2", "idn_new", "eac_nothing", "idn_google1"]) {
      expect(await reasonOf(await remove(call, s.sessionToken, id))).toEqual([404, "not-found"]);
    }
    expect(clerk.deleted()).toEqual([]);
  });

  it.each([
    "..%2F..%2Fusers%2Fuser_b",
    "%2e%2e",
    "..",
    "eac_google1%2F..",
    "eac_google1%3Fx=1",
    "user_a/external_accounts/eac_google1",
    "check",
    "eac_" + "x".repeat(101),
    "EAC_google1",
  ])("never sends Clerk anything for the id %s", async (id) => {
    const { call, clerk } = setup({ user_a: user([google(), discord()]) });
    const s = await session(call);
    const res = await remove(call, s.sessionToken, id);
    expect(res.status).toBe(404);
    expect(clerk.calls).toEqual([]);
    expect(isMethodId(decodeURIComponent(id))).toBe(false);
  });

  it.each([400, 403, 409, 422])("answers method-refused when Clerk answers %i", async (status) => {
    const { call, clerk } = setup({ user_a: user([google(), discord()]) });
    const s = await session(call);
    clerk.force.deleteStatus = status;
    expect(await reasonOf(await remove(call, s.sessionToken, "eac_google1"))).toEqual([409, "method-refused"]);
  });

  it.each([401, 429, 500, 503])("answers 502 when Clerk answers %i", async (status) => {
    const { call, clerk } = setup({ user_a: user([google(), discord()]) });
    const s = await session(call);
    clerk.force.deleteStatus = status;
    expect(await reasonOf(await remove(call, s.sessionToken, "eac_google1"))).toEqual([502, "upstream"]);
  });

  it("counts a 404 as done only when the method is then gone", async () => {
    const { call, clerk } = setup({ user_a: user([google(), discord()]) });
    const s = await session(call);
    clerk.force.deleteStatus = 404;
    // Still listed: not removed.
    expect(await reasonOf(await remove(call, s.sessionToken, "eac_google1"))).toEqual([409, "method-refused"]);
    // Nothing remembered: Discord can go, Google being still there.
    delete clerk.force.deleteStatus;
    expect((await remove(call, s.sessionToken, "eac_discord1")).status).toBe(200);
  });

  it("counts a 404 as done when it really is gone", async () => {
    const { call, clerk } = setup({ user_a: user([google(), discord()]) });
    const s = await session(call);
    clerk.force.deleteStatus = 404;
    const gone = () => void (clerk.users.user_a!.external_accounts = [discord()]);
    const fetchNow = clerk.fake;
    vi.stubGlobal("fetch", (async (input: RequestInfo | URL, init?: RequestInit) => {
      const answer = await fetchNow(input, init);
      if (init?.method === "DELETE") gone();
      return answer;
    }) as typeof fetch);
    expect((await remove(call, s.sessionToken, "eac_google1")).status).toBe(200);
  });

  it("answers 502 to a 404 it cannot check", async () => {
    const { call, clerk } = setup({ user_a: user([google({ external_account_id: undefined as never }), discord()]) });
    const s = await session(call);
    clerk.force.unknownIds = ["idn_google1"];
    const fetchNow = clerk.fake;
    let deleted = false;
    vi.stubGlobal("fetch", (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (deleted) return new Response(null, { status: 500 });
      deleted = init?.method === "DELETE";
      return fetchNow(input, init);
    }) as typeof fetch);
    expect(await reasonOf(await remove(call, s.sessionToken, "idn_google1"))).toEqual([502, "upstream"]);
  });

  it("tries the other id once when the first is unknown", async () => {
    const { call, clerk } = setup({ user_a: user([google(), discord()]) });
    const s = await session(call);
    clerk.force.unknownIds = ["eac_google1"];
    expect((await remove(call, s.sessionToken, "eac_google1")).status).toBe(200);
    expect(clerk.deleted()).toEqual([
      "/v1/users/user_a/external_accounts/eac_google1",
      "/v1/users/user_a/external_accounts/idn_google1",
    ]);
  });

  it.each([["throw" as const], [500], [503]])(
    "does not count a method whose removal may still land (%s), across a restart",
    async (lost) => {
      const { call, env, clerk } = setup({ user_a: user([google(), discord()]) });
      const s = await session(call);
      clerk.force.lost = lost;
      expect(await reasonOf(await remove(call, s.sessionToken, "eac_google1"))).toEqual([502, "upstream"]);
      // A restarted object has only what was stored.
      const instance = env.ACCOUNT.instances.get(s.accountId)!;
      instance.object = new Account({ storage: instance.storage }, env);
      expect(removableIds(await list(call, s.sessionToken))).toEqual(["eac_google1"]);
      expect(await reasonOf(await remove(call, s.sessionToken, "eac_discord1"))).toEqual([409, "last-method"]);
      clerk.land();
      expect((await list(call, s.sessionToken)).map((m) => m.id)).toEqual(["eac_discord1"]);
    },
  );

  it("allows the same removal again, and keeps remembering it through a refusal of the retry", async () => {
    const { call, clerk } = setup({ user_a: user([google(), discord()]) });
    const s = await session(call);
    clerk.force.lost = "throw";
    await remove(call, s.sessionToken, "eac_google1");
    clerk.force.deleteStatus = 403;
    expect((await remove(call, s.sessionToken, "eac_google1")).status).toBe(409);
    delete clerk.force.deleteStatus;
    expect(await reasonOf(await remove(call, s.sessionToken, "eac_discord1"))).toEqual([409, "last-method"]);
    expect((await remove(call, s.sessionToken, "eac_google1")).status).toBe(200);
  });

  it("remembers a removal that happened, in case a later read is behind, and forgets it after a while", async () => {
    const world = setup({ user_a: user([google(), discord()]) });
    const { call, clerk } = world;
    const s = await session(call);
    expect((await remove(call, s.sessionToken, "eac_google1")).status).toBe(200);
    clerk.users.user_a!.external_accounts = [google(), discord()];
    expect(await reasonOf(await remove(call, s.sessionToken, "eac_discord1"))).toEqual([409, "last-method"]);
    world.clock.now += 6 * 60 * 1000;
    expect((await remove(call, s.sessionToken, "eac_discord1")).status).toBe(200);
  });

  it("does not remember a removal Clerk refused", async () => {
    const { call, clerk } = setup({ user_a: user([google(), discord()]) });
    const s = await session(call);
    for (const status of [403, 429]) {
      clerk.force.deleteStatus = status;
      await remove(call, s.sessionToken, "eac_google1");
    }
    delete clerk.force.deleteStatus;
    expect((await remove(call, s.sessionToken, "eac_discord1")).status).toBe(200);
  });

  it("answers the old list less the removed one when the second read fails", async () => {
    const { call, clerk } = setup({ user_a: user([google(), discord()]) });
    const s = await session(call);
    clerk.force.afterDelete = 500;
    const res = await remove(call, s.sessionToken, "eac_google1");
    expect(res.status).toBe(200);
    expect(((await res.json()) as AccountMethodList).methods.map((m) => m.id)).toEqual(["eac_discord1"]);
  });

  it.each([
    ["through the Worker", false],
    ["at the Account object itself, with nothing else queueing them", true],
  ])("never removes both of two methods at once, %s", async (_label, direct) => {
    const { call, env, clerk } = setup({ user_a: user([google(), discord()]) });
    const s = await session(call);
    const phone = await session(call);
    const object = env.ACCOUNT.instances.get(s.accountId)!.object;
    const attempt = (token: string, id: string) =>
      direct
        ? object.fetch(
            new Request(`https://account/methods/${id}`, {
              method: "DELETE",
              headers: { Authorization: `Bearer ${token}`, "X-Account-Id": s.accountId, "X-Now": "1000000" },
            }),
          )
        : remove(call, token, id);
    const [first, second] = await Promise.all([
      attempt(s.sessionToken, "eac_google1"),
      attempt(phone.sessionToken, "eac_discord1"),
    ]);
    expect([first.status, second.status]).toEqual([200, 409]);
    expect(((await second.json()) as { reason: string }).reason).toBe("last-method");
    expect(clerk.deleted()).toHaveLength(1);
    expect(clerk.users.user_a!.external_accounts).toHaveLength(1);
  });

  it("keeps serving removals after one fails", async () => {
    const { call, clerk } = setup({ user_a: user([google(), discord()]) });
    const s = await session(call);
    clerk.force.getThrows = true;
    expect((await remove(call, s.sessionToken, "eac_google1")).status).toBe(502);
    clerk.force.getThrows = false;
    expect((await remove(call, s.sessionToken, "eac_google1")).status).toBe(200);
  });
});

describe("POST /auth/methods/check", () => {
  const check = (call: Call, token: string, body: unknown, headers = {}) =>
    call(req("POST", "/auth/methods/check", token, body, headers));

  it("answers 204 for this account's sign-in, with or without the secret", async () => {
    for (const secret of [SK, undefined]) {
      const { call, clerk } = setup({}, secret === undefined ? { CLERK_SECRET_KEY: "" } : {});
      const s = await session(call);
      expect((await check(call, s.sessionToken, { clerkToken: "good:user_a" })).status).toBe(204);
      expect(clerk.calls).toEqual([]);
    }
  });

  it("answers other-account for another account's user or an unknown one, and creates nothing", async () => {
    const { call, env } = setup({});
    const s = await session(call, "user_a");
    await session(call, "user_b");
    for (const other of ["user_b", "user_new"]) {
      const res = await check(call, s.sessionToken, { clerkToken: `good:${other}` });
      expect(await reasonOf(res)).toEqual([409, "other-account"]);
    }
    expect(env.ACCOUNT.instances.size).toBe(2);
    expect(env.ACCOUNT_DIRECTORY.instances.size).toBe(2);
    expect(env.ACCOUNT_DIRECTORY.instances.has("clerk:user_new")).toBe(false);
  });

  it("refuses a bad token and a bad body", async () => {
    const { call } = setup({});
    const s = await session(call);
    expect(await reasonOf(await check(call, s.sessionToken, { clerkToken: "forged" }))).toEqual([401, "unauthorized"]);
    for (const body of [{}, { clerkToken: 4 }, "x"]) {
      expect(await reasonOf(await check(call, s.sessionToken, body))).toEqual([400, "bad-request"]);
    }
  });

  it("keeps the Turnstile check and the day's allowance of sign-ins", async () => {
    const plain = setup({});
    const s = await session(plain.call);
    const body = { clerkToken: "good:user_a" };
    const res = await plain.call(req("POST", "/auth/methods/check", s.sessionToken, body), {
      ...plain.env,
      TURNSTILE_SECRET: "ts",
    });
    expect(await reasonOf(res)).toEqual([403, "turnstile"]);

    const headers = { "CF-Connecting-IP": "203.0.113.30" };
    for (let i = 0; i < 30; i++) expect((await check(plain.call, s.sessionToken, body, headers)).status).toBe(204);
    expect(await reasonOf(await check(plain.call, s.sessionToken, body, headers))).toEqual([429, "rate-limited"]);
  });

  it("answers 404 for other verbs on the methods paths", async () => {
    const { call } = setup({});
    const s = await session(call);
    for (const [method, path] of [
      ["GET", "/auth/methods/check"],
      ["POST", "/auth/methods"],
      ["DELETE", "/auth/methods"],
      ["PATCH", "/auth/methods/eac_google1"],
      ["POST", "/auth/methods/eac_google1"],
    ] as const) {
      expect((await call(req(method, path, s.sessionToken))).status).toBe(404);
    }
  });
});

describe("review fixes", () => {
  it("does not count another provider as a way in", async () => {
    const hub = discord({ id: "eac_hub", provider: "oauth_github" });
    const { call, clerk } = setup({ user_a: user([google(), hub]) });
    const s = await session(call);
    expect(removableIds(await list(call, s.sessionToken))).toEqual(["eac_hub"]);
    expect(await reasonOf(await remove(call, s.sessionToken, "eac_google1"))).toEqual([409, "last-method"]);
    expect(clerk.deleted()).toEqual([]);
  });

  it("dates a queued removal from when it runs", async () => {
    let wall = 5_000_000;
    const spy = vi.spyOn(Date, "now").mockImplementation(() => wall);
    try {
      const { call, env, clerk } = setup({ user_a: user([google(), discord()], [email("idn_own", "b@t")]) });
      const s = await session(call);
      const fetchNow = clerk.fake;
      // The first removal takes a minute.
      vi.stubGlobal("fetch", (async (input: RequestInfo | URL, init?: RequestInit) => {
        const answer = await fetchNow(input, init);
        if (init?.method === "DELETE" && String(input).includes("eac_google1")) wall += 60_000;
        return answer;
      }) as typeof fetch);
      // Straight to the object: the fake namespace would hold the second request back until the first had finished.
      const object = env.ACCOUNT.instances.get(s.accountId)!.object;
      const attempt = (id: string) =>
        object.fetch(
          new Request(`https://account/methods/${id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${s.sessionToken}`, "X-Account-Id": s.accountId, "X-Now": "1000000" },
          }),
        );
      await Promise.all([attempt("eac_google1"), attempt("eac_discord1")]);
      const rows = env.ACCOUNT.instances.get(s.accountId)!.storage.map.get("removals") as Record<string, number>;
      expect(rows.eac_discord1).toBe(1_000_000 + 60_000 + 5 * 60_000);
    } finally {
      spy.mockRestore();
    }
  });
});
