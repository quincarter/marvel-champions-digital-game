import { existsSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

/**
 * The pure half of `vite-e2e-modules.ts` (the e2e build's source-module bridge and the shipped build's hook check),
 * here so its tests run with the client's.
 */

/** The e2e build's map of source path to entry chunk, which the preview server reads. */
export const E2E_MODULES_MANIFEST = "e2e-modules.json";

/**
 * The reserved namespaces of the dev and test hooks, all behind `__MC_TEST_HOOKS__` (`src/build-info.d.ts`). A shipped
 * build that carries anything in one has shipped a test hook, so the shipped build fails (`vite-e2e-modules.ts`):
 *  - in the code, any `__mc<Name>` identifier (`TEST_HOOK_NAMESPACE`): every `window.__mc*` test hook is named so.
 *    The only `__mc` names shipped code may use are the production bridges in `PRODUCTION_GLOBALS`. Plus the e2e
 *    build's own files (`E2E_BUILD_FILES`);
 *  - in the modules, any that renders code from a dev-only file (`DEV_MODULE_NAMESPACE`): `src/dev/`, the `dev-*.ts`
 *    fixtures (`src/store/dev-*.ts`, `campaign/dev-fixtures.ts`, `engine/dev-state-host.ts`) and the `?screen=` jumps
 *    (`scenes/boot-dev-jump.ts`). A `dev-hook.ts` is the exception: product code imports it to install a hook, which
 *    it gates itself, so its stub ships and its `__mc` hook name is what the code rule catches.
 * Name a new hook `__mc<Name>`, or a new dev-only file `dev-<name>.ts`, and the guard covers it with no list to keep.
 */
export const TEST_HOOK_NAMESPACE = /__mc[A-Z][\w$]*/g;

/**
 * The `__mc` globals that are not test hooks and ship on purpose: the Android shell's keyboard bridge
 * (`platform/native-keyboard.ts`) and the start-up record `index.html`'s watchdog reads (`ui/startup-watchdog.ts`).
 * Adding one here is a decision that the name is production code, not a hook.
 */
export const PRODUCTION_GLOBALS: readonly string[] = ["__mcKeyboard", "__mcBoot"];

/** The files only an e2e build writes. */
export const E2E_BUILD_FILES: readonly string[] = [E2E_MODULES_MANIFEST, "e2e-build.json"];

/** Module ids (forward slashes) of the dev-only source files. */
export const DEV_MODULE_NAMESPACE = /\/src\/dev\/|\/dev-(?!hook\.ts$)[^/]+\.ts$|\/boot-dev-jump\.ts$/;

/** What the hook guard reads of an output chunk: its code, and how much code each of its modules rendered. */
export interface HookGuardChunk {
  readonly fileName: string;
  readonly code: string;
  readonly modules: Readonly<Record<string, { readonly renderedLength: number }>>;
}

/** Each test hook a shipped chunk carries, as `<file>: <what>`; empty for a clean chunk. */
export function testHookLeaksIn(chunk: HookGuardChunk): string[] {
  const names = new Set(
    (chunk.code.match(TEST_HOOK_NAMESPACE) ?? []).filter((name) => !PRODUCTION_GLOBALS.includes(name)),
  );
  for (const file of E2E_BUILD_FILES) if (chunk.code.includes(file)) names.add(file);
  const modules = Object.entries(chunk.modules)
    .filter(([id, module]) => module.renderedLength > 0 && DEV_MODULE_NAMESPACE.test(posix(id.split("?")[0]!)))
    .map(([id]) => `dev module ${posix(id)}`);
  return [...[...names].sort(), ...modules.sort()].map((what) => `${chunk.fileName}: ${what}`);
}

/** A path with forward slashes, as Vite names modules. */
export const posix = (path: string): string => path.replaceAll("\\", "/");

/**
 * The e2e build's identity, a file beside its page (`{ "id": "<random>" }`, new on every `pnpm build:e2e`). A run that
 * reuses a server already on its port (`E2E_REUSE_SERVER=1`, `playwright.config.ts`) first checks that the server
 * serves this file with the id of the `dist-e2e/` on disk (`e2e/reused-server-check.ts`), so a leftover dev server, or
 * a preview of another checkout or an older build, can't stand in for this build.
 */
export const E2E_BUILD_ID_FILE = "e2e-build.json";

/**
 * Why a server found on the e2e port is not this build, or null when it is: `served` is what it answered for
 * `E2E_BUILD_ID_FILE` (null for no answer or not 200), `onDisk` that file in `dist-e2e/` (null when there is none).
 */
export function reusedServerProblem(served: string | null, onDisk: string | null): string | null {
  const idOf = (text: string | null): string | null => {
    if (text === null) return null;
    try {
      const id = (JSON.parse(text) as { id?: unknown }).id;
      return typeof id === "string" && id !== "" ? id : null;
    } catch {
      return null;
    }
  };
  const disk = idOf(onDisk);
  if (disk === null) return `there is no e2e build on disk (dist-e2e/${E2E_BUILD_ID_FILE}): run pnpm build:e2e first`;
  const server = idOf(served);
  if (server === null) {
    return `the server on the e2e port is not an e2e build (no ${E2E_BUILD_ID_FILE}): a dev server, or another app`;
  }
  if (server !== disk) return "the server on the e2e port serves another e2e build than the dist-e2e/ on disk";
  return null;
}

/** The client bundle's primary HTML entry (`vite.config.ts`'s `main` input): what tells it from a worker's sub-build. */
export const E2E_CLIENT_ENTRY = "/index.html";

/** What `generateBundle` sees of an output file, as far as the manifest needs. */
export interface E2eBundleFile {
  readonly type: "chunk" | "asset";
  readonly fileName: string;
  readonly isEntry?: boolean;
  readonly facadeModuleId?: string | null;
  readonly exports?: readonly string[];
}

export type E2eModulesManifest = Record<string, { file: string; exports: string[] }>;

/**
 * The e2e build's manifest (source path to entry chunk) for one bundle, or null for a bundle that is not the client's
 * (a worker's sub-build, which carries none of the entries). Only the bundle whose entries include the primary HTML
 * entry is the client's, and it must hold an entry chunk for every requested module: one missing, or all of them,
 * throws, so a change to the entries or the plugins can't quietly skip the manifest.
 */
export function e2eManifestOf(files: Iterable<E2eBundleFile>, requested: readonly string[]): E2eModulesManifest | null {
  const entries = [...files].filter((file) => file.type === "chunk" && file.isEntry && file.facadeModuleId);
  if (!entries.some((file) => posix(file.facadeModuleId!).endsWith(E2E_CLIENT_ENTRY))) return null;
  const wanted = new Set(requested);
  const modules: E2eModulesManifest = {};
  for (const file of entries) {
    const source = posix(file.facadeModuleId!);
    if (wanted.has(source)) modules[source] = { file: file.fileName, exports: [...(file.exports ?? [])] };
  }
  const unmapped = requested.filter((path) => !modules[path]);
  if (unmapped.length > 0) throw new Error(`e2e build: no entry chunk for:\n  ${unmapped.join("\n  ")}`);
  return modules;
}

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

/**
 * The preview server's view of the e2e manifest, bound to the build id: each look first reads the build's
 * `E2E_BUILD_ID_FILE` (small) and reloads the manifest whenever the id has changed, so a `pnpm build:e2e` under a
 * running preview never serves the older build's module map. `read` gives a file of the build output by name.
 */
export function e2eManifestReader(read: (file: string) => string): () => E2eModulesManifest {
  let cached: { id: string; modules: E2eModulesManifest } | null = null;
  return () => {
    const id = read(E2E_BUILD_ID_FILE);
    if (cached?.id !== id) cached = { id, modules: JSON.parse(read(E2E_MODULES_MANIFEST)) as E2eModulesManifest };
    return cached.modules;
  };
}
