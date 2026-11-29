import { readFileSync } from "node:fs";
import { join } from "node:path";
import { E2E_BUILD_ID_FILE, reusedServerProblem } from "../src/dev/e2e-modules.js";

/**
 * Global setup for a run that reuses a server on the e2e port (`E2E_REUSE_SERVER=1`, `playwright.config.ts`): fails
 * the run unless that server serves the `dist-e2e/` on disk, so a leftover dev server or a preview of another build
 * is never tested in its place.
 */
export default async function reusedServerCheck(): Promise<void> {
  const port = Number(process.env.E2E_PORT ?? "5193");
  let onDisk: string | null = null;
  try {
    onDisk = readFileSync(join(import.meta.dirname, "..", "dist-e2e", E2E_BUILD_ID_FILE), "utf8");
  } catch {
    onDisk = null;
  }
  let served: string | null = null;
  try {
    const response = await fetch(`http://localhost:${port}/${E2E_BUILD_ID_FILE}`, { cache: "no-store" });
    served = response.ok ? await response.text() : null;
  } catch {
    served = null;
  }
  const problem = reusedServerProblem(served, onDisk);
  if (problem) throw new Error(`E2E_REUSE_SERVER: ${problem}. Stop that server, or run without E2E_REUSE_SERVER.`);
}
