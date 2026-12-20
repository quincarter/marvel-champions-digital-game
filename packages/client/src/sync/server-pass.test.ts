import { listPassPath } from "@mc/sync-worker/server-pass-protocol";
import { describe, expect, it, vi } from "vitest";
import { fetchListPass, fetchServerPass, serverPassVia } from "./server-pass.js";
import { ACCOUNT_SESSION_STORAGE_KEY } from "./account/account-session.js";
import { deriveCredentials, newRecoveryCode, SYNC_CODE_STORAGE_KEY } from "./sync-credentials.js";

const SERVER = "5e".repeat(16);
const CODE = newRecoveryCode();
const ACCOUNT = "a1".repeat(16);
const SESSION = {
  token: `mca.${ACCOUNT}.${"b2".repeat(8)}.${"S".repeat(43)}`,
  accountId: ACCOUNT,
  spaceId: "c3".repeat(16),
  dataKey: btoa("k".repeat(32)),
};

const storageWith = (kept: Record<string, string>) => ({
  getItem: (key: string) => kept[key] ?? null,
  setItem: () => undefined,
  removeItem: () => undefined,
});
const withCode = storageWith({ [SYNC_CODE_STORAGE_KEY]: CODE });
const withAccount = storageWith({ [ACCOUNT_SESSION_STORAGE_KEY]: JSON.stringify(SESSION) });
const asked = (status: number, body: unknown) =>
  vi.fn(async (_url: string, _init: RequestInit) => Response.json(body, { status }));
const service = "https://official.test";

describe("a pass for a room server", () => {
  it("is asked of the official service with this device's code or account, and names only the server", async () => {
    expect([serverPassVia(storageWith({})), serverPassVia(withCode), serverPassVia(withAccount)]).toEqual([
      null,
      "code",
      "account",
    ]);
    const derived = await deriveCredentials(CODE);
    for (const [storage, space, token] of [
      [withCode, derived.spaceId, derived.token],
      [withAccount, SESSION.spaceId, SESSION.token],
    ] as const) {
      const fetch = asked(200, { pass: "a.pass" });
      expect(await fetchServerPass(SERVER, { storage, service, fetch })).toEqual({ pass: "a.pass" });
      const [url, init] = fetch.mock.calls[0]!;
      expect(url).toBe(`${service}/sync/${space}/server-pass`);
      expect(init.headers).toMatchObject({ Authorization: `Bearer ${token}` });
      expect(init.body).toBe(JSON.stringify({ server: SERVER }));
    }
  });

  it("tells a code or account the service doesn't know from a service that gave no answer", async () => {
    const fail = (fetch: (url: string, init: RequestInit) => Promise<Response>) =>
      fetchServerPass(SERVER, { storage: withCode, service, fetch });
    for (const status of [401, 404]) expect(await fail(asked(status, {}))).toBe("signed-out");
    for (const status of [200, 429, 503]) expect(await fail(asked(status, {}))).toBe("unconfirmed");
    expect(await fail(() => Promise.reject(new TypeError("offline")))).toBe("unconfirmed");
    const fetch = asked(200, { pass: "a.pass" });
    expect(await fetchServerPass(SERVER, { storage: withCode, service: null, fetch })).toBe("unconfirmed");
    expect(await fetchServerPass(SERVER, { storage: storageWith({}), service, fetch })).toBe("signed-out");
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("a pass for listing a room in Live now", () => {
  it("comes from the account-only list-pass route, with an empty body", async () => {
    const fetch = asked(200, { pass: "l.pass" });
    expect(await fetchListPass({ storage: withAccount, service, fetch })).toEqual({ pass: "l.pass" });
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe(`${service}${listPassPath(SESSION.spaceId)}`);
    expect(init.headers).toMatchObject({ Authorization: `Bearer ${SESSION.token}` });
    expect(init.body).toBe("{}");
  });

  it("is never asked with only a recovery code", async () => {
    const fetch = asked(200, { pass: "l.pass" });
    expect(await fetchListPass({ storage: withCode, service, fetch })).toBe("signed-out");
    expect(fetch).not.toHaveBeenCalled();
  });
});
