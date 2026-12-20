import { expect, test } from "@playwright/test";
import { hosted, player, useServer } from "./room-server-helpers.js";

const SIZES = { se: [375, 667], pixel10: [412, 915], "tablet-portrait": [820, 1180], tablet: [1180, 820], desktop: [1440, 980] } as const;

test("shoot Live now filters", async ({ browser, baseURL }, info) => {
  test.skip(info.project.name !== "desktop");
  test.setTimeout(240_000);
  const server = await hosted(new URL(baseURL!).origin, "friday night");
  const page = await player(browser, baseURL!, "Mara");
  try {
    await server.listRoom("Jonas", { scenario: { id: "rhino", name: "Rhino" }, difficulty: "expert", lang: "en" });
    await server.listRoom("Lucía", { scenario: { id: "klaw", name: "Klaw" }, difficulty: "standard", lang: "es" });
    await server.listRoom("Priya", { scenario: { id: "ultron", name: "Ultron" }, difficulty: "standard", lang: "en" });
    await useServer(page, server.address, "friday night");
    const live = page.locator("mc-online-live").last();
    await expect(live).toContainText("Priya", { timeout: 30_000 });
    await live.locator('[data-stop="live-filters"]').click();
    await live.locator('[data-stop="live-filter:difficulty:standard"]').click();
    const row = live.locator(".entry", { hasText: "Priya" });
    await row.locator('[data-stop$=":menu"]').click();
    for (const [name, [w, h]] of Object.entries(SIZES)) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(1200);
      await live.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `e2e-shots-885/live-now-${name}.png` });
    }
  } finally {
    await page.context().close();
    await server.stop();
  }
});
