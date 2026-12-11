import { describe, expect, it, vi } from "vitest";
import { createSession, deleteAccount } from "./account-api.js";

const answer = (status: number, body?: unknown) =>
  vi.fn(async () => new Response(body === undefined ? null : JSON.stringify(body), { status }));
const deps = (fetchFn: ReturnType<typeof answer>) => ({
  baseUrl: "https://sync.test",
  fetch: fetchFn as unknown as typeof fetch,
});

describe("deleteAccount", () => {
  it("sends DELETE /auth/account with the device session and reads the answer", async () => {
    const fetchFn = answer(200, { deleted: true });
    const got = await deleteAccount(deps(fetchFn), "tok");
    expect(got).toEqual({ ok: true });
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://sync.test/auth/account");
    expect(init.method).toBe("DELETE");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
  });

  it("maps 401, 502 and an answer that makes no sense", async () => {
    expect(await deleteAccount(deps(answer(401, { reason: "unauthorized" })), "t")).toEqual({
      ok: false,
      failure: { kind: "unauthorized" },
    });
    expect(await deleteAccount(deps(answer(502, { reason: "upstream", error: "upstream" })), "t")).toEqual({
      ok: false,
      failure: { kind: "unavailable" },
    });
    expect(await deleteAccount(deps(answer(200, { deleted: false })), "t")).toEqual({
      ok: false,
      failure: { kind: "unavailable" },
    });
  });

  it("maps 503 delete-unavailable, 409 deleting and 410 deleted by their reason, not their status", async () => {
    const unavailable = answer(503, { reason: "delete-unavailable", error: "no" });
    expect(await deleteAccount(deps(unavailable), "t")).toEqual({ ok: false, failure: { kind: "delete-unavailable" } });
    const deleting = answer(409, { reason: "deleting", error: "unfinished" });
    expect(await deleteAccount(deps(deleting), "t")).toEqual({ ok: false, failure: { kind: "deleting" } });
    const sign = answer(410, { reason: "deleted", error: "gone" });
    const made = await createSession(deps(sign), "jwt", { platform: "web", name: "x" });
    expect(made).toEqual({ ok: false, failure: { kind: "deleted" } });
  });

  it("is unavailable with no service, and when the network fails", async () => {
    expect(await deleteAccount({ baseUrl: null, fetch }, "t")).toEqual({ ok: false, failure: { kind: "unavailable" } });
    const down = vi.fn(async () => Promise.reject(new TypeError("offline")));
    expect(await deleteAccount(deps(down as never), "t")).toEqual({ ok: false, failure: { kind: "unavailable" } });
  });
});
