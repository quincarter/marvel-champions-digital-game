import { describe, expect, it, vi } from "vitest";
import { appStateSourceFor, onAppStateChange, type AppStateSource } from "./app-state.js";

// The native App plugin as Capacitor hands it over: a proxy that answers every property with a native call, `then`
// included, which the native side rejects (#1085: "App.then()" is not implemented on ios).
const nativeCalls = vi.hoisted(() => [] as string[]);
vi.mock("@capacitor/app", () => ({
  App: new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (typeof prop !== "string") return undefined;
        return (...args: unknown[]) => {
          nativeCalls.push(prop);
          if (prop === "addListener") return Promise.resolve({ remove: () => {} });
          void args;
          return Promise.reject(new Error(`"App.${prop}()" is not implemented on ios`));
        };
      },
    },
  ),
}));

const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

function fakeApp() {
  let listener: ((state: { readonly isActive: boolean }) => void) | null = null;
  let removed = 0;
  const app: AppStateSource = {
    addListener: (_event, fn) => {
      listener = fn;
      return Promise.resolve({
        remove: () => {
          removed++;
          listener = null;
        },
      });
    },
  };
  return { app, fire: (isActive: boolean) => listener?.({ isActive }), removed: () => removed };
}

describe("onAppStateChange", () => {
  it("reports the app coming to the front and going to the background", async () => {
    const fake = fakeApp();
    const seen: boolean[] = [];
    onAppStateChange((active) => seen.push(active), Promise.resolve(fake.app));
    await flush();
    fake.fire(false);
    fake.fire(true);
    expect(seen).toEqual([false, true]);
  });

  it("stops listening when asked, even before the plugin has loaded", async () => {
    const fake = fakeApp();
    const seen: boolean[] = [];
    const stop = onAppStateChange((active) => seen.push(active), Promise.resolve(fake.app));
    stop();
    await flush();
    fake.fire(true);
    expect(seen).toEqual([]);
    expect(fake.removed()).toBe(1);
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
  it("is never resolved bare, so loading it never calls App.then(), and its listener still reaches the plugin", async () => {
    const source = appStateSourceFor("capacitor", () => true);
    expect(source).not.toBeNull();
    const app = await source!;
    await app.addListener("appStateChange", () => {});
    expect(nativeCalls).toEqual(["addListener"]);
  });
});
