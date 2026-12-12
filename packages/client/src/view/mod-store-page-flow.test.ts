import { describe, expect, it } from "vitest";
import { wantsFlow } from "./mod-store-page-flow.js";

const none = { inner: false, innerHere: false };

describe("wantsFlow", () => {
  it("flows when a part is cut though the page fits, and stays while it would be cut again", () => {
    expect(wantsFlow({ flow: false, client: 400, content: 400, slack: 0, inner: true, innerHere: false })).toBe(true);
    expect(wantsFlow({ flow: true, client: 400, content: 300, slack: 0, inner: false, innerHere: true })).toBe(true);
  });
  it("flows once the shared layout overflows", () => {
    expect(wantsFlow({ ...none, flow: false, client: 400, content: 540, slack: 0 })).toBe(true);
    expect(wantsFlow({ ...none, flow: false, client: 400, content: 400, slack: 0 })).toBe(false);
  });
  it("stays flowing until the shared layout would fit, minimums included", () => {
    expect(wantsFlow({ ...none, flow: true, client: 400, content: 380, slack: 60 })).toBe(true);
    expect(wantsFlow({ ...none, flow: true, client: 400, content: 300, slack: 60 })).toBe(false);
  });
  it("keeps its state while the scroller has no height", () => {
    expect(wantsFlow({ ...none, flow: true, client: 0, content: 10, slack: 0 })).toBe(true);
    expect(wantsFlow({ ...none, flow: false, client: 0, content: 900, slack: 0 })).toBe(false);
  });
});
