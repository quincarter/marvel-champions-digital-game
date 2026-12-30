import { expect, test } from "@playwright/test";
import { isSceneUp, pressKey, settle, trackPageErrors, waitFor, waitForText } from "../../helpers.js";
import { openApp } from "../../wave6-helpers-b.js";
import { keepLayout, rectOf } from "./helpers.js";

/** A game set up on this layout's own table (#659), kept by keyboard alone, and handed over to the first turn on it. */
for (const [name, size, reducedMotion] of [
  ["a wide screen", { width: 1440, height: 900 }, "reduce"],
  ["an upright tablet", { width: 820, height: 1180 }, "reduce"],
  ["a wide screen with motion on", { width: 1440, height: 900 }, "no-preference"],
] as const)
  test(`sets the game up between the two sides on ${name}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await keepLayout(page);
    await openApp(page, "screen=setup-deal&unlock=all&scenario=klaw&deck=core-iron-man-aggression", {
      landing: "SetupDeal",
    });
    await waitForText(page, "Keep all", { sceneKey: "SetupDeal", timeoutMs: 60_000 });
    // The setup screen of a table without sides has no health bar: this is the layout's own table.
    const [health] = await waitForText(page, "/ 9 health", { sceneKey: "SetupDeal" });
    // The powers are not drawn yet, so his side says his numbers.
    await waitForText(page, "REC", { sceneKey: "SetupDeal" });
    await settle(page);

    const focused = () =>
      page.evaluate(
        () =>
          (window as unknown as { __mcSetupDealDebug: { focus(): string | null } }).__mcSetupDealDebug.focus() ?? "",
      );
    for (let i = 0; i < 20 && (await focused()) !== "decline"; i++) await pressKey(page, "Tab");
    expect(await focused()).toBe("decline");
    await pressKey(page, "Enter");
    await waitFor(async () => ((await isSceneUp(page, "Board")) ? true : null), "the first turn", 30_000);
    await settle(page);

    // Your hero stands where setup put them.
    const hero = await rectOf(page, "me");
    expect(health!.y).toBeGreaterThan(hero.y);
    expect(health!.y).toBeLessThan(hero.y + hero.height);
    expect(errors).toEqual([]);
  });
