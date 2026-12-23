/**
 * The one real `AccountService`, built on first use. The Account page store calls `accountService()` (it is an
 * `AccountController`; `onChange` tells the store to redraw). Building it reads `localStorage` only: no Clerk, no fetch.
 * Not imported by `main.ts`, so a player who never opens the Account page pays nothing for it.
 */
import { detectPlatform, isNativeShell, openSignInPage } from "../../platform/platform.js";
import { syncServiceUrl } from "../../save-data/transfer-config.js";
import { syncService } from "../sync-wiring.js";
import { accountReturnUrl } from "./callback-url.js";
import { accountSite, accountsOffered } from "./accounts-offered.js";
import { AccountService, defaultDeviceInfo } from "./account-service.js";
import { loadClerk } from "./clerk-port.js";

let service: AccountService | null = null;

export function accountService(): AccountService {
  const native = isNativeShell();
  service ??= new AccountService({
    storage: localStorage,
    // Reached through a getter each time: a browser that blocks storage throws on the property itself.
    tabStorage: {
      getItem: (key) => globalThis.sessionStorage.getItem(key),
      setItem: (key, value) => globalThis.sessionStorage.setItem(key, value),
      removeItem: (key) => globalThis.sessionStorage.removeItem(key),
    },
    sync: syncService(),
    baseUrl: () => syncServiceUrl(),
    fetch: (...args) => globalThis.fetch(...args),
    // An installed app signs in on the website and has no use for Clerk, whatever key its build was given.
    publishableKey: !native && accountsOffered() ? import.meta.env.VITE_CLERK_PUBLISHABLE_KEY!.trim() : undefined,
    loadClerk,
    ...(native && accountsOffered()
      ? {
          app: {
            site: accountSite(),
            openBrowser: openSignInPage,
            now: () => Date.now(),
          },
        }
      : {}),
    isOnline: () => globalThis.navigator?.onLine !== false,
    device: () => defaultDeviceInfo(globalThis.navigator?.userAgent, detectPlatform()),
    currentUrl: () => globalThis.location.href,
    returnUrl: () => accountReturnUrl(globalThis.location.href),
    goTo: (url) => globalThis.location.assign(url),
    replaceUrl: (url) => globalThis.history.replaceState(globalThis.history.state, "", url),
  });
  return service;
}
