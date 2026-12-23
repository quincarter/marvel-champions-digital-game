import { execSync, spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, type Browser, type Page } from "@playwright/test";

/**
 * A self-hosted server with its admin panel, for a spec: the one-file build (`packages/room-server`) with the panel baked
 * in, run as an owner runs it with `ADMIN_PORT` set.
 */

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));

const freePort = (): Promise<number> =>
  new Promise((resolve) => {
    const probe = createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => resolve(port));
    });
  });

export interface Panel {
  readonly address: string;
  /** Where the players' games reach it. */
  readonly players: string;
  /** The first owner's one-time password, from the server's log. */
  readonly password: string;
  stop(): Promise<void>;
}

/** Longer than any build takes: a lock this old was left by a run that was stopped. */
const BUILD_LOCK_MS = 180_000;

/**
 * Builds the server and copies its one file to `to`. Specs run side by side and the build empties its folders first, so
 * they take turns, and each runs its own copy.
 */
async function buildServer(to: string): Promise<void> {
  const lock = join(ROOT, "node_modules", ".mc-room-server-build.lock");
  for (;;) {
    try {
      mkdirSync(lock);
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      const since = statSync(lock, { throwIfNoEntry: false })?.mtimeMs;
      if (since !== undefined && Date.now() - since > BUILD_LOCK_MS) rmSync(lock, { recursive: true, force: true });
      else await new Promise((next) => setTimeout(next, 250));
    }
  }
  try {
    execSync('pnpm --filter "@mc/room-server..." build', { cwd: ROOT, stdio: "pipe" });
    copyFileSync(join(ROOT, "packages/room-server/dist/room-server.mjs"), to);
  } finally {
    rmSync(lock, { recursive: true, force: true });
  }
}

/** Starts one. `env`: more of its environment. It never asks GitHub for a newer version unless that says so. */
export async function panelServer(env: Record<string, string> = {}): Promise<Panel> {
  const dir = mkdtempSync(join(tmpdir(), "mc-room-panel-"));
  const file = join(dir, "room-server.mjs");
  await buildServer(file);
  const [port, adminPort] = [await freePort(), await freePort()];
  const server: ChildProcess = spawn(process.execPath, [file], {
    env: {
      ...process.env,
      PORT: String(port),
      ADMIN_PORT: String(adminPort),
      HOST: "127.0.0.1",
      DATA_DIR: dir,
      CHECK_FOR_UPDATES: "false",
      ...env,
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
  return { address: `http://127.0.0.1:${adminPort}`, players: `http://127.0.0.1:${port}`, password, stop };
}

export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
export const field = (page: Page, key: string) => page.locator(`mc-form-field[data-key="${key}"] input`);

/** The first sign-in: with the one-time password, then `next` as their own. */
export async function signIn(page: Page, address: string, name: string, password: string, next: string): Promise<void> {
  await page.goto(address);
  await field(page, "name").fill(name);
  await field(page, "password").fill(password);
  await button(page, "Sign in").click();
  await expect(page.getByRole("heading", { name: "Choose a password" })).toBeVisible();
  await field(page, "password").fill(next);
  await field(page, "again").fill(next);
  await button(page, "Save and continue").click();
}

export const browse = async (browser: Browser): Promise<Page> =>
  (await browser.newContext({ locale: "en-US", viewport: { width: 1280, height: 800 } })).newPage();
