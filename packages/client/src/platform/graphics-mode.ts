/**
 * Hardware acceleration in the Linux app (`src-tauri/src/graphics_mode.rs`): which path WebKitGTK draws by. It reads
 * that once, before the page exists, so the shell keeps the choice and it takes effect at the next launch. Everywhere
 * else the page decides for itself, from `Settings.hardwareAcceleration` (`platform/renderer-options.ts`).
 */
import { runningInLinuxDesktopApp } from "./linux-desktop.js";

/** What the shell knows. `on` is the player's choice; `active` is what this launch draws with. */
export interface GraphicsMode {
  readonly on: boolean;
  readonly active: boolean;
  /** The last launch that tried it never drew, so the shell went back to the safe path. */
  readonly failed: boolean;
  /** The player's own WEBKIT_ environment variable decides instead. */
  readonly fromEnv: boolean;
  /** This launch draws the new way, and the player has not said yet whether the picture looks right. */
  readonly ask: boolean;
  /** The last press could not be saved (a folder the app can't write to). */
  readonly unsaved?: boolean;
}

let known: GraphicsMode | null = null;

/** An app that can't say (no home folder to keep the choice in): the safe way, and no switch to press. */
const NO_ANSWER: GraphicsMode = { on: false, active: false, failed: false, fromEnv: false, ask: false, unsaved: true };

async function invokeShell<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<T>(command, args);
}

/** The shell's answer once read: null before that, and everywhere but the Linux app. */
export const knownGraphicsMode = (): GraphicsMode | null => known;

/** Reads the shell's answer, which also ends an "unsaved" from before. Null everywhere but the Linux app. */
export async function readGraphicsMode(): Promise<GraphicsMode | null> {
  if (!runningInLinuxDesktopApp()) return null;
  known = await invokeShell<GraphicsMode | null>("graphics_mode").catch(() => null);
  known ??= NO_ANSWER;
  return known;
}

/** Saves the choice for the next launch; on a failure the switch stays where it was and its row says why. */
export async function saveGraphicsMode(on: boolean): Promise<void> {
  known = await invokeShell<GraphicsMode | null>("set_graphics_mode", { on }).catch(
    () => known && { ...known, unsaved: true },
  );
}

/** The player says the picture looks right, so the shell keeps drawing this way. */
export async function graphicsLookRight(): Promise<void> {
  known = await invokeShell<GraphicsMode | null>("graphics_mode_looks_right").catch(() => known);
}

/** Tells the shell this launch draws, once `frames` frames have passed; it counts launches that never do. */
export function confirmGraphicsDrew(frames = 30): void {
  if (!runningInLinuxDesktopApp()) return;
  let left = frames;
  const next = (): void => {
    if (--left > 0) requestAnimationFrame(next);
    else void invokeShell("graphics_mode_drew").catch(() => {});
  };
  requestAnimationFrame(next);
}
