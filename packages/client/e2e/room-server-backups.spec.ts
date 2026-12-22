import { execSync, spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";

/**
 * The rooms' backups in a self-hosted server's panel (#1454). The server is the one-file build (`packages/room-server`),
 * run as an owner runs it with `ADMIN_PORT` set. The owner backs up a room, downloads the file, and restores it once
 * another room has opened: the dialog names both rooms, a no changes nothing, and a yes leaves only the first.
 */

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const OWNER_PASSWORD = "four random words here";
const PLAYERS_PASSWORD = "open sesame please";

const freePort = (): Promise<number> =>
  new Promise((resolve) => {
    const probe = createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => resolve(port));
    });
  });

interface Panel {
  readonly address: string;
  /** The first owner's one-time password, from the server's log. */
  readonly password: string;
  /** Opens a room, as a player's game does, and answers its code. */
  openRoom(): Promise<string>;
  stop(): Promise<void>;
}

async function panelServer(): Promise<Panel> {
  execSync('pnpm --filter "@mc/room-server..." build', { cwd: ROOT, stdio: "ignore" });
  const dir = mkdtempSync(join(tmpdir(), "mc-room-backups-"));
  const [port, adminPort] = [await freePort(), await freePort()];
  const server: ChildProcess = spawn(process.execPath, [join(ROOT, "packages/room-server/dist/room-server.mjs")], {
    env: {
      ...process.env,
      PORT: String(port),
      ADMIN_PORT: String(adminPort),
      HOST: "127.0.0.1",
      DATA_DIR: dir,
      SERVER_PASSWORD: PLAYERS_PASSWORD,
    },
  });
  const stop = async (): Promise<void> => {
    if (server.exitCode === null) {
      const gone = new Promise((done) => server.once("exit", done));
      server.kill();
      await gone;
    }
    rmSync(dir, { recursive: true, force: true });
  };
  let log = "";
  const password = await new Promise<string>((resolve, reject) => {
    const read = (chunk: Buffer) => {
      log += chunk.toString();
      const found = /one-time password (\S+)/.exec(log)?.[1];
      if (found && log.includes("Admin port listening")) resolve(found);
    };
    server.stdout?.on("data", read);
    server.stderr?.on("data", read);
    server.once("exit", () => reject(new Error(`the room server stopped:\n${log}`)));
  });
  const post = async (path: string, body: object, token = ""): Promise<Record<string, string>> => {
    const answer = await fetch(`http://127.0.0.1:${port}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
    if (!answer.ok) throw new Error(`${path}: ${answer.status} ${await answer.text()}`);
    return (await answer.json()) as Record<string, string>;
  };
  const openRoom = async (): Promise<string> => {
    const { token } = await post("/access", { password: PLAYERS_PASSWORD });
    return (await post("/room", { lobby: true }, token)).code!;
  };
  return { address: `http://127.0.0.1:${adminPort}`, password, openRoom, stop };
}

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const field = (page: Page, key: string) => page.locator(`mc-form-field[data-key="${key}"] input`);

test("an owner backs the rooms up, downloads the file and puts it back", async ({ browser }, info) => {
  test.skip(info.project.name !== "desktop", "a desktop context of its own");
  test.setTimeout(240_000);
  const server = await panelServer();
  const context = await browser.newContext({ locale: "en-US", viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  try {
    await page.goto(server.address);
    await field(page, "name").fill("admin");
    await field(page, "password").fill(server.password);
    await button(page, "Sign in").click();
    await expect(page.getByRole("heading", { name: "Choose a password" })).toBeVisible();
    await field(page, "password").fill(OWNER_PASSWORD);
    await field(page, "again").fill(OWNER_PASSWORD);
    await button(page, "Save and continue").click();
    await button(page, "Skip setup").click();
    await page.getByRole("link", { name: "Content", exact: true }).click();

    const storage = page.locator("mc-admin-storage");
    await button(page, "Back up now").click();
    await expect(storage).toContainText("there is nothing to back up");

    const first = await server.openRoom();
    const rooms = storage.locator(".rooms");
    await expect(rooms).toContainText(first, { timeout: 30_000 });
    await button(page, "Back up now").click();
    await expect(storage).toContainText("The rooms are backed up.");
    const downloading = page.waitForEvent("download");
    await storage
      .locator(".backups")
      .getByRole("button", { name: /^Download the backup from/ })
      .click();
    const download = await downloading;
    expect(download.suggestedFilename()).toMatch(/^rooms-\w+\.mcrooms$/);
    const file = info.outputPath("rooms.mcrooms");
    await download.saveAs(file);

    const second = await server.openRoom();
    await expect(rooms).toContainText(second, { timeout: 30_000 });
    const dialog = page.locator("mc-admin-dialog");
    const pick = storage.locator('input[type="file"]');
    await pick.setInputFiles(file);
    await expect(dialog).toContainText("Replace every room?");
    await expect(dialog).toContainText(first);
    await expect(dialog).toContainText(second);
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(rooms).toContainText(second);

    await pick.setInputFiles(file);
    await dialog.getByRole("button", { name: "Replace every room", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(storage).toContainText("The rooms are back as they were");
    await expect(rooms).toContainText(first);
    await expect(rooms).not.toContainText(second);

    await pick.setInputFiles({ name: "holiday.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a backup") });
    await expect(storage).toContainText("That file is not a backup of a room server.");
    await expect(dialog).toHaveCount(0);
  } finally {
    await context.close();
    await server.stop();
  }
});
