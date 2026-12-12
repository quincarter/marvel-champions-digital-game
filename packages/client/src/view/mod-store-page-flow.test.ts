import { describe, expect, it } from "vitest";
import { wantsFlow } from "./mod-store-page-flow.js";

describe("wantsFlow", () => {
  it("flows once the shared layout overflows", () => {
    expect(wantsFlow({ flow: false, client: 400, content: 540, slack: 0 })).toBe(true);
    expect(wantsFlow({ flow: false, client: 400, content: 400, slack: 0 })).toBe(false);
  });
  it("stays flowing until the shared layout would fit, minimums included", () => {
    expect(wantsFlow({ flow: true, client: 400, content: 380, slack: 60 })).toBe(true);
    expect(wantsFlow({ flow: true, client: 400, content: 300, slack: 60 })).toBe(false);
  });
  it("keeps its state while the scroller has no height", () => {
    expect(wantsFlow({ flow: true, client: 0, content: 10, slack: 0 })).toBe(true);
    expect(wantsFlow({ flow: false, client: 0, content: 900, slack: 0 })).toBe(false);
  });
});
