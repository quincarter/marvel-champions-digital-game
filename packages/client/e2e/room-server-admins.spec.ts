import { expect, test } from "@playwright/test";
import { browse, button, field, panelServer, signIn } from "./room-server-panel-helpers.js";

/**
 * A self-hosted server's admins, managed in its panel (#1454). The server is the one-file build (`packages/room-server`),
 * with the panel baked in, run as an owner runs it with `ADMIN_PORT` set. The owner adds a moderator, who signs in with
 * the one-time password, chooses their own and has no Admins page; the owner then turns them off and removes them.
 */

const OWNER_PASSWORD = "four random words here";
const MODERATOR_PASSWORD = "another four words here";

test("an owner adds a moderator, turns them off and removes them", async ({ browser }, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(240_000);
  const server = await panelServer();
  const owner = await browse(browser);
  const moderator = await browse(browser);
  try {
    await signIn(owner, server.address, "admin", server.password, OWNER_PASSWORD);
    await button(owner, "Skip setup").click();
    await owner.getByRole("link", { name: "Admins", exact: true }).click();

    await button(owner, "Add admin").click();
    const dialog = owner.locator("mc-admin-dialog");
    await field(owner, "userName").fill("mara");
    await dialog.getByRole("button", { name: "Add admin", exact: true }).click();
    const oneTime = (await dialog.locator("mc-admin-copy-text pre").innerText()).trim();
    expect(oneTime).not.toBe("");
    await button(owner, "Done").click();
    await expect(dialog).toHaveCount(0);
    await expect(owner.locator('tr[data-key="mara"]').first()).toContainText("Has not signed in yet");

    await signIn(moderator, server.address, "mara", oneTime, MODERATOR_PASSWORD);
    await expect(moderator.getByRole("heading", { name: "Overview" })).toBeVisible();
    await expect(moderator.getByRole("link", { name: "Admins", exact: true })).toHaveCount(0);
    await moderator.goto(`${server.address}/admins`);
    await expect(moderator.getByRole("heading", { name: "Nothing here" })).toBeVisible();

    await button(owner, "Turn off mara").click();
    await expect(dialog).toContainText("Turn off mara?");
    await dialog.getByRole("button", { name: "Turn off mara", exact: true }).click();
    await expect(owner.locator('tr[data-key="mara"]').first()).toContainText("Turned off");
    await expect(button(moderator, "Sign in")).toBeVisible({ timeout: 30_000 });

    await button(owner, "Remove mara").click();
    await dialog.getByRole("button", { name: "Remove mara", exact: true }).click();
    await expect(owner.locator('tr[data-key="mara"]')).toHaveCount(0);
  } finally {
    await moderator.context().close();
    await owner.context().close();
    await server.stop();
  }
});
