/** Build-time variables the client reads from `import.meta.env` beyond Vite's own. */
interface ImportMetaEnv {
  /** Base URL of the save-transfer Worker (`save-data/transfer-config.ts`). Unset in dev uses the local Worker. */
  readonly VITE_SYNC_URL?: string;
  /** Clerk's publishable key for optional accounts (`sync/account/`). Unset: accounts are not offered. */
  readonly VITE_CLERK_PUBLISHABLE_KEY?: string;
  /** The website an installed app's sign-in opens (`sync/account/accounts-offered.ts`). Unset: the released game's. */
  readonly VITE_ACCOUNT_SITE_URL?: string;
}
