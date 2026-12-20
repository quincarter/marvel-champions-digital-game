import { expect, test } from "@playwright/test";
import { hosted, player, useServer } from "./room-server-helpers.js";

/**
 * Live now's search, filters and row menu (#1598), on a self-hosted server whose rooms are listed: a player searches
 * the list, hides a room, finds it again under "Show hidden" and shows it again.
 */

const PASSWORD = "friday night";

test("a player searches Live now, hides a room and shows it again", async ({ browser, baseURL }, info) => {
  test.skip(info.project.name !== "desktop", "one desktop context; the phone layout is covered by the screenshots");
  test.setTimeout(120_000);
  const server = await hosted(new URL(baseURL!).origin, PASSWORD);
  const page = await player(browser, baseURL!, "Mara");
  try {
    await server.listRoom("Jonas", { scenario: { id: "rhino", name: "Rhino" }, difficulty: "expert", lang: "es" });
    await server.listRoom("Priya", { scenario: { id: "rhino", name: "Rhino" }, difficulty: "standard", lang: "en" });
    await useServer(page, server.address, PASSWORD);
    const live = page.locator("mc-online-live").last();
    await expect(live).toContainText("Jonas", { timeout: 30_000 });
    await expect(live).toContainText("Priya");

    // The search is fuzzy: a typo still finds the host.
    await live.locator('[data-stop="live-search"] input').fill("pirya");
    await expect(live).not.toContainText("Jonas");
    await expect(live).toContainText("Priya");
    await live.locator('[data-stop="live-search"] input').fill("");
    await expect(live).toContainText("Jonas");

    // The difficulty filter keeps only Jonas's Expert room, and Any brings Priya back.
    await live.locator('[data-stop="live-filters"]').click();
    await live.locator('[data-stop="live-filter:difficulty:expert"]').click();
    await expect(live).toContainText("Jonas");
    await expect(live).not.toContainText("Priya");
    await live.locator('[data-stop="live-filter:difficulty:any"]').click();
    await expect(live).toContainText("Priya");
    await live.locator('[data-stop="live-filters"]').click();

    // Hide Priya's room from its row's menu.
    const priyaRow = live.locator(".entry", { hasText: "Priya" });
    await priyaRow.locator('[data-stop$=":menu"]').click();
    await priyaRow.locator('[data-stop$=":menu:hide-room"]').click();
    await expect(live).not.toContainText("Priya");
    await expect(live).toContainText("Jonas");

    // It waits under Filters > Show hidden, and comes back from there.
    await live.locator('[data-stop="live-filters"]').click();
    await live.locator('[data-stop="live-filter:toggles:showHidden"]').click();
    const hiddenRow = live.locator(".entry[data-hidden]", { hasText: "Priya" });
    await expect(hiddenRow).toBeVisible();
    await hiddenRow.locator('[data-stop$=":menu"]').click();
    await hiddenRow.locator('[data-stop$=":menu:show-room"]').click();
    await expect(live.locator(".entry[data-hidden]")).toHaveCount(0);
    await expect(live).toContainText("Priya");
  } finally {
    await page.context().close();
    await server.stop();
  }
});
