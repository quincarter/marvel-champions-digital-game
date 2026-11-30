// src/save-data/transfer-config.ts
/**
* Where the save-transfer Worker lives. CI sets `VITE_SYNC_URL` at build time: production gets the workers.dev address
* `https://mc-sync.<subdomain>.workers.dev`, previews `https://mc-sync-staging.<subdomain>.workers.dev`. On the dev
* server and in the e2e build the default is `wrangler dev`'s own address (`pnpm dev:sync`). Anywhere else, with nothing set, there is no service and
* the transfer screens say so rather than guess a host.
*/
var DEV_SYNC_URL = "http://localhost:8787";
/** The build's own settings: its `VITE_SYNC_URL`, and the local Worker on the dev server and in the e2e build. */
var BUILD_ENV = {
	VITE_SYNC_URL: void 0,
	DEV: true
};
function syncServiceUrl(env = BUILD_ENV) {
	const configured = env.VITE_SYNC_URL?.trim();
	if (configured) return configured.replace(/\/+$/, "");
	return env.DEV ? DEV_SYNC_URL : null;
}
export { syncServiceUrl as t };
