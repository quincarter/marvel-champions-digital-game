import { beforeEach, describe, expect, test, vi } from "vitest";
import { defaultSettings, type Settings } from "../../../settings.js";
import type { PauseSettingRow } from "../../../view/pause-search.js";
import { applySetting, type SettingsActionHost } from "../pause-settings-actions.js";

const mocks = vi.hoisted(() => ({
  session: { settings: undefined as unknown },
  confirm: null as (() => void) | null,
}));
vi.mock("../../../session.js", () => ({ appSession: () => mocks.session }));
vi.mock("../../end-turn-confirm.js", () => ({
  askToConfirm: (_scene: unknown, _title: string, _sentence: string, _label: string, yes: () => void) =>
    void (mocks.confirm = yes),
}));
vi.mock("../../../platform/screen-settings.js", () => ({ applyTextResolution: vi.fn(), drawnDensity: () => 1 }));
vi.mock("../../../guide/guide-store.js", () => ({ guidePrefs: () => GUIDE, setGuidePrefs: vi.fn() }));
vi.mock("../../../progression/progression.js", () => ({ applyEarnedItems: vi.fn() }));

const GUIDE = vi.hoisted(() => ({}));
const now = (): Settings => mocks.session.settings as Settings;

const row = {
  id: "manual-adjust",
  apply: (state: { settings: Settings }) => ({
    ...state,
    settings: { ...state.settings, allowManualAdjust: true },
  }),
} as unknown as PauseSettingRow;

const host = (leaving = false): SettingsActionHost => ({
  scene: {} as never,
  leaving: () => leaving,
  refresh: vi.fn(),
});

describe("applySetting on Pause, for a change that asks first", () => {
  beforeEach(() => {
    mocks.confirm = null;
    mocks.session.settings = { ...defaultSettings(), allowManualAdjust: false, darkMode: false };
  });

  test("keeps a setting synced in while the warning was up", () => {
    applySetting(host(), row);
    expect(now().allowManualAdjust).toBe(false);
    mocks.session.settings = { ...now(), darkMode: true };
    mocks.confirm!();
    expect(now()).toMatchObject({ allowManualAdjust: true, darkMode: true });
  });

  test("an answer after Pause has closed changes nothing", () => {
    applySetting(host(true), row);
    mocks.confirm!();
    expect(now().allowManualAdjust).toBe(false);
  });
});
