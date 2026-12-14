/**
 * The official service's address: the one the game's saves and accounts are on, asked only for the key to check passes with
 * (`server-passes.ts`), and only by a server whose admin asks for a code or an account. The release build
 * (`scripts/build.mjs`) bakes it in; `OFFICIAL_SERVICE_URL` overrides it, and a run from source has none.
 */

declare const __MC_OFFICIAL_SERVICE_URL__: string | undefined;

const baked = typeof __MC_OFFICIAL_SERVICE_URL__ === "string" ? __MC_OFFICIAL_SERVICE_URL__ : "";

/** Null when there is none. */
export const officialService = (set = process.env.OFFICIAL_SERVICE_URL): string | null =>
  (set?.trim() || baked).replace(/\/+$/, "") || null;
