/**
 * The last address the app wrote: the one place that knows what the address is *meant* to be.
 *
 * Several modules write the address directly with `history.replaceState` (`platform/address-params.ts` for `?game=`,
 * `?room=` and `?watching=`, the link modules for `#join=` and `#watch=`, the router for the path). While the Back trap's
 * entry is on top, a browser Back moves `location` to the older entry underneath, whose query and hash are whatever they
 * were when the trap was pushed: reading `location` then would put a cleared `?game=` back, or lose a new one. So every
 * write is observed here, by wrapping `history.replaceState` and `pushState` once, and what the trap and the router read
 * is this record, never `location` after a popstate. Nothing that writes the address has to change.
 */
import type { AddressParts } from "./routes.js";

/** The slice of `window` this needs. */
export interface AddressHost {
  readonly location: AddressParts;
  readonly history: {
    readonly state: unknown;
    replaceState(data: unknown, unused: string, url?: string | URL | null): void;
    pushState(data: unknown, unused: string, url?: string | URL | null): void;
  };
}

export interface AddressTracker {
  /** The address as last written (or as loaded), in its three parts. */
  parts(): AddressParts;
  /** The same as one `path?query#hash` string, for `pushState`. */
  live(): string;
  /** Puts the original history methods back. */
  dispose(): void;
}

export const addressString = (parts: AddressParts): string => `${parts.pathname}${parts.search}${parts.hash}`;

export function trackAddress(host: AddressHost): AddressTracker {
  const read = (): AddressParts => ({
    pathname: host.location.pathname,
    search: host.location.search,
    hash: host.location.hash,
  });
  let last = read();
  const history = host.history;
  const originals = { replaceState: history.replaceState, pushState: history.pushState };
  for (const name of ["replaceState", "pushState"] as const) {
    const original = originals[name];
    history[name] = function (this: unknown, ...args: [unknown, string, (string | URL | null)?]) {
      original.apply(history, args);
      // After the call: the browser has resolved a relative or partial URL against the page.
      last = read();
    };
  }
  let done = false;
  return {
    parts: () => last,
    live: () => addressString(last),
    dispose: () => {
      if (done) return;
      done = true;
      history.replaceState = originals.replaceState;
      history.pushState = originals.pushState;
    },
  };
}
