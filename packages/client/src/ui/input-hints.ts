/**
 * Keeps a scene's glyphs current: subscribes to the input-device store, hands the scene a snapshot on every change,
 * and drives the expand/collapse openness while the mouse moves. A scene adopts it in a few lines:
 *
 *   bindInputHints(this, ({ state, settings, openness }) => {
 *     const specs = glyphsForShortcut("activate", state, settings);
 *     if (specs) glyph.setSpecs(specs).setOpenness(openness);
 *     glyph.setVisible(specs !== null);
 *   });
 *
 * Unsubscribes on the scene's SHUTDOWN. Settings have no change event, so they are read at each notification; call
 * `hints.refresh()` after a setting changes in the same scene.
 */

import Phaser from "phaser";
import { inputDevice, onInputDeviceChange } from "../platform/input-device.js";
import { appSession } from "../session.js";
import type { Settings } from "../settings.js";
import { OpennessAnimator } from "../view/input-glyph-model.js";
import { glyphsExpanded, type InputModeState } from "../view/input-mode.js";

export interface InputHintsSnapshot {
  readonly state: InputModeState;
  readonly settings: Settings;
  /** 0 (tab) to 1 (full), animated; exactly 0 or 1 under reduced motion. */
  readonly openness: number;
}

export interface InputHints {
  /** Re-delivers the snapshot now (after a setting changed). */
  refresh(): void;
  dispose(): void;
}

const settingsListeners = new Set<() => void>();

/**
 * Tells every bound scene a setting that changes the hints (their size, whether they show) was just set, so each
 * redelivers its snapshot: the Controls screen over the board calls it, and the board's glyphs resize behind it.
 */
export function notifyHintSettingsChanged(): void {
  for (const listener of [...settingsListeners]) listener();
}

/** What the hints need of the thing they hang on: a clock, the next frame, and the end. A scene is one; a routed page is another. */
export interface HintsHost {
  now(): number;
  /** Calls `fn` once on the next frame. */
  nextFrame(fn: () => void): void;
  /** Cancels a pending `nextFrame` call, if any. */
  cancelFrame(fn: () => void): void;
  /** Runs `fn` when the host ends. */
  onEnd(fn: () => void): void;
  /** Stops listening for the end. */
  offEnd(fn: () => void): void;
}

const sceneHost = (scene: Phaser.Scene): HintsHost => ({
  now: () => scene.time.now,
  nextFrame: (fn) => void scene.events.once(Phaser.Scenes.Events.UPDATE, fn),
  cancelFrame: (fn) => void scene.events.off(Phaser.Scenes.Events.UPDATE, fn),
  onEnd: (fn) => void scene.events.once(Phaser.Scenes.Events.SHUTDOWN, fn),
  offEnd: (fn) => void scene.events.off(Phaser.Scenes.Events.SHUTDOWN, fn),
});

export function bindInputHints(
  screen: Phaser.Scene | HintsHost,
  apply: (snapshot: InputHintsSnapshot) => void,
): InputHints {
  const host = "now" in screen ? screen : sceneHost(screen);
  const animator = new OpennessAnimator();
  let disposed = false;
  let waiting = false;
  const deliver = (): void => {
    if (disposed) return;
    const settings = appSession().settings;
    const now = host.now();
    const state = inputDevice();
    animator.retarget(glyphsExpanded(state), now, settings.reducedMotion);
    apply({ state, settings, openness: animator.value(now, settings.reducedMotion) });
    // Frames only while the openness is moving: a still screen asks for none, so the loop can sleep.
    if (animator.animating(now, settings.reducedMotion)) schedule();
  };
  const tick = (): void => {
    waiting = false;
    // Delivered even once it has arrived, or the glyphs rest a fraction short of fully open.
    if (!disposed) deliver();
  };
  const schedule = (): void => {
    if (waiting || disposed) return;
    waiting = true;
    host.nextFrame(tick);
  };
  const offInput = onInputDeviceChange(deliver);
  settingsListeners.add(deliver);
  const off = (): void => {
    offInput();
    settingsListeners.delete(deliver);
  };
  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    off();
    host.cancelFrame(tick);
    host.offEnd(dispose);
  };
  host.onEnd(dispose);
  deliver();
  return { refresh: deliver, dispose };
}
