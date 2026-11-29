/**
 * Where the save-transfer Worker lives. CI sets `VITE_SYNC_URL` at build time: production gets the workers.dev address
 * `https://mc-sync.<subdomain>.workers.dev`, previews `https://mc-sync-staging.<subdomain>.workers.dev`. On the dev
 * server and in the e2e build the default is `wrangler dev`'s own address (`pnpm dev:sync`). Anywhere else, with nothing set, there is no service and
 * the transfer screens say so rather than guess a host.
 */

export const DEV_SYNC_URL = "http://localhost:8787";

export interface SyncEnv {
  readonly VITE_SYNC_URL?: string | undefined;
  /** The local Worker is the default: on wherever the dev and test hooks are (`__MC_TEST_HOOKS__`). */
  readonly DEV?: boolean;
}

/** The build's own settings: its `VITE_SYNC_URL`, and the local Worker on the dev server and in the e2e build. */
const BUILD_ENV: SyncEnv = { VITE_SYNC_URL: import.meta.env.VITE_SYNC_URL, DEV: __MC_TEST_HOOKS__ };

export function syncServiceUrl(env: SyncEnv = BUILD_ENV): string | null {
  const configured = env.VITE_SYNC_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  return env.DEV ? DEV_SYNC_URL : null;
}
