import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** The run's own scratch folder, set by the global setup below and inherited by every worker. */
const RUN_FOLDER = "MC_E2E_TEMP";
const RUN_PREFIX = "mc-e2e-run-";
const ABANDONED_AFTER_MS = 24 * 60 * 60 * 1000;

/**
 * A new scratch folder for a spec, inside the run's own. Specs make their temp folders here and not with a bare
 * `mkdtempSync(join(tmpdir(), …))`, so one a spec never deletes (it failed, timed out or forgot) still goes when the
 * run ends.
 */
export function tempFolder(prefix: string): string {
  return mkdtempSync(join(runTempRoot(), prefix));
}

/** Where a run's scratch folders go: for a helper that makes its own (`stagePackSource`). */
export function runTempRoot(): string {
  const root = process.env[RUN_FOLDER] ?? tmpdir();
  mkdirSync(root, { recursive: true });
  return root;
}

/** Deletes what it can: a file a browser or a virus scanner still holds must not fail a run that passed. */
function remove(path: string): void {
  try {
    rmSync(path, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
  } catch (error) {
    console.warn(`e2e: could not delete ${path}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/** Run folders left by runs that were killed before their teardown. A day old, so never one of a run still going. */
function sweepAbandonedRuns(now: number): void {
  for (const name of readdirSync(tmpdir())) {
    if (!name.startsWith(RUN_PREFIX)) continue;
    const path = join(tmpdir(), name);
    const made = statSync(path, { throwIfNoEntry: false })?.mtimeMs;
    if (made !== undefined && now - made > ABANDONED_AFTER_MS) remove(path);
  }
}

/** Global setup (`playwright.config.ts`): one scratch folder per run, deleted by the teardown it returns. */
export default function setup(): () => void {
  sweepAbandonedRuns(Date.now());
  const root = mkdtempSync(join(tmpdir(), RUN_PREFIX));
  process.env[RUN_FOLDER] = root;
  return () => remove(root);
}
