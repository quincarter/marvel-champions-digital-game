import { beforeEach, describe, expect, test, vi } from "vitest";
import { appSession } from "./session.js";

const mocks = vi.hoisted(() => {
  const stored = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  });
  return { stored, changed: vi.fn(), scheme: vi.fn() };
});
vi.mock("./engine/create-host.js", () => ({ createEngineHost: () => ({ subscribe: () => () => {} }) }));
vi.mock("./sync/save-data-changed.js", () => ({ notifySaveDataChanged: mocks.changed }));
vi.mock("./view/color-scheme.js", async (original) => ({
  ...(await original<typeof import("./view/color-scheme.js")>()),
  setColorScheme: mocks.scheme,
}));

describe("the session's settings and device sync", () => {
  beforeEach(() => {
    appSession();
    mocks.changed.mockClear();
    mocks.scheme.mockClear();
  });

  test("changing a synced setting tells sync; changing one kept on the device does not", () => {
    const session = appSession();
    session.settings = { ...session.settings, sound: !session.settings.sound };
    expect(mocks.changed).not.toHaveBeenCalled();
    session.settings = { ...session.settings, darkMode: !session.settings.darkMode };
    expect(mocks.changed).toHaveBeenCalledExactlyOnceWith("progress");
  });

  test("settingsSynced takes up and applies what sync wrote, and does not send it back", () => {
    const session = appSession();
    const dark = !session.settings.darkMode;
    mocks.stored.set("mc-setting:darkMode", JSON.stringify(dark));
    session.settingsSynced();
    expect(session.settings.darkMode).toBe(dark);
    expect(mocks.scheme).toHaveBeenCalledTimes(1);
    expect(mocks.changed).not.toHaveBeenCalled();
  });
});
