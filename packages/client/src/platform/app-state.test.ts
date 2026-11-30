import { describe, expect, it, vi } from "vitest";
import { appStateSourceFor, onAppStateChange, type AppStateSource } from "./app-state.js";

type StateListener = (state: { readonly isActive: boolean }) => void;

// The native App plugin as Capacitor hands it over: a proxy that answers every property with a native call, `then`
// included. The native side has no `then` (#1085: "App.then()" is not implemented on ios), so an accidental call is
// recorded and settles the promise that called it as rejected, at once: the regression fails fast and cleanly.
const native = vi.hoisted(() => ({
  calls: [] as string[],
  listeners: [] as ((state: { readonly isActive: boolean }) => void)[],
  removed: 0,
}));
vi.mock("@capacitor/app", () => ({
  App: new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (typeof prop !== "string") return undefined;
        if (prop === "then")
          return (_resolve: unknown, reject: (reason: unknown) => void) => {
            native.calls.push("then");
            reject(new Error('"App.then()" is not implemented on ios'));
          };
        if (prop === "addListener")
          return (_event: string, fn: StateListener) => {
            native.calls.push("addListener");
            native.listeners.push(fn);
            return Promise.resolve({
              remove: () => {
                native.calls.push("remove");
                native.removed++;
                native.listeners = native.listeners.filter((other) => other !== fn);
                return Promise.resolve();
              },
            });
          };
        return () => {
          native.calls.push(prop);
          return Promise.reject(new Error(`"App.${prop}()" is not implemented on ios`));
        };
      },
    },
  ),
}));

const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

/** A plugin whose `addListener` resolves when `register()` is called, and whose `remove` can be made to fail. */
function fakeApp(options: { removeFails?: "reject" | "throw" } = {}) {
  let listener: StateListener | null = null;
  let registered = 0;
  let removed = 0;
  let register: (() => void) | null = null;
  const handle = {
    remove: (): Promise<void> => {
      removed++;
      listener = null;
      if (options.removeFails === "throw") throw new Error("native remove threw");
      if (options.removeFails === "reject") return Promise.reject(new Error("native remove rejected"));
      return Promise.resolve();
    },
  };
  const app: AppStateSource = {
    addListener: (_event, fn) => {
      registered++;
      listener = fn;
      return new Promise((resolve) => {
        register = () => resolve(handle);
      });
    },
  };
  return {
    app,
    fire: (isActive: boolean) => listener?.({ isActive }),
    register: () => register?.(),
    registered: () => registered,
    removed: () => removed,
  };
}

describe("onAppStateChange", () => {
  it("reports the app coming to the front and going to the background", async () => {
    const fake = fakeApp();
    const seen: boolean[] = [];
    onAppStateChange((active) => seen.push(active), Promise.resolve(fake.app));
    await flush();
    fake.register();
    await flush();
    fake.fire(false);
    fake.fire(true);
    expect(seen).toEqual([false, true]);
  });

  it("never registers when stopped before the plugin has loaded", async () => {
    const fake = fakeApp();
    const stop = onAppStateChange(() => {}, Promise.resolve(fake.app));
    stop();
    await flush();
    expect(fake.registered()).toBe(0);
  });

  it("reports nothing once stopped while the listener is still registering, and takes it off when it lands", async () => {
    const fake = fakeApp();
    const seen: boolean[] = [];
    const stop = onAppStateChange((active) => seen.push(active), Promise.resolve(fake.app));
    await flush();
    expect(fake.registered()).toBe(1);
    stop();
    fake.fire(true);
    fake.register();
    await flush();
    expect(seen).toEqual([]);
    expect(fake.removed()).toBe(1);
  });

  it("lets a listener go when taking it off fails, without an unhandled rejection", async () => {
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    try {
      for (const removeFails of ["reject", "throw"] as const) {
        const fake = fakeApp({ removeFails });
        const stop = onAppStateChange(() => {}, Promise.resolve(fake.app));
        await flush();
        fake.register();
        await flush();
        expect(() => stop()).not.toThrow();
        await flush();
        expect(fake.removed()).toBe(1);
      }
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off("unhandledRejection", unhandled);
    }
  });

  it("does nothing where there is no source or the plugin fails to load", async () => {
    expect(() => onAppStateChange(() => {}, null)()).not.toThrow();
    const stop = onAppStateChange(() => {}, Promise.reject(new Error("no plugin")));
    await flush();
    expect(() => stop()).not.toThrow();
  });
});

describe("appStateSourceFor", () => {
  it("is only the Android or iOS app with the App plugin", () => {
    expect(appStateSourceFor("web", () => true)).toBeNull();
    expect(appStateSourceFor("tauri", () => true)).toBeNull();
    expect(appStateSourceFor("capacitor", () => false)).toBeNull();
  });
});

describe("the iOS and Android App plugin (#1085)", () => {
  it("loads without calling App.then(), hears the native app state, and takes its listener off", async () => {
    const seen: boolean[] = [];
    const stop = onAppStateChange(
      (active) => seen.push(active),
      appStateSourceFor("capacitor", () => true),
    );
    // The plugin's module loads through a dynamic import, which takes more than a few microtasks.
    await vi.waitFor(() => expect(native.calls).toEqual(["addListener"]));
    native.listeners.forEach((fn) => fn({ isActive: false }));
    native.listeners.forEach((fn) => fn({ isActive: true }));
    expect(seen).toEqual([false, true]);
    stop();
    await flush();
    expect(native.calls).toEqual(["addListener", "remove"]);
    expect(native.listeners).toEqual([]);
  });
});
