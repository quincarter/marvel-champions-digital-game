/**
 * Where the save-transfer Worker lives. CI sets `VITE_SYNC_URL` at build time: production gets the workers.dev address
 * `https://mc-sync.<subdomain>.workers.dev`, previews `https://mc-sync-staging.<subdomain>.workers.dev`. On the dev
 * server and in the e2e build the default is `wrangler dev`'s own address (`pnpm dev:sync`). Anywhere else, with nothing set, there is no service and
 * the transfer screens say so rather than guess a host.
 *
 * The dev server and the e2e build also take an address at run time (#1476): each Playwright worker runs its own fake
 * sync service on a port of its own and tells its pages where (`runtimeSyncUrl`). A shipped build never reads one.
 */

import { DEV_SYNC_URL } from "./dev-sync-url.js";

export { DEV_SYNC_URL };

export interface SyncEnv {
  readonly VITE_SYNC_URL?: string | undefined;
  /** The local Worker is the default: on wherever the dev and test hooks are (`__MC_TEST_HOOKS__`). */
  readonly DEV?: boolean;
  /** The address a test gave the page at run time (`runtimeSyncUrl`). Used only where `DEV` is on. */
  readonly RUNTIME_SYNC_URL?: string | null;
}

/** What a worker's name carries after its own name when its page was given an address at run time (`workerName`). */
const NAME_MARK = " sync=";

/**
 * The sync address a test gave this page or worker at run time, or null (#1476). A page reads `window.__mcSyncUrl`,
 * which a test sets before the app loads; a worker can't see its page's globals, so it reads what its page added to its
 * name (`workerName`). Only an http(s) address counts. Reached only behind `__MC_TEST_HOOKS__`, so a shipped build
 * drops it.
 */
export function runtimeSyncUrl(scope: object = globalThis): string | null {
  const here = scope as { readonly __mcSyncUrl?: unknown; readonly name?: unknown; readonly document?: unknown };
  let given: string | null = null;
  if (typeof here.__mcSyncUrl === "string") given = here.__mcSyncUrl;
  else if (here.document === undefined && typeof here.name === "string") {
    const at = here.name.lastIndexOf(NAME_MARK);
    if (at >= 0) given = here.name.slice(at + NAME_MARK.length);
  }
  if (given === null) return null;
  try {
    const url = new URL(given);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return `${url.origin}${url.pathname.replace(/\/+$/, "")}`;
  } catch {
    return null;
  }
}

/**
 * A worker's `name` for `new Worker`: in the dev server and the e2e build it carries the page's run-time sync address
 * (`runtimeSyncUrl`), so the worker uses the same one. Every worker whose code reaches `syncServiceUrl` is named so.
 */
export function workerName(name: string): string {
  if (!__MC_TEST_HOOKS__) return name;
  const url = runtimeSyncUrl();
  return url === null ? name : `${name}${NAME_MARK}${url}`;
}

/** The build's own settings: its `VITE_SYNC_URL`, and the local Worker on the dev server and in the e2e build. */
const buildEnv = (): SyncEnv => ({
  VITE_SYNC_URL: import.meta.env.VITE_SYNC_URL,
  DEV: __MC_TEST_HOOKS__,
  RUNTIME_SYNC_URL: __MC_TEST_HOOKS__ ? runtimeSyncUrl() : null,
});

export function syncServiceUrl(env: SyncEnv = buildEnv()): string | null {
  if (env.DEV && env.RUNTIME_SYNC_URL) return env.RUNTIME_SYNC_URL;
  const configured = env.VITE_SYNC_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  return env.DEV ? DEV_SYNC_URL : null;
}

/**
 * The address the dev server and the e2e build take for the local Worker: the run-time one when a test gave one, else
 * `DEV_SYNC_URL`. A shipped build reads no run-time address, so it is `DEV_SYNC_URL` there.
 */
export function devSyncUrl(env: SyncEnv = buildEnv()): string {
  return (env.DEV && env.RUNTIME_SYNC_URL) || DEV_SYNC_URL;
}
