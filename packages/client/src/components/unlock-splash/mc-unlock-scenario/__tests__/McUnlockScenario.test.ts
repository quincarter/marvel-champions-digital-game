// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, mount, wordsOf } from "../../../campaign/test-support.js";
import type { McUnlockScenario } from "../McUnlockScenario.js";
import "../mc-unlock-scenario.js";

afterEach(() => document.body.replaceChildren());

describe("mc-unlock-scenario", () => {
  it("shows the villain's picture with the scenario's name on a plate", async () => {
    const el = await mount<McUnlockScenario>("mc-unlock-scenario", {
      scenario: { key: "apocalypse", name: "Apocalypse", picture: null },
    });
    expect(find(el, ".name")?.textContent).toBe("Apocalypse");
    expect(wordsOf(el)).toContain("Apocalypse");
    expect(find(el, "mc-picture-tile")).not.toBeNull();
    // A scenario is not one card: no card hover.
    expect(find(el, "mc-picture-tile")?.getAttribute("card-id") ?? "").toBe("");
  });

  it("draws nothing without a scenario", async () => {
    const el = await mount<McUnlockScenario>("mc-unlock-scenario");
    expect(el.shadowRoot!.children.length).toBe(0);
  });
});
