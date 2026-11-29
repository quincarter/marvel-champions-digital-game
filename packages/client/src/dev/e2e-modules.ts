import { existsSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

/**
 * The pure half of `vite-e2e-modules.ts` (the e2e build's source-module bridge and the shipped build's hook check),
 * here so its tests run with the client's.
 */

/** The e2e build's map of source path to entry chunk, which the preview server reads. */
export const E2E_MODULES_MANIFEST = "e2e-modules.json";

/**
 * Names only the dev and test hooks put in a bundle, all behind `__MC_TEST_HOOKS__`: a shipped build that has one
 * has shipped a test hook.
 */
export const TEST_HOOK_MARKERS: readonly string[] = [
  "__mcResetForTest",
  "__mcBuildFlags",
  "__mcGame",
  "__mcCampaign",
  "__mcFocusState",
  "__mcTableSetupDebug",
  E2E_MODULES_MANIFEST,
];

/** A path with forward slashes, as Vite names modules. */
export const posix = (path: string): string => path.replaceAll("\\", "/");

export interface E2eModulePaths {
  /** Absolute source paths, forward slashes, sorted. */
  readonly found: readonly string[];
  /** `<spec>: <path>` for each named module that is not on disk. */
  readonly missing: readonly string[];
}

/** The source paths the specs import, from the text of the e2e files. */
export function e2eModulePaths(
  client: string,
  files: readonly { readonly path: string; readonly text: string }[],
  devStoreFiles: readonly string[],
  exists: (path: string) => boolean = existsSync,
): E2eModulePaths {
  const named = new Map<string, string>();
  for (const { path, text } of files) {
    const where = posix(relative(client, path));
    for (const match of text.matchAll(/["'`](\/src\/[\w./-]+\.ts)["'`]/g))
      named.set(posix(join(client, match[1]!)), where);
    for (const match of text.matchAll(/resolve\(\s*import\.meta\.dirname\s*,\s*["'`]([^"'`]+\.ts)["'`]\s*\)/g)) {
      named.set(posix(resolve(dirname(path), match[1]!)), where);
    }
  }
  for (const file of devStoreFiles) named.set(posix(file), "src/store");
  const found: string[] = [];
  const missing: string[] = [];
  for (const [path, where] of named) {
    if (exists(path)) found.push(path);
    else missing.push(`${where}: ${path}`);
  }
  return { found: found.sort(), missing: missing.sort() };
}

/** The source file a `/src/...` or `/@fs/...` request names, or null for any other URL. */
export function requestedSource(client: string, url: string): string | null {
  const path = decodeURIComponent(url.split("?")[0] ?? "");
  if (path.startsWith("/src/")) return posix(join(client, path));
  if (path.startsWith("/@fs/")) return posix(path.slice("/@fs/".length)).replace(/^\/(?=[A-Za-z]:\/)/, "");
  return null;
}

/** The markers `code` carries: empty for a shipped chunk. */
export function testHookMarkersIn(code: string): string[] {
  return TEST_HOOK_MARKERS.filter((marker) => code.includes(marker));
}
