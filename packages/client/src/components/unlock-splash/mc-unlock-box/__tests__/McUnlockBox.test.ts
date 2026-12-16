// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, mount, wordsOf } from "../../../campaign/test-support.js";
import { UNLOCK_STAGE, type UnlockBoxModel } from "../../unlock-splash.types.js";
import type { McUnlockBox } from "../McUnlockBox.js";
import "../mc-unlock-box.js";

afterEach(() => document.body.replaceChildren());

const box: UnlockBoxModel = { key: "aoa", name: "Age of Apocalypse", volume: "Vol. 8", picture: null };

describe("mc-unlock-box", () => {
  it("shows the box's name under a kicker, with its volume on the front", async () => {
    const el = await mount<McUnlockBox>("mc-unlock-box", { box, kicker: "New campaign" });
    const words = wordsOf(el);
    expect(words).toContain("NEW CAMPAIGN");
    expect(words).toContain("Age of Apocalypse");
    expect(words).toContain("VOL. 8");
  });

  it("is sealed at the first stage, cracked at the next and open from there on", async () => {
    const el = await mount<McUnlockBox>("mc-unlock-box", { box, stage: UNLOCK_STAGE.sealed });
    expect(el.getAttribute("state")).toBe("sealed");
    el.stage = UNLOCK_STAGE.cracked;
    await el.updateComplete;
    expect(el.getAttribute("state")).toBe("cracked");
    el.stage = UNLOCK_STAGE.open;
    await el.updateComplete;
    expect(el.getAttribute("state")).toBe("open");
    el.stage = UNLOCK_STAGE.done;
    await el.updateComplete;
    expect(el.getAttribute("state")).toBe("open");
  });

  it("draws the seal in two halves and the flap, and an ink cover when there is no picture", async () => {
    const el = await mount<McUnlockBox>("mc-unlock-box", { box });
    expect(el.shadowRoot!.querySelectorAll(".seal .half")).toHaveLength(2);
    expect(find(el, ".flap")).not.toBeNull();
    expect(find(el, ".ink-cover")?.textContent).toBe("Age of Apocalypse");
    expect(find(el, "mc-picture-tile")).toBeNull();
  });

  it("draws nothing without a box, and reflects compact and calm", async () => {
    const empty = await mount<McUnlockBox>("mc-unlock-box");
    expect(empty.shadowRoot!.querySelector(".stage")).toBeNull();
    const el = await mount<McUnlockBox>("mc-unlock-box", { box, compact: true, calm: true });
    expect(el.hasAttribute("compact")).toBe(true);
    expect(el.hasAttribute("calm")).toBe(true);
  });
});
