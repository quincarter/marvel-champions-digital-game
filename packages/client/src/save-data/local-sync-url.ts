/**
 * The local Worker's address (`wrangler dev`, `pnpm dev:sync`): the dev server's and the e2e build's sync service
 * unless a test gives another at run time (`transfer-config.ts`). On its own, with no build-time globals, so the e2e
 * helpers that run in Node can import it too.
 */
export const DEV_SYNC_URL = "http://localhost:8787";
