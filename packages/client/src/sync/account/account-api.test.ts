import { describe, expect, it, vi } from "vitest";
import { deleteAccount } from "./account-api.js";

const answer = (status: number, body?: unknown) =>
  vi.fn(async () => new Response(body === undefined ? null : JSON.stringify(body), { status }));
const deps = (fetchFn: ReturnType<typeof answer>) => ({
  baseUrl: "https://sync.test",
  fetch: fetchFn as unknown as typeof fetch,
});

describe("deleteAccount", () => {
  it("sends DELETE /auth/account with the device session and reads Clerk's answer", async () => {
    const fetchFn = answer(200, { deleted: true, clerk: "skipped" });
    const got = await deleteAccount(deps(fetchFn), "tok");
    expect(got).toEqual({ ok: true, clerk: "skipped" });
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
    expect(await deleteAccount(deps(answer(502, { error: "clerk" })), "t")).toEqual({
      ok: false,
      failure: { kind: "unavailable" },
    });
    expect(await deleteAccount(deps(answer(200, { deleted: false })), "t")).toEqual({
      ok: false,
      failure: { kind: "unavailable" },
    });
  });

  it("is unavailable with no service, and when the network fails", async () => {
    expect(await deleteAccount({ baseUrl: null, fetch }, "t")).toEqual({ ok: false, failure: { kind: "unavailable" } });
    const down = vi.fn(async () => Promise.reject(new TypeError("offline")));
    expect(await deleteAccount(deps(down as never), "t")).toEqual({ ok: false, failure: { kind: "unavailable" } });
  });
});
