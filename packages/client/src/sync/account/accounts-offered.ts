/**
 * Whether this build offers accounts at all (issue #1159). The website needs a Clerk publishable key
 * (`VITE_CLERK_PUBLISHABLE_KEY`); an installed app signs in through the website (issue #1482), so it needs only the sync
 * service its code is redeemed at. Small enough for a screen to ask without loading anything of accounts.
 */
import { isNativeShell } from "../../platform/platform.js";
import { syncServiceUrl } from "../../save-data/transfer-config.js";
import { GAME_URL } from "../../site/site-urls.js";

export const accountsOffered = (native: boolean = isNativeShell()): boolean =>
  native ? syncServiceUrl() !== null : Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim());

/**
 * The website an installed app signs in on: the released game's, or the preview's own for a pull request's app build
 * (`scripts/preview-account-site.mjs`), since both must talk to the same sync service.
 */
export const accountSite = (configured: string | undefined = import.meta.env.VITE_ACCOUNT_SITE_URL): string =>
  configured?.trim() || GAME_URL;
