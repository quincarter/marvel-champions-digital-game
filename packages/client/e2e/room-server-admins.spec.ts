import { execSync, spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Browser, type Page } from "@playwright/test";

/**
 * A self-hosted server's admins, managed in its panel (#1454). The server is the one-file build (`packages/room-server`),
 * with the panel baked in, run as an owner runs it with `ADMIN_PORT` set. The owner adds a moderator, who signs in with
 * the one-time password, chooses their own and has no Admins page; the owner then turns them off and removes them.
 */

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const OWNER_PASSWORD = "four random words here";
const MODERATOR_PASSWORD = "another four words here";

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
  stop(): Promise<void>;
}

async function panelServer(): Promise<Panel> {
  execSync('pnpm --filter "@mc/room-server..." build', { cwd: ROOT, stdio: "ignore" });
  const dir = mkdtempSync(join(tmpdir(), "mc-room-admins-"));
  const [port, adminPort] = [await freePort(), await freePort()];
  const server: ChildProcess = spawn(process.execPath, [join(ROOT, "packages/room-server/dist/room-server.mjs")], {
    env: { ...process.env, PORT: String(port), ADMIN_PORT: String(adminPort), HOST: "127.0.0.1", DATA_DIR: dir },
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
  return { address: `http://127.0.0.1:${adminPort}`, password, stop };
}

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const field = (page: Page, key: string) => page.locator(`mc-form-field[data-key="${key}"] input`);

async function signIn(page: Page, address: string, name: string, password: string, next: string): Promise<void> {
  await page.goto(address);
  await field(page, "name").fill(name);
  await field(page, "password").fill(password);
  await button(page, "Sign in").click();
  await expect(page.getByRole("heading", { name: "Choose a password" })).toBeVisible();
  await field(page, "password").fill(next);
  await field(page, "again").fill(next);
  await button(page, "Save and continue").click();
}

const browse = async (browser: Browser): Promise<Page> =>
  (await browser.newContext({ locale: "en-US", viewport: { width: 1280, height: 800 } })).newPage();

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
