import { describe, expect, it, vi } from "vitest";

const load = vi.fn(async (_options?: unknown) => undefined);

vi.mock("@clerk/clerk-js", () => ({
  Clerk: class {
    load = load;
  },
}));

const { loadClerk } = await import("./clerk-port.js");

describe("loadClerk", () => {
  it("gives the SDK routers that never move the page, so setActive after a provider's return finishes", async () => {
    await loadClerk("pk_test_x");
    const options = load.mock.calls[0]?.[0] as {
      routerPush: (to: string) => unknown;
      routerReplace: (to: string) => unknown;
    };
    // Without routers, Clerk navigates the window to "/" and skips making the session active (the page is unloading).
    expect(typeof options.routerPush).toBe("function");
    expect(typeof options.routerReplace).toBe("function");
    expect(options.routerPush("/")).toBeUndefined();
    expect(options.routerReplace("/")).toBeUndefined();
  });
});
