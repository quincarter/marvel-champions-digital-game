import { afterEach, describe, expect, it, vi } from "vitest";
import { SCENES } from "../scenes/keys.js";
import { overlays, setOverlayHost, type OverlayHost } from "./overlays.js";

function fakeHost() {
  const active = new Set<string>();
  const host: OverlayHost = {
    isActive: (key) => active.has(key),
    launch: vi.fn((key: string) => void active.add(key)),
    stop: vi.fn((key: string) => void active.delete(key)),
  };
  return { host, active };
}

afterEach(() => setOverlayHost(null));

describe("overlays", () => {
  it("opens Settings once, with the part it should open on", () => {
    const { host } = fakeHost();
    setOverlayHost(host);
    expect(overlays.openSettings({ openControls: true } as never)).toBe(true);
    expect(overlays.openSettings()).toBe(false);
    expect(host.launch).toHaveBeenCalledTimes(1);
    expect(host.launch).toHaveBeenCalledWith(SCENES.settings, { openControls: true });
  });

  it("refuses a second ask for a launch that has not run yet, but not once it has had its moment", () => {
    vi.useFakeTimers();
    const launched: string[] = [];
    setOverlayHost({ isActive: () => false, launch: (key) => void launched.push(key), stop: () => {} });
    expect(overlays.openReport()).toBe(true);
    expect(overlays.openReport()).toBe(false);
    expect(launched).toEqual([SCENES.reportIssue]);
    vi.advanceTimersByTime(1500);
    expect(overlays.openReport()).toBe(true);
    vi.useRealTimers();
  });

  it("opens the report panel and the music player once each", () => {
    const { host } = fakeHost();
    setOverlayHost(host);
    expect(overlays.openReport()).toBe(true);
    expect(overlays.openReport()).toBe(false);
    expect(overlays.openMusicPlayer()).toBe(true);
    expect(overlays.openMusicPlayer()).toBe(false);
    expect(host.launch).toHaveBeenCalledWith(SCENES.reportIssue, undefined);
    expect(host.launch).toHaveBeenCalledWith(SCENES.musicPlayer, undefined);
  });

  it("toggles the language list at its button", () => {
    const { host, active } = fakeHost();
    setOverlayHost(host);
    const data = { mode: "list", anchor: { x: 1, y: 2, width: 3, height: 4 }, focused: true };
    overlays.toggleLanguage(data);
    expect(active.has(SCENES.languagePopup)).toBe(true);
    expect(host.launch).toHaveBeenCalledWith(SCENES.languagePopup, data);
    overlays.toggleLanguage(data);
    expect(active.has(SCENES.languagePopup)).toBe(false);
  });

  it("says what is open, and closes it", () => {
    const { host } = fakeHost();
    setOverlayHost(host);
    overlays.openReport();
    expect(overlays.isOpen(SCENES.reportIssue)).toBe(true);
    overlays.close(SCENES.reportIssue);
    expect(overlays.isOpen(SCENES.reportIssue)).toBe(false);
  });

  it("does nothing before the shell has bound it", () => {
    expect(overlays.openSettings()).toBe(false);
    expect(overlays.isOpen(SCENES.settings)).toBe(false);
    expect(() =>
      overlays.toggleLanguage({ mode: "x", anchor: { x: 0, y: 0, width: 0, height: 0 }, focused: false }),
    ).not.toThrow();
  });
});
