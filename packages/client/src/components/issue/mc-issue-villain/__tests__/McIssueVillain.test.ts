// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, mount, wordsOf } from "../../test-support.js";
import "../mc-issue-villain.js";

afterEach(() => document.body.replaceChildren());

describe("mc-issue-villain", () => {
  it("says WON or LOST in the stamp and the recap in capitals", async () => {
    const el = await mount("mc-issue-villain", {
      model: { picture: null, stamp: "WON", won: true, recap: "Taskmaster falls." },
    });
    expect(find(el, "mc-stamp")?.getAttribute("label")).toBe("WON");
    expect(wordsOf(el)).toContain("TASKMASTER FALLS.");
  });

  it("leaves the recap out when there is none", async () => {
    const el = await mount("mc-issue-villain", { model: { picture: null, stamp: "LOST", won: false, recap: "" } });
    expect(find(el, ".recap")).toBeNull();
  });
});
