import { expect, test } from "@playwright/test";
import { browse, button, panelServer, signIn } from "./room-server-panel-helpers.js";

/**
 * Update notices in a self-hosted server's panel (#1454): the real server, with GitHub's answer put in place of the real
 * one, tells its owner that a newer version is out; the owner turns that off in Settings and it is gone.
 */

const PASSWORD = "four random words here";
const RELEASES = "https://github.com/quincarter/marvel-champions-digital-game/releases/tag";

/** Loaded before the server: any question to GitHub gets this release, and any other request fails. */
const ANSWERED = `data:text/javascript,${encodeURIComponent(
  `globalThis.fetch = async (url) => {
    if (!String(url).startsWith("https://api.github.com/")) throw new TypeError("no network in this spec");
    return Response.json({ tag_name: "v99.1.0", draft: false, prerelease: false });
  };`,
)}`;

test("an owner is told of a newer version, and can turn that off", async ({ browser }, info) => {
  test.skip(info.project.name !== "desktop", "one desktop context; narrow layouts are the same elements");
  test.setTimeout(240_000);
  const server = await panelServer({
    MC_ROOM_SERVER_VERSION: "1.9.0",
    CHECK_FOR_UPDATES: "",
    IN_CONTAINER: "true",
    NODE_OPTIONS: `--import=${ANSWERED}`,
  });
  const owner = await browse(browser);
  try {
    await signIn(owner, server.address, "admin", server.password, PASSWORD);
    await button(owner, "Skip setup").click();
    const notice = owner.locator("mc-admin-update");
    await expect(notice).toContainText("Version 99.1.0 is out");
    await expect(notice).toContainText("This server runs 1.9.0.");
    await expect(notice.locator("pre")).toContainText("docker compose pull");
    await expect(notice.getByRole("link")).toHaveAttribute("href", `${RELEASES}/v99.1.0`);

    await owner.getByRole("link", { name: "Settings", exact: true }).click();
    const updates = owner.locator("mc-admin-settings-view .updates");
    await expect(updates).toContainText("1.9.0");
    await updates.locator("mc-switch-row").click();
    await expect(updates).toContainText("The server doesn't look for new versions.");

    await owner.getByRole("link", { name: "Overview", exact: true }).click();
    await expect(owner.getByRole("heading", { name: "Overview" })).toBeVisible();
    await expect(notice).toHaveCount(0);
  } finally {
    await owner.context().close();
    await server.stop();
  }
});
