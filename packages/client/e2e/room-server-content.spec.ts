import { createServer } from "node:net";
import { expect, test } from "@playwright/test";
import { player, useServer } from "./room-server-helpers.js";
import { browse, button, panelServer, signIn } from "./room-server-panel-helpers.js";
import { clickStop, waitForScene } from "./wave6-helpers-a.js";

/**
 * What a self-hosted server's owner says about its rooms (#1454), from the admin panel's Content page into the game: the
 * welcome message in the lobby's chat, and the rule for mods in the table settings. The mod is added by its ID, so the
 * spec needs no mod store.
 */

const SERVER_PASSWORD = "friday night";
const WELCOME = "Welcome! Be kind, and say so if you have to leave early.";

const freePort = (): Promise<number> =>
  new Promise((resolve) => {
    const probe = createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => resolve(port));
    });
  });

test("an owner's welcome message and mods rule reach a host's lobby", async ({ browser, baseURL }, info) => {
  test.skip(info.project.name !== "desktop", "two desktop contexts");
  test.setTimeout(240_000);
  const port = String(await freePort());
  const { origin } = new URL(baseURL!);
  const server = await panelServer({ PORT: port, SERVER_PASSWORD, ALLOWED_ORIGINS: origin });
  const owner = await browse(browser);
  const host = await player(browser, baseURL!, "Mara");
  try {
    await signIn(owner, server.address, "admin", server.password, "four random words here");
    await button(owner, "Skip setup").click();
    await owner.getByRole("link", { name: "Content", exact: true }).click();
    await owner.locator("mc-admin-welcome textarea").fill(WELCOME);
    await button(owner, "Save message").click();
    await expect(owner.getByText("Message saved.")).toBeVisible();

    const mods = owner.locator("mc-admin-room-mods");
    await mods.getByText("Only mods I choose", { exact: true }).click();
    await mods.locator("mc-search-field input").fill("a-mod-of-my-own");
    await button(owner, "Add a-mod-of-my-own").click();
    await expect(mods.locator("ul.chosen")).toContainText("a-mod-of-my-own");

    await useServer(host, `http://127.0.0.1:${port}`, SERVER_PASSWORD);
    await clickStop(host, "host", "Online");
    await waitForScene(host, "RoomLobby", 60_000);
    // At this size the chat is behind its button, which says there is something to read.
    const chat = host.getByRole("button", { name: /^Chat/ });
    await expect(host.locator("mc-lobby-chat-pill .badge")).toHaveText("1", { timeout: 30_000 });
    await chat.click();
    const line = host.locator("mc-chat-lines .line[data-server]");
    await expect(line).toHaveCount(1, { timeout: 30_000 });
    await expect(line).toContainText("Server");
    await expect(line).toContainText(WELCOME);
    await expect(host.locator("body")).toContainText("Whoever runs this server chose which mods rooms can use.");
  } finally {
    await host.context().close();
    await owner.context().close();
    await server.stop();
  }
});
