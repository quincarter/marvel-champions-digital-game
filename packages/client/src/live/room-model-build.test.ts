import { describe, expect, it } from "vitest";
import { buildGapOf, sameBuild } from "./room-model.js";

const host = { appVersion: "1.2.3", contentVersion: "c1", rules: "aaaa" };

describe("sameBuild", () => {
  it("needs equal rules when both sides send one", () => {
    expect(sameBuild(host, { ...host })).toBe(true);
    expect(sameBuild({ ...host, rules: "bbbb" }, host)).toBe(false);
  });
  it("falls back to the versions when either side sends no rules", () => {
    expect(sameBuild({ appVersion: "1.2.3", contentVersion: "c1" }, host)).toBe(true);
    expect(sameBuild(host, { appVersion: "1.2.3", contentVersion: "c1" })).toBe(true);
    expect(sameBuild({ ...host, rules: "" }, { ...host, rules: "bbbb" })).toBe(true);
    expect(sameBuild({ appVersion: "1.2.2", contentVersion: "c1" }, host)).toBe(false);
  });
});

describe("buildGapOf", () => {
  it("names who is behind, or the same version on another build", () => {
    expect(buildGapOf({ ...host }, host)).toBeNull();
    expect(buildGapOf({ ...host, appVersion: "1.2.2" }, host)).toBe("hostNewer");
    expect(buildGapOf({ ...host, appVersion: "1.3.0" }, host)).toBe("hostOlder");
    expect(buildGapOf({ ...host, rules: "bbbb" }, host)).toBe("rules");
    expect(buildGapOf({ ...host, contentVersion: "c2" }, host)).toBe("rules");
    expect(buildGapOf({ ...host, appVersion: "dev" }, host)).toBe("other");
    // An older room's settings may carry no version at all.
    expect(buildGapOf({ ...host, appVersion: undefined as unknown as string }, host)).toBe("other");
  });

  it("calls the beta site's version just different, never newer or older, against the release or another beta", () => {
    // Semver orders 1.2.3-abc1234 before 1.2.3, but the beta site is main, ahead of the release it names.
    expect(buildGapOf({ ...host, appVersion: "1.2.3-abc1234" }, host)).toBe("other");
    expect(buildGapOf(host, { ...host, appVersion: "1.2.3-abc1234" })).toBe("other");
    expect(buildGapOf({ ...host, appVersion: "1.2.3-abc1234" }, { ...host, appVersion: "1.2.3-def5678" })).toBe(
      "other",
    );
    expect(sameBuild({ ...host, appVersion: "1.2.3-abc1234" }, { ...host, appVersion: "1.2.3-abc1234" })).toBe(true);
    // A real pre-release still orders.
    expect(buildGapOf({ ...host, appVersion: "1.2.3-beta.1" }, host)).toBe("hostNewer");
  });
});
