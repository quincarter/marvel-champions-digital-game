import { describe, expect, it } from "vitest";
import { appStateSourceFor, onAppStateChange, type AppStateSource } from "./app-state.js";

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
