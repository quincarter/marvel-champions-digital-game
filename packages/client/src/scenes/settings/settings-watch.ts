/**
 * What changes the rows from outside Settings while it is open, and the platform reads its rows wait for. Kept apart from
 * the scene: it only says "draw again", and only when the scene is still open.
 */
import type Phaser from "phaser";
import { onGuidePrefsChange } from "../../guide/guide-store.js";
import { followsWindowsMixer, knownMixerVolume, onMixerChange, readMixerVolume } from "../../platform/app-volume.js";
import { hasDesktopWindow, refreshDesktopMonitor } from "../../platform/desktop-window.js";
import { onHardwareChange } from "../../platform/device-hardware.js";
import { onPowerSavingChange } from "../../platform/power-saving.js";
import { knownRefreshInfo, readRefreshInfo } from "../../platform/screen-settings.js";
import { knownSteamAdd, steamAdd } from "../../platform/steam-add.js";
import { onColorSchemeChange } from "../../view/color-scheme.js";
import { screenSettingsShown } from "../settings-env.js";

/** Draws again when something outside changes a row; returns the function that stops listening. */
export function watchSettingsEnvironment(redraw: () => void): () => void {
  // Another scene (Pause's own inline Guide group) can change the same live prefs while this overlay is open behind it.
  const stops = [
    onGuidePrefsChange(redraw),
    // Power saving mode turning on or off changes the Reduced motion and Sharper text rows; the hardware check finishing
    // changes the Screen rows' recommendation; the top-of-screen dark mode toggle (#459) flips the Dark mode row.
    onPowerSavingChange(redraw),
    onHardwareChange(redraw),
    onColorSchemeChange(redraw),
  ];
  // Add to Steam's check (#844) may still be going when Settings opens: once it says the game can be added, More gains the row.
  if (knownSteamAdd() === null) {
    void steamAdd().then((info) => {
      if (info !== null) redraw();
    });
  }
  return () => {
    for (const stop of stops) stop();
  };
}

/** The reads a first draw cannot wait for: the monitor's sizes, the refresh rate and the mixer's volume. */
export function readSettingsEnvironment(scene: Phaser.Scene, redraw: () => void): void {
  if (hasDesktopWindow()) void refreshDesktopMonitor().then(redraw);
  // The Frame rate row names the screen's refresh rate once the Android app has said it.
  if (screenSettingsShown() && knownRefreshInfo() === null) void readRefreshInfo().then(redraw);
  // The game's volume in the Windows mixer may have moved there since: read it fresh for the Game volume row, then follow
  // the shell's change events. Nothing polls here.
  if (followsWindowsMixer()) {
    let last = knownMixerVolume();
    const show = (read: number | null): void => {
      if (read === last) return;
      last = read;
      redraw();
    };
    void readMixerVolume().then(show);
    const stop = onMixerChange(({ volume }) => show(volume));
    scene.events.once("shutdown", stop);
  }
}
