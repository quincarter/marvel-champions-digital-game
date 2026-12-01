/**
 * The Android or iOS app coming to the front or going to the background, as the shell reports it (`@capacitor/app`'s
 * `appStateChange`). A WebView is not sure to raise `visibilitychange` when the player switches apps, so device sync
 * listens here too: a pull when the app comes back, a push of waiting changes when it goes (a game finished on a
 * tablet that was closed at once could leave the phone's stats behind; reported on Discord, 2026-11-29).
 *
 * Elsewhere (the web, the desktop app, an APK built before the App plugin) there is nothing to listen to and the
 * listener is never called. The plugin is loaded only where it exists, as `platform/app-links.ts` does.
 */
import { hasAppPlugin } from "./app-links.js";
import { detectPlatform, type Platform } from "./platform.js";

/** What the shell's App plugin offers, as far as this needs it. */
export interface AppStateSource {
  addListener(
    event: "appStateChange",
    listener: (state: { readonly isActive: boolean }) => void,
  ): Promise<{ remove(): Promise<void> | void }>;
}

async function capacitorApp(): Promise<AppStateSource> {
  const { App } = await import("@capacitor/app");
  // Wrapped, never returned bare: the plugin is a proxy that answers every property, `then` included, so this async
  // function's promise, resolved with it, called `App.then()`. The native side rejects that ("App.then()" is not
  // implemented on android / on ios), and the unhandled rejection stopped the app before its first screen (#1085).
  return { addListener: (event, listener) => App.addListener(event, listener) };
}

/** The source for this build, or null where the shell reports no app state. */
export function appStateSourceFor(
  platform: Platform = detectPlatform(),
  hasPlugin: () => boolean = hasAppPlugin,
): Promise<AppStateSource> | null {
  return platform === "capacitor" && hasPlugin() ? capacitorApp() : null;
}

/**
 * Calls `listener(true)` when the app comes to the front and `listener(false)` when it goes to the background, until
 * the returned function is called; nothing is reported after that, even while the plugin is still loading or its
 * listener still registering. Never throws, and never leaves a rejection unhandled: a plugin that fails to load or to
 * register just reports nothing, and a listener that fails to come off is let go.
 */
export function onAppStateChange(
  listener: (active: boolean) => void,
  source: Promise<AppStateSource> | null = appStateSourceFor(),
): () => void {
  if (!source) return () => {};
  let stopped = false;
  let remove: (() => void) | null = null;
  const release = (handle: { remove(): Promise<void> | void }): void => {
    try {
      void Promise.resolve(handle.remove()).catch(() => {});
    } catch {
      // A synchronous throw from the native side: the listener is gone with the page anyway.
    }
  };
  void source
    .then((app) => {
      // Stopped while the plugin loaded: nothing to listen for.
      if (stopped) return null;
      return app.addListener("appStateChange", (state) => {
        if (!stopped) listener(state.isActive);
      });
    })
    .then((handle) => {
      if (handle === null) return;
      if (stopped) release(handle);
      else remove = () => release(handle);
    })
    .catch(() => {});
  return () => {
    stopped = true;
    remove?.();
    remove = null;
  };
}
