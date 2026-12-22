import { beforeEach, describe, expect, test, vi } from "vitest";
import { rereadSavedData } from "./sync-wiring.js";

const mocks = vi.hoisted(() => {
  const session = { settings: { serverBranding: true }, settingsSynced: vi.fn() };
  return { session, brandingChanged: vi.fn() };
});
vi.mock("../session.js", () => ({ appSession: () => mocks.session }));
vi.mock("../platform/room.js", () => ({ serverBrandingChanged: mocks.brandingChanged }));
vi.mock("../guide/guide-store.js", () => ({ reloadGuidePrefsFromStorage: vi.fn() }));
vi.mock("../progression/progression.js", () => ({
  dropUnlockCaches: vi.fn(),
  refreshUnlocks: vi.fn(async () => false),
}));

describe("rereadSavedData: settings another device changed", () => {
  beforeEach(() => {
    mocks.session.settings = { serverBranding: true };
    mocks.session.settingsSynced.mockReset();
    mocks.brandingChanged.mockReset();
  });

  test("the session takes them up", () => {
    rereadSavedData();
    expect(mocks.session.settingsSynced).toHaveBeenCalledTimes(1);
    expect(mocks.brandingChanged).not.toHaveBeenCalled();
  });

  test("server branding switched off elsewhere is taken off here", () => {
    mocks.session.settingsSynced.mockImplementation(() => void (mocks.session.settings = { serverBranding: false }));
    rereadSavedData();
    expect(mocks.brandingChanged).toHaveBeenCalledExactlyOnceWith(false);
  });
});
