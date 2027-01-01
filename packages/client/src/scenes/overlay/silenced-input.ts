/**
 * The scenes under a pop-up take no input while it is up, and have it back when it closes. `silenceInput` turns off a
 * scene's pointer and keyboard (a scene's keyboard still delivers keys while its pointer input is off, and a Tab and
 * Enter under a panel once pressed the Decks screen's Back button) and returns a lease on each; `releaseInput` gives the
 * leases back.
 *
 * Input is owned per pop-up: a scene's input is off while any lease on it is held, and goes back to what it was before the
 * first lease only when the last one is given back, whatever order the pop-ups close in. Two pop-ups over the same screen
 * (the Board under a Confirm and then a Pause) never switch it on while one is still up.
 *
 * A pad button still down when the pop-up closes (B, A, Start) would read as a fresh press to the scene under it the
 * moment its input came back, because a scene's pad plugin does not poll while its input is off: Start would open Pause,
 * A would press what the Board has focused. `holdForPad` waits for the release (at most about a second), so that press is
 * the pop-up's alone. Each wait is its own: a pop-up opened before one ends holds its own lease, so the screen under never
 * has its input flicker on between the two.
 */
import type Phaser from "phaser";
import { anyPadButtonHeld } from "../press-guard.js";

/** The slice of a scene this reads and writes. */
export interface InputScene {
  readonly input?: {
    enabled: boolean;
    readonly keyboard?: { enabled: boolean } | null;
  };
  readonly sys: { isActive(): boolean; isPaused(): boolean };
}

/** A lease on a scene's input: while one is held the scene takes neither pointer nor keyboard. */
export interface SilencedInput {
  readonly scene: InputScene;
}

/**
 * Which scenes go quiet: one scene by key (the opener), several by key, or every active scene the filter accepts. Every
 * way turns the pointer and the keyboard off.
 */
export type SilenceSpec = string | readonly string[] | { readonly where: (scene: Phaser.Scene) => boolean };

const WAIT_STEP_MS = 25;
const WAIT_STEPS = 40;

/** What a scene's input was before its first lease, and how many leases hold it off. */
interface Hold {
  leases: number;
  pointer: boolean;
  keyboard: boolean;
}

const holds = new WeakMap<InputScene, Hold>();
const released = new WeakSet<SilencedInput>();

const running = (scene: InputScene | null | undefined): scene is InputScene =>
  !!scene?.input && (scene.sys.isActive() || scene.sys.isPaused());

function collect(from: Phaser.Scene, spec: SilenceSpec): InputScene[] {
  if (typeof spec === "object" && !Array.isArray(spec)) {
    const { where } = spec as { readonly where: (scene: Phaser.Scene) => boolean };
    // The new pop-up never silences itself.
    return from.scene.manager.getScenes(true).filter((scene) => scene !== from && running(scene) && where(scene));
  }
  const keys = typeof spec === "string" ? [spec] : (spec as readonly string[]);
  // A scene that is not running (not started, or stopped) keeps whatever input it has; it is not ours to switch.
  return keys.map((key) => from.scene.get(key) as InputScene | null).filter(running);
}

/**
 * Takes one lease on a scene's pointer and keyboard and turns them off. This is the only way anything switches a scene's
 * input off or back on: a pop-up covering a scene, and a pop-up that is itself closing (`overlay-close.ts`), both hold a
 * lease, so input comes back only when the last reason for it being off is gone and never because one of them let go.
 */
export function lockInput(scene: InputScene): SilencedInput {
  let hold = holds.get(scene);
  if (!hold) {
    hold = { leases: 0, pointer: scene.input?.enabled === true, keyboard: scene.input?.keyboard?.enabled === true };
    holds.set(scene, hold);
  }
  hold.leases += 1;
  if (scene.input) scene.input.enabled = false;
  if (scene.input?.keyboard) scene.input.keyboard.enabled = false;
  return { scene };
}

let holders = 0;

/**
 * Keeps every bound keyboard and pad action from every scene, one that starts later included (the Performance test, while a villain phase
 * goes on under it). `inputOwnedElsewhere` reads it for every binding. Returns the release.
 */
export function holdAllInput(): () => void {
  let held = true;
  holders += 1;
  return () => {
    if (held) holders -= 1;
    held = false;
  };
}

export const allInputHeld = (): boolean => holders > 0;

/** Whether any lease holds the scene's input off now. */
export function inputLocked(scene: InputScene): boolean {
  return holds.has(scene);
}

/** Takes a lease on each chosen scene's pointer and keyboard and turns them off; hand the result to `releaseInput`. */
export function silenceInput(from: Phaser.Scene, spec: SilenceSpec): SilencedInput[] {
  return collect(from, spec).map(lockInput);
}

function restore(entries: readonly SilencedInput[]): void {
  for (const lease of entries) {
    if (released.has(lease)) continue;
    released.add(lease);
    const { scene } = lease;
    const hold = holds.get(scene);
    if (!hold) continue;
    hold.leases -= 1;
    if (hold.leases > 0) continue;
    holds.delete(scene);
    // A scene that has been stopped since is not given anything back.
    if (!scene.sys.isActive() && !scene.sys.isPaused()) continue;
    if (hold.pointer && scene.input) scene.input.enabled = true;
    if (hold.keyboard && scene.input?.keyboard) scene.input.keyboard.enabled = true;
  }
}

/** Gives back what `silenceInput` took; with `holdForPad` only once no pad button is held. */
export function releaseInput(entries: readonly SilencedInput[], holdForPad = false, held = anyPadButtonHeld): void {
  if (entries.length === 0) return;
  if (!holdForPad || !held()) {
    restore(entries);
    return;
  }
  let waited = 0;
  const wait = (): void => {
    waited += 1;
    if (held() && waited < WAIT_STEPS) {
      setTimeout(wait, WAIT_STEP_MS);
      return;
    }
    restore(entries);
  };
  setTimeout(wait, WAIT_STEP_MS);
}
