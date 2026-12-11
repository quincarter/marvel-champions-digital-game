import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  accountReturnUrl,
  isClerkCallbackSearch,
  isClerkCallbackUrl,
  withCallbackMarker,
  withoutCallbackMarker,
} from "./callback-url.js";

describe("callback-url", () => {
  it("reads the marker from a query string or an address", () => {
    expect(isClerkCallbackSearch("")).toBe(false);
    expect(isClerkCallbackSearch("?game=zz")).toBe(false);
    expect(isClerkCallbackSearch("?mc-account=return")).toBe(true);
    expect(isClerkCallbackSearch("__clerk_status=verified")).toBe(true);
    expect(isClerkCallbackUrl("https://game.test/account?mc-account=return")).toBe(true);
    expect(isClerkCallbackUrl("not a url")).toBe(false);
  });

  it("adds and removes the marker without touching the rest", () => {
    const marked = withCallbackMarker("https://game.test/account?lang=es#x");
    expect(marked).toBe("https://game.test/account?lang=es&mc-account=return");
    expect(withoutCallbackMarker(marked + "&__clerk_status=verified&__clerk_db_jwt=j")).toBe(
      "https://game.test/account?lang=es",
    );
  });

  it("sends a provider back to the Account page, from any screen", () => {
    expect(accountReturnUrl("https://game.test/")).toBe("https://game.test/account");
    expect(accountReturnUrl("https://game.test/decks?lang=es#x")).toBe("https://game.test/account?lang=es#x");
    expect(withCallbackMarker(accountReturnUrl("https://game.test/?lang=es"))).toBe(
      "https://game.test/account?lang=es&mc-account=return",
    );
  });

  it("imports nothing: the router reads it on every start and must not pull in accounts or Clerk", () => {
    const source = readFileSync(new URL("./callback-url.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/^\s*import\s/m);
  });
});
