// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, mount, wordsOf } from "../../../campaign/test-support.js";
import type { McUnlockShelf } from "../McUnlockShelf.js";
import "../mc-unlock-shelf.js";

afterEach(() => document.body.replaceChildren());

describe("mc-unlock-shelf", () => {
  it("prints its heading in capitals over a slot for the tiles", async () => {
    const el = await mount<McUnlockShelf>("mc-unlock-shelf", { label: "Heroes" });
    expect(wordsOf(el)).toBe("HEROES");
    expect(find(el, "slot")).not.toBeNull();
  });

  it("is hidden until shown, and the shown state follows the attribute", async () => {
    const el = await mount<McUnlockShelf>("mc-unlock-shelf", { label: "Scenarios", variant: "wide" });
    expect(el.hasAttribute("shown")).toBe(false);
    expect(el.getAttribute("variant")).toBe("wide");
    el.shown = true;
    await el.updateComplete;
    expect(el.hasAttribute("shown")).toBe(true);
  });
});
