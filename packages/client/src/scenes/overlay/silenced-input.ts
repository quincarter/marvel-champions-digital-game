/**
 * The scenes under a pop-up take no input while it is up, and have it back when it closes. `silenceInput` turns off the
 * pointer (and, for a filter over every active scene, the keyboard as well: a scene's keyboard still delivers keys while
 * its pointer input is off, and a Tab and Enter under a panel once pressed the Decks screen's Back button) and notes what
 * it turned off; `releaseInput` turns exactly that back on.
 *
 * A pad button still down when the pop-up closes (B, A, Start) would read as a fresh press to the scene under it the
 * moment its input came back, because a scene's pad plugin does not poll while its input is off: Start would open Pause,
 * A would press what the Board has focused. `holdForPad` waits for the release (at most about a second), so that press is
 * the pop-up's alone. A pop-up opened again before the wait ends takes the first one's scenes over (`pending`), so the
 * screen under never has its input flicker on between the two.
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

export interface SilencedInput {
  readonly scene: InputScene;
  readonly pointer: boolean;
  readonly keyboard: boolean;
}

/**
 * Which scenes go quiet: one scene by key (the opener), several by key, or every active scene the filter accepts (pointer
 * and keyboard both).
 */
export type SilenceSpec = string | readonly string[] | { readonly where: (scene: Phaser.Scene) => boolean };

const WAIT_STEP_MS = 25;
const WAIT_STEPS = 40;

let pending: { readonly entries: readonly SilencedInput[]; readonly cancel: () => void } | null = null;

function collect(from: Phaser.Scene, spec: SilenceSpec): SilencedInput[] {
  if (typeof spec === "object" && !Array.isArray(spec)) {
    const { where } = spec as { readonly where: (scene: Phaser.Scene) => boolean };
    return from.scene.manager
      .getScenes(true)
      .filter((scene) => scene !== from && scene.input && where(scene))
      .map((scene) => ({ scene, pointer: scene.input.enabled, keyboard: scene.input.keyboard?.enabled === true }))
      .filter(({ pointer, keyboard }) => pointer || keyboard);
  }
  const keys = typeof spec === "string" ? [spec] : (spec as readonly string[]);
  return keys.flatMap((key) => {
    const scene = from.scene.get(key);
    // A scene that is not running (not started, or stopped) keeps whatever input it has; it is not ours to switch.
    return scene?.input?.enabled && (scene.sys.isActive() || scene.sys.isPaused())
      ? [{ scene, pointer: true, keyboard: false }]
      : [];
  });
}

/** Turns the chosen scenes' input off and returns what it turned off, for `releaseInput`. */
export function silenceInput(from: Phaser.Scene, spec: SilenceSpec): SilencedInput[] {
  const inherited = pending?.entries ?? [];
  pending?.cancel();
  pending = null;
  const entries = [...collect(from, spec), ...inherited];
  for (const { scene, pointer, keyboard } of entries) {
    if (pointer && scene.input) scene.input.enabled = false;
    if (keyboard && scene.input?.keyboard) scene.input.keyboard.enabled = false;
  }
  return entries;
}

function restore(entries: readonly SilencedInput[]): void {
  for (const { scene, pointer, keyboard } of entries) {
    // A scene that has been stopped since is not given anything back.
    if (!scene.sys.isActive() && !scene.sys.isPaused()) continue;
    if (pointer && scene.input) scene.input.enabled = true;
    if (keyboard && scene.input?.keyboard) scene.input.keyboard.enabled = true;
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
  let timer: ReturnType<typeof setTimeout> | null = null;
  const wait = (): void => {
    waited += 1;
    if (held() && waited < WAIT_STEPS) {
      timer = setTimeout(wait, WAIT_STEP_MS);
      return;
    }
    timer = null;
    if (pending?.entries === entries) pending = null;
    restore(entries);
  };
  pending = {
    entries,
    cancel: () => {
      if (timer !== null) clearTimeout(timer);
    },
  };
  timer = setTimeout(wait, WAIT_STEP_MS);
}
