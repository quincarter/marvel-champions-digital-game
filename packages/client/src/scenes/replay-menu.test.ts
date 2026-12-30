import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReplayMenuModel } from "../components/replay/mc-replay-menu/mc-replay-menu.types.js";

const fake = vi.hoisted(() => ({
  settings: { darkMode: false, keyboardHand: "left" },
  languageUp: false,
  element: { model: null as unknown },
  options: null as null | { onPress(key: string): void },
  closed: 0,
  leaving: false,
}));

// The pop-up's base is its own test's: here it closes at once and says what was drawn.
vi.mock("./overlay/overlay-scene.js", () => ({
  OverlayScene: class {
    readonly input = { keyboard: { on: vi.fn(), off: vi.fn() } };
    readonly events = { once: vi.fn() };
    readonly overlay = {};
    readonly glyphs = null;
    get leaving(): boolean {
      return fake.leaving;
    }
    openOverlay(options: { onPress(key: string): void }): void {
      fake.options = options;
    }
    present(apply: (element: unknown) => void): void {
      apply(fake.element);
    }
    takePress = () => !fake.leaving;
    rectOfStop = () => ({ x: 1, y: 2, width: 3, height: 4 });
    close(after?: () => void): void {
      fake.closed += 1;
      fake.leaving = true;
      after?.();
    }
  },
}));
vi.mock("@mc/ui", () => ({}));
vi.mock("../components/replay/mc-replay-menu/mc-replay-menu.js", () => ({}));
vi.mock("./board/input.js", () => ({ currentKeyboardHand: () => "left", inputOwnedElsewhere: () => false }));
vi.mock("../session.js", () => ({ appSession: () => fake }));
vi.mock("../art/art-source.js", () => ({ artLanguageNow: () => "en" }));
vi.mock("../art/card-language.js", () => ({ availableCardLanguages: () => ["en", "es"] }));
vi.mock("../services/overlays.js", () => ({
  overlays: {
    openSettings: vi.fn(),
    openMusicPlayer: vi.fn(),
    openReport: vi.fn(),
    toggleLanguage: vi.fn(),
    isOpen: () => fake.languageUp,
    close: vi.fn(),
  },
}));

import { overlays } from "../services/overlays.js";
import { PAD } from "./replay-input.js";
import { ReplayMenuOverlay, type ReplayMenuData } from "./replay-menu.js";

function opened(controls: ReplayMenuData["controls"] = () => [{ id: "export", label: "Export", enabled: true }]) {
  const act = vi.fn();
  const toggle = vi.fn();
  const menu = new ReplayMenuOverlay();
  menu.create({ controls, act, log: { open: () => true, toggle } });
  const model = () => fake.element.model as ReplayMenuModel;
  const row = (key: string) =>
    model()
      .groups.flat()
      .find((button) => button.key === key);
  return { menu, act, toggle, row, press: (key: string) => fake.options!.onPress(key) };
}

beforeEach(() => {
  Object.assign(fake, { closed: 0, leaving: false, languageUp: false, settings: { darkMode: false } });
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("the replay's menu", () => {
  it.each([
    ["settings", () => overlays.openSettings],
    ["music", () => overlays.openMusicPlayer],
    ["report", () => overlays.openReport],
  ] as const)("closes, then opens %s", (key, opens) => {
    const { press } = opened();
    press(key);
    expect(fake.closed).toBe(1);
    expect(opens()).toHaveBeenCalledTimes(1);
  });

  it("stays open for dark mode, and says it is on now", () => {
    const { press, row } = opened();
    const before = row("darkMode")!.label;
    press("darkMode");
    expect(fake.settings.darkMode).toBe(true);
    expect(row("darkMode")!.label).not.toBe(before);
    expect(fake.closed).toBe(0);
  });

  it("stays open under the language list, which opens at its row", () => {
    opened().press("language");
    expect(overlays.toggleLanguage).toHaveBeenCalledWith(
      expect.objectContaining({ mode: "menu", anchor: { x: 1, y: 2, width: 3, height: 4 } }),
    );
    expect(fake.closed).toBe(0);
  });

  it("always has the game log, lit while it is open", () => {
    const { press, row, toggle } = opened(() => []);
    expect(row("log")).toMatchObject({ selected: true });
    press("log");
    expect(fake.closed).toBe(1);
    expect(toggle).toHaveBeenCalledTimes(1);
  });

  it("draws the transport's state again when told, and nothing once it is leaving", () => {
    let enabled = false;
    const { menu, row } = opened(() => [{ id: "share", label: "Sharing…", enabled }]);
    expect(row("share")!.disabled).toBeDefined();
    enabled = true;
    menu.refresh();
    expect(row("share")!.disabled).toBeUndefined();
    fake.leaving = true;
    enabled = false;
    menu.refresh();
    expect(row("share")!.disabled).toBeUndefined();
  });

  it("goes with the language list it opened when its bar is gone", () => {
    const { menu } = opened();
    fake.languageUp = true;
    menu.dismiss();
    expect(overlays.close).toHaveBeenCalledTimes(1);
    expect(fake.closed).toBe(1);
  });

  it("presses a row by its pad button, but not under the language list nor for a button held as it opened", () => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    const pad = { index: 0, connected: true, mapping: "standard", axes: [0, 0], buttons };
    vi.stubGlobal("navigator", { getGamepads: () => [pad] });
    buttons[PAD.export]!.pressed = true;
    const { menu, act } = opened();
    menu.update();
    expect(act).not.toHaveBeenCalled();
    buttons[PAD.export]!.pressed = false;
    menu.update();
    fake.languageUp = true;
    buttons[PAD.export]!.pressed = true;
    menu.update();
    fake.languageUp = false;
    menu.update();
    expect(act).not.toHaveBeenCalled();
    buttons[PAD.export]!.pressed = false;
    menu.update();
    buttons[PAD.export]!.pressed = true;
    menu.update();
    expect(act).toHaveBeenCalledWith("export");
  });
});
