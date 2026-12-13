import { mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { abandonedRunFolders, RUN_FOLDER_PREFIX } from "../src/dev/e2e-run-folders.js";

/**
 * The computer's temp folder, read before a setup below points this process at a run's own (UI mode runs the setup
 * again). macOS's is a long path, and a browser's socket inside a run folder there would pass the 104-byte limit.
 */
const SHARED_TEMP = process.platform === "darwin" ? "/tmp" : tmpdir();

/** What Node, Playwright and the browsers read the system temp folder from, across platforms. */
const TEMP_VARIABLES = ["TEMP", "TMP", "TMPDIR"];

/** Deletes what it can: a file a browser or a virus scanner still holds must not fail a run that passed. */
function remove(path: string): void {
  try {
    rmSync(path, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
  } catch (error) {
    console.warn(`e2e: could not delete ${path}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/** When `name` in the shared temp folder last changed; now for one that can't be read, so it is left alone. */
function changedAt(name: string, now: number): number {
  try {
    return statSync(join(SHARED_TEMP, name)).mtimeMs;
  } catch {
    return now;
  }
}

function sweepAbandonedRuns(now: number): void {
  const entries = readdirSync(SHARED_TEMP)
    .filter((name) => name.startsWith(RUN_FOLDER_PREFIX))
    .map((name) => ({ name, changedAt: changedAt(name, now) }));
  for (const name of abandonedRunFolders(entries, now)) remove(join(SHARED_TEMP, name));
}

/**
 * Global setup (`playwright.config.ts`): gives the run a temp folder of its own, which the teardown it returns deletes.
 * The workers and their browsers inherit it as the system temp folder, so a spec's `tmpdir()` and Playwright's browser
 * profiles both land in it, and neither a failed spec nor a browser that didn't start leaves anything behind. A killed
 * run skips its teardown; a later run deletes that folder.
 */
export default function setup(): () => void {
  sweepAbandonedRuns(Date.now());
  // Playwright's compiled specs are shared by every run: keep them where it puts them, or each run compiles them again.
  if (!process.env.PLAYWRIGHT_TRANSFORM_CACHE_DIR && !process.env.PWTEST_CACHE_DIR) {
    const user = process.platform === "win32" ? "" : `-${process.geteuid?.()}`;
    process.env.PLAYWRIGHT_TRANSFORM_CACHE_DIR = join(tmpdir(), `playwright-transform-cache${user}`);
  }
  const root = mkdtempSync(join(SHARED_TEMP, RUN_FOLDER_PREFIX));
  const before = TEMP_VARIABLES.map((name) => [name, process.env[name]] as const);
  for (const name of TEMP_VARIABLES) process.env[name] = root;
  return () => {
    // An editor's test server lives on after the teardown, and must not keep a temp folder that is gone.
    for (const [name, value] of before) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    remove(root);
  };
}
