import { afterEach, describe, expect, it, vi } from "vitest";
import type { AccountController } from "./account.store.types.js";

const stored = vi.hoisted(() => ({ session: null as object | null }));
vi.mock("../../sync/account/account-session.js", () => ({ loadAccountSession: () => stored.session }));

import { accountSignedIn, setAccountController } from "./account.store.js";

afterEach(() => {
  setAccountController(null);
  stored.session = null;
});

const controllerWith = (kind: "signed-in" | "signed-out"): AccountController =>
  ({
    status: () => (kind === "signed-in" ? { kind, accountId: "x", devices: [] } : { kind }),
  }) as unknown as AccountController;

describe("accountSignedIn (the Title's profile button, no Clerk)", () => {
  it("is false with no controller and no stored session", () => {
    expect(accountSignedIn()).toBe(false);
  });

  it("is true from the stored session alone, with no controller loaded", () => {
    stored.session = { token: "mca.x" };
    expect(accountSignedIn()).toBe(true);
  });

  it("follows a running controller's signed-in status", () => {
    setAccountController(controllerWith("signed-in"));
    expect(accountSignedIn()).toBe(true);
    setAccountController(controllerWith("signed-out"));
    expect(accountSignedIn()).toBe(false);
  });
});
